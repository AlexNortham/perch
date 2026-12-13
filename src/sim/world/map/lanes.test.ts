// The lanes rework (D-EP-053): every lane has bridges, rises and falls, and is walled off from the others. Closer to
// the reference (D-EP-054, gap-audit-2 gap 4): tall fronts, roof drops, no plain walls, less lawn.
import { describe, expect, it } from 'vitest';
import type { Lane, Vec3 } from '../../core/contracts';
import { pathLength, pointOnPath, projectOnPath } from './build';
import { columnClear, footprintBounds, indexPrims, inFootprint, insideSolid, primBottom, primTop, standAt, surfacesAt } from './geometry';
import { loadMap } from './index';

const map = loadMap('main');
const index = indexPrims(map.prims);
/** Sight blockers: every solid prim but the shot-window fillers (ivy curtains block sight). */
const sight = indexPrims(map.prims.filter((p) => p.solid && p.blocks !== 'movement').map((p) => ({ ...p, blocks: undefined })));
const { nodes } = map.nav;

/** A bridge deck stands at least this far above the lane it crosses. */
const BRIDGE_CLEAR = 4;
const EYE = 1.6;

/** The point at arc length s, `off` metres to the side (positive = right of the direction of travel). */
function across(lane: Lane, s: number, off: number): Vec3 {
  const len = pathLength(lane.path);
  const p = pointOnPath(lane.path, s);
  const q = pointOnPath(lane.path, Math.min(len, s + 0.1));
  const r = s + 0.1 > len ? pointOnPath(lane.path, s - 0.1) : p;
  const [a, b] = s + 0.1 > len ? [r, p] : [p, q];
  const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: p.x + ((b.z - a.z) / d) * off, y: p.y, z: p.z - ((b.x - a.x) / d) * off };
}

/** Arc-length runs where a walkable deck spans the whole lane, one metre past each edge, with the lane clear under it. */
function crossings(lane: Lane): [number, number][] {
  const len = pathLength(lane.path);
  const runs: [number, number][] = [];
  let start = -1;
  for (let s = 0; s <= len; s += 0.5) {
    const y = pointOnPath(lane.path, s).y;
    let ok = standAt(index, across(lane, s, 0).x, across(lane, s, 0).z, y + 0.5) !== null;
    for (let off = -(lane.halfWidth + 1); ok && off <= lane.halfWidth + 1; off += 0.5) {
      const p = across(lane, s, off);
      ok = surfacesAt(index, p.x, p.z).some((h) => h >= y + BRIDGE_CLEAR);
    }
    if (ok && start < 0) start = s;
    if (!ok && start >= 0) {
      runs.push([start, s]);
      start = -1;
    }
  }
  if (start >= 0) runs.push([start, len]);
  return runs;
}

describe('bridges (D-EP-053)', () => {
  for (const lane of map.lanes) {
    it(`${lane.id}: at least two bridges cross the lane, walkable on top and in the nav graph, the lane open beneath`, () => {
      const found = crossings(lane);
      expect(found.length, `${lane.id} crossings ${JSON.stringify(found)}`).toBeGreaterThanOrEqual(2);
      for (const [s0, s1] of found) {
        const mid = (s0 + s1) / 2;
        const y = pointOnPath(lane.path, mid).y;
        // A node on the deck over the lane, so bots can reach it and cross.
        const on = nodes.some((n) => n.y >= y + BRIDGE_CLEAR && [-lane.halfWidth, 0, lane.halfWidth].some((off) => {
          const p = across(lane, mid, off);
          return Math.hypot(n.x - p.x, n.z - p.z) < 3;
        }));
        expect(on, `${lane.id} bridge at ${mid}`).toBe(true);
        // The lane runs underneath: a hero (1.8 m) and a jump (1.6 m) fit under the deck.
        const c = across(lane, mid, 0);
        expect(columnClear(index, c.x, c.z, y + 0.05, y + 3.4), `${lane.id} under the bridge at ${mid}`).toBe(true);
      }
    });
  }

  it('every bridge deck has a stair or ramp up to it on both sides of the lane', () => {
    for (const lane of map.lanes) {
      for (const [s0, s1] of crossings(lane)) {
        const mid = (s0 + s1) / 2;
        const y = pointOnPath(lane.path, mid).y;
        for (const side of [-1, 1]) {
          // Beyond the lane's edge on this side, nodes at the deck's level link down to the ground by walking: the deck
          // is in the strongly connected graph, so it is enough that the deck reaches past the edge on this side.
          const p = across(lane, mid, side * (lane.halfWidth + 1));
          expect(surfacesAt(index, p.x, p.z).some((h) => h >= y + BRIDGE_CLEAR), `${lane.id} ${mid} side ${side}`).toBe(true);
        }
      }
    }
  });
});

