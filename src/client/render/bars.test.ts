import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ViewFlag } from '../../sim/core/contracts';
import type { EntityView, SimView } from '../../sim/core/contracts';
import { HEROES } from '../../sim/heroes/registry';
import type { Frame } from '../app/contracts';
import { ALLY_TEAL, ENEMY_RED, NEUTRAL_COLOUR, TEAM_COLOURS } from '../app/palette';
import { barKind, planBars } from './bars';
import type { Bar } from './bars';
import { BARS } from './constants';

const W = 1920;
const H = 1080;
/** Seen by both flocks; 0 is seen by neither. */
const BOTH = 3;
const LOCAL = 1;

const ent = (id: number, kind: EntityView['kind'], type: string, team: EntityView['team'], z: number, over: Partial<EntityView> = {}): EntityView => ({
  id, kind, type, team, pos: { x: 0, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, radius: 0.5, hp: 100, maxHp: 100,
  shield: 0, flags: ViewFlag.Grounded, mode: null, seenBy: BOTH, ...over,
});
const frame = (entities: EntityView[]): Frame => {
  const heroes = entities.filter((e) => e.kind === 'hero').map((e) => ({ id: e.id, team: e.team, level: 7 }));
  const v = { tick: 1, seconds: 1, entities, heroes, localHero: LOCAL } as unknown as SimView;
  return { prev: v, curr: v, alpha: 1, dt: 1 / 60 };
};
// The camera at 2 m, looking down -z.
const camera = new PerspectiveCamera(60, W / H, 0.1, 1000);
camera.position.set(0, 2, 0);
camera.lookAt(0, 2, -1);
camera.updateMatrixWorld();
const plan = (entities: EntityView[]): Bar[] => {
  const out: Bar[] = [];
  return out.slice(0, planBars(frame(entities), camera, W, H, out));
};
const me = ent(LOCAL, 'hero', 'shrike', 'dawn', 0);

describe('world health bars', () => {
  it('gives fledglings flock-coloured bars, creatures neutral ones, the Roc a larger one, and nothing to summons or structures', () => {
    const bars = plan([me, ent(2, 'unit', 'scrapper', 'dawn', -10), ent(3, 'unit', 'slinger', 'dusk', -12), ent(4, 'unit', 'beetle', 'neutral', -14), ent(5, 'unit', 'roc', 'neutral', -20, { radius: 3 }), ent(6, 'unit', 'trap', 'dawn', -8), ent(7, 'structure', 'hawk', 'dusk', -30)]);
    expect(bars.map((b) => b.kind)).toEqual(['unit', 'unit', 'creature', 'roc']);
    expect(bars.map((b) => b.colour)).toEqual([TEAM_COLOURS.dawn.primary, TEAM_COLOURS.dusk.primary, NEUTRAL_COLOUR, NEUTRAL_COLOUR]);
    expect(BARS.roc.w).toBeGreaterThan(BARS.creature.w * 2);
    expect(BARS.unit.w).toBeLessThan(BARS.hero.w / 2);
    expect(barKind(ent(8, 'pickup', 'egg', 'neutral', 0))).toBeNull();
  });

  it('labels other heroes with level and name in the friend-or-foe colour, and leaves the local bird to the HUD', () => {
    const bars = plan([me, ent(2, 'hero', 'owl', 'dawn', -10), ent(3, 'hero', 'kingfisher', 'dusk', -15)]);
    expect(bars).toHaveLength(2);
    expect(bars[0]).toMatchObject({ kind: 'hero', level: 7, name: HEROES.owl.def.name, nameColour: ALLY_TEAL });
    expect(bars[1]).toMatchObject({ kind: 'hero', name: HEROES.kingfisher.def.name, nameColour: ENEMY_RED });
  });

  it('hides enemies the flock cannot see (fog of war), the dead, and anything behind the camera or off screen', () => {
    const bars = plan([
      me,
      ent(2, 'unit', 'scrapper', 'dusk', -10, { seenBy: 0 }),
      ent(3, 'unit', 'scrapper', 'dawn', -10, { seenBy: 0 }),
      ent(4, 'unit', 'scrapper', 'dusk', -10, { flags: ViewFlag.Dead }),
      ent(5, 'unit', 'scrapper', 'dusk', 10),
      ent(6, 'unit', 'scrapper', 'dusk', -10, { pos: { x: 40, y: 0, z: -10 } }),
    ]);
    // Only the unseen ally: a flock always sees its own.
    expect(bars.map((b) => b.colour)).toEqual([TEAM_COLOURS.dawn.primary]);
  });

  it('fades bars out with distance: full near, partial in the band, none past it', () => {
    const at = (z: number): number => plan([me, ent(2, 'unit', 'scrapper', 'dawn', z)])[0]?.alpha ?? 0;
    expect(at(-10)).toBe(1);
    const mid = at(-(BARS.unit.fadeFrom + BARS.unit.fadeTo) / 2);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(at(-BARS.unit.fadeTo - 5)).toBe(0);
  });

  it('shows the shield after the health, as shares of one bar', () => {
    const [bar] = plan([me, ent(2, 'hero', 'owl', 'dusk', -10, { hp: 50, shield: 30 })]);
    expect(bar?.hp).toBeCloseTo(0.5);
    expect(bar?.shield).toBeCloseTo(0.3);
    const [over] = plan([me, ent(2, 'hero', 'owl', 'dusk', -10, { hp: 100, shield: 100 })]);
    expect((over?.hp ?? 0) + (over?.shield ?? 0)).toBeCloseTo(1);
  });

  it('sits above the entity it belongs to, centred over it', () => {
    const [bar] = plan([me, ent(2, 'unit', 'scrapper', 'dawn', -10)]);
    const feet = new Vector3(0, 0, -10).project(camera);
    expect(bar?.x).toBeCloseTo(W / 2, 0);
    expect(bar?.y ?? H).toBeLessThan(((1 - feet.y) / 2) * H);
  });
});
