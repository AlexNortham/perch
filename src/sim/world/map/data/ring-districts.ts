/**
 * The ring's four districts (D-LEVEL-019, ported from the planners' step plans in D-LEVEL-025). Each has its own
 * layout; none is a copy or an image of another, so they live in the map's `centre` and the nav graph is built over
 * the whole map (MapSpec.navWhole). The diagonal pairs match in camps by tier, vault kits, crates and heals: A (Dawn,
 * +x) and B (Dusk, −x) take the plain kit, C (Dawn, −x) and D (Dusk, +x) the rich one, so each flock owns one of each.
 *
 * The plans (ring-plans.ts) are joined roofed blocks of enterable buildings (every one with a door or a job), with
 * stairs inside, ropes indoors through hatches, vents with fixed landings, roof planks, yard walls, sight screens, hide
 * sheds and one farm area per district (the Orchard, the Granary, the Rookery, the Aviary: three camps and 24 crates at
 * normal pay, themed, no minimap marker, no special rules). This file only builds them; stalls, which the plans leave
 * out, go in the streets.
 */
import type { BlockoutPrim, InteractableAnchor, NestAnchor, PlayerTeam, ShopAnchor, Spring, ThicketAnchor, ThicketFamily, ThicketTier, Vec3 } from '../../../core/contracts';
import * as dmath from '../../../core/dmath';
import type { ClimbSpec, LinkSpec, Side, SpecPart } from './kit';
import { block, column, joinParts, part, ramp, slab, v, vine } from './kit';
import { gable, rect, ridgeHeight, shell, type Gap } from './interiors';
import { hide } from './jungle';
import { PLANS } from './ring-plans';
import { CLIMB_LANDING } from './traversal';

/** Ground height of the plateau the districts stand on (RING_Y.plateau). */
export const DISTRICT_Y = 10;
/** A crate's soul value (as every other crate). */
export const CRATE_VALUE = 0.19;
/** Stalls per kit, in the streets (the plans leave them out). */
export const STALLS = { plain: 2, rich: 3 } as const;
/**
 * The indoor tier-2 families (GDD §7.8), by the building the camp stands in: rats in the smaller rooms and toads (16 m
 * tongues) in the larger. Twins match by count: A and B 2 rats and 1 toad each, C and D 1 and 1, so each flock has 3
 * rats and 2 toads. C has one more indoor tier-2 camp than D, where D has one more outdoors, so C's Weigh House loft
 * (c-e3) stays weasels and each flock keeps 5 weasel camps in its districts. Unlisted camps default by tier.
 */
const FAMILY: Readonly<Record<string, ThicketFamily>> = {
  a1: 'rats', a8: 'rats', a4: 'toads', b5: 'rats', b7: 'rats', b1: 'toads',
  'c-g4': 'rats', 'c-e2': 'toads', 'd-t1': 'rats', 'd-nw2': 'toads',
};
/**
 * D-LEVEL-032: each district's Bell Feeder (GDD §7.14), [x, y, z, building id, storey]: in its vault, where the plans
 * list the vault kit's soul machines and the reference puts its melee machines. Not tied to the vault's camp. The
 * band's four (its vault arms) are in ring.ts.
 */
const FEEDERS: Readonly<Record<string, readonly (readonly [number, number, number, string, number])[]>> = {
  'district-a': [[75, 15, -50, 'a2n', 1]],
  'district-b': [[-110, 25, 92, 'b6', 3]],
  'district-c': [[-89, 25, -56, 'c-t1', 3]],
  'district-d': [[92, 10, 68, 'd-v1', 0]],
};
/**
 * D-LEVEL-032: three Lookouts per district (GDD §7.15), [x, y, z] on a roof (D-LEVEL-027 caps street sightlines at
 * 45 m): the district's 30 m tower and two roofs under or by the reference's high heal perches, rope tops and vent
 * landings. The band's two (the rune perch decks) are in ring.ts.
 */
