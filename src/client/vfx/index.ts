/**
 * Combat feedback (client contract `Vfx`): tracers, impacts, beak-shot flashes, hit flashes, pods, areas, summon
 * placeholders, status markers, tethers and movement effects, driven by the drained events and the view. Everything
 * is drawn with five instanced meshes (fx.ts) added to the renderer's scene; mapping.ts decides what an event
 * means, bound.ts redraws what follows entities. Owner: Rendering & VFX.
 */
import { Group } from 'three';
import type { Material } from 'three';
import type { EntityId, EntityView, PlayerTeam, SimView, Vec3 } from '../../sim/core/contracts';
import { HEROES } from '../../sim/heroes/registry';
import type { Renderer, Vfx } from '../app/contracts';
import { entityById } from '../app/loop';
import { hostOf } from '../app/render-host';
import { Bound } from './bound';
import type { Source } from './bound';
import { MARKER_BITS, STATUS_MARKERS } from './constants';
import type { GunClass } from './constants';
import { createDraw, Transients } from './fx';
import { gunClass, mapEvents } from './mapping';
import type { FxSink, Lookup } from './mapping';
import { createSelfTest } from './selftest';
import type { SelfFrame } from './selftest';

const NO_ENTITIES: readonly EntityView[] = [];

/** What the effects read: the current view plus, in the self-test, its synthetic entities. */
class World implements Lookup, Source {
  view: SimView | null = null;
  /** The view before this step's events: their projectiles are gone from `view`. */
  before: SimView | null = null;
  entities: readonly EntityView[] = NO_ENTITIES;
  readonly statusBits = new Map<EntityId, number>();
  readonly barriers = new Set<EntityId>();
  localTeam: PlayerTeam = 'dawn';
  get localHero(): EntityId | null {
    return this.view?.localHero ?? null;
  }
  now: number | null = null;
  podBorn: ReadonlyMap<EntityId, number> | null = null;
  timeScale = 1;
  private self: SelfFrame | null = null;
  private readonly merged: EntityView[] = [];
  private readonly byId = new Map<EntityId, EntityView>();

  entity(id: EntityId): EntityView | undefined {
    return this.byId.get(id) ?? (this.view ? entityById(this.view, id) : undefined);
  }

  hitscan(shooter: EntityId): boolean {
    if (this.self?.hitscan.has(shooter)) return true;
    const hero = this.view?.heroes.find((h) => h.id === shooter);
    return hero ? HEROES[hero.heroId].def.weapon.hitscan : false;
  }

  projectileAbility(owner: EntityId, pos: Vec3): string | null {
    let best: string | null = null;
    let near = Infinity;
    for (const e of this.before?.entities ?? NO_ENTITIES) {
      const p = e.projectile;
      if (!p || p.owner !== owner || p.ability === null) continue;
      const d = Math.hypot(e.pos.x - pos.x, e.pos.y - pos.y, e.pos.z - pos.z);
      if (d < near) {
        near = d;
        best = p.ability;
      }
    }
    return best;
  }

  gun(shooter: EntityId): GunClass {
    const hero = this.view?.heroes.find((h) => h.id === shooter);
    return hero ? gunClass(HEROES[hero.heroId].def.weapon) : 'rifle';
  }

  /** Take this frame's view (and the self-test's extras) and refresh the derived tables. */
  sync(view: SimView, self: SelfFrame | null): void {
    this.view = view;
    this.self = self;
    this.byId.clear();
    this.statusBits.clear();
    this.barriers.clear();
    const me = view.heroes.find((h) => h.id === view.localHero);
    this.localTeam = me?.team ?? 'dawn';
    for (const h of view.heroes) {
      let bits = 0;
      for (const s of h.statuses) {
        const m = STATUS_MARKERS[s.id];
        if (m) bits |= MARKER_BITS[m];
      }
      if (bits !== 0) this.statusBits.set(h.id, bits);
      if (h.barrier > 0) this.barriers.add(h.id);
    }
    if (!self) {
      this.entities = view.entities;
      this.now = null;
      this.podBorn = null;
      return;
    }
    this.merged.length = 0;
    for (const e of view.entities) this.merged.push(e);
    for (const e of self.entities) {
      this.merged.push(e);
      this.byId.set(e.id, e);
    }
    for (const [id, bits] of self.statusBits) this.statusBits.set(id, bits);
    this.entities = this.merged;
    this.now = self.now;
    this.podBorn = self.pods;
  }
}

const noop: Vfx = { onEvents: () => undefined, update: () => undefined, dispose: () => undefined };

export const createVfx = (renderer: Renderer): Vfx => {
  const host = hostOf(renderer);
  if (!host) return noop;
  const root = new Group();
  root.name = 'vfx';
  root.userData['budget'] = 'effects';
  host.scene.add(root);
  const draw = createDraw(root);
  const fx = new Transients();
  const bound = new Bound(draw, fx);
  const world = new World();
  const query = new URLSearchParams(location.search);
  const self = import.meta.env.DEV && query.has('vfxdemo') ? createSelfTest() : null;
  // Dev builds, `?vfxslow=0.1`: effects age at that fraction of real time so captures catch short ones (the sim is untouched).
  const slow = import.meta.env.DEV ? Number(query.get('vfxslow')) || 1 : 1;
  const sink: FxSink = {
    burst: (kind, pos, axis, tint, scale) => fx.burst(kind, pos, axis, tint, scale),
    parts: (parts, pos, axis, tint) => fx.parts(parts, pos, axis, tint),
    tracer: (from, to, colour, width, length) => fx.tracer(from, to, colour, width, length),
    beam: (from, to, colour, width, life) => fx.beam(from, to, colour, width, life),
    hitFlash: (id) => bound.hitFlash(id),
    tether: (source, target, on) => bound.tether(source, target, on),
    carry: (hero, on) => bound.carry(hero, on),
  };
  const layers = Object.values(draw.layers);

  // Runs inside render(), so effects use the frame's own interpolation (update() would be a frame late).
  host.beforeRender = (frame) => {
    const demo = self ? self.frame(frame) : null;
    world.sync(frame.curr, demo);
    world.timeScale = self?.timeScale ?? slow;
    if (demo?.events) mapEvents(demo.events, world, sink);
    for (const l of layers) l.reset();
    bound.frame(frame, world);
    fx.update(frame.dt * world.timeScale, draw);
    for (const l of layers) l.commit();
  };

  return {
    reset() {
      fx.clear();
      bound.reset();
    },
    onEvents(events, view) {
      world.before = world.view;
      world.view = view;
      if (events.length === 0) return;
      mapEvents(events, world, sink);
    },
    update: () => undefined,
    dispose() {
      host.beforeRender = null;
      host.scene.remove(root);
      for (const l of layers) {
        l.mesh.geometry.dispose();
        l.mesh.dispose();
      }
      for (const l of layers) (l.mesh.material as Material).dispose();
    },
  };
};
