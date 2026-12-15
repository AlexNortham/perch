/**
 * Updraft ownership (D-SYS-018, docs/reference/zipline-reference.md): each lane's cable is owned in short stretches,
 * held in `ctx.objectives.updrafts`. At 0:00 each flock owns its end of the cable up to its Hawk's station (where the
 * start ride drops it, D-ARCH-036) and the middle is no one's. That split holds through the lane phase: nothing claims on
 * a cable until a tower in its lane falls (D-SYS-023, as the reference's lane lines stay put until a Guardian falls).
 * From then, every tick, fledglings on foot under a stretch claim it for their flock, unless the other flock's are under
 * it too, or it lies in the other flock's base hold (its Roost spur and UPDRAFT_CLAIM.baseHoldM past its gate).
 *
 * Fledglings also ride: a new fledgling boards its lane's cable at the gate and rides its flock's stretches to just
 * short of the front at the reference's zipline speed, then drops and marches on. Damage, a stun or a root drops it early, as a shot-down trooper does
 * in the reference. It drops only over its lane's floor (within the lane's half-width, on ground at the lane's height
 * there), so never onto the ring's hall roof under the Riverbank cable: elsewhere it rides on to the next such point.
 * Heroes' riding is in physics (controller.ts).
 */
import { PLAYER_TEAMS } from '../core/contracts';
import type { LaneId, PlayerTeam, SimContext, UnitEntity, Vec3 } from '../core/contracts';
import { TICK_SECONDS } from '../data/core';
import { UPDRAFT_CLAIM } from '../data/world';
import { laneGeom } from '../ai/lanes';
import { arcLengthAt, makeLine, ownedTo, pointOnLine, projectFlat, segmentCount } from '../core/updrafts';
import type { Line } from '../core/updrafts';
import * as dmath from '../core/dmath';

/** A fledgling riding out: which cable, its arc, the way it rides, and its HP when it boarded. */
export interface UnitRide {
  readonly line: number;
  s: number;
  readonly dir: 1 | -1;
  readonly hp: number;
  /** m/s (UPDRAFT_CLAIM.rideSpeed for its lane). */
  readonly speed: number;
  /** Metres to the right of the cable (its file in the column). */
  readonly side: number;
}

export interface UpdraftClaims {
  /** On when the match has ownership (waves and structures); otherwise nothing claims and fledglings walk. */
  readonly on: boolean;
  /** World phase, after the fledglings: claim the stretches over fledglings on foot. */
  update(): void;
  /** A ride out for a fledgling just spawned at `pos` (feet), or null when the front is too close to ride to. */
  board(e: UnitEntity, side: number): UnitRide | null;
  /** Movement phase: move a riding fledgling along; false when it has dropped off (it then walks). */
  ride(e: UnitEntity, r: UnitRide): boolean;
}

const BITS: Readonly<Record<PlayerTeam, number>> = { dawn: 1, dusk: 2 };
/** Ground within this of the lane's height at that point is the lane's floor (the hall roof's lowest tier is 3.9 m up). */
const FLOOR_M = 1;

