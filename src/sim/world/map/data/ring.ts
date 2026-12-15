/**
 * The ring (map restructure, D-LEVEL-017; its middle rebuilt by D-LEVEL-021). From the reference study
 * (docs/reference/map-study.md, 11a) and the map assessment's build brief (part 13): a round play area 245 m in radius,
 * point-symmetric by half a turn about the centre (so each flock's left lane is the other's right), bases at z = ±220
 * set 35 m off the mid axis (the S-bent mid lane), bent side lanes reaching furthest out at their outer Hawks, and
 * terraced ground: the bases at +17, the plateau at +10, the outer Hawks' lowlands at +6. The middle band (|z| < 45) is
 * carved by ring-middle.ts: no trench, two sunken street arms, the hall over the cistern arena, the side-lane crossings.
 *
 * Dawn's half is authored (z < 0) and turned for Dusk by build.ts (`symmetry: 'turn'`); `centre` holds what crosses
 * z = 0 and must be its own half-turn image. Lane 'pinewood' runs on the +x side (Dawn's left), 'hedgerow' on −x.
 *
 * Opt-in: loadMap('main') builds this when PERCH_MAP (Node) or VITE_PERCH_MAP (the client) is 'ring'.
 */
import type { BlockoutPrim, LaneId, StructureAnchor, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { pointOnPath, projectOnPath } from '../build';
import type { MapSpec } from './kit';
import { at, block, column, joinParts, part, v } from './kit';
import { CRATE_VALUE, DISTRICTS, district, type Footprint } from './ring-districts';
import { HALL, inMiddle, middle, MID_Z, RING_DEEP, RING_FLAGS, RING_Y, type RingFlags } from './ring-middle';
import { indexPrims, standAt } from '../geometry';

export { RING_FLAGS, RING_Y, type RingFlags };
const PI = Math.PI;
/** The play circle's radius; the boundary wall stands just outside it. */
export const RING_R = 245;
const WALL = { thick: 4, top: 60, segments: 48 } as const;
/** Bottom of every ground mass. */
const DEEP = RING_DEEP;
/** Dawn's base: the terrace's centre, its radius and the slope ring down to the plateau (7 m over 57 m, 7°). */
export const RING_BASE = { x: 35, z: -220, r: 62, slope: 57, sectors: 24, spawnZ: -232, patronZ: -220 } as const;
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

/**
 * The plateau (+10). It meets the middle band along z = −45 (hidden: the band carries on at +10) and slopes down to
 * each outer Hawk's lowland, its edges following that lane's bend.
 */
const PLATEAU: readonly Corner[] = [
  [-150, -MID_Z, 'hidden'], [172, -MID_Z, 'slope'], [172, -100, 'slope'], [188, -112, 'slope'], [206, -118, 'slope'],
  ...arc(1, -118, -122, 'cliff', -1),
  [-200, -120, 'slope'], [-180, -114, 'slope'], [-162, -102, 'slope'], [-150, -84, 'slope'],
];
/** The outer Hawks' lowlands (+6): against the band's crossing slopes at z = −45, the rest under the plateau. */
const LOWLANDS: readonly (readonly Corner[])[] = [
  [[140, -MID_Z, 'hidden'], ...arc(1, -MID_Z, -170, 'cliff'), [wallX(1, -170), -170, 'hidden'], [140, -170, 'hidden']],
  [[-120, -MID_Z, 'hidden'], ...arc(-1, -MID_Z, -170, 'cliff'), [wallX(-1, -170), -170, 'hidden'], [-120, -170, 'hidden']],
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

const MIDDLE = middle(TERRAIN, RING_FLAGS, terrace);
/** The ground lanes stand on, both halves (no roofs, decks or bridges). */
const GROUND_INDEX = indexPrims([...MIDDLE.ground, ...terrace]);
/** The hall's footprint: the lane runs under its roof, so the lane's ground there is read below the roof. */
const underHall = (x: number, z: number): boolean => Math.abs(x) < HALL.short[0] && Math.abs(z) < HALL.long[1];
/** The ground's height at (x, z): the highest ground up to the base terrace, or the hall lane under the hall's roof. */
const groundY = (x: number, z: number): number =>
  standAt(GROUND_INDEX, x, z, (underHall(x, z) ? RING_Y.plateau : RING_Y.base) + 0.5) ?? RING_Y.plateau;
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
  // A corner at the top of the hall's cut, so the path follows its ramp down rather than cutting under its lip.
  riverbank: [[35, -195], [35, -150], [35, -95], [31, -83], [22, -73], [11, -64], [3, -55], [0, -45], [0, -HALL.cut], [0, 0]],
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
 * District footprints (D-LEVEL-019): the plateau between the lanes, this clear of every lane's edge and of the base
 * slopes, and out of the middle band, flood-filled on a grid of this cell from each district's seed.
 */
const FOOT = { cell: 2, lane: 2, base: 2 } as const;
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
/** District ground: plateau, off the middle band (and what it reserves), the bases' slopes and the lanes. */
export const districtGround = (x: number, z: number): boolean =>
  x * x + z * z < RING_R * RING_R && !inMiddle(x, z) && standAt(GROUND_INDEX, x, z, RING_Y.plateau + 0.5) === RING_Y.plateau
  && (x - B.x) ** 2 + (z - B.z) ** 2 >= BASE_CLEAR && (x + B.x) ** 2 + (z + B.z) ** 2 >= BASE_CLEAR && clearOfLanes(x, z);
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

/** The four districts (phase 2): unique layouts in the centre, so the nav graph is built whole. */
export const BUILT = DISTRICTS.map((d) => district(d, footprint(d.seed)));

/** The ring's spec with the given flags (RING_FLAGS by default: vault ropes and crawl gaps off). */
export function ringSpec(flags: RingFlags = RING_FLAGS): MapSpec {
  const mid = flags === RING_FLAGS ? MIDDLE : middle(TERRAIN, flags, terrace);
  // A nav point on every camp and shop (review 1), so bots path onto them, not to a node 2 m off. They lead the centre's
  // waypoints (the first of the graph's hints), so no nearer grid point swallows them; the band's come in both halves.
  const banded = [...mid.half.thickets.map((t) => t.pos), v(B.x, RING_Y.base, B.spawnZ), v(HALL_SHOP.x, RING_Y.plateau, HALL_SHOP.z), mid.den.pos];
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
      ...joinParts(mid.half, part({
        prims: terrace,
        nav: [...grid, ...[-12, 0, 12].map((dx) => v(B.x + dx, RING_Y.base, B.z + 25))],
        botSpots: [...safeSpots, ...[-15, 0, 15].map((dx) => ({ kind: 'safe' as const, pos: v(B.x + dx, RING_Y.base, B.z + 20) }))],
      })),
      lanes: RING_LANES,
      spawns: SPAWN_ROW.map((dx) => at(B.x + dx, RING_Y.base, B.spawnZ)),
      shops: [
        { kind: 'roost', pos: v(B.x, RING_Y.base, B.spawnZ), yaw: 0, radius: 10 },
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
      ...joinParts(part({ nav: anchors }), ...BUILT.map((d) => d.part), part({ prims: [...wall, ...skirts] })),
      shops: BUILT.flatMap((d) => d.shops),
      runeSpots: mid.runeSpots,
      eggPerches: mid.eggPerches,
      hollow: mid.hollow,
      teleporters: mid.teleporters,
    },
  };
}
export const RING_SPEC: MapSpec = ringSpec();
