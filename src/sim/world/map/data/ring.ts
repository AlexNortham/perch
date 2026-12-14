/**
 * The ring (map restructure, D-LEVEL-017), phase 1: the skeleton only, no district contents yet. From the reference
 * study (docs/reference/map-study.md, 11a): a round play area 245 m in radius, point-symmetric by half a turn about
 * the centre (so each flock's left lane is the other's right), bases at z = ±220 set 35 m off the mid axis (the
 * S-bent mid lane), bent side lanes reaching furthest out at their outer Hawks, and terraced ground: the bases at
 * +17, the plateau at +10, the outer Hawks' lowlands at +6, the trench band across the middle at +3 to −5 with the
 * Hollow's pit at −18, joined by slopes of 5 to 9°. Two skybridges (+23) cross the trench; two Magpie Dens and four
 * teleporter pads (linked in pairs, D-LEVEL-019) sit in it.
 *
 * Dawn's half is authored (z < 0) and turned for Dusk by build.ts (`symmetry: 'turn'`); `centre` holds what crosses
 * z = 0 and must be its own half-turn image. Lane 'pinewood' runs on the +x side (Dawn's left), 'hedgerow' on −x.
 *
 * Opt-in until the districts land: loadMap('main') builds this when PERCH_MAP (Node) or VITE_PERCH_MAP (the client)
 * is 'ring'.
 */
import type { BlockoutPrim, LaneId, StructureAnchor, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { pointOnPath, projectOnPath } from '../build';
import type { MapSpec } from './kit';
import { at, block, column, joinParts, part, ramp, v } from './kit';
import { CRATE_VALUE, DISTRICTS, district, type Footprint } from './ring-districts';
import { indexPrims, standAt } from '../geometry';

const PI = Math.PI;
/** The play circle's radius; the boundary wall stands just outside it. */
export const RING_R = 245;
const WALL = { thick: 4, top: 60, segments: 48 } as const;
/** Bottom of every ground mass. */
const DEEP = -30;
/** Ground heights (study §5, not scaled). */
export const RING_Y = { base: 17, plateau: 10, low: 6, trough: 3, trench: -5, pit: -18, cross: 6.5, sky: 23 } as const;
/** Dawn's base: the terrace's centre, its radius and the slope ring down to the plateau (7 m over 57 m, 7°). */
export const RING_BASE = { x: 35, z: -220, r: 62, slope: 57, sectors: 24, spawnZ: -232, patronZ: -220 } as const;
/** Lane widths (study §4, range-sphere checked, e783eb6): mid 19 m, side lanes 13 m. */
export const RING_LANE = { mid: 9.5, side: 6.5 } as const;
/**
 * The trench band: its floor at −5 for |x| ≤ flat, rising 6.5° to +3 at |x| = rise and beyond. It is laid to
 * |z| < reach, under the curved edges of the plateau and the lowlands, which decide its width.
 */
export const TRENCH = { reach: 50, flat: 60, rise: 130 } as const;
/** The Hollow's pit, square in plan round its 22 m circle (|x| < half, |z| < halfZ), and its two stairs (30°). */
const PIT = { half: 22, halfZ: 24, stairLen: 22.5, stairW: 6 } as const;
/** The mid lane's dip to its trench crossing: 10 → 6.5 over 26 m (7.7°). */
const MID_CUT = { x0: -12, x1: 18, z0: -50 } as const;
const BRIDGE = { half: 5.5, thick: 1 } as const;
/** Skybridges over the trench at x = ±108, deck at +23, stairs (30°) down to the plateau at each end. */
const SKY = { x: 108, half: 5, reach: 40, stair: 22.5, stairHalf: 3, thick: 1 } as const;
/** Teleporter pads: two pairs across the trench, each pair its own half-turn image (pad k leads to pad k xor 1). */
export const TELEPORTERS = { x: 34, z: 14, r: 2.5 } as const;
const PAD = 0.1;

// ---------------------------------------------------------------------------------------------------------------
// Ground: curved terraces (Dawn's half; the turn gives Dusk's)
// ---------------------------------------------------------------------------------------------------------------

/** The circle's half-width at z, out to the wall's back face. */
const edgeAt = (z: number): number => Math.sqrt(Math.max(0, RING_R * RING_R - z * z)) + WALL.thick;

/** Ground to `top` over a rectangle (the mid lane's dip). */
const ground = (x0: number, x1: number, z0: number, z1: number, top: number): BlockoutPrim[] => [block(x0, x1, z0, z1, DEEP, top, 'grass')];

/**
 * A terrace's outline corner; `k` is the kind of the edge it starts: 'cliff' (a wall down to the next level), 'slope'
 * (falling to it at 5 to 9°) or 'hidden' (under higher ground).
 */
type Kind = 'cliff' | 'slope' | 'hidden';
type Corner = readonly [number, number, Kind];
const RA = RING_R + WALL.thick;
const DEG = PI / 180;
/** The wall's corner at z on the side sx, and its angle (degrees, 0 = +z, 90 = +x). */
const wallX = (sx: number, z: number): number => sx * Math.sqrt(RA * RA - z * z);
const wallDeg = (sx: number, z: number): number => dmath.atan2(wallX(sx, z), z) / DEG;
/** Corners along the wall from z0 to z1 on the side sx, at most ARC_STEP° apart, the first of kind k. */
const ARC_STEP = 7.5;
function arc(sx: number, z0: number, z1: number, k: Kind, sx1 = sx): Corner[] {
  const a0 = wallDeg(sx, z0);
  let a1 = wallDeg(sx1, z1);
  if (sx !== sx1 && a1 < a0) a1 += 360;
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / ARC_STEP));
  return Array.from({ length: n }, (_, i) => {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    return [RA * dmath.sin(a), RA * dmath.cos(a), i === 0 ? k : 'cliff'] as const;
  });
}

