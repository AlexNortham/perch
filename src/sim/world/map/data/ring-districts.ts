/**
 * The ring's four districts (D-LEVEL-019, phase 2). Each has its own layout; none is a copy or an image of another, so
 * they live in the map's `centre` and the nav graph is built over the whole map (MapSpec.navWhole). The two diagonal
 * pairs share a kit (study §§7, 9; 11a): A (Dawn, +x) and B (Dusk, −x) take the plain kit, C (Dawn, −x) and D (Dusk,
 * +x) the rich one, so each flock owns one of each and the partners match exactly in camps by tier, crates, vents,
 * shops and pickups.
 *
 * Every building is enterable with at least two doors on different faces, so it is a shortcut as well as cover;
 * upper storeys have stairs inside, and roofs are reached by Vines (ropes) or Bough Springs (vents), some by nothing
 * else. The only solid masses are one route wall (W, closing a lane edge between two entries) and one sightline block
 * (S, hiding camps from a lane) per district.
 */
import type { InteractableAnchor, NestAnchor, PlayerTeam, ShopAnchor, Spring, ThicketAnchor, ThicketTier, Vec3 } from '../../../core/contracts';
import type { Side, SpecPart } from './kit';
import { block, joinParts, part, v, vine } from './kit';
import { innerRect, rect, shell, type Gap, type Stair } from './interiors';

/** Ground height of the plateau the districts stand on (RING_Y.plateau). */
export const DISTRICT_Y = 10;
/** Storey height, the stairs' run (5 m over 8 m, 32°) and width, and the roof slab. */
const STOREY = 5;
const STAIR = { run: 8, width: 2.4, inset: 2 } as const;
const ROOF = 0.4;
/** Solid masses rise this far above the plateau (study §8: 40 m and more; ours stay under the wall's top). */
const MASS_H = 36;
const VENT = { radius: 1.5, over: 4 } as const;

/** The two kits (study §9): camps by tier (vaults are tier-3 camps indoors), shops, vents, ropes, pickups, crates. */
export const KITS = {
  plain: { camps: { 1: 1, 2: 8, 3: 2 }, vaults: 2, shops: 2, vents: 3, ropes: 5, berries: 5, crates: 120 },
  rich: { camps: { 1: 1, 2: 5, 3: 4 }, vaults: 4, shops: 3, vents: 6, ropes: 3, berries: 5, crates: 120 },
} as const;
/**
 * One crate in this many is a woven (tough) nest (study §7: about 15 to 20 tough to 100 wood); three per district hold
 * a keepsake (the old map's twelve).
 */
const WOVEN_EVERY = 6;
const KEEPSAKE = { every: 40, at: 39 } as const;
/**
 * The ring has about five times the old map's crates (480 to 92), so each drops this fraction of the usual sprig: the
 * map's total crate value stays about where it was (D-LEVEL-019).
 */
export const CRATE_VALUE = 0.19;
/** Crates stand this far inside walls and outside them, this far apart, and keep this clear of doors and stairs. */
const CRATE = { inset: 1.2, out: 1.4, step: 3, clear: 3 } as const;

type Rect4 = readonly [number, number, number, number];
export interface HallSpec {
  readonly id: string;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  readonly storeys: 1 | 2 | 3;
  /** Ground-floor doors (4 m loading doors): the face and the centre along it. */
  readonly doors: readonly (readonly [Side, number])[];
  /** Vines up outside walls to the roof: the face and the point along it. */
  readonly ropes: readonly (readonly [Side, number])[];
  /** Rows along x have their doors on the n and s faces, rows along z on e and w. */
  readonly rows: 'x' | 'z';
  readonly archetype: string;
}
/** A camp: outdoors unless `inside` (a vault in whichever hall covers the spot). */
interface CampSpec { readonly x: number; readonly z: number; readonly tier: ThicketTier; readonly inside?: true }
/**
 * A district is a street grid filled with terraced halls (study §6: streets lined by buildings, plazas, alleys). Streets
 * run along x at the given z and along z at the given x ([centre, width]); each block between them is filled with rows
 * of halls (frontage along `rows`, rows deeper than `depth` split by an alley), side by side with an alley between,
 * wherever the district's footprint takes them and clear of its plazas, masses and outdoor anchors.
 */
