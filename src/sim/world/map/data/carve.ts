/**
 * Void carving (map assessment 13.2 item 4): the ground is solid boxes, and one list of voids (arms, ramps, arena,
 * cellars, passages, deep lines) is cut out of it. Each void empties its rectangle from its floor to its ceiling
 * (Infinity: open to the sky). The result is axis-aligned boxes, merged where neighbouring cells share a piece.
 *
 * Carve one half-plane and turn the result for the other (half a turn about the centre): the prims then pair up
 * exactly, as the ring's symmetry test wants.
 */
import type { BlockoutPrim, BoxPrim, MapLayer, MaterialTag } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { block } from './kit';
import { rect, type Rect } from './interiors';
import { NAV } from './traversal';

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
 * column is worked out once, and neighbours with the same piece (span and material) merge.
 */
export function carve(solids: readonly Solid[], voids: readonly Void[], domain: Rect): BoxPrim[] {
  const ss = solids.map((s) => ({ ...s, r: clip(s.r, domain) })).filter((s) => s.r.x1 > s.r.x0 + EPS && s.r.z1 > s.r.z0 + EPS);
  const vs = voids.map((v) => ({ ...v, r: clip(v.r, domain) })).filter((v) => v.r.x1 > v.r.x0 + EPS && v.r.z1 > v.r.z0 + EPS);
  const cuts = (f: (r: Rect) => [number, number]) =>
    [...new Set([...ss, ...vs].flatMap((o) => f(o.r)))].sort((a, b) => a - b);
  const xs = cuts((r) => [r.x0, r.x1]);
  const zs = cuts((r) => [r.z0, r.z1]);
  // Each piece merges on its own (D-LEVEL-027, the prim budget): pieces are keyed by span and material, and each key's
  // cells are covered by rectangles, runs along x merged along z or the other way, whichever gives fewer.
  const nz = zs.length - 1;
  const keyed = new Map<string, { piece: Piece; at: Set<number>; i0: number; i1: number; k0: number; k1: number }>();
  for (let i = 0; i + 1 < xs.length; i++) {
    const strip = rect(xs[i]!, xs[i + 1]!, -Infinity, Infinity);
    const cs = ss.filter((s) => overlaps(s.r, strip));
    const cv = vs.filter((v) => overlaps(v.r, strip));
    for (let k = 0; k < nz; k++) {
      const cell = rect(xs[i]!, xs[i + 1]!, zs[k]!, zs[k + 1]!);
      for (const p of column(cs.filter((s) => overlaps(s.r, cell)), cv.filter((v) => overlaps(v.r, cell)))) {
        const key = `${p[0].toFixed(3)}:${p[1].toFixed(3)}:${p[2]}`;
        let c = keyed.get(key);
        if (!c) keyed.set(key, (c = { piece: p, at: new Set(), i0: i, i1: i, k0: k, k1: k }));
        c.at.add(i * nz + k);
        c.i0 = Math.min(c.i0, i);
        c.i1 = Math.max(c.i1, i);
        c.k0 = Math.min(c.k0, k);
        c.k1 = Math.max(c.k1, k);
      }
    }
  }
  const out: BoxPrim[] = [];
  for (const { piece: [a, b, m], at, i0, i1, k0, k1 } of keyed.values()) {
    const has = (i: number, k: number) => at.has(i * nz + k);
    const alongX = cover(k0, k1, i0, i1, (k, i) => has(i, k)).map(([k, kk, i, ii]) => [i, ii, k, kk] as const);
    const alongZ = cover(i0, i1, k0, k1, has);
    for (const [i, ii, k, kk] of alongX.length <= alongZ.length ? alongX : alongZ) {
      out.push(block(xs[i]!, xs[ii]!, zs[k]!, zs[kk]!, a, b, m));
    }
  }
  return out;
}

/**
 * Rectangles [o0, o1, u0, u1) covering the cells where `has(o, u)` over rows o0..o1 and columns u0..u1: the runs along
 * u in each row, each merged with the run of the same span in the row before.
 */
function cover(o0: number, o1: number, u0: number, u1: number, has: (o: number, u: number) => boolean): [number, number, number, number][] {
  const done: [number, number, number, number][] = [];
  let open: [number, number, number, number][] = [];
  for (let o = o0; o <= o1; o++) {
    const next: [number, number, number, number][] = [];
    for (let u = u0; u <= u1; u++) {
      if (!has(o, u)) continue;
      let end = u;
      while (end + 1 <= u1 && has(o, end + 1)) end++;
      const above = open.find((r) => r[2] === u && r[3] === end + 1);
      if (above) {
        above[1] = o + 1;
        next.push(above);
      } else next.push([o, o + 1, u, end + 1]);
      u = end;
    }
    for (const r of open) if (!next.includes(r)) done.push(r);
    open = next;
  }
  return [...done, ...open];
}

const EDGE = (b: readonly number[], a: number) => `${b[2 * a]!.toFixed(4)},${b[2 * a + 1]!.toFixed(4)}`;