/** The plateau (+10). Its edges curve: along the trench (cliffs, with the mid lane's dip cut in) and round each outer
 * Hawk's lowland (slopes following its lane's bend). */
const PLATEAU: readonly Corner[] = [
  [-130, -40, 'cliff'], [-108, -34, 'cliff'], [-84, -29, 'cliff'], [-60, -27, 'cliff'], [-40, -28, 'cliff'], [-PIT.half, -PIT.halfZ, 'cliff'],
  [MID_CUT.x0, -PIT.halfZ, 'cliff'], [MID_CUT.x0, MID_CUT.z0, 'cliff'], [MID_CUT.x1, MID_CUT.z0, 'cliff'], [MID_CUT.x1, -PIT.halfZ, 'cliff'],
  [PIT.half, -PIT.halfZ, 'cliff'], [42, -28, 'cliff'], [66, -32, 'cliff'], [90, -30, 'cliff'], [114, -27, 'cliff'], [138, -31, 'cliff'],
  [150, -38, 'slope'], [156, -60, 'slope'], [162, -82, 'slope'], [172, -100, 'slope'], [188, -112, 'slope'], [206, -118, 'slope'],
  ...arc(1, -118, -122, 'cliff', -1),
  [-200, -120, 'slope'], [-180, -114, 'slope'], [-162, -102, 'slope'], [-150, -84, 'slope'], [-143, -62, 'slope'], [-136, -48, 'slope'],
];
/** The outer Hawks' lowlands (+6): curved edges falling to the trench's ends; the rest lies under the plateau. */
const LOWLANDS: readonly (readonly Corner[])[] = [
  [[150, -38, 'slope'], [175, -40, 'slope'], [200, -36, 'slope'], [225, -30, 'slope'], ...arc(1, -30, -170, 'cliff'),
    [wallX(1, -170), -170, 'hidden'], [140, -170, 'hidden'], [140, -38, 'hidden']],
  [[-130, -40, 'slope'], [-145, -44, 'slope'], [-170, -42, 'slope'], [-200, -36, 'slope'], [-225, -30, 'slope'], ...arc(-1, -30, -170, 'cliff'),
    [wallX(-1, -170), -170, 'hidden'], [-120, -170, 'hidden'], [-120, -40, 'hidden']],
];