export interface DistrictSpec {
  readonly id: string;
  readonly team: PlayerTeam;
  readonly kit: keyof typeof KITS;
  /** A point inside the district: its footprint is flood-filled from here. */
  readonly seed: readonly [number, number];
  /** The area the grid fills: [x0, x1, z0, z1]. */
  readonly area: Rect4;
  readonly rows: 'x' | 'z';
  readonly zStreets: readonly (readonly [number, number])[];
  readonly xStreets: readonly (readonly [number, number])[];
  /** Hall frontages and storeys, taken in turn. */
  readonly widths: readonly number[];
  readonly storeys: readonly (1 | 2 | 3)[];
  /** Row depth before a block splits, and the alleys' width. */
  readonly depth: number;
  readonly alley: number;
  readonly plazas: readonly Rect4[];
  /** Route wall and sightline block: [x0, x1, z0, z1]. */
  readonly wall: Rect4;
  readonly sight: Rect4;
  readonly camps: readonly CampSpec[];
  readonly shops: readonly (readonly [number, number])[];
  /** Vent pads: each lands on the roof of the nearest multi-storey hall. */
  readonly vents: readonly (readonly [number, number])[];
  readonly berries: readonly (readonly [number, number])[];
}
/** Whether a point is in the district's footprint (clear of lanes and bases, on its plateau). */
export type Footprint = (x: number, z: number) => boolean;

/** Halls: narrowest frontage, the frontage and depth a stair needs, how far clear of reserved ground, sample step. */
const HALL = { minW: 8, stairW: 10, stairD: 12, clear: 2, sample: 2, edge: 0 } as const;
const ARCHETYPES = { 1: ['market hall', 'warehouse', 'workshop'], 2: ['townhouse', 'chandlery'], 3: ['counting house'] } as const;

const OUT: Record<Side, readonly [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };
const top = (h: HallSpec) => DISTRICT_Y + h.storeys * STOREY + ROOF;
/** A point on a face's outside, `along` its axis (x on n/s faces, z on e/w faces), `off` metres out. */
function onFace(h: HallSpec, face: Side, along: number, off: number): [number, number] {
  const [ox, oz] = OUT[face]!;
  const x = face === 'e' ? h.x1 : face === 'w' ? h.x0 : along;
  const z = face === 'n' ? h.z1 : face === 's' ? h.z0 : along;
  return [x + ox * off, z + oz * off];
}
/** Stairs run along the walls without doors: storey 0 one way, storey 1 back along the opposite wall. */
function stairsOf(h: HallSpec): Stair[] {
  return Array.from({ length: h.storeys - 1 }, (_, k) => {
    const first = k % 2 === 0;
    if (h.rows === 'x') {
      const x0 = first ? h.x0 + 0.5 : h.x1 - 0.5 - STAIR.width;
      const z0 = first ? h.z0 + STAIR.inset : h.z1 - STAIR.inset - STAIR.run;
      return { r: rect(x0, x0 + STAIR.width, z0, z0 + STAIR.run), storey: k, up: first ? 'n' as const : 's' as const };
    }
    const z0 = first ? h.z0 + 0.5 : h.z1 - 0.5 - STAIR.width;
    const x0 = first ? h.x0 + STAIR.inset : h.x1 - STAIR.inset - STAIR.run;
    return { r: rect(x0, x0 + STAIR.run, z0, z0 + STAIR.width), storey: k, up: first ? 'e' as const : 'w' as const };
  });
}

function hall(h: HallSpec, zone: string): SpecPart {
  const gaps: Gap[] = h.doors.map(([face, at]) => ({ face, storey: 0, at, kind: 'loading' }));
  const building = shell({
    id: h.id, archetype: h.archetype, zone, style: 'market-stone', material: 'stone',
    x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, floors: Array.from({ length: h.storeys }, (_, k) => DISTRICT_Y + k * STOREY),
    top: top(h), roof: 'flat', gaps, stairs: stairsOf(h),
  });
  const climbs = h.ropes.map(([face, along]) => {
    const [x, z] = onFace(h, face, along, 0);
    const [ox, oz] = OUT[face]!;
    return vine(x, z, top(h), -ox, -oz, DISTRICT_Y);
  });
  return climbs.length > 0 ? joinParts(building, part({ climbs })) : building;
}

/** The gaps between street edges across [lo, hi]: the bands the blocks fill. */
function bands(lo: number, hi: number, streets: readonly (readonly [number, number])[]): [number, number][] {
  const cuts = [...streets].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let at = lo;
  for (const [c, w] of cuts) {
    if (c - w / 2 > at) out.push([at, Math.min(hi, c - w / 2)]);
    at = Math.max(at, c + w / 2);
  }
  if (hi > at) out.push([at, hi]);
  return out;
}