const LOOKOUTS: Readonly<Record<string, readonly (readonly [number, number, number])[]>> = {
  'district-a': [[166, 30.4, -48], [170, 20.4, -97], [108, 25.4, -96]],
  'district-b': [[-110, 30.4, 90], [-112, 25.4, 64], [-146, 25.4, 118]],
  'district-c': [[-86, 30.4, -48], [-80, 20.4, -103], [-110, 25.4, -78]],
  'district-d': [[52, 30.4, 142], [68, 20.4, 141], [148, 25.4, 70]],
};

export type Rect4 = readonly [number, number, number, number];
type Face = Side;
/**
 * One building of a plan: footprint, floors (+10, +15, …), roof top, roof kind ('open' = a roof on posts, 'glass' = a
 * glasshouse gable of glass on iron ribs over a flat roof).
 */
export interface PlanBuilding {
  readonly id: string;
  readonly name: string;
  readonly job: string;
  readonly r: Rect4;
  readonly floors: readonly number[];
  readonly top: number;
  readonly roof: 'flat' | 'gable' | 'open' | 'glass';
  /** [face, storey, at, kind]: at is x on n/s faces, z on e/w. */
  /** face, storey, at, kind, and 'curtain' where an ivy curtain hangs in it (GDD §6.8; it stops a long sightline). */
  readonly gaps: readonly (readonly [Face, number, number, 'door' | 'loading', 'curtain'?])[];
  /** [x0, x1, z0, z1, storey, up]. */
  readonly stairs: readonly (readonly [number, number, number, number, number, Face])[];
  readonly balconies?: readonly (readonly [Face, number, number, number])[];
  /** [storey | 'roof', x0, x1, z0, z1]. */
  readonly holes?: readonly (readonly [number | 'roof', number, number, number, number])[];
  /** A 4 x 4 m hole in the ground floor's floor (the Den rope shaft rises through it; the middle carves the shaft). */
  readonly hatch?: Rect4;
}
export interface DistrictPlan {
  readonly id: string;
  readonly team: PlayerTeam;
  readonly name: string;
  readonly seed: readonly [number, number];
  readonly kit: keyof typeof STALLS;
  readonly bl: readonly PlanBuilding[];
  readonly farm: { readonly name: string; readonly poly: readonly (readonly [number, number])[] };
  /** [ax, az, bx, bz, height]: 0.6 m stone yard walls. */
  readonly walls: readonly (readonly [number, number, number, number, number])[];
  /** [x0, x1, z0, z1, height]: they block sight, not movement. */
  readonly screens: readonly (readonly [number, number, number, number, number])[];
  /** [x0, x1, z0, z1, top]: a deck on posts. */
  readonly canopies: readonly (readonly [number, number, number, number, number])[];
  /** [x, z, trunk r, trunk top, crown r, crown bottom, crown top]. */
  readonly trees: readonly (readonly [number, number, number, number, number, number, number])[];
  /** [x, z, r]: a stone floor disc (the threshing floor), ringed by a low kerb. */
  readonly discs: readonly (readonly [number, number, number])[];
  /** [x, z, outer radius, top, door face]: a round silo with a door (review 2 #8). */
  readonly silos: readonly (readonly [number, number, number, number, Face])[];
  /** [x0, x1, z0, z1]: a stack of grain sacks, two tiers (cover). */
  readonly sacks: readonly Rect4[];
  /** [x, z, top, to x, to z]: a loading crane: a post to top, its jib out to (to x, to z) with a load of sacks hanging. */
  readonly cranes: readonly (readonly [number, number, number, number, number])[];
  /** [x, y, z, tier, building id | null, storey, safe]. */
  readonly camps: readonly (readonly [number, number, number, number, string | null, number, boolean])[];
  /** [x, y, z, building id, storey]: tier-3 camps indoors. */
  readonly vaults: readonly (readonly [number, number, number, string, number])[];
  /** [x, y, z, building id | null, storey]: the vault kits' soul machines, as the plans list them. Not built: they wait
   * on the user's ruling (D-LEVEL-026); the vaults stay tier-3 camps. */
  readonly machines: readonly (readonly [number, number, number, string | null, number])[];
  readonly crates: readonly (readonly [number, number, number, 'twig' | 'woven' | 'keepsake'])[];
  readonly heals: readonly (readonly [number, number, number])[];
  /** [x0, x1, z0, z1, door face, door at]. */
  readonly hides: readonly (readonly [number, number, number, number, Face, number])[];
  /** [x, z, floor, roof, inX, inZ, building id]. */
  readonly ropes: readonly (readonly [number, number, number, number, number, number, string])[];
  /** [pad x, y, z, land x, y, z, apex y, radius]. */
  readonly vents: readonly (readonly [number, number, number, number, number, number, number, number])[];
  /** [ax, az, bx, bz, y, width]. */
  readonly planks: readonly (readonly [number, number, number, number, number, number])[];
  /** [x, z, floor, roof, inX, inZ]. */
  readonly ladders: readonly (readonly [number, number, number, number, number, number])[];
}