/** Flat rims this deep line each outline inside; the fill between them is cut in strips this tall. */
const RIM = 20;
const STRIP = 20;
const EPS = 0.01;
/** Where the outline crosses z, as filled spans (even-odd). */
function spans(poly: readonly Corner[], z: number): [number, number][] {
  const xs = poly.flatMap(([x, pz], i) => {
    const [qx, qz] = poly[(i + 1) % poly.length]!;
    return (pz <= z) !== (qz <= z) ? [x + ((z - pz) * (qx - x)) / (qz - pz)] : [];
  }).sort((a, b) => a - b);
  return Array.from({ length: xs.length / 2 }, (_, i) => [xs[2 * i]!, xs[2 * i + 1]!]);
}
const overlap = (a: [number, number][], b: [number, number][]): [number, number][] =>
  a.flatMap(([a0, a1]) => b.flatMap(([b0, b1]): [number, number][] => (Math.min(a1, b1) > Math.max(a0, b0) ? [[Math.max(a0, b0), Math.min(a1, b1)]] : [])));

/**
 * A terrace at `top` with a curved outline: strips fill it, a flat rim lines each edge inside, and each slope edge
 * gets a wedge outside falling to `lo` over `run` m. Rims run on into reflex corners and wedges round convex ones, so
 * no gap opens where an edge turns; where wedges overlap the higher one wins, which keeps the slope continuous.
 */
function terraceOf(poly: readonly Corner[], top: number, lo: number, run: number): BlockoutPrim[] {
  const n = poly.length;
  const area = poly.reduce((a, [x, z], i) => a + x * poly[(i + 1) % n]![1] - poly[(i + 1) % n]![0] * z, 0);
  const s = Math.sign(area);
  const edge = (i: number) => {
    const [x, z, k] = poly[((i % n) + n) % n]!;
    const [qx, qz] = poly[(((i + 1) % n) + n) % n]!;
    const len = dmath.hypot(qx - x, qz - z);
    return { x, z, k, len, ux: (qx - x) / len, uz: (qz - z) / len };
  };
  /** The corner after edge i: convex or not, and the tangent of its turn (capped at 1). */
  const corner = (i: number) => {
    const a = edge(i);
    const b = edge(i + 1);
    const cross = a.ux * b.uz - a.uz * b.ux;
    const dot = a.ux * b.ux + a.uz * b.uz;
    return { convex: cross * s > 0, tan: dot > 0 ? Math.min(1, Math.abs(cross) / dot) : 1 };
  };
  const out: BlockoutPrim[] = [];
  for (let i = 0; i < n; i++) {
    const e = edge(i);
    if (e.k === 'hidden') continue;
    const nx = -e.uz * s;
    const nz = e.ux * s;
    const yaw = dmath.atan2(nx, nz);
    const piece = (e0: number, e1: number, depth: number, side: number, y0: number, shape: 'box' | 'ramp') => {
      const t = (e.len + e1 - e0) / 2;
      return {
        shape, material: 'grass' as const, solid: true, yaw,
        centre: v(e.x + e.ux * t + nx * side * (depth / 2), (y0 + top) / 2, e.z + e.uz * t + nz * side * (depth / 2)),
        size: v(e.len + e0 + e1, top - y0, depth),
      } as BlockoutPrim;
    };
    const before = corner(i - 1);
    const after = corner(i);
    const rimExt = (c: { convex: boolean; tan: number }) => (c.convex ? 0 : RIM * c.tan + 1);
    out.push(piece(rimExt(before), rimExt(after), RIM, 1, DEEP, 'box'));
    if (e.k !== 'slope') continue;
    const wedgeExt = (c: { convex: boolean; tan: number }, next: Kind) => (c.convex && next === 'slope' ? run * c.tan + 1 : 0);
    out.push(piece(wedgeExt(before, edge(i - 1).k), wedgeExt(after, edge(i + 1).k), run, -1, lo, 'ramp'));
  }
  const zs = poly.map(([, z]) => z);
  for (let zb = Math.max(...zs); zb > Math.min(...zs); zb -= STRIP) {
    const za = Math.max(Math.min(...zs), zb - STRIP);
    const samples = [za + EPS, zb - EPS, ...zs.filter((z) => z > za && z < zb)];
    const fill = samples.map((z) => spans(poly, z)).reduce(overlap);
    for (const [a, b] of fill) out.push(block(a, b, za, zb, DEEP, top, 'grass'));
  }
  return out;
}