/** Lay the district's halls: rows of terraced halls in every block, each as wide as its turn allows and the ground takes. */
function layHalls(d: DistrictSpec, inFoot: Footprint): HallSpec[] {
  const reserved: Rect4[] = [
    ...d.plazas, d.wall, d.sight,
    ...[...d.camps.filter((c) => !c.inside).map((c) => [c.x, c.z] as const), ...d.shops, ...d.vents, ...d.berries]
      .map(([x, z]): Rect4 => [x, x, z, z]),
  ];
  const free = (x0: number, x1: number, z0: number, z1: number) =>
    reserved.every(([a0, a1, b0, b1]) => x1 + HALL.clear <= a0 || x0 - HALL.clear >= a1 || z1 + HALL.clear <= b0 || z0 - HALL.clear >= b1);
  const fits = (x0: number, x1: number, z0: number, z1: number) => {
    for (let x = x0 - HALL.edge; x <= x1 + HALL.edge + 1e-9; x += HALL.sample) {
      for (let z = z0 - HALL.edge; z <= z1 + HALL.edge + 1e-9; z += HALL.sample) if (!inFoot(x, z)) return false;
      if (!inFoot(x, z1 + HALL.edge)) return false;
    }
    for (let z = z0 - HALL.edge; z <= z1 + HALL.edge; z += HALL.sample) if (!inFoot(x1 + HALL.edge, z)) return false;
    return inFoot(x1 + HALL.edge, z1 + HALL.edge);
  };
  const [ax0, ax1, az0, az1] = d.area;
  const along = d.rows === 'x' ? bands(ax0, ax1, d.xStreets) : bands(az0, az1, d.zStreets);
  const across = d.rows === 'x' ? bands(az0, az1, d.zStreets) : bands(ax0, ax1, d.xStreets);
  const halls: HallSpec[] = [];
  let turn = 0;
  for (const [v0, v1] of across) {
    const n = Math.max(1, Math.round((v1 - v0 + d.alley) / (d.depth + d.alley)));
    const deep = (v1 - v0 - (n - 1) * d.alley) / n;
    if (deep < HALL.minW) continue;
    for (let r = 0; r < n; r++) {
      const r0 = v0 + r * (deep + d.alley);
      const r1 = r0 + deep;
      // Full depth first; a row cut by the footprint's edge gives up depth from one side or the other.
      const depths: [number, number][] = [[r0, r1]];
      for (let dd = deep - HALL.sample; dd >= HALL.minW; dd -= HALL.sample) depths.push([r0, r0 + dd], [r1 - dd, r1]);
      for (const [u0, u1] of along) {
        let u = u0;
        while (u1 - u >= HALL.minW) {
          let w = Math.min(d.widths[turn % d.widths.length]!, u1 - u);
          // A sliver too narrow for a hall joins this one.
          if (u1 - u - w < HALL.minW + d.alley) w = u1 - u;
          let placed = 0;
          for (; w >= HALL.minW && !placed; w -= HALL.sample) {
            for (const [a0, a1] of depths) {
              const [x0, x1, z0, z1] = d.rows === 'x' ? [u, u + w, a0, a1] : [a0, a1, u, u + w];
              if (!free(x0, x1, z0, z1) || !fits(x0, x1, z0, z1)) continue;
              const storeys = w >= HALL.stairW && a1 - a0 >= HALL.stairD ? d.storeys[turn % d.storeys.length]! : 1;
              const mid = u + w / 2;
              const doors: [Side, number][] = d.rows === 'x' ? [['s', mid], ['n', mid]] : [['w', mid], ['e', mid]];
              const names = ARCHETYPES[storeys];
              halls.push({ id: `${d.id}-${halls.length}`, x0, x1, z0, z1, storeys, doors, ropes: [], rows: d.rows,
                archetype: names[halls.length % names.length]! });
              placed = w;
              break;
            }
          }
          if (placed) {
            u += placed + d.alley;
            turn++;
          } else u += HALL.sample;
        }
      }
    }
  }
  // Ropes up the tallest halls, one each, beside the corner of the first door's face.
  const tall = [...halls.keys()].filter((i) => halls[i]!.storeys > 1).sort((a, b) => halls[b]!.storeys - halls[a]!.storeys || a - b);
  for (const i of tall.slice(0, KITS[d.kit].ropes)) {
    const h = halls[i]!;
    halls[i] = { ...h, ropes: [h.rows === 'x' ? ['s', h.x0 + 1.5] : ['w', h.z0 + 1.5]] };
  }
  return halls;
}

