/**
 * The ring's middle (map assessment part 13, D-LEVEL-021): no trench. Between the two plateaus the ground stays town
 * high (+10), and two sunken street arms (+0.5) run from each side-lane crossing (+3.5) in to the mouth of a ramp that
 * goes down to the cistern arena (−18) under the cross-shaped hall, whose lane runs at +6.5 under a stepped roof
 * (+10.4 to +17.5) with a sealed inner level (−1.5) between it and the arena.
 *
 * It is built by carving (13.2 item 4): solid ground (the terraces' axis-aligned boxes, the middle band, the hall's
 * roof) less one list of voids, carved over Dawn's half before build.ts turns it. Copy A is authored: the +x arm and
 * everything on its side; its twin at (−x, −z) is the turn. Ramps, stairs, bridges and decks are added after carving.
 *
 * Frame (13.1): x = −1.076 × Z_ref, z = 1.076 × X_ref; heights not scaled.
 */
import type { Anchor, BlockoutPrim, MapLayer, ShopAnchor, Spring, Teleporter, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { mirrorPrim, TURN } from '../build';
import { carve, OPEN, solidOf, turnRect, turnVoid, type Solid, type Void } from './carve';
import { rect, shell, type Rect, type ShellSpec } from './interiors';
import { hide } from './jungle';
import type { ClimbSpec, SpecPart } from './kit';
import { mirrorPart } from './kit';
import { at, block, column, joinParts, part, ramp, v, vine } from './kit';

/** Bottom of every ground mass. */
export const RING_DEEP = -30;
/** Heights (13.3, not scaled). */
export const RING_Y = {
  base: 17, plateau: 10, low: 6, flank: 7.8, crossing: 3.5, arm: 0.5, plaza: -1.5, hall: 6.5, inner: -1.5,
  rim: -12, ring: -15, floor: -18, vault: -10, arenaRoof: -4, cellar: -3, passage: -2.5, deep: -15.5,
  bridge: 8.5, walkway: 10, perch: 23, crown: 17.5,
} as const;
/** The flagged parts (13.8 picks 1 and 2): the side-vault ropes and the deep lines' crawl gaps, both off. */
export interface RingFlags {
  readonly vaultRopes: boolean;
  readonly crawlGaps: boolean;
}
export const RING_FLAGS: RingFlags = { vaultRopes: false, crawlGaps: false };

/** The middle band, |z| < MID_Z: built here, kept clear of districts. */
export const MID_Z = 45;
/** The middle band's zones reach this far either side of the mid axis (past the ring's wall). */
const BAND_X = 250;
/** The street arm (#7): 16 m wide, x 72 to 150, its centre line skewed from z −3 to +5; carved in 6 m steps. */
export const ARM = { x0: 72, x1: 150, z0: -3, z1: 5, half: 8, step: 6 } as const;
export const armZ = (x: number): number => ARM.z0 + ((x - ARM.x0) * (ARM.z1 - ARM.z0)) / (ARM.x1 - ARM.x0);
/** Flank terraces (#6), the plaza (#10), the rise and covered street (#11), and where the crossing (#12) begins. */
export const FLANK = rect(72, 178, -40, 44);
/** A flight at the flank's west end (review 2 #13), from the flank up to the +10 street (about 33°): bots dwelt at the
 * foot of its 2.2 m climb. */
export const FLANK_STEP = { z: -30, half: 2, run: 3.4 } as const;
export const PLAZA = rect(150, 168, -8, 18);
export const RISE = rect(168, 180, -8, 18);
export const COVERED = rect(180, 190, -8, 18);
export const CROSS_X = 190;
/**
 * The crossing's flat street (|z| < flat) and the slopes up to the lowlands (+6) at |z| = MID_Z; it runs on under the
 * wall to the bounds.
 */
const CROSSING = { flat: 27, wall: 249 } as const;
/** Stairs A and B out of the arm (#8): 6 m wide, 15 m runs. */
export const STAIR_A = rect(83, 89, -26, -9);
export const STAIR_B = rect(135, 141, 11, 28);
/** The hall (#13 to #17): a cross of two rectangles; its roof steps in 5 m a tier. */
export const HALL = { long: [26, 34], short: [36, 20], wall: 0.5, tier: 5, lane: 24, cut: 36, cutHalf: 10.5 } as const;
const ROOF_H = [10.4, 12.4, 14.4, 16.4, RING_Y.crown] as const;
const SLAB = 0.5;
export const INNER = rect(-25.5, 25.5, -29.5, 29.5);
export const INNER_STAIR = rect(25.5, 33, 0, 14);
/** The cistern arena (#18): rim, ring and floor ovals ([half x, half z]). */
export const ARENA = { rim: [30, 28], ring: [22, 20], floor: [11, 10] } as const;
/** The arena ramp (#19), x 30 to 72, and its channel through the bowl's terraces. */
export const CORRIDOR = rect(30, 72, -7, 5);
const CHANNEL = rect(7, 30, -7, 5);
const CORRIDOR_HEAD = 5;
/** A side vault beside the rim and its shaft up through the hall's roof (#20). */
export const VAULT = rect(15, 27, -35, -19);
export const SHAFT = rect(19, 23, -34, -30);
/** The mid lane's open cut down to the hall lane. */
export const LANE_CUT = rect(-HALL.cutHalf, HALL.cutHalf, -HALL.cut, -HALL.lane);
/** The buff perch (#29) over the arm, its two rope posts on the flanks and their gangways. */
export const PERCH = { x: 108, z: 4, half: 5, posts: [-15, 23], post: 1.5 } as const;
/** Each rope post stands in a two-storey rope house on its bank (ruling 12): stairs up to a +17 floor, where the rope
 * starts, rising through a roof hole beside the post. */
const ROPE_FLOOR = 17;
export const ROPE_HOUSES = [rect(104, 113, -25, -11), rect(104, 113, 19, 33)] as const;
/**
 * The band's rewards (#36, #37, check 16), copy A: a weak camp beside the mid lane's cut and one beside the side lane on
 * the crossing; vaults (tier-3 camps indoors) on the hall's flank and at the arm's two ends. Twins give the other half.
 */
export const REWARDS = [
  { x: 30, z: -31, y: RING_Y.plateau, tier: 1 },
  // On the crossing's slope, at its height there.
  { x: 198, z: -31, y: 4 + 1 / 18, tier: 1 },
] as const;
/**
 * The cellars' share of the camps and crates (brief #37, review 2 #9: 15% and 12% asked; 4% and 5% built), copy A:
 * a tier-2 camp in the big cellar's east end and one in the small cellar's far corner (its twin's Den 17 m off), and
 * twelve crates through the big cellar, its link and the small cellar. The districts give up a camp and six crates each.
 */
export const CELLAR_CAMPS = [{ x: 150, z: -28, tier: 2 }, { x: 114, z: 47, tier: 2 }] as const;
export const CELLAR_CRATES: readonly (readonly [number, number])[] = [
  [100, -20], [100, -36], [120, -20], [120, -36], [145, -20], [156, -36], [102.5, -44], [102.5, -54], [93, 29], [117, 29], [93, 48], [110, 48],
];
export const VAULTS = [
  { id: 'ring-vault-hall', r: rect(-66, -54, -32, -20), floor: RING_Y.plateau },
  { id: 'ring-vault-arm-s', r: rect(156, 168, -38, -26), floor: RING_Y.flank },
  { id: 'ring-vault-arm-n', r: rect(151, 163, 27, 39), floor: RING_Y.flank },
] as const;
/**
 * Hide sheds in the band (brief #32, review 2 #6), copy A: one by each weak camp and each vault, its door toward the
 * camp, its slit on the way in. Twins give the other half.
 */
export const BAND_HIDES = [
  { r: rect(38, 42, -42, -38), y: RING_Y.plateau, door: { face: 'n', at: 40 }, slit: { face: 'w', at: -40, w: 2 } },
  { r: rect(196, 200, -24, -20), y: RING_Y.crossing, door: { face: 's', at: 198 }, slit: { face: 'e', at: -22, w: 2 } },
  { r: rect(-48, -44, -37, -33), y: RING_Y.plateau, door: { face: 'w', at: -35 }, slit: { face: 'n', at: -46, w: 2 } },
  { r: rect(146, 150, -36, -32), y: RING_Y.flank, door: { face: 'e', at: -34 }, slit: { face: 'n', at: 148, w: 2 } },
  { r: rect(168, 172, 30, 34), y: RING_Y.flank, door: { face: 'w', at: 32 }, slit: { face: 's', at: 170, w: 2 } },
] as const;
/** The walkway over the crossing (#12): x 190 to 232, 6 m wide, pillars either side of the lane. */
const WALKWAY = { x0: CROSS_X, x1: 232, half: 3, pillars: [192, 207, 220, 232], stair: 13 } as const;
/** The flank's ramps down to the crossing (x 178 to 190, about 20°), either side of the covered street; the outer
 * ramp ends at the crossing slope's mean height. */
export const CROSS_RAMPS = [
  { r: rect(178, 190, -27, -8), low: RING_Y.crossing }, { r: rect(178, 190, -40, -27), low: 4.4 },
  { r: rect(178, 190, 18, 27), low: RING_Y.crossing }, { r: rect(178, 190, 27, 44), low: 4.6 },
] as const;

/**
 * The underground (stage b, #22 to #25), all at −3 (one floor, so no 0.5 m kerbs): copy A holds Dawn's big cellar
 * (x 82 to 160, z −80 to −14 in the brief) and Dusk's small one (its twin is Dawn's). Rooms have 4 m ceilings,
 * passages 5 m (the camera test piece's sizes).
 */
const CELLAR_CEIL = RING_Y.cellar + 4;
const PASSAGE_CEIL = RING_Y.cellar + 5;
export const CELLARS = {
  /** The big cellar: a main room under the south flank, linked to the concourse under the town. */
  main: rect(96, 160, -40, -16),
  link: rect(100, 105, -58, -40),
  concourse: rect(92, 114, -80, -58),
  /** The small cellar, the Den's, under the north flank. */
  small: rect(90, 120, 26, 52),
} as const;
/** The walk-in passage (#23): a stair house in the town, its stair, the tiled passage east to the concourse, and on
 * past it to a rope shaft up into a large hall. */
export const WALK_IN = {
  house: rect(48, 60, -80, -54), stair: rect(51, 57, -80, -58), passage: rect(51, 92, -80, -76),
  on: rect(114, 120, -80, -76), shaft: rect(120, 124, -80, -76), hall: rect(116, 140, -92, -70),
} as const;
/** The big cellar's stair house on the south flank, and the Den's on the north flank with its open hatch shaft. */
export const STAIR_HOUSES = {
  main: { house: rect(130, 140, -40, -18), stair: rect(132, 138, -40, -22) },
  den: { house: rect(72, 92, 26, 40), stair: rect(74, 90, 30, 36) },
} as const;
export const HATCH = rect(112, 116, 38, 42);
/** The rich districts' way out of the Den cellar (D-LEVEL-025): a 4 x 4 m rope shaft from its floor up into a district
 * building's ground floor (copy A in D's Strongroom; the twin in C's Lantern Tower). */
export const DEN_SHAFT = rect(90, 94, 48, 52);
/**
 * The plans' two stairs down to the concourses (D-LEVEL-026), each unique to its district: A's in the Packing House
 * (a3s), from its street floor at the east end down to Dawn's concourse (the foot runs on under the Undercroft in a low
 * alcove), and B's in b3, from its west door down to Dusk's. Both are carved in Dawn's half and plugged at their twins.
 * `open` is the stairwell up to the sky inside its building; the rest of the stair has a 3.5 m ceiling.
 */
export const STAIRS_DOWN = [
  { r: rect(92.5, 111.5, -73, -69), up: 'e', open: rect(98, 111.5, -73, -69) },
  { r: rect(-113, -109, 49, 68), up: 's', open: rect(-113, -109, 49, 68) },
] as const;
const ALCOVE_CEIL = 3.5;
const stairVoids = (st: (typeof STAIRS_DOWN)[number]): Void[] => carveRects(st.r, st.open)
  .map((r) => ({ r, floor: RING_Y.cellar, ceiling: ALCOVE_CEIL, material: 'stone' as const, layer: 'under' as const }))
  .concat({ r: st.open, floor: RING_Y.cellar, ceiling: OPEN, material: 'stone', layer: 'under' });
/** The rect less the hole (one side cut off: the hole spans the rect across). */
function carveRects(r: Rect, hole: Rect): Rect[] {
  return [rect(r.x0, hole.x0, r.z0, r.z1), rect(hole.x1, r.x1, r.z0, r.z1), rect(r.x0, r.x1, r.z0, hole.z0), rect(r.x0, r.x1, hole.z1, r.z1)]
    .filter((q) => q.x1 - q.x0 > 0.01 && q.z1 - q.z0 > 0.01 && q.x0 >= r.x0 && q.x1 <= r.x1 && q.z0 >= r.z0 && q.z1 <= r.z1);
}
/** The Den (#24, neutral) and copy A's two teleporter pads (#25): the concourse's (Dawn) and the small cellar's (Dusk). */
export const DEN = { x: 107, z: 31, radius: 4 } as const;
export const PADS = [[96, -65], [100, 47]] as const;
/** Pads sit in small roofed booths (7 m square, 2.5 m inside), and channel for 4 s on the ring (#25, the reference's). */
const PAD = { r: 2.5, h: 0.1, booth: 3.5, boothTop: 0, channelS: 4 } as const;
/**
 * Shallow passages (#26, D-LEVEL-024): roofed ways through blocks, 4 m wide, no pits. A gallery's floor is +12.2 on a
 * +10 street: in by one 2.2 m mantle through an arch in either end face, out by a 2.2 m drop. A flank pend's floor is
 * the street's (+10), its south face on the flank's edge: in by a 2.2 m mantle from the flank (+7.8), out by walking.
 */
export const SHALLOW_Y = { gallery: 12.2, pend: RING_Y.plateau, head: 3.6 } as const;
export const SHALLOW: readonly { readonly id: string; readonly r: Rect; readonly floor: number }[] = [
  { id: 'undercroft', r: rect(94, 98, -78, -66), floor: SHALLOW_Y.gallery },
  { id: 'pend', r: rect(28, 44, -62, -58), floor: SHALLOW_Y.gallery },
  { id: 'flank-pend', r: rect(121, 125, FLANK.z1, 94), floor: SHALLOW_Y.pend },
  { id: 'glasshouse', r: rect(42, 83, 112, 116), floor: SHALLOW_Y.gallery },
];
/**
 * Deep lines (stage c, #27): sealed, sight only (13.8 pick 1). A gallery beside the arena at −15.5 with three barred
 * arches into the arena's ring terrace, a tube from its east end rising to −3 by the big cellar, and a short tube from
 * its west end rising to the small cellar. Each tube ends in rock; `crawlGaps` opens a gap under 1 m high there.
 */
const DEEP_HEAD = 4;
export const DEEP_LINES = {
  gallery: rect(-36, 23, -52, -36),
  arches: [rect(-17.5, -14.5, -36, -15), rect(-1.5, 1.5, -36, -19), rect(14.5, 17.5, -36, -15)],
  tube: [rect(23, 53, -46, -42), rect(49, 53, -46, -28)],
  rise: rect(53, 92, -32, -28),
  short: rect(-60, -36, -44, -40),
  shortRise: rect(-87, -60, -44, -40),
  gaps: [rect(92, 96, -31, -29), rect(-90, -87, -43, -41)],
} as const;
const CRAWL = 0.8;
/** Ground the districts keep off beyond the band: copy A's walk-in houses, and the shallow passages with a street
 * apron at each end (twins by turnRect). */
export const RESERVED: readonly Rect[] = [
  ...[WALK_IN.house, WALK_IN.hall].map((r) => rect(r.x0 - 2, r.x1 + 2, r.z0 - 2, r.z1 + 2)),
  ...SHALLOW.map(({ r }) => (r.x1 - r.x0 > r.z1 - r.z0 ? rect(r.x0 - 2, r.x1 + 2, r.z0, r.z1) : rect(r.x0, r.x1, r.z0 - 2, r.z1 + 2))),
];

const rampY = (x: number): number => RING_Y.rim + ((x - CORRIDOR.x0) * (RING_Y.arm - RING_Y.rim)) / (CORRIDOR.x1 - CORRIDOR.x0);
const r1 = (a: number): number => Math.round(a * 10) / 10;
/** Plan edges on the half-metre grid, so no carved box comes out thinner than the nav sample step (D-LEVEL-027). */
const r5 = (a: number): number => Math.round(a * 2) / 2;

/** Rectangles covering an oval (half sizes a, b) in bands `step` deep, each as wide as the oval at its inner edge. */
export function oval(a: number, b: number, step: number): Rect[] {
  const out: Rect[] = [];
  for (let z = 0; z < b; z += step) {
    const z1 = Math.min(b, z + step);
    const hx = r5(a * Math.sqrt(1 - (z / b) ** 2));
    out.push(rect(-hx, hx, z, z1), rect(-hx, hx, -z1, -z));
  }
  return out;
}
/** The arm in 6 m steps, each as wide as the skewed strip over it. */
export function armSteps(): Rect[] {
  const out: Rect[] = [];
  for (let x = ARM.x0; x < ARM.x1; x += ARM.step) {
    const x1 = Math.min(ARM.x1, x + ARM.step);
    out.push(rect(x, x1, r5(armZ(x) - ARM.half), r5(armZ(x1) + ARM.half)));
  }
  return out;
}
/** The hall's roof tier k: the long and short rectangles of its cross, shrunk k tiers. */
function tier(k: number, inset = 0): Rect[] {
  const d = HALL.tier * k + inset;
  const [lx, lz] = HALL.long;
  const [sx, sz] = HALL.short;
  return [rect(-(lx - d), lx - d, -(lz - d), lz - d), ...(sz - d > 0 ? [rect(-(sx - d), sx - d, -(sz - d), sz - d)] : [])];
}
const inside = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
const v2 = (r: Rect, floor: number, ceiling: number, material?: Void['material']): Void => ({ r, floor, ceiling, ...(material ? { material } : {}) });

/** A rising tube in three sections, each with its floor's height at its high end: from −15.5 up to −3 toward `up`. Lengths are multiples of 3, so every cut lands on a whole metre. */
function tubeSections(r: Rect, up: 'e' | 'w'): [Rect, number][] {
  const n = 3;
  const w = (r.x1 - r.x0) / n;
  return Array.from({ length: n }, (_, i) => {
    const s = rect(r.x0 + w * i, r.x0 + w * (i + 1), r.z0, r.z1);
    const t = up === 'e' ? (i + 1) / n : (n - i) / n;
    return [s, RING_Y.deep + (RING_Y.cellar - RING_Y.deep) * t];
  });
}

/** Copy A's voids (13.2 item 4: the one list carved before the half-turn). */
export function middleVoids(flags: RingFlags): Void[] {
  const Y = RING_Y;
  const sections = [30, 44, 58, 72];
  return [
    // The street: flank terraces, the arm, its plaza, the rise and the covered street to the crossing; the stairs.
    v2(FLANK, Y.flank, OPEN, 'stone'),
    ...armSteps().map((r) => v2(r, Y.arm, OPEN, 'road')),
    v2(PLAZA, Y.plaza, OPEN, 'stone'),
    v2(RISE, Y.plaza, OPEN, 'stone'),
    v2(COVERED, Y.crossing, 9, 'road'),
    v2(STAIR_A, Y.arm, OPEN, 'stone'),
    v2(STAIR_B, Y.arm, OPEN, 'stone'),
    ...CROSS_RAMPS.map(({ r }) => v2(r, Y.crossing, OPEN, 'road')),
    // The hall: its lane level under the stepped roof (each tier's ceiling a slab below its top), the lane's cut, the
    // inner level and its stair.
    ...ROOF_H.flatMap((h, k) => tier(k, HALL.wall).map((r) => rect(r.x0, r.x1, Math.max(r.z0, -HALL.lane), Math.min(r.z1, HALL.lane)))
      .filter((r) => r.z1 > r.z0).map((r) => v2(r, Y.hall, h - SLAB, 'wood'))),
    v2(LANE_CUT, Y.hall, OPEN, 'road'),
    v2(INNER, Y.inner, Y.hall - 1, 'stone'),
    v2(INNER_STAIR, Y.inner, Y.hall, 'stone'),
    // The arena: rim, ring and floor ovals under its roof slab, the ramp's corridor and channel, a side vault and shaft.
    ...oval(...ARENA.rim, 4).map((r) => v2(r, Y.rim, Y.arenaRoof, 'stone')),
    ...oval(...ARENA.ring, 4).map((r) => v2(r, Y.ring, Y.arenaRoof, 'stone')),
    ...oval(...ARENA.floor, 2.5).map((r) => v2(r, Y.floor, Y.arenaRoof, 'stone')),
    ...sections.slice(1).map((x1, i) => v2(rect(sections[i]!, x1, CORRIDOR.z0, CORRIDOR.z1), Y.rim, r1(rampY(x1) + CORRIDOR_HEAD), 'stone')),
    v2(CHANNEL, Y.floor, Y.arenaRoof, 'stone'),
    v2(VAULT, Y.vault, Y.arenaRoof, 'stone'),
    v2(SHAFT, Y.vault, flags.vaultRopes ? OPEN : Y.plateau, 'stone'),
    // The underground (stage b): cellars, the walk-in passage and its stairs and shaft, the Den's stair and hatch.
    v2(CELLARS.main, Y.cellar, CELLAR_CEIL, 'stone'),
    v2(CELLARS.link, Y.cellar, PASSAGE_CEIL, 'stone'),
    v2(CELLARS.concourse, Y.cellar, CELLAR_CEIL, 'stone'),
    v2(CELLARS.small, Y.cellar, CELLAR_CEIL, 'stone'),
    v2(WALK_IN.stair, Y.cellar, OPEN, 'stone'),
    v2(WALK_IN.passage, Y.cellar, PASSAGE_CEIL, 'stone'),
    v2(WALK_IN.on, Y.cellar, PASSAGE_CEIL, 'stone'),
    v2(WALK_IN.shaft, Y.cellar, OPEN, 'stone'),
    v2(STAIR_HOUSES.main.stair, Y.cellar, OPEN, 'stone'),
    v2(STAIR_HOUSES.den.stair, Y.cellar, OPEN, 'stone'),
    v2(HATCH, Y.cellar, OPEN, 'stone'),
    v2(DEN_SHAFT, Y.cellar, OPEN, 'stone'),
    // Deep lines (stage c): the gallery, its barred arches, the tubes (ceilings stepped over their rising floors), and
    // the crawl gaps only when flagged.
    v2(DEEP_LINES.gallery, Y.deep, Y.deep + DEEP_HEAD, 'stone'),
    ...DEEP_LINES.arches.map((r) => v2(r, Y.deep, Y.rim - 0.5, 'stone')),
    ...DEEP_LINES.tube.map((r) => v2(r, Y.deep, Y.deep + DEEP_HEAD, 'stone')),
    v2(DEEP_LINES.short, Y.deep, Y.deep + DEEP_HEAD, 'stone'),
    ...tubeSections(DEEP_LINES.rise, 'e').map(([r, top]) => v2(r, Y.deep, r1(top + DEEP_HEAD), 'stone')),
    ...tubeSections(DEEP_LINES.shortRise, 'w').map(([r, top]) => v2(r, Y.deep, r1(top + DEEP_HEAD), 'stone')),
    ...(flags.crawlGaps ? DEEP_LINES.gaps.map((r) => v2(r, Y.cellar, Y.cellar + CRAWL, 'stone')) : []),
  ];
}

/** Copy A's ground masses beyond the terraces: the middle band (+10, the crossings +3.5) and the hall's roof tiers. */
function solids(): Solid[] {
  const s = (r: Rect, y0: number, y1: number, material: Solid['material']): Solid => ({ r, y0, y1, material });
  return [
    s(rect(-CROSS_X, CROSS_X, -MID_Z, 0), RING_DEEP, RING_Y.plateau, 'grass'),
    s(rect(CROSS_X, CROSSING.wall, -MID_Z, 0), RING_DEEP, RING_Y.crossing, 'road'),
    s(rect(-CROSSING.wall, -CROSS_X, -MID_Z, 0), RING_DEEP, RING_Y.crossing, 'road'),
    ...ROOF_H.flatMap((h, k) => tier(k).map((r) => s(r, RING_Y.plateau, h, 'roof'))),
  ];
}

/** Copy A's ramps, stairs, bridges, decks and cover, added after carving. `ground` is what lanes stand on. */
function fills(): { ground: BlockoutPrim[]; rest: BlockoutPrim[] } {
  const Y = RING_Y;
  const [s0, s1] = [r5(armZ(97 - ARM.step) - ARM.half - 2), r5(armZ(103 + ARM.step) + ARM.half + 2)];
  const [d0, d1] = [r5(armZ(121 - ARM.step) - ARM.half - 2), r5(armZ(135 + ARM.step) + ARM.half + 2)];
  const bridge = (x0: number, x1: number, z0: number, z1: number) => [
    block(x0, x1, z0, z1, Y.flank, Y.bridge, 'wood'),
    ramp(x0, x1, z0 - 3, z0, Y.flank, Y.bridge, 'n', 'wood'),
    ramp(x0, x1, z1, z1 + 3, Y.flank, Y.bridge, 's', 'wood'),
  ];
  const P = PERCH;
  const [south, north] = P.posts;
  return {
    ground: [
      ramp(LANE_CUT.x0, LANE_CUT.x1, LANE_CUT.z0, LANE_CUT.z1, Y.hall, Y.plateau, 's', 'road'),
      ramp(CROSS_X, CROSSING.wall, -MID_Z, -CROSSING.flat, Y.crossing, Y.low, 's', 'road'),
      ramp(CROSS_X, CROSSING.wall, CROSSING.flat, MID_Z, Y.crossing, Y.low, 'n', 'road'),
    ],
    rest: [
      // The arm's ways out: stairs A and B, the plaza steps and the rise to the covered street.
      ramp(STAIR_A.x0, STAIR_A.x1, STAIR_A.z0, STAIR_A.z0 + 15, Y.arm, Y.flank, 's', 'stone'),
      ramp(STAIR_B.x0, STAIR_B.x1, STAIR_B.z1 - 15, STAIR_B.z1, Y.arm, Y.flank, 'n', 'stone'),
      ramp(PLAZA.x0, PLAZA.x0 + 6, PLAZA.z0, PLAZA.z1, Y.plaza, Y.arm, 'w', 'stone'),
      ramp(RISE.x0, RISE.x1, RISE.z0, RISE.z1, Y.plaza, Y.crossing, 'e', 'stone'),
      // The flank's ramps down to the crossing.
      ...CROSS_RAMPS.map(({ r, low }) => ramp(r.x0, r.x1, r.z0, r.z1, low, Y.flank, 'w', 'road')),
      // Two bridges over the arm (#9): a 6 m footbridge and a 14 m deck.
      ...bridge(97, 103, s0, s1),
      ...bridge(121, 135, d0, d1),
      // The arena ramp, then its channel down through the rim and ring terraces to the floor.
      ramp(CORRIDOR.x0, CORRIDOR.x1, CORRIDOR.z0, CORRIDOR.z1, Y.rim, Y.arm, 'e', 'stone'),
      block(22, 30, CHANNEL.z0, CHANNEL.z1, Y.floor, Y.ring, 'stone'),
      ramp(22, 30, CHANNEL.z0, CHANNEL.z1, Y.ring, Y.rim, 'e', 'stone'),
      ramp(11, 22, CHANNEL.z0, CHANNEL.z1, Y.floor, Y.ring, 'e', 'stone'),
      // 1.5 m step blocks against the bowl's walls (floor to ring, ring to rim), either side of the channel, clear of
      // the deep line's arches: ways up without the ramp, and cover.
      ...[rect(8.5, 10.5, 5.2, 7.3), rect(6.3, 8.3, -9.8, -7.6)].map((r) => block(r.x0, r.x1, r.z0, r.z1, Y.floor, Y.floor + 1.5, 'stone')),
      ...[rect(19.2, 21.2, 8.5, 11.5), rect(19.2, 21.2, -11.5, -8.5)].map((r) => block(r.x0, r.x1, r.z0, r.z1, Y.ring, Y.ring + 1.5, 'stone')),
      // Cistern columns on the ring terrace: cover in the bowl, holding up its roof.
      ...[[0, -15], [17, -11], [17, 11]].map(([x, z]) => column(x!, z!, 1.5, Y.ring, Y.arenaRoof, 'stone')),
      // The inner level's stair, down from the hall lane.
      ramp(INNER_STAIR.x0, INNER_STAIR.x1, INNER_STAIR.z0, INNER_STAIR.z1, Y.inner, Y.hall, 'n', 'stone'),
      // Stairs up the roof's tiers, along z = 0.
      ...[[31, 0], [26, 1], [21, 2], [6, 3]].map(([x, k]) => ramp(x!, x! + 4, -1.5, 1.5, ROOF_H[k!]!, ROOF_H[k! + 1]!, 'w', 'roof')),
      // The perch, its pillar in the arm, its rope posts on the flanks and their gangways.
      block(P.x - P.half, P.x + P.half, P.z - P.half, P.z + P.half, Y.perch - SLAB, Y.perch, 'wood'),
      column(P.x, P.z, 1.5, Y.arm, Y.perch - SLAB, 'stone'),
      ...[south, north].map((z) => block(P.x - P.post, P.x + P.post, z - P.post, z + P.post, Y.flank, Y.perch, 'stone')),
      block(P.x - 1, P.x + 1, south + P.post, P.z - P.half, Y.perch - SLAB, Y.perch, 'wood'),
      block(P.x - 1, P.x + 1, P.z + P.half, north - P.post, Y.perch - SLAB, Y.perch, 'wood'),
      // The walkway over the crossing, its pillars either side of the lane and its stair down at the outer end.
      block(WALKWAY.x0, WALKWAY.x1, -WALKWAY.half, WALKWAY.half, Y.walkway - SLAB, Y.walkway, 'wood'),
      ...WALKWAY.pillars.flatMap((x) => [-2.2, 2.2].map((z) => column(x, z, 0.6, Y.crossing, Y.walkway - SLAB, 'stone'))),
      ramp(WALKWAY.x1 - 6, WALKWAY.x1, WALKWAY.half, WALKWAY.half + WALKWAY.stair, Y.crossing, Y.walkway, 's', 'wood'),
      // The underground's stairs (30 to 34°) and the teleporter pads.
      ramp(WALK_IN.stair.x0, WALK_IN.stair.x1, WALK_IN.stair.z0 + 2, WALK_IN.stair.z1, Y.cellar, Y.plateau, 'n', 'stone'),
      ramp(STAIR_HOUSES.main.stair.x0, STAIR_HOUSES.main.stair.x1, STAIR_HOUSES.main.stair.z0 + 2, STAIR_HOUSES.main.stair.z1, Y.cellar, Y.flank, 'n', 'stone'),
      ramp(STAIR_HOUSES.den.stair.x0, STAIR_HOUSES.den.stair.x1, STAIR_HOUSES.den.stair.z0, STAIR_HOUSES.den.stair.z1, Y.cellar, Y.flank, 'w', 'stone'),
      ...PADS.map(([x, z]) => column(x, z, PAD.r, Y.cellar, Y.cellar + PAD.h, 'stone')),
      // The deep tubes' rising floors, and bars across the gallery's arches where they meet the ring terrace.
      ramp(DEEP_LINES.rise.x0, DEEP_LINES.rise.x1, DEEP_LINES.rise.z0, DEEP_LINES.rise.z1, Y.deep, Y.cellar, 'e', 'stone'),
      ramp(DEEP_LINES.shortRise.x0, DEEP_LINES.shortRise.x1, DEEP_LINES.shortRise.z0, DEEP_LINES.shortRise.z1, Y.deep, Y.cellar, 'w', 'stone'),
      // The grille: an invisible movement-only filler stops heroes (the renderer draws none for it), and visible iron
      // bars 0.5 m apart, off the arch's centre line, carry the look; sight and shots pass between them.
      ...DEEP_LINES.arches.flatMap((r) => [
        // 1 m deep: the nav samples every 0.5 m, and stepped clean over a filler exactly that deep (D-LEVEL-027).
        { ...block(r.x0, r.x1, r.z1 - 1, r.z1, Y.deep, Y.rim - 0.5, 'metal'), blocks: 'movement' as const },
        // The bars collide through the filler only (no collider thinner than the nav sample step).
        ...[-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].map((dx) => column((r.x0 + r.x1) / 2 + dx, r.z1 - 0.25, 0.08, Y.deep, Y.rim - 0.5, 'metal', false)),
      ]),
    ],
  };
}

/** Copy A's climbs and vents: the perch's two ropes and two launch vents (#29), the vault shaft's rope (flagged). */
function climbsAndVents(flags: RingFlags): { climbs: ClimbSpec[]; springs: Spring[]; steps: BlockoutPrim[] } {
  const P = PERCH;
  const [south, north] = P.posts;
  const land = (dx: number) => v(P.x + dx, RING_Y.perch, P.z + dx);
  // The two cellar ropes rise from a 1 m step at their foot, so neither climbs over 12 m (GDD §3.8, D-LEVEL-027).
  const foot = RING_Y.cellar + 1;
  const walkIn = vine(WALK_IN.shaft.x1, (WALK_IN.shaft.z0 + WALK_IN.shaft.z1) / 2, RING_Y.plateau, 1, 0, foot);
  const den = vine((DEN_SHAFT.x0 + DEN_SHAFT.x1) / 2, DEN_SHAFT.z1, RING_Y.plateau, 0, 1, foot);
  const steps = [...[walkIn, den].map((c) => (c.inX !== 0
    ? block(Math.min(c.x, c.x - c.inX * 1.6), Math.max(c.x, c.x - c.inX * 1.6), c.z - 0.8, c.z + 0.8, RING_Y.cellar, foot, 'stone')
    : block(c.x - 0.8, c.x + 0.8, Math.min(c.z, c.z - c.inZ * 1.6), Math.max(c.z, c.z - c.inZ * 1.6), RING_Y.cellar, foot, 'stone'))),
    ramp(FLANK.x0, FLANK.x0 + FLANK_STEP.run, FLANK_STEP.z - FLANK_STEP.half, FLANK_STEP.z + FLANK_STEP.half, RING_Y.flank, RING_Y.plateau, 'w', 'stone')];
  return {
    steps,
    climbs: [
      vine(P.x, south - P.post, RING_Y.perch, 0, 1, ROPE_FLOOR),
      vine(P.x, north + P.post, RING_Y.perch, 0, -1, ROPE_FLOOR),
      ...(flags.vaultRopes ? [vine((SHAFT.x0 + SHAFT.x1) / 2, SHAFT.z0, RING_Y.plateau, 0, -1, RING_Y.vault)] : []),
      // The walk-in passage's way out: a rope up the shaft into the large hall; the Den's hatch ladder.
      walkIn,
      { kind: 'ladder', x: (HATCH.x0 + HATCH.x1) / 2, z: HATCH.z1, floor: RING_Y.cellar, roof: RING_Y.flank, inX: 0, inZ: 1 },
      den,
    ],
    springs: [
      { pad: v(167, RING_Y.flank, -19), radius: 1.5, land: land(-2), apexY: RING_Y.perch + 4 },
      { pad: v(65, RING_Y.plateau, 15), radius: 1.5, land: land(2), apexY: RING_Y.perch + 4 },
    ],
  };
}

/** Nav waypoints on every floor the 12 m surface grid can't see (y a hint: the node snaps to the floor below it). */
function navPoints(): Vec3[] {
  const Y = RING_Y;
  const over = (y: number) => y + 0.2;
  const points: Vec3[] = [];
  for (let x = ARM.x0 + 4; x < ARM.x1; x += 8) points.push(v(x, over(Y.arm), r1(armZ(x))));
  for (const z of [-4, 5, 14]) points.push(v(159, over(Y.plaza), z), v(185, over(Y.crossing), z));
  for (const x of [-30, -18, -6, 6, 18, 30]) for (const z of [-18, -6, 6, 18]) if (Math.abs(x) < 26 || Math.abs(z) < 20) points.push(v(x, over(Y.hall), z));
  for (const x of [-20, -8, 4, 16]) for (const z of [-24, -12, 0, 12, 24]) points.push(v(x, over(Y.inner), z));
  // The arena's rim, gridded; no node over the deep line's arches (it would snap through the rim into them).
  const arches = [...DEEP_LINES.arches, ...DEEP_LINES.arches.map(turnRect)].map((r) => rect(r.x0 - 2, r.x1 + 2, r.z0 - 2, r.z1 + 2));
  for (let x = -24; x <= 24; x += 8) for (let z = -24; z <= 24; z += 8) if (!arches.some((r) => inside(r, x, z))) points.push(v(x, Y.rim + 0.3, z));
  for (const x of [37, 51, 65]) points.push(v(x, over(rampY(x)), CORRIDOR.z0 + 6));
  points.push(v(24, over(Y.vault), -31), v(26, over(Y.ring), -1), v(16, over(Y.floor + 1.4), -1));
  points.push(v(PERCH.x, over(Y.perch), -7), v(PERCH.x, over(Y.perch), 15));
  points.push(v(100, over(Y.bridge), 0), v(128, over(Y.bridge), 3));
  for (const x of [196, 212, 228]) points.push(v(x, over(Y.walkway), 0));
  const cellar = (r: Rect) => {
    for (let x = r.x0 + 2; x < r.x1; x += 8) for (let z = r.z0 + 2; z < r.z1; z += 8) points.push(v(x, over(Y.cellar), z));
  };
  [CELLARS.main, CELLARS.concourse, CELLARS.small, WALK_IN.passage, CELLARS.link, WALK_IN.on].forEach(cellar);
  for (const { r, floor } of SHALLOW) {
    const along = r.x1 - r.x0 > r.z1 - r.z0;
    const [a, b] = along ? [r.x0, r.x1] : [r.z0, r.z1];
    for (let s = a + 2; s < b; s += 8) points.push(along ? v(s, over(floor), (r.z0 + r.z1) / 2) : v((r.x0 + r.x1) / 2, over(floor), s));
  }
  for (const z of [-30, -18, 22, 36]) points.push(v(184, over(5.6), z));
  for (const [x, z] of [[9.5, 6.2], [7.3, -8.7], [20.2, 10], [20.2, -10]] as const) points.push(v(x, over(x > 15 ? Y.ring + 1.5 : Y.floor + 1.5), z));
  for (const [x, z] of PADS) points.push(v(x, over(Y.cellar + PAD.h), z));
  points.push(v(DEN.x, over(Y.cellar), DEN.z), v(WALK_IN.shaft.x0 + 1, over(Y.cellar), -78), v(HATCH.x0 + 2, over(Y.cellar), HATCH.z0 + 2));
  return points;
}

/** Layer volumes (D-AI-020, axis-aligned, floor to ceiling; the first holding a point wins): copy A, turned below. */
function layers(): { layer: MapLayer; r: Rect; y0: number; y1: number }[] {
  const Y = RING_Y;
  const D = DEEP_LINES;
  const deep = (r: Rect, y1: number) => ({ layer: 'deep' as const, r, y0: Y.deep, y1 });
  return [
    // Deep first: the arches run under the arena's rim, inside its 'under' box.
    deep(D.gallery, Y.deep + DEEP_HEAD), ...D.arches.map((r) => deep(r, Y.rim - 0.5)), ...D.tube.map((r) => deep(r, Y.deep + DEEP_HEAD)),
    deep(D.short, Y.deep + DEEP_HEAD), deep(rect(D.rise.x0, D.gaps[0]!.x1, D.rise.z0, D.rise.z1), Y.cellar + DEEP_HEAD),
    deep(rect(D.gaps[1]!.x0, D.shortRise.x1, D.shortRise.z0, D.shortRise.z1), Y.cellar + DEEP_HEAD),
    { layer: 'under', r: rect(-ARENA.rim[0] - 1, ARENA.rim[0] + 1, VAULT.z0, -VAULT.z0), y0: Y.floor, y1: Y.arenaRoof },
    { layer: 'under', r: rect(CORRIDOR.x0, CORRIDOR.x1, CORRIDOR.z0, CORRIDOR.z1), y0: Y.rim, y1: Y.arm + CORRIDOR_HEAD },
    { layer: 'under', r: rect(INNER.x0, INNER_STAIR.x1, INNER.z0, INNER.z1), y0: Y.inner, y1: Y.hall - 1 },
    { layer: 'under', r: SHAFT, y0: Y.vault, y1: Y.plateau },
    ...[CELLARS.main, CELLARS.link, CELLARS.concourse, CELLARS.small, WALK_IN.passage, WALK_IN.on, WALK_IN.shaft].map((r) => ({ layer: 'under' as const, r, y0: Y.cellar, y1: PASSAGE_CEIL })),
    ...[STAIR_HOUSES.main.stair, STAIR_HOUSES.den.stair, WALK_IN.stair, HATCH].map((r) => ({ layer: 'under' as const, r, y0: Y.cellar, y1: Y.cellar + 4 })),
  ];
}

/**
 * Copy A's buildings (each enterable, each with a job): the walk-in stair house and the large hall the passage's rope
 * rises into; the stair houses of the big cellar and the Den (the Den has no lane door: its stair house stands on the
 * flank, and its hatch is open to the sky, #24); the perch's rope houses; the vaults; the pads' booths; the shallow
 * passages. Doors stand by each stair's top.
 */
function houses(): SpecPart[] {
  type Spec = Omit<ShellSpec, 'id' | 'archetype' | 'zone' | 'style' | 'material' | 'roof' | 'x0' | 'x1' | 'z0' | 'z1'>;
  const house = (id: string, archetype: string, r: Rect, spec: Spec) => shell({
    id, archetype, zone: 'middle', style: 'market-stone', material: 'stone', roof: 'flat', x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, ...spec,
  });
  const plain = (id: string, r: Rect, floor: number, height: number, gaps: ShellSpec['gaps']) => house(id, 'stair-house', r, { floors: [floor], top: floor + height, gaps });
  const door = (face: 'n' | 's' | 'e' | 'w', at: number, kind: 'door' | 'loading' | 'arch' = 'door', storey = 0) => ({ face, storey, at, kind });
  const P = PERCH;
  const rope = (r: Rect, k: number) => {
    // The south house (k 0) climbs its stairs north from its back wall; the north house, south. Both stop short of the
    // post, whose face toward the back wall carries the rope.
    const south = k === 0;
    const [zs, ze] = south ? [r.z0 + 0.5, r.z0 + 8.5] : [r.z1 - 8.5, r.z1 - 0.5];
    const up = south ? 'n' as const : 's' as const;
    const post = P.posts[k]! + (south ? -P.post : P.post);
    return house(`ring-rope-house-${south ? 's' : 'n'}`, 'rope-house', r, {
      floors: [RING_Y.flank, 12.4, ROPE_FLOOR], top: ROPE_FLOOR + 4.4,
      gaps: [door(south ? 'n' : 's', 111), door('w', (r.z0 + r.z1) / 2)],
      stairs: [{ r: rect(110, 112.4, zs, ze), storey: 0, up }, { r: rect(104.6, 107, zs, ze), storey: 1, up }],
      holes: [{ storey: 'roof', r: south ? rect(P.x - P.post, P.x + P.post, post - 2, post) : rect(P.x - P.post, P.x + P.post, post, post + 2), kind: 'void' }],
    });
  };
  const vault = (id: string, r: Rect, floor: number): SpecPart => {
    const x = (r.x0 + r.x1) / 2;
    const z = (r.z0 + r.z1) / 2;
    const p = house(id, 'vault', r, { floors: [floor], top: floor + 5.4, gaps: [door('n', x), door('s', x), door('e', z)] });
    return { ...p, thickets: [{ pos: v(x, floor, z), yaw: 0, tier: 3, building: 0, storey: 0 }] };
  };
  const booth = ([x, z]: readonly [number, number], k: number) => house(`ring-pad-booth-${k}`, 'pad-booth',
    rect(x - PAD.booth, x + PAD.booth, z - PAD.booth, z + PAD.booth),
    // Two ways in on different faces, like every enterable building (GDD §6.8, D-LEVEL-027).
    { floors: [RING_Y.cellar], top: PAD.boothTop, gaps: k === 0 ? [door('e', z, 'arch'), door('n', x, 'arch')] : [door('s', x, 'arch'), door('e', z, 'arch')] });
  const passage = ({ id, r, floor }: (typeof SHALLOW)[number]): SpecPart => {
    const along = r.x1 - r.x0 > r.z1 - r.z0;
    const [lo, hi] = along ? ['w', 'e'] as const : ['s', 'n'] as const;
    const mid = along ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2;
    const p = house(`ring-passage-${id}`, 'passage', r, { floors: [floor], top: floor + SHALLOW_Y.head + SLAB, gaps: [door(lo, mid, 'arch'), door(hi, mid, 'arch')] });
    // A gallery stands on a plinth up to its floor slab: the 2.2 m faces under its end arches are the mantles in.
    return floor > RING_Y.plateau ? { ...p, prims: [...p.prims, block(r.x0, r.x1, r.z0, r.z1, RING_Y.plateau, floor, 'stone')] } : p;
  };
  return [
    plain('ring-walk-in-stair', WALK_IN.house, RING_Y.plateau, 5, [door('n', 54), door('w', -57)]),
    house('ring-walk-in-hall', 'stair-house', WALK_IN.hall, { floors: [RING_Y.plateau], top: RING_Y.plateau + 8, gaps: [door('e', -81, 'loading'), door('s', 128, 'loading')] }), // its north face abuts the Orchard's a4 (no door into it, D-LEVEL-027)
    plain('ring-cellar-stair', STAIR_HOUSES.main.house, RING_Y.flank, 5, [door('n', 135), door('e', -21)]),
    plain('ring-den-stair', STAIR_HOUSES.den.house, RING_Y.flank, 5, [door('n', 77), door('s', 77)]),
    ...ROPE_HOUSES.map(rope),
    ...VAULTS.map(({ id, r, floor }) => vault(id, r, floor)),
    ...PADS.map(booth),
    ...SHALLOW.map(passage),
  ];
}
/** A part turned half a turn, names and teams kept (copy A's pieces on Dusk's side go into Dawn's half turned). */
const turnPart = (p: SpecPart): SpecPart => mirrorPart(p, {
  v: TURN.v, yaw: TURN.yaw, prim: (q) => mirrorPrim(q, TURN), climb: TURN.climb, name: (id) => `${id}-w`, flips: false,
});

const turnV = (p: Vec3): Vec3 => TURN.v(p);
const toHalfV = (p: Vec3): Vec3 => (p.z > 0 ? turnV(p) : p);
/** Copy A content in Dawn's half: what stands on Dusk's side (z > 0) goes in turned, and build.ts turns it back. */
const toHalf = (p: BlockoutPrim): BlockoutPrim => (p.centre.z > 0 ? mirrorPrim(p, TURN) : p);
const climbToHalf = (c: ClimbSpec): ClimbSpec => (c.z > 0 ? TURN.climb(c) : c);
const springToHalf = (s: Spring): Spring => (s.pad.z > 0 ? { ...s, pad: turnV(s.pad), land: turnV(s.land) } : s);

/** Does the prim's footprint (a turned rectangle or a circle) overlap the rectangle? Separating axes. */
function footprintHits(p: BlockoutPrim, r: Rect): boolean {
  if (p.shape === 'cylinder') {
    const dx = p.centre.x - Math.max(r.x0, Math.min(r.x1, p.centre.x));
    const dz = p.centre.z - Math.max(r.z0, Math.min(r.z1, p.centre.z));
    return dx * dx + dz * dz < p.radius * p.radius;
  }
  const c = dmath.cos(p.yaw);
  const s = dmath.sin(p.yaw);
  const corners = [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]] as const;
  return [[1, 0], [0, 1], [c, -s], [s, c]].every(([ax, az]) => {
    const proj = corners.map(([x, z]) => x * ax! + z * az!);
    const mid = p.centre.x * ax! + p.centre.z * az!;
    const half = (p.size.x / 2) * Math.abs(c * ax! - s * az!) + (p.size.z / 2) * Math.abs(s * ax! + c * az!);
    return Math.min(...proj) < mid + half - 1e-6 && Math.max(...proj) > mid - half + 1e-6;
  });
}
/** A prim's plan rectangle and height span (its bounding box). */
function boundsOf(p: BlockoutPrim): { r: Rect; y0: number; y1: number } {
  if (p.shape === 'cylinder') {
    return { r: rect(p.centre.x - p.radius, p.centre.x + p.radius, p.centre.z - p.radius, p.centre.z + p.radius), y0: p.centre.y - p.height / 2, y1: p.centre.y + p.height / 2 };
  }
  const c = Math.abs(dmath.cos(p.yaw));
  const s = Math.abs(dmath.sin(p.yaw));
  const hx = (p.size.x * c + p.size.z * s) / 2;
  const hz = (p.size.x * s + p.size.z * c) / 2;
  return { r: rect(p.centre.x - hx, p.centre.x + hx, p.centre.z - hz, p.centre.z + hz), y0: p.centre.y - p.size.y / 2, y1: p.centre.y + p.size.y / 2 };
}

