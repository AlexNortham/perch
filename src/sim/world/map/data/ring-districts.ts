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

interface HallSpec {
  readonly id: string;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  readonly storeys: 1 | 2 | 3;
  /** Ground-floor doors (4 m loading doors): the face and the centre along it. */
  readonly doors: readonly (readonly [Side, number])[];
  /** Vines up outside walls to the roof: the face and the point along it. */
  readonly ropes?: readonly (readonly [Side, number])[];
  readonly archetype: string;
}
interface CampSpec { readonly x: number; readonly z: number; readonly tier: ThicketTier; readonly hall?: string }
export interface DistrictSpec {
  readonly id: string;
  readonly team: PlayerTeam;
  readonly kit: keyof typeof KITS;
  /** The district's outline on the ground plane (for its jungle zone), counter-clockwise from above. */
  readonly outline: readonly (readonly [number, number])[];
  readonly halls: readonly HallSpec[];
  /** Route wall and sightline block: [x0, x1, z0, z1]. */
  readonly wall: readonly [number, number, number, number];
  readonly sight: readonly [number, number, number, number];
  readonly camps: readonly CampSpec[];
  readonly shops: readonly (readonly [number, number])[];
  /** Vents: pad (x, z) and the hall whose roof it lands on. */
  readonly vents: readonly (readonly [number, number, string])[];
  readonly berries: readonly (readonly [number, number])[];
}

const OUT: Record<Side, readonly [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };
const top = (h: HallSpec) => DISTRICT_Y + h.storeys * STOREY + ROOF;
/** A point on a face's outside, `along` its axis (x on n/s faces, z on e/w faces), `off` metres out. */
function onFace(h: HallSpec, face: Side, along: number, off: number): [number, number] {
  const [ox, oz] = OUT[face]!;
  const x = face === 'e' ? h.x1 : face === 'w' ? h.x0 : along;
  const z = face === 'n' ? h.z1 : face === 's' ? h.z0 : along;
  return [x + ox * off, z + oz * off];
}
/** Stairs: storey 0 up the west wall going north, storey 1 up the east wall going south. */
function stairsOf(h: HallSpec): Stair[] {
  return Array.from({ length: h.storeys - 1 }, (_, k) => {
    const west = k % 2 === 0;
    const x0 = west ? h.x0 + 0.5 : h.x1 - 0.5 - STAIR.width;
    const z0 = west ? h.z0 + STAIR.inset : h.z1 - STAIR.inset - STAIR.run;
    return { r: rect(x0, x0 + STAIR.width, z0, z0 + STAIR.run), storey: k, up: west ? 'n' as const : 's' as const };
  });
}

function hall(h: HallSpec, zone: string): SpecPart {
  const gaps: Gap[] = h.doors.map(([face, at]) => ({ face, storey: 0, at, kind: 'loading' }));
  const building = shell({
    id: h.id, archetype: h.archetype, zone, style: 'market-stone', material: 'stone',
    x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, floors: Array.from({ length: h.storeys }, (_, k) => DISTRICT_Y + k * STOREY),
    top: top(h), roof: 'flat', gaps, stairs: stairsOf(h),
  });
  const climbs = (h.ropes ?? []).map(([face, along]) => {
    const [x, z] = onFace(h, face, along, 0);
    const [ox, oz] = OUT[face]!;
    return vine(x, z, top(h), -ox, -oz, DISTRICT_Y);
  });
  return climbs.length > 0 ? joinParts(building, part({ climbs })) : building;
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
  /** The two solid masses, for tests: route wall then sightline block. */
  readonly masses: readonly [number, number, number, number][];
}

export function district(d: DistrictSpec): District {
  const kit = KITS[d.kit];
  const halls = d.halls.map((h) => hall(h, d.id));
  const hallIndex = (id: string) => d.halls.findIndex((h) => h.id === id);
  const camps: ThicketAnchor[] = d.camps.map((c) => {
    const i = c.hall ? hallIndex(c.hall) : -1;
    return { pos: v(c.x, DISTRICT_Y, c.z), yaw: 0, tier: c.tier, ...(i >= 0 ? { building: i, storey: 0 } : {}) };
  });
  const springs: Spring[] = d.vents.map(([x, z, id]) => {
    const h = d.halls[hallIndex(id)]!;
    const land = v((h.x0 + h.x1) / 2, top(h), (h.z0 + h.z1) / 2);
    return { pad: v(x, DISTRICT_Y, z), radius: VENT.radius, land, apexY: top(h) + VENT.over };
  });
  const crates = deal(d.halls.map(crateSpots), kit.crates).map((n, i) => ({ ...n, variant: i % KEEPSAKE.every === KEEPSAKE.at ? 'keepsake' as const : i % WOVEN_EVERY === 0 ? 'woven' as const : 'twig' as const }));
  const berries: InteractableAnchor[] = d.berries.map(([x, z]) => ({ kind: 'berry', pos: v(x, DISTRICT_Y, z), yaw: 0 }));
  const mass = ([x0, x1, z0, z1]: readonly [number, number, number, number]) => block(x0, x1, z0, z1, DISTRICT_Y - 1, DISTRICT_Y + MASS_H, 'brick');
  const area = d.outline.reduce((s, [x, z], i) => { const [x2, z2] = d.outline[(i + 1) % d.outline.length]!; return s + x * z2 - x2 * z; }, 0);
  // Counter-clockwise seen from above (x east, z north).
  const outline: Vec3[] = (area > 0 ? d.outline : [...d.outline].reverse()).map(([x, z]) => v(x, DISTRICT_Y, z));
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
    masses: [[...d.wall], [...d.sight]],
  };
}

