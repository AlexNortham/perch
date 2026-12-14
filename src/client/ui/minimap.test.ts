import { describe, expect, it } from 'vitest';
import type { EntityView, SimView } from '../../sim/core/contracts';
import { ECONOMY } from '../../sim/data/economy';
import { shownTeamWorth, shownWorth } from './hud-model';
import { UPDRAFT_CLAIM } from '../../sim/data/world';
import { makeLine } from '../../sim/core/updrafts';
import type { BlockoutPrim, MapData, PlayerTeam } from '../../sim/core/contracts';
import { CAMP_TIER_STYLE, TEAM_CSS } from './constants';
import { LEGEND, pickupGlyph, shopGlyph, structureKind, darkTint, MINION_COLOUR } from './mapglyphs';
import { layerFloors, minimapLayer } from './minimap-layers';
import { cableMarks, campUp, mapMarks, ownedFronts, ownedRuns, ruinedAnchors, timerFraction, towerFlash } from './minimap';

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

describe('tower and fledgling map marks', () => {
  const anchors = [
    { type: 'hawk', team: 'dawn', pos: { x: 10, y: 0, z: 20 }, lane: 'left' },
    { type: 'heron', team: 'dusk', pos: { x: -5, y: 0, z: 40 }, lane: 'left' },
  ] as unknown as Parameters<typeof ruinedAnchors>[0];
  const live = (type: string, team: string, x: number, z: number, hp: number): EntityView =>
    ({ id: 1, kind: 'structure', type, team, pos: { x, y: 0, z }, hp, maxHp: 100 }) as unknown as EntityView;

  it('keeps a broken icon where a tower stood: no live structure at its anchor, or one at 0 hp', () => {
    expect(ruinedAnchors(anchors, [live('hawk', 'dawn', 10, 20, 50), live('heron', 'dusk', -5, 40, 80)])).toEqual([]);
    expect(ruinedAnchors(anchors, [live('heron', 'dusk', -5, 40, 80)]).map((a) => a.type)).toEqual(['hawk']);
    expect(ruinedAnchors(anchors, [live('hawk', 'dawn', 10, 20, 0), live('heron', 'dusk', -5, 40, 80)]).map((a) => a.type)).toEqual(['hawk']);
  });

  it('flashes when health drops, then fades out', () => {
    expect(towerFlash(100, 90, 0, 50, 12)).toEqual({ until: 62, alpha: 1 });
    expect(towerFlash(90, 90, 62, 56, 12).alpha).toBeCloseTo(0.5);
    expect(towerFlash(90, 90, 62, 70, 12).alpha).toBe(0);
    expect(towerFlash(undefined, 90, 0, 50, 12).alpha).toBe(0);
  });

  it('names every tower tier, the ruin, the Ward and the fledgling in the key', () => {
    const ids = LEGEND.map((l) => l.id);
    for (const id of ['hawk', 'heron', 'warden', 'shrine', 'patron', 'ruin', 'ward', 'minion']) expect(ids).toContain(id);
    expect(structureKind('hawk')).toBe('hawk');
    expect(structureKind('nest')).toBeNull();
  });
});

describe('map readability', () => {
  it('drained towers keep their flock hue: the dark tint is never black', () => {
    expect(darkTint('#ff8800')).not.toBe('rgb(0,0,0)');
    expect(darkTint('#ff8800')).toBe('rgb(91,55,14)');
    expect(MINION_COLOUR.dawn).not.toBe(MINION_COLOUR.dusk);
  });
});

describe('underground minimap views (D-UI-050)', () => {
  const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number): BlockoutPrim => ({ shape: 'box', centre: { x, y, z }, size: { x: sx, y: sy, z: sz }, yaw: 0, material: 'stone', solid: true });
  const map = {
    layerVolumes: [
      { layer: 'under', min: { x: -10, y: -3, z: -10 }, max: { x: 10, y: 1, z: 10 } },
      { layer: 'deep', min: { x: 20, y: -16, z: -10 }, max: { x: 40, y: -12, z: 10 } },
    ],
    prims: [
      box(0, -3.5, 0, 20, 1, 20), // cellar floor, top -3
      box(0, 1.5, 0, 20, 1, 20), // its ceiling, top 2: above the volume
      box(0, -1, 10, 20, 4, 1), // wall, top 1: upper half
      box(30, -16.5, 0, 20, 1, 20), // deep floor
      box(0, 0.5, 40, 20, 1, 20), // street ground
    ],
  } as unknown as MapData;

  it('picks the view from the local bird\'s layer, streets without a bird', () => {
    expect(minimapLayer(map, { x: 0, y: -2.5, z: 0 })).toBe('under');
    expect(minimapLayer(map, { x: 30, y: -15, z: 0 })).toBe('deep');
    expect(minimapLayer(map, { x: 0, y: 0.9, z: 40 })).toBe('street');
    expect(minimapLayer(map, undefined)).toBe('street');
  });

  it('switches view as the bird passes between layers', () => {
    const path = [{ x: 0, y: 0.5, z: 40 }, { x: 0, y: -2.5, z: 0 }, { x: 30, y: -15, z: 0 }, { x: 0, y: -2.5, z: 0 }];
    expect(path.map((p) => minimapLayer(map, p))).toEqual(['street', 'under', 'deep', 'under']);
  });

  it('draws only the floors in the layer\'s volumes: no ceilings, walls or other layers', () => {
    expect(layerFloors(map, 'under').map((p) => p.centre.y)).toEqual([-3.5]);
    expect(layerFloors(map, 'deep').map((p) => p.centre.y)).toEqual([-16.5]);
    expect(layerFloors(map, 'street')).toEqual([]);
  });
});