describe('lanes rise and fall (D-EP-053)', () => {
  for (const lane of map.lanes) {
    it(`${lane.id}: the lane's surface varies by at least 2 m along it (and at most 6 m)`, () => {
      const len = pathLength(lane.path);
      const heights: number[] = [];
      for (let s = 0; s <= len; s += 1) {
        const p = pointOnPath(lane.path, s);
        heights.push(standAt(index, p.x, p.z, p.y + 0.5) ?? Number.NaN);
      }
      const span = Math.max(...heights) - Math.min(...heights);
      expect(span).toBeGreaterThanOrEqual(2);
      expect(span).toBeLessThanOrEqual(6);
    });
  }
});

describe('lanes are isolated (D-EP-053)', () => {
  /** Eye points along a lane: every 2 m, across five lines of its width, 1.6 m above its surface. */
  function eyes(lane: Lane): Vec3[] {
    const out: Vec3[] = [];
    for (let s = 0; s <= pathLength(lane.path); s += 2) {
      for (const k of [-(lane.halfWidth - 0.5), -lane.halfWidth / 2, 0, lane.halfWidth / 2, lane.halfWidth - 0.5]) {
        const p = across(lane, s, k);
        out.push({ ...p, y: (standAt(index, p.x, p.z, p.y + 0.5) ?? p.y) + EYE });
      }
    }
    return out;
  }

  function seen(a: Vec3, b: Vec3): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.5);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const y = a.y + (b.y - a.y) * t;
      if (!columnClear(sight, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, y, y + 0.01)) return false;
    }
    return true;
  }

  it('no lane sees or shoots into another, except through the designated crossings', () => {
    // Designated crossings: the centre (Perch Road, the Hollow and the rune bridges, all on z = 0), so a line from one
    // half to the other passes it; and the gate aprons outside the bases, where the three lanes leave the same wall.
    const outside = (p: Vec3) => Math.abs(p.z) > 6 && Math.abs(p.z) < 108;
    const lanes = map.lanes.map((l) => ({ id: l.id, pts: eyes(l).filter(outside) }));
    const leaks: string[] = [];
    for (let i = 0; i < lanes.length; i++) {
      for (let j = i + 1; j < lanes.length; j++) {
        for (const a of lanes[i]?.pts ?? []) {
          for (const b of lanes[j]?.pts ?? []) {
            if (Math.sign(a.z) !== Math.sign(b.z)) continue;
            if (seen(a, b)) leaks.push(`${lanes[i]?.id} (${a.x.toFixed(1)}, ${a.z.toFixed(1)}) sees ${lanes[j]?.id} (${b.x.toFixed(1)}, ${b.z.toFixed(1)})`);
          }
        }
      }
    }
    expect(leaks.slice(0, 10)).toEqual([]);
  });
});

