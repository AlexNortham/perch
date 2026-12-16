/**
 * The siege-proof player (W4): a scripted aim-and-fire agent for one Owl in the real Play match (main map, waves and
 * structures, no neutrals, no bots). Shared by the headless proof (tests/siege-proof.test.ts) and the browser
 * replay (`?scene=replay`, D-ARCH-020). It reads state to choose where to walk and where to look, as a player reads
 * the screen, and returns one ordinary PlayerCommand per tick. It never writes state and uses no win helper. It walks
 * out of the base onto Riverbank, keeps behind its own wave, shoots enemy fledglings and each open Dusk structure (a
 * Hawk or Heron from inside its range, which its range gate needs, D-SYS-020; the rest from outside their reach), and
 * the Patron's phase-two heart. Where it walks and stands comes from the map: the nav graph out of the base, then arc
 * length along the Riverbank lane and the structures' positions, so it runs on any main map (the ring's included).
 */
import { Button, IDLE_COMMAND, LAYERS_SOLID } from '../core/contracts';
import type { Entity, EntityId, HeroId, PlayerCommand, Sim, StructureEntity, Vec3 } from '../core/contracts';
import { aimRay, muzzlePoint, rightDir } from '../core/aim';
import * as dmath from '../core/dmath';
import { DEFENCE, STRUCTURE_RADIUS } from '../data/world';
import { NAV } from '../data/ai';
import { laneGeom } from './lanes';
import { navFor } from './nav';

export const SIEGE_HERO: HeroId = 'owl';
export const SIEGE_ROUTE = ['hawk', 'heron', 'warden', 'shrine', 'patron'] as const;
/** Out of the base along the nav graph, on foot (walks and drops), to this arc length of the Riverbank lane. */
const EXIT_S = 4;
/** The exit keeps this far (plus the radius) from a structure's centre: the graph runs through the small ones. */
const EXIT_CLEAR_M = 1.5;
/** Fledglings closer than this are shot first; farther ones only when no structure is open. */
const THREAT_M = 20;
const UNIT_REACH_M = 45;
const STRUCTURE_REACH_M = 60;
/** Stay this far behind the own wave's front fledgling. */
const BEHIND_WAVE_M = 4;
/** Walking up the lane: aim this far ahead along it (the ring's lanes bend); within STEP_ASIDE_M of the stand's arc, at the stand. */
const AHEAD_M = 6;
const STEP_ASIDE_M = 3;
/**
 * Stands (D-SYS-020 range gate): this far inside a Hawk's or Heron's range, this far outside a Warden's reach; a Shrine
 * from this far aside of the lane line and this far at least from the Patron; the Patron from this far.
 */
const INSIDE_M = 4;
const OUTSIDE_M = 5;
const SHRINE_ASIDE_M = 8;
const PATRON_CLEAR_M = 45;
const PATRON_STAND_M = 44;
/** A Shrine's stand is at most this far from it (inside STRUCTURE_REACH_M). */
const SHRINE_SHOT_M = 58;
const EYE_M = 1.6;

