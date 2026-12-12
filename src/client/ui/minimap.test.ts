import { describe, expect, it } from 'vitest';
import type { EntityView, SimView } from '../../sim/core/contracts';
import { ECONOMY } from '../../sim/data/economy';
import { shownTeamWorth, shownWorth } from './hud-model';
import { UPDRAFT_CLAIM } from '../../sim/data/world';
import { makeLine } from '../../sim/core/updrafts';
import type { PlayerTeam } from '../../sim/core/contracts';
import { TEAM_CSS } from './constants';
import { cableMarks, mapMarks, ownedFronts, ownedRuns, timerFraction } from './minimap';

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

  it('colours each lane by who owns its cable and marks the fronts, following the ownership as it changes', () => {
    const seg = UPDRAFT_CLAIM.segmentM;
    // A straight 10-stretch cable up the z axis; the map projection is just (x, z).
    const line = makeLine([{ x: 0, y: 12, z: 0 }, { x: 0, y: 12, z: seg * 10 }]);
    const flat = (q: { x: number; z: number }) => ({ x: q.x, y: q.z });
    const owners: (PlayerTeam | null)[] = ['dawn', 'dawn', 'dawn', 'dawn', null, null, 'dusk', 'dusk', 'dusk', 'dusk'];
    let m = cableMarks(owners, line, flat);
    expect(m.runs.map((r) => [r.css, r.pts[0]!.y, r.pts.at(-1)!.y])).toEqual([[TEAM_CSS.dawn, 0, seg * 4], [TEAM_CSS.dusk, seg * 6, seg * 10]]);
    expect(m.fronts.map((q) => q.y), 'a front at each flock\'s edge of the open middle').toEqual([seg * 4, seg * 6]);
    // Dawn's fledglings walk the middle and into Dusk's stretch: one front where the colours meet.
    owners.fill('dawn', 4, 7);
    m = cableMarks(owners, line, flat);
    expect(m.runs.map((r) => [r.css, r.pts.at(-1)!.y])).toEqual([[TEAM_CSS.dawn, seg * 7], [TEAM_CSS.dusk, seg * 10]]);
    expect(m.fronts.map((q) => q.y)).toEqual([seg * 7]);
    expect(ownedFronts([{ from: 0, to: 40 }], 40), 'a lane owned end to end has no front').toEqual([]);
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
