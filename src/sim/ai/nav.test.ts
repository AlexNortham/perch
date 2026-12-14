import { describe, expect, it } from 'vitest';
import type { MapData } from '../core/contracts';
import { navFor } from './nav';

describe('nav nearest', () => {
  it('scores a close node in the next cell above a high one in the point\'s own cell', () => {
    // The rework's Dawn mid Heron at (0, 0, −120.6): its 8 m cell holds only an Updraft station node 12 m up, the lane
    // node 0.6 m away sits in the next cell.
    const station = { x: 0, y: 12, z: -126.6 };
    const lane = { x: 0, y: 0, z: -120 };
    const map = { nav: { nodes: [station, lane], links: [] }, structures: [] } as unknown as MapData;
    expect(navFor(map).nearest({ x: 0, y: 0, z: -120.6 })).toBe(1);
  });
});
