/**
 * Updraft cables as arc-length polylines, and the latch reach (GDD §3.7, D-EP-039): a hero can latch anywhere along a
 * cable when its feet are within UPDRAFT.reach horizontally of the cable's line on the ground with the cable
 * UPDRAFT.reachAboveMin–reachAboveMax above them, or within UPDRAFT.airReach of the cable itself. In a Roost, a cable's
 * end over the spawn is a hub (D-SYS-023): within UPDRAFT.hubReach of it the faced lane's cable is in reach there.
 */
import type { MapData, PhysicsService, Vec3 } from '../core/contracts';
import { clamp } from '../core/math';
import { makeLine } from '../core/updrafts';
import type { Line } from '../core/updrafts';
import { UPDRAFT } from '../data/movement';
import * as dmath from '../core/dmath';

// The cable polylines moved to core/updrafts.ts, for world and ai too (D-SYS-018).
export { arcLengthAt, makeLine, pointOnLine } from '../core/updrafts';
export type { Line } from '../core/updrafts';

/** A cable point in reach: which Updraft, where, its arc length `t`, and the 3D distance `d` from the feet. */
export interface Reach {
  updraft: number;
  readonly point: Vec3;
  t: number;
  d: number;
}

export interface Updrafts {
  readonly lines: readonly Line[];
  /** Fills `out` with the nearest cable point in latch reach of feet at `pos`; false when none is. */
  reach(pos: Vec3, out: Reach): boolean;
  /**
   * Fills `out` with the end of the cable a hero at `pos` facing `yaw` boards at a Roost hub: of the hub ends within
   * UPDRAFT.hubReach and above the feet, the one whose way out is nearest the facing (within 90°). False when none is.
   */
  hub(pos: Vec3, yaw: number, out: Reach): boolean;
  /** PhysicsService.updraftInReach. */
  readonly service: NonNullable<PhysicsService['updraftInReach']>;
}

/** A cable end over a spawn: the cable, the end's arc and point, and the unit ground direction out along the cable. */
interface Hub {
  readonly updraft: number;
  readonly t: number;
  readonly point: Vec3;
  readonly outX: number;
  readonly outZ: number;
}

export function createUpdrafts(map: MapData): Updrafts {
  const lines = map.updrafts.map((u) => makeLine(u.points));
  const reachSq = UPDRAFT.reach * UPDRAFT.reach;
  const airSq = UPDRAFT.airReach * UPDRAFT.airReach;
  const hubSq = UPDRAFT.hubReach * UPDRAFT.hubReach;
  const hubs: Hub[] = [];
  lines.forEach((l, i) => {
    const n = l.points.length;
    for (const [end, next, t] of [[0, 1, 0], [n - 1, n - 2, l.length]] as const) {
      const a = l.points[end];
      const b = l.points[next];
      if (!a || !b || !map.spawns.some((s) => (s.pos.x - a.x) ** 2 + (s.pos.z - a.z) ** 2 <= hubSq)) continue;
      const len = dmath.hypot(b.x - a.x, b.z - a.z) || 1;
      hubs.push({ updraft: i, t, point: a, outX: (b.x - a.x) / len, outZ: (b.z - a.z) / len });
    }
  });

  /** Nearest in-reach point on segment a→b (arc length `start` at a) of line `i`, if better than `out` so far. */
  const segment = (i: number, a: Vec3, b: Vec3, start: number, p: Vec3, out: Reach): boolean => {
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const ez = b.z - a.z;
    // The segment's length is only needed for a point in reach (most segments are far), so it is worked out there.
    let found = false;
    // The column: the point above the feet's nearest spot on the cable's ground line.
    const lenH2 = ex * ex + ez * ez;
    const th = lenH2 > 0 ? clamp(((p.x - a.x) * ex + (p.z - a.z) * ez) / lenH2, 0, 1) : 0;
    const hx = a.x + ex * th - p.x;
    const hz = a.z + ez * th - p.z;
    const above = a.y + ey * th - p.y;
    if (hx * hx + hz * hz <= reachSq && above >= UPDRAFT.reachAboveMin && above <= UPDRAFT.reachAboveMax) {
      const d = dmath.hypot(hx, above, hz);
      if (d < out.d) {
        set(out, i, a, ex, ey, ez, th, start + dmath.hypot(ex, ey, ez) * th, d);
        found = true;
      }
    }
    // Close to the cable itself (an airborne hero beside or above it).
    const len2 = ex * ex + ey * ey + ez * ez;
    const t = len2 > 0 ? clamp(((p.x - a.x) * ex + (p.y - a.y) * ey + (p.z - a.z) * ez) / len2, 0, 1) : 0;
    const dx = a.x + ex * t - p.x;
    const dy = a.y + ey * t - p.y;
    const dz = a.z + ez * t - p.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 <= airSq && d2 < out.d * out.d) {
      set(out, i, a, ex, ey, ez, t, start + dmath.hypot(ex, ey, ez) * t, Math.sqrt(d2));
      found = true;
    }
    return found;
  };

  const reach = (pos: Vec3, out: Reach): boolean => {
    out.d = Number.POSITIVE_INFINITY;
    let found = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i] as Line;
      for (let k = 1; k < l.points.length; k++) {
        const a = l.points[k - 1];
        const b = l.points[k];
        if (a && b && segment(i, a, b, l.cum[k - 1] ?? 0, pos, out)) found = true;
      }
    }
    return found;
  };

  const hub = (pos: Vec3, yaw: number, out: Reach): boolean => {
    // Facing on the ground (D-ARCH-008: yaw 0 looks +z, +yaw turns toward +x).
    const fx = dmath.sin(yaw);
    const fz = dmath.cos(yaw);
    let best = 0;
    for (const c of hubs) {
      const dx = c.point.x - pos.x;
      const dz = c.point.z - pos.z;
      const along = fx * c.outX + fz * c.outZ;
      if (along <= best || dx * dx + dz * dz > hubSq || c.point.y <= pos.y) continue;
      best = along;
      set(out, c.updraft, c.point, 0, 0, 0, 0, c.t, dmath.hypot(dx, c.point.y - pos.y, dz));
    }
    return best > 0;
  };

  const scratch: Reach = { updraft: -1, point: { x: 0, y: 0, z: 0 }, t: 0, d: 0 };
  return {
    lines,
    reach,
    hub,
    service: (pos) => (reach(pos, scratch) ? { updraft: scratch.updraft, point: { ...scratch.point }, t: scratch.t } : null),
  };
}

function set(out: Reach, i: number, a: Vec3, ex: number, ey: number, ez: number, f: number, t: number, d: number): void {
  out.updraft = i;
  const p = out.point;
  p.x = a.x + ex * f;
  p.y = a.y + ey * f;
  p.z = a.z + ez * f;
  out.t = t;
  out.d = d;
}