export interface Middle {
  /** Dawn's half of the carved ground and everything added after: build.ts turns it for Dusk. */
  readonly half: SpecPart;
  /** The prims lanes stand on (both halves): carved ground and the lane ramps; no roofs, decks or bridges. */
  readonly ground: readonly BlockoutPrim[];
  readonly layerVolumes: readonly { readonly layer: MapLayer; readonly min: Vec3; readonly max: Vec3 }[];
  readonly runeSpots: Anchor[];
  readonly eggPerches: Anchor[];
  readonly hollow: { readonly centre: Vec3; readonly radius: number; readonly floorY: number };
  /** The four pads, each pair within one half: Dawn's (concourse, small cellar), then Dusk's. */
  readonly teleporters: Teleporter[];
  /** Dawn's half's Den (neutral; build.ts gives Dusk its twin). */
  readonly den: Omit<ShopAnchor, 'team'>;
  /** What is not turned (the stairs down and the plugs at their twins), each at a point in the district it belongs to. */
  readonly own: readonly { readonly x: number; readonly z: number; readonly part: SpecPart }[];
}

/**
 * The middle, carved: `terrain` is Dawn's half of the terraces (plateau and lowlands). Its axis-aligned boxes that a
 * void reaches are carved with the middle band; the rest (curved rims, slopes) must stay clear of every void.
 */