const hallOf = (id: string, archetype: string, storeys: 1 | 2 | 3, x0: number, x1: number, z0: number, z1: number,
  doors: readonly (readonly [Side, number])[], ropes: readonly (readonly [Side, number])[] = []): HallSpec =>
  ({ id, archetype, storeys, x0, x1, z0, z1, doors, ropes });
const t = (x: number, z: number, tier: ThicketTier, hall?: string): CampSpec => (hall ? { x, z, tier, hall } : { x, z, tier });

/** A (Dawn, +x): plain. A camp hall by the trench, a three-storey block by the mid lane, an arcade and two yards east. */
const A: DistrictSpec = {
  id: 'district-a', team: 'dawn', kit: 'plain',
  outline: [[15, -34], [150, -34], [165, -100], [130, -140], [60, -100], [20, -60]],
  halls: [
    hallOf('a-camphall', 'market hall', 1, 40, 76, -62, -42, [['n', 50], ['n', 66], ['s', 58], ['w', -52]], [['s', 70], ['e', -52]]),
    hallOf('a-block', 'townhouse', 2, 120, 140, -82, -58, [['w', -66], ['e', -74], ['s', 130]], [['n', 130]]),
    hallOf('a-tower', 'counting house', 3, 60, 80, -100, -80, [['w', -84], ['e', -90], ['n', 70]]),
    hallOf('a-arcade', 'arcade', 1, 84, 98, -104, -70, [['n', 91], ['s', 91], ['w', -90], ['e', -80]], [['e', -96]]),
    hallOf('a-yardhall', 'warehouse', 1, 122, 142, -124, -104, [['n', 132], ['w', -114], ['e', -118]], [['n', 126]]),
  ],
  wall: [44, 50, -84, -66],
  sight: [104, 110, -100, -80],
  camps: [
    t(48, -52, 3, 'a-camphall'), t(68, -52, 3, 'a-camphall'), t(26, -38, 1),
    t(58, -72, 2), t(88, -58, 2), t(115, -92, 2), t(150, -92, 2), t(132, -45, 2), t(110, -118, 2), t(88, -42, 2), t(150, -70, 2),
    t(118, -50, 3), t(96, -112, 3),
  ],
  shops: [[76, -36], [128, -95]],
  vents: [[70, -76, 'a-tower'], [117, -70, 'a-block'], [36, -56, 'a-camphall']],
  berries: [[28, -62], [98, -60], [60, -36], [150, -110], [145, -55]],
};

/** B (Dusk, −x): plain. A long two-storey market, a vault hall by the lowland, a tower by the mid lane, a gatehouse. */
const B: DistrictSpec = {
  id: 'district-b', team: 'dusk', kit: 'plain',
  outline: [[-20, 36], [-20, 60], [-50, 100], [-110, 120], [-150, 120], [-160, 40]],
  halls: [
    hallOf('b-market', 'market hall', 2, -100, -60, 70, 88, [['n', -70], ['s', -90], ['e', 80], ['w', 84]], [['s', -66], ['n', -94]]),
    hallOf('b-hall', 'warehouse', 1, -140, -116, 52, 80, [['e', 70], ['w', 60], ['n', -128]], [['s', -128]]),
    hallOf('b-tower', 'counting house', 3, -58, -40, 40, 58, [['s', -49], ['n', -50], ['e', 46], ['w', 54]]),
    hallOf('b-gatehouse', 'townhouse', 2, -130, -110, 96, 114, [['s', -120], ['n', -116], ['e', 106]], [['e', 100]]),
    hallOf('b-shed', 'workshop', 1, -84, -66, 40, 56, [['n', -75], ['w', 48], ['e', 50]], [['n', -81]]),
  ],
  wall: [-152, -146, 92, 116],
  sight: [-52, -46, 64, 86],
  camps: [
    t(-134, 60, 3, 'b-hall'), t(-122, 72, 3, 'b-hall'), t(-30, 40, 1),
    t(-75, 64, 2), t(-92, 98, 2), t(-90, 48, 2), t(-140, 90, 2), t(-70, 96, 2), t(-128, 40, 2), t(-40, 70, 2), t(-112, 88, 2),
    t(-152, 80, 3), t(-98, 62, 3),
  ],
  shops: [[-60, 64], [-100, 108]],
  vents: [[-36, 52, 'b-tower'], [-80, 92, 'b-market'], [-120, 92, 'b-gatehouse']],
  berries: [[-55, 92], [-30, 60], [-105, 80], [-138, 104], [-80, 60]],
};

