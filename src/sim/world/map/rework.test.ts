import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../core/contracts';
import { navFor } from '../../ai/nav';
import { pathLength, pointOnPath } from './build';
import { BAND, BASE, REWORK_LANE, SIDE_X } from './data/rework';
import { REACH } from './data/traversal';
import { columnClear, indexPrims, standAt } from './geometry';
import { loadRework } from './index';

// D-LEVEL-016: the reworked map, phase A. It is opt-in (PERCH_MAP=rework) until the swap, so these tests load it
// directly.
const map = loadRework();
const index = indexPrims(map.prims);
const score = (q: Vec3, p: Vec3): number => Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(q.y - p.y) * 3;

describe('the reworked map (D-LEVEL-016)', () => {
  it('is 440 m base to base, with the side lanes bowed out to ±185 m at the middle and a 56 m band', () => {
    const [dawn, dusk] = (['dawn', 'dusk'] as const).map((t) => map.spawns.find((s) => s.team === t)!.pos);
    expect(dusk!.z - dawn!.z).toBe(-2 * BASE.spawnZ);
    expect(-2 * BASE.spawnZ).toBe(440);
    for (const id of ['hedgerow', 'pinewood'] as const) {
      const lane = map.lanes.find((l) => l.id === id)!;
      const middle = pointOnPath(lane.path, pathLength(lane.path) / 2);
      expect(Math.abs(middle.x)).toBeCloseTo(SIDE_X, 0);
      expect(middle.z).toBeCloseTo(0, 0);
    }
    expect(2 * BAND).toBe(56);
  });

  it('every lane is open ground at y 0, its full width, with headroom, from gate to gate', () => {
    for (const lane of map.lanes) {
      const len = pathLength(lane.path);
      for (let s = 0; s <= len; s += 4) {
        const p = pointOnPath(lane.path, s);
        const q = pointOnPath(lane.path, Math.min(len, s + 1));
        const d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
        // Across the lane, short of its edges by a hero's radius (the Hollow's bridge is the mid lane over the pit).
        for (const k of [-1, 0, 1]) {
          const off = k * (lane.halfWidth - REACH.heroRadius - 0.05);
          const x = p.x + ((q.z - p.z) / d) * off;
          const z = p.z - ((q.x - p.x) / d) * off;
          expect(standAt(index, x, z, 0.5), `${lane.id} ${x.toFixed(1)},${z.toFixed(1)}`).toBe(0);
          expect(columnClear(index, x, z, 0.05, REACH.heroHeight, REACH.heroRadius), `${lane.id} headroom ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
        }
      }
    }
    expect(map.lanes.map((l) => l.halfWidth)).toEqual([REWORK_LANE.side, REWORK_LANE.mid, REWORK_LANE.side]);
  });

  it('a hero on foot reaches every tower, the Hollow floor, the runes, the Egg Perches and the enemy base from its spawn', () => {
    const nav = navFor(map);
    const onFoot = { walk: 1, drop: 1, mantle: 1.5, jump: 1.5, dashJump: Infinity, chimney: Infinity, vine: Infinity, updraft: Infinity } as const;
    const goals: [string, Vec3][] = [
      // The Patron's dais is shot from the ground, as on today's map.
      ...map.structures.filter((s) => s.type !== 'patron').map((s): [string, Vec3] => [`${s.team} ${s.type} ${s.lane ?? ''}`, s.pos]),
      // Beside the bridge: the floor under its deck has no node.
      ['hollow floor', { x: -14, y: map.hollow!.floorY, z: -14 }],
      ...map.runeSpots.map((r, i): [string, Vec3] => [`rune ${i}`, r.pos]),
      ...map.eggPerches.map((e, i): [string, Vec3] => [`perch ${i}`, e.pos]),
      ...map.shops.map((s, i): [string, Vec3] => [`shop ${i}`, s.pos]),
    ];
    // Every node, not nav.nearest: its bucket search can stop at a farther node in the goal's own 8 m cell.
    const nearest = (p: Vec3): number => map.nav.nodes.reduce((best, q, i) => (score(q, p) < score(map.nav.nodes[best]!, p) ? i : best), 0);
    for (const team of ['dawn', 'dusk'] as const) {
      const start = nearest(map.spawns.find((s) => s.team === team)!.pos);
      for (const [name, pos] of goals) {
        const goal = nearest(pos);
        expect(Math.hypot(nav.node(goal).x - pos.x, nav.node(goal).z - pos.z), `${name}: a node near it`).toBeLessThan(6);
        expect(nav.route(start, goal, onFoot), `${team} to ${name}`).not.toBeNull();
      }
    }
  });

  it('everything stays inside the bounds', () => {
    const { min, max } = map.bounds;
    for (const a of [...map.spawns, ...map.structures, ...map.shops]) {
      expect(a.pos.x).toBeGreaterThan(min.x);
      expect(a.pos.x).toBeLessThan(max.x);
      expect(a.pos.z).toBeGreaterThan(min.z);
      expect(a.pos.z).toBeLessThan(max.z);
    }
  });
});