export type Footprint = (x: number, z: number) => boolean;
export interface District {
  readonly part: SpecPart;
  readonly shops: ShopAnchor[];
  readonly plan: DistrictPlan;
}

const WALL = { thick: 0.6 } as const;
const PLANK = 0.3;
const POST = 0.25;
/** Nav points over the open ground this far apart, and the clearance they keep from walls. */
const NAV = { step: 6, clear: 1.5 } as const;
/** The shells' floor and roof nav spacing (m): coarser than the kit's 7, for the ring's nav build budget (D-LEVEL-027). */
const NAV_GRID = 10;
/** Stall spots: depth in from the footprint's edge (m), clearance from solids, and the grid. */
const STALL = { depth: [8, 18], clear: 3, cell: 2 } as const;

const inside = ([x0, x1, z0, z1]: Rect4, x: number, z: number, e = 0) => x >= x0 - e && x <= x1 + e && z >= z0 - e && z <= z1 + e;

/** A straight run of solid between two points: a yawed box (local x along the run). */
function run(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, width: number, material: BlockoutPrim['material']): BlockoutPrim {
  const len = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2);
  return slab((ax + bx) / 2, (az + bz) / 2, len, width, y0, y1, dmath.atan2(-(bz - az) / len, (bx - ax) / len), material);
}

/** Review 2 #8: a silo's drum has 12 sides (12 or more reads round; the GDD §6.12 prim budget, D-LEVEL-028) and walls
 * this thick; its door is this tall. */
const SILO = { sides: 12, wall: 0.5, door: 2.8 } as const;
/** A grain sack stack's tiers (m): the lower, and the upper set in from its edges. */
const SACKS = { lower: 0.6, upper: 0.5, inset: 0.3 } as const;
/** A loading crane's post (square, m), and the hanging load's size (narrower than a hero: no one takes it for a ledge) and height over the ground. */
const CRANE = { post: 0.5, jib: 0.4, rope: 0.06, load: [0.7, 0.8], hang: 3.5 } as const;
/** The threshing floor's kerb: blocks round its edge (8, the prim budget, D-LEVEL-028), this high and wide (decoration). */
const KERB = { blocks: 8, h: 0.3, w: 0.4 } as const;
/** A glasshouse roof's iron ribs: about this far apart, this wide, standing this proud of the glass. */
const RIB = { every: 2.75, w: 0.16, proud: 0.1 } as const;
const FACE_ANGLE: Readonly<Record<Face, number>> = { e: 0, n: Math.PI / 2, w: Math.PI, s: (3 * Math.PI) / 2 };

/**
 * A ring of n wall blocks round (x, z) whose outer faces lie on radius r (their outer corners meet), from y0 to y1; the
 * blocks either side of angle `gap` start at `gapY` instead (a door under a lintel).
 */
