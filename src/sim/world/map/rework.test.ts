import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../core/contracts';
import { navFor } from '../../ai/nav';
import { pathLength, pointOnPath, projectOnPath } from './build';
import { BAND, BASE, REWORK_LANE, SIDE_X } from './data/rework';
import { REACH } from './data/traversal';
import { blocksMovement, columnClear, indexPrims, primBottom, primTop, standAt, surfacesAt } from './geometry';
import { loadRework } from './index';

// D-LEVEL-016: the reworked map, phase A. It is opt-in (PERCH_MAP=rework) since the ring became the default, so these
// tests load it directly.
const map = loadRework();
const index = indexPrims(map.prims);
const GATE_THROAT = 6;
const flat = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);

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

  it('every lane is open ground at its surface (the causeways rise 3 m), its full width, with headroom, from gate to gate', () => {
    for (const lane of map.lanes) {
      const len = pathLength(lane.path);
      // From past the gate's 12 m throat to the far gate's.
      for (let s = GATE_THROAT; s <= len - GATE_THROAT; s += 4) {
        const p = pointOnPath(lane.path, s);
        const q = pointOnPath(lane.path, Math.min(len, s + 1));
        const d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
        // Across the lane, short of its edges by a hero's radius (the Hollow's bridge is the mid lane over the pit).
        for (const k of [-1, 0, 1]) {
          const off = k * (lane.halfWidth - REACH.heroRadius - 0.05);
          const x = p.x + ((q.z - p.z) / d) * off;
          const z = p.z - ((q.x - p.x) / d) * off;
          expect(standAt(index, x, z, p.y + 0.5) ?? NaN, `${lane.id} ${x.toFixed(1)},${z.toFixed(1)}`).toBeCloseTo(p.y, 1);
          // A step up from the surface: on a causeway's ramp the slope itself rises within the hero's radius.
          expect(columnClear(index, x, z, p.y + REACH.step, p.y + REACH.heroHeight, REACH.heroRadius), `${lane.id} headroom ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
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
    for (const team of ['dawn', 'dusk'] as const) {
      const start = nav.nearest(map.spawns.find((s) => s.team === team)!.pos);
      for (const [name, pos] of goals) {
        const goal = nav.nearest(pos);
        expect(Math.hypot(nav.node(goal).x - pos.x, nav.node(goal).z - pos.z), `${name}: a node near it`).toBeLessThan(6);
        expect(nav.route(start, goal, onFoot), `${team} to ${name}`).not.toBeNull();
      }
    }
  });

  it('every shop is reached on foot from its flock\'s spawn and back, with no jump links (the mid stalls\' recess)', () => {
    const nav = navFor(map);
    const noJump = { walk: 1, drop: 1, mantle: 1.5, jump: Infinity, dashJump: Infinity, chimney: Infinity, vine: Infinity, updraft: Infinity } as const;
    for (const team of ['dawn', 'dusk'] as const) {
      const spawn = nav.nearest(map.spawns.find((s) => s.team === team)!.pos);
      for (const s of map.shops.filter((x) => x.team === team)) {
        const shop = nav.nearest(s.pos);
        const name = `${team} ${s.kind} at ${s.pos.x},${s.pos.z}`;
        expect(flat(nav.node(shop), s.pos), `${name}: a node at it`).toBeLessThan(3);
        expect(nav.route(spawn, shop, noJump), `to ${name}`).not.toBeNull();
        expect(nav.route(shop, spawn, noJump), `back from ${name}`).not.toBeNull();
      }
    }
  });

  it('each base is walled, with a 12 m gate for each lane (GDD §6.3)', () => {
    for (const sz of [1, -1]) {
      const z = sz * (BASE.wallZ + 1);
      for (const lane of map.lanes) {
        const gx = lane.path[0]!.x;
        for (const dx of [-5.5, 0, 5.5]) expect(standAt(index, gx + dx, z, 0.5), `${lane.id} gate`).toBe(0);
        for (const dx of [-6.5, 6.5]) expect(columnClear(index, gx + dx, z, 1, 5), `${lane.id} gate post ${dx}`).toBe(false);
      }
      for (const x of [-80, -27, 27, 80]) expect(columnClear(index, x, z, 1, 5), `wall at ${x}`).toBe(false);
    }
  });

  it('cover at least every 10 m along every lane: 0.8–3.5 m tall, on the lane or within 2 m of its edge', () => {
    for (const lane of map.lanes) {
      const at = map.prims.filter((p) => {
        const q = pointOnPath(lane.path, projectOnPath(lane.path, p.centre));
        return blocksMovement(p) && flat(q, p.centre) <= lane.halfWidth + 2
          && Math.abs(primBottom(p) - q.y) <= 0.5 && primTop(p) - q.y >= 0.8 && primTop(p) - q.y <= 3.5;
      }).map((p) => projectOnPath(lane.path, p.centre));
      const s = [0, ...at, pathLength(lane.path)].sort((a, b) => a - b);
      expect(Math.max(...s.slice(1).map((x, i) => x - s[i]!)), lane.id).toBeLessThanOrEqual(10);
    }
  });

  it('a Chimney within 25 m and a Vine within 16 m of every Hawk; a Vine within 12 m of each Egg Perch, both sides', () => {
    const near = (kind: string, p: Vec3): number => Math.min(...map.climbs.filter((c) => c.kind === kind).map((c) => flat(c.bottom, p)));
    for (const h of map.structures.filter((s) => s.type === 'hawk')) {
      expect(near('chimney', h.pos), `${h.team} ${h.lane}`).toBeLessThanOrEqual(25);
      expect(near('vine', h.pos), `${h.team} ${h.lane}`).toBeLessThanOrEqual(16);
    }
    for (const e of map.eggPerches) for (const z of [-8, 8]) expect(near('vine', { ...e.pos, z })).toBeLessThanOrEqual(12);
  });

  it('Updraft cables are clear of geometry for a rider, and pass over the Patron by a rider\'s height', () => {
    for (const u of map.updrafts) {
      const len = pathLength(u.points);
      for (let s = 0; s <= len; s += 0.5) {
        const p = pointOnPath(u.points, s);
        expect(columnClear(index, p.x, p.z, p.y - 3, p.y + 1, 1), `${u.lane} at ${s}`).toBe(true);
        for (const pt of map.structures.filter((q) => q.type === 'patron')) {
          if (flat(p, pt.pos) < 8 + 1) expect(p.y, `${u.lane} over the Patron`).toBeGreaterThan(pt.pos.y + 11 + 1.5);
        }
      }
    }
  });

  it('districts: every camp is reached on foot from both spawns, and has a Chimney within 25 m from tier 2; every Nest and interactable is reached with climbs', () => {
    const nav = navFor(map);
    const onFoot = { walk: 1, drop: 1, mantle: 1.5, jump: 1.5, dashJump: Infinity, chimney: Infinity, vine: Infinity, updraft: Infinity } as const;
    const climbing = { ...onFoot, chimney: 2, vine: 2 } as const;
    const chimneys = map.climbs.filter((c) => c.kind === 'chimney');
    expect(map.thickets.length).toBeGreaterThan(0);
    for (const team of ['dawn', 'dusk'] as const) {
      const start = nav.nearest(map.spawns.find((s) => s.team === team)!.pos);
      for (const t of map.thickets) {
        expect(nav.route(start, nav.nearest(t.pos), onFoot), `${team} to camp at ${t.pos.x},${t.pos.z}`).not.toBeNull();
        if (t.tier >= 2) expect(Math.min(...chimneys.map((c) => flat(c.bottom, t.pos))), `chimney by ${t.pos.x},${t.pos.z}`).toBeLessThanOrEqual(25);
      }
      for (const a of [...map.nests, ...(map.interactables ?? [])]) {
        const goal = nav.nearest(a.pos);
        expect(Math.hypot(nav.node(goal).x - a.pos.x, nav.node(goal).y - a.pos.y, nav.node(goal).z - a.pos.z), `a node by ${a.pos.x},${a.pos.y},${a.pos.z}`).toBeLessThan(6);
        expect(nav.route(start, goal, climbing), `${team} to ${a.pos.x},${a.pos.y},${a.pos.z}`).not.toBeNull();
      }
    }
  });

  it('the neutral Dens are mirrored in x and in z', () => {
    const dens = map.shops.filter((s) => s.neutral).map((s) => s.pos);
    expect(dens).toHaveLength(4);
    for (const d of dens) for (const [mx, mz] of [[-1, 1], [1, -1]] as const) expect(dens.some((e) => e.x === mx * d.x && e.z === mz * d.z)).toBe(true);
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

type Lane = (typeof map.lanes)[number];

/** The point at arc length s, `off` metres to the side (positive = right of the direction of travel). */
function across(lane: Lane, s: number, off: number): Vec3 {
  const len = pathLength(lane.path);
  const [a, b] = s + 0.1 > len ? [pointOnPath(lane.path, s - 0.1), pointOnPath(lane.path, s)] : [pointOnPath(lane.path, s), pointOnPath(lane.path, s + 0.1)];
  const p = pointOnPath(lane.path, s);
  const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: p.x + ((b.z - a.z) / d) * off, y: p.y, z: p.z - ((b.x - a.x) / d) * off };
}
const laneY = (lane: Lane, p: Vec3): number => pointOnPath(lane.path, projectOnPath(lane.path, p)).y;
const fromPath = (lane: Lane, p: Vec3): number => flat(pointOnPath(lane.path, projectOnPath(lane.path, p)), p);
function largestGap(lane: Lane, at: readonly number[]): number {
  const s = [0, ...at, pathLength(lane.path)].sort((a, b) => a - b);
  return Math.max(...s.slice(1).map((x, i) => x - s[i]!));
}

/** A bridge deck stands at least this far above the lane it crosses. */
const BRIDGE_CLEAR = 4;
/** Arc-length runs where a walkable deck spans the whole lane, a metre past each edge, BRIDGE_CLEAR over its surface. */
function crossings(lane: Lane): [number, number][] {
  const len = pathLength(lane.path);
  const runs: [number, number][] = [];
  let start = -1;
  for (let s = 0; s <= len; s += 0.5) {
    const y = pointOnPath(lane.path, s).y;
    let ok = true;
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

// D-EP-053's standing level rules, as lanes.test.ts holds them for today's map, on the rework's own dimensions.
describe('the rework keeps the standing level rules (D-EP-053)', () => {
  it('at least two bridges cross every lane, the lane open beneath, each deck in the nav graph and reached on foot from both spawns', () => {
    const nav = navFor(map);
    const onFoot = { walk: 1, drop: 1, mantle: 1.5, jump: 1.5, dashJump: Infinity, chimney: Infinity, vine: Infinity, updraft: Infinity } as const;
    for (const lane of map.lanes) {
      const found = crossings(lane);
      expect(found.length, lane.id).toBeGreaterThanOrEqual(2);
      for (const [s0, s1] of found) {
        const mid = (s0 + s1) / 2;
        const y = pointOnPath(lane.path, mid).y;
        const c = across(lane, mid, 0);
        expect(columnClear(index, c.x, c.z, y + 0.05, y + 3.4), `${lane.id} under the bridge at ${mid}`).toBe(true);
        const deck = map.nav.nodes.findIndex((n) => n.y >= y + BRIDGE_CLEAR && flat(n, c) < 3);
        expect(deck, `${lane.id} deck node at ${mid}`).toBeGreaterThanOrEqual(0);
        for (const team of ['dawn', 'dusk'] as const) {
          const start = nav.nearest(map.spawns.find((sp) => sp.team === team)!.pos);
          expect(nav.route(start, deck, onFoot), `${team} to the ${lane.id} bridge at ${mid}`).not.toBeNull();
        }
      }
    }
  });

  it('every lane rises and falls by 2–6 m along it', () => {
    for (const lane of map.lanes) {
      const ys: number[] = [];
      for (let s = 0; s <= pathLength(lane.path); s += 1) {
        const p = pointOnPath(lane.path, s);
        ys.push(standAt(index, p.x, p.z, p.y + 0.5) ?? NaN);
      }
      expect(ys.every(Number.isFinite), lane.id).toBe(true);
      const span = Math.max(...ys) - Math.min(...ys);
      expect(span, lane.id).toBeGreaterThanOrEqual(2);
      expect(span, lane.id).toBeLessThanOrEqual(6);
    }
  });

  it('a raised route 4–8 m over every lane at least every 30 m, and stairs up to it at least every 40 m', () => {
    for (const lane of map.lanes) {
      // The mid lane's crossing of the Hollow is served by the pit's own drop, as on today's map (GDD §6.4).
      const r = lane.id === 'riverbank' ? map.hollow!.radius : -1;
      const hollow = Array.from({ length: 2 * r + 1 }, (_, k) => pathLength(lane.path) / 2 - r + k);
      const raised = map.nav.nodes.filter((n) => fromPath(lane, n) <= lane.halfWidth + 8 && n.y - laneY(lane, n) >= 4 && n.y - laneY(lane, n) <= 8)
        .map((n) => projectOnPath(lane.path, n));
      expect(largestGap(lane, [...raised, ...hollow]), lane.id).toBeLessThanOrEqual(30);
      const stairs = map.prims.filter((p) => p.shape === 'ramp' && p.material !== 'roof' && fromPath(lane, p.centre) <= lane.halfWidth + 8 &&
        primTop(p) - laneY(lane, p.centre) >= 3.5).map((p) => projectOnPath(lane.path, p.centre));
      expect(largestGap(lane, [...stairs, ...hollow]), lane.id).toBeLessThanOrEqual(40);
    }
  });

  it('no lane sees or shoots into another, but across the band and on the gate aprons', () => {
    // The designated crossings: the band (a lane's last few metres open onto it) and each gate's apron, where the three
    // lanes leave the same wall.
    const APRON = 20;
    const MOUTH = 4;
    const EYE = 1.6;
    const sight = indexPrims(map.prims.filter((p) => p.solid && p.blocks !== 'movement').map((p) => ({ ...p, blocks: undefined })));
    const eyes = (lane: Lane): Vec3[] => {
      const out: Vec3[] = [];
      const len = pathLength(lane.path);
      for (let s = APRON; s <= len - APRON; s += 2) {
        for (const k of [-(lane.halfWidth - 0.5), -lane.halfWidth / 2, 0, lane.halfWidth / 2, lane.halfWidth - 0.5]) {
          const p = across(lane, s, k);
          if (Math.abs(p.z) > BAND + MOUTH) out.push({ ...p, y: (standAt(index, p.x, p.z, p.y + 0.5) ?? p.y) + EYE });
        }
      }
      return out;
    };
    const seen = (a: Vec3, b: Vec3): boolean => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.5);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const y = a.y + (b.y - a.y) * t;
        if (!columnClear(sight, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, y, y + 0.01)) return false;
      }
      return true;
    };
    const lanes = map.lanes.map((l) => ({ id: l.id, pts: eyes(l) }));
    const leaks: string[] = [];
    for (let i = 0; i < lanes.length; i++) {
      for (let j = i + 1; j < lanes.length; j++) {
        for (const a of lanes[i]!.pts) {
          for (const b of lanes[j]!.pts) {
            if (Math.sign(a.z) === Math.sign(b.z) && seen(a, b)) leaks.push(`${lanes[i]!.id} (${a.x.toFixed(1)}, ${a.z.toFixed(1)}) sees ${lanes[j]!.id} (${b.x.toFixed(1)}, ${b.z.toFixed(1)})`);
          }
        }
      }
    }
    expect(leaks.slice(0, 10)).toEqual([]);
  }, 120_000);
});