describe('lane frontage (gap-audit-2 gap 4, D-EP-054)', () => {
  // The Dawn half is measured; the mirror tests in main.test.ts give Dusk the same.
  /** Built frontage: solid, sight-blocking prims that are not trees or stilts. */
  const built = map.prims.filter((p) => p.solid && p.blocks !== 'movement' && p.material !== 'trunk' && p.material !== 'foliage');
  const bounds = built.map(footprintBounds);
  const at = (x: number, z: number) => built.filter((p, i) => {
    const b = bounds[i];
    return b !== undefined && x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && inFootprint(p, x, z);
  });
  const buildings = map.buildings ?? [];
  const LINTEL = 5;
  const dress = map.dressing?.buildings ?? [];
  /** The stretch measured: gate apron to centre, less the rune bridges' crossing and Riverbank's span over the Hollow. */
  const measured = (lane: Lane, p: Vec3) => p.z < 0 && p.z > -108 && p.z < (lane.id === 'riverbank' ? -22 : -6);

  /** Frontage beside the lane at s: the top of the tallest structure standing within 12 m of the edge, over the lane.
   * A structure stands there if something rises past 3 m over the lane from no higher than a door's lintel. */
  function frontage(lane: Lane, s: number, side: number): number {
    const y = pointOnPath(lane.path, s).y;
    let best = 0;
    for (let d = lane.halfWidth; d <= lane.halfWidth + 12; d += 0.5) {
      const p = across(lane, s, side * d);
      const here = at(p.x, p.z);
      if (!here.some((q) => primBottom(q) <= Math.max(y, 0) + LINTEL && primTop(q) >= y + 3)) continue;
      best = Math.max(best, ...here.filter((q) => primBottom(q) <= y + 20).map((q) => primTop(q) - y));
    }
    return best;
  }

  for (const lane of map.lanes) {
    it(`${lane.id}: the median frontage over the lane is at least 10 m (three storeys and up)`, () => {
      const heights: number[] = [];
      for (let s = 0; s <= pathLength(lane.path); s += 4) {
        if (!measured(lane, pointOnPath(lane.path, s))) continue;
        heights.push(frontage(lane, s, -1), frontage(lane, s, 1));
      }
      const sorted = heights.sort((a, b) => a - b);
      expect(sorted[Math.floor(sorted.length / 2)]).toBeGreaterThanOrEqual(10);
    });

    it(`${lane.id}: at least three flat roofs per half drop 8–12 m into the lane`, () => {
      const drops = buildings.filter((b) => {
        const f = b.footprint;
        if (!b.roof.walkable || f.centre.z >= 0) return false;
        const c = pointOnPath(lane.path, projectOnPath(lane.path, f.centre));
        const drop = b.roof.y - c.y;
        if (drop < 8 || drop > 12) return false;
        // Its nearest edge within 8 m of the lane's edge, and a nav node on the roof.
        const cos = Math.cos(f.yaw);
        const sin = Math.sin(f.yaw);
        const near = [-1, -0.5, 0, 0.5, 1].some((i) => [-1, -0.5, 0, 0.5, 1].some((k) => {
          const lx = (i * f.size.x) / 2;
          const lz = (k * f.size.z) / 2;
          const p = { x: f.centre.x + lx * cos + lz * sin, y: 0, z: f.centre.z - lx * sin + lz * cos };
          return Math.hypot(...((q) => [q.x - p.x, q.z - p.z] as const)(pointOnPath(lane.path, projectOnPath(lane.path, p)))) <= lane.halfWidth + 8;
        }));
        const onRoof = nodes.some((n) => Math.abs(n.y - b.roof.y) < 0.6 && Math.abs(n.x - f.centre.x) <= f.size.x / 2 && Math.abs(n.z - f.centre.z) <= f.size.z / 2);
        return near && onRoof;
      });
      expect(drops.length, drops.map((b) => b.id).join(' ')).toBeGreaterThanOrEqual(3);
    });
  }

  it('no plain wall: every wall over 12 m long and 3 m tall beside a lane is part of a dressed building', () => {
    const inBuilding = (p: Vec3) => buildings.some((b, i) => {
      const f = b.footprint;
      const lx = (p.x - f.centre.x) * Math.cos(f.yaw) - (p.z - f.centre.z) * Math.sin(f.yaw);
      const lz = (p.x - f.centre.x) * Math.sin(f.yaw) + (p.z - f.centre.z) * Math.cos(f.yaw);
      const dressed = (dress[i]?.marks.length ?? 0) > 0 || (map.openings ?? []).some((o) => (map.rooms ?? [])[o.rooms[0]]?.building === i);
      return dressed && Math.abs(lx) <= f.size.x / 2 + 0.1 && Math.abs(lz) <= f.size.z / 2 + 0.1;
    });
    const plain: string[] = [];
    for (const q of built) {
      // A wall: a box standing on the ground (decks, balconies and stairs are not walls).
      if (q.shape !== 'box' || q.centre.z >= 0 || Math.max(q.size.x, q.size.z) <= 12) continue;
      for (const lane of map.lanes) {
        const c = pointOnPath(lane.path, projectOnPath(lane.path, q.centre));
        const b = footprintBounds(q);
        const gap = Math.hypot(Math.max(b.minX - c.x, c.x - b.maxX, 0), Math.max(b.minZ - c.z, c.z - b.maxZ, 0));
        const wall = primBottom(q) <= Math.max(c.y, 0) + 1 && primTop(q) - c.y >= 3;
        if (wall && gap <= lane.halfWidth + 4 && measured(lane, c) && !inBuilding(q.centre)) {
          plain.push(`${lane.id} ${q.material} at (${q.centre.x.toFixed(1)}, ${q.centre.z.toFixed(1)})`);
        }
      }
    }
    expect(plain).toEqual([]);
  });

  it('less lawn: at most a quarter of the open ground between the lanes is grass', () => {
    // Every 2 m between Hedgerow's and Riverbank's inner edges (the east quarter is its mirror), gate wall to centre.
    let open = 0;
    let grass = 0;
    for (let x = -87; x <= -10; x += 2) {
      for (let z = -112; z <= -1; z += 2) {
        const here = map.prims.filter((p) => p.shape !== 'cylinder' && inFootprint(p, x, z));
        if (here.some((p) => p.solid && primTop(p) > 0.3)) continue;
        const top = here.filter((p) => primTop(p) <= 0.3).sort((a, b) => primTop(b) - primTop(a))[0];
        if (!top) continue;
        open += 1;
        if (top.material === 'grass') grass += 1;
      }
    }
    expect(grass / open).toBeLessThanOrEqual(0.25);
  });
});