/** Crate spots for a hall: along each storey's inside walls and round its outside, clear of doors and stairs. */
function crateSpots(h: HallSpec, index: number): NestAnchor[] {
  const inner = innerRect(h);
  const doors = h.doors.map(([face, at]) => onFace(h, face, at, 0));
  const stairs = stairsOf(h).map((s) => s.r);
  const clear = (x: number, z: number) =>
    doors.every(([dx, dz]) => (dx - x) ** 2 + (dz - z) ** 2 > (CRATE.clear + 2) ** 2)
    && stairs.every((r) => x < r.x0 - CRATE.clear || x > r.x1 + CRATE.clear || z < r.z0 - CRATE.clear || z > r.z1 + CRATE.clear);
  const ring = (x0: number, x1: number, z0: number, z1: number) => {
    const out: [number, number][] = [];
    for (let x = x0; x <= x1; x += CRATE.step) out.push([x, z0], [x, z1]);
    for (let z = z0 + CRATE.step; z < z1; z += CRATE.step) out.push([x0, z], [x1, z]);
    return out;
  };
  const inside = Array.from({ length: h.storeys }, (_, k) =>
    ring(inner.x0 + CRATE.inset, inner.x1 - CRATE.inset, inner.z0 + CRATE.inset, inner.z1 - CRATE.inset)
      .filter(([x, z]) => clear(x, z))
      .map(([x, z]) => ({ pos: v(x, DISTRICT_Y + k * STOREY, z), yaw: 0, building: index, storey: k })));
  const outside = ring(h.x0 - CRATE.out, h.x1 + CRATE.out, h.z0 - CRATE.out, h.z1 + CRATE.out)
    .filter(([x, z]) => clear(x, z))
    .map(([x, z]) => ({ pos: v(x, DISTRICT_Y, z), yaw: 0 }));
  return [...inside.flat(), ...outside];
}

/** Take `n` from several lists in turn, so every building gets its share. */
function deal<T>(lists: readonly (readonly T[])[], n: number): T[] {
  const out: T[] = [];
  for (let i = 0; out.length < n && lists.some((l) => i < l.length); i++) for (const l of lists) if (out.length < n && i < l.length) out.push(l[i]!);
  return out;
}

export interface District {
  readonly part: SpecPart;
  readonly shops: ShopAnchor[];
  readonly halls: readonly HallSpec[];
  /** The two solid masses, for tests: route wall then sightline block. */
  readonly masses: readonly Rect4[];
}

