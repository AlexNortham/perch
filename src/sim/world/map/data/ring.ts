/**
 * The ring (map restructure, D-LEVEL-017; its middle rebuilt by D-LEVEL-021). From the reference study
 * (docs/reference/map-study.md, 11a) and the map assessment's build brief (part 13): a round play area 245 m in radius,
 * point-symmetric by half a turn about the centre (so each flock's left lane is the other's right), bases at z = ±220
 * set 35 m off the mid axis (the S-bent mid lane), bent side lanes reaching furthest out at their outer Hawks, and
 * terraced ground: the bases at +17 (a roofed spawn tier over each at +27, D-LEVEL-026), the plateau at +10, the outer
 * Hawks' lowlands at +6. The middle band (|z| < 45) is carved by ring-middle.ts: no trench, two sunken street arms, the
 * hall over the cistern arena, the side-lane crossings.
 *
 * Dawn's half is authored (z < 0) and turned for Dusk by build.ts (`symmetry: 'turn'`); `centre` holds what crosses
 * z = 0 and must be its own half-turn image. Lane 'pinewood' runs on the +x side (Dawn's left), 'hedgerow' on −x.
 *
 * The default: loadMap('main') builds this unless PERCH_MAP (Node) or VITE_PERCH_MAP (the client) names another map.
 */
