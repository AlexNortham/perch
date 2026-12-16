import { describe, expect, it } from 'vitest';
import type { Lane, Vec3 } from './contracts';
import * as dmath from './dmath';
import { laneGeom } from '../ai/lanes';
import { buildTrack, project } from '../world/fledglings';
import type { SimContext } from './contracts';

// A long lane that folds back on itself (a U of 129 points, mirrored in x, so points on x = 0 tie between the arms),
// and points near it, on it, on its vertices and far off.
const path: Vec3[] = [];
for (let i = 0; i <= 64; i++) path.push({ x: -20 - 3 * dmath.sin(i / 5), y: 0, z: i * 4 });
for (let i = 64; i >= 0; i--) path.push({ x: 20 + 3 * dmath.sin(i / 5), y: 0, z: i * 4 });
const lane = { id: 'hedgerow', path, halfWidth: 4 } as unknown as Lane;
let seed = 7;
const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
const points: { x: number; z: number }[] = [...path, { x: 0, z: 100 }, { x: 0, z: -50 }, { x: 0, z: 300 }];
for (let i = 0; i < 4000; i++) points.push({ x: (rnd() - 0.5) * (i % 10 === 0 ? 600 : 60), z: rnd() * 280 - 10 });

describe('chunked nearest-segment search (core/chunks)', () => {
  it('lane projection is exactly every segment in turn', () => {
    const geom = laneGeom(lane);
    for (const p of points) {
      let off = Infinity;
      let s = 0;
      let cum = 0;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!;
        const b = path[i]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = dmath.hypot(dx, dz);
        const l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
        const d = dmath.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
        if (d < off) {
          off = d;
          s = cum + t * (cum + len - cum);
        }
        cum += len;
      }
      expect(geom.project({ x: p.x, y: 0, z: p.z })).toEqual({ s, off });
    }
  });

  it('fledgling track projection is exactly every segment in turn', () => {
    const track = buildTrack({ map: { structures: [] } } as unknown as SimContext, lane, 'dusk');
    const whole = { ...track, chunks: { count: 0, dist2: () => 0, limit: () => Infinity } };
    for (const p of points) {
      expect(project(track, p.x, p.z, { s: 0, lat: 0, off: 0 })).toEqual(project(whole, p.x, p.z, { s: 0, lat: 0, off: 0 }));
    }
  });
});
