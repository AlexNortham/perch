import { describe, expect, it } from 'vitest';
import type { MapData, Vec3 } from '../../core/contracts';
import { buildMap, pointOnPath, pathLength } from './build';
import { carve, OPEN, turnRect } from './data/carve';
import { rect, type Rect } from './data/interiors';
import { ringSpec, RING_R } from './data/ring';
import {
  ARENA, armSteps, CELLARS, CORRIDOR, DEEP_LINES, DEN, HATCH, PLAZA, SHALLOW, SHALLOW_Y, shallowPits, STAIR_HOUSES, WALK_IN, RING_FLAGS, RING_Y, RISE, SHAFT, STAIR_A, STAIR_B, armZ, type RingFlags,
} from './data/ring-middle';
import { REACH } from './data/traversal';
import { columnClear, indexPrims, standAt, surfacesAt, type PrimIndex } from './geometry';
import { loadRing } from './index';
import { layerAt } from './layers';

// The map assessment's build checks (13.6) for the ring's middle (D-LEVEL-021), on the opt-in ring.
const map = loadRing();
const index = indexPrims(map.prims);
const twin = (rs: readonly Rect[]) => [...rs, ...rs.map(turnRect)];
const within = (rs: readonly Rect[], x: number, z: number) => rs.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);

/**
 * The data mapper's walk test, ported: a flood over a 1 m grid in `region` from `start`, stepping onto any standable
 * surface no more than `mantle` above the feet (steps of 1 m walk, higher ones mantle) and dropping onto any below,
 * with a hero's headroom all the way. `blocked` cells are walls. Returns the heights reached in each cell.
 */
function walk(idx: PrimIndex, start: Vec3, region: Rect, blocked: (x: number, z: number) => boolean, mantle: number = REACH.jumpMantle): Map<string, number[]> {
  const H = REACH.heroHeight;
  const surf = new Map<string, number[]>();
  const surfaces = (x: number, z: number) => {
    const k = `${x},${z}`;
    let s = surf.get(k);
    if (!s) surf.set(k, (s = surfacesAt(idx, x, z)));
    return s;
  };
  const reached = new Map<string, number[]>();
  const sx = Math.round(start.x);
  const sz = Math.round(start.z);
  const y0 = surfaces(sx, sz).find((y) => Math.abs(y - start.y) < 0.6);
  if (y0 === undefined) throw new Error(`no floor at ${JSON.stringify(start)}`);
  const queue: [number, number, number][] = [[sx, sz, y0]];
  reached.set(`${sx},${sz}`, [y0]);
  for (let q = 0; q < queue.length; q++) {
    const [x, z, y] = queue[q]!;
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]] as const) {
      if (nx < region.x0 || nx > region.x1 || nz < region.z0 || nz > region.z1 || blocked(nx, nz)) continue;
      for (const s of surfaces(nx, nz)) {
        if (s > y + mantle) continue;
        const ok = s >= y ? columnClear(idx, x, z, y + 0.05, s + H) : columnClear(idx, nx, nz, s + 0.05, y + H);
        if (!ok) continue;
        const k = `${nx},${nz}`;
        const ys = reached.get(k) ?? [];
        if (ys.some((h) => Math.abs(h - s) < 0.01)) continue;
        reached.set(k, [...ys, s]);
        queue.push([nx, nz, s]);
      }
    }
  }
  return reached;
}
const lowest = (reached: Map<string, number[]>, keep: (x: number, z: number) => boolean) => {
  let low = Infinity;
  for (const [k, ys] of reached) {
    const [x, z] = k.split(',').map(Number) as [number, number];
    if (keep(x, z)) low = Math.min(low, ...ys);
  }
  return low;
};
const highest = (reached: Map<string, number[]>) => Math.max(...[...reached.values()].flat());
const inArena = (x: number, z: number) => (x / ARENA.rim[0]) ** 2 + (z / ARENA.rim[1]) ** 2 <= 1;
const MIDDLE = rect(-200, 200, -60, 60);
const street = { x: 50, y: RING_Y.plateau, z: 20 };

