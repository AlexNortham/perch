/**
 * Test harness for sim/abilities: real core services (store, bus, stats, router, spatial hash) and the abilities
 * system alone, on the flat arena with a fake physics service (flat ground at y = 0, optional walls). It records
 * every effect applied, so tests check combat's and physics' kinds without those systems, and it owns its router,
 * so registering fakes never collides with their real handlers. Used by the co-located tests only.
 */
import { IDLE_COMMAND, LAYERS_SOLID } from '../core/contracts';
import { PHYSICS_LAYERS } from '../data/movement';
import type {
  AbilityDef,
  Effect,
  EffectCause,
  EffectKind,
  EffectOfKind,
  EffectTarget,
  HeroEntity,
  HeroId,
  HeroModule,
  PhysicsService,
  PlayerCommand,
  PlayerTeam,
  RosterSlot,
  SimContext,
  SimEvent,
  System,
  Vec3,
} from '../core/contracts';
import { createEffectRouter } from '../core/effects';
import { createBus } from '../core/events';
import { createRngStreams } from '../core/rng';
import { createSpatialHash } from '../core/spatial';
import { createStatService } from '../core/stats';
import { createStore } from '../core/store';
import { SPATIAL_CELL_SIZE, TICK_RATE } from '../data/core';
import { HEROES } from '../heroes/registry';
import { loadMap } from '../world/map';
import { createAbilitySystem } from './index';

export interface Applied<K extends EffectKind = EffectKind> {
  readonly effect: EffectOfKind<K>;
  readonly target: EffectTarget;
  readonly cause: EffectCause;
  readonly tick: number;
}

