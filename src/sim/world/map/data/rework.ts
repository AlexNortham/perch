/**
 * The reworked map (D-LEVEL-016), phase A blockout: 440 m base to base, the side lanes bowed out to ±185 m at the
 * middle, a 56 m band across the middle holding the Hollow and two raised rune bridges, and four districts between
 * the lanes (added one at a time). Dawn's half is authored (z < 0) and mirrored for Dusk by build.ts; `centre` holds
 * what sits on z = 0 and must be its own mirror image.
 *
 * Opt-in until the swap: loadMap('main') builds this when PERCH_MAP (Node) or VITE_PERCH_MAP (the client) is 'rework'.
 */
import type { BlockoutPrim, ShopAnchor, StructureAnchor, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import { pathLength, pointOnPath } from '../build';
import type { MapSpec } from './kit';
import { at, block, chimney, column, joinParts, part, ramp, slab, v, vine } from './kit';
import { indexPrims, standAt } from '../geometry';
import { NAV } from './traversal';
import { works } from './rework-works';
import { gardens } from './rework-gardens';

const PI = Math.PI;

/** Dawn's base (z): the spawn row on the Roost platform, the Patron, the gate line and the walls. */
export const BASE = { spawnZ: -220, patronZ: -210, shrineZ: -196, gateZ: -180, wallZ: -184, backZ: -240, halfX: 90, sideGate: 48 } as const;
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

export const WEST_PATH: readonly Vec3[] = Array.from({ length: BOW_STEPS + 1 }, (_, i) => cubic(i / BOW_STEPS));
export const EAST_PATH: readonly Vec3[] = WEST_PATH.map((p) => v(-p.x, p.y, p.z));
export const MID_PATH: readonly Vec3[] = [v(0, 0, BASE.gateZ), v(0, 0, 0)];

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

/** Tall solid frontage behind each side lane's outer edge: it closes the lens (no climbs reach its top). */
const FRONT = { gap: 3, depth: 12, height: 16, overlap: 4 } as const;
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

const base: BlockoutPrim[] = [
  // Gate wall: a 12 m gate for each lane (GDD §6.3), centred on x = 0 and x = ±sideGate.
  block(-BASE.halfX, -BASE.sideGate - GATE / 2, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  block(-BASE.sideGate + GATE / 2, -GATE / 2, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  block(GATE / 2, BASE.sideGate - GATE / 2, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  block(BASE.sideGate + GATE / 2, BASE.halfX, BASE.wallZ, BASE.gateZ - 2, 0, WALL, 'stone'),
  // Side walls, and the dead corners outside them.
  block(-BASE.halfX - 2, -BASE.halfX, BASE.backZ, BASE.wallZ, 0, WALL, 'stone'),
  block(BASE.halfX, BASE.halfX + 2, BASE.backZ, BASE.wallZ, 0, WALL, 'stone'),
  block(-B.x, -BASE.halfX - 2, BASE.backZ, BASE.wallZ, 0, FRONT.height, 'stone'),
  block(BASE.halfX + 2, B.x, BASE.backZ, BASE.wallZ, 0, FRONT.height, 'stone'),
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

/** The rune bridges: raised decks along z = 0 across the band, between the Egg Perches and the side lanes. */
const RUNE = { x0: 100, x1: 160, y: 7, half: 2, ramp: 12, rune: 130, piers: [110, 130, 150] } as const;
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

/** Cover across the band (Dawn's side; Dusk mirrors): crates and low walls in two staggered rows. */
const COVER = { rows: [-20, -9], step: 24, from: 30, to: 150, stagger: 12, crate: 1.6, wall: { w: 4, d: 0.6, h: 1.4 } } as const;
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
    out.push(k % 4 < 2
      ? slab(cx, cz, LANE_COVER.crate, LANE_COVER.crate, 0, LANE_COVER.crate, yaw, 'wood')
      : slab(cx, cz, W.len, W.thick, 0, W.h, yaw, 'stone'));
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
    climbs: [vine(...pt(face), LOOK.roof, round(f.nx), round(f.nz)), chimney(...pt(far), LOOK.roof, round(-f.nx), round(-f.nz))],
  };
});

/** A 5 m loft south of each Egg Perch (Dusk's is north), a Vine up its face toward the Perch. */
const LOFT = { x0: 51, x1: 59, z0: -17, z1: -12, h: 5 } as const;
const lofts: BlockoutPrim[] = [-1, 1].map((sx) => block(...(sx > 0 ? [LOFT.x0, LOFT.x1] : [-LOFT.x1, -LOFT.x0]) as [number, number], LOFT.z0, LOFT.z1, 0, LOFT.h, 'stone'));
const loftVines = [-1, 1].map((sx) => vine(sx * PERCH.x, LOFT.z1, LOFT.h, 0, -1));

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

const HALF_PRIMS = [...groundHalf, ...base, ...hollowHalf, ...bandCover, ...laneCover, ...lookouts.map((o) => o.prim), ...lofts];
/** For keeping the open-ground grid out of the districts' buildings. */
const HALF_INDEX = indexPrims([...HALF_PRIMS, ...WORKS.part.prims, ...GARDENS.part.prims]);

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
    ...joinParts(WORKS.part, GARDENS.part, part({
      prims: HALF_PRIMS,
      climbs: [...lookouts.flatMap((o) => o.climbs), ...loftVines],
      nav: [
        v(-40, 0, -192), v(0, 0, -190), v(40, 0, -192), v(-24, 0, -210), v(24, 0, -210),
        v(-14, -10, -14), v(14, -10, -14), v(0, -10, -16),
        ...openGrid().filter((p) => standAt(HALF_INDEX, p.x, p.z, p.y + 0.5, NAV.nodeClearance) === 0),
        ...baseGrid,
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
      { type: 'shrine', lane: null, pos: v(-20, 0, BASE.shrineZ), yaw: 0 },
      { type: 'shrine', lane: null, pos: v(20, 0, BASE.shrineZ), yaw: 0 },
      ...LANES.flatMap((l) => {
        const g = l.path[0]!;
        return [-6, 6].map((dx) => ({ type: 'warden' as const, lane: l.id, pos: v(g.x + dx, 0, BASE.gateZ + 4), yaw: 0 }));
      }),
      ...towers,
    ],
  },
  centre: {
    ...part({
      prims: [...hollowCentre, ...bandCentre, ...WORKS.tops.dawn, ...WORKS.tops.dusk, ...GARDENS.tops.dawn, ...GARDENS.tops.dusk],
      nav: [v(0, -10, 0), v(-PERCH.x, PERCH.y, 0), v(PERCH.x, PERCH.y, 0), ...runeDeck, v(-30, 0, 0), v(30, 0, 0)],
    }),
    runeSpots: [at(-RUNE.rune, RUNE.y, 0, PI / 2), at(RUNE.rune, RUNE.y, 0, -PI / 2)],
    eggPerches: [at(-PERCH.x, PERCH.y, 0, PI / 2), at(PERCH.x, PERCH.y, 0, -PI / 2)],
    hollow: { centre: v(0, H.floor, 0), radius: H.r, floorY: H.floor },
  },
};