describe('the ring\'s middle (D-LEVEL-021, map assessment 13.6)', () => {
  it('carves: solids less voids, merged into boxes', () => {
    const boxes = carve([{ r: rect(0, 10, 0, 10), y0: -10, y1: 10, material: 'grass' }], [
      { r: rect(2, 4, 2, 4), floor: 0, ceiling: OPEN },
      { r: rect(6, 8, 6, 8), floor: -2, ceiling: 2 },
    ], rect(-100, 100, -100, 100));
    const volume = boxes.reduce((a, b) => a + b.size.x * b.size.y * b.size.z, 0);
    expect(volume).toBeCloseTo(100 * 20 - 4 * 10 - 4 * 4);
    const idx = indexPrims(boxes);
    expect(surfacesAt(idx, 3, 3)).toEqual([0]);
    expect(surfacesAt(idx, 7, 7)).toEqual([10, -2]);
    expect(surfacesAt(idx, 1, 1)).toEqual([10]);
  });

  it('1: has no trench: along z = 0 the top floor is +3.5 or higher but in the arms, their plazas and rises', () => {
    const low = twin([...armSteps(), PLAZA, RISE]);
    for (let x = -RING_R + 3; x <= RING_R - 3; x += 1) {
      if (within(low, x, 0)) continue;
      expect(surfacesAt(index, x, 0)[0] ?? -Infinity, `x ${x}`).toBeGreaterThanOrEqual(RING_Y.crossing);
    }
  });

  it('2: keeps the side lanes at grade: ground within 1 m under every lane point, and either side over the crossings', () => {
    for (const l of map.lanes) {
      const len = pathLength(l.path);
      for (let s = 0; s <= len; s += 1) {
        const p = pointOnPath(l.path, s);
        const g = standAt(index, p.x, p.z, p.y + 0.3);
        expect(g !== null && p.y - g <= 1, `${l.id} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(true);
        if (l.id === 'riverbank' || Math.abs(p.z) > 25) continue;
        const q = pointOnPath(l.path, s + 1);
        const d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
        for (const side of [-1, 1]) {
          const x = p.x - ((q.z - p.z) / d) * l.halfWidth * side;
          const z = p.z + ((q.x - p.x) / d) * l.halfWidth * side;
          const e = standAt(index, x, z, p.y + 0.3);
          expect(e !== null && p.y - e <= 1, `${l.id} edge at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
        }
      }
    }
  });

  it('3: lets no pit creep: open-sky floor below +2 only in the arms, their stairs, plazas and rises', () => {
    // The stairs out of each arm are cut from its floor up into the flanks: their lower runs count as the arm.
    // The Den's hatch (a 4 m square shaft open to the sky, #24) is no pit either.
    const low = twin([...armSteps(), PLAZA, RISE, STAIR_A, STAIR_B, HATCH]);
    for (let x = -RING_R; x <= RING_R; x += 2) {
      for (let z = -RING_R; z <= RING_R; z += 2) {
        if (x * x + z * z > (RING_R - 2) ** 2 || within(low, x, z)) continue;
        expect(surfacesAt(index, x, z)[0] ?? Infinity, `${x},${z}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('4: closes the arena: walking and mantling (3.6 m) reach its floor only down its two ramps', () => {
    const ramps = twin([CORRIDOR]);
    const open = walk(index, street, MIDDLE, () => false);
    expect(lowest(open, inArena)).toBe(RING_Y.floor);
    const shut = walk(index, street, MIDDLE, (x, z) => within(ramps, x, z));
    expect(lowest(shut, inArena)).toBeGreaterThan(RING_Y.arenaRoof);
  });

  it('4: opens the side-vault shafts only with their flag (and then only they lead in besides the ramps)', () => {
    const flagged = buildMap(ringSpec({ ...RING_FLAGS, vaultRopes: true } satisfies RingFlags));
    const idx = indexPrims(flagged.prims);
    const ramps = twin([CORRIDOR]);
    const viaShafts = walk(idx, street, MIDDLE, (x, z) => within(ramps, x, z));
    expect(lowest(viaShafts, inArena)).toBe(RING_Y.floor);
    const sealed = walk(idx, street, MIDDLE, (x, z) => within([...ramps, ...twin([SHAFT])], x, z));
    expect(lowest(sealed, inArena)).toBeGreaterThan(RING_Y.arenaRoof);
    expect(flagged.climbs.length - map.climbs.length).toBe(2);
  });

  it('6: gives each arm three ways up (stairs A and B, the plaza\'s rise) besides the arena ramp; its 7 m walls hold', () => {
    const exits = { a: twin([STAIR_A]), b: twin([STAIR_B]), rise: twin([RISE]), ramp: twin([CORRIDOR]) };
    const region = rect(55, 200, -50, 50);
    const floor = { x: 110, y: RING_Y.arm, z: armZ(110) };
    const shutBut = (keep: keyof typeof exits | null) => (x: number, z: number) =>
      Object.entries(exits).some(([k, rs]) => k !== keep && within(rs, x, z));
    expect(highest(walk(index, floor, region, shutBut(null)))).toBeLessThanOrEqual(RING_Y.arm + 0.01);
    expect(highest(walk(index, floor, region, shutBut('a')))).toBeGreaterThanOrEqual(RING_Y.flank);
    expect(highest(walk(index, floor, region, shutBut('b')))).toBeGreaterThanOrEqual(RING_Y.flank);
    expect(highest(walk(index, floor, region, shutBut('rise')))).toBeGreaterThanOrEqual(RING_Y.crossing);
  });

  it('7: stacks the hall: crown +17.5, lane +6.5, inner level −1.5, arena −18 at the centre, each 3.5 m or more apart', () => {
    const ys = surfacesAt(index, 0, 0);
    expect(ys).toEqual([RING_Y.crown, RING_Y.hall, RING_Y.inner, RING_Y.floor]);
    for (let i = 1; i < ys.length; i++) expect(ys[i - 1]! - ys[i]!).toBeGreaterThanOrEqual(3.5);
  });

  it('10: keeps towers 46 m or more off the centre line and every shared objective within 5 m of it', () => {
    for (const s of map.structures.filter((t) => t.lane !== null)) expect(Math.abs(s.pos.z), s.type).toBeGreaterThanOrEqual(46);
    for (const a of [...map.runeSpots, ...map.eggPerches]) expect(Math.abs(a.pos.z)).toBeLessThanOrEqual(5);
    expect(Math.abs(map.hollow!.centre.z)).toBeLessThanOrEqual(5);
  });

  it('13: lands at least two launch vents on each buff perch, from either bank', () => {
    for (const r of map.runeSpots) {
      const vents = (map.springs ?? []).filter((s) => Math.hypot(s.land.x - r.pos.x, s.land.z - r.pos.z) < 6 && Math.abs(s.land.y - r.pos.y) < 1);
      expect(vents.length).toBeGreaterThanOrEqual(2);
      expect(new Set(vents.map((s) => Math.sign(s.pad.z - r.pos.z))).size).toBe(2);
    }
  });

  it('tags the arena, its ramps, the inner level and the shafts as the under layer (D-AI-020)', () => {
    const at = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
    expect(layerAt(map, at(0, RING_Y.floor + 1, 0))).toBe('under');
    expect(layerAt(map, at(-50, -5, 1))).toBe('under');
    expect(layerAt(map, at(10, RING_Y.inner + 1, -10))).toBe('under');
    expect(layerAt(map, at(0, RING_Y.hall + 1, 0))).toBe('street');
    expect(layerAt(map, at(100, RING_Y.arm + 1, 0))).toBe('street');
  });

  it('keeps every lower floor on the nav graph: arena floor, inner level, arm, plaza and covered street', () => {
    const near = (m: MapData, p: Vec3) => m.nav.nodes.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 8 && Math.abs(n.y - p.y) < 0.6);
    for (const p of [
      { x: 0, y: RING_Y.floor, z: 0 }, { x: -8, y: RING_Y.inner, z: 0 }, { x: 108, y: RING_Y.arm, z: armZ(108) },
      { x: -159, y: RING_Y.plaza, z: -5 }, { x: 185, y: RING_Y.crossing, z: 5 }, { x: 0, y: RING_Y.hall, z: 0 },
    ]) expect(near(map, p), JSON.stringify(p)).toBe(true);
  });

  it('pairs the four teleporter pads within each half, each on a cellar floor at −3 (#25)', () => {
    const pads = map.teleporters ?? [];
    expect(pads).toHaveLength(4);
    pads.forEach((p, k) => {
      const other = pads[p.pair]!;
      expect(other.pair).toBe(k);
      expect(Math.sign(other.pos.z)).toBe(Math.sign(p.pos.z));
      expect(standAt(index, p.pos.x, p.pos.z, p.pos.y + 0.3)).toBeCloseTo(p.pos.y, 6);
      expect(layerAt(map, p.pos)).toBe('under');
    });
  });

  it('15: reaches each Den by its stair house or its open hatch, never by a door on a lane (#24)', () => {
    const dens = map.shops.filter((s) => s.neutral);
    expect(dens.map((d) => `${d.pos.x},${d.pos.y},${d.pos.z}`).sort()).toEqual([`${-DEN.x},${RING_Y.cellar},${-DEN.z}`, `${DEN.x},${RING_Y.cellar},${DEN.z}`].sort());
    const region = rect(60, 135, 10, 60);
    const den = (r: Map<string, number[]>) => (r.get(`${DEN.x},${DEN.z}`) ?? []).includes(RING_Y.cellar);
    const flank = { x: 100, y: RING_Y.flank, z: 20 };
    expect(den(walk(index, flank, region, () => false))).toBe(true);
    expect(den(walk(index, flank, region, (x, z) => within([HATCH], x, z)))).toBe(true);
    expect(den(walk(index, flank, region, (x, z) => within([STAIR_HOUSES.den.stair], x, z)))).toBe(true);
    expect(den(walk(index, flank, region, (x, z) => within([HATCH, STAIR_HOUSES.den.stair], x, z)))).toBe(false);
    expect(map.climbs.some((c) => c.kind === 'ladder' && c.bottom.y === RING_Y.cellar && c.top.y === RING_Y.flank)).toBe(true);
  });

  it('walks in to the big cellar by stairs inside buildings and out by the rope into the large hall (#22, #23)', () => {
    const region = rect(40, 150, -95, -15);
    const at = (r: Map<string, number[]>, x: number, z: number) => (r.get(`${x},${z}`) ?? []).includes(RING_Y.cellar);
    const town = { x: 54, y: RING_Y.plateau, z: -50 };
    const c = CELLARS.concourse;
    expect(at(walk(index, town, region, () => false), (c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)).toBe(true);
    // With both stairs shut, the cellar is sealed (the rope is the only other way, and it is a climb).
    const shut = walk(index, town, region, (x, z) => within([WALK_IN.stair, STAIR_HOUSES.main.stair, WALK_IN.shaft], x, z));
    expect(at(shut, (c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)).toBe(false);
    const rope = map.climbs.find((k) => Math.abs(k.bottom.x - WALK_IN.shaft.x1) < 1 && Math.abs(k.bottom.z + 78) < 1);
    expect(rope && [rope.bottom.y, rope.top.y]).toEqual([RING_Y.cellar, RING_Y.plateau]);
    expect((map.buildings ?? []).filter((b) => b.archetype === 'stair-house')).toHaveLength(8);
  });

  it('26: drops into each shallow passage from the street by either pit and mantles out, under a roof of town', () => {
    for (const r of twin(SHALLOW)) {
      const mid = { x: Math.round((r.x0 + r.x1) / 2), z: Math.round((r.z0 + r.z1) / 2) };
      const region = rect(r.x0 - 16, r.x1 + 16, r.z0 - 16, r.z1 + 16);
      const down = (k: Map<string, number[]>) => (k.get(`${mid.x},${mid.z}`) ?? []).some((y) => Math.abs(y - SHALLOW_Y.floor) < 0.01);
      const pits = shallowPits(r);
      for (const p of pits) {
        const c = { x: Math.round((p.x0 + p.x1) / 2), z: Math.round((p.z0 + p.z1) / 2) };
        expect(columnClear(index, c.x, c.z, RING_Y.flank + 0.05, 60), `pit ${JSON.stringify(p)} open to the sky`).toBe(true);
        // In from the town beside this pit (any side but the passage's), the other pit shut: drops and mantles alone.
        const other = pits.filter((q) => q !== p);
        const starts = [[5, 0], [-5, 0], [0, 5], [0, -5]].map(([dx, dz]) => ({ x: c.x + dx!, y: RING_Y.plateau, z: c.z + dz! }))
          .filter((s) => !within([r], s.x, s.z) && surfacesAt(index, s.x, s.z).some((y) => Math.abs(y - RING_Y.plateau) < 0.6));
        expect(starts.some((s) => down(walk(index, s, region, (x, z) => within(other, x, z), REACH.mantleMax))), `in by ${JSON.stringify(p)}`).toBe(true);
      }
      const out = walk(index, { ...mid, y: SHALLOW_Y.floor }, region, () => false, REACH.mantleMax);
      expect(highest(out), JSON.stringify(r)).toBeGreaterThanOrEqual(RING_Y.plateau);
      expect(surfacesAt(index, mid.x, mid.z)[0], 'roofed').toBeGreaterThanOrEqual(RING_Y.plateau);
      expect(layerAt(map, { ...mid, y: SHALLOW_Y.floor + 1 })).toBe('under');
    }
  });

  it('5: closes the deep lines: no walk or mantle reaches their floor; only the flagged crawl gaps (<1 m) open them', () => {
    const region = rect(-200, 200, -100, 100);
    const isDeep = (x: number, z: number, y: number) => layerAt(map, { x, y: y + 0.5, z }) === 'deep';
    for (const m of [map, buildMap(ringSpec({ ...RING_FLAGS, crawlGaps: true } satisfies RingFlags))]) {
      const reached = walk(indexPrims(m.prims), street, region, () => false);
      for (const [k, ys] of reached) {
        const [x, z] = k.split(',').map(Number) as [number, number];
        for (const y of ys) expect(isDeep(x, z, y), `${k} at ${y}`).toBe(false);
      }
    }
    const flagged = indexPrims(buildMap(ringSpec({ ...RING_FLAGS, crawlGaps: true })).prims);
    for (const g of twin(DEEP_LINES.gaps)) {
      const x = (g.x0 + g.x1) / 2;
      const z = (g.z0 + g.z1) / 2;
      expect(columnClear(index, x, z, RING_Y.cellar + 0.05, RING_Y.cellar + 0.7)).toBe(false);
      expect(columnClear(flagged, x, z, RING_Y.cellar + 0.05, RING_Y.cellar + 0.7)).toBe(true);
      expect(columnClear(flagged, x, z, RING_Y.cellar + 0.05, RING_Y.cellar + 1)).toBe(false);
    }
  });

  it('21: bars the gallery\'s arches: sight and shots pass between the arena and the deep line, heroes do not', () => {
    const sight = indexPrims(map.prims.filter((p) => p.solid && p.blocks !== 'movement').map((p) => ({ ...p, blocks: undefined })));
    for (const a of twin(DEEP_LINES.arches)) {
      const x = (a.x0 + a.x1) / 2;
      const [from, to] = a.z1 < 0 ? [a.z1 + 1.25, -44] : [a.z0 - 1.25, 44];
      const line = Array.from({ length: Math.round(Math.abs(to - from) * 4) + 1 }, (_, i) => from + Math.sign(to - from) * i * 0.25);
      expect(line.every((z) => columnClear(sight, x, z, RING_Y.deep + 1.3, RING_Y.deep + 1.7)), `sight ${x}`).toBe(true);
      expect(line.every((z) => columnClear(index, x, z, RING_Y.deep + 1.3, RING_Y.deep + 1.7)), `bars ${x}`).toBe(false);
      expect(layerAt(map, { x, y: RING_Y.deep + 1, z: (a.z0 + a.z1) / 2 })).toBe('deep');
    }
    expect(layerAt(map, { x: 0, y: RING_Y.deep + 1, z: -44 })).toBe('deep');
  });
});
