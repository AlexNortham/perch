// Updraft riding rules (D-SYS-029 to D-SYS-031, D-AI-021): no gun or casting while riding; enemy hero damage knocks a
// rider off (not on the ride out of the Roost); the long boost, unlocked at 6:00; bots. Written test-first.
import { describe, expect, it } from 'vitest';
import { Button, type EntityId, type HeroEntity, type Vec3 } from '../../src/sim/core/contracts';
import { TICK_RATE } from '../../src/sim/data/core';
import { STUN } from '../../src/sim/data/combat';
import { allBotRoster, createSim } from '../../src/sim/index';
import { createSandbox, type Sandbox } from '../helpers/sandbox';

const KNOCK_HEALTH = 0.15;
const KNOCK_STUN_S = 2.5;
const BOOST_UNLOCK_S = 360;
const BOOST_S = 32;
const BOOST_COOLDOWN_S = 360;

const CABLE_ABOVE_M = 12;
const t = (s: number) => Math.ceil(s * TICK_RATE);
const lerp = (a: Vec3, b: Vec3, f: number): Vec3 => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f });

async function line(laneStart = false) {
  const sb = await createSandbox({
    map: 'main', heroes: ['shrike', 'lyrebird', { hero: 'kingfisher', team: 'dawn' }], options: { structures: false, laneStart },
  });
  const [hero, foe, ally] = sb.heroes as [EntityId, EntityId, EntityId];
  const cable = sb.ctx.map.updrafts.find((u) => u.lane === 'riverbank')!;
  const k = cable.points.findIndex((p, i) => p.y === CABLE_ABOVE_M && cable.points[i + 1]?.y === CABLE_ABOVE_M);
  /** On the ground under the cable's first lane segment, `f` of the way along, 1.5 m to the side. */
  const under = (f: number): Vec3 => {
    const p = lerp(cable.points[k]!, cable.points[k + 1]!, f);
    return { x: p.x + 1.5, y: p.y - CABLE_ABOVE_M, z: p.z };
  };
  /** Facing along that segment, away from the Roost. */
  const yaw = Math.atan2(cable.points[k + 1]!.x - cable.points[k]!.x, cable.points[k + 1]!.z - cable.points[k]!.z);
  return { sb, hero, foe, ally, cable, under, yaw };
}

const hit = (sb: Sandbox, source: EntityId, target: EntityId, amount = 10): void =>
  sb.apply({ kind: 'damage', amount, type: 'talon' }, target, sb.cause(source, { via: 'weapon' }));
const knocks = (sb: Sandbox, id: EntityId) => sb.eventsOf('movement').filter((e) => e.hero === id && e.action === 'updraftKnock').length;
/** Steps until the hero is on the ground, then counts the ticks it stays stunned. */
function stunAfterLanding(sb: Sandbox, h: HeroEntity): number {
  expect(sb.stepUntil(() => h.motor.grounded, t(3)), 'lands').not.toBeNull();
  return sb.stepUntil(() => !h.stats.conditions.has('stunned'), t(5)) ?? Infinity;
}

const riding = (sb: Sandbox, id: EntityId) => sb.hero(id).motor.updraft !== null;

/** Latch from the ground and ride until settled on the cable (the pull-up takes under 0.7 s). */
function ride(sb: Sandbox, hero: EntityId, at: Vec3, yaw?: number): void {
  sb.place(hero, at, yaw);
  sb.step(3);
  sb.hold(hero, Button.Jump);
  sb.step(t(1));
  sb.release(hero, Button.Jump);
  expect(riding(sb, hero), 'riding').toBe(true);
}