const plateau = [
  ...terraceOf(PLATEAU, RING_Y.plateau, RING_Y.low, 27),
  ...ground(MID_CUT.x0, MID_CUT.x1, MID_CUT.z0, -PIT.halfZ, RING_Y.cross),
  ramp(MID_CUT.x0, MID_CUT.x1, MID_CUT.z0, -PIT.halfZ, RING_Y.cross, RING_Y.plateau, 's', 'grass'),
];
const lowlands = LOWLANDS.flatMap((poly) => terraceOf(poly, RING_Y.low, RING_Y.trough, 26));

/**
 * Dawn's base: a round terrace and a ring of wedges falling 7° to the plateau (only those inside the wall). Each wedge
 * starts a little inside the terrace's rim, so that no sliver between two wedges is left open; it stands 0.1 m proud
 * of the terrace there.
 */
const B = RING_BASE;
const WEDGE_IN = B.r * dmath.cos(PI / B.sectors) - 0.1;
const terrace: BlockoutPrim[] = [
  column(B.x, B.z, B.r, DEEP, RING_Y.base, 'stone'),
  ...Array.from({ length: B.sectors }, (_, k) => {
    const phi = (2 * PI * k) / B.sectors;
    const rOut = B.r + B.slope;
    const len = rOut - WEDGE_IN;
    const rise = ((RING_Y.base - RING_Y.plateau) * len) / B.slope;
    const rMid = (rOut + WEDGE_IN) / 2;
    return {
      shape: 'ramp' as const, material: 'grass' as const, solid: true, yaw: phi + PI,
      centre: v(B.x + rMid * dmath.sin(phi), RING_Y.plateau + rise / 2, B.z + rMid * dmath.cos(phi)),
      size: v(2 * rOut * dmath.tan(PI / B.sectors) + 1, rise, len),
    };
  }).filter((w) => dmath.hypot(w.centre.x, w.centre.z) < RING_R),
];