export function middle(terrain: readonly BlockoutPrim[], flags: RingFlags = RING_FLAGS, avoid: readonly BlockoutPrim[] = []): Middle {
  const authored = middleVoids(flags);
  const common = [...authored, ...authored.map(turnVoid)];
  // Each stair down is carved in Dawn's half (Dusk's turned into it) and its twin plugged again (D-LEVEL-026).
  const downs = STAIRS_DOWN.map((st) => ({ st, voids: stairVoids(st) }));
  const all = [...common, ...downs.flatMap(({ voids }) => voids.map((w) => (w.r.z0 >= 0 ? turnVoid(w) : w)))];
  const reached = (r: Rect) => all.some((q) => overlaps(q.r, r));
  const carved: Solid[] = [...solids()];
  const kept: BlockoutPrim[] = [];
  for (const p of terrain) {
    const s = solidOf(p);
    if (s && reached(s.r)) carved.push(s);
    else kept.push(p);
  }
  for (const p of [...kept, ...avoid]) {
    const b = boundsOf(p);
    const hit = all.find((q) => overlaps(q.r, b.r) && q.floor < b.y1 && q.ceiling > b.y0 && footprintHits(p, q.r));
    if (hit) throw new Error(`ring middle: void ${JSON.stringify(hit.r)} cuts an uncarved prim at ${JSON.stringify(p.centre)}`);
  }
  const ground = carve(carved, all, rect(-Infinity, Infinity, -Infinity, 0));
  const { ground: lanes, rest } = fills();
  const { climbs, springs, steps } = climbsAndVents(flags);
  const dawnGround = [...kept, ...ground, ...lanes.map(toHalf)];
  const own = downs.flatMap(({ st, voids }) => {
    const rise = (RING_Y.plateau - RING_Y.cellar) / (st.up === 'e' ? st.r.x1 - st.r.x0 : st.r.z1 - st.r.z0);
    const along = (t: number) => (st.up === 'e' ? v(st.r.x0 + t, 0, (st.r.z0 + st.r.z1) / 2) : v((st.r.x0 + st.r.x1) / 2, 0, st.r.z1 - t));
    const len = st.up === 'e' ? st.r.x1 - st.r.x0 : st.r.z1 - st.r.z0;
    const nav = [1, len / 2, len - 1].map((t) => ({ ...along(t), y: RING_Y.cellar + rise * t }));
    const plug = voids.flatMap((w) => carve([{ r: turnRect(w.r), y0: w.floor, y1: Math.min(w.ceiling, RING_Y.plateau), material: 'grass' }], common,
      rect(-Infinity, Infinity, -Infinity, Infinity)));
    const c = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
    return [{ ...c(st.r), part: part({ prims: [ramp(st.r.x0, st.r.x1, st.r.z0, st.r.z1, RING_Y.cellar, RING_Y.plateau, st.up, 'wood')], nav }) },
      { ...c(turnRect(st.r)), part: part({ prims: plug }) }];
  });
  const volumes = [...layers().flatMap((l) => [l, { ...l, r: turnRect(l.r) }]), ...downs.map(({ st }) => ({ layer: 'under' as const, r: st.r, y0: RING_Y.cellar, y1: RING_Y.plateau }))].map((l) => ({
    layer: l.layer, min: v(l.r.x0, l.y0, l.r.z0), max: v(l.r.x1, l.y1, l.r.z1),
  }));
  const padY = RING_Y.cellar + PAD.h;
  const [[ax, az], [bx, bz]] = PADS;
  // Dawn's pair: copy A's concourse pad and the twin of copy A's small-cellar pad; Dusk's: the other two.
  const pads = [v(ax, padY, az), v(-bx, padY, -bz), v(bx, padY, bz), v(-ax, padY, -az)];
  return {
    half: joinParts(part({
      prims: [...dawnGround, ...[...rest, ...steps].map(toHalf)],
      climbs: climbs.map(climbToHalf),
      springs: springs.map(springToHalf),
      nav: navPoints().map((p) => (p.z > 0 ? turnV(p) : p)),
      thickets: [...REWARDS.map(({ x, y, z, tier }) => ({ pos: v(x, y, z), yaw: 0, tier })),
        ...CELLAR_CAMPS.map(({ x, z, tier }) => ({ pos: toHalfV(v(x, RING_Y.cellar, z)), yaw: 0, tier }))],
      nests: CELLAR_CRATES.map(([x, z]) => ({ pos: toHalfV(v(x, RING_Y.cellar, z)), yaw: 0, variant: 'twig' as const })),
      // The middle band's two zones in Dawn's half (east and west), which its houses name (D-LEVEL-027).
      jungle: [['middle', 0, BAND_X], ['middle-w', -BAND_X, 0]].map(([id, x0, x1]) => ({
        id: id as string, half: 'dawn' as const, paths: [],
        outline: [v(x0 as number, RING_Y.plateau, -MID_Z), v(x1 as number, RING_Y.plateau, -MID_Z), v(x1 as number, RING_Y.plateau, 0), v(x0 as number, RING_Y.plateau, 0)],
      })),
    }), ...[...houses(), ...BAND_HIDES.map((h, k) => hide(`ring-band-hide-${k}`, h.r.x0 < 0 ? 'middle-w' : 'middle', h.r, h.door, h.slit, h.y))]
      .map((h) => ((h.buildings?.[0]?.footprint.centre.z ?? 0) > 0 ? turnPart(h) : h))),
    ground: [...dawnGround, ...dawnGround.map((p) => mirrorPrim(p, TURN))],
    layerVolumes: volumes,
    runeSpots: [at(PERCH.x, RING_Y.perch, PERCH.z, -Math.PI / 2), at(-PERCH.x, RING_Y.perch, -PERCH.z, Math.PI / 2)],
    eggPerches: [at(185, RING_Y.crossing, 5, -Math.PI / 2), at(-185, RING_Y.crossing, -5, Math.PI / 2)],
    hollow: { centre: v(0, RING_Y.floor, 0), radius: 26, floorY: RING_Y.floor },
    teleporters: pads.map((pos, k) => ({ pos, radius: PAD.r, pair: k ^ 1, channelS: PAD.channelS })),
    den: { kind: 'stall', pos: v(-DEN.x, RING_Y.cellar, -DEN.z), yaw: 0, radius: DEN.radius, neutral: true },
    own,
  };
}

/** Is (x, z) ground the middle keeps (the band, and the walk-in houses beyond it): no district there. */
export const inMiddle = (x: number, z: number): boolean =>
  Math.abs(z) < MID_Z || [...RESERVED, ...RESERVED.map(turnRect)].some((r) => inside(r, x, z));
