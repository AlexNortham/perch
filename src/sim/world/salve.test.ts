import { describe, expect, it } from 'vitest';
import type { PickupEntity } from '../core/contracts';
import { TICK_RATE } from '../data/core';
import { SALVE } from '../data/world';
import { createSandbox } from '../../../tests/helpers/sandbox';
import type { Sandbox } from '../../../tests/helpers/sandbox';

const salves = (sb: Sandbox): PickupEntity[] => sb.ctx.store.list('pickup').filter((p) => p.pickup.type === 'salve');

async function arena() {
  const sb = await createSandbox({
    heroes: [
      { hero: 'shrike', team: 'dawn', at: { x: -30, y: 0, z: -30 } },
      { hero: 'kingfisher', team: 'dawn', at: { x: -30, y: 0, z: 30 } },
      { hero: 'lyrebird', team: 'dusk', at: { x: 30, y: 0, z: 30 } },
    ],
  });
  const [taker, ally, foe] = sb.heroes as [number, number, number];
  // A Dusk Mender killed by the Dawn Shrike drops its Salve where it fell.
  const mender = sb.dummy({ kind: 'unit', type: 'mender', team: 'dusk', at: { x: 0, y: 0, z: 0 }, hp: 100 });
  sb.apply({ kind: 'damage', amount: 1000, type: 'talon' }, mender, sb.cause(taker, { via: 'weapon' }));
  sb.step();
  return { sb, taker, ally, foe };
}

describe('the Mender\'s Salve (D-SYS-019)', () => {
  it('drops where a Mender dies, is left alone by its own flock and heals the taker\'s flock nearby', async () => {
    const { sb, taker, ally, foe } = await arena();
    const [salve] = salves(sb);
    expect(salve?.pickup.variant, 'marked with the Mender\'s flock').toBe('dusk');
    expect(Math.hypot(salve!.pos.x, salve!.pos.z)).toBeLessThan(0.01);

    sb.place(foe, { x: 2, y: 0, z: 0 });
    sb.step(5);
    expect(salves(sb), 'the Mender\'s own flock can\'t take it').toHaveLength(1);
    sb.place(foe, { x: 30, y: 0, z: 30 });

    // Two hurt Dawn heroes and a hurt Dawn fledgling inside the heal radius; the taker walks to the reach.
    const fledgling = sb.dummy({ kind: 'unit', type: 'scrapper', team: 'dawn', at: { x: 0, y: 0, z: SALVE.radiusM - 5 }, hp: 260 });
    sb.health(fledgling).hp = 60;
    sb.place(ally, { x: -10, y: 0, z: 0 });
    for (const id of [taker, ally]) sb.health(id).hp = 100;
    const missing = (id: number) => sb.hero(id).stats.final.maxHealth - 100;
    const flat = SALVE.base + (SALVE.perMinute * sb.sim.tick) / TICK_RATE / 60;
    sb.place(taker, { x: SALVE.reachM - 1, y: 0, z: 0 });
    sb.step();
    expect(salves(sb), 'taken by the other flock within reach').toHaveLength(0);
    sb.step(SALVE.overS * TICK_RATE + 2);
    for (const id of [taker, ally]) {
      expect(sb.health(id).hp, 'each hero gets half: two heroes share it').toBeCloseTo(100 + (missing(id) * SALVE.missing + flat) / 2, 0);
    }
    expect(sb.health(fledgling).hp, 'the fledgling gets its share × 1.3').toBeCloseTo(60 + ((200 * SALVE.missing + flat) / 2) * SALVE.unitMult, 0);
    expect(sb.health(foe).hp, 'nothing for the other flock').toBe(sb.hero(foe).stats.final.maxHealth);
  });

  it('is gone after its life when no one takes it', async () => {
    const { sb } = await arena();
    expect(salves(sb)).toHaveLength(1);
    sb.step(SALVE.lifeS * TICK_RATE - 2);
    expect(salves(sb)).toHaveLength(1);
    sb.step(2);
    expect(salves(sb)).toHaveLength(0);
  });
});