/** The trench band (centre): every piece is its own half-turn image or comes with it. */
const T = TRENCH;
const trenchPrims: BlockoutPrim[] = [
  ...([-1, 1] as const).flatMap((sx) => {
    const span = (a: number, b: number) => (sx > 0 ? [a, b] as const : [-b, -a] as const);
    const [ex0, ex1] = span(T.rise, edgeAt(T.reach / 2));
    const [rx0, rx1] = span(T.flat, T.rise);
    const [fx0, fx1] = span(PIT.half, T.flat);
    return [
      block(ex0, ex1, -T.reach, T.reach, DEEP, RING_Y.trough, 'ground'),
      block(rx0, rx1, -T.reach, T.reach, DEEP, RING_Y.trench, 'ground'),
      ramp(rx0, rx1, -T.reach, T.reach, RING_Y.trench, RING_Y.trough, sx > 0 ? 'e' : 'w', 'ground'),
      block(fx0, fx1, -T.reach, T.reach, DEEP, RING_Y.trench, 'ground'),
      // The pit's stair: along its −z wall rising west (sx < 0), turned onto its +z wall rising east (sx > 0).
      sx > 0
        ? ramp(0, PIT.stairLen, PIT.halfZ - PIT.stairW, PIT.halfZ, RING_Y.pit, RING_Y.trench, 'e', 'stone')
        : ramp(-PIT.stairLen, 0, -PIT.halfZ, -PIT.halfZ + PIT.stairW, RING_Y.pit, RING_Y.trench, 'w', 'stone'),
      // A skybridge's two stairs, from the plateau up to either end of its deck.
      ramp(sx * SKY.x - SKY.stairHalf, sx * SKY.x + SKY.stairHalf, -SKY.reach - SKY.stair, -SKY.reach, RING_Y.plateau, RING_Y.sky, 'n', 'wood'),
      ramp(sx * SKY.x - SKY.stairHalf, sx * SKY.x + SKY.stairHalf, SKY.reach, SKY.reach + SKY.stair, RING_Y.plateau, RING_Y.sky, 's', 'wood'),
    ];
  }),
  block(-PIT.half, PIT.half, -PIT.halfZ, PIT.halfZ, DEEP, RING_Y.pit, 'stone'),
  // The mid lane's crossing over the pit, 11 m wide.
  block(-BRIDGE.half, BRIDGE.half, -PIT.halfZ, PIT.halfZ, RING_Y.cross - BRIDGE.thick, RING_Y.cross, 'wood'),
  ...[-1, 1].map((sx) => block(sx * SKY.x - SKY.half, sx * SKY.x + SKY.half, -SKY.reach, SKY.reach, RING_Y.sky - SKY.thick, RING_Y.sky, 'wood')),
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) =>
    column(sx * TELEPORTERS.x, sz * TELEPORTERS.z, TELEPORTERS.r, RING_Y.trench, RING_Y.trench + PAD, 'stone'))),
];

/** The boundary: a ring of tall wall segments just outside the play circle (backdrop, nothing behind it). */
const wall: BlockoutPrim[] = Array.from({ length: WALL.segments }, (_, i) => {
  const a = ((i + 0.5) * 2 * PI) / WALL.segments;
  const r = RING_R + WALL.thick / 2;
  const len = 2 * (RING_R + WALL.thick) * dmath.tan(PI / WALL.segments) + 1;
  return {
    shape: 'box' as const, material: 'stone' as const, solid: true, yaw: a,
    centre: v(r * dmath.sin(a), (DEEP + WALL.top) / 2, r * dmath.cos(a)), size: v(len, WALL.top - DEEP, WALL.thick),
  };
});

/**
 * The corners between the wall and the square bounds (the backdrop floor's hole is the bounds): a grass skirt outside
 * each wall segment out to the bounds, just under the backdrop floor so the two never fight where they overlap. Each
 * box covers its segment's whole wedge out to where the wedge's farther edge meets the bounds (the corners, at 45°, fall
 * on segment edges since the segment count is a multiple of 8), so the skirts leave no gap.
 */
const SKIRT = { top: -0.35, margin: 1 } as const;
const skirts: BlockoutPrim[] = Array.from({ length: WALL.segments }, (_, i) => {
  const h = PI / WALL.segments;
  const a = (2 * i + 1) * h;
  const reach = (t: number) => (RING_R + WALL.thick) / Math.max(Math.abs(dmath.sin(t)), Math.abs(dmath.cos(t)));
  const r0 = RING_R + WALL.thick / 2;
  const r1 = Math.max(reach(a - h), reach(a + h)) + SKIRT.margin;
  const r = (r0 + r1) / 2;
  return {
    shape: 'box' as const, material: 'grass' as const, solid: true, yaw: a,
    centre: v(r * dmath.sin(a), (DEEP + SKIRT.top) / 2, r * dmath.cos(a)),
    size: v(2 * r1 * dmath.tan(h) + SKIRT.margin, SKIRT.top - DEEP, r1 - r0),
  };
});

// ---------------------------------------------------------------------------------------------------------------
// Lanes and towers
// ---------------------------------------------------------------------------------------------------------------

