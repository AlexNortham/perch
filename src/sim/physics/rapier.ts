/**
 * Everything that touches Rapier: colliders, the scene queries behind PhysicsService and the hero character move.
 *
 * Two worlds, because Rapier queries only see a moved or new collider after `world.step()`, and a step costs about
 * 0.15 µs per collider even when nothing moved (0.15–0.5 ms on a city map):
 *  - `statics`: map prims (Layer.World) and structures (Layer.Structure). Stepped only when a collider is added or
 *    removed. It also holds one controller proxy per hero with no layer bits, so no query ever sees a proxy.
 *  - `bodies`: hero capsules (Layer.Hero), synced from the hero entities and stepped only when a query asks for
 *    Layer.Hero after heroes moved.
 * Units have no colliders: `moveCharacter` moves them over cached ground heights (cheap path), and refuses a step that
 * would put the body inside a solid (D-CTRL-010).
 * Prims with `blocks` and the Egg-carrier blockers sit on physics' own layers (PHYSICS_LAYERS, D-SYS-010): movement
 * uses MOVE_MASK, so shot-window fillers stop heroes and units but not LAYERS_SOLID queries (bullets, sight, areas),
 * and ivy curtains stop only queries that ask for the sight layer.
 * Nothing here is dynamic, so there is no per-tick integration step (D-CTRL-001).
 */
import RAPIER from '@dimforge/rapier3d-compat';
import type { CharacterCollision, Collider, KinematicCharacterController, Shape as RShape, World } from '@dimforge/rapier3d-compat';
import { LAYERS_SOLID, Layer } from '../core/contracts';
import type {
  BlockoutPrim,
  CoreContext,
  EntityId,
  PhysicsService,
  RayHit,
  Shape,
  Vec3,
} from '../core/contracts';
import { CROUCH_SCALE } from '../data/core';
import { CONTROLLER, EGG_BLOCKER_DEPTH, GROUND, PHYSICS_LAYERS } from '../data/movement';
import * as dmath from '../core/dmath';

const BITS = 16;
const ALL_LAYERS = 0xffff;
/** Rapier interaction groups: memberships in the high 16 bits, filter in the low 16. */
const groups = (memberships: number, filter: number): number => ((memberships << BITS) | filter) >>> 0;
/** A query hits colliders whose layer is in `mask`. */
/**
 * Ray queries carry only this membership bit; other queries carry every bit but it (D-PHYS-008). Rapier 0.21's ray
 * cast against a convex hull can panic ("unreachable") on a grazing ray: seed 11's vision ray over a ramp in the Roc
 * hollow did, at 18.5 min. So a ramp answers rays through a triangle-mesh twin: the hull's filter leaves this bit out,
 * and the twin's filter is only this bit, so moves and shape casts still meet the hull and rays meet only the twin.
 */
const RAY_QUERY = 0x8000;
const NON_RAY = ALL_LAYERS & ~RAY_QUERY;
const queryGroups = (mask: number): number => groups(NON_RAY, mask);
const rayGroups = (mask: number): number => groups(RAY_QUERY, mask);
/** Layers held by the statics world: the contract's World and Structure, and physics' own (D-SYS-010). */
const STATIC_LAYERS = LAYERS_SOLID | PHYSICS_LAYERS.sight | PHYSICS_LAYERS.movement | PHYSICS_LAYERS.eggCarrier;
/** What heroes and units collide with: everything solid but sight-only prims and the Egg-carrier blockers. */
export const MOVE_MASK = LAYERS_SOLID | PHYSICS_LAYERS.movement;
const MOVE_GROUPS = queryGroups(MOVE_MASK);
/** An Egg carrier also collides with Opening.blocksEggCarrier gaps. */
const EGG_GROUPS = queryGroups(MOVE_MASK | PHYSICS_LAYERS.eggCarrier);
const MOVE_RAY_GROUPS = rayGroups(MOVE_MASK);
/** The wedge's faces over rampVertices, wound outward: bottom, slope, back, the −x and +x ends. */
// eslint-disable-next-line @typescript-eslint/no-magic-numbers -- vertex indices of the wedge's faces
const RAMP_FACES = new Uint32Array([0, 1, 3, 0, 3, 2, 0, 4, 5, 0, 5, 1, 2, 3, 5, 2, 5, 4, 0, 2, 4, 1, 5, 3]);
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const HALF = 0.5;
/** Tolerance on the walkable-normal test. */
const NORMAL_EPS = 1e-3;
/** Unit ground table: an empty slot, a column with too many surfaces to keep, and Fibonacci hashing (2^32 / φ). */
const EMPTY_SLOT = -1;
const UNCACHED = 255;
const FIB_HASH = 0x9e3779b1;
const INT_BITS = 32;
const WALKABLE_NY = dmath.cos(GROUND.maxSlope) - NORMAL_EPS;
/** Room checks lift the capsule this far so resting on the floor isn't an overlap. */
const FIT_LIFT = CONTROLLER.skin * 2;
const COLUMN_PAD = 1;
/** A unit's body is looked at from this far over a step above its feet (a kerb it can climb is not a wall). */
const FEET_CLEAR = 0.05;
/** A refused unit step looks for the wall this far past its end. */
const WALL_RAY_PAD = 0.5;
/** The stat source units.ts roots a displaced unit under: its own ray keeps it out of walls. */
const DISPLACED = 'physics:displaced';
/** unitBlocked's coarse grid of solids' tops: its square, and the margin on its boxes and tops (wider than f32 rounding). */
const COARSE_M = 2;
const COARSE_PAD = 0.01;

