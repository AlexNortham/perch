// WP-A1 acceptance checks that need no match (D-BAL-007): the respawn curve at the reference's marks, the level curve
// against D-DIR-017's net worth, the AP total, the purse, and the time-to-kill arithmetic of tools/pacing.ts.
import { describe, expect, it } from 'vitest';
import { respawnSeconds } from '../src/sim/combat';
import { ECONOMY } from '../src/sim/data/economy';
import { ITEMS } from '../src/sim/data/items';
import { TARGETS, timeToKill } from './pacing';

const L = ECONOMY.levels;
const levelFor = (earned: number): number => {
  let level = 1;
  while (level < L.max && earned >= L.baseCost * level + L.costGrowth * level * (level - 1)) level++;
  return level;
};

describe('WP-A1 power curve', () => {
  it('respawn fits the reference: 33 s at 19:00, 41–66 s at 37:00, rising from 16:00 to 30:00', () => {
    const at = (min: number): number => respawnSeconds(min * 60, false);
    expect(at(16)).toBeCloseTo(28.5);
    expect(at(19)).toBeCloseTo(33);
    expect(at(30)).toBeCloseTo(49.5);
    expect(at(37)).toBeCloseTo(60);
    expect(at(37)).toBeGreaterThanOrEqual(41);
    expect(at(37)).toBeLessThanOrEqual(66);
  });

  it('the level curve puts the reference\'s net worth (purse included) within 2 levels of its level', () => {
    for (const t of TARGETS) expect(Math.abs(levelFor(t.netWorth - ECONOMY.startSeeds) - t.level), `${t.min}:00`).toBeLessThanOrEqual(2);
  });

  it('levels past apUntil add no AP: the total stays 32', () => {
    let ap = 0;
    for (let l = 2; l <= L.max; l++) ap += l > L.apUntil ? 0 : l % L.doubleApEvery === 0 ? 2 : 1;
    expect(ap).toBe(32);
  });

  it('the purse buys a tier-1 item in the pre-match', () => {
    expect(Math.min(...ITEMS.filter((i) => i.tier === 1).map((i) => i.cost))).toBeLessThanOrEqual(ECONOMY.startSeeds);
  });

  it('time to kill: shots at the fire rate, a full reload between magazines', () => {
    const gun = { shot: 50, rate: 2, magazine: 4, reload: 2 };
    expect(timeToKill(gun, 50)).toBe(0);
    expect(timeToKill(gun, 200)).toBeCloseTo(1.5);
    expect(timeToKill(gun, 201)).toBeCloseTo(3.5);
  });
});
