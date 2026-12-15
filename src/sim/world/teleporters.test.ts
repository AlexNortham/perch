/** Teleporter pads (D-LEVEL-019) on the flat arena: a short channel on a pad, arrival on its pair, step off to return. */
import { describe, expect, it } from 'vitest';
import type { Teleporter } from '../core/contracts';
import { TICK_RATE } from '../data/core';
import { TELEPORT } from '../data/world';
import { createSandbox } from '../../../tests/helpers/sandbox';
import { createTeleporters } from './teleporters';

const pads: Teleporter[] = [
  { pos: { x: -10, y: 0, z: 0 }, radius: 2, pair: 1 },
  { pos: { x: 10, y: 0, z: 0 }, radius: 2, pair: 0 },
];

async function fixture(set: readonly Teleporter[] = pads) {
  const sb = await createSandbox({ map: 'arena', heroes: ['shrike'], options: { neutrals: false } });
  const tp = createTeleporters({ ...sb.ctx, map: { ...sb.ctx.map, teleporters: set } });
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      sb.step();
      tp.update();
    }
  };
  return { sb, step, id: sb.heroes[0]! };
}

describe('teleporters', () => {
  it('moves a hero who stands through the channel to the pair, and not back until they step off', async () => {
    const { sb, step, id } = await fixture();
    sb.place(id, { x: -10, y: 0, z: 0 });
    step(Math.floor(TELEPORT.channelS * TICK_RATE) - 2);
    expect(sb.hero(id).pos.x).toBeCloseTo(-10, 0);
    step(4);
    expect(sb.hero(id).pos.x).toBeCloseTo(10, 0);
    step(Math.ceil(TELEPORT.channelS * TICK_RATE) * 2);
    expect(sb.hero(id).pos.x).toBeCloseTo(10, 0);
    sb.place(id, { x: 20, y: 0, z: 0 });
    step(2);
    sb.place(id, { x: 10, y: 0, z: 0 });
    step(Math.ceil(TELEPORT.channelS * TICK_RATE) + 2);
    expect(sb.hero(id).pos.x).toBeCloseTo(-10, 0);
  });

  it('cancels the channel when the hero leaves the pad', async () => {
    const { sb, step, id } = await fixture();
    sb.place(id, { x: -10, y: 0, z: 0 });
    step(Math.floor(TELEPORT.channelS * TICK_RATE / 2));
    sb.place(id, { x: -20, y: 0, z: 0 });
    step(2);
    sb.place(id, { x: -10, y: 0, z: 0 });
    step(Math.floor(TELEPORT.channelS * TICK_RATE) - 2);
    expect(sb.hero(id).pos.x).toBeCloseTo(-10, 0);
  });

  it('takes a pad\'s own channel time when it has one (the ring\'s 4 s, D-LEVEL-024)', async () => {
    const { sb, step, id } = await fixture(pads.map((p) => ({ ...p, channelS: 4 })));
    sb.place(id, { x: -10, y: 0, z: 0 });
    step(4 * TICK_RATE - 2);
    expect(sb.hero(id).pos.x).toBeCloseTo(-10, 0);
    step(4);
    expect(sb.hero(id).pos.x).toBeCloseTo(10, 0);
  });
});
