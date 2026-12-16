// D-AI-023: farming bots shoot only what they can hit (a clear line to the camp, the wall watch) and prefer the safe
// band when weak; D-AI-024: lane targets need a line too. One bot, no waves (nothing to escort, so it farms), only the
// camps named spawned. The camps and spots come from the loaded map, whichever it is (the ring by default, the rework
// under PERCH_MAP=rework): a scout match spawns every camp once and findCases() picks them.
import { beforeAll, describe, expect, it } from 'vitest';
import { LAYERS_SOLID } from '../core/contracts';
import type { EntityId, HeroEntity, MapData, NavLinkKind, Sim, Vec3 } from '../core/contracts';
import * as dmath from '../core/dmath';
import { DIFFICULTIES, NAV, OBJECTIVE } from '../data/ai';
import { createSim } from '../index';
import type { Bot } from './bot';
import { botsOf } from './index';
import { navFor } from './nav';

const TEAM = 'dusk';
const OPTIONS = { structures: false, waves: false, neutrals: true, laneStart: false, prematchS: 0 } as const;
/**
 * Shot lines are looked at from the Owl's muzzle (data/heroes/owl.ts, its right shoulder), as clear() does. Aiming at a
 * camp it faces it, give or take AIMING; a lane target is weighed from wherever it faces, so ANY_WAY all round.
 */
const MUZZLE = { up: 1.1, side: 0.51, forward: 0.55 };
const AIMING = [-0.3, 0, 0.3];
const ANY_WAY = Array.from({ length: 12 }, (_, k) => (k * Math.PI) / 6);
/** The wall case: a spot this far (m) from the camp on its floor, every line to the creatures through a wall. */
const WALL_M = { min: 7, max: 12, floorDy: 0.5, walkM: 40 };
/** The open mender: this far from the spot, at least `past` farther than the walled one. */
const OPEN_M = { min: 14, max: 20, past: 3 };
/** Distances kept this far clear of the safe-band thresholds (a creature stands spreadM off its anchor). */
const MARGIN_M = 5;
const AIM_M = 0.4;
/** Candidate spots: rings round a point every metre, this many to a ring; standing room is the ground found from
 * HEADROOM_M up and nothing within BODY_M at chest height; a nav node within NODE_M on that floor to start a walk from. */
const RING_STEPS = 36;
const HEADROOM_M = 2;
const BODY_M = 0.6;
const NODE_M = 3;
const WALK = Object.fromEntries(Object.entries(NAV.cost).map(([k, c]) => [k, DIFFICULTIES.normal.links.includes(k as NavLinkKind) ? c : Infinity])) as
  Record<NavLinkKind, number>;

const flat = (a: Vec3, b: Vec3): number => dmath.hypot(a.x - b.x, a.z - b.z);
const up = (p: Vec3, dy: number): Vec3 => ({ x: p.x, y: p.y + dy, z: p.z });

interface Cases {
  /** A camp and a spot on its floor with a wall between them and every creature, and a walk round. */
  wall: { camp: number; at: Vec3 };
  /** A spot by a wall, a point behind it whatever way the hero faces, and an open one farther off. */
  line: { at: Vec3; walled: Vec3; open: Vec3 };
  /** Two camps and two spots: from `near` the safe camp is under safeBonusM farther than the other, from `far` more. */
  safe: { camp: number; safe: number; near: Vec3; far: Vec3 };
}