/** The agent for hero `me` in `sim`: call it once per tick for that tick's command. */
export function siegeAgent(sim: Sim, me: EntityId): () => PlayerCommand {
  const ctx = sim.ctx;
  const body = ctx.heroes[SIEGE_HERO].def.body;
  const alive = (e: Entity): boolean => !e.removed && !('health' in e && e.health.dead);
  const geom = laneGeom(ctx.map.lanes.find((l) => l.id === 'riverbank')!);
  const flat = (a: { x: number; z: number }, b: { x: number; z: number }): number => dmath.hypot(a.x - b.x, a.z - b.z);
  let leg = 0;
  let yaw = 0;
  let pitch = 0;

  /**
   * The way out of the base, from the spawn: the nav route on foot to the lane, with a waypoint on a structure's anchor
   * moved beside it (out to its radius plus EXIT_CLEAR_M, across the route, on the side nearer the lane).
   */
  const exit = ((): { x: number; z: number }[] => {
    const nav = navFor(ctx.map);
    const onFoot = { ...NAV.cost, jump: Infinity, dashJump: Infinity, mantle: Infinity, vine: Infinity };
    const goal = geom.at(EXIT_S);
    const route = nav.route(nav.nearest(ctx.store.getKind(me, 'hero')!.pos), nav.nearest(goal), onFoot);
    const pts = route ? route.nodes.map((i) => nav.node(i)) : [goal];
    return pts.map((p, i) => {
      const s = ctx.map.structures.find((t) => flat(t.pos, p) < STRUCTURE_RADIUS[t.type] + EXIT_CLEAR_M);
      if (!s) return { x: p.x, z: p.z };
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(pts.length - 1, i + 1)]!;
      const len = flat(a, b) || 1;
      const r = STRUCTURE_RADIUS[s.type] + EXIT_CLEAR_M;
      const side = [1, -1].map((k) => ({ x: s.pos.x - ((b.z - a.z) / len) * r * k, z: s.pos.z + ((b.x - a.x) / len) * r * k }));
      return flat(side[0]!, goal) <= flat(side[1]!, goal) ? side[0]! : side[1]!;
    });
  })();

  const arc = (p: Vec3): number => geom.project(p).s;
  /** Back down the lane from arc s (whole metres) to the first lane point at least d from p. */
  const backFrom = (s: number, p: Vec3, d: number): number => {
    let k = Math.floor(s);
    while (k > 0 && flat(geom.at(k), p) < d) k--;
    return k;
  };
  const sees = (from: Vec3, e: Entity): boolean => inSight({ x: from.x, y: from.y + EYE_M, z: from.z }, aimPoint(e), e.id);
  const stands = new Map<EntityId, { s: number; side: number }>();
  /**
   * Where to stand for each Dusk structure, as arc length and metres right of the lane line: INSIDE_M inside a Hawk's or
   * a Heron's range, behind the wave that draws its fire; OUTSIDE_M outside a Warden's reach; a Shrine from beside the
   * lane line (the far side first: on a walled base it looks through the far side of the gate), in sight and range of it
   * and PATRON_CLEAR_M from the Patron; the Patron from PATRON_STAND_M down the lane.
   */
  const standFor = (s: StructureEntity): { s: number; side: number } => {
    const known = stands.get(s.id);
    if (known) return known;
    const patron = ctx.store.list('structure').find((t) => t.team === s.team && t.structure.type === 'patron');
    let out = { s: geom.length / 2, side: 0 };
    switch (s.structure.type) {
      case 'hawk': out = { s: backFrom(arc(s.pos), s.pos, DEFENCE.hawk.range - INSIDE_M), side: 0 }; break;
      case 'heron': out = { s: backFrom(arc(s.pos), s.pos, DEFENCE.heron.range - INSIDE_M), side: 0 }; break;
      case 'warden': out = { s: backFrom(arc(s.pos), s.pos, DEFENCE.warden.range + OUTSIDE_M), side: 0 }; break;
      case 'shrine': {
        const end = geom.at(geom.length);
        const d = geom.dir(geom.length);
        // Right of Dawn's walk is (−dz, dx) (lanes.ts); the far side is away from the Shrine.
        const right = Math.sign((s.pos.x - end.x) * -d.z + (s.pos.z - end.z) * d.x) || 1;
        for (let k = Math.floor(geom.length); k > 0 && out.side === 0; k--) {
          for (const side of [-right * SHRINE_ASIDE_M, right * SHRINE_ASIDE_M]) {
            const p = geom.at(k, side);
            if ((patron && flat(p, patron.pos) < PATRON_CLEAR_M) || flat(p, s.pos) > SHRINE_SHOT_M) continue;
            const y = ctx.physics.groundHeight(p.x, p.z, p.y + EYE_M);
            if (y !== null && sees({ ...p, y }, s)) {
              out = { s: k, side };
              break;
            }
          }
        }
        break;
      }
      default: out = { s: patron ? backFrom(geom.length, patron.pos, PATRON_STAND_M) : geom.length, side: 0 };
    }
    stands.set(s.id, out);
    return out;
  };

  const nextStructure = (): StructureEntity | undefined => {
    const open = ctx.store.list('structure').filter((s) => s.team === 'dusk' && alive(s) && s.structure.lane !== 'hedgerow' && s.structure.lane !== 'pinewood');
    for (const type of SIEGE_ROUTE) {
      const found = open.filter((s) => s.structure.type === type).sort((a, b) => geom.project(a.pos).off - geom.project(b.pos).off || a.id - b.id);
      if (found[0]) return found[0];
    }
    return undefined;
  };
  const aimPoint = (e: Entity): Vec3 => {
    const up = e.kind === 'structure' ? e.structure.body.height / 2 : e.kind === 'unit' ? e.unit.height / 2 : 1;
    return e.kind === 'structure' && e.structure.weakPoint ? e.structure.weakPoint.centre : { x: e.pos.x, y: e.pos.y + up, z: e.pos.z };
  };
  const inSight = (from: Vec3, p: Vec3, target: EntityId): boolean => {
    const d = { x: p.x - from.x, y: p.y - from.y, z: p.z - from.z };
    const len = dmath.hypot(d.x, d.y, d.z);
    const hit = ctx.physics.raycast(from, { x: d.x / len, y: d.y / len, z: d.z / len }, len, LAYERS_SOLID, me);
    return !hit || hit.entity === target || hit.distance > len - 1;
  };

  return () => {
    const h = ctx.store.getKind(me, 'hero')!;
    if (h.health.dead) {
      leg = 0;
      return IDLE_COMMAND;
    }
    const goal = nextStructure();
    let to = exit[leg];
    if (to && flat(h.pos, to) < 1.5) leg++;
    if (!to) {
      // Up the lane, never ahead of the own Riverbank wave: its fledglings draw the towers and the enemy wave. With the
      // Wardens down a Shrine's stand is outside every reach, so it is held however the wave comes and goes: fledglings
      // ride out to the front (D-SYS-018), and the wave's front jumps about the gate.
      const stand = goal ? standFor(goal) : { s: geom.length / 2, side: 0 };
      const me = arc(h.pos);
      const ours = ctx.store.list('unit').filter((u) => u.team === 'dawn' && alive(u) && u.unit.lane === 'riverbank');
      const front = ours.reduce((s, u) => Math.max(s, arc(u.pos)), -Infinity);
      const s = goal?.structure.type === 'shrine' ? stand.s : Math.min(stand.s, front - BEHIND_WAVE_M, Number.isFinite(front) ? Infinity : me);
      // Along the lane's open centre line, stepping aside only at the stand point (the river bank has edges).
      to = Math.abs(me - s) > STEP_ASIDE_M ? geom.at(me + Math.max(-AHEAD_M, Math.min(AHEAD_M, s - me))) : geom.at(s, stand.side);
    }

    const dist = (e: Entity): number => dmath.hypot(e.pos.x - h.pos.x, e.pos.z - h.pos.z);
    const foes = ctx.store.list('unit').filter((u) => u.team === 'dusk' && alive(u)).sort((a, b) => dist(a) - dist(b) || a.id - b.id);
    const muzzle = muzzlePoint(h.pos, h.yaw, body, h.motor.crouching);
    let target: Entity | undefined;
    if (foes[0] && dist(foes[0]) < THREAT_M) target = foes[0];
    else if (goal && !goal.stats.conditions.has('invulnerable') && dist(goal) < STRUCTURE_REACH_M && inSight(muzzle, aimPoint(goal), goal.id)) target = goal;
    else if (foes[0] && dist(foes[0]) < UNIT_REACH_M) target = foes[0];

    const dx = to.x - h.pos.x;
    const dz = to.z - h.pos.z;
    const len = dmath.hypot(dx, dz);
    if (target) {
      // The camera sits behind and beside the pivot, so turning moves it: iterate until the crosshair is on the point.
      const p = aimPoint(target);
      for (let i = 0; i < 8; i++) {
        const ray = aimRay(h.pos, yaw, pitch, h.shoulder, body, h.motor.crouching);
        yaw = dmath.atan2(p.x - ray.origin.x, p.z - ray.origin.z);
        pitch = dmath.atan2(p.y - ray.origin.y, dmath.hypot(p.x - ray.origin.x, p.z - ray.origin.z));
      }
    } else if (len > 1) {
      yaw = dmath.atan2(dx, dz);
      pitch = 0;
    }
    // Walk toward `to` in world terms, whatever the look direction.
    const wx = len > 1 ? dx / len : 0;
    const wz = len > 1 ? dz / len : 0;
    const r = rightDir(yaw);
    const reload = h.weapon.ammo === 0 ? Button.Reload : 0;
    return {
      ...IDLE_COMMAND,
      forward: wx * dmath.sin(yaw) + wz * dmath.cos(yaw),
      right: wx * r.x + wz * r.z,
      yaw,
      pitch,
      held: (target ? Button.Fire : 0) | reload,
      pressed: reload,
    };
  };
}