export function createUpdraftClaims(ctx: SimContext): UpdraftClaims {
  const { map, objectives } = ctx;
  const lines = map.updrafts.map((u) => makeLine(u.points));
  const on = !!ctx.config.options.waves && !!ctx.config.options.structures && lines.length > 0;
  const lineOf = new Map<LaneId, number>(map.updrafts.map((u, i) => [u.lane, i]));
  const seg = UPDRAFT_CLAIM.segmentM;
  const geoms = map.updrafts.map((u) => {
    const lane = map.lanes.find((l) => l.id === u.lane);
    return lane ? laneGeom(lane) : undefined;
  });
  /** Whether the ground under a rider at p (feet) on cable i is its lane's floor: where it may drop. */
  const overFloor = (i: number, p: Vec3): boolean => {
    const g = geoms[i];
    if (!g) return true;
    const at = g.project(p);
    if (at.off > g.halfWidth) return false;
    const y = ctx.physics.groundHeight(p.x, p.z, p.y);
    return y !== null && Math.abs(y - g.at(at.s).y) <= FLOOR_M;
  };
  /** Per cable and flock: which way it rides out from its own end (+1 from the first point). */
  const out = lines.map((line) => {
    const home = (team: PlayerTeam): Vec3 | undefined => map.spawns.find((s) => s.team === team)?.pos;
    const first = line.points[0] as Vec3;
    const last = line.points[line.points.length - 1] as Vec3;
    const near = (p: Vec3 | undefined, q: Vec3): number => (p ? dmath.hypot(p.x - q.x, p.z - q.z) : 0);
    const dawn: 1 | -1 = near(home('dawn'), first) <= near(home('dawn'), last) ? 1 : -1;
    return { dawn, dusk: -dawn as 1 | -1 };
  });
  /** Per cable: segments nobody but the owner can claim, as [first, last] index ranges per flock (spur, gate and on). */
  const holds = lines.map((line, i) => {
    const n = segmentCount(line.length);
    const path = map.lanes.find((l) => l.id === map.updrafts[i]?.lane)?.path ?? [];
    const gate0 = path[0] ? arcLengthAt(line, path[0]) : 0;
    const gate1 = path[path.length - 1] ? arcLengthAt(line, path[path.length - 1] as Vec3) : line.length;
    const fromStart = { lo: 0, hi: Math.min(n, Math.ceil((gate0 + UPDRAFT_CLAIM.baseHoldM) / seg)) - 1 };
    const fromEnd = { lo: Math.max(0, n - Math.ceil((line.length - gate1 + UPDRAFT_CLAIM.baseHoldM) / seg)), hi: n - 1 };
    const o = out[i] as { dawn: 1 | -1 };
    return o.dawn > 0 ? { dawn: fromStart, dusk: fromEnd } : { dawn: fromEnd, dusk: fromStart };
  });

  if (on) {
    objectives.updrafts = lines.map((line, i) => {
      const owners: (PlayerTeam | null)[] = Array<PlayerTeam | null>(segmentCount(line.length)).fill(null);
      const stations = map.updrafts[i]?.stations ?? [];
      for (const team of PLAYER_TEAMS) {
        const dir = out[i]?.[team] ?? 1;
        // To its Hawk's station, never past the middle (D-ARCH-036's start drop); the middle without a Hawk.
        const hawk = map.structures.find((a) => a.type === 'hawk' && a.team === team && a.lane === map.updrafts[i]?.lane);
        let reach = line.length / 2;
        if (hawk && stations.length > 0) {
          const at = stations.reduce((b, s) => (dmath.hypot(s.x - hawk.pos.x, s.z - hawk.pos.z) < dmath.hypot(b.x - hawk.pos.x, b.z - hawk.pos.z) ? s : b));
          reach = dir > 0 ? Math.min(arcLengthAt(line, at), reach) : Math.max(arcLengthAt(line, at), reach);
        }
        owners.forEach((_, k) => {
          if (dir > 0 ? k * seg < reach : (k + 1) * seg > reach) owners[k] = team;
        });
      }
      return owners;
    });
    objectives.updraftsOpen = lines.map(() => false);
    // The lane phase ends on a cable when a tower in its lane falls (still in the store: despawn is deferred).
    ctx.bus.on('entity.died', (ev) => {
      if (ev.victimKind !== 'structure' || (ev.victimType !== 'hawk' && ev.victimType !== 'heron')) return;
      const lane = ctx.store.getKind(ev.victim, 'structure')?.structure.lane;
      const i = lane == null ? undefined : lineOf.get(lane);
      if (i !== undefined && objectives.updraftsOpen) objectives.updraftsOpen[i] = true;
    });
  }

  // Claiming: which flocks have a fledgling on foot under each stretch this tick (BITS), and the stretches touched.
  const under = lines.map((line) => new Uint8Array(segmentCount(line.length)));
  const touched: number[] = [];
  const at = { s: 0, d2: 0 };
  const underSq = UPDRAFT_CLAIM.underM * UPDRAFT_CLAIM.underM;
  const P = { x: 0, y: 0, z: 0 };
  const TAN = { x: 0, y: 0, z: 0 };

  return {
    on,
    update() {
      const owned = objectives.updrafts;
      const open = objectives.updraftsOpen;
      if (!on || !owned || !open?.some(Boolean)) return;
      for (const u of ctx.store.list('unit')) {
        const lane = u.unit.lane;
        if (lane === null || u.unit.updraft != null || u.health.dead || u.team === 'neutral') continue;
        const i = lineOf.get(lane);
        const line = i === undefined ? undefined : lines[i];
        if (i === undefined || !line || !open[i]) continue;
        projectFlat(line, u.pos.x, u.pos.z, at);
        if (at.d2 > underSq) continue;
        const marks = under[i] as Uint8Array;
        const k = Math.min(marks.length - 1, Math.floor(at.s / seg));
        if (marks[k] === 0) touched.push(i, k);
        marks[k] = (marks[k] as number) | BITS[u.team];
      }
      for (let j = 0; j < touched.length; j += 2) {
        const i = touched[j] as number;
        const k = touched[j + 1] as number;
        const marks = under[i] as Uint8Array;
        const bits = marks[k] as number;
        marks[k] = 0;
        const team: PlayerTeam | null = bits === BITS.dawn ? 'dawn' : bits === BITS.dusk ? 'dusk' : null;
        const owners = owned[i];
        if (!team || !owners || owners[k] === team) continue;
        const enemy: PlayerTeam = team === 'dawn' ? 'dusk' : 'dawn';
        const hold = holds[i]?.[enemy];
        if (hold && k >= hold.lo && k <= hold.hi) continue;
        owners[k] = team;
      }
      touched.length = 0;
    },
    board(e, side) {
      const owned = objectives.updrafts;
      const i = e.unit.lane === null ? undefined : lineOf.get(e.unit.lane);
      const line = i === undefined ? undefined : lines[i];
      const owners = i === undefined ? undefined : owned?.[i];
      if (!on || i === undefined || !line || !owners || e.team === 'neutral') return null;
      const dir = out[i]?.[e.team] ?? 1;
      const s = arcLengthAt(line, e.pos);
      if (dir * (dropAt(owners, line, s, dir, e.team) - s) < UPDRAFT_CLAIM.minRideM) return null;
      const r: UnitRide = { line: i, s, dir, hp: e.health.hp, speed: UPDRAFT_CLAIM.rideSpeed[map.updrafts[i]?.lane ?? 'riverbank'], side };
      e.unit.updraft = i;
      place(e, r, line);
      return r;
    },
    ride(e, r) {
      const line = lines[r.line] as Line;
      const owners = objectives.updrafts?.[r.line];
      const cond = e.stats.conditions;
      const to = owners ? dropAt(owners, line, r.s, r.dir, e.team as PlayerTeam) : r.s;
      const left = r.dir * (to - r.s);
      if (left <= 0 || e.health.hp < r.hp || cond.has('stunned') || cond.has('rooted')) {
        // Not over its lane's floor (a roof under the cable): it rides on to where it is, never past the far end.
        const end = r.dir > 0 ? line.length : 0;
        if (r.s !== end && !overFloor(r.line, e.pos)) {
          r.s = r.dir > 0 ? Math.min(end, r.s + r.speed * TICK_SECONDS) : Math.max(end, r.s - r.speed * TICK_SECONDS);
          place(e, r, line);
          return true;
        }
        e.unit.updraft = null;
        e.vel.x = 0;
        e.vel.y = 0;
        e.vel.z = 0;
        return false;
      }
      r.s += r.dir * Math.min(r.speed * TICK_SECONDS, left);
      place(e, r, line);
      return true;
    },
  };

  /** Where a fledgling riding `dir` from `s` drops: short of its flock's front, never past the cable's far end. */
  function dropAt(owners: readonly (PlayerTeam | null)[], line: Line, s: number, dir: 1 | -1, team: PlayerTeam): number {
    const front = Math.min(line.length, Math.max(0, ownedTo(owners, s, dir, team)));
    return front - dir * UPDRAFT_CLAIM.dropShortM;
  }

  /** On the cable at the ride's arc, `side` metres to its right, hanging just under the drawn cable, facing the ride. */
  function place(e: UnitEntity, r: UnitRide, line: Line): void {
    pointOnLine(line, r.s, P, TAN);
    const fx = TAN.x * r.dir;
    const fz = TAN.z * r.dir;
    e.pos.x = P.x - fz * r.side;
    e.pos.y = P.y + UPDRAFT_CLAIM.hangAboveM;
    e.pos.z = P.z + fx * r.side;
    e.vel.x = fx * r.speed;
    e.vel.y = 0;
    e.vel.z = fz * r.speed;
    if (Math.abs(fx) + Math.abs(fz) > 0) e.yaw = dmath.atan2(fx, fz);
  }
}
