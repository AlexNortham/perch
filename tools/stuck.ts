/**
 * Stuck-unit watch (Hotfix 3.5): flags fledglings and creatures that are stuck. Read-only over a Sim, so it never
 * changes a match or its hash.
 * - **stalled:** for STALL_S it had a goal and moved under STALL_M. A goal is steering somewhere (horizontal vel), or,
 *   for a fledgling, chasing a target it isn't attacking. Stunned, rooted, riding, asleep and summoned units are exempt.
 * - **floating:** for over AIR_S its feet were more than AIR_M above the ground under it without falling, and it was not
 *   riding a cable, displaced (knock-ups included) or summoned.
 * It looks every SAMPLE_TICKS (0.1 s). Each report carries what to look at: position, state, the target and the nearby
 * blockout geometry.
 */
import type { Entity, Sim, UnitEntity, Vec3 } from '../src/sim/core/contracts';
import { TICK_RATE } from '../src/sim/data/core';
import { CONTROLLER } from '../src/sim/data/movement';

const STALL_S = 3;
const STALL_M = 0.5;
const AIR_S = 1;
const AIR_M = 0.5;
/** vel above this (m/s) counts as steering somewhere. */
const STEER_MPS = 0.1;
/** Prims whose bounds come within this of the unit go in the report. */
const NEAR_M = 3;
const DISPLACED = 'physics:displaced';
const CELL = CONTROLLER.unitGroundCell;
const SAMPLE_TICKS = 6;
/** Dropping more than this between looks counts as falling. */
const FALL_M = 0.05;

export interface StuckReport {
  readonly kind: 'stalled' | 'floating';
  readonly tick: number;
  readonly seconds: number;
  readonly id: number;
  readonly type: string;
  readonly team: string;
  readonly lane: string | null;
  readonly pos: Vec3;
  readonly vel: Vec3;
  /** Feet above the ground under it (m); null when there is no ground below. */
  readonly aboveGround: number | null;
  readonly target: { readonly id: number; readonly kind: string; readonly pos: Vec3; readonly dist: number } | null;
  readonly attacking: boolean;
  readonly conditions: readonly string[];
  readonly camp: number | null;
  readonly near: readonly string[];
}

interface Track {
  /** Start of the current stall window: tick and position. */
  stallAt: number;
  sx: number;
  sz: number;
  /** First tick of the current float, or −1. */
  airAt: number;
  /** Feet height at the last look, to tell falling from hanging. */
  y: number;
  stalled: boolean;
  floating: boolean;
}

export interface StuckWatch {
  /** Call once after every sim.step(). */
  sample(): void;
  readonly reports: readonly StuckReport[];
}

const round = (v: Vec3): Vec3 => ({ x: Math.round(v.x * 100) / 100, y: Math.round(v.y * 100) / 100, z: Math.round(v.z * 100) / 100 });