export function district(d: DistrictSpec, inFoot: Footprint): District {
  const kit = KITS[d.kit];
  const spec = layHalls(d, inFoot);
  const halls = spec.map((h) => hall(h, d.id));
  const within = (x: number, z: number) => spec.findIndex((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
  const camps: ThicketAnchor[] = d.camps.map((c) => {
    const i = c.inside ? within(c.x, c.z) : -1;
    if (c.inside && i < 0) throw new Error(`${d.id}: no hall covers the vault at ${c.x}, ${c.z}`);
    return { pos: v(c.x, DISTRICT_Y, c.z), yaw: 0, tier: c.tier, ...(i >= 0 ? { building: i, storey: 0 } : {}) };
  });
  const tall = spec.filter((h) => h.storeys > 1);
  const springs: Spring[] = d.vents.map(([x, z]) => {
    const dist = (h: HallSpec) => (x - (h.x0 + h.x1) / 2) ** 2 + (z - (h.z0 + h.z1) / 2) ** 2;
    const h = tall.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    return { pad: v(x, DISTRICT_Y, z), radius: VENT.radius, land: v((h.x0 + h.x1) / 2, top(h), (h.z0 + h.z1) / 2), apexY: top(h) + VENT.over };
  });
  const crates = deal(spec.map(crateSpots), kit.crates).map((n, i) => ({ ...n, variant: i % KEEPSAKE.every === KEEPSAKE.at ? 'keepsake' as const : i % WOVEN_EVERY === 0 ? 'woven' as const : 'twig' as const }));
  const berries: InteractableAnchor[] = d.berries.map(([x, z]) => ({ kind: 'berry', pos: v(x, DISTRICT_Y, z), yaw: 0 }));
  const mass = ([x0, x1, z0, z1]: Rect4) => block(x0, x1, z0, z1, DISTRICT_Y - 1, DISTRICT_Y + MASS_H, 'brick');
  const [x0, x1, z0, z1] = d.area;
  // Counter-clockwise seen from above (x east, z north).
  const outline: Vec3[] = [v(x0, DISTRICT_Y, z0), v(x1, DISTRICT_Y, z0), v(x1, DISTRICT_Y, z1), v(x0, DISTRICT_Y, z1)];
  const own = part({
    prims: [mass(d.wall), mass(d.sight)],
    nav: [...springs.flatMap((s) => [s.pad, s.land])],
    thickets: camps,
    nests: crates,
    interactables: berries,
    springs,
    jungle: [{ id: d.id, half: d.team, outline, paths: [] }],
  });
  return {
    // Its own records first: their building indices (vault camps, indoor crates) then count from its first hall.
    part: joinParts(own, ...halls),
    shops: d.shops.map(([x, z]) => ({ kind: 'stall', team: d.team, pos: v(x, DISTRICT_Y, z), yaw: 0, radius: 5 })),
    halls: spec,
    masses: [d.wall, d.sight],
  };
}

const t = (x: number, z: number, tier: ThicketTier, inside?: true): CampSpec => (inside ? { x, z, tier, inside } : { x, z, tier });
void t;

/** A (Dawn, +x): plain. East-west terraces on a square grid; the main street meets the skybridge stairs. */
const A: DistrictSpec = {
  id: 'district-a', team: 'dawn', kit: 'plain', seed: [90, -60], area: [12, 170, -150, -30], rows: 'x',
  zStreets: [[-64, 7], [-100, 7]], xStreets: [[84, 7], [108, 8]],
  widths: [16, 12, 20, 14, 18], storeys: [2, 1, 3, 1, 2], depth: 16, alley: 3,
  plazas: [[40, 58, -100, -84], [118, 140, -122, -106]],
  wall: [44, 49, -80, -66], sight: [126, 146, -131, -127],
  camps: [], shops: [], vents: [], berries: [],
};

/** B (Dusk, −x): plain. North-south terraces, two plazas, long rows toward the trench. */
const B: DistrictSpec = {
  id: 'district-b', team: 'dusk', kit: 'plain', seed: [-90, 60], area: [-170, -12, 30, 150], rows: 'z',
  zStreets: [[78, 8]], xStreets: [[-50, 7], [-95, 7], [-135, 6]],
  widths: [14, 18, 12, 22, 16], storeys: [1, 2, 1, 3, 2], depth: 17, alley: 3,
  plazas: [[-90, -70, 84, 104], [-130, -112, 40, 58]],
  wall: [-56, -51, 98, 118], sight: [-160, -155, 70, 92],
  camps: [], shops: [], vents: [], berries: [],
};

/** C (Dawn, −x): rich. North-south terraces on a wide grid, a vault quarter by the trench. */
const C: DistrictSpec = {
  id: 'district-c', team: 'dawn', kit: 'rich', seed: [-70, -80], area: [-175, 30, -185, -30], rows: 'z',
  zStreets: [[-62, 6], [-108, 6], [-150, 6]], xStreets: [[-48, 7], [-100, 7]],
  widths: [16, 12, 20, 10, 14, 18], storeys: [2, 3, 1, 2, 1, 3], depth: 18, alley: 3,
  plazas: [[-42, -26, -96, -76], [-128, -108, -144, -124]],
  wall: [-105, -85, -160, -155], sight: [-22, -17, -95, -70],
  camps: [], shops: [], vents: [], berries: [],
};

/** D (Dusk, +x): rich. East-west terraces on a tight grid, two plazas toward the skybridge. */
const D: DistrictSpec = {
  id: 'district-d', team: 'dusk', kit: 'rich', seed: [70, 80], area: [-30, 175, 30, 185], rows: 'x',
  zStreets: [[56, 7], [96, 7], [136, 7]], xStreets: [[40, 6], [85, 8], [130, 6]],
  widths: [18, 12, 14, 22, 10], storeys: [3, 1, 2, 1, 2, 3], depth: 15, alley: 3,
  plazas: [[89, 112, 100, 120], [44, 64, 60, 76]],
  wall: [8, 13, 60, 84], sight: [118, 140, 140, 145],
  camps: [], shops: [], vents: [], berries: [],
};

export const DISTRICTS: readonly DistrictSpec[] = [A, B, C, D];
