// Updraft riding rules (D-SYS-029 to D-SYS-033, D-AI-018, D-AI-022): nothing usable while riding (gun, casting, item
// actives, melee); enemy hero damage knocks a rider off (not on the ride out of the Roost); the long boost, unlocked at
// 6:00; the reference ride speeds; bots, which never boost. Written test-first.
import { describe, expect, it } from 'vitest';
import { Button, type EntityId, type HeroEntity, type Vec3 } from '../../src/sim/core/contracts';
import { TICK_RATE } from '../../src/sim/data/core';
import { STUN, UNSTOPPABLE } from '../../src/sim/data/combat';
import { UPDRAFT } from '../../src/sim/data/movement';
import { allBotRoster, createSim } from '../../src/sim/index';
import { botsOf } from '../../src/sim/ai/index';
import { laneGeom } from '../../src/sim/ai/lanes';
import { createSandbox, type Sandbox } from '../helpers/sandbox';
import { spawnPickup } from '../../src/sim/world/neutral';

const KNOCK_HEALTH = 0.15;
const KNOCK_STUN_S = 2.5;
const BOOST_UNLOCK_S = 360;
const BOOST_S = 32;
const BOOST_COOLDOWN_S = 360;
/** The reference's lane zipline speeds (docs/reference/zipline-reference.md). */
const RIVERBANK_MS = 18;
const OUTER_MS = 21;

const t = (s: number) => Math.ceil(s * TICK_RATE);
const lerp = (a: Vec3, b: Vec3, f: number): Vec3 => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f });

/**
 * The cable's longest segment with the ground in latch reach all along it (the cable's height above the ground differs
 * per map: the ring's middle span runs over a sunken street): its first point's index.
 */
function laneRun(sb: Sandbox, points: readonly Vec3[]): number {
  let k = -1;
  let best = -1;
  points.forEach((a, i) => {
    const b = points[i + 1];
    if (!b || Math.hypot(b.x - a.x, b.z - a.z) <= best) return;
    for (let f = 0; f <= 1; f += 0.05) {
      const above = lerp(a, b, f).y - underRun(sb, points, i, f).y;
      if (above < UPDRAFT.reachAboveMin || above > UPDRAFT.reachAboveMax - 1) return;
    }
    best = Math.hypot(b.x - a.x, b.z - a.z);
    k = i;
  });
  expect(k, 'a cable segment in latch reach').toBeGreaterThanOrEqual(0);
  return k;
}

/**
 * On the ground under the segment from points[k], `f` of the way along, 1.5 m to the side (across it). The cable's
 * height above the ground differs per map, so the ground is read from the physics world.
 */
function underRun(sb: Sandbox, points: readonly Vec3[], k: number, f: number): Vec3 {
  const a = points[k]!;
  const b = points[k + 1]!;
  const p = lerp(a, b, f);
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const x = p.x - ((b.z - a.z) / len) * 1.5;
  const z = p.z + ((b.x - a.x) / len) * 1.5;
  return { x, y: sb.ctx.physics.groundHeight(x, z, p.y) ?? p.y, z };
}