const GROUND_INDEX = indexPrims([...plateau, ...lowlands, ...terrace, ...trenchPrims]);
/** The ground's height at (x, z), below the skybridges (the base terrace is the highest ground). */
const groundY = (x: number, z: number): number => standAt(GROUND_INDEX, x, z, RING_Y.base + 0.5) ?? RING_Y.plateau;
const SEG = 6;
/** A polyline through the given (x, z) corners, split into ≤ SEG m pieces, each point on the ground. */
function lanePath(corners: readonly (readonly [number, number])[]): Vec3[] {
  const out: Vec3[] = [];
  corners.forEach(([x, z], i) => {
    const next = corners[i + 1];
    if (!next) {
      out.push(v(x, groundY(x, z), z));
      return;
    }
    const n = Math.max(1, Math.ceil(dmath.hypot(next[0] - x, next[1] - z) / SEG));
    for (let k = 0; k < n; k++) {
      const px = x + ((next[0] - x) * k) / n;
      const pz = z + ((next[1] - z) * k) / n;
      out.push(v(Math.round(px * 100) / 100, groundY(px, pz), Math.round(pz * 100) / 100));
    }
  });
  return out;
}

/** Dawn's halves of the lanes (study §2 paths at 440 m), from the base to z = 0. The side lanes cross z = 0 at ±X0. */
const X0 = 212;
const PATHS: Record<LaneId, readonly (readonly [number, number])[]> = {
  riverbank: [[35, -195], [35, -150], [35, -95], [31, -83], [22, -73], [11, -64], [3, -55], [0, -45], [0, 0]],
  pinewood: [[55, -202], [85, -180], [112, -170], [130, -150], [152, -134], [175, -128], [195, -110], [210, -85], [220, -65],
    [222, -50], [220, -30], [215, -12], [X0, 0]],
  // Dawn's right lane hugs the base's slope westward before it swings out (the reference's longer half).
  hedgerow: [[15, -202], [-15, -182], [-45, -186], [-71, -188], [-100, -175], [-125, -158], [-150, -140], [-170, -122],
    [-183, -103], [-190, -80], [-195, -55], [-202, -35], [-208, -15], [-X0, 0]],
};
export const RING_LANES = (['hedgerow', 'riverbank', 'pinewood'] as const).map((id) => ({
  id, path: lanePath(PATHS[id]), halfWidth: id === 'riverbank' ? RING_LANE.mid : RING_LANE.side,
}));

/** Towers (study §3, Dawn's own, at 440 m): each is put on its lane at the nearest point to the measured spot. */
const TOWER_SPOTS: { lane: LaneId; type: 'warden' | 'heron' | 'hawk'; x: number; z: number }[] = [
  { lane: 'riverbank', type: 'warden', x: 35, z: -150 },
  { lane: 'riverbank', type: 'heron', x: 35, z: -95 },
  { lane: 'riverbank', type: 'hawk', x: 0, z: -50 },
  { lane: 'pinewood', type: 'warden', x: 85, z: -180 },
  { lane: 'pinewood', type: 'heron', x: 175, z: -130 },
  { lane: 'pinewood', type: 'hawk', x: 220, z: -50 },
  { lane: 'hedgerow', type: 'warden', x: -15, z: -180 },
  { lane: 'hedgerow', type: 'heron', x: -150, z: -140 },
  { lane: 'hedgerow', type: 'hawk', x: -195, z: -55 },
];
/** Wardens come in pairs, this far either side of the lane's centre line. */
const WARDEN_APART = 6;
const laneOf = (id: LaneId) => RING_LANES.find((l) => l.id === id)!;
function onLane(id: LaneId, x: number, z: number, aside = 0): Vec3 {
  const path = laneOf(id).path;
  const s = projectOnPath(path, v(x, 0, z));
  const p = pointOnPath(path, s);
  const q = pointOnPath(path, s + 1);
  const d = dmath.hypot(q.x - p.x, q.z - p.z) || 1;
  const px = p.x + (-(q.z - p.z) / d) * aside;
  const pz = p.z + ((q.x - p.x) / d) * aside;
  return v(Math.round(px * 10) / 10, groundY(px, pz), Math.round(pz * 10) / 10);
}
const towers: Omit<StructureAnchor, 'team'>[] = TOWER_SPOTS.flatMap((t) =>
  (t.type === 'warden' ? [-WARDEN_APART, WARDEN_APART] : [0]).map((aside) => ({ type: t.type, lane: t.lane, pos: onLane(t.lane, t.x, t.z, aside), yaw: 0 })));

