import { describe, expect, it } from 'vitest';
import type { EntityId, StructureType } from '../core/contracts';
import { STRUCTURE_GATE } from '../data/world';
import { createSandbox } from '../../../tests/helpers/sandbox';
import type { Sandbox } from '../../../tests/helpers/sandbox';

const HIT = 100;

/** Damage a hit credited to `by` did to `target` (0 when it was dropped). */
function dealt(sb: Sandbox, by: EntityId, target: EntityId): number {
  const before = sb.health(target).hp;
  sb.apply({ kind: 'damage', amount: HIT, type: 'talon' }, target, sb.cause(by, { via: 'weapon' }));
  sb.step();
  return before - sb.health(target).hp;
}

describe('the range gate on Hawks and Herons (D-SYS-020)', () => {
  it.each(['hawk', 'heron'] as const)('a hero hurts a %s only from within its attack range; fledglings and summons follow the rule of their credit', async (type: StructureType) => {
    const sb = await createSandbox({ heroes: [{ hero: 'shrike', team: 'dawn', at: { x: 0, y: 0, z: -30 } }] });
    const hero = sb.heroes[0]!;
    const gate = STRUCTURE_GATE[type]!;
    const tower = sb.dummy({ kind: 'structure', type, team: 'dusk', at: { x: 0, y: 0, z: 0 }, hp: 10_000 });
    sb.place(hero, { x: 0, y: 0, z: -(gate + 2) });
    expect(dealt(sb, hero, tower), 'from outside its range: nothing').toBe(0);
    const summon = sb.dummy({ kind: 'unit', type: 'summon', owner: hero, team: 'dawn', at: { x: 0, y: 0, z: -3 }, hp: 100 });
    expect(dealt(sb, summon, tower), 'a summon beside it, its hero outside: nothing').toBe(0);
    const fledgling = sb.dummy({ kind: 'unit', type: 'slinger', lane: 'riverbank', team: 'dawn', at: { x: 0, y: 0, z: -(gate + 10) }, hp: 100 });
    expect(dealt(sb, fledgling, tower), 'a fledgling from anywhere').toBeGreaterThan(0);
    sb.place(hero, { x: 0, y: 0, z: -(gate - 2) });
    expect(dealt(sb, hero, tower), 'from inside its range').toBeGreaterThan(0);
    expect(dealt(sb, summon, tower), 'its summon, the hero inside').toBeGreaterThan(0);
  });

  it('leaves Wardens, Shrines and the Patron ungated, as the reference does', async () => {
    const sb = await createSandbox({ heroes: [{ hero: 'shrike', team: 'dawn', at: { x: 0, y: 0, z: -35 } }] });
    const hero = sb.heroes[0]!;
    for (const type of ['warden', 'shrine', 'patron'] as const) {
      const s = sb.dummy({ kind: 'structure', type, team: 'dusk', at: { x: 0, y: 0, z: 0 }, hp: 10_000 });
      expect(dealt(sb, hero, s), type).toBeGreaterThan(0);
      sb.ctx.store.despawn(s);
    }
  });
});