async function line(laneStart = false) {
  const sb = await createSandbox({
    map: 'main', heroes: ['shrike', 'lyrebird', { hero: 'kingfisher', team: 'dawn' }], options: { structures: false, laneStart },
  });
  const [hero, foe, ally] = sb.heroes as [EntityId, EntityId, EntityId];
  const cable = sb.ctx.map.updrafts.find((u) => u.lane === 'riverbank')!;
  const k = laneRun(sb, cable.points);
  /** On the ground under that segment of the cable, `f` of the way along. */
  const under = (f: number): Vec3 => underRun(sb, cable.points, k, f);
  /** Facing along that segment, away from the Roost. */
  const yaw = Math.atan2(cable.points[k + 1]!.x - cable.points[k]!.x, cable.points[k + 1]!.z - cable.points[k]!.z);
  /** The cable's height `f` of the way along that segment. */
  const top = (f: number): number => lerp(cable.points[k]!, cable.points[k + 1]!, f).y;
  return { sb, hero, foe, ally, cable, under, yaw, top };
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

describe('no gun and no casting while riding; reload and item passives go on (D-SYS-029, D-SYS-032)', () => {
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

});

describe('nothing usable on the cable: no item actives, no light or heavy melee (D-SYS-032, the user 15/12)', () => {
  it('an item active works on the ground; on the cable, from the latch on, it does nothing and stays ready', async () => {
    const { sb, hero, under } = await line();
    const h = sb.hero(hero);
    h.inventory.items.push({ item: 'flurry-feathers', readyAt: 0 });
    h.inventory.actives[0] = 'flurry-feathers';
    sb.place(hero, under(0.2));
    sb.step(3);
    sb.press(hero, Button.Item1);
    sb.step();
    expect(sb.eventsOf('item.activated'), 'control: works on the ground').toHaveLength(1);
    h.inventory.items.find((o) => o.item === 'flurry-feathers')!.readyAt = 0;
    sb.clearEvents();
    // During the pull-up, then on the cable.
    sb.hold(hero, Button.Jump);
    expect(sb.stepUntil(() => riding(sb, hero), t(1))).not.toBeNull();
    sb.press(hero, Button.Item1);
    sb.step();
    sb.release(hero, Button.Jump);
    sb.step(t(1));
    sb.press(hero, Button.Item1);
    sb.step();
    expect(sb.eventsOf('item.activated')).toHaveLength(0);
    expect(h.inventory.items.find((o) => o.item === 'flurry-feathers')!.readyAt, 'no cooldown spent').toBe(0);
    expect(riding(sb, hero)).toBe(true);
  });

  it('light and heavy melee swing on the ground; on the cable neither swings, and a swing charging at the latch is dropped', async () => {
    const { sb, hero, under } = await line();
    const h = sb.hero(hero);
    const swings = () => sb.eventsOf('melee').filter((e) => e.attacker === hero).length;
    /** A tap. */
    const light = (): void => {
      sb.press(hero, Button.Melee);
      sb.step(t(1));
    };
    /** Held past the heavy hold. */
    const heavy = (): void => {
      sb.press(hero, Button.Melee);
      sb.hold(hero, Button.Melee);
      sb.step(t(1));
      sb.release(hero, Button.Melee);
      sb.step(t(1.5));
    };
    sb.place(hero, under(0.2));
    sb.step(3);
    light();
    heavy();
    expect(swings(), 'control: both swing on the ground').toBe(2);
    ride(sb, hero, under(0.2));
    sb.clearEvents();
    light();
    heavy();
    expect(swings()).toBe(0);
    expect(h.weapon.meleePose, 'no swing pose').toBeUndefined();
    expect(riding(sb, hero)).toBe(true);
    // Charging on the ground, then latching: the swing never comes.
    sb.press(hero, Button.Crouch);
    sb.step(t(1.5));
    sb.place(hero, under(0.6));
    sb.step(3);
    sb.clearEvents();
    sb.press(hero, Button.Melee);
    sb.hold(hero, Button.Melee | Button.Jump);
    expect(sb.stepUntil(() => riding(sb, hero), t(1)), 'latched inside the 0.35 s heavy hold').toBeLessThan(t(0.35));
    sb.release(hero, Button.Melee | Button.Jump);
    sb.step(t(1.5));
    expect(swings()).toBe(0);
  });

  it('a parry dropped by latching costs a whiff (event, lockout, cooldown): getting off gives no fresh parry', async () => {
    const { sb, hero, under } = await line();
    const parries = (outcome: string) => sb.eventsOf('parry').filter((e) => e.hero === hero && e.outcome === outcome).length;
    sb.place(hero, under(0.2));
    sb.step(3);
    sb.clearEvents();
    sb.press(hero, Button.Parry);
    sb.hold(hero, Button.Jump);
    expect(sb.stepUntil(() => riding(sb, hero), t(1)), 'latched inside the 0.65 s parry window').toBeLessThan(t(0.6));
    sb.release(hero, Button.Jump);
    sb.step();
    expect(parries('start')).toBe(1);
    expect(parries('whiff'), 'the latch drops the parry as a whiff').toBe(1);
    sb.step(t(1));
    sb.press(hero, Button.Crouch);
    sb.step(t(1.5));
    expect(riding(sb, hero), 'got off').toBe(false);
    sb.press(hero, Button.Parry);
    sb.step();
    expect(parries('start'), 'still on its 5 s cooldown').toBe(1);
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

  it('status resist shortens no part of it: at the 0.6 cap the rider is stunned through the fall and until 2.5 s after landing', async () => {
    const { sb, hero, foe, under, yaw } = await line();
    const h = sb.hero(hero);
    sb.modify(hero, 'qa-resist', { stats: [{ stat: 'statusResist', op: 'add', value: 0.9 }] });
    ride(sb, hero, under(0.1), yaw);
    sb.step(t(1));
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero)).toBe(false);
    const fall = sb.stepUntil(() => h.motor.grounded || !h.stats.conditions.has('stunned'), t(3));
    expect(h.motor.grounded, `stunned all the way down (${fall} ticks)`).toBe(true);
    const stunned = sb.stepUntil(() => !h.stats.conditions.has('stunned'), t(5)) ?? Infinity;
    expect(stunned).toBeGreaterThanOrEqual(t(KNOCK_STUN_S) - 1);
    expect(stunned).toBeLessThanOrEqual(t(KNOCK_STUN_S) + 1);
    // A plain stun is still cut to 40% (the control for the resist).
    sb.apply({ kind: 'applyStatus', status: STUN, durationS: 1 }, hero, sb.cause(foe));
    expect(sb.stepUntil(() => !h.stats.conditions.has('stunned'), t(2)), 'a plain 1 s stun at the cap').toBeLessThanOrEqual(t(0.4) + 1);
  });

  it('a stun cleansed in the fall is not put back on landing', async () => {
    const { sb, hero, foe, under, yaw } = await line();
    const h = sb.hero(hero);
    ride(sb, hero, under(0.1), yaw);
    sb.step(t(1));
    hit(sb, foe, hero);
    sb.step(3);
    expect(h.stats.conditions.has('stunned')).toBe(true);
    sb.apply({ kind: 'cleanse', remove: 'negative' }, hero, sb.cause(hero));
    expect(sb.stepUntil(() => h.motor.grounded, t(3)), 'lands').not.toBeNull();
    sb.step();
    expect(h.stats.conditions.has('stunned')).toBe(false);
  });

  it('an Unstoppable rider knocked off is not stunned on landing, though Unstoppable ran out in the fall; a plain rider is', async () => {
    const { sb, hero, foe, under, yaw } = await line();
    const h = sb.hero(hero);
    ride(sb, hero, under(0.1), yaw);
    sb.step(t(1));
    sb.apply({ kind: 'applyStatus', status: UNSTOPPABLE, durationS: 0.2 }, hero, sb.cause(hero));
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero), 'knocked off').toBe(false);
    expect(h.stats.conditions.has('stunned'), 'Unstoppable blocks the stun').toBe(false);
    expect(sb.stepUntil(() => h.motor.grounded, t(3)), 'lands').not.toBeNull();
    expect(h.stats.conditions.has('unstoppable'), 'Unstoppable ended in the fall').toBe(false);
    sb.step(2);
    expect(h.stats.conditions.has('stunned'), 'no stun on landing').toBe(false);
    // The control: the same bird, plain, is stunned until 2.5 s after landing.
    sb.step(t(4));
    ride(sb, hero, under(0.5));
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero)).toBe(false);
    expect(stunAfterLanding(sb, h)).toBeGreaterThanOrEqual(t(KNOCK_STUN_S) - 1);
  });

  it('the knock costs 15% of max health cut only by Song resist: no attacker Song damage or lifesteal, no Song amplification on the rider', async () => {
    const { sb, hero, foe, under, yaw } = await line();
    const h = sb.hero(hero);
    const attacker = sb.hero(foe);
    sb.modify(foe, 'qa-song', { stats: [{ stat: 'songDamage', op: 'add', value: 0.4 }, { stat: 'songLifesteal', op: 'add', value: 0.5 }] });
    sb.modify(hero, 'qa-amp', { stats: [{ stat: 'songAmp', op: 'add', value: 0.2 }, { stat: 'songResist', op: 'add', value: 0.1 }] });
    attacker.health.hp = attacker.stats.final.maxHealth / 2;
    const foeHp = attacker.health.hp;
    ride(sb, hero, under(0.1), yaw);
    const hp = h.health.hp;
    hit(sb, foe, hero);
    sb.step();
    expect(riding(sb, hero)).toBe(false);
    const st = h.stats.final;
    expect(hp - h.health.hp).toBeCloseTo(10 * (1 - st.talonResist) + KNOCK_HEALTH * st.maxHealth * (1 - st.songResist), 6);
    expect(attacker.health.hp, 'no lifesteal on the knock').toBe(foeHp);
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
    expect(speed(), 'x1.8 of the lane speed').toBeCloseTo(RIVERBANK_MS * 1.8, 6);
    at(t(BOOST_UNLOCK_S + BOOST_COOLDOWN_S) - 1);
    sb.press(hero, Button.Dash);
    sb.step();
    expect(speed(), '32 s are over').toBeCloseTo(RIVERBANK_MS, 6);
    expect(boosts(), 'on cooldown').toBe(1);
    sb.press(hero, Button.Dash);
    sb.step();
    expect(boosts(), '360 s after the first press').toBe(2);
  });

  it('a press during the latch pull-up boosts too, as the HUD shows the boost ready from the latch on', async () => {
    const { sb, hero, under, top } = await line();
    sb.hero(hero).motor.updraftBoostReadyAt = 0;
    sb.place(hero, under(0.2));
    sb.step(3);
    sb.hold(hero, Button.Jump);
    expect(sb.stepUntil(() => riding(sb, hero), t(1))).not.toBeNull();
    expect(sb.hero(hero).pos.y, 'still pulling up').toBeLessThan(top(0.2) - 1);
    sb.press(hero, Button.Dash);
    sb.step();
    expect(sb.eventsOf('movement').filter((e) => e.hero === hero && e.action === 'updraftBoost')).toHaveLength(1);
  });
});

