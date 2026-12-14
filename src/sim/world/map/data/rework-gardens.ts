/**
 * The rework's east districts, Layout B, "the gardens" (D-LEVEL-016): Dawn's Abbey Orchard, mirrored in z as Dusk's
 * Glasshouses. Greybox identity, against Layout A's grid of sheds:
 * - **Landmark:** a bell tower on a terraced mound, crowned with pinnacles (Dawn) or a glass canopy (Dusk) above
 *   anyone's reach, so play stays mirrored.
 * - **Height profile:** terraces stepping up: a 2 m lower terrace, a 4.5 m upper one round the tower; a 5 m wall walk
 *   along both lanes with 9 m drop roofs on the side lane.
 * - **Route pattern:** walled garden rooms whose gates are offset, so paths zig-zag; an orchard of trunks for cover.
 *
 * Authored for Dawn (z < 0, x > 0) between the mid lane (x = 0) and the east lane, whose path is passed in.
 */
import type { BlockoutPrim, InteractableAnchor, NestAnchor, ThicketAnchor, Vec3 } from '../../../core/contracts';
import type { ClimbSpec, SpecPart } from './kit';
import { at, block, chimney, column, joinParts, part, ramp, v } from './kit';
import { fill as building, rect } from './interiors';
import { baffles, laneFrontage, stair } from './rework-works';

/** The mid lane's east side: a wall walk (x from the lane edge + gap, this deep), in lengths [z0, z1, height, up], each
 * with a ramp up its back from its south (up 1) or north (up −1) end. The 7 m length takes the mid bridge. Gaps are
 * left for the mid stall (a recess, closed behind) and the Hawk's lookout; baffles stand behind the others. */
const WALK = { gap: 3, depth: 8, h: 5, ramp: { w: 3, len: 10 }, nodeStep: 8 } as const;
const MID_WALK: readonly (readonly [number, number, number, 1 | -1])[] = [
  [-176, -144, WALK.h, 1], [-138, -106, 7, 1], [-100, -88, WALK.h, 1], [-70, -60, WALK.h, -1], [-42, -30, WALK.h, 1],
];
/** The stall's recess between two walk lengths, and the block that closes it behind: [z0, z1], and its depth. The mid
 * lane runs past it on its 3 m causeway, so a 5 m ramp comes down from the causeway's edge into it, east (top, len). */
const RECESS = { z0: -89, z1: -70, depth: 3, ramp: { z0: -87, z1: -82, top: 3, len: 6 } } as const;
/** The east lane's frontage: a 5 m wall walk, every third length a 9 m glasshouse whose roof drops into the lane. */
const SIDE_WALK = { depth: 6, low: WALK.h, drop: 9, material: 'stone' } as const;

/** The abbey mound: lower and upper terraces [x0, x1, z0, z1, top], the tower on top. */
const LOWER = [60, 104, -110, -60, 2] as const;
const UPPER = [76, 100, -100, -70, 4.5] as const;
/** Buildings on the mound's steps, so the terraces step up as buildings: [x0, x1, z0, z1, step, top]. The steps' ramps,
 * Chimneys and paths run in the alleys between them and the next step up. */
const STEP_HOUSES: readonly (readonly [number, number, number, number, number, number])[] = [
  [60.5, 65, -100, -84, 2, 9], [74, 87, -65, -60.5, 2, 9], [74, 83, -109.5, -104, 2, 9],
  [76.5, 79.5, -99.5, -85, 4.5, 9.5], [84, 94, -96, -90.5, 4.5, 9.5],
];
/** The orchard court's ranges (7 m), west, north and east of the trees; the mound closes the south. Gates are left in the
 * west and north ranges and beside the cider house. */
const COURT: readonly (readonly [number, number, number, number])[] = [
  [75, 80, -60, -51], [75, 80, -45, -34], [80, 89, -39, -34], [95, 105, -39, -34], [105, 109, -46, -34],
];
const COURT_H = 7;
const TOWER = { x: 90, z: -85, half: 3, top: 24, pinnacle: { r: 0.5, h: 4 }, canopy: { half: 6, thick: 0.4 } } as const;

