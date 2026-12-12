import { describe, expect, it } from 'vitest';
import { HERO_IDS } from '../../../sim/core/contracts';
import { ITEMS } from '../../../sim/data/items';
import { HEROES } from '../../../sim/heroes/registry';
import { abilityIcon, itemIcon } from './index';

describe('pictograms (gap audit 2 #7)', () => {
  it('every item has its own icon', () => {
    const icons = ITEMS.map((d) => itemIcon(d));
    for (const svg of icons) expect(svg.startsWith('<svg')).toBe(true);
    expect(new Set(icons).size).toBe(ITEMS.length);
  });

  it('every ability of every hero has its own icon', () => {
    const icons: string[] = [];
    for (const id of HERO_IDS) for (const a of HEROES[id].def.abilities) icons.push(abilityIcon(a));
    expect(icons.length).toBeGreaterThanOrEqual(HERO_IDS.length * 4);
    expect(new Set(icons).size).toBe(icons.length);
  });
});
