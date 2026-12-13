import { describe, expect, it } from 'vitest';
import { loadMap } from '../../sim/world/map';
import { auditCollisions } from './collision-audit';

describe('collision audit (npm run collision-audit writes the full list)', () => {
  it('every walkable-looking surface the renderer draws has a collider under it', () => {
    const hits = auditCollisions(loadMap('main'));
    expect(hits.map((h) => `${h.source} ${h.materials.join('/')} at (${h.x}, ${h.y}, ${h.z}): ${h.area} m², falls ${h.drop} m`)).toEqual([]);
  }, 300_000);
});
