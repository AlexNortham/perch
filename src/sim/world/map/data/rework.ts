/**
 * The reworked map (D-LEVEL-016), phase A blockout: 440 m base to base, the side lanes bowed out to ±185 m at the
 * middle, a 56 m band across the middle holding the Hollow and two raised rune bridges, and four districts between
 * the lanes (added one at a time). Dawn's half is authored (z < 0) and mirrored for Dusk by build.ts; `centre` holds
 * what sits on z = 0 and must be its own mirror image.
 *
 * The default until the ring: loadMap('main') builds this when PERCH_MAP (Node) or VITE_PERCH_MAP (the client) is 'rework'.
 */
import type { BlockoutPrim, ShopAnchor, StructureAnchor, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { pathLength, pointOnPath, projectOnPath } from '../build';
import type { MapSpec, SpecPart } from './kit';
import { at, block, chimney, column, joinParts, part, ramp, slab, v, vine } from './kit';
import { indexPrims, primTop, standAt } from '../geometry';
import { NAV } from './traversal';
import { works } from './rework-works';
import { gardens } from './rework-gardens';
import { gable, rect } from './interiors';
import { FILL, fill, type Keep } from './rework-fill';

const PI = Math.PI;

/** Dawn's base (z): the spawn row on the Roost platform, the Patron, the gate line and the walls. */
export const BASE = { spawnZ: -220, patronZ: -210, shrineZ: -196, shrineX: 12, gateZ: -180, wallZ: -184, backZ: -240, halfX: 90, sideGate: 48 } as const;
/** Half the lane widths: the mid lane and both side lanes (the side lanes match, so both teams' flanks are alike). */
export const REWORK_LANE = { mid: 9, side: 8 } as const;
/** The side lanes' widest point (x) at the middle. */
export const SIDE_X = 185;
/** The band across the middle spans z −BAND…BAND. */
export const BAND = 28;
/** Playable bounds (half extents). */
export const REWORK_BOUNDS = { x: 215, z: 240 } as const;

/** The west lane's bow: a cubic from its gate out to (−SIDE_X, 0), heading north there. */
const BOW = [v(-BASE.sideGate, 0, BASE.gateZ), v(-75, 0, -140), v(-SIDE_X, 0, -105), v(-SIDE_X, 0, 0)] as const;
const BOW_STEPS = 10;
const CENTI = 100;
const round = (n: number): number => Math.round(n * CENTI) / CENTI;

function cubic(t: number): Vec3 {
  const [a, b, c, d] = BOW;
  const u = 1 - t;
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
  return v(round(k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x), 0, round(k[0] * a.z + k[1] * b.z + k[2] * c.z + k[3] * d.z));
}

/**
 * Each lane climbs onto a 3 m causeway and back down (D-EP-053), between its Heron and Hawk and clear of its bridges:
 * arc lengths from its gate [foot, top, top end, foot] (each ramp on one straight chord of the bow), and its extent
 * across along the side normal toward x = 0: a side lane's from the back of its outer side rooms to its inner frontage,
 * the mid lane's between its frontages.
 */
const CAUSEWAY = {
  h: 3,
  side: { s: [84, 94, 131, 141], lo: -24.5, hi: 11 },
  mid: { s: [66, 80, 100, 114], lo: -12, hi: 12 },
} as const;

/** A lane's surface height at arc length s, given its causeway's breaks. */
function causewayY(b: readonly number[], s: number): number {
  const [s0, s1, s2, s3] = b as [number, number, number, number];
  if (s <= s0 || s >= s3) return 0;
  if (s < s1) return round(((s - s0) / (s1 - s0)) * CAUSEWAY.h);
  if (s <= s2) return CAUSEWAY.h;
  return round(((s3 - s) / (s3 - s2)) * CAUSEWAY.h);
}

/** The path with a vertex at each causeway break and every vertex at its surface height. */
function withHeights(path: readonly Vec3[], b: readonly number[]): Vec3[] {
  const out: Vec3[] = [];
  let acc = 0;
  for (let i = 0; i < path.length; i++) {
    const a = path[i]!;
    out.push(v(a.x, causewayY(b, acc), a.z));
    const c = path[i + 1];
    if (!c) break;
    const len = dmath.hypot(c.x - a.x, c.z - a.z);
    for (const sb of b) {
      if (sb > acc && sb < acc + len) out.push(v(round(a.x + ((c.x - a.x) * (sb - acc)) / len), causewayY(b, sb), round(a.z + ((c.z - a.z) * (sb - acc)) / len)));
    }
    acc += len;
  }
  return out;
}

export const WEST_PATH: readonly Vec3[] = withHeights(Array.from({ length: BOW_STEPS + 1 }, (_, i) => cubic(i / BOW_STEPS)), CAUSEWAY.side.s);
export const EAST_PATH: readonly Vec3[] = WEST_PATH.map((p) => v(-p.x, p.y, p.z));
export const MID_PATH: readonly Vec3[] = withHeights([v(0, 0, BASE.gateZ), v(0, 0, 0)], CAUSEWAY.mid.s);

const LANES = [
  { id: 'hedgerow', path: WEST_PATH, halfWidth: REWORK_LANE.side },
  { id: 'riverbank', path: MID_PATH, halfWidth: REWORK_LANE.mid },
  { id: 'pinewood', path: EAST_PATH, halfWidth: REWORK_LANE.side },
] as const;

/** Towers along each lane, as a fraction of the half lane from its gate (the Hawk a third of the way from the middle). */
const TOWER_AT = { heron: 0.33, hawk: 0.67 } as const;
/** A lane's Magpie stall stands this far behind its Hawk, this far beyond the lane's inner edge. */
const STALL = { back: 20, aside: 4, radius: 6 } as const;

/** A point along a path, the unit direction there, and the side normal pointing toward x = 0 (east on the mid lane). */
function frame(path: readonly Vec3[], s: number): { p: Vec3; dx: number; dz: number; nx: number; nz: number } {
  const p = pointOnPath(path, s);
  const q = pointOnPath(path, s + 1);
  const len = dmath.hypot(q.x - p.x, q.z - p.z) || 1;
  const dx = (q.x - p.x) / len;
  const dz = (q.z - p.z) / len;
  const flip = p.x > 0 ? -1 : 1;
  return { p, dx, dz, nx: dz * flip, nz: -dx * flip };
}

const facing = (fx: number, fz: number): number => dmath.atan2(fx, fz);

const towers: Omit<StructureAnchor, 'team'>[] = LANES.flatMap((l) => (['heron', 'hawk'] as const).map((type) => ({
  type, lane: l.id, pos: pointOnPath(l.path, pathLength(l.path) * TOWER_AT[type]), yaw: 0,
})));

const stalls: Omit<ShopAnchor, 'team'>[] = LANES.map((l) => {
  const f = frame(l.path, pathLength(l.path) * TOWER_AT.hawk - STALL.back);
  const off = l.halfWidth + STALL.aside;
  return { kind: 'stall', pos: v(round(f.p.x + f.nx * off), 0, round(f.p.z + f.nz * off)), yaw: facing(-f.nx, -f.nz), radius: STALL.radius };
});

/** The neutral Magpie Dens in the band, a pair mirrored in x (and in z for Dusk): four in all, every flank alike. */
const DEN_X = 66;
const DENS = [-1, 1].map((sx) => ({ kind: 'stall' as const, pos: v(sx * DEN_X, 0, -16), yaw: 0, radius: 5, neutral: true }));

// ---------------------------------------------------------------------------------------------------------------
// Ground, the closed lens, the base
// ---------------------------------------------------------------------------------------------------------------

/** The boundary: tall solid frontage behind each side lane's outer side rooms. It closes the lens (no climbs reach its
 * top). */
const FRONT = { gap: 16.5, depth: 4, height: 16, overlap: 4 } as const;
const WALL = 6;
const GATE = 12;

function frontage(path: readonly Vec3[]): BlockoutPrim[] {
  const out: BlockoutPrim[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const len = dmath.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len;
    const dz = (b.z - a.z) / len;
    // The outer normal points away from x = 0.
    const sx = a.x < 0 ? -1 : 1;
    const [nx, nz] = dz * sx > 0 ? [dz, -dx] : [-dz, dx];
    const off = REWORK_LANE.side + FRONT.gap + FRONT.depth / 2;
    const cx = (a.x + b.x) / 2 + nx * off;
    const cz = (a.z + b.z) / 2 + nz * off;
    // The base's own walls close the lens beside the gates.
    if (cz < BASE.wallZ && Math.abs(cx) < BASE.halfX + FRONT.depth) continue;
    out.push(slab(round(cx), round(cz), round(len + FRONT.overlap), FRONT.depth, 0, FRONT.height, round(dmath.atan2(-dz, dx)), 'stone'));
  }
  return out;
}

const B = REWORK_BOUNDS;
const groundHalf: BlockoutPrim[] = [
  block(-B.x, B.x, -B.z, -22, -1, 0, 'ground'),
  block(-B.x, -22, -22, 0, -1, 0, 'ground'),
  block(22, B.x, -22, 0, -1, 0, 'ground'),
  // Cliffs beyond the back edge.
  block(-B.x - 20, B.x + 20, -B.z - 20, -B.z, -10.5, 30, 'stone'),
  ...frontage(WEST_PATH),
  ...frontage(EAST_PATH),
];

/**
 * The ground beyond the playable lens and beside the bases, built up as a town backdrop rather than left empty: in each
 * 24 m cell wholly outside the base and beyond the side lanes' boundary, one, two or four buildings of varied height,
 * with gables, flat roofs or a storey set back on top. Nothing here is reachable (the 16 m boundary stands between).
 */
const MASS = {
  cell: 24, inset: 1, heights: [12, 14, 17, 20, 23], clear: FRONT.gap + FRONT.depth + 1,
  /** Where a cell splits into two lots, and how far a set-back top storey steps in, how tall it is. */
  split: 10, setback: 3, top: 3,
  /** Hash multipliers that vary the lots from cell to cell. */
  hash: [7, 11, 5],
} as const;
/** The lots of a cell spanning [x0, x1] × [z0, z1]: whole, split in x or z, or in four, by its hash k. */
function lots(x0: number, x1: number, z0: number, z1: number, k: number): [number, number, number, number][] {
  const xm = x0 + MASS.split + (k % 2) * (x1 - x0 - 2 * MASS.split);
  const zm = z0 + MASS.split + ((k >> 1) % 2) * (z1 - z0 - 2 * MASS.split);
  switch (k % 4) {
    case 1: return [[x0, xm, z0, z1], [xm, x1, z0, z1]];
    case 2: return [[x0, x1, z0, zm], [x0, x1, zm, z1]];
    case 3: return [[x0, xm, z0, zm], [xm, x1, z0, zm], [x0, xm, zm, z1], [xm, x1, zm, z1]];
    default: return [[x0, x1, z0, z1]];
  }
}
function beyond(x: number, z: number): boolean {
  if (z < -B.z || z > 0 || (Math.abs(x) <= BASE.halfX + 2 && z >= BASE.backZ)) return false;
  if (z < BASE.gateZ) return true;
  return Math.abs(x) > -laneX(z) && fromPath(x < 0 ? WEST_PATH : EAST_PATH, x, z) > REWORK_LANE.side + MASS.clear;
}
const mass: BlockoutPrim[] = [];
for (let i = 0; -B.x + i * MASS.cell < B.x; i++) {
  for (let j = 0; -B.z + j * MASS.cell < 0; j++) {
    const [x0, z0] = [-B.x + i * MASS.cell, -B.z + j * MASS.cell];
    const [x1, z1] = [Math.min(B.x, x0 + MASS.cell), Math.min(0, z0 + MASS.cell)];
    if (![[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].every(([x, z]) => beyond(x!, z!))) continue;
    const [a, b, c] = MASS.hash;
    const k = a * i + b * j + ((i * j) % c);
    lots(x0, x1, z0, z1, k).forEach(([lx0, lx1, lz0, lz1], n) => {
      const r = rect(lx0 + MASS.inset, lx1 - MASS.inset, lz0 + MASS.inset, lz1 - MASS.inset);
      const h = MASS.heights[(k + 3 * n) % MASS.heights.length]!;
      mass.push(block(r.x0, r.x1, r.z0, r.z1, 0, h, (k + n) % 2 ? 'brick' : 'stone'));
      const roof = (k + n) % 3;
      if (roof === 0) mass.push(...gable(r, h, 'gable'));
      else if (roof === 1) {
        const s = MASS.setback;
        mass.push(block(r.x0 + s, r.x1 - s, r.z0 + s, r.z1 - s, h, h + MASS.top, 'stone'));
      }
    });
  }
}

const base: BlockoutPrim[] = [
  // Gate wall: a 12 m gate for each lane (GDD §6.3), centred on x = 0 and x = ±sideGate.
  block(-BASE.halfX, -BASE.sideGate - GATE / 2, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  block(-BASE.sideGate + GATE / 2, -GATE / 2, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  block(GATE / 2, BASE.sideGate - GATE / 2, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  block(BASE.sideGate + GATE / 2, BASE.halfX, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  // Side walls (the ground beyond them is built up: `mass`).
  block(-BASE.halfX - 2, -BASE.halfX, BASE.backZ, BASE.wallZ, 0, WALL, 'stone'),
  block(BASE.halfX, BASE.halfX + 2, BASE.backZ, BASE.wallZ, 0, WALL, 'stone'),
  block(-BASE.halfX, BASE.halfX, BASE.backZ, BASE.wallZ, 0, 0.02, 'dawn', false),
  // Home Roost platform (2 m) with ramps down either side of the Patron's dais.
  block(-18, 18, BASE.backZ, -214, 0, 2, 'dawn'),
  ramp(-17, -12, -214, -207, 0, 2, 's', 'stone'),
  ramp(12, 17, -214, -207, 0, 2, 's', 'stone'),
  column(0, BASE.patronZ, 8, 0, 3, 'stone'),
];

// ---------------------------------------------------------------------------------------------------------------
// The band: the Hollow, the rune bridges, the Egg Perches, cover
// ---------------------------------------------------------------------------------------------------------------

/** The Hollow, as on today's map (D-LEVEL-015): an octagon of apothem 22, the bridge the mid lane's full width, two
 * 3 m ramps east and west, parapets everywhere else. */
const HOLLOW = { r: 22, floor: -10, ramp: 3, rail: 1.4, thick: 0.5, chamfer: { along: 18.2, deep: 9.12, centre: 18.78 }, rim: { diagonal: 15.733, along: 18, ew: 9.4 } } as const;
const H = HOLLOW;
const RAILS = 6;

const hollowHalf: BlockoutPrim[] = [
  slab(-H.chamfer.centre, -H.chamfer.centre, H.chamfer.along, H.chamfer.deep, -10.5, 0, PI / 4, 'road'),
  slab(H.chamfer.centre, -H.chamfer.centre, H.chamfer.along, H.chamfer.deep, -10.5, 0, -PI / 4, 'road'),
  slab(-H.rim.diagonal, -H.rim.diagonal, H.rim.along, H.thick, 0, H.rail, PI / 4, 'stone'),
  slab(H.rim.diagonal, -H.rim.diagonal, H.rim.along, H.thick, 0, H.rail, -PI / 4, 'stone'),
];

const hollowCentre: BlockoutPrim[] = [
  block(-H.r, H.r, -H.r, H.r, H.floor - 1, H.floor, 'ground'),
  ramp(6, H.r, -H.ramp / 2, H.ramp / 2, H.floor, 0, 'e', 'stone'),
  ramp(-H.r, -6, -H.ramp / 2, H.ramp / 2, H.floor, 0, 'w', 'stone'),
  block(-REWORK_LANE.mid, REWORK_LANE.mid, -H.r, H.r, -1, 0, 'wood'),
  // The rails in six lengths, so each counts as cover along the bridge.
  ...[-1, 1].flatMap((s) => Array.from({ length: RAILS }, (_, i) => block(
    ...(s < 0 ? [-REWORK_LANE.mid - H.thick, -REWORK_LANE.mid] : [REWORK_LANE.mid, REWORK_LANE.mid + H.thick]) as [number, number],
    round(-H.r + (2 * H.r * i) / RAILS), round(-H.r + (2 * H.r * (i + 1)) / RAILS), 0, H.rail, 'wood',
  ))),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => block(
    ...(s < 0 ? [-H.r - H.thick, -H.r] : [H.r, H.r + H.thick]) as [number, number],
    ...(t < 0 ? [-H.rim.ew, -H.ramp / 2] : [H.ramp / 2, H.rim.ew]) as [number, number],
    0, H.rail, 'stone',
  ))),
];

/** The rune bridges: raised decks along z = 0 across the band, between the Egg Perches and the side lanes. The
 * outer end is off the band nav lattice's diagonals: a ramp corner on one made the nav graph lopsided. */
const RUNE = { x0: 100, x1: 161, y: 7, half: 2, ramp: 12, rune: 130, piers: [110, 130, 150] } as const;
/** The Egg Perch plazas (1 m) on z = 0, each with a ramp either side for the Egg carrier, who can't mantle. */
const PERCH = { x: 55, r: 6, y: 1, ramp: 5 } as const;

const bandCentre: BlockoutPrim[] = [-1, 1].flatMap((sx) => {
  const x = (a: number, b: number): [number, number] => (sx > 0 ? [a, b] : [-b, -a]);
  const R = RUNE;
  return [
    block(...x(R.x0, R.x1), -R.half, R.half, R.y - 0.5, R.y, 'wood'),
    block(...x(R.x0, R.x1), R.half - 0.5, R.half, R.y, R.y + 1, 'wood'),
    block(...x(R.x0, R.x1), -R.half, -R.half + 0.5, R.y, R.y + 1, 'wood'),
    ramp(...x(R.x0 - R.ramp, R.x0), -R.half, R.half, 0, R.y, sx > 0 ? 'e' : 'w', 'wood'),
    ramp(...x(R.x1, R.x1 + R.ramp), -R.half, R.half, 0, R.y, sx > 0 ? 'w' : 'e', 'wood'),
    ...R.piers.map((px) => column(sx * px, 0, 0.75, 0, R.y - 0.5, 'stone')),
    column(sx * PERCH.x, 0, PERCH.r, 0, PERCH.y, 'stone'),
    ramp(...x(PERCH.x - PERCH.r - PERCH.ramp, PERCH.x - PERCH.r), -1.5, 1.5, 0, PERCH.y, sx > 0 ? 'e' : 'w', 'stone'),
    ramp(...x(PERCH.x + PERCH.r, PERCH.x + PERCH.r + PERCH.ramp), -1.5, 1.5, 0, PERCH.y, sx > 0 ? 'w' : 'e', 'stone'),
  ];
});

/** Cover beside the band's open centre line (Dawn's side; Dusk mirrors): a row of crates and low walls. The band's
 * buildings stand behind it (the fill). */
const COVER = { rows: [-9], step: 24, from: 42, to: 150, stagger: 12, crate: 1.6, wall: { w: 4, d: 0.6, h: 1.4 } } as const;
const bandCover: BlockoutPrim[] = COVER.rows.flatMap((z, row) => {
  const out: BlockoutPrim[] = [];
  for (let x = COVER.from + row * COVER.stagger; x <= COVER.to; x += COVER.step) {
    for (const sx of [-1, 1]) {
      const cx = sx * x;
      out.push((x / COVER.step + row) % 2 < 1
        ? block(cx - COVER.crate / 2, cx + COVER.crate / 2, z - COVER.crate / 2, z + COVER.crate / 2, 0, COVER.crate, 'wood')
        : block(cx - COVER.wall.w / 2, cx + COVER.wall.w / 2, z - COVER.wall.d / 2, z + COVER.wall.d / 2, 0, COVER.wall.h, 'stone'));
    }
  }
  return out;
});

// ---------------------------------------------------------------------------------------------------------------
// Lane furniture: cover, the Hawks' lookouts, the Egg Perches' lofts
// ---------------------------------------------------------------------------------------------------------------

/** Cover just outside each lane edge (the lane stays open its full width), alternating sides: a crate, a crate, a
 * low wall, a low wall. Off the Hollow's bridge, whose rails are its cover. */
const LANE_COVER = { from: 4, step: 8, out: 1, crate: 1.6, wall: { len: 3, thick: 0.6, h: 1.2 }, endGap: 4 } as const;
const laneCover: BlockoutPrim[] = LANES.flatMap((l) => {
  const out: BlockoutPrim[] = [];
  // Evenly from just past the gate to just short of the middle, where Dusk's mirror takes over.
  const span = pathLength(l.path) - LANE_COVER.endGap - LANE_COVER.from;
  const n = Math.ceil(span / LANE_COVER.step);
  for (let k = 0; k <= n; k++) {
    const s = LANE_COVER.from + (span * k) / n;
    const f = frame(l.path, s);
    if (l.id === 'riverbank' && f.p.z > -(H.r + 1)) continue;
    const off = (k % 2 ? 1 : -1) * (l.halfWidth + LANE_COVER.out);
    const cx = round(f.p.x + f.nx * off);
    const cz = round(f.p.z + f.nz * off);
    const yaw = round(dmath.atan2(-f.dz, f.dx));
    const W = LANE_COVER.wall;
    const y = f.p.y;
    out.push(k % 4 < 2
      ? slab(cx, cz, LANE_COVER.crate, LANE_COVER.crate, y, y + LANE_COVER.crate, yaw, 'wood')
      : slab(cx, cz, W.len, W.thick, y, y + W.h, yaw, 'stone'));
  }
  return out;
});

/** Each Hawk's lookout: a block beside the lane, a little toward the middle, on the inner side (east of mid). Its
 * 8 m roof drops into the lane; a Vine climbs its lane face and a Chimney its far face (GDD §6.3). */
const LOOK = { ahead: 8, gap: 3, len: 10, depth: 8, roof: 8 } as const;
const lookouts = LANES.map((l) => {
  const f = frame(l.path, pathLength(l.path) * TOWER_AT.hawk + LOOK.ahead);
  const face = l.halfWidth + LOOK.gap;
  const mid = face + LOOK.depth / 2;
  const far = face + LOOK.depth;
  const pt = (o: number): [number, number] => [round(f.p.x + f.nx * o), round(f.p.z + f.nz * o)];
  return {
    prim: slab(...pt(mid), LOOK.len, LOOK.depth, 0, LOOK.roof, round(dmath.atan2(-f.dz, f.dx)), 'stone'),
    // The Vine faces out along the unit normal (rounded, it was a hair long).
    climbs: [vine(...pt(face), LOOK.roof, f.nx, f.nz), chimney(...pt(far), LOOK.roof, round(-f.nx), round(-f.nz))],
  };
});

/** A 5 m loft south of each Egg Perch (Dusk's is north), a Vine up its face toward the Perch. */
const LOFT = { x0: 51, x1: 59, z0: -17, z1: -12, h: 5 } as const;
const lofts: BlockoutPrim[] = [-1, 1].map((sx) => block(...(sx > 0 ? [LOFT.x0, LOFT.x1] : [-LOFT.x1, -LOFT.x0]) as [number, number], LOFT.z0, LOFT.z1, 0, LOFT.h, 'stone'));
const loftVines = [-1, 1].map((sx) => vine(sx * PERCH.x, LOFT.z1, LOFT.h, 0, -1));

// ---------------------------------------------------------------------------------------------------------------
// The standing level rules (D-EP-053): causeways, the side lanes' galleries, bridges
// ---------------------------------------------------------------------------------------------------------------

/** A path's vertex arc lengths. */
function vertexS(path: readonly Vec3[]): number[] {
  const out = [0];
  for (let i = 1; i < path.length; i++) out.push(out[i - 1]! + dmath.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z));
  return out;
}

/**
 * Prims along a path from s0 to s1, lo…hi across (toward x = 0), one per straight piece between its vertices: a slab
 * where the surface y(s) is level and a ramp where it climbs. A slab runs `ext` past an end that meets another level
 * piece (closing the bend) and SEAM past any other end (so no rounding seam opens, and no step onto a ramp). `thick`
 * null runs each piece down to the ground.
 */
function strip(path: readonly Vec3[], s0: number, s1: number, lo: number, hi: number, y: (s: number) => number,
  thick: number | null, material: BlockoutPrim['material'], ext = 1): BlockoutPrim[] {
  // A vertex a hair from either end would cut a zero-length piece.
  const cuts = [s0, ...vertexS(path).filter((s) => s > s0 + LEVEL && s < s1 - LEVEL), s1];
  const level = (u: number | undefined, w: number | undefined): boolean => u !== undefined && w !== undefined && Math.abs(y(u) - y(w)) < LEVEL;
  return cuts.slice(1).map((b, i): BlockoutPrim => {
    const a = cuts[i]!;
    const extA = level(cuts[i - 1], a) ? ext : SEAM;
    const extB = level(b, cuts[i + 2]) ? ext : SEAM;
    const p = pointOnPath(path, a);
    const q = pointOnPath(path, b);
    const len = dmath.hypot(q.x - p.x, q.z - p.z);
    const dx = (q.x - p.x) / len;
    const dz = (q.z - p.z) / len;
    const flip = p.x + q.x > 0 ? -1 : 1;
    const c = (lo + hi) / 2;
    const cx = (p.x + q.x) / 2 + dz * flip * c;
    const cz = (p.z + q.z) / 2 - dx * flip * c;
    const [ya, yb] = [y(a), y(b)];
    const foot = Math.min(ya, yb);
    const top = Math.max(ya, yb);
    if (top - foot < LEVEL) {
      const shift = (extB - extA) / 2;
      return slab(round(cx + dx * shift), round(cz + dz * shift), hi - lo, round(len + extA + extB), thick === null ? 0 : top - thick, top, round(dmath.atan2(dx, dz)), material);
    }
    const yaw = yb > ya ? dmath.atan2(dx, dz) : dmath.atan2(-dx, -dz);
    return { shape: 'ramp', material, solid: true, yaw: round(yaw), centre: v(round(cx), round((foot + top) / 2), round(cz)), size: v(hi - lo, round(top - foot), round(len)) };
  });
}
const LEVEL = 0.01;
const SEAM = 0.05;

const laneY = (path: readonly Vec3[]) => (s: number): number => pointOnPath(path, s).y;
const causeways: BlockoutPrim[] = LANES.flatMap((l) => {
  const c = l.id === 'riverbank' ? CAUSEWAY.mid : CAUSEWAY.side;
  // Road, like the lane: the street itself rises, rather than a wall across it.
  return strip(l.path, c.s[0], c.s[3], c.lo, c.hi, laneY(l.path), null, 'road');
});

/**
 * Each side lane's gallery (D-EP-053's raised route): a 4 m deck at 7 m in the strip between its outer edge and the
 * outer frontage, from near the gate to the middle (Dusk's mirror carries it on). Stairs every 40 m or less rise along
 * the lane through gaps in the deck, from the lane's surface (the one on the causeway from its top): their feet, in
 * arc length, each stair on one straight chord of the bow.
 */
const GALLERY = { lo: -14, hi: -10, y: 7, thick: 0.5, stairs: [16, 56, 79, 108, 138, 163, 190, 218], nodeStep: 10 } as const;
const SIDES = LANES.filter((l) => l.id !== 'riverbank');
const galleryRun = (path: readonly Vec3[]): { stairs: [number, number][]; decks: [number, number][] } => {
  // 26.6°: two metres along for each metre up.
  const stairs = GALLERY.stairs.map((a): [number, number] => [a, a + 2 * (GALLERY.y - laneY(path)(a))]);
  const ends = [...stairs.map(([, t]) => t)];
  const decks = ends.map((t, i): [number, number] => [t, stairs[i + 1]?.[0] ?? pathLength(path)]);
  return { stairs, decks };
};
const galleries: BlockoutPrim[] = SIDES.flatMap((l) => {
  const run = galleryRun(l.path);
  return [
    ...run.decks.flatMap(([a, b]) => strip(l.path, a, b, GALLERY.lo, GALLERY.hi, () => GALLERY.y, GALLERY.thick, 'wood')),
    ...run.stairs.flatMap(([a, b]) => {
      const foot = laneY(l.path)(a);
      return strip(l.path, a, b, GALLERY.lo, GALLERY.hi, (s) => foot + ((GALLERY.y - foot) * (s - a)) / (b - a), null, 'wood');
    }),
  ];
});
const galleryAt = (path: readonly Vec3[], s: number, y: number): Vec3 => {
  const f = frame(path, s);
  const off = (GALLERY.lo + GALLERY.hi) / 2;
  return v(round(f.p.x + f.nx * off), round(y), round(f.p.z + f.nz * off));
};
/** Along each deck, and three quarters of the way up each stair. */
const STAIR_NODE = 0.75;
const galleryNav: Vec3[] = SIDES.flatMap((l) => {
  const run = galleryRun(l.path);
  return [
    ...run.decks.flatMap(([a, b]) => {
      const n = Math.max(1, Math.ceil((b - a) / GALLERY.nodeStep));
      return Array.from({ length: n + 1 }, (_, k) => galleryAt(l.path, a + ((b - a) * k) / n, GALLERY.y));
    }),
    ...run.stairs.map(([a, b]) => {
      const foot = laneY(l.path)(a);
      return galleryAt(l.path, a + (b - a) * STAIR_NODE, foot + (GALLERY.y - foot) * STAIR_NODE);
    }),
  ];
});

/**
 * Bridges over the lanes (D-EP-053), each at 7 m and 3 m wide: two over each side lane per half, from the gallery to
 * an inner frontage roof, and one over the mid lane, between its frontage roof and its walk.
 */
const BRIDGE = { y: 7, thick: 0.5, width: 3, side: [44, 183.5], from: -12, to: 11.5, midZ: -130, midHalf: 12.5 } as const;
const bridges: BlockoutPrim[] = [
  ...SIDES.flatMap((l) => BRIDGE.side.map((s) => {
    const f = frame(l.path, s);
    const c = (BRIDGE.from + BRIDGE.to) / 2;
    return slab(round(f.p.x + f.nx * c), round(f.p.z + f.nz * c), BRIDGE.width, BRIDGE.to - BRIDGE.from, BRIDGE.y - BRIDGE.thick, BRIDGE.y, round(dmath.atan2(f.nx, f.nz)), 'wood');
  })),
  block(-BRIDGE.midHalf, BRIDGE.midHalf, BRIDGE.midZ - BRIDGE.width / 2, BRIDGE.midZ + BRIDGE.width / 2, BRIDGE.y - BRIDGE.thick, BRIDGE.y, 'wood'),
];
/** Nodes across each deck, this far apart, so it links to the gallery and the roofs at its ends. */
const BRIDGE_NODES = 5;
/**
 * The outer strip (the map edge hugs the lanes): side rooms 10 m deep beyond each side lane's gallery, under a 7 m roof
 * that widens the gallery. Dividers every 12 m make alcoves open to the lane; every third has a front wall with a door.
 */
const OUTER = { lo: -24.5, hi: -14, y: 7, thick: 0.5, from: 24, every: 12, wall: 1, door: 4, room: 3 } as const;
const outerStrip: BlockoutPrim[] = SIDES.flatMap((l) => {
  const len = pathLength(l.path);
  const out = strip(l.path, OUTER.from, len, OUTER.lo, OUTER.hi, () => OUTER.y, OUTER.thick, 'stone');
  const mid = (OUTER.lo + OUTER.hi) / 2;
  const under = OUTER.y - OUTER.thick;
  for (let k = 0, s = OUTER.from; s <= len; k++, s += OUTER.every) {
    const f = frame(l.path, s);
    const yaw = round(dmath.atan2(f.nx, f.nz));
    out.push(slab(round(f.p.x + f.nx * mid), round(f.p.z + f.nz * mid), OUTER.wall, OUTER.hi - OUTER.lo, 0, under, yaw, 'brick'));
    if (k % OUTER.room !== 1 || s + OUTER.every > len) continue;
    // A front wall either side of a door, across this room's mouth.
    const side = (OUTER.every - OUTER.door) / 2;
    for (const c of [s + side / 2, s + OUTER.every - side / 2]) {
      const g = frame(l.path, c);
      const off = OUTER.hi - OUTER.wall / 2;
      out.push(slab(round(g.p.x + g.nx * off), round(g.p.z + g.nz * off), OUTER.wall, side, 0, under, round(dmath.atan2(g.dx, g.dz)), 'brick'));
    }
  }
  return out;
});

const bridgeNav: Vec3[] = [
  ...SIDES.flatMap((l) => BRIDGE.side.flatMap((s) => {
    const f = frame(l.path, s);
    return Array.from({ length: BRIDGE_NODES }, (_, k) => {
      const off = BRIDGE.from + ((BRIDGE.to - 0.5 - BRIDGE.from) * k) / (BRIDGE_NODES - 1);
      return v(round(f.p.x + f.nx * off), BRIDGE.y, round(f.p.z + f.nz * off));
    });
  })),
  ...Array.from({ length: BRIDGE_NODES }, (_, k) => v(-BRIDGE.midHalf + 0.5 + ((2 * BRIDGE.midHalf - 1) * k) / (BRIDGE_NODES - 1), BRIDGE.y, BRIDGE.midZ)),
];

// ---------------------------------------------------------------------------------------------------------------
// The spec
// ---------------------------------------------------------------------------------------------------------------

/** The west lane's x at z (its path runs monotonically north). */
function laneX(z: number): number {
  for (let i = 0; i + 1 < WEST_PATH.length; i++) {
    const a = WEST_PATH[i]!;
    const b = WEST_PATH[i + 1]!;
    if (z >= a.z && z <= b.z) return a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z);
  }
  return -SIDE_X;
}

/**
 * Open-ground nav (the auto nodes come from prims, lanes and anchors, and links reach only NAV.linkRadius): a grid
 * over the open ground between the side lanes, the base gate and the band, clear of the Hollow. The districts' own
 * buildings and streets replace it district by district.
 */
const GRID = { step: 12, laneClear: 12, hollow: 26 } as const;
/** The base courtyard's nav, clear of the Patron's dais: its gates' corner nodes are too far apart to link on their own. */
const BASE_GRID = { rows: [-190, -200], step: 12, patron: 10 } as const;
const baseGrid: Vec3[] = BASE_GRID.rows.flatMap((z) => Array.from({ length: Math.floor((BASE.halfX - 2) / BASE_GRID.step) * 2 + 1 }, (_, i) =>
  v((i - Math.floor((BASE.halfX - 2) / BASE_GRID.step)) * BASE_GRID.step, 0, z)).filter((p) => dmath.hypot(p.x, p.z - BASE.patronZ) > BASE_GRID.patron));

function openGrid(): Vec3[] {
  const out: Vec3[] = [];
  for (let z = BASE.gateZ + GRID.step; z < 0; z += GRID.step) {
    const edge = -laneX(z) - GRID.laneClear;
    for (let x = -Math.floor(edge / GRID.step) * GRID.step; x <= edge; x += GRID.step) {
      if (Math.abs(x) < GRID.hollow && z > -GRID.hollow) continue;
      out.push(v(x, 0, z));
    }
  }
  return out;
}
const RUNE_STEP = 10;
const runeDeck: Vec3[] = [-1, 1].flatMap((sx) => Array.from({ length: (RUNE.x1 - RUNE.x0) / RUNE_STEP + 1 }, (_, i) => v(sx * (RUNE.x0 + i * RUNE_STEP), RUNE.y, 0)));

/** Layout A in the west and B in the east (D-LEVEL-016), their side-lane frontage clear of the stall and the lookout and
 * short of the band. */
const AVOID = 12;
const WEST_LEN = pathLength(WEST_PATH);
const SIDE_AVOID = [[WEST_LEN * TOWER_AT.hawk - STALL.back, AVOID], [WEST_LEN * TOWER_AT.hawk + LOOK.ahead, AVOID]] as const;
const WORKS = works(WEST_PATH, REWORK_LANE, SIDE_AVOID, -BAND - 2);
const GARDENS = gardens(EAST_PATH, REWORK_LANE, SIDE_AVOID, -BAND - 2);
/** The landmarks' crowns, which differ by flock on the same footprints (kiln stacks or masts, the bell tower's), so
 * they sit in the centre unmirrored. */
export const IDENTITY_TOPS: readonly BlockoutPrim[] = [...WORKS.tops.dawn, ...WORKS.tops.dusk, ...GARDENS.tops.dawn, ...GARDENS.tops.dusk];

const HALF_PRIMS = [...groundHalf, ...base, ...hollowHalf, ...bandCover, ...laneCover, ...lookouts.map((o) => o.prim), ...lofts,
  ...causeways, ...galleries, ...bridges, ...outerStrip, ...mass];
/** For keeping the open-ground grid out of the districts' buildings. */
const DISTRICT_PRIMS = [...HALF_PRIMS, ...WORKS.part.prims, ...GARDENS.part.prims];
/** Low walls, hedges and plinths (not ramps): the fill may build right up to them. */
const isLow = (p: BlockoutPrim): boolean => p.shape !== 'ramp' && primTop(p) <= FILL.lowTop;
const HALF_INDEX = indexPrims(DISTRICT_PRIMS.filter((p) => !isLow(p)));
const LOW_INDEX = indexPrims(DISTRICT_PRIMS.filter(isLow));

/** District ground for the fill: inside the lens, this far from the mid lane's line and from a side lane's path (clear
 * of their frontage, its alleys and baffles). */
const DISTRICT = { mid: 26, side: 20 } as const;
/** What the fill keeps clear of: camp clearings, small anchors (Nests, interactables, climbs, ambush spots), shops
 * (beyond their radius) and towers. */
const KEEP = { camp: 9, small: 2, shop: 2, tower: 8, gate: 5, vine: 3 } as const;
function fromPath(path: readonly Vec3[], x: number, z: number): number {
  const q = pointOnPath(path, projectOnPath(path, v(x, 0, z)));
  return dmath.hypot(q.x - x, q.z - z);
}
/** Streets the fill leaves open (|x| and z), so the foot routes across the districts keep their length: south of the
 * gardens' first room, from the mid frontage's alley to the mound. */
const STREETS: readonly { readonly x: readonly [number, number]; readonly z: readonly [number, number] }[] = [{ x: [26, 62], z: [-67, -61] }];
/** Nav along each street's centre line, both sides. */
const STREET_STEP = 8;
const streetNav = STREETS.flatMap((s) => [-1, 1].flatMap((sx) => Array.from({ length: Math.floor((s.x[1] - s.x[0]) / STREET_STEP) + 1 },
  (_, i) => v(sx * (s.x[0] + i * STREET_STEP), 0, (s.z[0] + s.z[1]) / 2))));
const district = (x: number, z: number): boolean =>
  Math.abs(x) >= DISTRICT.mid && Math.abs(x) < -laneX(z) && fromPath(x < 0 ? WEST_PATH : EAST_PATH, x, z) >= DISTRICT.side
  && !STREETS.some((s) => Math.abs(x) >= s.x[0] && Math.abs(x) <= s.x[1] && z >= s.z[0] && z <= s.z[1]);
const keepOf = (p: SpecPart): Keep[] => [
  ...p.thickets.map((t) => ({ pos: t.pos, r: KEEP.camp })),
  ...[...p.nests, ...(p.interactables ?? []), ...p.botSpots].map((a) => ({ pos: a.pos, r: KEEP.small })),
  ...p.climbs.map((c) => ({ pos: v(c.x, 0, c.z), r: KEEP.small })),
];
const keep: Keep[] = [
  ...keepOf(WORKS.part), ...keepOf(GARDENS.part),
  ...[...stalls, ...DENS].map((s) => ({ pos: s.pos, r: s.radius + KEEP.shop })),
  ...towers.map((t) => ({ pos: t.pos, r: KEEP.tower })),
  ...GARDENS.gates.map((pos) => ({ pos, r: KEEP.gate })),
  // The districts' own nav points are trusted, so nothing is built over them.
  ...[...WORKS.part.nav, ...GARDENS.part.nav].map((pos) => ({ pos, r: KEEP.small })),
];
/** The band's fill: |x| and z, the strip either side of the centre line left open for its sight line. */
const BAND_FILL = { x: [30, 165], z: [-26, -8] } as const;
/** Nav through the band's streets and alleys, finer than the open-ground grid (only points on open ground are kept). */
const BAND_NAV = { step: 6, z: [-30, -24, -18, -12, -6], x: [24, 168] } as const;
const bandNav = BAND_NAV.z.flatMap((z) => Array.from({ length: (BAND_NAV.x[1] - BAND_NAV.x[0]) / BAND_NAV.step + 1 },
  (_, i) => [-1, 1].map((sx) => v(sx * (BAND_NAV.x[0] + i * BAND_NAV.step), 0, z))).flat());
const inBand = (x: number, z: number): boolean => fromPath(x < 0 ? WEST_PATH : EAST_PATH, x, z) >= DISTRICT.side;
const FILLED = [
  ...([-1, 1] as const).map((sx) => fill(sx, sx > 0 ? 'east' : 'west', FILL, district, HALF_INDEX, LOW_INDEX, keep)),
  // The band's buildings, halls and walkways between the Hollow and the side lanes, behind its open centre line.
  ...([-1, 1] as const).map((sx) => fill(sx, sx > 0 ? 'band-east' : 'band-west', BAND_FILL, inBand, HALF_INDEX, LOW_INDEX,
    [...keep, ...loftVines.map((c) => ({ pos: v(c.x, 0, c.z), r: KEEP.vine }))])),
];
const FILL_PRIMS = FILLED.flatMap((f) => f.prims);
/** Everything solid in the half, for keeping the open-ground grid out of buildings. */
const FULL_INDEX = indexPrims([...HALF_PRIMS, ...WORKS.part.prims, ...GARDENS.part.prims, ...FILL_PRIMS]);

const SAFE_BACK = 8;
const safeSpots = towers.map((t) => {
  const l = LANES.find((q) => q.id === t.lane)!;
  return { kind: 'safe' as const, pos: pointOnPath(l.path, Math.max(0, pathLength(l.path) * TOWER_AT[t.type as 'hawk' | 'heron'] - SAFE_BACK)) };
});

export const REWORK_SPEC: MapSpec = {
  id: 'main',
  name: 'Old Mossmarket (rework)',
  bounds: { min: v(-B.x, -20, -B.z), max: v(B.x, 80, B.z) },
  killY: -20,
  half: {
    ...joinParts(WORKS.part, GARDENS.part, ...FILLED, part({
      prims: HALF_PRIMS,
      climbs: [...lookouts.flatMap((o) => o.climbs), ...loftVines],
      nav: [
        v(-40, 0, -192), v(0, 0, -190), v(40, 0, -192), v(-24, 0, -210), v(24, 0, -210),
        v(-14, -10, -14), v(14, -10, -14), v(0, -10, -16),
        ...[...openGrid(), ...streetNav, ...bandNav].filter((p) => standAt(FULL_INDEX, p.x, p.z, p.y + 0.5, NAV.nodeClearance) === 0),
        ...baseGrid, ...galleryNav, ...bridgeNav,
      ],
      nests: [{ ...at(-14, -10, -8), variant: 'twig' }, { ...at(14, -10, -8), variant: 'twig' }],
      botSpots: [
        ...safeSpots,
        { kind: 'safe', pos: v(0, 0, -188) }, { kind: 'safe', pos: v(-20, 0, -190) }, { kind: 'safe', pos: v(20, 0, -190) },
      ],
    })),
    lanes: LANES,
    spawns: [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((x) => at(x, 2, BASE.spawnZ)),
    shops: [{ kind: 'roost', pos: v(0, 2, BASE.spawnZ), yaw: 0, radius: 10 }, ...stalls, ...DENS],
    structures: [
      { type: 'patron', lane: null, pos: v(0, 3, BASE.patronZ), yaw: 0 },
      // Close enough to the mid gate that a wave walks straight to them through it.
      { type: 'shrine', lane: null, pos: v(-BASE.shrineX, 0, BASE.shrineZ), yaw: 0 },
      { type: 'shrine', lane: null, pos: v(BASE.shrineX, 0, BASE.shrineZ), yaw: 0 },
      ...LANES.flatMap((l) => {
        const g = l.path[0]!;
        return [-6, 6].map((dx) => ({ type: 'warden' as const, lane: l.id, pos: v(g.x + dx, 0, BASE.gateZ + 4), yaw: 0 }));
      }),
      ...towers,
    ],
  },
  centre: {
    ...part({
      prims: [...hollowCentre, ...bandCentre, ...IDENTITY_TOPS],
      nav: [v(0, -10, 0), v(-PERCH.x, PERCH.y, 0), v(PERCH.x, PERCH.y, 0), ...runeDeck, v(-30, 0, 0), v(30, 0, 0)],
    }),
    runeSpots: [at(-RUNE.rune, RUNE.y, 0, PI / 2), at(RUNE.rune, RUNE.y, 0, -PI / 2)],
    eggPerches: [at(-PERCH.x, PERCH.y, 0, PI / 2), at(PERCH.x, PERCH.y, 0, -PI / 2)],
    hollow: { centre: v(0, H.floor, 0), radius: H.r, floorY: H.floor },
  },
};