/** Boxes [x0, x1, y0, y1, z0, z1] that touch end to end along axis `ax` (0 x, 1 y, 2 z) with the same cross-section, joined. */
function joinAlong(list: readonly number[][], ax: number): number[][] {
  const by = new Map<string, number[][]>();
  for (const b of list) {
    const key = [0, 1, 2].filter((a) => a !== ax).map((a) => EDGE(b, a)).join('|');
    const l = by.get(key);
    if (l) l.push(b);
    else by.set(key, [b]);
  }
  const out: number[][] = [];
  for (const l of by.values()) {
    l.sort((p, q) => p[2 * ax]! - q[2 * ax]!);
    let cur = [...l[0]!];
    for (const b of l.slice(1)) {
      if (b[2 * ax]! <= cur[2 * ax + 1]! + EPS) cur[2 * ax + 1] = Math.max(cur[2 * ax + 1]!, b[2 * ax + 1]!);
      else {
        out.push(cur);
        cur = [...b];
      }
    }
    out.push(cur);
  }
  return out;
}

/** Distinct values (within 1e-5) in order, and each value's index among them. */
function edges(values: readonly number[]): { at: number[]; index: (x: number) => number } {
  const at: number[] = [];
  for (const x of [...values].sort((a, b) => a - b)) if (at.length === 0 || x - at[at.length - 1]! > 1e-5) at.push(x);
  const index = (x: number) => {
    let lo = 0;
    let hi = at.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (at[mid]! < x - 1e-5) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return { at, index };
}

/**
 * Boxes that share a plane (the same extent along axis `ax`: one wall's pieces, lintels and parapet; one floor's slabs)
 * covered again as a whole, runs one way merged the other, where that takes fewer boxes and none comes out thinner
 * across than the nav sample step.
 */
function coverPlanes(list: readonly number[][], ax: number): number[][] {
  const [ua, va] = [0, 1, 2].filter((a) => a !== ax) as [number, number];
  const by = new Map<string, number[][]>();
  for (const b of list) {
    const key = EDGE(b, ax);
    const l = by.get(key);
    if (l) l.push(b);
    else by.set(key, [b]);
  }
  const out: number[][] = [];
  const thin = (b: readonly number[]) => Math.min(b[1]! - b[0]!, b[5]! - b[4]!);
  for (const l of by.values()) {
    if (l.length < 2) {
      out.push(...l);
      continue;
    }
    const us = edges(l.flatMap((b) => [b[2 * ua]!, b[2 * ua + 1]!]));
    const vs = edges(l.flatMap((b) => [b[2 * va]!, b[2 * va + 1]!]));
    const nv = vs.at.length - 1;
    const filled = new Uint8Array((us.at.length - 1) * nv);
    for (const b of l) {
      for (let i = us.index(b[2 * ua]!); i < us.index(b[2 * ua + 1]!); i++) {
        for (let k = vs.index(b[2 * va]!); k < vs.index(b[2 * va + 1]!); k++) filled[i * nv + k] = 1;
      }
    }
    const has = (i: number, k: number) => filled[i * nv + k] === 1;
    const toBox = ([i0, i1, k0, k1]: readonly number[]) => {
      const b = [...l[0]!];
      [b[2 * ua], b[2 * ua + 1], b[2 * va], b[2 * va + 1]] = [us.at[i0!]!, us.at[i1!]!, vs.at[k0!]!, vs.at[k1!]!];
      return b;
    };
    const floor = Math.min(NAV.sampleStep, ...l.map(thin)) - 1e-9;
    const ways = [
      cover(0, us.at.length - 2, 0, nv - 1, has).map(toBox),
      cover(0, nv - 1, 0, us.at.length - 2, (k, i) => has(i, k)).map(([k0, k1, i0, i1]) => toBox([i0!, i1!, k0!, k1!])),
    ].filter((w) => w.length < l.length && w.every((b) => thin(b) >= floor)).sort((a, b) => a.length - b.length);
    out.push(...(ways[0] ?? l));
  }
  return out;
}

/**
 * The prims with their axis-aligned solid boxes joined wherever two of one material meet face to face with the same
 * cross-section, and each plane's boxes covered again (D-LEVEL-027: the GDD §6.12 prim budget). The space they fill is
 * unchanged. Everything else (ramps,
 * cylinders, turned, decorative or sight- or movement-only boxes) passes through first, in order.
 */
export function mergeBoxes(prims: readonly BlockoutPrim[]): BlockoutPrim[] {
  const out: BlockoutPrim[] = [];
  const groups = new Map<MaterialTag, number[][]>();
  // A box that comes out as it went in stays the same prim, bit for bit.
  const same = new Map<string, BlockoutPrim>();
  const key = (m: MaterialTag, b: readonly number[]) => `${m}|${[0, 1, 2].map((a) => EDGE(b, a)).join('|')}`;
  for (const p of prims) {
    const s = solidOf(p);
    if (!s) {
      out.push(p);
      continue;
    }
    const b = [s.r.x0, s.r.x1, s.y0, s.y1, s.r.z0, s.r.z1];
    same.set(key(s.material, b), p);
    const g = groups.get(s.material);
    if (g) g.push(b);
    else groups.set(s.material, [b]);
  }
  for (const [m, first] of groups) {
    let list = first;
    for (let before = Infinity; list.length < before;) {
      before = list.length;
      for (const ax of [0, 2, 1]) list = joinAlong(list, ax);
      for (const ax of [2, 0, 1]) list = coverPlanes(list, ax);
    }
    // Merged ones on the micrometre grid, so float noise leaves no edge a hair past where its pieces ended.
    const r6 = (a: number) => Math.round(a * 1e6) / 1e6;
    out.push(...list.map((b) => same.get(key(m, b)) ?? block(r6(b[0]!), r6(b[1]!), r6(b[4]!), r6(b[5]!), r6(b[2]!), r6(b[3]!), m)));
  }
  return out;
}
