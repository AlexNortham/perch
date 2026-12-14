import { describe, expect, it } from 'vitest';
import type { MapData } from '../../core/contracts';
import { ARENA } from './index';
import { layerAt } from './layers';

describe('layerAt (D-AI-020)', () => {
  const map: MapData = {
    ...ARENA,
    layerVolumes: [
      { layer: 'deep', min: { x: -10, y: -20, z: -10 }, max: { x: 10, y: -10, z: 10 } },
      { layer: 'under', min: { x: -10, y: -20, z: -10 }, max: { x: 10, y: -0.5, z: 10 } },
    ],
  };

  it('is street on a map without volumes and outside every volume', () => {
    expect(layerAt(ARENA, { x: 0, y: -5, z: 0 })).toBe('street');
    expect(layerAt(map, { x: 0, y: 0, z: 0 })).toBe('street');
    expect(layerAt(map, { x: 11, y: -5, z: 0 })).toBe('street');
  });

  it('takes the first volume holding the point, bounds inclusive', () => {
    expect(layerAt(map, { x: 0, y: -5, z: 0 })).toBe('under');
    expect(layerAt(map, { x: 10, y: -0.5, z: -10 })).toBe('under');
    expect(layerAt(map, { x: 0, y: -18, z: 0 })).toBe('deep');
    expect(layerAt(map, { x: 0, y: -10, z: 0 })).toBe('deep');
  });
});