describe('no gun and no casting while riding; reload and item actives go on (D-SYS-029)', () => {
  it('holding Fire on the ground fires; on the cable it fires nothing and spends no ammo', async () => {
    const { sb, hero, under } = await line();
    sb.place(hero, under(0.2));
    sb.fire(hero);
    sb.step(10);
    sb.fire(hero, false);
    expect(sb.eventsOf('weapon.fired').length, 'control: fires on the ground').toBeGreaterThan(0);
    ride(sb, hero, under(0.2));
    sb.hero(hero).weapon.ammo = 10;
    sb.clearEvents();
    sb.fire(hero);
    sb.step(30);
    expect(sb.eventsOf('weapon.fired')).toHaveLength(0);
    expect(sb.hero(hero).weapon.ammo).toBe(10);
    expect(riding(sb, hero)).toBe(true);
  });

  it('reloading still runs on the cable', async () => {
    const { sb, hero, under } = await line();
    ride(sb, hero, under(0.2));
    sb.hero(hero).weapon.ammo = 1;
    sb.press(hero, Button.Reload);
    sb.step(t(4));
    expect(sb.hero(hero).weapon.ammo).toBe(sb.hero(hero).stats.final.magazine);
  });

  it('an ability press on the ground casts; on the cable it casts nothing and the rider stays on', async () => {
    const { sb, hero, under } = await line();
    sb.place(hero, under(0.2));
    sb.cast(hero, 2);
    sb.step();
    expect(sb.eventsOf('ability').filter((e) => e.stage === 'start'), 'control: casts on the ground').toHaveLength(1);
    sb.hero(hero).abilities.slots.forEach((s) => s && (s.charges = 1, s.readyAt = 0));
    ride(sb, hero, under(0.2));
    sb.clearEvents();
    for (let slot = 0; slot < 4; slot++) {
      sb.cast(hero, slot);
      sb.step();
    }
    expect(sb.eventsOf('ability')).toHaveLength(0);
    expect(riding(sb, hero)).toBe(true);
  });

  it('an item active still works on the cable (the EP, 14/12)', async () => {
    const { sb, hero, under } = await line();
    const h = sb.hero(hero);
    h.inventory.items.push({ item: 'flurry-feathers', readyAt: 0 });
    h.inventory.actives[0] = 'flurry-feathers';
    ride(sb, hero, under(0.2));
    sb.clearEvents();
    sb.press(hero, Button.Item1);
    sb.step();
    expect(sb.eventsOf('item.activated')).toHaveLength(1);
    expect(riding(sb, hero)).toBe(true);
  });
});

describe('enemy hero damage knocks a rider off, except on the ride out of the Roost (D-SYS-030)', () => {
  it('10 s into a mid-lane ride: straight down, the hit plus 15% of max health, stunned until 2.5 s after landing, no latch for 3 s', async () => {
    const { sb, hero, foe, under, yaw } = await line();
    const h = sb.hero(hero);
    ride(sb, hero, under(0.1), yaw);
    sb.step(t(9));
    expect(riding(sb, hero), '10 s on the cable').toBe(true);
    const hp = h.health.hp;
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero)).toBe(false);
    expect(knocks(sb, hero)).toBe(1);
    expect(Math.hypot(h.vel.x, h.vel.z), 'straight down').toBe(0);
    const st = h.stats.final;
    expect(hp - h.health.hp).toBeCloseTo(10 * (1 - st.talonResist) + KNOCK_HEALTH * st.maxHealth * (1 - st.songResist), 6);
    expect(h.stats.conditions.has('stunned'), 'stunned in the fall').toBe(true);
    const stunned = stunAfterLanding(sb, h);
    expect(stunned).toBeGreaterThanOrEqual(t(KNOCK_STUN_S) - 1);
    expect(stunned).toBeLessThanOrEqual(t(KNOCK_STUN_S) + 1);
    // The 3 s latch lockout from the hit has run out by now (the fall and the stun took longer): it latches again.
    sb.hold(hero, Button.Jump);
    sb.step(t(1));
    expect(riding(sb, hero), 'can ride again once the stun is over').toBe(true);
  });

  it('fledgling, tower and own-flock damage never knock off; an enemy hero 1 s into the ride does', async () => {
    const { sb, hero, foe, ally, under, yaw } = await line();
    ride(sb, hero, under(0.1), yaw);
    const fledgling = sb.dummy({ kind: 'unit', type: 'scrapper', team: 'dusk', at: under(0.5), hp: 500 });
    const tower = sb.dummy({ kind: 'structure', type: 'hawk', team: 'dusk', at: under(0.6), hp: 5000 });
    for (const source of [fledgling, tower, ally, hero]) {
      sb.apply({ kind: 'damage', amount: 10, type: 'talon' }, hero, sb.cause(source));
      sb.step();
      expect(riding(sb, hero), `hit by ${source}`).toBe(true);
    }
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero)).toBe(false);
  });

  it('a ride boarded at the Roost hub is never knocked off, though the hit lands; a stun still drops it; mid-lane the same bird is knocked off', async () => {
    const { sb, hero, foe, cable, under } = await line();
    const h = sb.hero(hero);
    const spawn = sb.ctx.map.spawns.find((s) => s.team === 'dawn')!;
    const yaw = Math.atan2(cable.points[1]!.x - cable.points[0]!.x, cable.points[1]!.z - cable.points[0]!.z);
    sb.place(hero, spawn.pos, yaw);
    sb.step(t(1.2));
    sb.hold(hero, Button.Jump);
    expect(sb.stepUntil(() => riding(sb, hero), t(1)), 'boards at the hub').not.toBeNull();
    sb.release(hero, Button.Jump);
    for (let i = 0; i < 5; i++) {
      sb.step(t(1));
      const hp = h.health.hp;
      hit(sb, foe, hero);
      sb.step();
      expect(riding(sb, hero), `hit ${i + 1}`).toBe(true);
      expect(hp - h.health.hp, 'the hit lands').toBeGreaterThan(0);
    }
    expect(knocks(sb, hero)).toBe(0);
    sb.apply({ kind: 'applyStatus', status: STUN, durationS: 0.5 }, hero, sb.cause(foe));
    sb.step(2);
    expect(riding(sb, hero), 'a stun drops a spawn rider').toBe(false);
    sb.step(t(4));
    ride(sb, hero, under(0.5));
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero), 'mid-lane').toBe(false);
  });

  it('the 0:00 start ride is never knocked off', async () => {
    const { sb, hero, foe } = await line(true);
    sb.step(t(2));
    expect(riding(sb, hero), 'the start ride').toBe(true);
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero)).toBe(true);
    expect(knocks(sb, hero)).toBe(0);
  });
});

