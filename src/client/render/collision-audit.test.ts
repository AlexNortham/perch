import { describe, expect, it } from 'vitest';
import { loadMap } from '../../sim/world/map';
import { auditCollisions } from './collision-audit';

const show = (h: ReturnType<typeof auditCollisions>[number]) => `${h.source} ${h.materials.join('/')} at (${h.x}, ${h.y}, ${h.z}): ${h.area} m², falls ${h.drop} m`;

describe('collision audit (npm run collision-audit writes the full list)', () => {
  it('every walkable-looking surface the renderer draws has a collider under it', () => {
    expect(auditCollisions(loadMap('main')).map(show)).toEqual([]);
  }, 300_000);

  // The green backdrop floor once lay under the whole map and passed for ground over every sunken floor (D-LEVEL-018).
  it('no grass or moss ground, backdrop included, hangs 0.35 m or more over its collider', () => {
    expect(auditCollisions(loadMap('main'), true).map(show)).toEqual([]);
  }, 300_000);
});
