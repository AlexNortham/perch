/**
 * Void carving (map assessment 13.2 item 4): the ground is solid boxes, and one list of voids (arms, ramps, arena,
 * cellars, passages, deep lines) is cut out of it. Each void empties its rectangle from its floor to its ceiling
 * (Infinity: open to the sky). The result is axis-aligned boxes, merged where neighbouring columns match.
 *
 * Carve one half-plane and turn the result for the other (half a turn about the centre): the prims then pair up
 * exactly, as the ring's symmetry test wants.
 */
import type { BlockoutPrim, BoxPrim, MapLayer, MaterialTag } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { block } from './kit';
import { rect, type Rect } from './interiors';

/** Solid from y0 to y1 over the rectangle. */
export interface Solid {
  readonly r: Rect;
  readonly y0: number;
  readonly y1: number;
  readonly material: MaterialTag;
}

/** Empty from floor to ceiling over the rectangle; `material` is the floor it leaves, `layer` its minimap layer. */
export interface Void {
  readonly r: Rect;
  readonly floor: number;
  readonly ceiling: number;
  readonly material?: MaterialTag;
  /** 'under' or 'deep' for the layer volumes; street voids (arms, flanks, crossings) leave it out. */
  readonly layer?: MapLayer;
}

export const OPEN = Infinity;
const EPS = 1e-6;

export const turnRect = (r: Rect): Rect => rect(-r.x1, -r.x0, -r.z1, -r.z0);
export const turnVoid = (v: Void): Void => ({ ...v, r: turnRect(v.r) });
export const turnSolid = (s: Solid): Solid => ({ ...s, r: turnRect(s.r) });

/** An axis-aligned box prim (its yaw a whole number of right angles) as a Solid; null for anything else. */
export function solidOf(p: BlockoutPrim): Solid | null {
  if (p.shape !== 'box' || !p.solid || p.blocks !== undefined) return null;
  const s = Math.abs(dmath.sin(p.yaw));
  const c = Math.abs(dmath.cos(p.yaw));
  const along = s < EPS ? false : c < EPS ? true : null;
  if (along === null) return null;
  const hx = (along ? p.size.z : p.size.x) / 2;
  const hz = (along ? p.size.x : p.size.z) / 2;
  return {
    r: rect(p.centre.x - hx, p.centre.x + hx, p.centre.z - hz, p.centre.z + hz),
    y0: p.centre.y - p.size.y / 2, y1: p.centre.y + p.size.y / 2, material: p.material,
  };
}

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - EPS && a.x1 > b.x0 + EPS && a.z0 < b.z1 - EPS && a.z1 > b.z0 + EPS;
const clip = (r: Rect, d: Rect): Rect => rect(Math.max(r.x0, d.x0), Math.min(r.x1, d.x1), Math.max(r.z0, d.z0), Math.min(r.z1, d.z1));

type Piece = [number, number, MaterialTag];

/** One cell's column: the solids' spans less the voids', each span's material that of its top. */
function column(solids: readonly Solid[], voids: readonly Void[]): Piece[] {
  let pieces: Piece[] = solids.map((s) => [s.y0, s.y1, s.material]);
  for (const v of voids) {
    pieces = pieces.flatMap(([a, b, m]): Piece[] => {
      if (v.ceiling <= a || v.floor >= b) return [[a, b, m]];
      const out: Piece[] = [];
      if (v.floor > a) out.push([a, v.floor, v.material ?? m]);
      if (v.ceiling < b) out.push([v.ceiling, b, m]);
      return out;
    });
  }
  pieces.sort((p, q) => p[0] - q[0]);
  const merged: Piece[] = [];
  for (const p of pieces) {
    const last = merged[merged.length - 1];
    if (last && p[0] <= last[1] + EPS) {
      if (p[1] > last[1]) merged[merged.length - 1] = [last[0], p[1], p[2]];
    } else merged.push([...p]);
  }
  return merged.filter(([a, b]) => b - a > EPS);
}

/**
 * The solids less the voids, inside `domain`, as boxes: every rectangle edge cuts the domain into cells, each cell's
 * column is worked out once, and equal neighbours merge along x, then along z.
 */
export function carve(solids: readonly Solid[], voids: readonly Void[], domain: Rect): BoxPrim[] {
  const ss = solids.map((s) => ({ ...s, r: clip(s.r, domain) })).filter((s) => s.r.x1 > s.r.x0 + EPS && s.r.z1 > s.r.z0 + EPS);
  const vs = voids.map((v) => ({ ...v, r: clip(v.r, domain) })).filter((v) => v.r.x1 > v.r.x0 + EPS && v.r.z1 > v.r.z0 + EPS);
  const cuts = (f: (r: Rect) => [number, number]) =>
    [...new Set([...ss, ...vs].flatMap((o) => f(o.r)))].sort((a, b) => a - b);
  const xs = cuts((r) => [r.x0, r.x1]);
  const zs = cuts((r) => [r.z0, r.z1]);
  // Signatures per cell, column by column (each column filters the lists once).
  const sig: string[][] = [];
  const cols: Piece[][][] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const strip = rect(xs[i]!, xs[i + 1]!, -Infinity, Infinity);
    const cs = ss.filter((s) => overlaps(s.r, strip));
    const cv = vs.filter((v) => overlaps(v.r, strip));
    const row: string[] = [];
    const col: Piece[][] = [];
    for (let k = 0; k + 1 < zs.length; k++) {
      const cell = rect(xs[i]!, xs[i + 1]!, zs[k]!, zs[k + 1]!);
      const pieces = column(cs.filter((s) => overlaps(s.r, cell)), cv.filter((v) => overlaps(v.r, cell)));
      col.push(pieces);
      row.push(pieces.map(([a, b, m]) => `${a.toFixed(3)}:${b.toFixed(3)}:${m}`).join('|'));
    }
    sig.push(row);
    cols.push(col);
  }
  // Runs along x for each z row, then runs with the same x span and signature merged along z.
  type Run = { x0: number; x1: number; z0: number; z1: number; key: string; pieces: Piece[] };
  const done: Run[] = [];
  let open: Run[] = [];
  for (let k = 0; k + 1 < zs.length; k++) {
    const runs: Run[] = [];
    for (let i = 0; i + 1 < xs.length; i++) {
      const key = sig[i]![k]!;
      if (key === '') continue;
      const last = runs[runs.length - 1];
      if (last && last.key === key && last.x1 === xs[i]) last.x1 = xs[i + 1]!;
      else runs.push({ x0: xs[i]!, x1: xs[i + 1]!, z0: zs[k]!, z1: zs[k + 1]!, key, pieces: cols[i]![k]! });
    }
    const next: Run[] = [];
    for (const r of runs) {
      const above = open.find((o) => o.x0 === r.x0 && o.x1 === r.x1 && o.key === r.key && o.z1 === r.z0);
      if (above) {
        above.z1 = r.z1;
        next.push(above);
      } else next.push(r);
    }
    for (const o of open) if (!next.includes(o)) done.push(o);
    open = next;
  }
  done.push(...open);
  return done.flatMap((r) => r.pieces.map(([a, b, m]) => block(r.x0, r.x1, r.z0, r.z1, a, b, m)));
}