async function findCases(): Promise<Cases> {
  const sim = await createSim({ seed: 1, roster: [{ team: TEAM, hero: 'owl', controller: 'normal' }], options: OPTIONS });
  const ctx = sim.ctx;
  const due = ctx.objectives.campAt!;
  due.forEach((_, i) => (due[i] = sim.tick + 1));
  sim.step();
  const home = ctx.map.spawns.find((s) => s.team === TEAM)!.pos;
  // Camps on the bot's own half (the only ones it farms), lowest tier first.
  const camps = ctx.map.thickets
    .map((t, i) => ({ i, tier: t.tier, pos: t.pos, at: ctx.store.list('unit').filter((u) => u.unit.camp === i).map((u) => up(u.pos, u.unit.height / 2)) }))
    .filter((c) => c.pos.z * home.z > 0 && c.at.length > 0)
    .sort((a, b) => a.tier - b.tier || a.i - b.i);
  const blocked = (from: Vec3, to: Vec3): boolean => {
    const len = dmath.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    return ctx.physics.raycast(from, { x: (to.x - from.x) / len, y: (to.y - from.y) / len, z: (to.z - from.z) / len }, len, LAYERS_SOLID) !== null;
  };
  /** The shot line to q from the muzzle of a hero at p turned `turn` from facing q (forward (sin, cos), right (−cos, sin)). */
  const shotBlocked = (p: Vec3, q: Vec3, turn: number): boolean => {
    const yaw = dmath.atan2(q.x - p.x, q.z - p.z) + turn;
    const fx = dmath.sin(yaw);
    const fz = dmath.cos(yaw);
    return blocked({ x: p.x + fx * MUZZLE.forward - fz * MUZZLE.side, y: p.y + MUZZLE.up, z: p.z + fz * MUZZLE.forward + fx * MUZZLE.side }, q);
  };
  const walled = (p: Vec3, q: Vec3, turns = AIMING): boolean => turns.every((t) => shotBlocked(p, q, t));
  const open = (p: Vec3, q: Vec3): boolean => ANY_WAY.every((t) => !shotBlocked(p, q, t));
  const nav = navFor(ctx.map);
  const nodes = Array.from({ length: nav.size }, (_, n) => nav.node(n));
  const walked = (from: number, to: number): number => {
    const r = nav.route(from, to, WALK);
    let m = r ? 0 : Infinity;
    for (let k = 1; k < (r?.nodes.length ?? 0); k++) m += flat(nodes[r!.nodes[k - 1]!]!, nodes[r!.nodes[k]!]!);
    return m;
  };

  /** Standing room at (x, z) on the floor at y, or null. */
  const room = (x: number, z: number, y: number): Vec3 | null => {
    const g = ctx.physics.groundHeight(x, z, y + HEADROOM_M);
    if (g === null || Math.abs(g - y) > WALL_M.floorDy) return null;
    const p = { x, y: g, z };
    const dirs = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
    return dirs.every((d) => ctx.physics.raycast(up(p, 1), d, BODY_M, LAYERS_SOLID) === null) ? p : null;
  };
  /** Spots with standing room min..max m round c on its floor, nearest first. */
  const around = (c: Vec3, min: number, max: number): Vec3[] => {
    const out: Vec3[] = [];
    for (let r = min; r <= max; r++) {
      for (let k = 0; k < RING_STEPS; k++) {
        const a = (2 * Math.PI * k) / RING_STEPS;
        const p = room(c.x + dmath.sin(a) * r, c.z + dmath.cos(a) * r, c.y);
        if (p) out.push(p);
      }
    }
    return out;
  };

  let wall: Cases['wall'] | undefined;
  for (const c of camps) {
    const goal = nav.nearest(c.pos);
    const behind = up(c.pos, AIM_M);
    for (const p of around(c.pos, WALL_M.min, WALL_M.max)) {
      if (![behind, ...c.at].every((q) => walled(p, q))) continue;
      const start = nav.nearest(p);
      const n = nodes[start];
      if (!n || flat(n, p) > NODE_M || Math.abs(n.y - p.y) > WALL_M.floorDy || walked(start, goal) > WALL_M.walkM) continue;
      wall = { camp: c.i, at: p };
      break;
    }
    if (wall) break;
  }

  // Spots by the camps (walls are near camps), first with a point walled off all round and an open one farther off.
  let line: Cases['line'] | undefined;
  for (const c of camps) {
    for (const p of around(c.pos, WALL_M.min, WALL_M.max)) {
      const walledAt = around(p, WALL_M.min, WALL_M.max).find((q) => walled(p, up(q, AIM_M), ANY_WAY));
      if (!walledAt) continue;
      const d = flat(p, walledAt);
      const openAt = around(p, OPEN_M.min, OPEN_M.max).find((q) => flat(p, q) >= d + OPEN_M.past && open(p, up(q, AIM_M)));
      if (!openAt) continue;
      line = { at: p, walled: walledAt, open: openAt };
      break;
    }
    if (line) break;
  }

  let safe: Cases['safe'] | undefined;
  const dist = camps.map((c) => Float64Array.from(nodes, (p) => Math.min(...c.at.map((q) => flat(p, q)))));
  const reach = OBJECTIVE.farmM - MARGIN_M;
  for (const [a, c] of camps.entries()) {
    for (const [b, s] of camps.entries()) {
      if (a === b) continue;
      const dc = dist[a]!;
      const ds = dist[b]!;
      let near: Vec3 | undefined;
      let far: Vec3 | undefined;
      for (const [n, p] of nodes.entries()) {
        const gap = ds[n]! - dc[n]!;
        if (ds[n]! > reach) continue;
        if (!near && gap >= MARGIN_M && gap <= OBJECTIVE.safeBonusM - MARGIN_M) near = p;
        if (!far && gap >= OBJECTIVE.safeBonusM + MARGIN_M) far = p;
      }
      if (near && far) {
        safe = { camp: c.i, safe: s.i, near, far };
        break;
      }
    }
    if (safe) break;
  }
  if (!wall || !line || !safe) throw new Error(`farm cases on this map: ${JSON.stringify({ wall, line, safe })}`);
  return { wall, line, safe };
}

