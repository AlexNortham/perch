// Updraft riding rules (D-SYS-029 to D-SYS-031): no gun, casting or item actives while riding; enemy hero damage knocks
// a rider off (not on the ride out of the Roost); the long boost. Written test-first.
import { describe, expect, it } from 'vitest';
import { Button, type EntityId, type Vec3 } from '../../src/sim/core/contracts';
import { TICK_RATE } from '../../src/sim/data/core';
import { createSandbox, type Sandbox } from '../helpers/sandbox';

const CABLE_ABOVE_M = 12;
const t = (s: number) => Math.ceil(s * TICK_RATE);
const lerp = (a: Vec3, b: Vec3, f: number): Vec3 => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f });

async function line() {
  const sb = await createSandbox({ map: 'main', heroes: ['shrike', 'lyrebird'], options: { structures: false } });
  const [hero, foe] = sb.heroes as [EntityId, EntityId];
  const cable = sb.ctx.map.updrafts.find((u) => u.lane === 'riverbank')!;
  const k = cable.points.findIndex((p, i) => p.y === CABLE_ABOVE_M && cable.points[i + 1]?.y === CABLE_ABOVE_M);
  /** On the ground under the cable's first lane segment, `f` of the way along, 1.5 m to the side. */
  const under = (f: number): Vec3 => {
    const p = lerp(cable.points[k]!, cable.points[k + 1]!, f);
    return { x: p.x + 1.5, y: p.y - CABLE_ABOVE_M, z: p.z };
  };
  return { sb, hero, foe, under };
}

const riding = (sb: Sandbox, id: EntityId) => sb.hero(id).motor.updraft !== null;

/** Latch from the ground and ride until settled on the cable (the pull-up takes under 0.7 s). */
function ride(sb: Sandbox, hero: EntityId, at: Vec3): void {
  sb.place(hero, at);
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