function drum(x: number, z: number, r: number, n: number, thick: number, y0: number, y1: number, material: BlockoutPrim['material'], gap = 0, gapY = y0): BlockoutPrim[] {
  const step = (2 * Math.PI) / n;
  const half = r * dmath.tan(step / 2);
  const mid = r - thick / 2;
  return Array.from({ length: n }, (_, k) => {
    const a = gap + (k + 0.5) * step;
    const [c, s] = [dmath.cos(a), dmath.sin(a)];
    const [cx, cz] = [x + mid * c, z + mid * s];
    return run(cx + half * s, cz - half * c, cx - half * s, cz + half * c, k === 0 || k === n - 1 ? gapY : y0, y1, thick, material);
  });
}

/** A round silo (review 2 #8): a 12-sided stone drum with a door on `face`, under an iron cap. */
function silo([x, z, r, top, face]: DistrictPlan['silos'][number]): BlockoutPrim[] {
  return [
    ...drum(x, z, r, SILO.sides, SILO.wall, DISTRICT_Y, top, 'stone', FACE_ANGLE[face], DISTRICT_Y + SILO.door),
    column(x, z, r + 0.2, top, top + 0.4, 'metal'), column(x, z, r * 0.45, top + 0.4, top + 1.4, 'metal'),
  ];
}

/** A silo's nav: its middle and the step outside its door. */
function siloNav([x, z, r, , face]: DistrictPlan['silos'][number]): Vec3[] {
  const a = FACE_ANGLE[face];
  return [v(x, DISTRICT_Y, z), v(x + (r + NAV.clear) * dmath.cos(a), DISTRICT_Y, z + (r + NAV.clear) * dmath.sin(a))];
}

/** A loading crane (review 2 #8): a timber post, its jib and rope (decoration overhead), a load of sacks hanging. */
function crane([x, z, top, tx, tz]: DistrictPlan['cranes'][number]): BlockoutPrim[] {
  const deco = (p: BlockoutPrim): BlockoutPrim => ({ ...p, solid: false });
  const [lw, lh] = CRANE.load;
  const load = DISTRICT_Y + CRANE.hang;
  return [
    block(x - CRANE.post / 2, x + CRANE.post / 2, z - CRANE.post / 2, z + CRANE.post / 2, DISTRICT_Y, top, 'wood'),
    deco(run(x, z, tx, tz, top - CRANE.jib, top, CRANE.jib, 'wood')),
    deco(block(tx - CRANE.rope / 2, tx + CRANE.rope / 2, tz - CRANE.rope / 2, tz + CRANE.rope / 2, load + lh, top - CRANE.jib, 'wood')),
    deco(block(tx - lw / 2, tx + lw / 2, tz - lw / 2, tz + lw / 2, load, load + lh, 'canvas')),
  ];
}

/**
 * A glasshouse gable (review 2 #8): 30° glass over the rect from the eaves at h, as gable() pitches a roof, with iron
 * ribs, ridge and eaves (decoration on the glass, nothing collides with them).
 */
function glassRoof([x0, x1, z0, z1]: Rect4, h: number): BlockoutPrim[] {
  const r = rect(x0, x1, z0, z1);
  const glass = gable(r, h, 'gable').map((p): BlockoutPrim => ({ ...p, material: 'glass' }));
  const rise = ridgeHeight(r, h, 'gable') - h;
  // gable() ridges along the longer side; a runs along the ridge, c across it.
  const alongX = x1 - x0 > z1 - z0;
  const [a0, a1, c0, c1] = alongX ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const cm = (c0 + c1) / 2;
  const n = Math.round((a1 - a0) / RIB.every);
  const [y0, y1] = [h + RIB.proud, h + rise + RIB.proud];
  const ribs = Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n).flatMap((a) => {
    const [b0, b1] = [Math.max(a0, a - RIB.w / 2), Math.min(a1, a + RIB.w / 2)];
    return alongX
      ? [ramp(b0, b1, c0, cm, y0, y1, 'n', 'metal'), ramp(b0, b1, cm, c1, y0, y1, 's', 'metal')]
      : [ramp(c0, cm, b0, b1, y0, y1, 'e', 'metal'), ramp(cm, c1, b0, b1, y0, y1, 'w', 'metal')];
  });
  const beam = (c: number, b0: number, b1: number) => (alongX ? block(a0, a1, c - RIB.w, c + RIB.w, b0, b1, 'metal') : block(c - RIB.w, c + RIB.w, a0, a1, b0, b1, 'metal'));
  const iron = [...ribs, beam(cm, h + rise, h + rise + 2 * RIB.proud), beam(c0, h - RIB.proud, h + RIB.proud), beam(c1, h - RIB.proud, h + RIB.proud)];
  return [...glass, ...iron.map((p): BlockoutPrim => ({ ...p, solid: false }))];
}