/** A wall for the fake physics: blocks rays crossing the plane x = `x` between z0 and z1. */
export interface FakeWall {
  readonly x: number;
  readonly z0: number;
  readonly z1: number;
}
/** A thin floor slab at height `y` over x0…x1, z0…z1: rays hit it from above and below; ground probes land on it. */
export interface FakeFloor {
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

export interface Harness {
  readonly ctx: SimContext;
  readonly system: System;
  /** Every effect applied through the router, in order, nested ones included. */
  readonly applied: Applied[];
  /** Every event emitted since the harness was made. */
  readonly events: SimEvent[];
  readonly walls: FakeWall[];
  /** Floor slabs (and ceilings seen from below). */
  readonly floors: FakeFloor[];
  /** Ivy curtains: hit only by queries that ask for PHYSICS_LAYERS.sight. */
  readonly curtains: FakeWall[];
  /** Spawn a hero (feet at `pos`, facing `yaw`). */
  hero(id: HeroId, team: PlayerTeam, pos: Vec3, yaw?: number): HeroEntity;
  /** Advance `n` ticks; `cmd` is the first tick's command for each listed hero (presses last one tick). */
  step(n?: number, cmd?: readonly (readonly [HeroEntity, Partial<PlayerCommand>])[]): void;
  /** Applied effects of one kind. */
  of<K extends EffectKind>(kind: K): Applied<K>[];
}

/** Builds the four per-slot values (abilities 1–4). */
const four = <T>(f: (slot: number) => T) => Array.from({ length: 4 }, (_, i) => f(i)) as [T, T, T, T];
const TIERS = [{ description: 'T1' }, { description: 'T2' }, { description: 'T3' }] as const;
/** A one-second self buff: the default effect of test abilities. */
export const BUFF: Effect = { kind: 'statMod', id: 'buff', name: 'Buff', stats: [], durationS: 1 };

/** A test ability: a self cast of BUFF on a 10 s cooldown, with `dmg` = 10, overridden by `over`. */
export function ability(over: Partial<AbilityDef> = {}): AbilityDef {
  return {
    id: 'test',
    name: 'Test',
    description: '',
    targeting: 'self',
    range: 0,
    cooldownS: 10,
    charges: 1,
    castS: 0,
    channelS: 0,
    values: { dmg: 10 },
    effects: [BUFF],
    upgrades: [...TIERS],
    hook: false,
    ...over,
  };
}

/** Shrike's placeholder hero with these abilities in slots 1–4 (missing ones are plain test abilities). */
export function kit(abilities: readonly AbilityDef[], hooks?: HeroModule['hooks']): HeroModule {
  const a = four((i) => abilities[i] ?? ability({ id: `t${i}` }));
  return { def: { ...HEROES.shrike.def, abilities: a }, hooks };
}

export interface HarnessOptions {
  /** Replace hero modules (fixture kits). */
  readonly heroes?: Partial<Record<HeroId, HeroModule>>;
  /** Heroes whose hooks get created; default: every overridden hero, on Dawn. */
  readonly roster?: readonly RosterSlot[];
  readonly unlockAbilities?: boolean;
  /** Runs the abilities phase each tick (timing). */
  readonly wrapPhase?: (phase: () => void) => void;
}

export function createHarness(opts: HarnessOptions = {}): Harness {
  const bus = createBus<SimEvent>();
  const store = createStore(bus.emit);
  const clock = { tick: 0, seconds: 0 };
  const spatial = createSpatialHash(SPATIAL_CELL_SIZE);
  const effects = createEffectRouter();
  const applied: Applied[] = [];
  const events: SimEvent[] = [];
  const walls: FakeWall[] = [];
  const floors: FakeFloor[] = [];
  const curtains: FakeWall[] = [];
  const inner = effects.apply;
  effects.apply = (effect: Effect, target: EffectTarget, cause: EffectCause) => {
    applied.push({ effect, target, cause, tick: clock.tick } as Applied);
    inner(effect, target, cause);
  };
  const crossing = (list: readonly FakeWall[], origin: Vec3, dir: Vec3, best: number): number => {
    for (const w of list) {
      if (dir.x === 0) continue;
      const t = (w.x - origin.x) / dir.x;
      const z = origin.z + dir.z * t;
      if (t > 0 && t < best && z >= w.z0 && z <= w.z1) best = t;
    }
    return best;
  };
  const physics: PhysicsService = {
    updraftInReach: () => null,
    raycast(origin, dir, max, mask) {
      let best = Infinity;
      if (dir.y < 0) best = -origin.y / dir.y;
      if ((mask & LAYERS_SOLID) !== 0) {
        best = crossing(walls, origin, dir, best);
        for (const f of floors) {
          if (dir.y === 0) continue;
          const t = (f.y - origin.y) / dir.y;
          const x = origin.x + dir.x * t;
          const z = origin.z + dir.z * t;
          if (t > 0 && t < best && x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) best = t;
        }
      }
      if ((mask & PHYSICS_LAYERS.sight) !== 0) best = crossing(curtains, origin, dir, best);
      if (best > max) return null;
      const point = { x: origin.x + dir.x * best, y: origin.y + dir.y * best, z: origin.z + dir.z * best };
      return { distance: best, point, normal: { x: 0, y: 1, z: 0 }, entity: null };
    },
    blocked(o, d, max, mask, ignore) {
      return this.raycast(o, d, max, mask, ignore) !== null;
    },
    shapeCast: () => null,
    overlap: (_s, _c, _m, out) => {
      out.length = 0;
      return out;
    },
    moveCharacter: (id, d) => {
      const p = store.get(id)?.pos ?? { x: 0, y: 0, z: 0 };
      return { pos: { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }, grounded: true, wall: null };
    },
    groundHeight: (x, z, fromY) => {
      let y = fromY >= 0 ? 0 : null;
      for (const f of floors) if (f.y <= fromY && f.y > (y ?? -Infinity) && x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) y = f.y;
      return y;
    },
  };
  const heroes = { ...HEROES, ...opts.heroes } as Record<HeroId, HeroModule>;
  const roster =
    opts.roster ?? (Object.keys(opts.heroes ?? {}) as HeroId[]).map((hero) => ({ team: 'dawn' as const, hero, controller: 'dummy' as const }));
  const stats = createStatService(store);
  const ctx: SimContext = {
    config: {
      seed: 1,
      map: 'arena',
      roster,
      options: { waves: false, neutrals: false, unlockAbilities: opts.unlockAbilities ?? false, investment: true, startSeeds: null, laneStart: false, prematchS: 0 },
    },
    map: loadMap('arena'),
    heroes,
    clock,
    store,
    bus,
    rng: createRngStreams(1),
    spatial,
    stats,
    effects,
    physics,
    teams: { dawn: { team: 'dawn', flexSlots: 0, emberUntil: 0 }, dusk: { team: 'dusk', flexSlots: 0, emberUntil: 0 } },
    objectives: { nextWaveAt: null, eggAt: null, runesAt: null, rocAt: null },
  };
  const system = createAbilitySystem(ctx);
  events.push(...bus.drain());
  const live: HeroEntity[] = [];

  return {
    ctx,
    system,
    applied,
    events,
    walls,
    floors,
    curtains,
    hero(id, team, pos, yaw = 0) {
      const def = heroes[id].def;
      const s = stats.create(def.stats);
      const slot = (i: number) => {
        const a = def.abilities[i];
        if (!a) throw new Error(`${id} has no ability ${i}`);
        return { ability: a.id, unlocked: false, tier: 0, readyAt: 0, cooldownTicks: 0, charges: a.charges };
      };
      const h = store.spawn({
        kind: 'hero',
        team,
        pos: { ...pos },
        vel: { x: 0, y: 0, z: 0 },
        yaw,
        radius: def.body.radius,
        hero: { heroId: id, slot: live.length, controller: 'dummy' },
        pitch: 0,
        shoulder: 1,
        command: { ...IDLE_COMMAND, yaw },
        health: { hp: s.final.maxHealth, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
        stats: s,
        statuses: [],
        motor: {
          grounded: true,
          crouching: false,
          sliding: false,
          dashing: false,
          mantling: false,
          updraft: null,
          updraftInReach: null,
          climb: null,
          knockedUp: false,
          mode: null,
          attachedTo: null,
          stamina: s.final.stamina,
        },
        weapon: { ammo: s.final.magazine, reloading: false, firing: false },
        abilities: { slots: four(slot), ap: 0, casting: null, channelling: false },
        progress: { level: 1, molts: 0, seeds: 0, netWorth: 0 },
        inventory: { items: [], actives: [null, null, null, null] },
      });
      live.push(h);
      events.push(...bus.drain());
      return h;
    },
    step(n = 1, cmd = []) {
      for (let i = 0; i < n; i++) {
        clock.tick++;
        clock.seconds = clock.tick / TICK_RATE;
        for (const h of live) h.command = { ...h.command, pressed: 0, upgrade: null };
        if (i === 0) {
          for (const [h, c] of cmd) {
            h.command = { ...IDLE_COMMAND, yaw: h.yaw, pitch: h.pitch, ...c };
            h.yaw = h.command.yaw;
            h.pitch = h.command.pitch;
          }
        }
        spatial.rebuild(store.all());
        const phase = system.phases.abilities ?? (() => undefined);
        if (opts.wrapPhase) opts.wrapPhase(phase);
        else phase();
        store.flush();
        events.push(...bus.drain());
      }
    },
    of<K extends EffectKind>(kind: K) {
      return applied.filter((a) => a.effect.kind === kind) as unknown as Applied<K>[];
    },
  };
}