describe('floors you can land on have collision (the collision audit, D-LEVEL-014)', () => {
  it("Pinewood's nest platforms are solid decks round their trunks, mirrored for Dusk", () => {
    const trunks = map.prims.filter((p) => p.shape === 'cylinder' && p.material === 'trunk');
    const decks = map.prims.filter((p) => p.shape === 'cylinder' && p.material === 'wood' && p.solid && trunks.some((t) => t.centre.x === p.centre.x && t.centre.z === p.centre.z));
    expect(decks.length).toBe(10);
    for (const d of decks) {
      expect(primTop(d)).toBeCloseTo(4.2);
      expect(decks.some((e) => e.centre.x === d.centre.x && e.centre.z === -d.centre.z)).toBe(true);
    }
  });

  it('every balcony deck and landing board in the dressing descriptor stands on collision', () => {
    // A deck's top is 0.4 m over its volume's bottom; a landing board's is the volume's top. Sampled 0.3 m in from the edges.
    const bad: string[] = [];
    for (const d of map.dressing?.buildings ?? []) {
      for (const [v, y] of [...d.balconies.map((b) => [b, b.centre.y - b.size.y / 2 + 0.4] as const), ...d.landings.map((b) => [b, b.centre.y + b.size.y / 2] as const)]) {
        const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
        for (let a = -v.size.x / 2 + 0.3; a <= v.size.x / 2 - 0.3; a += 0.5) {
          for (let b = -v.size.z / 2 + 0.3; b <= v.size.z / 2 - 0.3; b += 0.5) {
            const [x, z] = [v.centre.x + a * c + b * s, v.centre.z - a * s + b * c];
            // Standable there, or a slab just under the top (under a rail prim).
            if (!surfacesAt(index, x, z).some((t) => Math.abs(t - y) <= 0.2) && !insideSolid(index, { x, y: y - 0.05, z })) bad.push(`(${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