function building(b: PlanBuilding, zone: string): SpecPart {
  const [x0, x1, z0, z1] = b.r;
  if (b.roof === 'open') {
    // A roof on posts: a covered way, open on every side.
    const posts = [[x0 + POST, z0 + POST], [x1 - POST, z0 + POST], [x0 + POST, z1 - POST], [x1 - POST, z1 - POST]]
      .map(([x, z]) => column(x!, z!, POST, DISTRICT_Y, b.top - 0.4, 'wood'));
    return part({ prims: [block(x0, x1, z0, z1, b.top - 0.4, b.top, 'roof'), ...posts] });
  }
  const gaps: Gap[] = b.gaps.map(([face, storey, at, kind, curtain]) => ({ face, storey, at, kind, ...(curtain ? { curtain: true } : {}) }));
  // A glasshouse is a flat-roofed shell, no parapet, under its glass gable (the glass stays out of the shell's dressing).
  const glass = b.roof === 'glass';
  const body = shell({
    id: b.id, archetype: b.name, zone, style: 'market-stone', material: 'stone', x0, x1, z0, z1,
    navGrid: NAV_GRID,
    floors: b.floors, top: b.top, roof: glass ? 'flat' : b.roof, ...(glass ? { parapet: [] } : {}), gaps,
    stairs: b.stairs.map(([a0, a1, c0, c1, storey, up]) => ({ r: rect(a0, a1, c0, c1), storey, up })),
    balconies: (b.balconies ?? []).map(([face, storey, from, to]) => ({ face, storey, from, to })),
    holes: (b.holes ?? []).map(([storey, a0, a1, c0, c1]) => ({ storey, r: rect(a0, a1, c0, c1), kind: 'hatch' as const })),
  });
  return glass ? joinParts(body, part({ prims: glassRoof(b.r, b.top) })) : body;
}

/** Open ground spots on a grid, each with its depth in from the footprint's edge, clear of solids. */
function openGround(inFoot: Footprint, area: Rect4, solids: readonly Rect4[]): { x: number; z: number; depth: number }[] {
  const c = STALL.cell;
  const [ax0, ax1, az0, az1] = [area[0] - 20, area[1] + 20, area[2] - 20, area[3] + 20];
  const nx = Math.floor((ax1 - ax0) / c) + 1;
  const nz = Math.floor((az1 - az0) / c) + 1;
  const depth = new Array<number>(nx * nz).fill(Infinity);
  const queue: number[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!inFoot(ax0 + i * c, az0 + j * c)) { depth[i * nz + j] = 0; queue.push(i * nz + j); }
  for (let k = 0; k < queue.length; k++) {
    const at = queue[k]!;
    const i = Math.floor(at / nz);
    const j = at % nz;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
      if (a < 0 || b < 0 || a >= nx || b >= nz || depth[a * nz + b]! <= depth[at]! + 1) continue;
      depth[a * nz + b] = depth[at]! + 1;
      queue.push(a * nz + b);
    }
  }
  const out: { x: number; z: number; depth: number }[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = ax0 + i * c;
      const z = az0 + j * c;
      const dep = depth[i * nz + j]! * c;
      if (dep === 0 || solids.some((s) => inside(s, x, z, STALL.clear))) continue;
      out.push({ x, z, depth: dep });
    }
  }
  return out;
}
/** Take `n` spots, each as far as can be from those already taken (and from `fixed`). */
function spread(spots: readonly { x: number; z: number }[], n: number, fixed: readonly (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = [];
  const far = spots.map((s) => fixed.reduce((m, [x, z]) => Math.min(m, (s.x - x) ** 2 + (s.z - z) ** 2), Infinity));
  for (let k = 0; k < n && spots.length > 0; k++) {
    let best = 0;
    for (let i = 1; i < spots.length; i++) if (far[i]! > far[best]!) best = i;
    const s = spots[best]!;
    out.push([s.x, s.z]);
    spots.forEach((o, i) => { far[i] = Math.min(far[i]!, (o.x - s.x) ** 2 + (o.z - s.z) ** 2); });
  }
  return out;
}
/** Convex hull, counter-clockwise seen from above: Andrew's monotone chain. */
function hull(points: readonly [number, number][]): [number, number][] {
  const ps = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(ps), ...half([...ps].reverse())];
}

