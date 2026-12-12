import { LOD } from 'three';
import type { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { ViewFlag } from '../../sim/core/contracts';
import type { EntityView } from '../../sim/core/contracts';
import { FAR_MIN, FOG_OPAQUE, QUALITY_PRESETS } from './constants';
import { createModelKit } from './models';
import { InstanceProxy } from './rigs/fledgling-rig';

/**
 * How far the renderer draws units and heroes (the "render distance" report, D-RENDER-022): a lane seen end to end.
 * What the player sees of enemies beyond 40 m is the sim's vision (VISION in sim/data/world.ts), not these limits.
 */
const LANE_M = 250;
/** At 160 m (most of a lane) the blue-hour haze leaves a unit at least this share of its own colour (§10.2). */
const HAZE_M = 160;
const MIN_CLEAR = 0.3;
/** Building a sculpted bird takes a few seconds on a loaded test run. */
const BUILD_MS = 60_000;

const entity = (over: Partial<EntityView>): EntityView => ({
  id: 1, kind: 'hero', team: 'dusk', type: 'shrike', pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
  radius: 0.4, hp: 100, maxHp: 100, shield: 0, flags: ViewFlag.Grounded, mode: null, seenBy: 3, ...over,
});
const lodOf = (model: Object3D): LOD | null => {
  let lod: LOD | null = null;
  model.traverse((o) => {
    if (o instanceof LOD) lod = o;
  });
  return lod;
};

describe('render distance: units and heroes draw a whole lane away', { timeout: BUILD_MS }, () => {
  const kit = createModelKit();

  it('keeps a hero model drawn at lane length: its last level of detail has no far end', () => {
    const lod = lodOf(kit.create(entity({})));
    expect(lod).not.toBeNull();
    expect(lod?.getObjectForDistance(LANE_M)).toBe(lod?.levels[lod.levels.length - 1]?.object);
  });

  it('never culls a fledgling by distance', () => {
    for (const type of ['scrapper', 'slinger']) {
      const proxy = kit.create(entity({ kind: 'unit', type }));
      expect(proxy).toBeInstanceOf(InstanceProxy);
      expect((proxy as InstanceProxy).kind.cull).toBeGreaterThanOrEqual(LANE_M);
    }
  });

  it('puts the far plane past a lane at player height on every quality', () => {
    for (const [q, p] of Object.entries(QUALITY_PRESETS)) expect(Math.max(FAR_MIN, FOG_OPAQUE / p.fogDensity), q).toBeGreaterThanOrEqual(LANE_M);
  });

  it('lets a unit 160 m away keep at least 30 % of its colour through the haze on every quality', () => {
    for (const [q, p] of Object.entries(QUALITY_PRESETS)) expect(Math.exp(-((p.fogDensity * HAZE_M) ** 2)), q).toBeGreaterThanOrEqual(MIN_CLEAR);
  });
});
