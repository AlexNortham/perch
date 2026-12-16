// Map data for every MapId. 'main' is the PERCH map (GDD §6), authored in data/main.ts and built by build.ts;
// 'arena' is the flat test map and stays simple.
import type { MapData, MapId, TeamAnchor } from '../../core/contracts';
import { TEAM_SIZE } from '../../data/core';
import { buildWorld } from './build';
import { MAIN_SPEC } from './data/main';
import { REWORK_SPEC } from './data/rework';
import { RING_SPEC } from './data/ring';
import { TESTPIECE } from './data/testpiece';
import type { MapDressing } from './dressing';

export { mapSvg } from './svg';
export type * from './dressing';

const EMPTY_NAV = { nodes: [], links: [] };

/** Spawn row offsets across x, in units of the row spacing, centred on x = 0 (one per team slot). */
const SPAWN_ROW = Array.from({ length: TEAM_SIZE }, (_, i) => i - (TEAM_SIZE - 1) / 2);

/** Six spawns per team in a row across x at height y: Dawn at −z facing +z, Dusk mirrored. */
function spawnRows(row: { z: number; y: number; spacing: number }): TeamAnchor[] {
  const at = (k: number, z: number) => ({ x: k * row.spacing, y: row.y, z });
  return [
    ...SPAWN_ROW.map((k) => ({ team: 'dawn' as const, pos: at(k, -row.z), yaw: 0 })),
    ...SPAWN_ROW.map((k) => ({ team: 'dusk' as const, pos: at(k, row.z), yaw: Math.PI })),
  ];
}

/** Flat 80 m square for sandboxes and unit tests. Ground top at y = 0. */
export const ARENA: MapData = {
  id: 'arena',
  name: 'Training Meadow',
  bounds: { min: { x: -40, y: -10, z: -40 }, max: { x: 40, y: 40, z: 40 } },
  killY: -10,
  prims: [
    { shape: 'box', centre: { x: 0, y: -0.5, z: 0 }, size: { x: 80, y: 1, z: 80 }, yaw: 0, material: 'grass', solid: true },
    { shape: 'box', centre: { x: 8, y: 1, z: 0 }, size: { x: 2, y: 2, z: 2 }, yaw: 0, material: 'wood', solid: true },
    { shape: 'ramp', centre: { x: -8, y: 1, z: 0 }, size: { x: 4, y: 2, z: 6 }, yaw: 0, material: 'stone', solid: true },
  ],
  lanes: [],
  nav: EMPTY_NAV,
  updrafts: [],
  climbs: [],
  ledges: [],
  spawns: spawnRows({ z: 15, y: 0, spacing: 3 }),
  shops: [],
  structures: [],
  thickets: [],
  nests: [],
  runeSpots: [],
  eggPerches: [],
  hollow: null,
  botSpots: [],
};

/**
 * The ring (D-LEVEL-017) is the default. The older maps stay reachable by name: PERCH_MAP=rework (the D-LEVEL-016
 * rework, the default before the ring) or PERCH_MAP=classic (Node: tests, tools, the headless sim), or the same value
 * in VITE_PERCH_MAP (the client), makes loadMap('main') build that map instead. Any other value builds the ring.
 */
const ENV = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.PERCH_MAP
  ?? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_PERCH_MAP;
export const MAP_CLASSIC = ENV === 'classic';
export const MAP_REWORK = ENV === 'rework';
/** D-LEVEL-017: the restructured map (the ring), the default; PERCH_MAP=ring still names it. */
export const MAP_RING = !MAP_CLASSIC && !MAP_REWORK;
/** D-CAM-005: the camera test piece (a cellar, a passage and a rope shaft), opt-in with PERCH_MAP=testpiece. */
export const MAP_TESTPIECE = ENV === 'testpiece';
export { TESTPIECE };

// ponytail: one memoised immutable build per process (~tens of ms); every sim shares it read-only.
let main: ReturnType<typeof buildWorld> | undefined;
let rework: ReturnType<typeof buildWorld> | undefined;
let ring: ReturnType<typeof buildWorld> | undefined;

/** The reworked map whatever the switch says, for its own tests and tools. */
export function loadRework(): MapData {
  rework ??= buildWorld(REWORK_SPEC);
  return rework.map;
}
/** The ring whatever the switch says, for its own tests and tools. */
export function loadRing(): MapData {
  ring ??= buildWorld(RING_SPEC);
  return ring.map;
}
const EMPTY_DRESSING: MapDressing = { buildings: [], props: [] };

export function loadMap(id: MapId): MapData {
  if (MAP_TESTPIECE) return TESTPIECE; // for every id, so the Practice Hub (which runs on the arena) lands in it too
  if (id === 'arena') return ARENA;
  if (MAP_RING) return loadRing();
  if (MAP_REWORK) return loadRework();
  main ??= buildWorld(MAIN_SPEC);
  return main.map;
}

/**
 * The dressing descriptor (D-EP-047): `buildings` is parallel to loadMap(id).buildings.
 * @deprecated D-ARCH-028: read `loadMap(id).dressing`. Kept until the Environment Artist has switched (W6).
 */
export function loadDressing(id: MapId): MapDressing {
  return loadMap(id).dressing ?? EMPTY_DRESSING;
}
