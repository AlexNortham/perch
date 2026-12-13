import { Color, Group, Matrix4, Vector3 } from 'three';
import type { InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { EntityId, EntityView, SimEvent, Team, Vec3 } from '../../sim/core/contracts';
import { ViewFlag } from '../../sim/core/contracts';
import type { Frame } from '../app/contracts';
import { Bound } from './bound';
import type { Source } from './bound';
import { AREA, CAPACITY, GUN, HIT_FLASH, TRACER, TRANSIENT_CAPACITY } from './constants';
import { HEROES } from '../../sim/heroes/registry';
import { ENEMY_RED } from '../app/palette';
import type { BurstKind } from './constants';
import { drawnByVfx } from '../app/drawn';
import { createDraw, Transients } from './fx';
import { gunClass, mapEvents } from './mapping';
import type { FxSink, Lookup } from './mapping';

const v = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
const ent = (id: number, kind: EntityView['kind'], type: string, team: Team = 'dawn', pos: Vec3 = v(), flags = 0): EntityView => ({
  id, kind, team, type, pos, vel: v(), yaw: 0, pitch: 0, radius: 0.5, hp: 1, maxHp: 1, shield: 0, flags, mode: null, seenBy: 3,
});

function harness(entities: EntityView[], hitscan: number[] = []) {
  const byId = new Map<EntityId, EntityView>(entities.map((e) => [e.id, e]));
  const lookup: Lookup = { entity: (id) => byId.get(id), hitscan: (id) => hitscan.includes(id), localTeam: 'dawn' };
  const log: { kind: string; detail?: unknown }[] = [];
  const sink: FxSink = {
    burst: (kind: BurstKind, pos) => log.push({ kind: `burst:${kind}`, detail: pos }),
    tracer: (from, to, colour) => log.push({ kind: 'tracer', detail: { from, to, colour } }),
    hitFlash: (id) => log.push({ kind: 'hitFlash', detail: id }),
    tether: (s, t, on) => log.push({ kind: on ? 'tether' : 'untether', detail: [s, t] }),
  };
  const run = (events: SimEvent[]): string[] => {
    log.length = 0;
    mapEvents(events, lookup, sink);
    return log.map((l) => l.kind);
  };
  return { run, log };
}

const fired = (shooter: number): SimEvent => ({ type: 'weapon.fired', shooter, muzzle: v(0, 1, 0), dir: v(0, 0, 1) });
const impact = (owner: number, target: number | null, beakShot = false, via?: 'weapon' | 'ability'): SimEvent => ({
  type: 'projectile.impact', owner, pos: v(0, 1, 20), normal: v(0, 0, -1), target, beakShot, ...(via ? { via } : {}),
});
const damage = (source: number, target: number, via: 'unit' | 'structure' | 'weapon' | 'status'): SimEvent => ({
  type: 'damage.applied', source, sourceTeam: 'dawn', target, targetKind: 'hero', amount: 1, absorbed: 0, damageType: 'talon', via,
  ability: null, item: null, beakShot: false, weakPoint: false, proc: false, lethal: false, pos: v(0, 1, 3),
});

describe('event to effect mapping', () => {
  const world = [ent(1, 'hero', 'shrike'), ent(2, 'hero', 'owl', 'dusk'), ent(3, 'structure', 'warden', 'dusk'), ent(4, 'pickup', 'pod', 'dusk'), ent(5, 'unit', 'scrapper'), ent(6, 'unit', 'slinger'), ent(7, 'unit', 'scrapper', 'dusk', v(0, 0, 1.2))];

  it('draws a muzzle flash and one tracer per hitscan impact, none for projectile guns', () => {
    const h = harness(world, [1]);
    expect(h.run([fired(1), impact(1, 2), impact(1, null)])).toEqual(['burst:muzzleRifle', 'tracer', 'tracer', 'burst:impactBody', 'burst:impactWorld']);
    expect(h.run([fired(2), impact(2, null)])).toEqual(['burst:muzzleRifle', 'burst:impactWorld']);
  });

  it('draws a tracer to full range when a hitscan shot hits nothing, and passes through pods', () => {
    const h = harness(world, [1]);
    h.run([fired(1)]);
    const miss = h.log.find((l) => l.kind === 'tracer')?.detail as { to: Vec3 };
    expect(miss.to.z).toBeCloseTo(TRACER.missLength);
    expect(h.run([fired(1), impact(1, 4)])).toEqual(['burst:muzzleRifle', 'tracer']);
  });

  it('draws one straight tracer per weapon.traces end from the real muzzle, hits and misses, instead of the impact scan', () => {
    const h = harness(world, [1]);
    const traces: SimEvent = { type: 'weapon.traces', shooter: 1, muzzle: v(0, 1, 0), ends: [v(0.5, 1, 8), v(1, 1, 60), v(-1, 1, 60)] };
    expect(h.run([fired(1), traces, impact(1, null)])).toEqual(['burst:muzzleRifle', 'tracer', 'tracer', 'tracer', 'burst:impactWorld']);
    expect((h.log[1]?.detail as { from: Vec3; to: Vec3 }).from).toEqual(v(0, 1, 0));
    expect((h.log[1]?.detail as { to: Vec3 }).to.z).toBe(8);
  });

  it('shows parry start, success and whiff, and a melee whiff, distinctly', () => {
    const h = harness(world, [1]);
    const parry = (outcome: 'start' | 'success' | 'whiff'): SimEvent => ({ type: 'parry', hero: 1, outcome, attacker: null });
    expect(h.run([parry('start'), parry('success'), parry('whiff')])).toEqual(['burst:parryStart', 'burst:parry', 'burst:parryWhiff']);
    expect(h.run([{ type: 'melee', attacker: 1, heavy: false, target: null, parried: false }])).toEqual(['burst:whiff']);
  });

  it('draws structure attacks from their real origin to their point', () => {
    const h = harness(world, [1]);
    expect(h.run([{ type: 'structure.attack', structure: 3, attack: 'bolt', origin: v(0, 3, 0), point: v(0, 1, 9), impactAt: 5 }])).toEqual(['tracer']);
    expect(h.run([{ type: 'structure.attack', structure: 3, attack: 'stomp', origin: v(0, 3, 0), point: v(0, 0, 3), impactAt: 5 }])).toEqual(['burst:structureBlast']);
  });

  it('tints enemy tracers red-ish and allied ones gold-white', () => {
    const h = harness(world, [1, 2]);
    h.run([fired(1)]);
    expect((h.log[1]?.detail as { colour: number }).colour).toBe(TRACER.ally);
    h.run([fired(2)]);
    expect((h.log[1]?.detail as { colour: number }).colour).toBe(TRACER.enemy);
  });

  it('gives beak shots their own flash, structures chips and pods nothing at the impact', () => {
    const h = harness(world, [1]);
    expect(h.run([impact(1, 2, true)])).toEqual(['burst:beakFlash', 'burst:impactBody']);
    expect(h.run([impact(1, 3)])).toEqual(['burst:impactStructure']);
    expect(h.run([impact(1, 4)])).toEqual([]);
  });

  it('flashes whatever is hit, except by status ticks', () => {
    const h = harness(world);
    expect(h.run([damage(1, 2, 'weapon')])).toEqual(['hitFlash']);
    expect(h.run([damage(1, 2, 'status')])).toEqual([]);
  });

  it('draws fledgling attacks: a swipe up close, a tracer for slingers and structures', () => {
    const h = harness(world);
    expect(h.run([damage(5, 2, 'unit')])).toEqual(['hitFlash', 'burst:swipe']);
    expect(h.run([damage(6, 2, 'unit')])).toEqual(['hitFlash', 'tracer']);
    expect(h.run([damage(3, 1, 'structure')])).toEqual(['hitFlash', 'tracer']);
  });

  it('pops secured pods and crunches denied ones', () => {
    const h = harness(world);
    const pod = (outcome: 'secured' | 'denied'): SimEvent => ({ type: 'pod.resolved', pod: 4, by: 1, outcome, pos: v(0, 1, 0) });
    expect(h.run([pod('secured')])).toEqual(['burst:podSecured']);
    expect(h.run([pod('denied')])).toEqual(['burst:podDenied']);
  });

  it('maps movement and tethers', () => {
    const h = harness(world);
    const move = (action: 'dash' | 'land' | 'updraftBoost' | 'slide'): SimEvent => ({ type: 'movement', hero: 1, action });
    expect(h.run([move('dash'), move('land'), move('updraftBoost'), move('slide')])).toEqual([
      'burst:dash', 'burst:dashKick', 'burst:dust', 'burst:updraftBoost', 'burst:slideStart', 'burst:slideSpark',
    ]);
    expect(h.run([{ type: 'tether', source: 1, target: 2, ability: null, stage: 'start' }, { type: 'tether', source: 1, target: 2, ability: null, stage: 'end' }])).toEqual(['tether', 'untether']);
  });

  it('reads each bird\'s gun class from its weapon data', () => {
    expect(gunClass(HEROES.albatross.def.weapon)).toBe('shotgun');
    expect(gunClass(HEROES.kiwi.def.weapon)).toBe('shotgun');
    expect(gunClass(HEROES.starling.def.weapon)).toBe('rifle');
    expect(gunClass(HEROES.woodpecker.def.weapon)).toBe('auto');
    expect(gunClass(HEROES.swift.def.weapon)).toBe('auto');
    expect(gunClass(HEROES.owl.def.weapon)).toBe('marksman');
    expect(gunClass(HEROES.frigatebird.def.weapon)).toBe('marksman');
    expect(gunClass(HEROES.hornbill.def.weapon)).toBe('rifle');
  });

  it('gives each gun class its own muzzle flash and tracer size, and the local bird a smaller flash', () => {
    const shots: { kind: string; scale: number | undefined; width?: number; length?: number }[] = [];
    const lookup: Lookup = {
      entity: (id) => world.find((e) => e.id === id), hitscan: () => true, localTeam: 'dawn', localHero: 1,
      gun: (id) => (id === 1 ? 'rifle' : 'shotgun'),
    };
    const sink: FxSink = {
      burst: (kind, _pos, _axis, _tint, scale) => shots.push({ kind, scale }),
      tracer: (_f, _t, _c, width, length) => shots.push({ kind: 'tracer', scale: undefined, width, ...(length !== undefined && { length }) }),
      hitFlash: () => undefined,
      tether: () => undefined,
    };
    mapEvents([fired(1), fired(2)], lookup, sink);
    expect(shots.map((x) => x.kind)).toEqual(['muzzleRifle', 'tracer', 'muzzleShotgun', 'tracer']);
    expect(shots[0]?.scale).toBeLessThan(1);
    expect(shots[2]?.scale).toBe(1);
    expect(shots[3]?.width).toBeCloseTo(TRACER.width * GUN.shotgun.width);
    expect(shots[3]?.length).toBeCloseTo(TRACER.coreLength * GUN.shotgun.length);
  });

  it('gives every movement technique (W11, D-PHYS-003) its own effect', () => {
    const actions = ['dash', 'airDash', 'dashEnd', 'dashJump', 'downDash', 'jump', 'airJump', 'bunnyHop', 'slideHop', 'wallJump', 'land', 'hardLand', 'slide', 'slideEnd', 'mantle', 'mantleGlide', 'updraftOn', 'updraftBoost', 'climbOn', 'teleport', 'wallSlam', 'instantAirDash', 'dashCancel', 'shortHop', 'edgeBoost', 'cornerBoost', 'mantleBoost'] as const;
    for (const action of actions) {
      const h = harness(world);
      expect(h.run([{ type: 'movement', hero: 1, action, dir: v(0, 0, 1), speed: 12, vy: 0 }]), action).not.toEqual([]);
    }
    const h = harness(world);
    expect(h.run([{ type: 'movement', hero: 1, action: 'airDash', dir: v(1, 0, 0), speed: 14, vy: 4 }])).toEqual(['burst:airDash']);
    expect(h.run([{ type: 'movement', hero: 1, action: 'wallJump', dir: v(1, 0, 0), speed: 8, vy: 6 }])).toEqual(['burst:wallJump']);
    expect(h.run([{ type: 'movement', hero: 1, action: 'hardLand', dir: v(1, 0, 0), speed: 2, vy: 0, fallSpeed: 20 }])).toEqual(['burst:hardLand']);
  });

  it('scales a landing with its fall speed, and turns speed lines on and off with carried momentum', () => {
    const scales: (number | undefined)[] = [];
    const carried: boolean[] = [];
    const lookup: Lookup = { entity: (id) => world.find((e) => e.id === id), hitscan: () => false, localTeam: 'dawn' };
    const sink: FxSink = {
      burst: (_k, _p, _a, _t, scale) => scales.push(scale), tracer: () => undefined, hitFlash: () => undefined, tether: () => undefined,
      carry: (_hero, on) => carried.push(on),
    };
    const land = (fallSpeed: number): SimEvent => ({ type: 'movement', hero: 1, action: 'land', dir: v(0, 0, 1), speed: 0, vy: 0, fallSpeed });
    mapEvents([land(4), land(8), land(11)], lookup, sink);
    expect(scales[0]).toBeLessThan(scales[1] ?? 0);
    expect(scales[1]).toBeLessThan(scales[2] ?? 0);
    mapEvents([{ type: 'movement', hero: 1, action: 'carryStart', dir: v(0, 0, 1), speed: 11, vy: 0 }, { type: 'movement', hero: 1, action: 'carryEnd', dir: v(0, 0, 1), speed: 6, vy: 0 }], lookup, sink);
    expect(carried).toEqual([true, false]);
  });

  it('streams a dash trail behind a dashing bird and speed lines behind one carrying momentum, never the local bird', () => {
    const live = (local: number | null, flags: number, carry: boolean): number => {
      const fx = new Transients();
      const bound = new Bound(createDraw(new Group()), fx);
      const bird = { ...ent(1, 'hero', 'swift', 'dawn', v(), flags), vel: v(0, 0, 14) };
      if (carry) bound.carry(1, true);
      const view = { entities: [bird], seconds: 1, localHero: local } as unknown as Frame['curr'];
      const src: Source = { entity: () => bird, entities: [bird], statusBits: new Map(), barriers: new Set(), localTeam: 'dawn', now: null, podBorn: null, timeScale: 1 };
      for (let i = 0; i < 12; i++) bound.frame({ prev: view, curr: view, alpha: 1, dt: 1 / 60 }, src);
      return fx.liveCount;
    };
    expect(live(null, 0, false)).toBe(0);
    expect(live(null, ViewFlag.Dashing, false)).toBeGreaterThan(0);
    expect(live(null, 0, true)).toBeGreaterThan(0);
    expect(live(1, ViewFlag.Dashing, true)).toBe(0);
  });

  it('ignores events about entities it cannot find', () => {
    expect(harness([]).run([{ type: 'movement', hero: 99, action: 'dash' }, { type: 'melee', attacker: 99, heavy: false, target: null, parried: false }])).toEqual([]);
  });
});

describe('pooling', () => {
  it('never grows under sustained fire: the ring and the instance buffers stay at their capacity', () => {
    const fx = new Transients();
    const draw = createDraw(new Group());
    const recs = fx.recs;
    const buffers = Object.values(draw.layers).map((l) => l.mesh.instanceMatrix.array);
    for (let frame = 0; frame < 600; frame++) {
      for (let i = 0; i < 10; i++) {
        fx.tracer(v(), v(0, 0, 50), TRACER.ally, TRACER.width);
        fx.burst('impactBody', v(0, 1, 50), v(0, 0, -1), 0);
        fx.burst('beakFlash', v(0, 1, 50), null, 0);
      }
      for (const l of Object.values(draw.layers)) l.reset();
      fx.update(1 / 60, draw);
      for (const l of Object.values(draw.layers)) l.commit();
    }
    expect(fx.recs).toBe(recs);
    expect(fx.recs.length).toBe(TRANSIENT_CAPACITY);
    expect(fx.liveCount).toBeLessThanOrEqual(TRANSIENT_CAPACITY);
    for (const [shape, l] of Object.entries(draw.layers)) {
      expect(l.mesh.count).toBeLessThanOrEqual(CAPACITY[shape as keyof typeof CAPACITY]);
    }
    expect(Object.values(draw.layers).map((l) => l.mesh.instanceMatrix.array)).toEqual(buffers);
  });

  it('retires effects after their life and draws nothing once they are gone', () => {
    const fx = new Transients();
    const draw = createDraw(new Group());
    fx.tracer(v(), v(0, 0, 10), TRACER.ally, TRACER.width);
    expect(fx.liveCount).toBe(1);
    fx.update(1, draw);
    expect(fx.liveCount).toBe(0);
  });

  it('drops instances past capacity instead of growing', () => {
    const draw = createDraw(new Group());
    const q = draw.layers.sphere.mesh.quaternion;
    for (let i = 0; i < CAPACITY.sphere + 50; i++) draw.layers.sphere.push(q, 0, 0, 0, 1, 1, 1, 1, 1, 1);
    expect(draw.layers.sphere.n).toBe(CAPACITY.sphere);
  });
});

describe('bound visuals', () => {
  const frameOf = (entities: EntityView[]): Frame => {
    const view = { entities, seconds: 1 } as unknown as Frame['curr'];
    return { prev: view, curr: view, alpha: 1, dt: 1 / 60 };
  };
  const source = (entities: EntityView[]): Source => ({
    entity: (id) => entities.find((e) => e.id === id), entities, statusBits: new Map(), barriers: new Set(), localTeam: 'dawn', now: null, podBorn: null, timeScale: 1,
  });
  const drawn = (entities: EntityView[]): number => {
    const draw = createDraw(new Group());
    const bound = new Bound(draw, new Transients());
    bound.frame(frameOf(entities), source(entities));
    return Object.values(draw.layers).reduce((n, l) => n + l.n, 0);
  };

  it('draws projectiles, pods, areas and summons from the view, and markers from flags', () => {
    expect(drawn([ent(1, 'projectile', '')])).toBeGreaterThan(0);
    expect(drawn([ent(2, 'pickup', 'pod')])).toBe(2);
    for (const shape of ['sphere', 'cylinder', 'cone', 'ring', 'box']) expect(drawn([ent(3, 'area', shape)])).toBeGreaterThan(0);
    for (const summon of ['trap', 'turret', 'wall']) expect(drawn([ent(4, 'unit', summon)])).toBeGreaterThan(0);
    expect(drawn([ent(5, 'unit', 'scrapper')])).toBe(0);
    expect(drawn([ent(5, 'unit', 'scrapper', 'dusk', v(), ViewFlag.Stunned)])).toBe(3);
    expect(drawn([ent(5, 'unit', 'scrapper', 'dusk', v(), ViewFlag.Stunned | ViewFlag.Dead)])).toBe(0);
  });

  it('leaves the shapes it draws to the entity layer to skip', () => {
    expect(drawnByVfx(ent(1, 'projectile', ''))).toBe(true);
    expect(drawnByVfx(ent(1, 'pickup', 'pod'))).toBe(true);
    expect(drawnByVfx(ent(1, 'pickup', 'egg'))).toBe(false);
    expect(drawnByVfx(ent(1, 'unit', 'decoy'))).toBe(false);
    expect(drawnByVfx(ent(1, 'hero', 'shrike'))).toBe(false);
  });
});

describe('effect readability (G16, G17, style guide §10.7)', () => {
  // The default view: 90° horizontal at 16:9, 1080 px high.
  const HEIGHT_PX = 1080;
  const ASPECT = 16 / 9;
  const pxPerMetreAt = (d: number): number => HEIGHT_PX / (2 * d * (Math.tan(Math.PI / 4) / ASPECT));
  const instances = (layer: { n: number; mesh: InstancedMesh }): { scale: Vector3; colour: number }[] => {
    const out: { scale: Vector3; colour: number }[] = [];
    const m = new Matrix4();
    for (let i = 0; i < layer.n; i++) {
      layer.mesh.getMatrixAt(i, m);
      const c = layer.mesh.instanceColor;
      out.push({ scale: new Vector3().setFromMatrixScale(m), colour: c ? Math.max(c.getX(i), c.getY(i), c.getZ(i)) : 0 });
    }
    return out;
  };

  it('draws every gun class tracer as a 3–6 px core at 10 m, a 3–6 m streak with a round head (D-DIR-018)', () => {
    for (const gun of Object.values(GUN)) {
      const width = TRACER.width * gun.width;
      const length = TRACER.coreLength * gun.length;
      expect(width * pxPerMetreAt(10)).toBeGreaterThanOrEqual(3);
      expect(width * pxPerMetreAt(10)).toBeLessThanOrEqual(6);
      expect(length).toBeGreaterThanOrEqual(3);
      expect(length).toBeLessThanOrEqual(6);
      const fx = new Transients();
      const draw = createDraw(new Group());
      fx.tracer(v(), v(0, 0, 40), TRACER.ally, width, length);
      fx.update(0.06, draw);
      const [core, trail] = instances(draw.layers.box);
      // Mid-flight: a streak of its own length, not a beam from the muzzle to the target, with a dimmer trail behind.
      expect(core?.scale.z).toBeCloseTo(length, 5);
      expect(core?.scale.x).toBeCloseTo(width, 6);
      expect(trail?.colour ?? 0).toBeLessThan(core?.colour ?? 0);
      const [head] = instances(draw.layers.sphere);
      expect(head?.scale.x ?? 0).toBeGreaterThan(width / 2);
    }
  });

  it('keeps every shot on screen 0.1–0.15 s whatever its range', () => {
    for (const range of [6, 10, 25, 60]) {
      const fx = new Transients();
      const draw = createDraw(new Group());
      fx.tracer(v(), v(0, 0, range), TRACER.ally, TRACER.width);
      let shown = 0;
      for (let t = 0; t < 0.3; t += 1 / 240) {
        for (const l of Object.values(draw.layers)) l.reset();
        fx.update(1 / 240, draw);
        if (draw.layers.box.n > 0) shown += 1 / 240;
      }
      expect(shown, `${range} m`).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(shown, `${range} m`).toBeLessThanOrEqual(TRACER.maxLife + 1e-9);
    }
  });

  it('shows a tracer in at least 6 of the frames a 10-fps capture takes of a 10-shot burst', () => {
    const fx = new Transients();
    const draw = createDraw(new Group());
    const period = 1 / HEROES.hornbill.def.weapon.fireRate;
    const step = 1 / 120;
    let frames = 0;
    let next = 0;
    let fired = 0;
    for (let t = 0; t < 10 * period; t += step) {
      if (t >= next && fired < 10) {
        fx.tracer(v(), v(0, 0, 20), TRACER.ally, TRACER.width);
        fired++;
        next += period;
      }
      for (const l of Object.values(draw.layers)) l.reset();
      fx.update(step, draw);
      // A 10-fps capture: one sample every tenth of a second.
      if (Math.floor((t + step) * 10) !== Math.floor(t * 10) && draw.layers.box.n > 0) frames++;
    }
    expect(frames).toBeGreaterThanOrEqual(6);
  });

  it('flashes a struck structure with a small spark, not a white bubble its own size', () => {
    const draw = createDraw(new Group());
    const bound = new Bound(draw, new Transients());
    const hawk = { ...ent(7, 'structure', 'hawk', 'dusk'), radius: 5 };
    bound.hitFlash(hawk.id);
    bound.frame({ prev: { entities: [hawk], seconds: 1 }, curr: { entities: [hawk], seconds: 1 }, alpha: 1, dt: 1 / 60 } as unknown as Frame, {
      entity: () => hawk, entities: [hawk], statusBits: new Map(), barriers: new Set(), localTeam: 'dawn', now: null, podBorn: null, timeScale: 1,
    });
    const spheres = instances(draw.layers.sphere);
    expect(spheres.length).toBe(1);
    expect(spheres[0]?.scale.x ?? 0).toBeLessThanOrEqual(HIT_FLASH.maxRadius + 1e-9);
  });

  it('draws a street-sized aura (a 35 m vision sphere) as its rim only, never a fill over the street', () => {
    const draw = createDraw(new Group());
    const e = { ...ent(3, 'area', 'sphere', 'dawn'), radius: 35 };
    new Bound(draw, new Transients()).frame({ prev: { entities: [e], seconds: 1 }, curr: { entities: [e], seconds: 1 }, alpha: 1, dt: 1 / 60 } as unknown as Frame, {
      entity: () => e, entities: [e], statusBits: new Map(), barriers: new Set(), localTeam: 'dawn', now: null, podBorn: null, timeScale: 1,
    });
    expect(draw.layers.cylinder.n).toBe(0);
    expect(draw.layers.band.n).toBe(1);
  });

  it('draws every area as a footprint at most 25 % strong with a thin rim, and no standing volume', () => {
    const colour = new Color(ENEMY_RED);
    const brightest = Math.max(colour.r, colour.g, colour.b);
    for (const shape of ['sphere', 'cylinder', 'cone', 'ring', 'box']) {
      const draw = createDraw(new Group());
      const e = ent(3, 'area', shape, 'dusk');
      new Bound(draw, new Transients()).frame({ prev: { entities: [e], seconds: 1 }, curr: { entities: [e], seconds: 1 }, alpha: 1, dt: 1 / 60 } as unknown as Frame, {
        entity: () => e, entities: [e], statusBits: new Map(), barriers: new Set(), localTeam: 'dawn', now: null, podBorn: null, timeScale: 1,
      });
      const all = Object.values(draw.layers).flatMap(instances);
      expect(all.length).toBeGreaterThan(0);
      for (const i of all) expect(i.scale.y).toBeLessThanOrEqual(Math.max(AREA.rimHeight, AREA.fillHeight) + 1e-9);
      const fills = all.filter((i) => Math.abs(i.scale.y - AREA.fillHeight) < 1e-9);
      for (const f of fills) expect(f.colour).toBeLessThanOrEqual(0.25 * brightest + 1e-9);
      expect(all.some((i) => Math.abs(i.scale.y - AREA.rimHeight) < 1e-9)).toBe(true);
    }
  });
});