describe('the reference ride speed: 18 m/s on Riverbank, 21 m/s on Hedgerow and Pinewood, whatever the hero (D-SYS-033)', () => {
  it.each([['riverbank', RIVERBANK_MS], ['hedgerow', OUTER_MS], ['pinewood', OUTER_MS]] as const)('%s: %d m/s for a slow and a fast bird', async (lane, ms) => {
    for (const bird of ['shrike', 'hummingbird'] as const) {
      const sb = await createSandbox({ map: 'main', heroes: [bird], options: { structures: false } });
      const hero = sb.heroes[0]!;
      sb.modify(hero, 'qa-fast', { stats: [{ stat: 'moveSpeed', op: 'add', value: bird === 'hummingbird' ? 4 : 0 }] });
      const cable = sb.ctx.map.updrafts.find((u) => u.lane === lane)!;
      const k = laneRun(sb, cable.points);
      const a = cable.points[k]!;
      const b = cable.points[k + 1]!;
      ride(sb, hero, underRun(sb, cable.points, k, 0.1), Math.atan2(b.x - a.x, b.z - a.z));
      sb.step(t(0.5));
      const v = sb.hero(hero).vel;
      expect(Math.hypot(v.x, v.y, v.z), bird).toBeCloseTo(ms, 6);
    }
  });
});