/** The trench's Magpie Den (neutral), turned for the other: two in all. */
const DEN = { x: -52, z: -18, radius: 5 } as const;

// ---------------------------------------------------------------------------------------------------------------
// Nav and the spec
// ---------------------------------------------------------------------------------------------------------------

/** An open-ground lattice over Dawn's half (y is a hint: the node snaps to the highest ground below it). */
const GRID = { step: 12, inset: 3, hint: RING_Y.base + 1 } as const;
/** Nodes along each skybridge's deck (z ≤ 0 here; the turn gives the rest). */
const DECK_NODES = [-36, -24, -12, 0];
const grid: Vec3[] = [];
for (let z = 0; z >= -RING_R; z -= GRID.step) {
  for (let x = -RING_R + (RING_R % GRID.step); x <= RING_R; x += GRID.step) {
    if (dmath.hypot(x, z) <= RING_R - GRID.inset) grid.push(v(x, GRID.hint, z));
  }
}
const SAFE_BACK = 8;
const safeSpots = TOWER_SPOTS.map((t) => {
  const path = laneOf(t.lane).path;
  return { kind: 'safe' as const, pos: pointOnPath(path, Math.max(0, projectOnPath(path, v(t.x, 0, t.z)) - SAFE_BACK)) };
});
const SPAWN_ROW = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5];

/**
 * The shrines: this far either side of the Patron and behind it, so each lies ahead of every lane's end (fledglings walk
 * to a lane's end before they close in on a base objective; one behind the end would hold them there).
 */
const SHRINE = { aside: 30, back: 8 } as const;

/**
 * District footprints (D-LEVEL-019): the plateau between the lanes, this clear of every lane's edge and of the base
 * slopes, flood-filled on a grid of this cell from each district's seed.
 */
const FOOT = { cell: 2, lane: 2, base: 2 } as const;
/** Open ground kept at each skybridge stair's foot: this far either side of the stair and this far out from its foot. */
const LANDING = { side: 4, out: 12 } as const;
const STAIR_FOOT = SKY.reach + SKY.stair;
const onLanding = (x: number, z: number): boolean =>
  Math.abs(Math.abs(x) - SKY.x) <= SKY.stairHalf + LANDING.side && Math.abs(z) >= STAIR_FOOT - 1 && Math.abs(z) <= STAIR_FOOT + LANDING.out;
const LANE_LINES = [...RING_LANES, ...RING_LANES.map((l) => ({ ...l, path: l.path.map((p) => v(-p.x, p.y, -p.z)) }))];
function clearOfLanes(x: number, z: number): boolean {
  for (const l of LANE_LINES) {
    const reach = (l.halfWidth + FOOT.lane) ** 2;
    for (let i = 1; i < l.path.length; i++) {
      const a = l.path[i - 1]!;
      const b = l.path[i]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      if ((x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2 < reach) return false;
    }
  }
  return true;
}
const BASE_CLEAR = (B.r + B.slope + FOOT.base) ** 2;
const onPlateau = (x: number, z: number): boolean =>
  // The terraces are Dawn's half (Dusk's is its turn): read Dusk's ground at the turned point.
  x * x + z * z < RING_R * RING_R && standAt(GROUND_INDEX, z > 0 ? -x : x, z > 0 ? -z : z, RING_Y.plateau + 0.5) === RING_Y.plateau
  && !onLanding(x, z) && (x - B.x) ** 2 + (z - B.z) ** 2 >= BASE_CLEAR && (x + B.x) ** 2 + (z + B.z) ** 2 >= BASE_CLEAR && clearOfLanes(x, z);
export function footprint([sx, sz]: readonly [number, number]): Footprint {
  const c = FOOT.cell;
  const key = (i: number, j: number) => `${i},${j}`;
  const start: [number, number] = [Math.round(sx / c), Math.round(sz / c)];
  const seen = new Set([key(...start)]);
  const queue = [start];
  for (let k = 0; k < queue.length; k++) {
    const [i, j] = queue[k]!;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
      if (seen.has(key(a, b)) || !onPlateau(a * c, b * c)) continue;
      seen.add(key(a, b));
      queue.push([a, b]);
    }
  }
  return (x, z) => seen.has(key(Math.round(x / c), Math.round(z / c)));
}

