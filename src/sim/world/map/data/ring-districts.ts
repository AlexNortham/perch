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
/** One crate in this many is a woven (tough) nest (study §7: about 15 to 20 tough to 100 wood). */
const WOVEN_EVERY = 6;
/** Crates stand this far inside walls and outside them, this far apart, and keep this clear of doors and stairs. */
const CRATE = { inset: 1.2, out: 1.4, step: 4, clear: 3 } as const;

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
    doors.every(([dx, dz]) => Math.hypot(dx - x, dz - z) > CRATE.clear + 2)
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
  const crates = deal(d.halls.map(crateSpots), kit.crates).map((n, i) => ({ ...n, variant: i % WOVEN_EVERY === 0 ? 'woven' as const : 'twig' as const }));
  const berries: InteractableAnchor[] = d.berries.map(([x, z]) => ({ kind: 'berry', pos: v(x, DISTRICT_Y, z), yaw: 0 }));
  const mass = ([x0, x1, z0, z1]: readonly [number, number, number, number]) => block(x0, x1, z0, z1, DISTRICT_Y - 1, DISTRICT_Y + MASS_H, 'brick');
  const outline: Vec3[] = d.outline.map(([x, z]) => v(x, DISTRICT_Y, z));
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