describe('bots on the cable (D-AI-018, D-AI-022)', () => {
  it('after 6:00, with the boost ready, bots ride out but never boost, and never hold Fire, Melee or an item on the cable', async () => {
    const sim = await createSim({ seed: 5, roster: allBotRoster(5), options: { laneStart: false, prematchS: 0 } });
    const clock = sim.ctx.clock as { tick: number; seconds: number };
    clock.tick = t(BOOST_UNLOCK_S);
    clock.seconds = BOOST_UNLOCK_S;
    let boosts = 0;
    let rides = 0;
    let used = 0;
    sim.ctx.bus.on('movement', (e) => {
      if (e.action === 'updraftBoost') boosts++;
      if (e.action === 'updraftOn') rides++;
    });
    const use = Button.Fire | Button.Melee | Button.Item1 | Button.Item2 | Button.Item3 | Button.Item4;
    for (let i = 0; i < t(20); i++) {
      sim.step();
      for (const h of sim.ctx.store.list('hero')) if (h.motor.updraft !== null && (h.command.held & use) !== 0) used++;
    }
    expect(rides, 'they ride').toBeGreaterThan(0);
    expect(boosts).toBe(0);
    expect(used).toBe(0);
  }, 120_000);

  /** One hard Dawn bot on its 0:00 start ride (not knocked off), and a Dusk dummy. */
  async function startRide() {
    const sim = await createSim({
      seed: 3, map: 'main', options: { laneStart: true, prematchS: 0 },
      roster: [{ team: 'dawn', hero: 'shrike', controller: 'hard' }, { team: 'dusk', hero: 'lyrebird', controller: 'dummy' }],
    });
    const [me, foe] = sim.ctx.store.list('hero') as [HeroEntity, HeroEntity];
    for (let i = 0; i < t(1); i++) sim.step();
    expect(me.motor.updraft, 'on the start ride').not.toBeNull();
    const ridingFor = (s: number): number => {
      let n = 0;
      for (let i = 0; i < t(s); i++) {
        sim.step();
        if (me.motor.updraft !== null) n++;
      }
      return n;
    };
    return { sim, me, foe, ridingFor };
  }

  it('a rider whose goal turns behind it gets off: dropping to retreat health on the ride out, it heads home on foot', async () => {
    const { sim, me, ridingFor } = await startRide();
    // Well out along the lane first, where home is far behind (near the Roost the goal is within RIDE.offM anyway).
    const lane = laneGeom(sim.ctx.map.lanes.find((l) => l.id === me.hero.lane)!);
    let n = 0;
    while (lane.forward('dawn', lane.project(me.pos).s) < 30 && n++ < t(8)) sim.step();
    expect(me.motor.updraft, '30 m down the lane, still on the start ride').not.toBeNull();
    me.health.hp = me.stats.final.maxHealth * 0.1;
    expect(ridingFor(1), 'off within a second').toBeLessThan(t(1));
    expect(me.motor.updraft).toBeNull();
  });

  it('a rider with a rune to take gets off for it (it would ride past: a rider cannot swing)', async () => {
    const { sim, me, ridingFor } = await startRide();
    const ahead = { x: me.pos.x + me.vel.x, y: 0, z: me.pos.z + me.vel.z };
    const ground = sim.ctx.physics.groundHeight(ahead.x, ahead.z, me.pos.y) ?? 0;
    spawnPickup(sim.ctx, 'rune', { ...ahead, y: ground + 0.5 }, 0.5, { variant: 'swift', melee: 'heavy' });
    expect(ridingFor(1), 'off within a second').toBeLessThan(t(1));
    expect(me.motor.updraft).toBeNull();
  });

  /**
   * One hard Dawn bot at retreat health on the ground under its lane's cable, 60 m short of the middle (between its Heron
   * and Hawk, on its own flock's stretch), and a Dusk dummy far off at its spawn.
   */
  async function retreatingUnderCable() {
    const sim = await createSim({
      seed: 3, map: 'main', options: { laneStart: false, prematchS: 0 },
      roster: [{ team: 'dawn', hero: 'shrike', controller: 'hard' }, { team: 'dusk', hero: 'lyrebird', controller: 'dummy' }],
    });
    const [me, foe] = sim.ctx.store.list('hero') as [HeroEntity, HeroEntity];
    const cause = (h: HeroEntity) => ({ source: h.id, team: h.team, via: 'weapon' as const, ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...h.pos } });
    const put = (h: HeroEntity, at: Vec3) =>
      sim.ctx.effects.apply({ kind: 'teleport', to: 'point', face: 'keep' }, { entity: h.id, point: at, dir: { x: 0, y: 0, z: 1 } }, cause(h));
    // A third of the way along its lane's cable from Dawn's end, 1.5 m to the side: whatever the map (D-AI-023 port).
    const pts = sim.ctx.map.updrafts.find((u) => u.lane === (me.hero.lane ?? 'riverbank'))!.points;
    const seg = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i]!.x, p.z - pts[i]!.z));
    let left = seg.reduce((a, b) => a + b, 0) / 3;
    let i = 0;
    while (left > seg[i]!) left -= seg[i++]!;
    const [a, b] = [pts[i]!, pts[i + 1]!];
    put(me, { x: a.x + ((b.x - a.x) * left) / seg[i]! + 1.5, y: 0, z: a.z + ((b.z - a.z) * left) / seg[i]! });
    me.health.hp = me.stats.final.maxHealth * 0.15;
    return { sim, me, foe, put, cause };
  }

  it('riding home is no escape from a close enemy hero: a retreating rider gets off rather than be knocked off', async () => {
    const { sim, me, foe, put } = await retreatingUnderCable();
    let n = 0;
    while (me.motor.updraft === null && n++ < t(3)) sim.step();
    expect(me.motor.updraft, 'boards for home').not.toBeNull();
    for (let i = 0; i < t(0.5); i++) sim.step();
    expect(me.motor.updraft, 'riding home').not.toBeNull();
    let riding = 0;
    for (let i = 0; i < t(1); i++) {
      put(foe, { x: me.pos.x + 6, y: 0, z: me.pos.z });
      sim.step();
      if (me.motor.updraft !== null) riding++;
    }
    expect(riding, 'off within half a second of the enemy showing').toBeLessThan(t(0.5));
  });

  it('a bot hit by an enemy hero does not try to board for a while (the latch would refuse it, and a knock-off would follow)', async () => {
    const { sim, me, foe, cause } = await retreatingUnderCable();
    sim.step();
    sim.ctx.effects.apply({ kind: 'damage', amount: 1, type: 'talon' }, { entity: me.id, point: { ...me.pos }, dir: { x: 0, y: 0, z: 1 } }, cause(foe));
    sim.step(); // the hit resolves in the damage phase, after this tick's decisions
    const bot = botsOf(sim.ctx)[0]!;
    const from = { ...me.pos };
    let latching = 0;
    for (let i = 0; i < t(2); i++) {
      sim.step();
      if (bot.debug().latchFrom !== null || me.motor.updraft !== null) latching++;
    }
    expect(latching, 'never stands holding Jump under the cable').toBe(0);
    expect(Math.hypot(me.pos.x - from.x, me.pos.z - from.z), 'walks home instead').toBeGreaterThan(5);
  });
});