const yawRot = (yaw: number) => ({ x: 0, y: dmath.sin(yaw * HALF), z: 0, w: dmath.cos(yaw * HALF) });

/** Result of a hero move. One object, reused: read it before the next move. */
export interface MoveResult {
  /** Movement actually applied. */
  readonly moved: Vec3;
  grounded: boolean;
  /** Steepest non-walkable surface hit (outward normal), if `hasWall`. */
  hasWall: boolean;
  readonly wall: Vec3;
}

interface HeroColliders {
  readonly radius: number;
  readonly stand: number;
  readonly crouch: number;
  readonly proxy: Collider;
  readonly body: Collider;
  readonly standShape: RShape;
  readonly crouchShape: RShape;
  /** Height the proxy currently has. */
  proxyHeight: number;
  bodyHeight: number;
}

export interface Space {
  /** Everything but updraftInReach, which index.ts adds from the Updrafts module. */
  readonly service: Omit<PhysicsService, 'updraftInReach'>;
  /** A hero's controller proxy and query body, from its body plan. */
  addHero(id: EntityId, radius: number, height: number): void;
  addStructure(id: EntityId, pos: Vec3, radius: number, height: number): void;
  remove(id: EntityId): void;
  /** Collide-and-slide for a hero from `feet` by `delta` (Rapier character controller); `egg`: an Egg carrier. */
  moveHero(id: EntityId, feet: Vec3, crouching: boolean, delta: Vec3, egg?: boolean): MoveResult;
  /** True if the hero's capsule (standing or crouched) fits at `feet` without touching solid geometry. */
  fits(id: EntityId, feet: Vec3, crouching: boolean, egg?: boolean): boolean;
  /** Hero positions changed: re-sync the query bodies before the next Layer.Hero query. */
  heroesMoved(): void;
}

const capsuleHalf = (height: number, radius: number): number => Math.max(0, height * HALF - radius);

function primDesc(p: BlockoutPrim): RAPIER.ColliderDesc | null {
  let desc: RAPIER.ColliderDesc | null;
  switch (p.shape) {
    case 'box':
      desc = RAPIER.ColliderDesc.cuboid(p.size.x * HALF, p.size.y * HALF, p.size.z * HALF);
      break;
    case 'ramp':
      desc = RAPIER.ColliderDesc.convexHull(rampVertices(p));
      break;
    case 'cylinder':
      return RAPIER.ColliderDesc.cylinder(p.height * HALF, p.radius).setTranslation(p.centre.x, p.centre.y, p.centre.z);
  }
  return desc?.setTranslation(p.centre.x, p.centre.y, p.centre.z).setRotation(yawRot(p.yaw)) ?? null;
}

/** Wedge: floor = box bottom, slope from the bottom edge at local −z to the top edge at local +z. */
function rampVertices(p: BlockoutPrim & { shape: 'ramp' }): Float32Array {
  const x = p.size.x * HALF;
  const y = p.size.y * HALF;
  const z = p.size.z * HALF;
  return new Float32Array([-x, -y, -z, x, -y, -z, -x, -y, z, x, -y, z, -x, y, z, x, y, z]);
}