async function farmer(camps: readonly number[], at: Vec3, safe: readonly number[] = []): Promise<{ sim: Sim; h: HeroEntity; bot: () => Bot }> {
  const sim = await createSim({ seed: 1, roster: [{ team: TEAM, hero: 'owl', controller: 'normal' }], options: OPTIONS });
  const ctx = sim.ctx as { map: MapData } & typeof sim.ctx;
  ctx.map = { ...ctx.map, thickets: ctx.map.thickets.map((t, i) => (safe.includes(i) ? { ...t, safe: true } : t)) };
  const due = ctx.objectives.campAt!;
  due.forEach((_, i) => (due[i] = camps.includes(i) ? sim.tick + 1 : Number.MAX_SAFE_INTEGER));
  const h = ctx.store.list('hero')[0]!;
  // The level its camps' tiers need (GDD §11.3), so whichever camps the map offers are farmed.
  const tier = Math.max(1, ...camps.map((i) => ctx.map.thickets[i]!.tier));
  h.progress.level = tier === 1 ? 1 : tier === 2 ? OBJECTIVE.tier2Level : OBJECTIVE.tier3Level;
  ctx.effects.apply({ kind: 'teleport', to: 'point', face: 'keep' }, { entity: h.id, point: { ...at }, dir: { x: 0, y: 0, z: 1 } },
    { source: h.id, team: TEAM, via: 'weapon', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...h.pos } });
  // Its flock sees the camps (as a flockmate or a ward would): a camp wakes with a hero within wakeM, and an awake one
  // behind a wall is out of sight. Sight is not what these tests are about.
  sim.step();
  for (const u of ctx.store.list('unit')) if (u.unit.camp != null && camps.includes(u.unit.camp)) ctx.stats.set(u.id, 'test:seen', { conditions: ['revealed'] });
  return { sim, h, bot: () => botsOf(sim.ctx)[0]! };
}

const flags = (b: Bot): number => Object.values((b.debug().wallFlags ?? {}) as Record<string, number>).reduce((a, n) => a + n, 0);
const campOf = (sim: Sim, b: Bot): number | null | undefined => sim.ctx.store.getKind(b.debug().target as number, 'unit')?.unit.camp;

