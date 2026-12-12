import { describe, expect, it } from 'vitest';
import type { EntityView, SimView } from '../../sim/core/contracts';
import { ECONOMY } from '../../sim/data/economy';
import { shownTeamWorth, shownWorth } from './hud-model';
import { UPDRAFT_CLAIM } from '../../sim/data/world';
import { mapMarks, ownedRuns, timerFraction } from './minimap';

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

  it('draws each flock\'s runs of cable, not the stretches no one owns (D-SYS-018)', () => {
    const seg = UPDRAFT_CLAIM.segmentM;
    expect(ownedRuns(['dawn', 'dawn', null, 'dusk', 'dawn', 'dusk'], seg * 5.5)).toEqual([
      { team: 'dawn', from: 0, to: seg * 2 },
      { team: 'dusk', from: seg * 3, to: seg * 4 },
      { team: 'dawn', from: seg * 4, to: seg * 5 },
      { team: 'dusk', from: seg * 5, to: seg * 5.5 },
    ]);
    expect(ownedRuns([null, null], seg * 2)).toEqual([]);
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