/** Garden rooms, walled and roofed so you walk into them: walls round [x0, x1, z0, z1] up to a roof slab at `h`, a door
 * (`gate` wide, under a lintel at `door`) in two opposite walls, offset so the path zig-zags. */
const ROOM = { h: 8, thick: 0.8, roof: 0.5, gate: 6, door: 4.5 } as const;
type Side = 'n' | 's' | 'e' | 'w';
const ROOMS: readonly { readonly box: readonly [number, number, number, number]; readonly gates: readonly (readonly [Side, number])[] }[] = [
  { box: [28, 52, -150, -125], gates: [['s', 35], ['n', 46]] },
  { box: [30, 55, -62, -36], gates: [['w', -53], ['e', -43]] },
  { box: [118, 142, -58, -36], gates: [['s', 125], ['n', 135]] },
  { box: [56, 78, -128, -114], gates: [['w', -121], ['n', 64]] },
];
/** A potting shed in each room (4 m), a Chimney up its west face; and the orchard's cider house (6 m). */
const SHEDS: readonly (readonly [number, number, number, number, number])[] = [
  [44, 50, -148, -142, 4], [46, 52, -46, -40, 4], [134, 140, -56, -50, 4], [68, 74, -126, -120, 4], [106, 114, -56, -48, 6],
];
/** The orchard, one court round the toads' camp between the mound and the band: trunks in two rows, crowns above head
 * height that nothing collides with. */
const ORCHARD = { x0: 84, x1: 100, z0: -56, z1: -42, step: 8, stepZ: 14, trunk: 0.4, trunkH: 3.5, crown: 2.5, crownTop: 6 } as const;

const thickets: ThicketAnchor[] = [
  { ...at(88, UPPER[4], -76), tier: 3, family: 'badgers' },
  { ...at(130, 0, -45), tier: 3, family: 'badgers' },
  { ...at(40, 0, -137), tier: 2, family: 'toads' },
  { ...at(40, 0, -50), tier: 2, family: 'rats' },
  { ...at(61, 0, -118), tier: 2, family: 'weasels' },
  { ...at(92, 0, -48), tier: 2, family: 'toads' },
  { ...at(98, LOWER[4], -104), tier: 2, family: 'weasels' },
  { ...at(32, 0, -165), tier: 1, family: 'beetles' },
  { ...at(40, 0, -112), tier: 1, family: 'beetles' },
];

const nest = (x: number, y: number, z: number, variant: NestAnchor['variant']): NestAnchor => ({ ...at(x, y, z), variant });
const nests: NestAnchor[] = [
  nest(47, 4, -145, 'twig'), nest(49, 4, -43, 'twig'), nest(137, 4, -53, 'woven'), nest(71, 4, -123, 'twig'),
  nest(110, 6, -52, 'keepsake'), nest(80, UPPER[4], -78, 'keepsake'), nest(96, UPPER[4], -94, 'woven'),
  nest(65, LOWER[4], -66, 'twig'), nest(102.5, LOWER[4], -66, 'twig'), nest(70, LOWER[4], -105, 'woven'),
  nest(16, WALK.h, -160, 'twig'), nest(16, MID_WALK[1]![2], -122, 'twig'), nest(16, WALK.h, -95, 'keepsake'),
  nest(36, 0, -130, 'twig'), nest(42, 0, -40, 'twig'), nest(125, 0, -40, 'woven'), nest(59, 0, -125, 'twig'),
  nest(100, 0, -48, 'twig'), nest(40, 0, -100, 'twig'), nest(80, 0, -122, 'woven'), nest(28, 0, -80, 'twig'),
  nest(132, 0, -80, 'twig'),
];

const interactables: InteractableAnchor[] = [
  { ...at(82, UPPER[4], -92), kind: 'lookout' },
  { ...at(48, 0, -112), kind: 'feeder' },
  { ...at(84, 0, -40), kind: 'berry' },
  { ...at(34, 0, -132), kind: 'berry' },
  { ...at(98, UPPER[4], -78), kind: 'berry' },
];

/** Chimneys by the tier-2/3 camps (GDD §6.3): the sheds, and the upper terrace from the lower. (The lower terrace's
 * 2 m step is a mantle.) */