describe('D-AI-023 farming: a clear shot, the wall watch, the safe band', () => {
  let cases: Cases;
  beforeAll(async () => {
    cases = await findCases();
  }, 60_000);

  it('a wall between it and the camp: it walks to a clear shot instead of standing and aiming at the wall', async () => {
    const { sim, h, bot } = await farmer([cases.wall.camp], cases.wall.at);
    const start = { ...h.pos };
    let dealt = 0;
    let early = 0;
    let farmed = false;
    for (let i = 0; i < 20 * 60; i++) {
      sim.step();
      farmed ||= campOf(sim, bot()) === cases.wall.camp;
      for (const e of sim.drainEvents()) if (e.type === 'damage.applied' && e.source === h.id) dealt += e.amount;
      if (i === 2 * 60) early = Math.hypot(h.pos.x - start.x, h.pos.z - start.z);
    }
    expect(farmed, 'farming that camp').toBe(true);
    expect(early, 'on its way within 2 s').toBeGreaterThan(2);
    expect(dealt, 'hits the camp').toBeGreaterThan(0);
    expect(flags(bot()), 'the clear-shot rule did it, not the wall watch').toBe(0);
  }, 60_000);

  it('the wall watch flags a bot standing at a wall aiming at a camp it cannot hit, and sends it round', async () => {
    // The first test's wall, the bot rooted to the spot until it is flagged (any shot that can't land and a bot that
    // doesn't move: a wall the line check misses, a ledge, a stuck walk).
    const { sim, h, bot } = await farmer([cases.wall.camp], cases.wall.at);
    sim.ctx.stats.set(h.id, 'test:root', { conditions: ['rooted'] });
    let flaggedAt = -1;
    let dealtAfter = 0;
    for (let i = 0; i < 30 * 60; i++) {
      sim.step();
      if (flaggedAt < 0 && flags(bot()) > 0) {
        flaggedAt = i;
        sim.ctx.stats.set(h.id, 'test:root', null);
      }
      for (const e of sim.drainEvents()) if (flaggedAt >= 0 && e.type === 'damage.applied' && e.source === h.id) dealtAfter += e.amount;
    }
    expect(flaggedAt, 'flagged').toBeGreaterThan(0);
    expect(dealtAfter, 'hits the camp once sent round').toBeGreaterThan(0);
  }, 60_000);

  it('weak, it prefers a safe camp on its own half up to OBJECTIVE.safeBonusM farther; healthy, the nearest', async () => {
    const { camp, safe, near, far } = cases.safe;
    const pick = async (at: Vec3, hp: number): Promise<number | null | undefined> => {
      const { sim, h, bot } = await farmer([camp, safe], at, [safe]);
      for (let i = 0; i < 60; i++) {
        h.health.hp = h.stats.final.maxHealth * hp;
        sim.step();
      }
      return campOf(sim, bot());
    };
    expect(await pick(near, 0.5)).toBe(safe);
    expect(await pick(near, 1)).toBe(camp);
    expect(await pick(far, 0.5), 'a preference, not a rule').toBe(camp);
  }, 60_000);

  it('lane targets need a line too: a mender behind a wall is passed over for one in the open, farther off', async () => {
    // Rooted by a wall, no camps: one mender behind it whatever way the bot faces, one in the open farther off.
    const { sim, h, bot } = await farmer([], cases.line.at);
    sim.ctx.stats.set(h.id, 'test:root', { conditions: ['rooted'] });
    const unit = (pos: Vec3): EntityId => sim.ctx.store.spawn({
      kind: 'unit', team: 'dawn', pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.4,
      unit: { type: 'mender', lane: 'riverbank', height: 0.8, owner: null, summon: null, target: null, attacking: false },
      health: { hp: 400, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
      stats: sim.ctx.stats.create({ maxHealth: 400, moveSpeed: 0 }), statuses: [],
    }).id;
    const walled = unit(cases.line.walled);
    const open = unit(cases.line.open);
    const picks = new Set<unknown>();
    for (let i = 0; i < 60; i++) {
      sim.step();
      picks.add(bot().debug().target);
    }
    expect(picks.has(walled), 'never the walled mender').toBe(false);
    expect(picks.has(open), 'the one it can hit').toBe(true);
  }, 60_000);
});
