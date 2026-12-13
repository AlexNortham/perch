/**
 * Updraft cables as arc-length polylines, and who owns which stretch of them (D-SYS-018). Shared by physics (riding),
 * world (claiming, fledgling rides) and ai (when to ride). Pure: no state, no context.
 *
 * Ownership is `ObjectiveState.updrafts[i]`: one entry per UPDRAFT_CLAIM.segmentM stretch of cable i, from its first
 * point; segment k covers arc [k·segmentM, (k+1)·segmentM).
 */
import type { PlayerTeam, Team, Vec3 } from './contracts';
import { clamp } from './math';
import { UPDRAFT_CLAIM } from '../data/world';
import * as dmath from './dmath';

/** An Updraft polyline with cumulative lengths. */
export interface Line {
  readonly points: readonly Vec3[];
  readonly cum: readonly number[];
  readonly length: number;
}

export function makeLine(points: readonly Vec3[]): Line {
  const cum = [0];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) length += dmath.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    cum.push(length);
  }
  return { points, cum, length };
}

/** Point at arc length `s` (clamped) into `out`, unit tangent into `tan`. */
export function pointOnLine(line: Line, s: number, out: Vec3, tan: Vec3): void {
  let i = 1;
  while (i < line.points.length - 1 && (line.cum[i] ?? 0) < s) i++;
  const a = line.points[i - 1];
  const b = line.points[i];
  const start = line.cum[i - 1] ?? 0;
  const end = line.cum[i] ?? 0;
  if (!a || !b) return;
  const t = end > start ? clamp((s - start) / (end - start), 0, 1) : 0;
  const len = end - start || 1;
  tan.x = (b.x - a.x) / len;
  tan.y = (b.y - a.y) / len;
  tan.z = (b.z - a.z) / len;
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;
}

/** Arc length of the cable point nearest `p` (3D). */
export function arcLengthAt(line: Line, p: Vec3): number {
  let best = 0;
  let bestD2 = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.points.length; i++) {
    const a = line.points[i - 1] as Vec3;
    const b = line.points[i] as Vec3;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const ez = b.z - a.z;
    const len2 = ex * ex + ey * ey + ez * ez;
    const f = len2 > 0 ? clamp(((p.x - a.x) * ex + (p.y - a.y) * ey + (p.z - a.z) * ez) / len2, 0, 1) : 0;
    const dx = a.x + ex * f - p.x;
    const dy = a.y + ey * f - p.y;
    const dz = a.z + ez * f - p.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = (line.cum[i - 1] ?? 0) + f * ((line.cum[i] ?? 0) - (line.cum[i - 1] ?? 0));
    }
  }
  return best;
}

/** The cable's stretches and their owners (null: neither flock). */
export type Owners = readonly (PlayerTeam | null)[];

/** How many UPDRAFT_CLAIM.segmentM stretches a cable this long has (at least one). */
export const segmentCount = (length: number): number => Math.max(1, Math.ceil(length / UPDRAFT_CLAIM.segmentM));

/** The stretch under arc `s`. */
export const segmentAt = (owners: Owners, s: number): number =>
  clamp(Math.floor(s / UPDRAFT_CLAIM.segmentM), 0, owners.length - 1);

/** True when `team` may ride (or latch) at arc `s`: there is no ownership, or the stretch there is its own. */
export const mayRide = (owners: Owners | undefined, s: number, team: Team): boolean =>
  !owners || owners[segmentAt(owners, s)] === team;

/**
 * How far a `team` rider at arc `s`, heading `dir`, can go on its own flock's stretches: the arc where they end (past
 * the cable's far end when they run to it). `s` itself when the stretch at `s` isn't its own.
 */
export function ownedTo(owners: Owners, s: number, dir: 1 | -1, team: Team): number {
  let k = segmentAt(owners, s);
  if (owners[k] !== team) return s;
  const seg = UPDRAFT_CLAIM.segmentM;
  if (dir > 0) {
    while (k + 1 < owners.length && owners[k + 1] === team) k++;
    return (k + 1) * seg;
  }
  while (k > 0 && owners[k - 1] === team) k--;
  return k * seg;
}

/** The cable point nearest (x, z) on the ground plane: arc `s` and horizontal distance squared `d2`. */
export function projectFlat(line: Line, x: number, z: number, out: { s: number; d2: number }): void {
  out.d2 = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.points.length; i++) {
    const a = line.points[i - 1] as Vec3;
    const b = line.points[i] as Vec3;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len2 = ex * ex + ez * ez;
    const f = len2 > 0 ? clamp(((x - a.x) * ex + (z - a.z) * ez) / len2, 0, 1) : 0;
    const dx = a.x + ex * f - x;
    const dz = a.z + ez * f - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < out.d2) {
      out.d2 = d2;
      out.s = (line.cum[i - 1] ?? 0) + f * ((line.cum[i] ?? 0) - (line.cum[i - 1] ?? 0));
    }
  }
}
