/**
 * Camera test piece (D-CAM-005): three small spaces to check the third-person camera before any underground geometry is
 * built. A cellar room (4 m ceiling), a tiled passage (5 m high, 70 m long) leading from it, and a rope shaft (10 m)
 * at the passage's end. Opt-in: PERCH_MAP=testpiece (Node) or VITE_PERCH_MAP=testpiece (the client).
 */
import type { BlockoutPrim, Climb, MapData, TeamAnchor, Vec3 } from '../../../core/contracts';
import { block, column, v } from './kit';

export const TESTPIECE_SIZE = {
  cellar: { x0: -22, x1: -10, z0: -6, z1: 6, ceiling: 4, door: { half: 1.5, height: 2.6 } },
  passage: { x0: -9, x1: 61, half: 2, height: 5 },
  shaft: { x0: 61, x1: 69, half: 4, height: 10, ceiling: 15 },
} as const;

const C = TESTPIECE_SIZE.cellar;
const P = TESTPIECE_SIZE.passage;
const S = TESTPIECE_SIZE.shaft;
const T = 1; // wall and slab thickness
const WALL_TOP = 16;

const prims: BlockoutPrim[] = [
  // Floor under everything, ground top at y = 0.
  block(C.x0 - T, S.x1 + T, -S.half - T, S.half + T, -T, 0, 'stone'),
  // Cellar: ceiling, west, north and south walls, east wall with a door.
  block(C.x0 - T, P.x0, C.z0 - T, C.z1 + T, C.ceiling, C.ceiling + T, 'brick'),
  block(C.x0 - T, C.x0, C.z0 - T, C.z1 + T, 0, C.ceiling + T, 'brick'),
  block(C.x0, P.x0, C.z1, C.z1 + T, 0, C.ceiling + T, 'brick'),
  block(C.x0, P.x0, C.z0 - T, C.z0, 0, C.ceiling + T, 'brick'),
  block(C.x1, P.x0, C.z0, -C.door.half, 0, C.ceiling + T, 'brick'),
  block(C.x1, P.x0, C.door.half, C.z1, 0, C.ceiling + T, 'brick'),
  block(C.x1, P.x0, -C.door.half, C.door.half, C.door.height, C.ceiling + T, 'brick'),
  column(-16, 0, 0.6, 0, C.ceiling, 'stone'),
  block(-21, -19.5, -5, -3.5, 0, 1.5, 'wood'),
  block(-13, -11.5, 3.5, 5, 0, 1.5, 'wood'),
  // Passage: tiled walls and ceiling, 4 m wide, from the cellar door to the shaft.
  block(P.x0, P.x1, -P.half - T, -P.half, 0, P.height + T, 'stone'),
  block(P.x0, P.x1, P.half, P.half + T, 0, P.height + T, 'stone'),
  block(P.x0, P.x1, -P.half - T, P.half + T, P.height, P.height + T, 'stone'),
  // Shaft: four walls (the west one open to the passage), a landing over its north half, a roof.
  block(S.x1, S.x1 + T, -S.half - T, S.half + T, 0, WALL_TOP, 'brick'),
  block(S.x0, S.x1, S.half, S.half + T, 0, WALL_TOP, 'brick'),
  block(S.x0, S.x1, -S.half - T, -S.half, 0, WALL_TOP, 'brick'),
  block(S.x0 - T, S.x0, -S.half - T, -P.half, 0, WALL_TOP, 'brick'),
  block(S.x0 - T, S.x0, P.half, S.half + T, 0, WALL_TOP, 'brick'),
  block(S.x0 - T, S.x0, -P.half, P.half, P.height, WALL_TOP, 'brick'),
  block(S.x0, S.x1, 0, S.half, S.height - T, S.height, 'wood'),
  block(S.x0, S.x1, -S.half - T, S.half + T, S.ceiling, S.ceiling + T, 'brick'),
];

/** The rope hangs on the landing's south edge (z = 0), 0.5 m out from it (VINE_OFFSET), and tops out onto the landing. */
const ROPE: Climb = { kind: 'vine', bottom: v(65, 0, -0.5), top: v(65, S.height, -0.5), out: v(0, 0, -1) };

const spawn = (team: 'dawn' | 'dusk', k: number): TeamAnchor => ({
  team,
  pos: v(-20 + k * 1.6, 0, team === 'dawn' ? -4.5 : 4.5),
  yaw: team === 'dawn' ? 0 : Math.PI,
});
const vol = (layer: 'under', min: Vec3, max: Vec3) => ({ layer, min, max });

export const TESTPIECE: MapData = {
  id: 'main',
  name: 'Camera Test Piece',
  bounds: { min: v(-24, -10, -8), max: v(71, 30, 8) },
  killY: -10,
  prims,
  lanes: [],
  nav: { nodes: [], links: [] },
  updrafts: [],
  climbs: [ROPE],
  ledges: [],
  spawns: [0, 1, 2, 3, 4, 5].flatMap((k) => [spawn('dawn', k), spawn('dusk', k)]),
  shops: [],
  structures: [],
  thickets: [],
  nests: [],
  runeSpots: [],
  eggPerches: [],
  hollow: null,
  botSpots: [],
  layerVolumes: [vol('under', v(C.x0, 0, C.z0), v(S.x1, S.ceiling, S.half))],
};