const climbs: ClimbSpec[] = [
  chimney(44, -145, 4, 1, 0), chimney(46, -43, 4, 1, 0), chimney(134, -53, 4, 1, 0), chimney(68, -123, 4, 1, 0),
  chimney(110.5, -48, 6, 0, -1),
  chimney(90, UPPER[3], UPPER[4], 0, -1, LOWER[4]),
  chimney(90, UPPER[2], UPPER[4], 0, 1, LOWER[4]),
];

/** Hedge walls round a room, with its gates cut. */
function room(box: readonly [number, number, number, number], gates: readonly (readonly [Side, number])[]): BlockoutPrim[] {
  const [x0, x1, z0, z1] = box;
  const t = ROOM.thick;
  const top = ROOM.h - ROOM.roof;
  const out: BlockoutPrim[] = [block(x0, x1, z0, z1, top, ROOM.h, 'roof')];
  const wall = (side: Side, a: number, b: number, y0: number): void => {
    if (side === 'n') out.push(block(a, b, z1 - t, z1, y0, top, 'brick'));
    if (side === 's') out.push(block(a, b, z0, z0 + t, y0, top, 'brick'));
    if (side === 'w') out.push(block(x0, x0 + t, a, b, y0, top, 'brick'));
    if (side === 'e') out.push(block(x1 - t, x1, a, b, y0, top, 'brick'));
  };
  const run = (side: Side, a0: number, a1: number): void => {
    const g = gates.find(([s]) => s === side)?.[1];
    if (g === undefined) return wall(side, a0, a1, 0);
    wall(side, a0, g - ROOM.gate / 2, 0);
    wall(side, g + ROOM.gate / 2, a1, 0);
    // The lintel over the door.
    wall(side, g - ROOM.gate / 2, g + ROOM.gate / 2, ROOM.door);
  };
  run('n', x0, x1);
  run('s', x0, x1);
  run('w', z0 + t, z1 - t);
  run('e', z0 + t, z1 - t);
  return out;
}

