/**
 * The rework's west districts, Layout A, "the works" (D-LEVEL-016): Dawn's Kilnyard, mirrored in z as Dusk's Ropewalk.
 * Greybox identity:
 * - **Landmark:** three round kilns in a court, crowned by tall stacks (Dawn) or rigging masts (Dusk), with the same
 *   footprint so play stays mirrored.
 * - **Height profile:** a low sprawl of 4.5 m sheds round the kilns; a 7 m drying loft; lane frontage at 7 m with
 *   three 10 m roofs that drop into each lane.
 * - **Route pattern:** a grid, with east–west alleys and north–south yards, and stairs up the frontage in its gaps.
 *
 * Authored for Dawn (z < 0, x < 0) between the mid lane (x = 0) and the west lane, whose path is passed in.
 */
import type { BlockoutPrim, InteractableAnchor, NestAnchor, RampPrim, ThicketAnchor, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { pathLength, pointOnPath } from '../build';
import type { ClimbSpec, SpecPart } from './kit';
import { at, block, chimney, column, joinParts, part, slab, v, vine } from './kit';
import { fill as building, rect } from './interiors';

const CENTI = 100;
const round = (n: number): number => Math.round(n * CENTI) / CENTI;

/** Lane frontage: buildings this far beyond the lane edge, this deep; 7 m roofs, 10 m drop roofs. */
const FRONT = { gap: 3, depth: 10, roof: 7, drop: 10, seg: 18, alley: 6, stair: { width: 3, len: 10 } } as const;
/** Mid-lane frontage (x −22…−12): [z0, z1, height] from the base to the band, 6 m alleys between. */
const MID_FRONT: readonly (readonly [number, number, number])[] = [
  [-176, -158, FRONT.roof], [-152, -138, FRONT.drop], [-132, -114, FRONT.roof], [-108, -92, FRONT.roof],
  [-86, -72, FRONT.drop], [-66, -50, FRONT.roof], [-44, -32, FRONT.drop],
];
/** Stairs up the mid frontage, in the alley just north of these buildings (indices into MID_FRONT, all 7 m). */
const MID_STAIRS = [0, 2, 3, 5] as const;
/** And in the alley just south of these: up to the mid bridge's west landing, and past the causeway's foot. */
const MID_STAIRS_SOUTH = [2, 5] as const;
/** The west lane's frontage runs this far along it, in arc length from its gate. */
const WEST_FRONT = { from: 14, dropEvery: 3, stairEvery: 2 } as const;

const SHED = 4.5;
/** Sheds: [x0, x1, z0, z1, height]. */
const SHEDS: readonly (readonly [number, number, number, number, number])[] = [
  [-70, -40, -58, -48, SHED],
  [-135, -108, -56, -46, SHED],
  [-62, -34, -125, -113, SHED],
  [-100, -84, -110, -102, SHED],
  [-54, -30, -150, -140, SHED],
  // The drying loft, its catwalk east to the mid frontage at its roof's height.
  [-60, -48, -100, -88, FRONT.roof],
];
const CATWALK = { x0: -48, x1: -22, z0: -96, z1: -93, thick: 0.5 } as const;

/** The kiln court: three kilns, their stacks (Dawn) or masts (Dusk) from the kiln tops. */
const KILN = { r: 4.5, h: 8, stackR: 1.2, stackTop: 22, mastBar: { y: 19, len: 9, thick: 0.5 } } as const;
const KILNS: readonly (readonly [number, number])[] = [[-84, -74], [-96, -74], [-90, -86]];

const thickets: ThicketAnchor[] = [
  { ...at(-90, 0, -62), tier: 3, family: 'badgers' },
  { ...at(-145, 0, -40), tier: 3, family: 'badgers' },
  { ...at(-120, 0, -72), tier: 2, family: 'weasels' },
  { ...at(-45, 0, -68), tier: 2, family: 'rats' },
  { ...at(-78, 0, -118), tier: 2, family: 'toads' },
  { ...at(-40, 0, -132), tier: 2, family: 'weasels' },
  { ...at(-110, 0, -36), tier: 2, family: 'rats' },
  { ...at(-32, 0, -162), tier: 1, family: 'beetles' },
  { ...at(-122, 0, -86), tier: 1, family: 'beetles' },
];

const nest = (x: number, y: number, z: number, variant: NestAnchor['variant']): NestAnchor => ({ ...at(x, y, z), variant });
const nests: NestAnchor[] = [
  nest(-55, SHED, -53, 'twig'), nest(-121, SHED, -51, 'twig'), nest(-48, SHED, -119, 'woven'), nest(-42, SHED, -145, 'twig'),
  nest(-54, FRONT.roof, -94, 'keepsake'), nest(-87.5, KILN.h, -86, 'keepsake'), nest(-17, FRONT.roof, -167, 'twig'),
  nest(-17, FRONT.roof, -120, 'woven'), nest(-17, FRONT.drop, -79, 'keepsake'), nest(-17, FRONT.roof, -58, 'twig'),
  nest(-70, 0, -90, 'twig'), nest(-100, 0, -96, 'twig'), nest(-110, 0, -60, 'woven'), nest(-60, 0, -40, 'twig'),
  nest(-35, 0, -90, 'twig'), nest(-60, 0, -130, 'woven'), nest(-32, 0, -170, 'twig'), nest(-140, 0, -60, 'twig'),
  nest(-95, 0, -50, 'woven'), nest(-30, 0, -110, 'twig'), nest(-125, 0, -40, 'twig'), nest(-75, 0, -65, 'twig'),
];

const interactables: InteractableAnchor[] = [
  { ...at(-92.5, KILN.h, -86), kind: 'lookout' },
  { ...at(-92, 0, -58), kind: 'feeder' },
  { ...at(-100, 0, -66), kind: 'berry' },
  { ...at(-48, 0, -84), kind: 'berry' },
  { ...at(-17, FRONT.roof, -100), kind: 'berry' },
];

/** Climbs: Vines up a kiln, the loft and the drop roofs; Chimneys on the sheds beside every tier-2/3 camp (GDD §6.3). */
const climbs: ClimbSpec[] = [
  vine(-90, -86 - KILN.r, KILN.h, 0, 1),
  vine(-60, -94, FRONT.roof, 1, 0),
  // Up each of the mid frontage's drop roofs, from its north alley (the outer two had no way up).
  vine(-17, -138, FRONT.drop, 0, -1),
  vine(-17, -72, FRONT.drop, 0, -1),
  vine(-17, -32, FRONT.drop, 0, -1),
  chimney(-70, -53, SHED, 1, 0),
  chimney(-135, -51, SHED, 1, 0),
  chimney(-121, -56, SHED, 0, 1),
  chimney(-55, -58, SHED, 0, 1),
  chimney(-62, -119, SHED, 1, 0),
  chimney(-48, -125, SHED, 0, 1),
  chimney(-121, -46, SHED, 0, -1),
];

/** A ramp of width w from (x, z) on the ground, rising to y over len toward (ux, uz). */
export function stair(x: number, z: number, ux: number, uz: number, w: number, len: number, y: number): RampPrim {
  return {
    shape: 'ramp', material: 'wood', solid: true, yaw: round(dmath.atan2(ux, uz)),
    centre: v(round(x + (ux * len) / 2), y / 2, round(z + (uz * len) / 2)), size: v(w, y, len),
  };
}

/**
 * Sight baffles behind a frontage's gaps (D-EP-053, lane isolation): a wall this far beyond the frontage's back,
 * overlapping each gap by `over` at both ends, so no straight line runs from the lane through a gap and on into the
 * district. The way through turns along behind the frontage and round the baffle's end.
 */
export const BAFFLE = { gap: 3, thick: 1, over: 4, h: 5 } as const;
export function baffles(gaps: readonly (readonly [number, number])[], back: number, sx: number, material: BlockoutPrim['material']): BlockoutPrim[] {
  const x0 = back + sx * BAFFLE.gap;
  const x1 = x0 + sx * BAFFLE.thick;
  return gaps.map(([z0, z1]) => block(Math.min(x0, x1), Math.max(x0, x1), z0 - BAFFLE.over, z1 + BAFFLE.over, 0, BAFFLE.h, material));
}

/** A side lane's frontage style: depth, its low and drop heights (every `dropEvery`th is a drop), and the material. */
export interface FrontageStyle { readonly depth: number; readonly low: number; readonly drop: number; readonly material: BlockoutPrim['material'] }

/** A side lane's frontage on its inner side (toward x = 0), skipping the windows (arc length ± radius) kept open for a
 * stall or a lookout and stopping where the lane reaches stopZ; stairs in every other gap, beside a low roof, rising
 * away from the lane. */
export function laneFrontage(path: readonly Vec3[], half: number, avoid: readonly (readonly [number, number])[], stopZ: number, style: FrontageStyle): { prims: BlockoutPrim[]; nav: Vec3[] } {
  const prims: BlockoutPrim[] = [];
  const nav: Vec3[] = [];
  const end = pathLength(path);
  const west = path[0]!.x < 0;
  for (let s = WEST_FRONT.from, k = 0; s + FRONT.seg <= end && pointOnPath(path, s + FRONT.seg).z < stopZ; s += FRONT.seg + FRONT.alley, k++) {
    if (avoid.some(([c, r]) => s < c + r && s + FRONT.seg > c - r)) continue;
    const p = pointOnPath(path, s + FRONT.seg / 2);
    const q = pointOnPath(path, s + FRONT.seg / 2 + 1);
    const len = dmath.hypot(q.x - p.x, q.z - p.z) || 1;
    const dx = (q.x - p.x) / len;
    const dz = (q.z - p.z) / len;
    // Toward x = 0.
    const [nx, nz] = west ? [dz, -dx] : [-dz, dx];
    const mid = half + FRONT.gap + style.depth / 2;
    const roof = k % WEST_FRONT.dropEvery === WEST_FRONT.dropEvery - 1 ? style.drop : style.low;
    prims.push(slab(round(p.x + nx * mid), round(p.z + nz * mid), FRONT.seg, style.depth, 0, roof, round(dmath.atan2(-dz, dx)), style.material));
    nav.push(v(round(p.x + nx * mid), roof, round(p.z + nz * mid)));
    if (roof === style.low && k % WEST_FRONT.stairEvery === 0) {
      // In the gap past this building's far end, against it.
      const g = pointOnPath(path, s + FRONT.seg + FRONT.stair.width / 2);
      const face = half + FRONT.gap;
      prims.push(stair(g.x + nx * face, g.z + nz * face, nx, nz, FRONT.stair.width, FRONT.stair.len, roof));
    }
  }
  return { prims, nav };
}

/** Dawn's west districts. `avoid` lists the west lane's stall and lookout (arc length, radius); its frontage stops at stopZ. */
export function works(west: readonly Vec3[], half: { mid: number; side: number }, avoid: readonly (readonly [number, number])[], stopZ: number): { part: SpecPart; tops: { dawn: BlockoutPrim[]; dusk: BlockoutPrim[] } } {
  const face = -(half.mid + FRONT.gap);
  // Dressed (doors and windows on the lane face and the back), not plain walls.
  const midFront = MID_FRONT.map(([z0, z1, h], i) => building({
    id: `rework-kilnyard-mid-${i + 1}`, archetype: 'terrace-house', zone: 'riverbank', r: rect(face - FRONT.depth, face, z0, z1), h,
    roof: 'flat', material: 'brick', style: 'hedgerow-brick', faces: ['e', 'w'],
  }));
  const midStairs = MID_STAIRS.map((i) => {
    const z1 = MID_FRONT[i]![1];
    return stair(face, z1 + FRONT.stair.width / 2, -1, 0, FRONT.stair.width, FRONT.stair.len, FRONT.roof);
  }).concat(MID_STAIRS_SOUTH.map((i) => stair(face, MID_FRONT[i]![0] - FRONT.stair.width / 2, -1, 0, FRONT.stair.width, FRONT.stair.len, FRONT.roof)));
  const midBaffles = baffles(MID_FRONT.slice(1).map(([z0], i) => [MID_FRONT[i]![1], z0] as const), face - FRONT.depth, -1, 'brick');
  const wf = laneFrontage(west, half.side, avoid, stopZ, { depth: FRONT.depth, low: FRONT.roof, drop: FRONT.drop, material: 'brick' });
  const sheds = SHEDS.map(([x0, x1, z0, z1, h]) => block(x0, x1, z0, z1, 0, h, h > SHED ? 'brick' : 'wood'));
  const catwalk = block(CATWALK.x0, CATWALK.x1, CATWALK.z0, CATWALK.z1, FRONT.roof - CATWALK.thick, FRONT.roof, 'wood');
  const kilns = KILNS.map(([x, z]) => column(x, z, KILN.r, 0, KILN.h, 'brick'));
  const dawn = KILNS.map(([x, z]) => column(x, z, KILN.stackR, KILN.h, KILN.stackTop, 'brick'));
  const dusk = KILNS.flatMap(([x, z]) => [
    column(x, -z, KILN.stackR, KILN.h, KILN.stackTop, 'wood'),
    block(x - KILN.mastBar.len / 2, x + KILN.mastBar.len / 2, -z - KILN.mastBar.thick / 2, -z + KILN.mastBar.thick / 2, KILN.mastBar.y, KILN.mastBar.y + KILN.mastBar.thick, 'wood'),
  ]);
  return {
    part: joinParts(...midFront, part({
      prims: [...midStairs, ...midBaffles, ...wf.prims, ...sheds, catwalk, ...kilns],
      nav: [
        ...MID_FRONT.map(([z0, z1, h]) => v(face - FRONT.depth / 2, h, (z0 + z1) / 2)),
        ...SHEDS.map(([x0, x1, z0, z1, h]) => v((x0 + x1) / 2, h, (z0 + z1) / 2)),
        ...KILNS.map(([x, z]) => v(x + KILN.r / 2, KILN.h, z)),
        v((CATWALK.x0 + CATWALK.x1) / 2, FRONT.roof, (CATWALK.z0 + CATWALK.z1) / 2),
        // And near each end, so the loft and the frontage link to it with no jump (the catwalk is 26 m long).
        v(CATWALK.x0 + FRONT.stair.width, FRONT.roof, (CATWALK.z0 + CATWALK.z1) / 2),
        v(CATWALK.x1 - FRONT.stair.width, FRONT.roof, (CATWALK.z0 + CATWALK.z1) / 2),
        ...wf.nav,
      ],
      climbs, thickets, nests, interactables,
      botSpots: thickets.filter((t) => t.tier === 1).map((t) => ({ kind: 'ambush' as const, pos: v(t.pos.x, 0, t.pos.z + 6) })),
    })),
    tops: { dawn, dusk },
  };
}
