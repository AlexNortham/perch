import { describe, expect, it } from 'vitest';
import type { MapData } from '../../../sim/core/contracts';
import { roomSight } from './rooms';

// One building, 10 x 10 m round the origin, two storeys; a door in the ground floor's north wall (+z), a roof hatch over
// the upper floor; and a shed (building 1) with no openings, 20 m east.
const room = (building: number, storey: number, x: number, y: number) => ({ building, storey, volume: { centre: { x, y, z: 0 }, size: { x: 10, y: 4, z: 10 }, yaw: 0 } });
const map = {
  rooms: [room(0, 0, 0, 2), room(0, 1, 0, 6), room(1, 0, 20, 2)],
  openings: [
    { kind: 'door', rooms: [0, -1], centre: { x: 0, y: 1, z: 5 }, width: 1.2, height: 2.2, yaw: 0, passable: true },
    { kind: 'hatch', rooms: [1, -1], centre: { x: 2, y: 8, z: 2 }, width: 1, height: 0.3, yaw: 0, passable: true },
  ],
} as unknown as MapData;

const seen = (x: number, y: number, z: number): boolean[] => {
  const s = roomSight(map);
  s.update({ x, y, z });
  return [0, 1, 2].map((i) => s.seen(i));
};

describe('room sight (D-LEVEL-031)', () => {
  it('sees through a door from its outdoor side, and the storey above it by the stair', () => {
    expect(seen(0, 2, 12)).toEqual([true, true, false]);
  });
  it('sees nothing of a building from behind its blank walls, at street level', () => {
    expect(seen(0, 2, -12)).toEqual([false, false, false]);
  });
  it('sees the top storey from above its roof hatch, and the floor below it', () => {
    expect(seen(0, 12, -12)).toEqual([true, true, false]);
  });
  it('sees every room of the building the camera is in, and a closed shed only from inside', () => {
    expect(seen(0, 6, 0)).toEqual([true, true, false]);
    expect(seen(20, 2, 0)).toEqual([false, false, true]);
  });
});