export function createStuckWatch(sim: Sim): StuckWatch {
  const { ctx } = sim;
  const tracks = new Map<number, Track>();
  const reports: StuckReport[] = [];

  // A unit stands on the ground under the centre of its 0.25 m cell (the physics cache, rapier.ts), so it can stand a
  // few centimetres past a ledge's edge with its body still over the ledge: the ground under either point counts.
  const aboveGround = (u: UnitEntity): number | null => {
    const min = ctx.map.bounds.min;
    const cx = min.x + (Math.floor((u.pos.x - min.x) / CELL) + 0.5) * CELL;
    const cz = min.z + (Math.floor((u.pos.z - min.z) / CELL) + 0.5) * CELL;
    const a = ctx.physics.groundHeight(u.pos.x, u.pos.z, u.pos.y + 0.05);
    const b = ctx.physics.groundHeight(cx, cz, u.pos.y + 0.05);
    const g = a === null ? b : b === null ? a : Math.max(a, b);
    return g === null ? null : u.pos.y - g;
  };

  const near = (p: Vec3): string[] => {
    const out: string[] = [];
    for (const prim of ctx.map.prims) {
      if (!prim.solid) continue;
      const half = prim.shape === 'cylinder' ? prim.radius : Math.hypot(prim.size.x, prim.size.z) / 2;
      const top = prim.centre.y + (prim.shape === 'cylinder' ? prim.height : prim.size.y) / 2;
      if (Math.hypot(prim.centre.x - p.x, prim.centre.z - p.z) > half + NEAR_M) continue;
      const size = prim.shape === 'cylinder' ? `r ${prim.radius} h ${prim.height}` : `${prim.size.x}x${prim.size.y}x${prim.size.z}`;
      out.push(`${prim.shape} ${prim.material} ${size} at ${prim.centre.x.toFixed(1)},${prim.centre.y.toFixed(1)},${prim.centre.z.toFixed(1)} top ${top.toFixed(2)}`);
    }
    return out;
  };

  const report = (kind: StuckReport['kind'], u: UnitEntity): void => {
    const t: Entity | undefined = u.unit.target === null ? undefined : ctx.store.get(u.unit.target);
    reports.push({
      kind,
      tick: ctx.clock.tick,
      seconds: Math.round(ctx.clock.seconds * 10) / 10,
      id: u.id,
      type: u.unit.type,
      team: u.team,
      lane: u.unit.lane,
      pos: round(u.pos),
      vel: round(u.vel),
      aboveGround: ((g) => (g === null ? null : Math.round(g * 100) / 100))(aboveGround(u)),
      target: t
        ? { id: t.id, kind: t.kind, pos: round(t.pos), dist: Math.round(Math.hypot(t.pos.x - u.pos.x, t.pos.y - u.pos.y, t.pos.z - u.pos.z) * 100) / 100 }
        : null,
      attacking: u.unit.attacking,
      conditions: [...u.stats.conditions],
      camp: u.unit.camp ?? null,
      near: near(u.pos),
    });
  };

  return {
    reports,
    sample() {
      const now = ctx.clock.tick;
      if (now % SAMPLE_TICKS !== 0) return;
      for (const id of tracks.keys()) if (!ctx.store.get(id)) tracks.delete(id);
      for (const u of ctx.store.list('unit')) {
        if (u.unit.summon !== null || u.health.dead) continue;
        let k = tracks.get(u.id);
        if (!k) tracks.set(u.id, (k = { stallAt: now, sx: u.pos.x, sz: u.pos.z, airAt: -1, y: u.pos.y, stalled: false, floating: false }));
        const cond = u.stats.conditions;
        const riding = u.unit.updraft !== undefined && u.unit.updraft !== null;
        const displaced = u.stats.sources.has(DISPLACED);

        const exempt = riding || displaced || u.unit.asleep === true || cond.has('stunned') || cond.has('rooted');
        // A fledgling chasing a target it isn't striking has a goal; a camp creature waiting at its room wall or leash for
        // a hero outside does not (by design, GDD §7.8), so for creatures only steering counts.
        const chasing = u.unit.lane !== null && u.unit.target !== null && !u.unit.attacking;
        const goal = chasing || Math.hypot(u.vel.x, u.vel.z) > STEER_MPS;
        if (exempt || !goal || Math.hypot(u.pos.x - k.sx, u.pos.z - k.sz) >= STALL_M) {
          k.stallAt = now;
          k.sx = u.pos.x;
          k.sz = u.pos.z;
          k.stalled = false;
        } else if (!k.stalled && now - k.stallAt >= STALL_S * TICK_RATE) {
          k.stalled = true;
          report('stalled', u);
        }

        // Falling is moving, not floating: a fledgling shot off a 12 m cable is in the air for about a second.
        const falling = u.pos.y < k.y - FALL_M;
        k.y = u.pos.y;
        const h = riding || displaced || falling ? 0 : aboveGround(u);
        if (h === null || h > AIR_M) {
          if (k.airAt < 0) k.airAt = now;
          else if (!k.floating && now - k.airAt > AIR_S * TICK_RATE) {
            k.floating = true;
            report('floating', u);
          }
        } else {
          k.airAt = -1;
          k.floating = false;
        }
      }
    },
  };
}

/** One line per report, for logs. */
export const describe = (r: StuckReport): string =>
  `${r.kind} ${r.type}#${r.id} ${r.team}${r.lane ? ` ${r.lane}` : ''}${r.camp !== null ? ` camp ${r.camp}` : ''} at ${r.seconds}s ` +
  `pos ${r.pos.x},${r.pos.y},${r.pos.z} above ${r.aboveGround} vel ${r.vel.x},${r.vel.y},${r.vel.z} ` +
  `target ${r.target ? `${r.target.kind}#${r.target.id} ${r.target.dist} m at ${r.target.pos.x},${r.target.pos.y},${r.target.pos.z}` : 'none'} ` +
  `${r.attacking ? 'attacking ' : ''}[${r.conditions.join(',')}] near: ${r.near.slice(0, 4).join(' | ') || 'nothing'}`;
