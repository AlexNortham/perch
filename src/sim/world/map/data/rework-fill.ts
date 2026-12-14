/**
 * District fill (D-LEVEL-016, the density pass): the ground between the lanes packed with 2–3 storey blocks, alleys
 * between them, so fights happen in streets and rooms rather than fields. Blocks are packed greedily on a lattice, the
 * largest that fits first, each keeping an alley from the others and `margin` from the districts' own buildings, and
 * clear of every camp clearing, Nest, interactable, climb, shop and tower. The large ones alternate: a walk-through
 * hall (a roof on two walls, open at both ends, turned each time) and a solid block with a stair up one side to its
 * roof; mid-sized ones are stair blocks, small ones low solid blocks. Solid blocks carry Building records and facade
 * marks (doors and windows on every face), so the client dresses them rather than drawing plain walls.
 */
import type { BlockoutPrim, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { columnClear, type PrimIndex } from '../geometry';
import type { SpecPart } from './kit';
import { block, joinParts, part, ramp, v } from './kit';
import { fill as building, rect } from './interiors';

export const FILL = {
  sizes: [13, 9, 6], step: 2, alley: 4, margin: 2, sample: 1,
  wall: 1, roof: 0.5, low: 7, high: 10, small: 5, stair: 3,
  /** The lattice's extent in Dawn's half: |x| and z (the band starts at z −28; the base wall at z −184). */
  x: [24, 210], z: [-176, -34],
} as const;

/** A circle the fill keeps out of. */
export interface Keep { readonly pos: Vec3; readonly r: number }
type Rect = readonly [number, number, number, number];

/** The fill for one side (sx −1 west, 1 east) of Dawn's half. `inside` says whether a ground point is district. */
export function fill(sx: -1 | 1, inside: (x: number, z: number) => boolean, index: PrimIndex, keep: readonly Keep[]): SpecPart {
  const F = FILL;
  const smallest = F.sizes[F.sizes.length - 1]!;
  const prims: BlockoutPrim[] = [];
  const nav: Vec3[] = [];
  const dressed: SpecPart[] = [];
  const solid = (x0: number, x1: number, z0: number, z1: number, h: number): void => {
    dressed.push(building({
      id: `rework-${sx > 0 ? 'east' : 'west'}-${dressed.length + 1}`, archetype: 'terrace-house', zone: sx > 0 ? 'pinewood' : 'hedgerow',
      r: rect(x0, x1, z0, z1), h, roof: 'flat', material: 'stone', style: sx > 0 ? 'market-stone' : 'hedgerow-brick', faces: ['n', 's', 'e', 'w'],
    }));
  };
  const placed: Rect[] = [];
  let large = 0;
  for (let z0 = F.z[0]; z0 + smallest <= F.z[1]; z0 += F.step) {
    for (let a = F.x[0]; a <= F.x[1]; a += F.step) {
      for (const size of F.sizes) {
        const r: Rect = sx > 0 ? [a, a + size, z0, z0 + size] : [-a - size, -a, z0, z0 + size];
        if (r[3] > F.z[1] || placed.some((p) => gap(p, r) < F.alley) || keep.some((k) => rectDist(r, k.pos) < k.r)) continue;
        if (!within(r, inside) || !clear(r, index)) continue;
        placed.push(r);
        const [x0, x1, z, z1] = r;
        if (size === F.sizes[0] && large++ % 2 === 0) {
          // A hall, open along z or x in turn.
          const h = F.low - F.roof;
          const walls = large % 4 === 1
            ? [block(x0, x0 + F.wall, z, z1, 0, h, 'brick'), block(x1 - F.wall, x1, z, z1, 0, h, 'brick')]
            : [block(x0, x1, z, z + F.wall, 0, h, 'brick'), block(x0, x1, z1 - F.wall, z1, 0, h, 'brick')];
          prims.push(block(x0, x1, z, z1, h, F.low, 'brick'), ...walls);
          nav.push(v((x0 + x1) / 2, 0, (z + z1) / 2));
        } else if (size > smallest) {
          // A solid block with a stair up its outer side, rising north (35–38° where the block is short).
          const h = size === F.sizes[0] && large % 4 === 0 ? F.high : F.low;
          const [bx0, bx1, s0, s1] = sx > 0 ? [x0, x1 - F.stair, x1 - F.stair, x1] : [x0 + F.stair, x1, x0, x0 + F.stair];
          solid(bx0, bx1, z, z1, h);
          prims.push(ramp(s0, s1, z, Math.min(z1, z + 2 * h), 0, h, 'n', 'wood'));
          nav.push(v((bx0 + bx1) / 2, h, (z + z1) / 2));
        } else {
          solid(x0, x1, z, z1, F.small);
        }
        break;
      }
    }
  }
  return joinParts(part({ prims, nav }), ...dressed);
}

/** The alley between two rects: how far apart they are along the axis that separates them most. */
function gap(a: Rect, b: Rect): number {
  return Math.max(b[0] - a[1], a[0] - b[1], b[2] - a[3], a[2] - b[3]);
}

function within(r: Rect, inside: (x: number, z: number) => boolean): boolean {
  const [x0, x1, z0, z1] = r;
  if (!inside(x0, z0) || !inside(x1, z0) || !inside(x0, z1) || !inside(x1, z1)) return false;
  for (let x = x0; x <= x1; x += FILL.sample) for (let z = z0; z <= z1; z += FILL.sample) if (!inside(x, z)) return false;
  return true;
}

function clear(r: Rect, index: PrimIndex): boolean {
  const m = FILL.margin;
  for (let x = r[0] - m; x <= r[1] + m; x += FILL.sample) {
    for (let z = r[2] - m; z <= r[3] + m; z += FILL.sample) if (!columnClear(index, x, z, 0.05, FILL.high + 1)) return false;
  }
  return true;
}

function rectDist(r: Rect, p: Vec3): number {
  return dmath.hypot(Math.max(r[0] - p.x, 0, p.x - r[1]), Math.max(r[2] - p.z, 0, p.z - r[3]));
}
