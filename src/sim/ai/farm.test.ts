// D-AI-023: farming bots shoot only what they can hit (a clear line to the camp, the wall watch) and prefer the safe
// band when weak. One bot, no waves (nothing to escort, so it farms), only the camps named spawned. The camps and spots
// below are the rework's, so these tests build the rework whatever PERCH_MAP says (the ring is the default).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { EntityId, HeroEntity, MapData, PlayerTeam, Sim } from '../core/contracts';
import type { Bot } from './bot';

let createSim: typeof import('../index').createSim;
let botsOf: typeof import('./index').botsOf;
beforeAll(async () => {
  vi.stubEnv('PERCH_MAP', 'rework');
  vi.resetModules();
  ({ createSim } = await import('../index'));
  ({ botsOf } = await import('./index'));
});
afterAll(() => vi.unstubAllEnvs());

async function farmer(team: PlayerTeam, camps: readonly number[], at: { x: number; z: number }, safe: readonly number[] = []):
  Promise<{ sim: Sim; h: HeroEntity; bot: () => Bot }> {
  const sim = await createSim({ seed: 1, roster: [{ team, hero: 'owl', controller: 'normal' }],
    options: { structures: false, waves: false, neutrals: true, laneStart: false, prematchS: 0 } });
  const ctx = sim.ctx as { map: MapData } & typeof sim.ctx;
  ctx.map = { ...ctx.map, thickets: ctx.map.thickets.map((t, i) => (safe.includes(i) ? { ...t, safe: true } : t)) };
  const due = ctx.objectives.campAt!;
  due.forEach((_, i) => (due[i] = camps.includes(i) ? sim.tick + 1 : Number.MAX_SAFE_INTEGER));
  const h = ctx.store.list('hero')[0]!;
  const y = ctx.physics.groundHeight(at.x, at.z, 1) ?? 0;
  ctx.effects.apply({ kind: 'teleport', to: 'point', face: 'keep' }, { entity: h.id, point: { x: at.x, y, z: at.z }, dir: { x: 0, y: 0, z: 1 } },
    { source: h.id, team, via: 'weapon', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...h.pos } });
  return { sim, h, bot: () => botsOf(sim.ctx)[0]! };
}

const flags = (b: Bot): number => Object.values((b.debug().wallFlags ?? {}) as Record<string, number>).reduce((a, n) => a + n, 0);
const campOf = (sim: Sim, b: Bot): number | null | undefined => sim.ctx.store.getKind(b.debug().target as number, 'unit')?.unit.camp;

describe('D-AI-023 farming: a clear shot, the wall watch, the safe band', () => {
  it('a wall between it and the camp: it walks to a clear shot instead of standing and aiming at the wall', async () => {
    // Camp 25's room wall stands between (-23, 162) and the creatures 9 m away.
    const { sim, h, bot } = await farmer('dusk', [25], { x: -23, z: 162 });
    const start = { ...h.pos };
    let dealt = 0;
    let early = 0;
    for (let i = 0; i < 20 * 60; i++) {
      sim.step();
      for (const e of sim.drainEvents()) if (e.type === 'damage.applied' && e.source === h.id) dealt += e.amount;
      if (i === 2 * 60) early = Math.hypot(h.pos.x - start.x, h.pos.z - start.z);
    }
    expect(early, 'on its way within 2 s').toBeGreaterThan(2);
    expect(dealt, 'hits the camp').toBeGreaterThan(0);
    expect(flags(bot()), 'the clear-shot rule did it, not the wall watch').toBe(0);
  }, 60_000);

  it('the wall watch flags a bot standing at a wall aiming at a camp it cannot hit, and sends it round', async () => {
    // The first test's wall, the bot rooted to the spot until it is flagged (any shot that can't land and a bot that
    // doesn't move: a wall the line check misses, a ledge, a stuck walk).
    const { sim, h, bot } = await farmer('dusk', [25], { x: -23, z: 162 });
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
    // Both camps in sight. From (60, 140): camp 35 about 33 m off, camp 34 (safe) about 39 m; from (55, 115), 14 m and 53 m.
    const pick = async (at: { x: number; z: number }, hp: number): Promise<number | null | undefined> => {
      const { sim, h, bot } = await farmer('dusk', [34, 35], at, [34]);
      for (let i = 0; i < 60; i++) {
        h.health.hp = h.stats.final.maxHealth * hp;
        sim.step();
      }
      return campOf(sim, bot());
    };
    expect(await pick({ x: 60, z: 140 }, 0.5)).toBe(34);
    expect(await pick({ x: 60, z: 140 }, 1)).toBe(35);
    expect(await pick({ x: 55, z: 115 }, 0.5), 'a preference, not a rule').toBe(35);
  }, 60_000);

  it('lane targets need a line too: a mender behind a wall is passed over for one in the open, farther off', async () => {
    // Camp 25's room wall stands 2 m west of (-23, 162); the open mender is 15 m south, the walled one 9 m west. Rooted:
    // a step north-west round the wall gives it a line to both.
    const { sim, h, bot } = await farmer('dusk', [], { x: -23, z: 162 });
    sim.ctx.stats.set(h.id, 'test:root', { conditions: ['rooted'] });
    const unit = (x: number, z: number): EntityId => sim.ctx.store.spawn({
      kind: 'unit', team: 'dawn', pos: { x, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.4,
      unit: { type: 'mender', lane: 'riverbank', height: 0.8, owner: null, summon: null, target: null, attacking: false },
      health: { hp: 400, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
      stats: sim.ctx.stats.create({ maxHealth: 400, moveSpeed: 0 }), statuses: [],
    }).id;
    const walled = unit(-32, 162);
    const open = unit(-23, 147);
    const picks = new Set<unknown>();
    for (let i = 0; i < 60; i++) {
      sim.step();
      picks.add(bot().debug().target);
    }
    expect(picks.has(walled), 'never the walled mender').toBe(false);
    expect(picks.has(open), 'the one it can hit').toBe(true);
  }, 60_000);
});
