/**
 * The model kit (client contract `ModelKit`): procedural low-poly birds built from each hero's BodyPlan, instanced
 * fledglings, and the old team-coloured box for everything else (structures, Patrons, pickups, areas, projectiles
 * and the other units wait for their own models). Rigs and animation live in ../rigs. Owner: Technical Artist.
 */
import type { BufferGeometry, Material, Object3D } from 'three';
import { BoxGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { HERO_IDS, ViewFlag } from '../../../sim/core/contracts';
import type { EntityId, EntityView, HeroId, PlayerTeam, SimView, StructureType } from '../../../sim/core/contracts';
import { STRUCTURE_RADIUS } from '../../../sim/data/world';
import { HEROES } from '../../../sim/heroes/registry';
import type { Frame, ModelKit } from '../../app/contracts';
import { entityById, interpolate } from '../../app/loop';
import { TEAM_COLOURS } from '../palette';
import { BirdRig } from '../rigs/bird-rig';
import { CreatureProxy, FledglingProxy, InstancedKind, PropProxy } from '../rigs/fledgling-rig';
import { DomeGroup, StructureRig } from '../rigs/structure-rig';
import type { Ruin } from '../rigs/structure-rig';
import type { MaterialLibrary } from '../materials';
import { glowMaterial, libraryOpaque, ModelLoader, placeholderGeometry } from './world-mesh';
import type { PieceMake } from './world-mesh';
import type { StructureMaterials } from '../rigs/structure-rig';
import type { BirdBuild } from './bird';
import { dummyMarker } from './dummy';
import type { DummyKind } from './dummy';
import { FLEDGLING, STRUCTURE } from './constants';
import { buildStructure, NEST_CULL, NEST_KINDS, nestGeometry } from './structures';
import type { NestKind } from './structures';
import type { StructureBuild } from './structures';
import { birdMaterials } from './bird-material';
import type { BirdMaterials } from './bird-material';
import { readDebugOptions } from './debug';
import type { DebugOptions } from './debug';
import { FLEDGLING_LOD, FLEDGLING_TYPES, fledglingLevels } from './fledgling';
import { CREATURE_LOD, CREATURE_RADIUS, CREATURE_TYPES, creatureLevels, emberGeometry, PICKUP_CULL, PICKUP_KINDS, PICKUP_MOTION, pickupGeometry, rocBody, rocHead, rocWing } from './creatures';
import type { PickupKind } from './creatures';
import { EmberRig, RocRig } from '../rigs/roc-rig';
import type { RocLevel } from '../rigs/roc-rig';
import type { CreatureType } from './creatures';
import type { FledglingType } from './fledgling';
import { genericBuild, HERO_BUILDS } from './heroes';
import { hitboxOverlay } from './hitboxes';
import { createDebugScene } from './lineup';

const PLACEHOLDER_COLOURS = { dawn: 0xe8a33c, dusk: 0x6d6be0, neutral: 0x9a9a9a } as const;
/** Placeholder box height as a multiple of the entity's radius. */
const HEIGHT_PER_RADIUS = 4;
const MIN_SIZE = 0.2;
const DEBUG_STRUCTURE_SPACING = 12;
const DEBUG_PATRON_SPACING = 26;
const DEBUG_ROW_Z = 14;
const DEBUG_ID_BASE = 900;

export interface ModelKitDebug extends ModelKit {
  /** Show or hide the head sphere and body capsule on every hero model (also on those already created). */
  setHitboxes(on: boolean): void;
}

declare global {
  interface Window {
    /** Dev builds only: QA's switch for the hitbox overlay. */
    __perchModels?: Pick<ModelKitDebug, 'setHitboxes'>;
  }
}

const isHero = (id: string): id is HeroId => (HERO_IDS as readonly string[]).includes(id);
const STRUCTURE_TYPES: readonly string[] = ['hawk', 'heron', 'warden', 'shrine', 'patron'];
const isStructure = (id: string): id is Exclude<StructureType, 'nest'> => STRUCTURE_TYPES.includes(id);
const isFledgling = (id: string): id is FledglingType => (FLEDGLING_TYPES as readonly string[]).includes(id);
const isCreature = (id: string): id is CreatureType => (CREATURE_TYPES as readonly string[]).includes(id);
const isNest = (v: string): v is NestKind => (NEST_KINDS as readonly string[]).includes(v);
const isPickup = (id: string): id is PickupKind => (PICKUP_KINDS as readonly string[]).includes(id);

/** What the kit borrows from the renderer: the material library of the current quality (architecture on structures). */
export interface KitOptions {
  readonly library?: () => MaterialLibrary | null;
  /** Build model pieces in slices in the deferred queue (the game), not at once (tests, tools): D-ART-016. */
  readonly sliced?: boolean;
}

export function createModelKit(overrides: Partial<DebugOptions> = {}, kitOptions: KitOptions = {}): ModelKitDebug {
  const dev = import.meta.env.DEV && typeof location !== 'undefined' ? readDebugOptions(location.search) : null;
  const opt: DebugOptions = { hitboxes: false, lineup: [], wave: 0, yaw: 0, states: [], team: 'dawn', structures: [], ...dev, ...overrides };

  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  let sculptedMats: BirdMaterials | null = null;
  const builds = new Map<string, BirdBuild>();
  const groups = new Map<string, InstancedKind>();
  // Fledglings and creatures share one material: the bird solid surface with a per-instance glow (D-ART-016).
  const loader = new ModelLoader(kitOptions.sliced ?? false);
  let instancedMat: ReturnType<typeof glowMaterial> | null = null;
  const unitMaterial = (): Material => (instancedMat ??= glowMaterial('instance')).material;
  const rigs = new Set<BirdRig>();
  const boxGeometry = new BoxGeometry(1, 1, 1);
  const boxMaterials = {
    dawn: new MeshLambertMaterial({ color: PLACEHOLDER_COLOURS.dawn }),
    dusk: new MeshLambertMaterial({ color: PLACEHOLDER_COLOURS.dusk }),
    neutral: new MeshLambertMaterial({ color: PLACEHOLDER_COLOURS.neutral }),
  };
  const structureMats: StructureMaterials = {
    arch: (): Material => libraryOpaque(kitOptions.library?.() ?? null),
    heart: new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
  };
  const domes = new DomeGroup();
  // Destroyed structures (the sim despawns them as they die): each live structure's rig, its parent and entity, and the
  // ruins left behind for the rest of the match.
  const tracked = new Map<StructureRig, { e: EntityView; parent: Object3D | null }>();
  const ruins: Ruin[] = [];
  const liveIds = new Set<EntityId>();
  let lastView: SimView | null = null;
  const tickWorld = (frame: Frame): void => {
    const v = frame.curr;
    if (v === lastView) return;
    if (lastView && v.tick < lastView.tick) {
      for (const r of ruins) {
        r.removeFromParent();
        r.free();
      }
      ruins.length = 0;
      tracked.clear();
    }
    lastView = v;
    liveIds.clear();
    for (const e of v.entities) if (e.kind === 'structure') liveIds.add(e.id);
    for (const [rig, { e, parent }] of tracked) {
      if (liveIds.has(e.id)) continue;
      tracked.delete(rig);
      if (!parent) continue;
      const r = rig.ruin();
      parent.add(r);
      ruins.push(r);
    }
    for (const r of ruins) r.update(frame.dt);
  };
  const structureBuilds = new Map<string, StructureBuild>();
  const markerMaterial = new MeshBasicMaterial({ vertexColors: true });
  const markers = new Map<string, Mesh>();
  let hitboxes = opt.hitboxes;

  const heroRig = (id: HeroId, team: PlayerTeam): BirdRig => {
    const { body: plan, weapon } = HEROES[id].def;
    const key = `${id}:${team}`;
    let build = builds.get(key);
    if (!build) {
      const make = HERO_BUILDS[id];
      build = make ? make(plan, TEAM_COLOURS[team]) : genericBuild(plan, TEAM_COLOURS[team], HERO_IDS.indexOf(id), HERO_IDS.length);
      builds.set(key, build);
    }
    const rig = new BirdRig(build, plan, build.sculpted ? (sculptedMats ??= birdMaterials()) : material, weapon.fireRate);
    rig.name = id;
    rigs.add(rig);
    return rig;
  };

  const fledglingMake = (type: FledglingType, team: PlayerTeam) => (): BufferGeometry[] => fledglingLevels(type, TEAM_COLOURS[team]);
  const fledglingGroup = (type: FledglingType, team: PlayerTeam): InstancedKind => {
    const key = `${type}:${team}`;
    let g = groups.get(key);
    if (!g) {
      const scale = type === 'slinger' ? FLEDGLING.slingerScale : type === 'mender' ? FLEDGLING.menderScale : 1;
      g = new InstancedKind([placeholderGeometry(), placeholderGeometry()], unitMaterial(), FLEDGLING.nominalRadius * scale, FLEDGLING_LOD, FLEDGLING.capacity, Infinity, () => loader.get(`fledgling:${key}`, fledglingMake(type, team)));
      groups.set(key, g);
    }
    return g;
  };
  const rocLevel = (l: 0 | 1 | 2) => (): RocLevel => ({ body: rocBody(l), head: rocHead(l), wings: ([1, -1] as const).map((side) => [rocWing(side, 'folded', l), rocWing(side, 'mantled', l), rocWing(side, 'spread', l)] as const) });
  // Nests, Bell Feeders and small pickups: one level each, drawn to their cull distance.
  const propKind = (key: string, make: () => BufferGeometry, cull: number): InstancedKind => {
    let g = groups.get(key);
    if (!g) {
      g = new InstancedKind([placeholderGeometry()], unitMaterial(), 1, [0], FLEDGLING.capacity, cull, () => loader.get(key, () => [make()]));
      groups.set(key, g);
    }
    return g;
  };
  const creatureKind = (type: CreatureType): InstancedKind => {
    let g = groups.get(type);
    if (!g) {
      g = new InstancedKind([placeholderGeometry(), placeholderGeometry()], unitMaterial(), CREATURE_RADIUS[type], CREATURE_LOD, FLEDGLING.capacity, Infinity, () => loader.get(type, () => creatureLevels(type)));
      groups.set(type, g);
    }
    return g;
  };

  // In the game, build what a match will need ahead of it, in slices after what the map needs now.
  if (loader.sliced) {
    for (const team of ['dawn', 'dusk'] as const) for (const type of FLEDGLING_TYPES) loader.prewarm(`fledgling:${type}:${team}`, fledglingMake(type, team));
    for (const type of CREATURE_TYPES) loader.prewarm(type, () => creatureLevels(type));
    for (const l of [0, 1, 2] as const) loader.prewarm(`roc:${l}`, rocLevel(l));
    loader.prewarm('ember', emberGeometry);
    for (const v of NEST_KINDS) loader.prewarm(`nest:${v}`, () => [nestGeometry(v)]);
    for (const t of PICKUP_KINDS) loader.prewarm(`pickup:${t}`, () => [pickupGeometry(t)]);
  }

  /** Practice Hub targets (controller 'dummy'): rings on the real hitboxes, red for the enemy, teal for the ally. */
  const syncDummy = (rig: BirdRig, kind: DummyKind | null): void => {
    const existing = rig.squash.getObjectByName('dummyMarker');
    if (existing && existing.userData['kind'] === kind) return;
    existing?.removeFromParent();
    if (!kind) return;
    const key = `${rig.name}:${kind}`;
    let m = markers.get(key);
    if (!m) {
      m = new Mesh(dummyMarker(rig.plan, kind), markerMaterial);
      m.name = 'dummyMarker';
      m.userData['kind'] = kind;
      m.frustumCulled = false;
      markers.set(key, m);
    }
    // One marker mesh per hero and kind, shared if two rigs want it: clone the mesh (the geometry stays shared).
    const own = m.parent ? m.clone() : m;
    rig.squash.add(own);
  };

  const syncHitboxes = (rig: BirdRig): void => {
    const existing = rig.squash.getObjectByName('hitboxes');
    if (hitboxes && !existing) rig.squash.add(hitboxOverlay(rig.plan));
    else if (existing) existing.visible = hitboxes;
  };

  const debugScene =
    opt.lineup.length > 0 || opt.wave > 0
      ? createDebugScene(opt, (id) => heroRig(id, opt.team), (type, team) => new FledglingProxy(fledglingGroup(type, team)), syncHitboxes)
      : null;

  /** Dev display row of structures (modelStructure=…), posed through the same rigs as the real ones. */
  let structRow: { rig: StructureRig; e: EntityView }[] | null = null;
  const poseStructureRow = (parent: Object3D, at: Object3D, frame: Frame, t: number): void => {
    if (!structRow) {
      let x = 0;
      structRow = opt.structures.map((token) => {
        const [type = '', states = ''] = token.split(':');
        const flags = states.split('+');
        if (!isStructure(type)) return null;
        const body = { radius: STRUCTURE_RADIUS[type], height: STRUCTURE.hawkColumn };
        const step = type === 'patron' ? DEBUG_PATRON_SPACING : DEBUG_STRUCTURE_SPACING;
        x += step / 2;
        const e = {
          id: DEBUG_ID_BASE + x, kind: 'structure', team: opt.team, type, pos: { x: at.position.x + x, y: at.position.y, z: at.position.z + DEBUG_ROW_Z },
          vel: { x: 0, y: 0, z: 0 }, yaw: Math.PI, pitch: 0, radius: body.radius, hp: 1, maxHp: 1, shield: 0, flags: 0, mode: null, seenBy: 3,
          structure: {
            type, lane: null, phase: flags.includes('p2') ? 2 : 1, body, target: flags.includes('target') ? 1 : null, broodWard: flags.includes('ward'),
            ...(flags.includes('tr') && { transitionUntil: Number.MAX_SAFE_INTEGER }),
            weakPoint: flags.includes('p2') ? { centre: { x: at.position.x + x, y: at.position.y + STRUCTURE.patronHeartUp, z: at.position.z + DEBUG_ROW_Z - STRUCTURE.patronHeartForward }, radius: 1 } : null,
          },
        } as EntityView;
        x += step / 2;
        const rig = kit.create(e) as StructureRig;
        parent.add(rig);
        return { rig, e };
      }).filter((s): s is { rig: StructureRig; e: EntityView } => s !== null);
    }
    for (const { rig, e } of structRow) {
      rig.position.set(e.pos.x, e.pos.y, e.pos.z);
      rig.rotation.y = e.yaw;
      rig.animate(e, frame.dt, t, frame.curr);
    }
  };

  const kit: ModelKitDebug = {
    create(entity) {
      if (entity.kind === 'hero' && isHero(entity.type) && entity.team !== 'neutral') {
        const rig = heroRig(entity.type, entity.team);
        syncHitboxes(rig);
        return rig;
      }
      if (entity.kind === 'unit' && isFledgling(entity.type) && entity.team !== 'neutral') {
        return new FledglingProxy(fledglingGroup(entity.type, entity.team));
      }
      if (entity.kind === 'unit' && isCreature(entity.type)) return new CreatureProxy(creatureKind(entity.type));
      // A decoy is 'a decoy of you' (GDD Lyrebird, the only hero that summons one): the Lyrebird in its flock's colours.
      if (entity.kind === 'unit' && entity.type === 'decoy' && entity.team !== 'neutral') return heroRig('lyrebird', entity.team);
      if (entity.kind === 'unit' && entity.type === 'roc') return new RocRig((l) => loader.get(`roc:${l}`, rocLevel(l as 0 | 1 | 2)));
      if (entity.kind === 'pickup' && entity.type === 'ember') return new EmberRig(() => loader.get('ember', emberGeometry));
      if (entity.kind === 'structure' && entity.type === 'nest' && isNest(entity.variant ?? '')) {
        const v = entity.variant as NestKind;
        return new PropProxy(propKind(`nest:${v}`, () => nestGeometry(v), NEST_CULL[v]), { bob: 0, spin: 0, glow: v === 'feeder' ? 'lit' : v === 'keepsake' ? 'always' : 'none' });
      }
      if (entity.kind === 'pickup' && isPickup(entity.type)) {
        const m = PICKUP_MOTION[entity.type];
        const type = entity.type;
        return new PropProxy(propKind(`pickup:${type}`, () => pickupGeometry(type), PICKUP_CULL[type]), { bob: m.bob, spin: m.spin, glow: m.glow ? 'always' : 'none' });
      }
      if (entity.kind === 'structure' && isStructure(entity.type) && entity.team !== 'neutral') {
        const body = entity.structure?.body ?? { radius: STRUCTURE_RADIUS[entity.type], height: STRUCTURE.hawkColumn };
        const key = `${entity.type}:${entity.team}:${body.radius}:${body.height}`;
        let build = structureBuilds.get(key);
        if (!build) {
          build = buildStructure(entity.type, entity.team, TEAM_COLOURS[entity.team], body);
          structureBuilds.set(key, build);
        }
        return new StructureRig(build, structureMats, domes, <T,>(k: string, make: PieceMake<T>): T | null => loader.get(`${key}:${k}`, make), (k) => loader.forget(`${key}:${k}`));
      }
      const mesh = new Mesh(boxGeometry, boxMaterials[entity.team]);
      const size = Math.max(MIN_SIZE, entity.radius * 2);
      mesh.scale.set(size, Math.max(MIN_SIZE, entity.radius * HEIGHT_PER_RADIUS), size);
      return mesh;
    },
    pose(model, entity, frame) {
      tickWorld(frame);
      const t = frame.prev.seconds + (frame.curr.seconds - frame.prev.seconds) * frame.alpha;
      if (model instanceof BirdRig) {
        const before = entityById(frame.prev, entity.id);
        model.animate(entity, frame.dt, t, before !== undefined && entity.hp < before.hp);
        syncHitboxes(model);
        const heroView = frame.curr.heroes.find((h) => h.id === entity.id);
        const viewerTeam = frame.curr.heroes.find((h) => h.id === frame.curr.localHero)?.team;
        syncDummy(model, heroView?.controller === 'dummy' ? (heroView.team === viewerTeam ? 'ally' : 'enemy') : null);
        const hidden = (entity.flags & ViewFlag.Invisible) !== 0 && (entity.flags & ViewFlag.Revealed) === 0;
        const viewer = frame.curr.localHero === null ? undefined : entityById(frame.curr, frame.curr.localHero);
        model.visible = !hidden || viewer?.team === entity.team;
        if (opt.structures.length > 0 && model.parent && entity.id === (frame.curr.localHero ?? entity.id)) poseStructureRow(model.parent, model, frame, t);
        if (debugScene && model.parent) {
          if (opt.lineup.length > 0) model.visible = false;
          if (entity.id === (frame.curr.localHero ?? entity.id)) debugScene.update(model.parent, model, frame, t);
        }
      } else if (model instanceof StructureRig) {
        if (liveIds.has(entity.id)) tracked.set(model, { e: entity, parent: model.parent ?? tracked.get(model)?.parent ?? null });
        model.animate(entity, frame.dt, t, frame.curr);
      } else if (model instanceof FledglingProxy) {
        model.animate(entity, t);
      } else if (model instanceof CreatureProxy) {
        model.animate(entity, t, frame.dt);
      } else if (model instanceof RocRig) {
        model.animate(entity, frame.dt, t);
      } else if (model instanceof EmberRig) {
        model.animate(entity, t);
      } else if (model instanceof PropProxy) {
        model.animate(entity, t);
      } else {
        const p = interpolate(frame, entity);
        model.position.set(p.pos.x, p.pos.y + model.scale.y / 2, p.pos.z);
        model.rotation.y = p.yaw;
      }
    },
    setHitboxes(on) {
      hitboxes = on;
      for (const rig of rigs) syncHitboxes(rig);
    },
  };
  if (import.meta.env.DEV && typeof window !== 'undefined') window.__perchModels = { setHitboxes: kit.setHitboxes };
  return kit;
}