import type { BlockoutPrim, InteractableAnchor, LaneId, Spring, StructureAnchor, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { mirrorPrim, pointOnPath, projectOnPath, TURN } from '../build';
import type { MapSpec, Side, SpecPart } from './kit';
import { at, block, column, joinParts, part, ramp, slab, v } from './kit';
import { rect, shell, stairPrim, type Rect } from './interiors';
import { CRATE_VALUE, DISTRICTS, district, type Footprint } from './ring-districts';
import { HALL, inMiddle, middle, MID_Z, PERCH, RING_DEEP, RING_FLAGS, RING_Y, type RingFlags } from './ring-middle';
import { indexPrims, standAt, type PrimIndex } from '../geometry';
import { mergeBoxes } from './carve';

export { RING_FLAGS, RING_Y, type RingFlags };
const PI = Math.PI;
/** The play circle's radius; the boundary wall stands just outside it. */
export const RING_R = 245;
const WALL = { thick: 4, top: 60, segments: 48 } as const;
/** Bottom of every ground mass. */
const DEEP = RING_DEEP;
/** Dawn's base: the Patron's spot (the terrace is BASE_RECT, D-LEVEL-028), the spawn row's z. */
export const RING_BASE = { x: 35, z: -220, spawnZ: -232, patronZ: -220 } as const;
/** Lane widths (study §4, range-sphere checked, e783eb6): mid 19 m, side lanes 13 m. */
export const RING_LANE = { mid: 9.5, side: 6.5 } as const;

// ---------------------------------------------------------------------------------------------------------------
// Ground: curved terraces (Dawn's half; the turn gives Dusk's)
// ---------------------------------------------------------------------------------------------------------------

/**
 * A terrace's outline corner; `k` is the kind of the edge it starts: 'cliff' (a wall down to the next level), 'slope'
 * (falling to it at 5 to 9°) or 'hidden' (under higher ground, or against the middle band).
 */
type Kind = 'cliff' | 'slope' | 'hidden';
type Corner = readonly [number, number, Kind];
/** The wall's outer face, which is also the bounds (a square of this half-size). */
const RA = RING_R + WALL.thick;
/** The wall's outer face at z on the side sx. */
const wallX = (sx: number, z: number): number => sx * Math.sqrt(RA * RA - z * z);

/**
 * The plateau (+10). It meets the middle band along z = −45 (hidden: the band carries on at +10) and slopes down to
 * each outer Hawk's lowland, its edges following that lane's bend.
 */
const PLATEAU: readonly Corner[] = [
  [-150, -MID_Z, 'hidden'], [172, -MID_Z, 'slope'], [172, -100, 'slope'], [188, -112, 'slope'], [206, -118, 'slope'],
  // Under the wall and out to the bounds' corners: nothing to rim along the wall, and no skirt beyond it (the GDD §6.12
  // prim budget, D-LEVEL-027).
  [wallX(1, -118), -118, 'hidden'], [RA, -118, 'hidden'], [RA, -RA, 'hidden'], [-RA, -RA, 'hidden'], [-RA, -122, 'hidden'],
  [wallX(-1, -122), -122, 'cliff'],
  [-200, -120, 'slope'], [-180, -114, 'slope'], [-162, -102, 'slope'], [-150, -84, 'slope'],
];
/**
 * The outer Hawks' lowlands (+6): against the band's crossing slopes at z = −45, out under the wall to the bounds, the
 * rest under the plateau.
 */
const LOWLANDS: readonly (readonly Corner[])[] = [
  [[140, -MID_Z, 'hidden'], [RA, -MID_Z, 'hidden'], [RA, -170, 'hidden'], [140, -170, 'hidden']],
  [[-120, -MID_Z, 'hidden'], [-RA, -MID_Z, 'hidden'], [-RA, -170, 'hidden'], [-120, -170, 'hidden']],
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

/** The terraces, Dawn's half: the middle carves what it reaches of them. */
const TERRAIN = [
  ...terraceOf(PLATEAU, RING_Y.plateau, RING_Y.low, 27),
  ...LOWLANDS.flatMap((poly) => terraceOf(poly, RING_Y.low, RING_Y.crossing, 26)),
];

/**
 * Dawn's base (ground v2, D-LEVEL-028; the reference's walled base): a +17 rectangle 73 m ahead of the Patron, out under
 * the wall to the bounds behind it, a 7 m cliff all round but for a step-up at each lane's gate. A step-up falls from
 * its top edge 17 to 13 over 6 m (34°), holds a 1 m landing, then 13 to 10 over 5 m (31°).
 */
const B = RING_BASE;
const BASE_RECT = rect(-22, 90.5, -RA, -147);
const STEP = { upper: 6, landing: 1, lower: 5, y: 13 } as const;
export const STEP_UPS: readonly { lane: LaneId; r: Rect; down: Side }[] = [
  { lane: 'riverbank', r: rect(22.5, 47.5, -147, -135), down: 'n' },
  { lane: 'pinewood', r: rect(90.5, 102.5, -188.5, -163.5), down: 'e' },
  { lane: 'hedgerow', r: rect(-34, -22, -194.5, -172.5), down: 'w' },
];
const UP: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
function stepUp({ r, down }: (typeof STEP_UPS)[number]): BlockoutPrim[] {
  /** The part from a to b metres out from the top edge. */
  const out = (a: number, b: number): [number, number, number, number] =>
    down === 'n' ? [r.x0, r.x1, r.z0 + a, r.z0 + b] : down === 's' ? [r.x0, r.x1, r.z1 - b, r.z1 - a]
      : down === 'e' ? [r.x0 + a, r.x0 + b, r.z0, r.z1] : [r.x1 - b, r.x1 - a, r.z0, r.z1];
  const { upper, landing, lower, y } = STEP;
  return [
    ramp(...out(0, upper), y, RING_Y.base, UP[down], 'stone'),
    block(...out(0, upper + landing), DEEP, y, 'stone'),
    ramp(...out(upper + landing, upper + landing + lower), RING_Y.plateau, y, UP[down], 'stone'),
  ];
}
const terrace: BlockoutPrim[] = [
  block(BASE_RECT.x0, BASE_RECT.x1, BASE_RECT.z0, BASE_RECT.z1, DEEP, RING_Y.base, 'stone'),
  ...STEP_UPS.flatMap(stepUp),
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

// ---------------------------------------------------------------------------------------------------------------
// Lanes and towers
// ---------------------------------------------------------------------------------------------------------------

const MIDDLE = middle(TERRAIN, RING_FLAGS, terrace);
/** The ground lanes stand on, both halves (no roofs, decks or bridges), with the stairs down and their twins' plugs. */
const GROUND_INDEX = indexPrims([...MIDDLE.ground, ...terrace, ...MIDDLE.own.flatMap((o) => o.part.prims)]);
/** The hall's footprint: the lane runs under its roof, so the lane's ground there is read below the roof. */
const underHall = (x: number, z: number): boolean => Math.abs(x) < HALL.short[0] && Math.abs(z) < HALL.long[1];
/** The ground's height at (x, z): the highest ground up to the base terrace, or the hall lane under the hall's roof. */
const groundY = (x: number, z: number): number =>
  standAt(GROUND_INDEX, x, z, (underHall(x, z) ? RING_Y.plateau : RING_Y.base) + 0.5) ?? RING_Y.plateau;
const SEG = 6;
/**
 * Where segment a → b crosses its lane's step-up breaks (its top edge, its landing's edges and its foot), as fractions
 * along it, so the path follows the ramps rather than cutting under the top edge. Each lane runs out past its step
 * once, so the breaks' lines need no limit across the step.
 */
function stepCuts(id: LaneId, a: readonly [number, number], b: readonly [number, number]): number[] {
  const st = STEP_UPS.find((s) => s.lane === id)!;
  const k = st.down === 'e' || st.down === 'w' ? 0 : 1;
  const edge = { n: st.r.z0, s: st.r.z1, e: st.r.x0, w: st.r.x1 }[st.down];
  const sign = st.down === 'n' || st.down === 'e' ? 1 : -1;
  return [0, STEP.upper, STEP.upper + STEP.landing, STEP.upper + STEP.landing + STEP.lower].map((d) => edge + sign * d)
    .filter((c) => (a[k] - c) * (b[k] - c) < 0).map((c) => (c - a[k]) / (b[k] - a[k]));
}
/** A lane's polyline through the given (x, z) corners, split into ≤ SEG m pieces and at its step-up, each point on the ground. */
function lanePath(id: LaneId, corners: readonly (readonly [number, number])[]): Vec3[] {
  const out: Vec3[] = [];
  corners.forEach(([x, z], i) => {
    const next = corners[i + 1];
    if (!next) {
      out.push(v(x, groundY(x, z), z));
      return;
    }
    const n = Math.max(1, Math.ceil(dmath.hypot(next[0] - x, next[1] - z) / SEG));
    const ts = [...Array.from({ length: n }, (_, k) => k / n), ...stepCuts(id, [x, z], next)].sort((a, b) => a - b);
    for (const t of ts) {
      const px = x + (next[0] - x) * t;
      const pz = z + (next[1] - z) * t;
      out.push(v(Math.round(px * 100) / 100, groundY(px, pz), Math.round(pz * 100) / 100));
    }
  });
  return out;
}

/** Dawn's halves of the lanes (study §2 paths at 440 m), from the base to z = 0. The side lanes cross z = 0 at ±X0. */
const X0 = 212;
const PATHS: Record<LaneId, readonly (readonly [number, number])[]> = {
  // A corner at the top of the hall's cut, so the path follows its ramp down rather than cutting under its lip.
  riverbank: [[35, -195], [35, -150], [35, -95], [31, -83], [22, -73], [11, -64], [3, -55], [0, -45], [0, -HALL.cut], [0, 0]],
  pinewood: [[55, -202], [85, -180], [112, -170], [130, -150], [152, -134], [175, -128], [195, -110], [210, -85], [220, -65],
    [222, -50], [220, -30], [215, -12], [X0, 0]],
  // Dawn's right lane hugs the base's slope westward before it swings out (the reference's longer half).
  hedgerow: [[15, -202], [-15, -182], [-45, -186], [-71, -188], [-100, -175], [-125, -158], [-150, -140], [-170, -122],
    [-183, -103], [-190, -80], [-195, -55], [-202, -35], [-208, -15], [-X0, 0]],
};
export const RING_LANES = (['hedgerow', 'riverbank', 'pinewood'] as const).map((id) => ({
  id, path: lanePath(id, PATHS[id]), halfWidth: id === 'riverbank' ? RING_LANE.mid : RING_LANE.side,
}));

/** Towers (study §3, Dawn's own, at 440 m): each is put on its lane at the nearest point to the measured spot. */
const TOWER_SPOTS: { lane: LaneId; type: 'warden' | 'heron' | 'hawk'; x: number; z: number }[] = [
  { lane: 'riverbank', type: 'warden', x: 35, z: -150 },
  { lane: 'riverbank', type: 'heron', x: 35, z: -95 },
  { lane: 'riverbank', type: 'hawk', x: 0, z: -50 },
  { lane: 'pinewood', type: 'warden', x: 85, z: -180 },
  { lane: 'pinewood', type: 'heron', x: 175, z: -130 },
  { lane: 'pinewood', type: 'hawk', x: 220, z: -50 },
  { lane: 'hedgerow', type: 'warden', x: -19, z: -180 },
  { lane: 'hedgerow', type: 'heron', x: -150, z: -140 },
  { lane: 'hedgerow', type: 'hawk', x: -195, z: -55 },
];
/**
 * Wardens come in pairs, this far either side of the lane's centre line: 8 m keeps each 6 m or more off its lane's
 * cable, so nothing that drops off it lands on one (D-LEVEL-027; the hedgerow pair stands 4 m further out, clear of
 * the cable's bend in from the Roost and the base vent's gallery).
 */
const WARDEN_APART = 8;
/** Herons stand this far right of the lane's centre line (as each lane runs out from Dawn), Hawks this far left (the
 * outer Hawk out at its lane's widest point), clear of the cable for the same reason (D-LEVEL-027). */
const TOWER_ASIDE = { heron: 5.5, hawk: -5 } as const;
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
const towers0: Omit<StructureAnchor, 'team'>[] = TOWER_SPOTS.flatMap((t) =>
  (t.type === 'warden' ? [-WARDEN_APART, WARDEN_APART] : [TOWER_ASIDE[t.type]]).map((aside) => ({ type: t.type, lane: t.lane, pos: onLane(t.lane, t.x, t.z, aside), yaw: 0 })));
/**
 * The Wardens stand near the gates, on the base's slope: each on a stone plinth (D-LEVEL-027) whose flat top, on the
 * eighth-metre grid, is just over the highest ground within its radius, so its footprint is level and clear.
 */
const PLINTH = { r: 1.6, deep: 4 } as const;
const PLINTH_RING: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];
const towers = towers0.map((t) => {
  if (t.type !== 'warden') return t;
  const top = Math.ceil(Math.max(...PLINTH_RING.map(([dx, dz]) => groundY(t.pos.x + dx * PLINTH.r, t.pos.z + dz * PLINTH.r))) * 8) / 8;
  return { ...t, pos: v(t.pos.x, top, t.pos.z) };
});
const plinths: BlockoutPrim[] = towers.filter((t) => t.type === 'warden').map((t) => column(t.pos.x, t.pos.z, PLINTH.r, t.pos.y - PLINTH.deep, t.pos.y, 'stone'));

/** Each flock's hall shop (#17), on the +10 ground in the hall's corner notch on its own side. */
const HALL_SHOP = { x: -31, z: -27, radius: 4 } as const;

// ---------------------------------------------------------------------------------------------------------------
// Nav and the spec
// ---------------------------------------------------------------------------------------------------------------

/** An open-ground lattice over Dawn's half (y is a hint: the node snaps to the highest ground below it). */
const GRID = { step: 12, inset: 3, hint: RING_Y.base + 1 } as const;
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
 * District footprints (D-LEVEL-019): the plateau between the lanes, this clear of every lane's edge, and out of the
 * middle band, flood-filled on a grid of this cell from each district's seed. Inside the old base slope's foot (`freed`,
 * r 121 about each Patron: ground v2 freed it, D-LEVEL-028) the ground keeps `wide` m off the lanes' edges and the base
 * and its step-ups.
 */
const FOOT = { cell: 2, lane: 2, wide: 4, freed: 121 } as const;
const LANE_LINES = [...RING_LANES, ...RING_LANES.map((l) => ({ ...l, path: l.path.map((p) => v(-p.x, p.y, -p.z)) }))];
function clearOfLanes(x: number, z: number, margin: number): boolean {
  for (const l of LANE_LINES) {
    const reach = (l.halfWidth + margin) ** 2;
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
/** The squared distance from (x, z) to r. */
const off = (r: Rect, x: number, z: number): number => Math.max(r.x0 - x, 0, x - r.x1) ** 2 + Math.max(r.z0 - z, 0, z - r.z1) ** 2;
const BASE_PARTS = [BASE_RECT, ...STEP_UPS.map((s) => s.r)];
/** District ground: plateau, off the middle band (and what it reserves), the lanes, and the bases and their step-ups. */
export function districtGround(x: number, z: number): boolean {
  if (x * x + z * z >= RING_R * RING_R || inMiddle(x, z) || standAt(GROUND_INDEX, x, z, RING_Y.plateau + 0.5) !== RING_Y.plateau) return false;
  if (Math.min((x - B.x) ** 2 + (z - B.z) ** 2, (x + B.x) ** 2 + (z + B.z) ** 2) >= FOOT.freed ** 2) return clearOfLanes(x, z, FOOT.lane);
  return BASE_PARTS.every((r) => off(r, x, z) >= FOOT.wide ** 2 && off(r, -x, -z) >= FOOT.wide ** 2) && clearOfLanes(x, z, FOOT.wide);
}
export function footprint([sx, sz]: readonly [number, number]): Footprint {
  const c = FOOT.cell;
  const key = (i: number, j: number) => `${i},${j}`;
  const start: [number, number] = [Math.round(sx / c), Math.round(sz / c)];
  const seen = new Set([key(...start)]);
  const queue = [start];
  for (let k = 0; k < queue.length; k++) {
    const [i, j] = queue[k]!;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
      if (seen.has(key(a, b)) || !districtGround(a * c, b * c)) continue;
      seen.add(key(a, b));
      queue.push([a, b]);
    }
  }
  return (x, z) => seen.has(key(Math.round(x / c), Math.round(z / c)));
}

/** The four districts (phase 2): unique layouts in the centre, so the nav graph is built whole. Each takes the middle's
 * unturned pieces in its quadrant (A and B: their stairs down, and the plug at the other's twin; D-LEVEL-026). */
const inQuadrant = (x: number, z: number, [sx, sz]: readonly [number, number]) => Math.sign(x) === Math.sign(sx) && Math.sign(z) === Math.sign(sz);
const RAW_BUILT = DISTRICTS.map((d) => {
  const b = district(d, footprint(d.seed));
  return { ...b, part: joinParts(b.part, ...MIDDLE.own.filter((o) => inQuadrant(o.x, o.z, d.seed)).map((o) => o.part)) };
});

/** Offsets on a 0.5 m grid out to 4 m, nearest first (ties by x, then z). */
const SETTLE: readonly (readonly [number, number])[] = Array.from({ length: 17 * 17 }, (_, k) => [(k % 17) / 2 - 4, Math.floor(k / 17) / 2 - 4] as const)
  .filter(([x, z]) => x * x + z * z <= 16).sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2 || a[0] - b[0] || a[1] - b[1]);
/**
 * A district anchor settled on the built map (D-LEVEL-027): the plans put a few crates and camps in walls or screens, or
 * at heights the built storeys don't have. Each moves to the nearest spot within 4 m that a hero stands on, 0.3 m off
 * any wall, on its own floor (within 1 m), or failing that up to 5 m higher, where a plan's sunken yard was not built.
 */
function settle<T extends { readonly pos: Vec3 }>(idx: PrimIndex, a: T): T {
  const { x, y, z } = a.pos;
  for (const [lo, hi] of [[y - 1, y + 1], [y, y + 5]] as const) {
    for (const [dx, dz] of SETTLE) {
      const s = standAt(idx, x + dx, z + dz, hi, 0.3);
      if (s === null || s < lo) continue;
      return dx === 0 && dz === 0 && Math.abs(s - y) < 0.005 ? a : { ...a, pos: v(x + dx, s, z + dz) };
    }
  }
  return a;
}
const halfPrims = [...MIDDLE.half.prims, ...(MIDDLE.half.fabric ?? []), ...terrace];
const SETTLE_INDEX = indexPrims([...halfPrims, ...halfPrims.map((p) => mirrorPrim(p, TURN)),
  ...RAW_BUILT.flatMap((b) => [...b.part.prims, ...(b.part.fabric ?? [])]), ...wall]);
/** A part with its boxes joined where they meet face to face (the GDD §6.12 prim budget, D-LEVEL-027). */
const tidy = (p: SpecPart): SpecPart => ({ ...p, prims: mergeBoxes(p.prims), fabric: mergeBoxes(p.fabric ?? []) });

export const BUILT = RAW_BUILT.map((b) => ({
  ...b,
  part: {
    ...tidy(b.part),
    thickets: b.part.thickets.map((t) => settle(SETTLE_INDEX, t)),
    nests: b.part.nests.map((n) => settle(SETTLE_INDEX, n)),
    interactables: (b.part.interactables ?? []).map((i) => settle(SETTLE_INDEX, i)),
  },
}));

// ---------------------------------------------------------------------------------------------------------------
// The base's spawn tier (D-LEVEL-026)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Dawn's spawn tier (map review 1; the reference's bases are two-tier, the spawn deck over the plateau): the Roost hall
 * behind the Patron, its ground floor on the +17 court and the spawn floor at +27 (an inner stair), roofed at +35.4 and
 * open to the north on the spawn floor where the lane cables leave the hub (6 m over the floor), with an outer stair
 * down to the court on each side, toward the side lanes' gates. A roofed gallery runs from each end of the hall, rising
 * to an open platform at +32 beside its side lane, 25 m ahead of the Patron; its launch vent throws a defender onto
 * that lane past the Wardens.
 */
export const BASE_TIER = { court: RING_Y.base, floor: 27, top: 35.4, vent: 32, galleryTop: 37.4 } as const;
export const ROOST_HALL = rect(14, 56, -237.5, -229.5);
export const OUTER_STAIRS = [rect(16, 19, -229.5, -215), rect(51, 54, -229.5, -215)] as const;
/** Each vent: its pad (its platform's centre), its landing on the side lane, and where its gallery leaves the hall. */
export const BASE_VENTS = [
  { pad: [85, -195], land: [114, -167], from: [53, -233] },
  { pad: [-16, -195], land: [-52, -186.5], from: [17, -233] },
] as const;
const GALLERY = { w: 5, plat: 3, post: 0.35, postEvery: 16, apexUp: 6, padR: 1.5 } as const;
const SHRINE_SPOTS = [-1, 1].map((sx) => [B.x + sx * 30, B.z - 8] as const);

function gallery({ pad: [px, pz], land: [lx, lz], from: [fx, fz] }: (typeof BASE_VENTS)[number]): SpecPart {
  const T = BASE_TIER;
  const full = Math.sqrt((px - fx) ** 2 + (pz - fz) ** 2);
  const ux = (px - fx) / full;
  const uz = (pz - fz) / full;
  const len = full - GALLERY.plat;
  const yaw = dmath.atan2(ux, uz);
  const cx = fx + (ux * len) / 2;
  const cz = fz + (uz * len) / 2;
  const P = GALLERY.plat;
  const inHall = (x: number, z: number) => x > ROOST_HALL.x0 - 0.5 && x < ROOST_HALL.x1 + 0.5 && z > ROOST_HALL.z0 - 0.5 && z < ROOST_HALL.z1 + 0.5;
  const nearShrine = (x: number, z: number) => SHRINE_SPOTS.some(([sx, sz]) => (x - sx) ** 2 + (z - sz) ** 2 < 9);
  const posts: [number, number, number][] = [];
  const side = GALLERY.w / 2 - GALLERY.post;
  for (let t = GALLERY.postEvery / 2; t < len; t += GALLERY.postEvery) {
    for (const k of [-1, 1]) posts.push([fx + ux * t - uz * side * k, fz + uz * t + ux * side * k, T.galleryTop - 0.5]);
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) posts.push([px + dx * (P - GALLERY.post), pz + dz * (P - GALLERY.post), T.vent - 0.5]);
  const nav: Vec3[] = [];
  for (let t = 2; t <= len; t += 6) nav.push(v(fx + ux * t, T.floor + ((T.vent - T.floor) * t) / len, fz + uz * t));
  const spring: Spring = { pad: v(px, T.vent, pz), radius: GALLERY.padR, land: v(lx, groundY(lx, lz), lz), apexY: T.vent + GALLERY.apexUp };
  return part({
    prims: [
      slab(cx, cz, GALLERY.w, len, T.floor - 0.5, T.floor, yaw, 'stone'),
      { shape: 'ramp', material: 'stone', solid: true, yaw, centre: v(cx, (T.floor + T.vent) / 2, cz), size: v(GALLERY.w, T.vent - T.floor, len) },
      slab(cx, cz, GALLERY.w + 1, len, T.galleryTop - 0.5, T.galleryTop, yaw, 'roof'),
      block(px - P, px + P, pz - P, pz + P, T.vent - 0.5, T.vent, 'stone'),
      ...posts.filter(([x, z]) => !inHall(x, z) && !nearShrine(x, z)).map(([x, z, top]) => column(x, z, GALLERY.post, T.court, top, 'stone')),
    ],
    nav: [...nav, spring.pad, spring.land],
    springs: [spring],
  });
}

/** Dawn's spawn tier: the Roost hall, its outer stairs and the two galleries with their vents. */
function spawnTier(): SpecPart {
  const T = BASE_TIER;
  const H = ROOST_HALL;
  const hall = shell({
    id: 'base-roost', archetype: 'roost-hall', zone: 'base', style: 'base-stone', material: 'stone',
    x0: H.x0, x1: H.x1, z0: H.z0, z1: H.z1, floors: [T.court, T.floor], top: T.top, roof: 'flat',
    gaps: [
      { face: 'n', storey: 0, at: 24, kind: 'door' }, { face: 'n', storey: 0, at: 46, kind: 'door' },
      { face: 'w', storey: 0, at: -233.5, kind: 'door' }, { face: 'e', storey: 0, at: -233.5, kind: 'door' },
      // The spawn floor's open front, where the cables leave the hub over the Patron, and the outer stairs' heads.
      // A leap-out (sill 0.9 m, no board): the court is 10 m below, so it is a way out, not in (D-LEVEL-027).
      { face: 'n', storey: 1, at: B.x, kind: 'leap', w: 12, h: 7, board: false },
      ...OUTER_STAIRS.map((r) => ({ face: 'n' as const, storey: 1, at: (r.x0 + r.x1) / 2, kind: 'arch' as const, w: r.x1 - r.x0, h: 4 })),
      { face: 'w', storey: 1, at: -233, kind: 'arch', w: 4, h: 5 }, { face: 'e', storey: 1, at: -233, kind: 'arch', w: 4, h: 5 },
    ],
    stairs: [{ r: rect(22.5, 36.5, -237.2, -234.8), storey: 0, up: 'e' }],
  });
  const stairs = part({
    prims: OUTER_STAIRS.map((r) => stairPrim(r, 's', T.court, T.floor, 'stone')),
    nav: OUTER_STAIRS.flatMap((r) => [v((r.x0 + r.x1) / 2, T.court, r.z1 + 1), v((r.x0 + r.x1) / 2, T.floor, r.z0 - 1)]),
  });
  return joinParts(hall, stairs, ...BASE_VENTS.map(gallery));
}
const SPAWN_TIER = spawnTier();

/**
 * D-LEVEL-032: the band's Bell Feeders and Lookout in Dawn's half (Dusk's are their turns). A Feeder in each outer vault
 * arm, 4 m from its camp, where the reference's melee machine stands; a Lookout on the rune perch deck 5 m from the
 * rune, where the reference's bridge buff sits on its raised bridge. The districts' are in ring-districts.ts.
 */
const BAND_INTERACTABLES: InteractableAnchor[] = [
  { kind: 'feeder', pos: v(166, RING_Y.flank, -32), yaw: 0 },
  { kind: 'feeder', pos: v(-157, RING_Y.flank, -29), yaw: 0 },
  { kind: 'lookout', pos: v(-PERCH.x, RING_Y.perch, -PERCH.z - 5), yaw: 0 },
];

/** The ring's spec with the given flags (RING_FLAGS by default: vault ropes and crawl gaps off). */
export function ringSpec(flags: RingFlags = RING_FLAGS): MapSpec {
  const mid = flags === RING_FLAGS ? MIDDLE : middle(TERRAIN, flags, terrace);
  // A nav point on every camp and shop (review 1), so bots path onto them, not to a node 2 m off. They lead the centre's
  // waypoints (the first of the graph's hints), so no nearer grid point swallows them; the band's come in both halves.
  const banded = [...mid.half.thickets.map((t) => t.pos), v(B.x, BASE_TIER.floor, B.spawnZ), v(HALL_SHOP.x, RING_Y.plateau, HALL_SHOP.z), mid.den.pos];
  const anchors = [...banded, ...banded.map((p) => v(-p.x, p.y, -p.z)),
    ...BUILT.flatMap((d) => [...d.part.thickets.map((t) => t.pos), ...d.shops.map((q) => q.pos)])].map((p) => v(p.x, p.y + 0.2, p.z));
  return {
    id: 'main',
    name: 'Old Mossmarket (ring)',
    symmetry: 'turn',
    navWhole: true,
    nestValue: CRATE_VALUE,
    bounds: { min: v(-RING_R - WALL.thick, DEEP, -RING_R - WALL.thick), max: v(RING_R + WALL.thick, WALL.top + 20, RING_R + WALL.thick) },
    killY: DEEP,
    layerVolumes: mid.layerVolumes,
    half: {
      ...tidy(joinParts(mid.half, SPAWN_TIER, part({
        prims: [...terrace, ...plinths],
        nav: [...grid, ...[-12, 0, 12].map((dx) => v(B.x + dx, RING_Y.base, B.z + 25))],
        botSpots: [...safeSpots, ...[-15, 0, 15].map((dx) => ({ kind: 'safe' as const, pos: v(B.x + dx, RING_Y.base, B.z + 20) }))],
        interactables: BAND_INTERACTABLES,
      }))),
      lanes: RING_LANES,
      spawns: SPAWN_ROW.map((dx) => at(B.x + dx, BASE_TIER.floor, B.spawnZ)),
      shops: [
        { kind: 'roost', pos: v(B.x, BASE_TIER.floor, B.spawnZ), yaw: 0, radius: 10 },
        { kind: 'stall', pos: v(HALL_SHOP.x, RING_Y.plateau, HALL_SHOP.z), yaw: 0, radius: HALL_SHOP.radius },
        mid.den,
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
      ...joinParts(part({ nav: anchors }), ...BUILT.map((d) => d.part), part({ prims: wall })),
      shops: BUILT.flatMap((d) => d.shops),
      runeSpots: mid.runeSpots,
      eggPerches: mid.eggPerches,
      hollow: mid.hollow,
      teleporters: mid.teleporters,
    },
  };
}
export const RING_SPEC: MapSpec = ringSpec();
