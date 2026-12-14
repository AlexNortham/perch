/**
 * District fill (D-LEVEL-016, the density pass): the ground between the lanes packed with building blocks of 2–3
 * storeys, alleys between them, so fights happen in streets and rooms rather than fields. Blocks are packed greedily on
 * a 1 m lattice, the largest that fits first, each keeping an alley from the others and `margin` from the districts' own
 * buildings (right up to low walls, hedges and plinths), and clear of every camp clearing, Nest, interactable, climb, shop and tower. What a block becomes:
 * - **25 m:** two dressed buildings (7 m and, every other one, 10 m) either side of a covered passage through the
 *   ground floor, a stair up the outside to the 7 m roof and the passage's.
 * - **13 m deep, every other one:** a walk-through hall, a roof on two walls, open at both ends.
 * - **The rest:** a dressed building with a stair up one side to its roof (10 m every fourth where the stair is long);
 *   6 m ranges have no stair.
 * Neighbouring 7 m roofs across an alley are joined by a raised walkway. Solid blocks carry Building records and facade
 * marks (doors and windows on every face), so the client dresses them rather than drawing plain walls.
 */
import type { BlockoutPrim, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { columnClear, type PrimIndex } from '../geometry';
import type { SpecPart } from './kit';
import { block, joinParts, part, ramp, v } from './kit';
import { fill as building, rect } from './interiors';

export const FILL = {
  /** Block footprints [long, short], largest first; each is tried long in x, then long in z. */
  sizes: [[25, 13], [21, 13], [17, 13], [13, 13], [17, 9], [13, 9], [9, 9], [17, 6], [13, 6]],
  alley: 4, margin: 2,
  /** Prims no taller than this (not ramps) are low: blocks may stand this close to them. */
  lowTop: 2.5, lowMargin: 0.5,
  wall: 1, roof: 0.5, low: 7, high: 10, stair: 3, passage: 4,
  /** Blocks this long get a passage; this deep may be halls; this long may climb to `high`; thinner than `stairFrom` get no stair. */
  passageFrom: 25, hallFrom: 13, highFrom: 13, stairFrom: 9,
  /** Raised walkways between 7 m roofs: gap range, width, deck thickness; the overlap the roofs need either side. */
  deck: { gap: [4, 8], width: 3, thick: 0.5, side: 1, perBlock: 2 },
  /** The districts' lattice in Dawn's half: |x| and z (the band starts at z −28; the base wall at z −184). */
  x: [24, 210], z: [-176, -34],
} as const;

/** A circle the fill keeps out of. */
export interface Keep { readonly pos: Vec3; readonly r: number }
/** The lattice's extent: |x| and z; the ground it stands on (a terrace's top), 0 by default. */
export interface Area { readonly x: readonly [number, number]; readonly z: readonly [number, number]; readonly y0?: number }
type Rect = readonly [number, number, number, number];
/** Columns are checked from just above the ground. */
const LIFT = 0.05;

/** A summed-area table over a w × h grid of 0/1, and the count of ones in an inclusive cell range. */
function table(grid: Uint8Array, w: number, h: number): Int32Array {
  const s = new Int32Array((w + 1) * (h + 1));
  for (let j = 0; j < h; j++) {
    let row = 0;
    for (let i = 0; i < w; i++) {
      row += grid[j * w + i]!;
      s[(j + 1) * (w + 1) + i + 1] = s[j * (w + 1) + i + 1]! + row;
    }
  }
  return s;
}
function count(s: Int32Array, w: number, i0: number, i1: number, j0: number, j1: number): number {
  const W = w + 1;
  return s[(j1 + 1) * W + i1 + 1]! - s[j0 * W + i1 + 1]! - s[(j1 + 1) * W + i0]! + s[j0 * W + i0]!;
}

/** The fill for one side (sx −1 west, 1 east) of Dawn's half over `area`. `inside` says whether a ground point may be
 * built on; building ids are `rework-<name>-N`. */
export function fill(
  sx: -1 | 1, name: string, area: Area, inside: (x: number, z: number) => boolean, index: PrimIndex, low: PrimIndex,
  keep: readonly Keep[],
): SpecPart {
  const F = FILL;
  const m = F.margin;
  const nx = area.x[1] - area.x[0] + 1;
  const nz = area.z[1] - area.z[0] + 1;
  const wx = (i: number): number => sx * (area.x[0] + i);
  const wz = (j: number): number => area.z[0] + j;
  const y0 = area.y0 ?? 0;

  // Lattice points that can't be built on: blocked columns grown by the margin, outside ground, keep circles.
  const ew = nx + 2 * m;
  const eh = nz + 2 * m;
  const blocked = new Uint8Array(ew * eh);
  for (let j = 0; j < eh; j++) for (let i = 0; i < ew; i++) blocked[j * ew + i] = columnClear(index, wx(i - m), wz(j - m), y0 + LIFT, y0 + F.high + 1) ? 0 : 1;
  const near = table(blocked, ew, eh);
  const bad = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const [x, z] = [wx(i), wz(j)];
      bad[j * nx + i] = count(near, ew, i, i + 2 * m, j, j + 2 * m) > 0 || !inside(x, z)
        || !columnClear(low, x, z, y0 + LIFT, y0 + F.high + 1, F.lowMargin)
        || keep.some((k) => dmath.hypot(k.pos.x - x, k.pos.z - z) < k.r) ? 1 : 0;
    }
  }

  const placed: Rect[] = [];
  let free = table(bad, nx, nz);
  for (let j0 = 0; j0 < nz; j0++) {
    for (let i0 = 0; i0 < nx; i0++) {
      if (bad[j0 * nx + i0]) continue;
      let fit: [number, number] | null = null;
      for (const [L, S] of F.sizes) {
        const turns: readonly (readonly [number, number])[] = L === S ? [[L, S]] : [[L, S], [S, L]];
        for (const [w, d] of turns) {
          if (i0 + w < nx && j0 + d < nz && count(free, nx, i0, i0 + w, j0, j0 + d) === 0) { fit = [w, d]; break; }
        }
        if (fit) break;
      }
      if (!fit) continue;
      const [w, d] = fit;
      const xs = [wx(i0), wx(i0 + w)].sort((a, b) => a - b);
      placed.push([xs[0]!, xs[1]!, wz(j0), wz(j0 + d)]);
      // Keep the alley clear round it.
      for (let j = Math.max(0, j0 - F.alley + 1); j <= Math.min(nz - 1, j0 + d + F.alley - 1); j++) {
        for (let i = Math.max(0, i0 - F.alley + 1); i <= Math.min(nx - 1, i0 + w + F.alley - 1); i++) bad[j * nx + i] = 1;
      }
      free = table(bad, nx, nz);
    }
  }
  return build(sx, name, placed, index, y0);
}