/** A ramp's twin for ray queries (D-PHYS-008): the same wedge as a triangle mesh, whose ray cast is exact and safe. */
function rampRayTwin(p: BlockoutPrim & { shape: 'ramp' }): RAPIER.ColliderDesc {
  return RAPIER.ColliderDesc.trimesh(rampVertices(p), RAMP_FACES)
    .setTranslation(p.centre.x, p.centre.y, p.centre.z)
    .setRotation(yawRot(p.yaw));
}

function toRapierShape(s: Shape): RShape {
  switch (s.kind) {
    case 'sphere':
      return new RAPIER.Ball(s.radius);
    case 'capsule':
      return new RAPIER.Capsule(s.halfHeight, s.radius);
    case 'box':
      return new RAPIER.Cuboid(s.halfExtents.x, s.halfExtents.y, s.halfExtents.z);
  }
}

export async function createSpace(ctx: CoreContext): Promise<Space> {
  await RAPIER.init();
  const { map, store } = ctx;
  const gravityFree = { x: 0, y: 0, z: 0 };
  const statics: World = new RAPIER.World(gravityFree);
  const bodies: World = new RAPIER.World(gravityFree);
  /** Collider handle → owning entity, per world. Map prims have no entry (entity null). */
  const staticOwner = new Map<number, EntityId>();
  const bodyOwner = new Map<number, EntityId>();
  const structures = new Map<EntityId, Collider>();
  const heroes = new Map<EntityId, HeroColliders>();
  let staticDirty = true;
  let heroesDirty = true;

  for (const p of map.prims) {
    if (!p.solid) continue;
    const desc = primDesc(p);
    if (!desc) throw new Error(`physics: prim ${JSON.stringify(p)} has no collider shape`);
    const layer = p.blocks === 'movement' ? PHYSICS_LAYERS.movement : p.blocks === 'sight' ? PHYSICS_LAYERS.sight : Layer.World;
    statics.createCollider(desc.setCollisionGroups(groups(layer, p.shape === 'ramp' ? NON_RAY : ALL_LAYERS)));
    if (p.shape === 'ramp') statics.createCollider(rampRayTwin(p).setCollisionGroups(groups(layer, RAY_QUERY)));
  }
  // The Cellar Run's stair heads (GDD §7.15): a slab across the gap that only an Egg carrier's moves collide with.
  for (const o of map.openings ?? []) {
    if (!o.blocksEggCarrier) continue;
    statics.createCollider(
      RAPIER.ColliderDesc.cuboid(o.width * HALF, o.height * HALF, EGG_BLOCKER_DEPTH * HALF)
        .setTranslation(o.centre.x, o.centre.y, o.centre.z)
        .setRotation(yawRot(o.yaw))
        .setCollisionGroups(groups(PHYSICS_LAYERS.eggCarrier, ALL_LAYERS)),
    );
  }

  const kcc: KinematicCharacterController = statics.createCharacterController(CONTROLLER.skin);
  kcc.enableAutostep(GROUND.stepUp, CONTROLLER.stepMinWidth, false);
  kcc.setMaxSlopeClimbAngle(GROUND.maxSlope);
  kcc.setMinSlopeSlideAngle(GROUND.maxSlope);
  kcc.enableSnapToGround(GROUND.snapDown);

  const syncStatic = (): void => {
    if (!staticDirty) return;
    statics.step();
    staticDirty = false;
    slotKey.fill(EMPTY_SLOT);
  };

  const syncBodies = (): void => {
    if (!heroesDirty) return;
    for (const [id, c] of heroes) {
      const h = store.getKind(id, 'hero');
      if (!h) continue;
      c.body.setEnabled(!h.health.dead);
      const height = h.motor.crouching ? c.crouch : c.stand;
      if (height !== c.bodyHeight) {
        c.body.setHalfHeight(capsuleHalf(height, c.radius));
        c.bodyHeight = height;
      }
      c.body.setTranslation({ x: h.pos.x, y: h.pos.y + height * HALF, z: h.pos.z });
    }
    bodies.step();
    heroesDirty = false;
  };

  // ---- Cheap ground for units: every surface top in a cell's column, cached until the statics change. ----
  // A fixed direct-mapped table, not a Map: the Map kept every cell any unit had crossed, so it grew all match (the
  // 30-minute soak's heap climb). A column is a pure function of the statics, so a slot taken by another cell only
  // costs a re-cast; the sim stays deterministic. A column with more than unitGroundTops surfaces is cast every time.
  const cell = CONTROLLER.unitGroundCell;
  const cellsX = Math.ceil((map.bounds.max.x - map.bounds.min.x) / cell) + 1;
  const cellsZ = Math.ceil((map.bounds.max.z - map.bounds.min.z) / cell) + 1;
  const SLOTS = 1 << CONTROLLER.unitGroundSlotBits;
  const TOPS = CONTROLLER.unitGroundTops;
  const slotKey = new Int32Array(SLOTS).fill(EMPTY_SLOT);
  const slotCount = new Uint8Array(SLOTS);
  const slotTops = new Float64Array(SLOTS * TOPS);
  const columnRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const columnTop = map.bounds.max.y + COLUMN_PAD;
  const columnLength = columnTop - map.killY + COLUMN_PAD;
  const tops: number[] = [];

  /** Cast the column of cell (ix, iz) into `tops`, highest first. */
  const cast = (ix: number, iz: number): void => {
    columnRay.origin.x = map.bounds.min.x + (ix + HALF) * cell;
    columnRay.origin.y = columnTop;
    columnRay.origin.z = map.bounds.min.z + (iz + HALF) * cell;
    tops.length = 0;
    statics.intersectionsWithRay(
      columnRay,
      columnLength,
      true,
      (hit) => {
        tops.push(columnTop - hit.timeOfImpact);
        return true;
      },
      undefined,
      MOVE_RAY_GROUPS,
    );
    tops.sort((a, b) => b - a);
  };

  /** Highest cached surface at or below `fromY`, or null. */
  const unitGround = (x: number, z: number, fromY: number): number | null => {
    const ix = Math.min(cellsX - 1, Math.max(0, Math.floor((x - map.bounds.min.x) / cell)));
    const iz = Math.min(cellsZ - 1, Math.max(0, Math.floor((z - map.bounds.min.z) / cell)));
    const key = ix * cellsZ + iz;
    // Fibonacci hashing spreads neighbouring cells across the table.
    const slot = Math.imul(key, FIB_HASH) >>> (INT_BITS - CONTROLLER.unitGroundSlotBits);
    if (slotKey[slot] !== key || slotCount[slot] === UNCACHED) {
      cast(ix, iz);
      slotKey[slot] = key;
      slotCount[slot] = tops.length > TOPS ? UNCACHED : tops.length;
      for (let i = 0; i < Math.min(tops.length, TOPS); i++) slotTops[slot * TOPS + i] = tops[i] ?? 0;
      for (const y of tops) if (y <= fromY) return y;
      return null;
    }
    const n = slotCount[slot] ?? 0;
    for (let i = 0; i < n; i++) {
      const y = slotTops[slot * TOPS + i] ?? 0;
      if (y <= fromY) return y;
    }
    return null;
  };

  /**
   * The highest top a solid's bounds can give a column near each COARSE_M square: a column's surfaces lie inside its
   * solids' footprint boxes, so where this is under a unit's reach, so is every column round it, and unitBlocked answers
   * without looking at them (the same answer, cheaper; the four columns were most of a marching wave's move cost). A box
   * is grown by a cell, as the columns unitBlocked reads stand up to a cell off the point. Structures only raise it: a
   * removed one leaves its squares high, which only means the columns are read there.
   */
  const coarseX = Math.ceil((map.bounds.max.x - map.bounds.min.x) / COARSE_M) + 1;
  const coarseZ = Math.ceil((map.bounds.max.z - map.bounds.min.z) / COARSE_M) + 1;
  const coarseTop = new Float64Array(coarseX * coarseZ).fill(-Infinity);
  const raise = (minX: number, maxX: number, minZ: number, maxZ: number, top: number): void => {
    const grow = cell + COARSE_PAD;
    const x0 = Math.max(0, Math.floor((minX - grow - map.bounds.min.x) / COARSE_M));
    const x1 = Math.min(coarseX - 1, Math.floor((maxX + grow - map.bounds.min.x) / COARSE_M));
    const z0 = Math.max(0, Math.floor((minZ - grow - map.bounds.min.z) / COARSE_M));
    const z1 = Math.min(coarseZ - 1, Math.floor((maxZ + grow - map.bounds.min.z) / COARSE_M));
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = ix * coarseZ + iz;
        coarseTop[k] = Math.max(coarseTop[k] as number, top + COARSE_PAD);
      }
    }
  };
  for (const p of map.prims) {
    if (!p.solid) continue;
    if (p.shape === 'cylinder') {
      raise(p.centre.x - p.radius, p.centre.x + p.radius, p.centre.z - p.radius, p.centre.z + p.radius, p.centre.y + p.height * HALF);
      continue;
    }
    const c = Math.abs(dmath.cos(p.yaw));
    const s = Math.abs(dmath.sin(p.yaw));
    const hx = (p.size.x * c + p.size.z * s) * HALF;
    const hz = (p.size.x * s + p.size.z * c) * HALF;
    raise(p.centre.x - hx, p.centre.x + hx, p.centre.z - hz, p.centre.z + hz, p.centre.y + p.size.y * HALF);
  }

  /**
   * A unit's body at (x, z), from a step over `feet` up to `height`, meets a solid (a wall over a buried floor, a low
   * ceiling). Only where one of the four cells round (x, z) has a surface that high can it (one cell alone let a unit
   * 0.08 m into the Patron's side): there a point test at the bottom of that span against the solids (a ramp's hull: rays
   * meet only its hollow twin, D-PHYS-008), then one ray up for a ceiling over it.
   */
  const bodyRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  const wallRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
  const unitBlocked = (x: number, z: number, feet: number, height: number): boolean => {
    const from = feet + GROUND.stepUp + FEET_CLEAR;
    const cx = Math.floor((x - map.bounds.min.x) / COARSE_M);
    const cz = Math.floor((z - map.bounds.min.z) / COARSE_M);
    if (cx >= 0 && cx < coarseX && cz >= 0 && cz < coarseZ && (coarseTop[cx * coarseZ + cz] as number) <= from) return false;
    const d = cell * HALF;
    const top = Math.max(unitGround(x - d, z - d, Infinity) ?? -Infinity, unitGround(x + d, z - d, Infinity) ?? -Infinity,
      unitGround(x - d, z + d, Infinity) ?? -Infinity, unitGround(x + d, z + d, Infinity) ?? -Infinity);
    if (top <= from) return false;
    bodyRay.origin.x = x;
    bodyRay.origin.y = from;
    bodyRay.origin.z = z;
    let inside = false;
    statics.intersectionsWithPoint(bodyRay.origin, () => !(inside = true), undefined, MOVE_GROUPS);
    return inside || statics.castRay(bodyRay, Math.max(FEET_CLEAR, feet + height - from), true, undefined, MOVE_RAY_GROUPS) !== null;
  };

  /** A unit step to (x, z) with ground g under it, its feet falling to y, leaves its body clear of the solids. */
  const unitFree = (x: number, z: number, g: number | null, y: number, height: number): boolean =>
    !unitBlocked(x, z, g !== null && y <= g + GROUND.snapDown ? g : y, height);

  // ---- Queries. ----
  const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  const heroBody = (id: EntityId | undefined): Collider | undefined => (id === undefined ? undefined : heroes.get(id)?.body);
  const structureCollider = (id: EntityId | undefined): Collider | undefined =>
    id === undefined ? undefined : structures.get(id);

  const raycast: PhysicsService['raycast'] = (origin, dir, maxDistance, mask, ignore) => {
    ray.origin.x = origin.x;
    ray.origin.y = origin.y;
    ray.origin.z = origin.z;
    ray.dir.x = dir.x;
    ray.dir.y = dir.y;
    ray.dir.z = dir.z;
    let best: RayHit | null = null;
    if ((mask & STATIC_LAYERS) !== 0) {
      syncStatic();
      const hit = statics.castRayAndGetNormal(
        ray, maxDistance, true, undefined, rayGroups(mask & STATIC_LAYERS), structureCollider(ignore),
      );
      if (hit) best = rayHit(origin, dir, hit.timeOfImpact, hit.normal, staticOwner.get(hit.collider.handle) ?? null);
    }
    if ((mask & Layer.Hero) !== 0) {
      syncBodies();
      const hit = bodies.castRayAndGetNormal(
        ray, best?.distance ?? maxDistance, true, undefined, queryGroups(Layer.Hero), heroBody(ignore),
      );
      if (hit) best = rayHit(origin, dir, hit.timeOfImpact, hit.normal, bodyOwner.get(hit.collider.handle) ?? null);
    }
    return best;
  };

  let anyHit = false;
  const stopAtHit = (): boolean => {
    anyHit = true;
    return false;
  };
  const blocked: PhysicsService['blocked'] = (origin, dir, maxDistance, mask, ignore) => {
    setVec(ray.origin, origin);
    setVec(ray.dir, dir);
    anyHit = false;
    if ((mask & STATIC_LAYERS) !== 0) {
      syncStatic();
      statics.intersectionsWithRay(ray, maxDistance, true, stopAtHit, undefined, rayGroups(mask & STATIC_LAYERS), structureCollider(ignore));
    }
    if (!anyHit && (mask & Layer.Hero) !== 0) {
      syncBodies();
      bodies.intersectionsWithRay(ray, maxDistance, true, stopAtHit, undefined, queryGroups(Layer.Hero), heroBody(ignore));
    }
    return anyHit;
  };

  const shapeCast: PhysicsService['shapeCast'] = (shape, origin, dir, maxDistance, mask, ignore) => {
    const s = toRapierShape(shape);
    const rot = shape.kind === 'box' ? yawRot(shape.yaw) : IDENTITY;
    let best: RayHit | null = null;
    const consider = (world: World, groupsFor: number, exclude: Collider | undefined, owner: Map<number, EntityId>) => {
      const hit = world.castShape(origin, rot, dir, s, 0, best?.distance ?? maxDistance, true, undefined, groupsFor, exclude);
      if (hit) {
        best = {
          distance: hit.time_of_impact,
          point: { x: hit.witness1.x, y: hit.witness1.y, z: hit.witness1.z },
          normal: { x: hit.normal1.x, y: hit.normal1.y, z: hit.normal1.z },
          entity: owner.get(hit.collider.handle) ?? null,
        };
      }
    };
    if ((mask & STATIC_LAYERS) !== 0) {
      syncStatic();
      consider(statics, queryGroups(mask & STATIC_LAYERS), structureCollider(ignore), staticOwner);
    }
    if ((mask & Layer.Hero) !== 0) {
      syncBodies();
      consider(bodies, queryGroups(Layer.Hero), heroBody(ignore), bodyOwner);
    }
    return best;
  };

  const overlap: PhysicsService['overlap'] = (shape, centre, mask, out) => {
    out.length = 0;
    const s = toRapierShape(shape);
    const rot = shape.kind === 'box' ? yawRot(shape.yaw) : IDENTITY;
    if ((mask & Layer.Structure) !== 0) {
      syncStatic();
      statics.intersectionsWithShape(centre, rot, s, (c) => {
        const id = staticOwner.get(c.handle);
        if (id !== undefined) out.push(id);
        return true;
      }, undefined, queryGroups(Layer.Structure));
    }
    if ((mask & Layer.Hero) !== 0) {
      syncBodies();
      bodies.intersectionsWithShape(centre, rot, s, (c) => {
        const id = bodyOwner.get(c.handle);
        if (id !== undefined) out.push(id);
        return true;
      }, undefined, queryGroups(Layer.Hero));
    }
    return out.sort((a, b) => a - b);
  };

  const groundHeight: PhysicsService['groundHeight'] = (x, z, fromY) => {
    // Walkable surfaces are what heroes and units stand on: movement-only prims count, sight-only ones don't.
    const hit = raycast({ x, y: fromY, z }, { x: 0, y: -1, z: 0 }, Math.max(0, fromY - map.killY), MOVE_MASK);
    return hit ? fromY - hit.distance : null;
  };

  // ---- A Rapier panic fails loudly, once, with context (D-PHYS-008). ----
  // A panic in Rapier's WebAssembly ("unreachable") leaves its memory unusable: every later call threw "memory access out
  // of bounds", hiding the first. The first panic names the call, its arguments and the tick; later calls repeat it.
  let panicked: string | null = null;
  const guard = <A extends unknown[], R>(name: string, fn: (...args: A) => R) => (...args: A): R => {
    if (panicked !== null) throw new Error(`physics: Rapier is unusable after its panic in ${panicked}`);
    try {
      return fn(...args);
    } catch (e) {
      if (!(e instanceof Error) || e.name !== 'RuntimeError' || panicked !== null) throw e;
      panicked = `${name} at tick ${ctx.clock.tick} with ${JSON.stringify(args)}: ${e.message}`;
      throw new Error(`physics: Rapier panicked in ${panicked}`, { cause: e });
    }
  };

  // ---- Hero character move. ----
  const result: MoveResult = {
    moved: { x: 0, y: 0, z: 0 },
    grounded: false,
    hasWall: false,
    wall: { x: 0, y: 0, z: 0 },
  };
  let collision: CharacterCollision | undefined;

  const heroColliders = (id: EntityId): HeroColliders => {
    const c = heroes.get(id);
    if (!c) throw new Error(`physics: entity ${id} has no character controller`);
    return c;
  };

  /**
   * The proxy floats one controller skin above the entity's feet: the controller rests a skin above the ground, so
   * `pos.y` is the real ground contact, and a hero seated exactly on the ground (spawns, teleports) never starts
   * inside the skin, where the controller can stall for a tick.
   */
  const placeProxy = (c: HeroColliders, feet: Vec3, crouching: boolean): void => {
    const height = crouching ? c.crouch : c.stand;
    if (height !== c.proxyHeight) {
      c.proxy.setHalfHeight(capsuleHalf(height, c.radius));
      c.proxyHeight = height;
    }
    c.proxy.setTranslation({ x: feet.x, y: feet.y + height * HALF + CONTROLLER.skin, z: feet.z });
  };

  const moveHero: Space['moveHero'] = (id, feet, crouching, delta, egg = false) => {
    syncStatic();
    const c = heroColliders(id);
    placeProxy(c, feet, crouching);
    kcc.computeColliderMovement(c.proxy, delta, undefined, egg ? EGG_GROUPS : MOVE_GROUPS);
    kcc.computedMovement(result.moved);
    result.grounded = kcc.computedGrounded();
    result.hasWall = false;
    const n = kcc.numComputedCollisions();
    for (let i = 0; i < n; i++) {
      collision = kcc.computedCollision(i, collision) ?? collision;
      if (!collision) continue;
      const nrm = collision.normal1;
      if (nrm.y < WALKABLE_NY && (!result.hasWall || nrm.y < result.wall.y)) {
        setVec(result.wall, nrm);
        result.hasWall = true;
      }
    }
    heroesDirty = true;
    return result;
  };

  const moveCharacter: PhysicsService['moveCharacter'] = (id, delta, out = { pos: { x: 0, y: 0, z: 0 }, grounded: false, wall: null }) => {
    const e = store.get(id);
    if (!e) throw new Error(`physics: moveCharacter on unknown entity ${id}`);
    if (e.kind === 'hero' && heroes.has(id)) {
      const r = moveHero(id, e.pos, e.motor.crouching, delta, e.stats.conditions.has('eggCarrier'));
      out.pos.x = e.pos.x + r.moved.x;
      out.pos.y = e.pos.y + r.moved.y;
      out.pos.z = e.pos.z + r.moved.z;
      out.grounded = r.grounded;
      if (r.hasWall) setVec(out.wall ??= { x: 0, y: 0, z: 0 }, r.wall);
      else out.wall = null;
      return out;
    }
    // Cheap path (units): follow the cached ground; steps up to stepUp, snaps down by snapDown (a displaced unit's walls
    // are units.ts's ray). A step that would put its body inside a solid (a wall taller than stepUp, whose column still
    // holds a floor buried under it) is refused: it slides along the wall (so round a Warden or the Patron) if that is
    // free, else stops; out.wall is the wall's normal. A unit inside a solid already walks on, so it can always get out.
    syncStatic();
    const y = e.pos.y + delta.y;
    const reach = Math.max(y, e.pos.y) + GROUND.stepUp;
    const height = e.kind === 'unit' ? e.unit.height : GROUND.stepUp;
    let x = e.pos.x + delta.x;
    let z = e.pos.z + delta.z;
    let g = unitGround(x, z, reach);
    out.wall = null;
    const steered = (delta.x !== 0 || delta.z !== 0) && !(e.kind === 'unit' && e.stats.sources.has(DISPLACED));
    if (steered && !unitFree(x, z, g, y, height) && !unitBlocked(e.pos.x, e.pos.z, e.pos.y, height)) {
      // The wall's normal: a ray along the step, just over a step it could climb. No normal, no slide.
      const l = dmath.hypot(delta.x, delta.z);
      setVec(wallRay.origin, { x: e.pos.x, y: e.pos.y + GROUND.stepUp + FEET_CLEAR, z: e.pos.z });
      setVec(wallRay.dir, { x: delta.x / l, y: 0, z: delta.z / l });
      const hit = statics.castRayAndGetNormal(wallRay, l + WALL_RAY_PAD, true, undefined, MOVE_RAY_GROUPS);
      const h = hit ? dmath.hypot(hit.normal.x, hit.normal.z) : 0;
      const nx = hit && h > NORMAL_EPS ? hit.normal.x / h : -delta.x / l;
      const nz = hit && h > NORMAL_EPS ? hit.normal.z / h : -delta.z / l;
      const into = Math.min(0, delta.x * nx + delta.z * nz);
      x = e.pos.x + delta.x - into * nx;
      z = e.pos.z + delta.z - into * nz;
      g = unitGround(x, z, reach);
      if (!unitFree(x, z, g, y, height)) {
        x = e.pos.x;
        z = e.pos.z;
        g = unitGround(x, z, reach);
      }
      setVec(out.wall ??= { x: 0, y: 0, z: 0 }, { x: nx, y: 0, z: nz });
    }
    const grounded = g !== null && y <= g + GROUND.snapDown;
    out.pos.x = x;
    out.pos.y = grounded && g !== null ? g : y;
    out.pos.z = z;
    out.grounded = grounded;
    return out;
  };

  return {
    service: {
      raycast: guard('raycast', raycast),
      blocked: guard('blocked', blocked),
      shapeCast: guard('shapeCast', shapeCast),
      overlap: guard('overlap', overlap),
      moveCharacter: guard('moveCharacter', moveCharacter),
      groundHeight: guard('groundHeight', groundHeight),
    },
    addHero: guard('addHero', (id: EntityId, radius: number, height: number): void => {
      const stand = height;
      const crouch = height * CROUCH_SCALE;
      const proxy = statics.createCollider(
        RAPIER.ColliderDesc.capsule(capsuleHalf(stand, radius), radius).setCollisionGroups(groups(0, ALL_LAYERS)),
      );
      const body = bodies.createCollider(
        RAPIER.ColliderDesc.capsule(capsuleHalf(stand, radius), radius).setCollisionGroups(groups(Layer.Hero, ALL_LAYERS)),
      );
      bodyOwner.set(body.handle, id);
      heroes.set(id, {
        radius,
        stand,
        crouch,
        proxy,
        body,
        standShape: new RAPIER.Capsule(capsuleHalf(stand, radius), radius),
        crouchShape: new RAPIER.Capsule(capsuleHalf(crouch, radius), radius),
        proxyHeight: stand,
        bodyHeight: stand,
      });
      heroesDirty = true;
    }),
    addStructure: guard('addStructure', (id: EntityId, pos: Vec3, radius: number, height: number): void => {
      const c = statics.createCollider(
        RAPIER.ColliderDesc.cylinder(height * HALF, radius)
          .setTranslation(pos.x, pos.y + height * HALF, pos.z)
          .setCollisionGroups(groups(Layer.Structure, ALL_LAYERS)),
      );
      staticOwner.set(c.handle, id);
      structures.set(id, c);
      staticDirty = true;
      raise(pos.x - radius, pos.x + radius, pos.z - radius, pos.z + radius, pos.y + height);
    }),
    remove: guard('remove', (id: EntityId): void => {
      const s = structures.get(id);
      if (s) {
        staticOwner.delete(s.handle);
        statics.removeCollider(s, false);
        structures.delete(id);
        staticDirty = true;
      }
      const h = heroes.get(id);
      if (h) {
        bodyOwner.delete(h.body.handle);
        statics.removeCollider(h.proxy, false);
        bodies.removeCollider(h.body, false);
        heroes.delete(id);
        heroesDirty = true;
        // The proxy left the statics world: step it before the next query, or a query can meet the freed collider.
        staticDirty = true;
      }
    }),
    moveHero: guard('moveHero', moveHero),
    fits: guard('fits', (id: EntityId, feet: Vec3, crouching: boolean, egg = false): boolean => {
      syncStatic();
      const c = heroColliders(id);
      const height = crouching ? c.crouch : c.stand;
      const centre = { x: feet.x, y: feet.y + height * HALF + FIT_LIFT, z: feet.z };
      const shape = crouching ? c.crouchShape : c.standShape;
      return statics.intersectionWithShape(centre, IDENTITY, shape, undefined, egg ? EGG_GROUPS : MOVE_GROUPS, c.proxy) === null;
    }),
    heroesMoved() {
      heroesDirty = true;
    },
  };
}

function setVec(out: Vec3, v: Vec3): void {
  out.x = v.x;
  out.y = v.y;
  out.z = v.z;
}

function rayHit(origin: Vec3, dir: Vec3, toi: number, normal: Vec3, entity: EntityId | null): RayHit {
  return {
    distance: toi,
    point: { x: origin.x + dir.x * toi, y: origin.y + dir.y * toi, z: origin.z + dir.z * toi },
    normal: { x: normal.x, y: normal.y, z: normal.z },
    entity,
  };
}
