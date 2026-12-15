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
import type { BlockoutPrim, MapLayer, Spring, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { mirrorPrim, TURN } from '../build';
import { carve, OPEN, solidOf, turnRect, turnVoid, type Solid, type Void } from './carve';
import { rect, type Rect } from './interiors';
import type { ClimbSpec, SpecPart } from './kit';
import { at, block, column, part, ramp, v, vine } from './kit';

/** Bottom of every ground mass. */
export const RING_DEEP = -30;
/** Heights (13.3, not scaled). */
export const RING_Y = {
  base: 17, plateau: 10, low: 6, flank: 7.7, crossing: 3.5, arm: 0.5, plaza: -1.5, hall: 6.5, inner: -1.5,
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
/** The street arm (#7): 16 m wide, x 72 to 150, its centre line skewed from z −3 to +5; carved in 6 m steps. */
export const ARM = { x0: 72, x1: 150, z0: -3, z1: 5, half: 8, step: 6 } as const;
export const armZ = (x: number): number => ARM.z0 + ((x - ARM.x0) * (ARM.z1 - ARM.z0)) / (ARM.x1 - ARM.x0);
/** Flank terraces (#6), the plaza (#10), the rise and covered street (#11), and where the crossing (#12) begins. */
export const FLANK = rect(72, 178, -40, 44);
export const PLAZA = rect(150, 168, -8, 18);
export const RISE = rect(168, 180, -8, 18);
export const COVERED = rect(180, 190, -8, 18);
export const CROSS_X = 190;
/** The crossing's flat street (|z| < flat) and the slopes up to the lowlands (+6) at |z| = MID_Z. */
const CROSSING = { flat: 27, wall: 247 } as const;
/** Stairs A and B out of the arm (#8): 6 m wide, 15 m runs. */
export const STAIR_A = rect(83, 89, -26, -9);
export const STAIR_B = rect(135, 141, 11, 28);
/** The hall (#13 to #17): a cross of two rectangles; its roof steps in 5 m a tier. */
export const HALL = { long: [26, 34], short: [36, 20], wall: 0.5, tier: 5, lane: 24, cut: 48, cutHalf: 10.5 } as const;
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
/** The walkway over the crossing (#12): x 190 to 232, 6 m wide, pillars either side of the lane. */
const WALKWAY = { x0: CROSS_X, x1: 232, half: 3, pillars: [199, 225], stair: 13 } as const;

const rampY = (x: number): number => RING_Y.rim + ((x - CORRIDOR.x0) * (RING_Y.arm - RING_Y.rim)) / (CORRIDOR.x1 - CORRIDOR.x0);
const r1 = (a: number): number => Math.round(a * 10) / 10;

/** Rectangles covering an oval (half sizes a, b) in bands `step` deep, each as wide as the oval at its inner edge. */
export function oval(a: number, b: number, step: number): Rect[] {
  const out: Rect[] = [];
  for (let z = 0; z < b; z += step) {
    const z1 = Math.min(b, z + step);
    const hx = r1(a * Math.sqrt(1 - (z / b) ** 2));
    out.push(rect(-hx, hx, z, z1), rect(-hx, hx, -z1, -z));
  }
  return out;
}
/** The arm in 6 m steps, each as wide as the skewed strip over it. */
export function armSteps(): Rect[] {
  const out: Rect[] = [];
  for (let x = ARM.x0; x < ARM.x1; x += ARM.step) {
    const x1 = Math.min(ARM.x1, x + ARM.step);
    out.push(rect(x, x1, r1(armZ(x) - ARM.half), r1(armZ(x1) + ARM.half)));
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

/** Copy A's voids (13.2 item 4: the one list carved before the half-turn). */
function voids(flags: RingFlags): Void[] {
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
  const [s0, s1] = [r1(armZ(97 - ARM.step) - ARM.half - 2), r1(armZ(103 + ARM.step) + ARM.half + 2)];
  const [d0, d1] = [r1(armZ(121 - ARM.step) - ARM.half - 2), r1(armZ(135 + ARM.step) + ARM.half + 2)];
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
      // Two bridges over the arm (#9): a 6 m footbridge and a 14 m deck.
      ...bridge(97, 103, s0, s1),
      ...bridge(121, 135, d0, d1),
      // The arena ramp, then its channel down through the rim and ring terraces to the floor.
      ramp(CORRIDOR.x0, CORRIDOR.x1, CORRIDOR.z0, CORRIDOR.z1, Y.rim, Y.arm, 'e', 'stone'),
      block(22, 30, CHANNEL.z0, CHANNEL.z1, Y.floor, Y.ring, 'stone'),
      ramp(22, 30, CHANNEL.z0, CHANNEL.z1, Y.ring, Y.rim, 'e', 'stone'),
      ramp(11, 22, CHANNEL.z0, CHANNEL.z1, Y.floor, Y.ring, 'e', 'stone'),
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
    ],
  };
}

/** Copy A's climbs and vents: the perch's two ropes and two launch vents (#29), the vault shaft's rope (flagged). */
function climbsAndVents(flags: RingFlags): { climbs: ClimbSpec[]; springs: Spring[] } {
  const P = PERCH;
  const [south, north] = P.posts;
  const land = (dx: number) => v(P.x + dx, RING_Y.perch, P.z + dx);
  return {
    climbs: [
      vine(P.x, south - P.post, RING_Y.perch, 0, 1, RING_Y.flank),
      vine(P.x, north + P.post, RING_Y.perch, 0, -1, RING_Y.flank),
      ...(flags.vaultRopes ? [vine((SHAFT.x0 + SHAFT.x1) / 2, SHAFT.z0, RING_Y.plateau, 0, -1, RING_Y.vault)] : []),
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
  for (let x = -24; x <= 24; x += 8) for (let z = -24; z <= 24; z += 8) points.push(v(x, Y.rim + 0.3, z));
  for (const x of [37, 51, 65]) points.push(v(x, over(rampY(x)), CORRIDOR.z0 + 6));
  points.push(v(24, over(Y.vault), -31), v(26, over(Y.ring), -1), v(16, over(Y.floor + 1.4), -1));
  points.push(v(PERCH.x, over(Y.perch), -7), v(PERCH.x, over(Y.perch), 15));
  points.push(v(100, over(Y.bridge), 0), v(128, over(Y.bridge), 3));
  for (const x of [196, 212, 228]) points.push(v(x, over(Y.walkway), 0));
  return points;
}

/** Layer volumes (D-AI-020, axis-aligned, floor to ceiling; the first holding a point wins): copy A, turned below. */
function layers(): { layer: MapLayer; r: Rect; y0: number; y1: number }[] {
  const Y = RING_Y;
  return [
    { layer: 'under', r: rect(-ARENA.rim[0] - 1, ARENA.rim[0] + 1, VAULT.z0, -VAULT.z0), y0: Y.floor, y1: Y.arenaRoof },
    { layer: 'under', r: rect(CORRIDOR.x0, CORRIDOR.x1, CORRIDOR.z0, CORRIDOR.z1), y0: Y.rim, y1: Y.arm + CORRIDOR_HEAD },
    { layer: 'under', r: rect(INNER.x0, INNER_STAIR.x1, INNER.z0, INNER.z1), y0: Y.inner, y1: Y.hall - 1 },
    { layer: 'under', r: SHAFT, y0: Y.vault, y1: Y.plateau },
  ];
}

const turnV = (p: Vec3): Vec3 => TURN.v(p);
/** Copy A content in Dawn's half: what stands on Dusk's side (z > 0) goes in turned, and build.ts turns it back. */
const toHalf = (p: BlockoutPrim): BlockoutPrim => (p.centre.z > 0 ? mirrorPrim(p, TURN) : p);
const climbToHalf = (c: ClimbSpec): ClimbSpec => (c.z > 0 ? TURN.climb(c) : c);
const springToHalf = (s: Spring): Spring => (s.pad.z > 0 ? { ...s, pad: turnV(s.pad), land: turnV(s.land) } : s);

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
  readonly runeSpots: ReturnType<typeof at>[];
  readonly eggPerches: ReturnType<typeof at>[];
  readonly hollow: { readonly centre: Vec3; readonly radius: number; readonly floorY: number };
}

/**
 * The middle, carved: `terrain` is Dawn's half of the terraces (plateau and lowlands). Its axis-aligned boxes that a
 * void reaches are carved with the middle band; the rest (curved rims, slopes) must stay clear of every void.
 */
export function middle(terrain: readonly BlockoutPrim[], flags: RingFlags = RING_FLAGS): Middle {
  const authored = voids(flags);
  const all = [...authored, ...authored.map(turnVoid)];
  const reached = (r: Rect) => all.some((q) => overlaps(q.r, r));
  const carved: Solid[] = [...solids()];
  const kept: BlockoutPrim[] = [];
  for (const p of terrain) {
    const s = solidOf(p);
    if (s && reached(s.r)) carved.push(s);
    else kept.push(p);
  }
  for (const p of kept) {
    const b = boundsOf(p);
    const hit = all.find((q) => overlaps(q.r, b.r) && q.floor < b.y1 && q.ceiling > b.y0);
    if (hit) throw new Error(`ring middle: void ${JSON.stringify(hit.r)} cuts an uncarved prim at ${JSON.stringify(p.centre)}`);
  }
  const ground = carve(carved, all, rect(-Infinity, Infinity, -Infinity, 0));
  const { ground: lanes, rest } = fills();
  const { climbs, springs } = climbsAndVents(flags);
  const dawnGround = [...kept, ...ground, ...lanes.map(toHalf)];
  const volumes = layers().flatMap((l) => [l, { ...l, r: turnRect(l.r) }]).map((l) => ({
    layer: l.layer, min: v(l.r.x0, l.y0, l.r.z0), max: v(l.r.x1, l.y1, l.r.z1),
  }));
  return {
    half: part({
      prims: [...dawnGround, ...rest.map(toHalf)],
      climbs: climbs.map(climbToHalf),
      springs: springs.map(springToHalf),
      nav: navPoints().map((p) => (p.z > 0 ? turnV(p) : p)),
    }),
    ground: [...dawnGround, ...dawnGround.map((p) => mirrorPrim(p, TURN))],
    layerVolumes: volumes,
    runeSpots: [at(PERCH.x, RING_Y.perch, PERCH.z, -Math.PI / 2), at(-PERCH.x, RING_Y.perch, -PERCH.z, Math.PI / 2)],
    eggPerches: [at(185, RING_Y.crossing, 5, -Math.PI / 2), at(-185, RING_Y.crossing, -5, Math.PI / 2)],
    hollow: { centre: v(0, RING_Y.floor, 0), radius: 26, floorY: RING_Y.floor },
  };
}

/** Is (x, z) in the middle's reserved ground (the band, and later the stair houses and hatches): no district there. */
export const inMiddle = (x: number, z: number): boolean => Math.abs(z) < MID_Z;
export { inside as insideRect };