/** Everything that stands on a district's ground (buildings, hides, walls, screens, canopies, trees, silos, sacks, crane posts), as rects. */
export function solidsOf(p: DistrictPlan): Rect4[] {
  return [
    ...p.bl.map((b) => b.r), ...p.hides.map(([x0, x1, z0, z1]): Rect4 => [x0, x1, z0, z1]),
    ...p.walls.map(([ax, az, bx, bz]): Rect4 => [Math.min(ax, bx) - WALL.thick / 2, Math.max(ax, bx) + WALL.thick / 2, Math.min(az, bz) - WALL.thick / 2, Math.max(az, bz) + WALL.thick / 2]),
    ...p.screens.map(([x0, x1, z0, z1]): Rect4 => [x0, x1, z0, z1]), ...p.canopies.map(([x0, x1, z0, z1]): Rect4 => [x0, x1, z0, z1]),
    ...p.trees.map(([x, z, tr]): Rect4 => [x - tr, x + tr, z - tr, z + tr]),
    ...p.silos.map(([x, z, r]): Rect4 => [x - r, x + r, z - r, z + r]), ...p.sacks,
    ...p.cranes.map(([x, z]): Rect4 => [x - CRANE.post / 2, x + CRANE.post / 2, z - CRANE.post / 2, z + CRANE.post / 2]),
  ];
}