/** Dawn's east districts. `avoid` lists the east lane's stall and lookout (arc length, radius); its frontage stops at stopZ. */
export function gardens(east: readonly Vec3[], half: { mid: number; side: number }, avoid: readonly (readonly [number, number])[], stopZ: number): { part: SpecPart; tops: { dawn: BlockoutPrim[]; dusk: BlockoutPrim[] }; gates: Vec3[] } {
  const face = half.mid + WALK.gap;
  const back = face + WALK.depth;
  // The walk's lengths, dressed (doors and windows on the lane face and the back), not plain walls.
  const walks = MID_WALK.map(([z0, z1, h], i) => building({
    id: `rework-gardens-walk-${i + 1}`, archetype: 'terrace-house', zone: 'riverbank', r: rect(face, back, z0, z1), h,
    roof: 'flat', material: 'stone', style: 'market-stone', faces: ['w', 'e'],
  }));
  const midWalk = [
    // Up each length's back, to step across onto the walk at the top.
    ...MID_WALK.map(([z0, z1, h, up]) => stair(back + WALK.ramp.w / 2, up > 0 ? z0 : z1, 0, up, WALK.ramp.w, Math.min(WALK.ramp.len, z1 - z0), h)),
    block(back, back + RECESS.depth, RECESS.z0, RECESS.z1, 0, WALK.h, 'stone'),
    ramp(face, face + RECESS.ramp.len, RECESS.ramp.z0, RECESS.ramp.z1, 0, RECESS.ramp.top, 'w', 'road'),
    ...baffles(MID_WALK.slice(1).map(([z0], i) => [MID_WALK[i]![1], z0] as const).filter(([z0]) => z0 > RECESS.z1 || z0 < RECESS.z0), back, 1, 'stone'),
  ];
  const side = laneFrontage(east, half.side, avoid, stopZ, SIDE_WALK);
  const [lx0, lx1, lz0, lz1, ly] = LOWER;
  const [ux0, ux1, uz0, uz1, uy] = UPPER;
  const mound = [
    block(lx0, lx1, lz0, lz1, 0, ly, 'stone'),
    block(ux0, ux1, uz0, uz1, ly, uy, 'stone'),
    ramp(84, 90, lz0 - 8, lz0, 0, ly, 'n', 'stone'),
    ramp(66, 72, lz1, lz1 + 8, 0, ly, 's', 'stone'),
    ramp(96, 100, uz1, uz1 + 8, ly, uy, 's', 'stone'),
    ramp(ux0 - 8, ux0, -82, -78, ly, uy, 'e', 'stone'),
    block(TOWER.x - TOWER.half, TOWER.x + TOWER.half, TOWER.z - TOWER.half, TOWER.z + TOWER.half, uy, TOWER.top, 'stone'),
  ];
  const rooms = ROOMS.flatMap((r) => room(r.box, r.gates));
  const sheds = SHEDS.map(([x0, x1, z0, z1, h]) => block(x0, x1, z0, z1, 0, h, 'wood'));
  const O = ORCHARD;
  const trees: BlockoutPrim[] = [];
  for (let x = O.x0; x <= O.x1; x += O.step) {
    for (let z = O.z0; z <= O.z1; z += O.stepZ) {
      trees.push(column(x, z, O.trunk, 0, O.trunkH, 'trunk'), column(x, z, O.crown, O.trunkH, O.crownTop, 'foliage', false));
    }
  }
  const T = TOWER;
  const dawn = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => column(T.x + sx * (T.half - T.pinnacle.r), T.z + sz * (T.half - T.pinnacle.r), T.pinnacle.r, T.top, T.top + T.pinnacle.h, 'stone')));
  const dusk = [block(T.x - T.canopy.half, T.x + T.canopy.half, -T.z - T.canopy.half, -T.z + T.canopy.half, T.top, T.top + T.canopy.thick, 'metal')];
  const dressed = (id: string, r: readonly [number, number, number, number], y0: number, h: number): SpecPart => building({
    id, archetype: 'terrace-house', zone: 'pinewood', r: rect(...r), h, y0, roof: 'flat', material: 'stone', style: 'market-stone',
    faces: ['n', 's', 'e', 'w'],
  });
  const steps = STEP_HOUSES.map(([x0, x1, z0, z1, y0, h], i) => dressed(`rework-abbey-step-${i + 1}`, [x0, x1, z0, z1], y0, h));
  const court = COURT.map((r, i) => dressed(`rework-orchard-court-${i + 1}`, r, 0, COURT_H));
  return {
    part: joinParts(...walks, ...steps, ...court, part({
      prims: [...midWalk, ...side.prims, ...mound, ...rooms, ...sheds, ...trees],
      nav: [
        ...MID_WALK.flatMap(([z0, z1, h]) => {
          const n = Math.ceil((z1 - z0) / WALK.nodeStep);
          return Array.from({ length: n }, (_, k) => v(face + WALK.depth / 2, h, z0 + ((z1 - z0) * (k + 0.5)) / n));
        }),
        ...SHEDS.map(([x0, x1, z0, z1, h]) => v((x0 + x1) / 2, h, (z0 + z1) / 2)),
        // Round the recess ramp's foot to the stall, on the flat.
        v(face + RECESS.ramp.len + 1, 0, (RECESS.ramp.z1 + RECESS.z1) / 2),
        v(70, ly, -104), v(100, ly, -106), v(70, ly, -66), v(98, ly, -66), v(84, uy, -78), v(96, uy, -92),
        ...side.nav,
      ],
      climbs, thickets, nests, interactables,
      botSpots: thickets.filter((t) => t.tier === 1).map((t) => ({ kind: 'ambush' as const, pos: v(t.pos.x, 0, t.pos.z + 6) })),
    })),
    tops: { dawn, dusk },
    // The garden rooms' gates, for the fill to keep clear.
    gates: ROOMS.flatMap(({ box: [x0, x1, z0, z1], gates }) => gates.map(([s, c]) => (s === 'n' ? v(c, 0, z1) : s === 's' ? v(c, 0, z0) : s === 'w' ? v(x0, 0, c) : v(x1, 0, c)))),
  };
}
