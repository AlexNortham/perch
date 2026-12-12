import { describe, expect, it } from 'vitest';
import type { EntityView, SimView } from '../../sim/core/contracts';
import { ECONOMY } from '../../sim/data/economy';
import { shownTeamWorth, shownWorth } from './hud-model';
import { CAMP_TIER_STYLE } from './constants';
import { LEGEND, pickupGlyph, shopGlyph } from './mapglyphs';
import { campUp, mapMarks, timerFraction } from './minimap';

const structure = (id: number, type: string): EntityView => ({ id, kind: 'structure', type, structure: { type } }) as unknown as EntityView;

describe('minimap content', () => {
  it('leaves Nests off the map but keeps other structures', () => {
    const marks = mapMarks([structure(1, 'nest'), structure(2, 'hawk'), { id: 3, kind: 'hero', type: 'owl' } as unknown as EntityView]);
    expect(marks.map((e) => e.id)).toEqual([2, 3]);
  });

  it('camp timers are a ring fraction, never a number', () => {
    expect(timerFraction(30, 60)).toBe(0.5);
    expect(timerFraction(0, 60)).toBe(0);
    expect(timerFraction(5, 0)).toBe(0);
    expect(timerFraction(90, 60)).toBe(1);
  });
});

describe('net worth on the top bar (D-EP-055)', () => {
  it('counts the starting purse for a hero and for each bird in a flock', () => {
    expect(shownWorth(0)).toBe(ECONOMY.startSeeds);
    const view = { teams: { dawn: { netWorth: 100 }, dusk: { netWorth: 0 } }, heroes: [{ team: 'dawn' }, { team: 'dawn' }, { team: 'dusk' }] } as unknown as Pick<SimView, 'teams' | 'heroes'>;
    expect(shownTeamWorth(view, 'dawn')).toBe(100 + 2 * ECONOMY.startSeeds);
    expect(shownTeamWorth(view, 'dusk')).toBe(ECONOMY.startSeeds);
  });
});

describe('Thicket camp marks (user request)', () => {
  it('the three tiers differ in shape, size, colour and pips, and a camp is up when its spawn tick is unset or past', () => {
    const t = [CAMP_TIER_STYLE[1], CAMP_TIER_STYLE[2], CAMP_TIER_STYLE[3]];
    expect(new Set(t.map((x) => x.shape)).size).toBe(3);
    expect(new Set(t.map((x) => x.colour)).size).toBe(3);
    expect(t.map((x) => x.pips)).toEqual([1, 2, 3]);
    expect(t[0]!.r).toBeLessThan(t[2]!.r);
    expect(campUp(null, 100)).toBe(true);
    expect(campUp(undefined, 100)).toBe(true);
    expect(campUp(100, 100)).toBe(true);
    expect(campUp(101, 100)).toBe(false);
  });
});

describe('map glyphs and legend', () => {
  it('each pickup kind has its own glyph, sprigs and crumbs have none, and shops map to roost, stall and den', () => {
    const kinds = ['berry', 'rune', 'keepsake', 'egg', 'ember'] as const;
    const ids = kinds.map((k) => pickupGlyph(k));
    expect(new Set(ids).size).toBe(kinds.length);
    expect(ids.every((g) => g !== null && !g.startsWith('camp'))).toBe(true);
    expect(pickupGlyph('sprig')).toBeNull();
    expect(pickupGlyph('crumb')).toBeNull();
    expect(pickupGlyph('pod')).toBeNull();
    expect(shopGlyph({ kind: 'roost' })).toBe('roost');
    expect(shopGlyph({ kind: 'stall' })).toBe('stall');
    expect(shopGlyph({ kind: 'stall', neutral: true })).toBe('den');
  });

  it('the legend names every glyph once', () => {
    const ids = LEGEND.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of ['berry', 'rune', 'keepsake', 'roost', 'stall', 'den', 'station', 'camp1', 'camp2', 'camp3'] as const) expect(ids).toContain(g);
  });
});