/** The four districts (phase 2): unique layouts in the centre, so the nav graph is built whole. */
export const BUILT = DISTRICTS.map((d) => district(d, footprint(d.seed)));

export const RING_SPEC: MapSpec = {
  id: 'main',
  name: 'Old Mossmarket (ring)',
  symmetry: 'turn',
  navWhole: true,
  nestValue: CRATE_VALUE,
  bounds: { min: v(-RING_R - WALL.thick, DEEP, -RING_R - WALL.thick), max: v(RING_R + WALL.thick, WALL.top + 20, RING_R + WALL.thick) },
  killY: DEEP,
  half: {
    ...part({
      prims: [...plateau, ...lowlands, ...terrace],
      nav: [...grid, ...[-12, 0, 12].map((dx) => v(B.x + dx, RING_Y.base, B.z + 25))],
      botSpots: [...safeSpots, ...[-15, 0, 15].map((dx) => ({ kind: 'safe' as const, pos: v(B.x + dx, RING_Y.base, B.z + 20) }))],
    }),
    lanes: RING_LANES,
    spawns: SPAWN_ROW.map((dx) => at(B.x + dx, RING_Y.base, B.spawnZ)),
    shops: [
      { kind: 'roost', pos: v(B.x, RING_Y.base, B.spawnZ), yaw: 0, radius: 10 },
      { kind: 'stall', pos: v(DEN.x, RING_Y.trench, DEN.z), yaw: 0, radius: DEN.radius, neutral: true },
    ],
    structures: [
      { type: 'patron', lane: null, pos: v(B.x, RING_Y.base, B.patronZ), yaw: 0 },
      // Study §3: one shrine either side of the base, inside the terrace.
      { type: 'shrine', lane: null, pos: v(B.x - SHRINE.aside, RING_Y.base, B.z - SHRINE.back), yaw: 0 },
      { type: 'shrine', lane: null, pos: v(B.x + SHRINE.aside, RING_Y.base, B.z - SHRINE.back), yaw: 0 },
      ...towers,
    ],
  },
  centre: {
    ...joinParts(...BUILT.map((d) => d.part), part({
      prims: [...trenchPrims, ...wall, ...skirts],
      nav: [v(0, RING_Y.pit, 0), v(0, RING_Y.cross, 0), ...[-1, 1].flatMap((sx) => DECK_NODES.map((z) => v(sx * SKY.x, RING_Y.sky, z)))],
    })),
    shops: BUILT.flatMap((d) => d.shops),
    teleporters: [[1, 1], [-1, -1], [1, -1], [-1, 1]].map(([sx, sz], k) =>
      ({ pos: v(sx! * TELEPORTERS.x, RING_Y.trench + PAD, sz! * TELEPORTERS.z), radius: TELEPORTERS.r, pair: k ^ 1 })),
    runeSpots: [at(-SKY.x, RING_Y.sky, 0, PI / 2), at(SKY.x, RING_Y.sky, 0, -PI / 2)],
    eggPerches: [at(-50, RING_Y.trench, 0, PI / 2), at(50, RING_Y.trench, 0, -PI / 2)],
    hollow: { centre: v(0, RING_Y.pit, 0), radius: PIT.half, floorY: RING_Y.pit },
  },
};