/** C (Dawn, −x): rich. A great vault hall by the trench, a strongroom by the skybridge, a tower, an arcade, a yard. */
const C: DistrictSpec = {
  id: 'district-c', team: 'dawn', kit: 'rich',
  outline: [[-12, -34], [-140, -40], [-150, -100], [-110, -160], [-60, -140], [-20, -110]],
  halls: [
    hallOf('c-vaulthall', 'market hall', 1, -80, -44, -70, -46, [['n', -70], ['n', -54], ['s', -62], ['e', -58], ['w', -56]], [['s', -48]]),
    hallOf('c-strongroom', 'townhouse', 2, -136, -116, -90, -68, [['e', -80], ['w', -74], ['s', -126], ['n', -126]]),
    hallOf('c-tower', 'counting house', 3, -40, -20, -106, -86, [['n', -30], ['s', -34], ['w', -90], ['e', -100]]),
    hallOf('c-arcade', 'arcade', 1, -100, -60, -110, -96, [['n', -90], ['n', -70], ['s', -80], ['w', -103], ['e', -103]], [['s', -66]]),
    hallOf('c-yard', 'warehouse', 2, -96, -76, -150, -130, [['n', -86], ['e', -140], ['w', -136]], [['n', -80]]),
  ],
  wall: [-128, -122, -145, -120],
  sight: [-20, -14, -80, -58],
  camps: [
    t(-72, -58, 3, 'c-vaulthall'), t(-52, -58, 3, 'c-vaulthall'), t(-126, -74, 3, 'c-strongroom'), t(-122, -84, 3, 'c-strongroom'),
    t(-30, -40, 1),
    t(-60, -80, 2), t(-92, -44, 2), t(-140, -105, 2), t(-110, -120, 2), t(-50, -125, 2),
    t(-100, -80, 3), t(-30, -70, 3), t(-65, -120, 3), t(-122, -52, 3),
  ],
  shops: [[-60, -36], [-84, -124], [-5, -85]],
  vents: [[-17, -96, 'c-tower'], [-43, -98, 'c-tower'], [-112, -92, 'c-strongroom'], [-72, -140, 'c-yard'], [-48, -42, 'c-vaulthall'], [-80, -92, 'c-arcade']],
  berries: [[-35, -55], [-90, -120], [-125, -100], [-70, -40], [-10, -100]],
};

/** D (Dusk, +x): rich. A court block by the trench, a vault hall by the skybridge, a tower by the lowland, two yards. */
const D: DistrictSpec = {
  id: 'district-d', team: 'dusk', kit: 'rich',
  outline: [[12, 36], [140, 40], [155, 100], [110, 140], [50, 130], [15, 95]],
  halls: [
    hallOf('d-court', 'townhouse', 2, 40, 64, 44, 70, [['w', 62], ['e', 50], ['s', 52], ['n', 58]], [['n', 46]]),
    hallOf('d-vaults', 'market hall', 1, 76, 100, 60, 84, [['s', 88], ['n', 84], ['w', 72], ['e', 66]], [['e', 78]]),
    hallOf('d-tower', 'counting house', 3, 112, 132, 70, 90, [['s', 122], ['w', 84], ['e', 76], ['n', 118]]),
    hallOf('d-hall', 'warehouse', 1, 30, 56, 84, 104, [['w', 94], ['e', 90], ['n', 40], ['s', 46]], [['n', 50]]),
    hallOf('d-yardblock', 'workshop', 2, 76, 100, 104, 124, [['s', 88], ['n', 84], ['e', 114], ['w', 118]]),
  ],
  wall: [10, 16, 58, 82],
  sight: [104, 110, 96, 120],
  camps: [
    t(82, 72, 3, 'd-vaults'), t(94, 78, 3, 'd-vaults'), t(38, 92, 3, 'd-hall'), t(48, 98, 3, 'd-hall'),
    t(30, 40, 1),
    t(70, 48, 2), t(125, 56, 2), t(62, 90, 2), t(120, 104, 2), t(60, 130, 2),
    t(88, 92, 3), t(140, 94, 3), t(24, 74, 3), t(44, 120, 3),
  ],
  shops: [[88, 46], [16, 96], [120, 128]],
  vents: [[108, 80, 'd-tower'], [136, 80, 'd-tower'], [36, 58, 'd-court'], [104, 126, 'd-yardblock'], [72, 88, 'd-vaults'], [26, 100, 'd-hall']],
  berries: [[50, 80], [115, 62], [96, 140], [20, 60], [130, 110]],
};

export const DISTRICTS: readonly DistrictSpec[] = [A, B, C, D];