describe('the boost: Dash on the cable, x1.8 for 32 s, 360 s cooldown, first ready at 6:00 (D-SYS-031)', () => {
  it('the view carries the unlock and the boost ticks for the HUD; nothing before 6:00, the boost at 6:00, again 360 s later', async () => {
    const { sb, hero, under, yaw } = await line();
    const clock = sb.ctx.clock as { tick: number; seconds: number };
    /** The next step runs at `tick`. */
    const at = (tick: number): void => {
      clock.tick = tick - 1;
      clock.seconds = clock.tick / TICK_RATE;
    };
    const view = () => sb.view.heroes.find((v) => v.id === hero)!;
    const boosts = () => sb.eventsOf('movement').filter((e) => e.hero === hero && e.action === 'updraftBoost').length;
    const speed = () => Math.hypot(sb.hero(hero).vel.x, sb.hero(hero).vel.y, sb.hero(hero).vel.z);
    ride(sb, hero, under(0.1), yaw);
    expect(view().updraftBoostReadyAt).toBe(t(BOOST_UNLOCK_S));
    expect(view().updraftBoostUntil, 'no boost yet').toBeUndefined();
    sb.press(hero, Button.Dash);
    sb.step();
    at(t(BOOST_UNLOCK_S) - 1);
    sb.press(hero, Button.Dash);
    sb.step();
    expect(boosts(), 'locked before 6:00').toBe(0);
    sb.press(hero, Button.Dash);
    sb.step();
    expect(boosts(), 'at 6:00').toBe(1);
    expect(view().updraftBoostUntil).toBe(t(BOOST_UNLOCK_S + BOOST_S));
    expect(view().updraftBoostReadyAt).toBe(t(BOOST_UNLOCK_S + BOOST_COOLDOWN_S));
    sb.step(t(1));
    expect(speed()).toBeCloseTo(11 * 1.8, 6);
    at(t(BOOST_UNLOCK_S + BOOST_COOLDOWN_S) - 1);
    sb.press(hero, Button.Dash);
    sb.step();
    expect(speed(), '32 s are over').toBeCloseTo(11, 6);
    expect(boosts(), 'on cooldown').toBe(1);
    sb.press(hero, Button.Dash);
    sb.step();
    expect(boosts(), '360 s after the first press').toBe(2);
  });
});

describe('bots on the cable (D-AI-021)', () => {
  /** Twenty seconds of an all-bot match from `start`: boosts, and Fire held while riding. */
  async function soak(start: number) {
    const sim = await createSim({ seed: 5, roster: allBotRoster(5), options: { laneStart: false, prematchS: 0 } });
    const clock = sim.ctx.clock as { tick: number; seconds: number };
    clock.tick = start;
    clock.seconds = start / TICK_RATE;
    let boosts = 0;
    let fire = 0;
    sim.ctx.bus.on('movement', (e) => {
      if (e.action === 'updraftBoost') boosts++;
    });
    for (let i = 0; i < t(20); i++) {
      sim.step();
      for (const h of sim.ctx.store.list('hero')) if (h.motor.updraft !== null && (h.command.held & Button.Fire) !== 0) fire++;
    }
    return { boosts, fire };
  }

  it('bots never hold Fire on the cable, and boost riding out after 6:00 but not before', async () => {
    const early = await soak(0);
    expect(early.boosts, 'before 6:00').toBe(0);
    expect(early.fire).toBe(0);
    const late = await soak(t(BOOST_UNLOCK_S));
    expect(late.boosts, 'after 6:00').toBeGreaterThan(0);
    expect(late.fire).toBe(0);
  }, 120_000);
});
