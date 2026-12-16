import { describe, expect, it, vi } from 'vitest';
import type { MapId } from '../core/contracts';
import { arcLengthAt, makeLine } from '../core/updrafts';
import { TICK_RATE } from '../data/core';
import { UPDRAFT_CLAIM } from '../data/world';
import { createSim } from '../index';
import { HALL, RING_Y } from './map/data/ring-middle';

// The ring whatever PERCH_MAP says: its Riverbank cable runs over the hall's stepped roof.
vi.mock('./map', async (importOriginal) => {
  const orig = await importOriginal<typeof import('./map')>();
  return { ...orig, loadMap: (id: MapId) => (id === 'main' ? orig.loadRing() : orig.loadMap(id)) };
});

/** Over the hall's roof: inside its widest tier, off the open lane cut. */
const HALF_X = Math.max(HALL.long[0], HALL.short[0]);
const ROOF_Z = HALL.lane;
const ON_ROOF_M = 1;

describe('ring: fledglings drop off the Riverbank cable only over the lane (D-SYS-018)', () => {
  // Over the roof it rides on; over the cut's end it drops and falls straight, not marching on onto the 14.4 m tier (seed 11).
  it.each([['the hall roof', 2], ['the cut, by its end', -HALL.lane - 3]])('a rider whose drop point is over %s lands on the lane, never on a roof tier', async (_, dropZ) => {
    const sim = await createSim({ seed: 1, roster: [], options: { structures: true, waves: true, neutrals: false, prematchS: 0, laneStart: false } });
    const i = sim.ctx.map.updrafts.findIndex((u) => u.lane === 'riverbank');
    const line = makeLine(sim.ctx.map.updrafts[i]!.points);
    // Dawn's stretches end dropShortM past the drop point.
    const front = arcLengthAt(line, { x: 0, y: 0, z: dropZ + UPDRAFT_CLAIM.dropShortM });
    const lane = sim.ctx.objectives.updrafts![i]!;
    lane.fill(null);
    for (let k = 0; k < front / UPDRAFT_CLAIM.segmentM; k++) lane[k] = 'dawn';
    const landed = new Map<number, { x: number; y: number; z: number }>();
    while (sim.tick < 60 * TICK_RATE) {
      sim.step();
      for (const u of sim.ctx.store.list('unit')) {
        if (u.team !== 'dawn' || u.unit.lane !== 'riverbank' || u.unit.updraft != null || u.vel.y !== 0 || landed.has(u.id)) continue;
        if (u.pos.z > -2 * ROOF_Z) landed.set(u.id, { ...u.pos });
      }
    }
    expect(landed.size, 'riders landed by the hall').toBeGreaterThan(0);
    for (const p of landed.values()) {
      const overHall = Math.abs(p.x) < HALF_X && Math.abs(p.z) < ROOF_Z;
      expect(overHall && p.y > RING_Y.hall + ON_ROOF_M, `on a roof tier at (${p.x}, ${p.y}, ${p.z})`).toBe(false);
    }
  });
});