export function district(p: DistrictPlan, inFoot: Footprint): District {
  const zone = p.id;
  // Building indices count the shells only (a roof on posts is no building).
  const shells = p.bl.filter((b) => b.roof !== 'open');
  const index = new Map(shells.map((b, i) => [b.id, i]));
  const at = (id: string | null) => (id === null ? undefined : index.get(id));
  const thickets: ThicketAnchor[] = [
    ...p.camps.map(([x, y, z, tier, id, storey, safe]) => {
      const building = at(id);
      const family = id === null ? undefined : FAMILY[id];
      return { pos: v(x, y, z), yaw: 0, tier: tier as ThicketTier, ...(family ? { family } : {}), ...(building === undefined ? {} : { building, storey }), ...(safe ? { safe } : {}) };
    }),
    ...p.vaults.map(([x, y, z, id, storey]) => ({ pos: v(x, y, z), yaw: 0, tier: 3 as const, building: index.get(id)!, storey })),
  ];
  // Crates indoors take their building and storey (the floor they stand on).
  const crates: NestAnchor[] = p.crates.map(([x, y, z, variant]) => {
    const i = shells.findIndex((b) => inside(b.r, x, z, -0.01) && y < b.top - 1);
    const storey = i < 0 ? -1 : shells[i]!.floors.findIndex((f) => Math.abs(f - y) < 0.3);
    return { pos: v(x, y, z), yaw: 0, variant, ...(i >= 0 && storey >= 0 ? { building: i, storey } : {}) };
  });
  const interactables: InteractableAnchor[] = [
    ...p.heals.map(([x, y, z]): InteractableAnchor => ({ kind: 'berry', pos: v(x, y, z), yaw: 0 })),
    ...(FEEDERS[p.id] ?? []).map(([x, y, z, id, storey]): InteractableAnchor => ({ kind: 'feeder', pos: v(x, y, z), yaw: 0, building: index.get(id)!, storey })),
    ...(LOOKOUTS[p.id] ?? []).map(([x, y, z]): InteractableAnchor => ({ kind: 'lookout', pos: v(x, y, z), yaw: 0 })),
  ];
  const springs: Spring[] = p.vents.map(([px, py, pz, lx, ly, lz, apexY, radius]) => ({ pad: v(px, py, pz), radius, land: v(lx, ly, lz), apexY }));
  const climbs: ClimbSpec[] = [
    ...p.ropes.map(([x, z, floor, roof, inX, inZ]) => vine(x, z, roof, inX, inZ, floor)),
    ...p.ladders.map(([x, z, floor, roof, inX, inZ]): ClimbSpec => ({ kind: 'ladder', x, z, floor, roof, inX, inZ })),
  ];
  // An indoor rope passes hatches in the floors between its foot and the roof: bots get on and off at each (D-LEVEL-027),
  // by a rope link between the floor beside one hatch and the floor beside the next, both ways (the climb itself links
  // foot and top; each link costs the nav build a scan of every node, so a rope with no floor between gets none).
  const ropeStops = p.ropes.map(([x, z, floor, roof, inX, inZ, id]) => {
    const floors = p.bl.find((q) => q.id === id)?.floors ?? [];
    return [floor, ...floors.filter((f) => f > floor + 0.1 && f < roof - 0.1), roof].map((y) => v(x + inX * CLIMB_LANDING, y, z + inZ * CLIMB_LANDING));
  });
  const ropeLinks: LinkSpec[] = ropeStops.filter((st) => st.length > 2).flatMap((st) => st.slice(1).flatMap((to, k) => [{ from: st[k]!, to, kind: 'vine' as const }, { from: to, to: st[k]!, kind: 'vine' as const }]));
  const prims: BlockoutPrim[] = [
    // Each run reaches half its thickness past its ends, so the joints of a wall's corners close (they left slits).
    ...p.walls.map(([ax, az, bx, bz, h]) => {
      const len = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2);
      const [ux, uz] = [((bx - ax) / len) * (WALL.thick / 2), ((bz - az) / len) * (WALL.thick / 2)];
      return run(ax - ux, az - uz, bx + ux, bz + uz, DISTRICT_Y, DISTRICT_Y + h, WALL.thick, 'stone');
    }),
    ...p.screens.map(([x0, x1, z0, z1, h]): BlockoutPrim => ({ ...block(x0, x1, z0, z1, DISTRICT_Y, DISTRICT_Y + h, 'wood'), blocks: 'sight' })),
    ...p.canopies.flatMap(([x0, x1, z0, z1, top]) => [block(x0, x1, z0, z1, top - 0.3, top, 'wood'),
      ...[[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => column(x! + (x === x0 ? POST : -POST), z! + (z === z0 ? POST : -POST), POST, DISTRICT_Y, top - 0.3, 'wood'))]),
    // Trunks only: the renderer crowns a bare trunk (the GDD §6.12 prim budget, D-LEVEL-027; the plans' crown sizes go unused).
    ...p.trees.map(([x, z, tr, ttop]) => column(x, z, tr, DISTRICT_Y, ttop, 'trunk')),
    ...p.discs.flatMap(([x, z, rad]) => [column(x, z, rad, DISTRICT_Y - 0.2, DISTRICT_Y + 0.1, 'stone'),
      ...drum(x, z, rad, KERB.blocks, KERB.w, DISTRICT_Y + 0.1, DISTRICT_Y + 0.1 + KERB.h, 'stone').map((q): BlockoutPrim => ({ ...q, solid: false }))]),
    ...p.silos.flatMap(silo),
    ...p.sacks.flatMap(([x0, x1, z0, z1]) => [block(x0, x1, z0, z1, DISTRICT_Y, DISTRICT_Y + SACKS.lower, 'canvas'),
      block(x0 + SACKS.inset, x1 - SACKS.inset, z0 + SACKS.inset, z1 - SACKS.inset, DISTRICT_Y + SACKS.lower, DISTRICT_Y + SACKS.lower + SACKS.upper, 'canvas')]),
    ...p.cranes.flatMap(crane),
    ...p.planks.map(([ax, az, bx, bz, y, w]) => run(ax, az, bx, bz, y - PLANK, y, w, 'wood')),
  ];
  const solids = solidsOf(p);
  const xs = p.bl.flatMap((b) => [b.r[0], b.r[1]]);
  const zs = p.bl.flatMap((b) => [b.r[2], b.r[3]]);
  const area: Rect4 = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const open = openGround(inFoot, area, solids);
  // Nav points over the open ground (the map's lattice falls inside buildings); the vents' pads and landings.
  const nav: Vec3[] = [
    ...open.filter((s) => s.x % NAV.step === 0 && s.z % NAV.step === 0 && solids.every((q) => !inside(q, s.x, s.z, NAV.clear))).map((s) => v(s.x, DISTRICT_Y, s.z)),
    ...springs.flatMap((s) => [s.pad, s.land]),
    ...p.silos.flatMap(siloNav),
  ];
  const taken: [number, number][] = [...p.camps.map(([x, , z]): [number, number] => [x, z]), ...p.vents.map(([x, , z]): [number, number] => [x, z]), ...p.heals.map(([x, , z]): [number, number] => [x, z])];
  const stalls = spread(open.filter((s) => s.depth >= STALL.depth[0] && s.depth <= STALL.depth[1]), STALLS[p.kit], taken);
  const outline: Vec3[] = hull(solids.flatMap(([a0, a1, b0, b1]): [number, number][] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]])).map(([x, z]) => v(x, DISTRICT_Y, z));
  // Nav points halfway up each stair and on the floor beside its foot, on the room side (with the coarse floor grid, a
  // node past the flight's head on the floor below passed for a way round it, and a roof-grid node on it swallowed its
  // head: the floor above went unreached).
  const flights = shells.flatMap((b) => b.stairs.flatMap(([a0, a1, c0, c1, storey, up]) => {
    const y0 = b.floors[storey]!;
    const mid = v((a0 + a1) / 2, (y0 + (b.floors[storey + 1] ?? b.top)) / 2 + 0.3, (c0 + c1) / 2);
    const [x0, x1, z0, z1] = b.r;
    const side = up === 'e' || up === 'w'
      ? v(up === 'e' ? a0 + 1 : a1 - 1, y0, c0 - z0 <= z1 - c1 ? c1 + 1.2 : c0 - 1.2)
      : v(a0 - x0 <= x1 - a1 ? a1 + 1.2 : a0 - 1.2, y0, up === 'n' ? c0 + 1 : c1 - 1);
    return [mid, side];
  }));
  const own = part({ prims, nav: [...nav, ...flights, ...ropeStops.flatMap((st) => st.slice(1, -1))], links: ropeLinks, thickets, nests: crates, interactables, springs, climbs, jungle: [{ id: zone, half: p.team, outline, paths: [] }] });
  const sheds = p.hides.map(([x0, x1, z0, z1, face, door], k) => {
    const long = z1 - z0 > x1 - x0;
    return hide(`${p.id}-hide-${k}`, zone, rect(x0, x1, z0, z1), { face, at: door }, long ? { face: 'n', at: (x0 + x1) / 2, w: 2 } : { face: 'e', at: (z0 + z1) / 2, w: 2 }, DISTRICT_Y);
  });
  return {
    // Its own records first: their building indices count from the plan's first building; the hides come last.
    part: joinParts(own, ...shells.map((b) => building(b, zone)), ...p.bl.filter((b) => b.roof === 'open').map((b) => building(b, zone)), ...sheds),
    shops: stalls.map(([x, z]) => ({ kind: 'stall', team: p.team, pos: v(x, DISTRICT_Y, z), yaw: 0, radius: 5 })),
    plan: p,
  };
}

export const DISTRICTS: readonly DistrictPlan[] = PLANS;