/** The blocks' prims, buildings and nav, and the walkways between their 7 m roofs. */
function build(sx: -1 | 1, name: string, placed: readonly Rect[], index: PrimIndex, y0: number): SpecPart {
  const F = FILL;
  const prims: BlockoutPrim[] = [];
  const nav: Vec3[] = [];
  const dressed: SpecPart[] = [];
  /** 7 m roofs, by block. */
  const roofs: { readonly r: Rect; readonly k: number }[] = [];
  const solid = (r: Rect, h: number): void => {
    dressed.push(building({
      id: `rework-${name}-${dressed.length + 1}`, archetype: 'terrace-house', zone: sx > 0 ? 'pinewood' : 'hedgerow',
      r: rect(...r), h: y0 + h, y0, roof: 'flat', material: 'stone', style: sx > 0 ? 'market-stone' : 'hedgerow-brick', faces: ['n', 's', 'e', 'w'],
    }));
  };
  const centre = (r: Rect, y: number): Vec3 => v((r[0] + r[1]) / 2, y0 + y, (r[2] + r[3]) / 2);
  let halls = 0;
  placed.forEach((r, k) => {
    const [x0, x1, z0, z1] = r;
    const alongX = x1 - x0 >= z1 - z0;
    const L = alongX ? x1 - x0 : z1 - z0;
    const S = alongX ? z1 - z0 : x1 - x0;
    // The stair strip: the south face of a block long in x, the outer face of one long in z; it rises along the block.
    const core: Rect = alongX ? [x0, x1, z0 + F.stair, z1] : sx > 0 ? [x0, x1 - F.stair, z0, z1] : [x0 + F.stair, x1, z0, z1];
    const stair = (len: number, h: number): BlockoutPrim => alongX
      ? ramp(x0, x0 + len, z0, z0 + F.stair, y0, y0 + h, 'e', 'wood')
      : ramp(sx > 0 ? x1 - F.stair : x0, sx > 0 ? x1 : x0 + F.stair, z0, z0 + len, y0, y0 + h, 'n', 'wood');
    /** The core between s0 and s1 along the block. */
    const sub = (s0: number, s1: number): Rect => alongX ? [x0 + s0, x0 + s1, core[2], core[3]] : [core[0], core[1], z0 + s0, z0 + s1];
    if (L >= F.passageFrom) {
      const a = (L - F.passage) / 2;
      const b = a + F.passage;
      const tall = k % 2 === 1;
      solid(sub(0, a), F.low);
      solid(sub(b, L), tall ? F.high : F.low);
      prims.push(block(...sub(a, b), y0 + F.low - F.roof, y0 + F.low, 'brick'), stair(a, F.low));
      nav.push(centre(sub(a, b), 0), centre(sub(a, b), F.low));
      roofs.push({ r: sub(0, tall ? b : L), k });
    } else if (S < F.stairFrom) {
      // A narrow range, too thin for a stair beside it.
      solid(r, F.low);
    } else if (S >= F.hallFrom && halls++ % 2 === 0) {
      // A hall, open at both ends of its long axis (13 m squares alternate).
      const h = F.low - F.roof;
      const walls = alongX !== (L === S && halls % 4 === 1)
        ? [block(x0, x1, z0, z0 + F.wall, y0, y0 + h, 'brick'), block(x0, x1, z1 - F.wall, z1, y0, y0 + h, 'brick')]
        : [block(x0, x0 + F.wall, z0, z1, y0, y0 + h, 'brick'), block(x1 - F.wall, x1, z0, z1, y0, y0 + h, 'brick')];
      prims.push(block(x0, x1, z0, z1, y0 + h, y0 + F.low, 'brick'), ...walls);
      nav.push(centre(r, 0));
    } else {
      const h = L >= F.highFrom && k % 4 === 0 ? F.high : F.low;
      solid(core, h);
      prims.push(stair(Math.min(L, 2 * h), h));
      nav.push(centre(core, h));
      if (h === F.low) roofs.push({ r: core, k });
    }
  });

  // Raised walkways: a deck across the alley between two 7 m roofs that face each other along enough of their length.
  const D = F.deck;
  const decks = new Map<number, number>();
  const linked = new Set<string>();
  const overlaps = (a: Rect, b: Rect): boolean => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
  for (const a of roofs) {
    for (const b of roofs) {
      if (a.k >= b.k || linked.has(`${a.k}:${b.k}`) || (decks.get(a.k) ?? 0) >= D.perBlock || (decks.get(b.k) ?? 0) >= D.perBlock) continue;
      const deck = between(a.r, b.r);
      if (!deck || placed.some((p) => overlaps(p, deck))) continue;
      if (!columnClear(index, (deck[0] + deck[1]) / 2, (deck[2] + deck[3]) / 2, y0 + F.low - D.thick - F.alley, y0 + F.low + F.alley, D.width)) continue;
      prims.push(block(...deck, y0 + F.low - D.thick, y0 + F.low, 'wood'));
      nav.push(centre(deck, F.low));
      linked.add(`${a.k}:${b.k}`);
      decks.set(a.k, (decks.get(a.k) ?? 0) + 1);
      decks.set(b.k, (decks.get(b.k) ?? 0) + 1);
    }
  }
  return joinParts(part({ prims, nav }), ...dressed);
}

/** The deck between two roofs facing each other across a gap in the walkway range, centred on their overlap. */
function between(a: Rect, b: Rect): Rect | null {
  const D = FILL.deck;
  const need = D.width + 2 * D.side;
  const gx = Math.max(b[0] - a[1], a[0] - b[1]);
  const gz = Math.max(b[2] - a[3], a[2] - b[3]);
  const [oz0, oz1] = [Math.max(a[2], b[2]), Math.min(a[3], b[3])];
  const [ox0, ox1] = [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
  if (gx >= D.gap[0] && gx <= D.gap[1] && oz1 - oz0 >= need) {
    const c = (oz0 + oz1) / 2;
    return [Math.min(a[1], b[1]), Math.max(a[0], b[0]), c - D.width / 2, c + D.width / 2];
  }
  if (gz >= D.gap[0] && gz <= D.gap[1] && ox1 - ox0 >= need) {
    const c = (ox0 + ox1) / 2;
    return [c - D.width / 2, c + D.width / 2, Math.min(a[3], b[3]), Math.max(a[2], b[2])];
  }
  return null;
}
