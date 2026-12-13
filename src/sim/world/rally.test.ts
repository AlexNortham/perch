import { describe, expect, it } from 'vitest';
import type { EntityId, UnitEntity } from '../core/contracts';
import { TICK_RATE } from '../data/core';
import { ECONOMY } from '../data/economy';
import { FLEDGLINGS, RALLY, WAVES } from '../data/world';
import { createSandbox, standInGate } from '../../../tests/helpers/sandbox';
import { isFledgling } from './fledglings';

const scale = (tick: number) => 1 + WAVES.scalingPerMinute * tick / TICK_RATE / 60;

describe('rallied fledglings after a Shrine falls (D-SYS-021)', () => {
  it('a flock that fells the western Shrine spawns rallied fledglings in Hedgerow and Riverbank only: more damage and health, less bounty', async () => {
    const sb = await createSandbox({ map: 'main', heroes: [{ hero: 'shrike', team: 'dawn' }, { hero: 'kingfisher', team: 'dusk' }], options: { waves: true, structures: true } });
    const [dawn, dusk] = sb.heroes as [EntityId, EntityId];
    const kill = (id: EntityId) => {
      standInGate(sb, dawn, id);
      sb.apply({ kind: 'damage', amount: 1_000_000, type: 'talon' }, id, sb.cause(dawn, { via: 'weapon' }));
      sb.step();
    };
    const towers = sb.ctx.store.list('structure').filter((s) => s.team === 'dusk');
    for (const type of ['hawk', 'heron', 'warden']) for (const s of towers.filter((s) => s.structure.type === type)) kill(s.id);
    const west = towers.find((s) => s.structure.type === 'shrine' && s.pos.x < 0)!;
    kill(west.id);
    expect(west.health.dead, 'the western Dusk Shrine fell').toBe(true);

    for (const u of sb.ctx.store.list('unit').filter(isFledgling)) sb.ctx.store.despawn(u.id);
    sb.ctx.objectives.nextWaveAt = sb.sim.tick + 1;
    sb.step();
    const at = sb.sim.tick;
    const wave = sb.ctx.store.list('unit').filter(isFledgling);
    sb.ctx.objectives.nextWaveAt = Number.MAX_SAFE_INTEGER;
    const rallied = (u: UnitEntity) => u.unit.rallied === true;
    for (const u of wave) {
      const want = u.team === 'dawn' && RALLY.lanes.west.includes(u.unit.lane!);
      expect(rallied(u), `${u.team} ${u.unit.lane} ${u.unit.type}`).toBe(want);
      const hp = FLEDGLINGS[u.unit.type as 'slinger'].hp * scale(at) * (want ? 1 + RALLY.hp : 1);
      expect(u.stats.final.maxHealth).toBeCloseTo(hp, 6);
      expect(u.health.hp).toBeCloseTo(hp, 6);
    }

    // A rallied Dawn Slinger shoots the Dusk hero for +60% (knocked off its Updraft ride first, D-SYS-018).
    const slinger = wave.find((u) => rallied(u) && u.unit.type === 'slinger' && u.unit.lane === 'riverbank')!;
    sb.apply({ kind: 'damage', amount: 1, type: 'talon' }, slinger.id, sb.cause(dusk, { via: 'weapon' }));
    expect(sb.stepUntil(() => slinger.unit.updraft == null && slinger.vel.y === 0, 5 * TICK_RATE), 'lands').not.toBeNull();
    sb.clearEvents();
    const hit = sb.stepUntil(() => {
      sb.place(dusk, { x: slinger.pos.x, y: slinger.pos.y, z: slinger.pos.z + 8 });
      return sb.eventsOf('damage.applied').some((e) => e.source === slinger.id && e.target === dusk);
    }, 5 * TICK_RATE);
    expect(hit, 'the Slinger shoots the hero').not.toBeNull();
    const amount = sb.eventsOf('damage.applied').find((e) => e.source === slinger.id && e.target === dusk)!.amount;
    expect(amount).toBeCloseTo(FLEDGLINGS.slinger.damage * scale(at) * (1 + RALLY.damage), 6);

    // The Dusk hero's last hit on it pays 15% less.
    const before = sb.hero(dusk).progress.seeds;
    sb.apply({ kind: 'damage', amount: 100_000, type: 'talon' }, slinger.id, sb.cause(dusk, { via: 'weapon' }));
    sb.step();
    const v = ECONOMY.fledgling.base.slinger * Math.min(ECONOMY.fledgling.growthCap, 1 + ECONOMY.fledgling.growthPerMin * sb.sim.tick / TICK_RATE / 60);
    // Seeds are whole: within one of the rallied value (the plain value is 15% more, about 8 higher).
    const paid = sb.hero(dusk).progress.seeds - before;
    expect(Math.abs(paid - v * ECONOMY.fledgling.rallied * ECONOMY.fledgling.instantShare)).toBeLessThan(1);
  }, 120_000);
});
