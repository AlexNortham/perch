import { describe, expect, it } from 'vitest';
import type { MapData, Vec3 } from '../../core/contracts';
import { buildMap, classifyLink, pointOnPath, pathLength } from './build';
import { carve, OPEN, turnRect } from './data/carve';
import { rect, type Rect } from './data/interiors';
import { BASE_TIER, BASE_VENTS, ringSpec, RING_BASE, RING_R, ROOST_HALL } from './data/ring';
import {
  ARENA, armSteps, BAND_HIDES, CORRIDOR, CROSS_RAMPS, DEEP_LINES, DEN, DEN_SHAFT, FLANK, FLANK_STEP, HALL, HATCH, LANE_CUT, PERCH, PLAZA, REWARDS, ROPE_HOUSES, SHALLOW, STAIR_HOUSES, STAIRS_DOWN, VAULTS, WALK_IN, RING_FLAGS, RING_Y, RISE, SHAFT, STAIR_A, STAIR_B, armZ, middleVoids, type RingFlags,
} from './data/ring-middle';
import { AIR } from '../../data/movement';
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
 * with a hero's headroom all the way. `blocked` cells are walls. Returns the heights reached in each cell. Reach checks
 * use the hero's real mantle (2.4 m); closure checks pass the generous REACH.jumpMantle (3.6 m).
 */
function walk(idx: PrimIndex, start: Vec3, region: Rect, blocked: (x: number, z: number) => boolean, mantle: number = REACH.mantleMax, drop = Infinity): Map<string, number[]> {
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
        if (s > y + mantle || s < y - drop) continue;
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
    const shut = walk(index, street, MIDDLE, (x, z) => within(ramps, x, z), REACH.jumpMantle);
    expect(lowest(shut, inArena)).toBeGreaterThan(RING_Y.arenaRoof);
  });

  it('4: opens the side-vault shafts only with their flag (and then only they lead in besides the ramps)', () => {
    const flagged = buildMap(ringSpec({ ...RING_FLAGS, vaultRopes: true } satisfies RingFlags));
    const idx = indexPrims(flagged.prims);
    const ramps = twin([CORRIDOR]);
    const viaShafts = walk(idx, street, MIDDLE, (x, z) => within(ramps, x, z));
    expect(lowest(viaShafts, inArena)).toBe(RING_Y.floor);
    const sealed = walk(idx, street, MIDDLE, (x, z) => within([...ramps, ...twin([SHAFT])], x, z), REACH.jumpMantle);
    expect(lowest(sealed, inArena)).toBeGreaterThan(RING_Y.arenaRoof);
    expect(flagged.climbs.length - map.climbs.length).toBe(2);
  });

  it('6: gives each arm three ways up (stairs A and B, the plaza\'s rise) besides the arena ramp; its 7 m walls hold', () => {
    const exits = { a: twin([STAIR_A]), b: twin([STAIR_B]), rise: twin([RISE]), ramp: twin([CORRIDOR]) };
    const region = rect(55, 200, -50, 50);
    const floor = { x: 110, y: RING_Y.arm, z: armZ(110) };
    const shutBut = (keep: keyof typeof exits | null) => (x: number, z: number) =>
      Object.entries(exits).some(([k, rs]) => k !== keep && within(rs, x, z));
    expect(highest(walk(index, floor, region, shutBut(null), REACH.jumpMantle))).toBeLessThanOrEqual(RING_Y.arm + 0.01);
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

  it('steps the bowl: 1.5 m blocks climb floor to ring to rim without the ramp, with the hero\'s 2.4 m mantle (#29)', () => {
    const reached = walk(index, { x: -2, y: RING_Y.floor, z: 2 }, rect(-32, 32, -30, 30), (x, z) => within(twin([CORRIDOR]), x, z) || (x / ARENA.rim[0]) ** 2 + (z / ARENA.rim[1]) ** 2 > 1);
    const tops = new Set([...reached.values()].flat().map((y) => Math.round(y * 10) / 10));
    for (const y of [RING_Y.ring, RING_Y.rim]) expect(tops.has(y), `reaches ${y}`).toBe(true);
  });

  it('ramps the flank down to the crossing either side of the covered street: no cliff (#30)', () => {
    for (const z of [-34, -18, 22, 36]) {
      const reached = walk(index, { x: 196, y: RING_Y.crossing, z: z < 0 ? -18 : 22 }, rect(170, 200, -45, 45), () => false);
      expect((reached.get(`172,${z}`) ?? []).some((y) => Math.abs(y - RING_Y.flank) < 0.01), `up at z ${z}`).toBe(true);
    }
    for (const { r, low } of CROSS_RAMPS) expect(Math.atan2(RING_Y.flank - low, r.x1 - r.x0) * 180 / Math.PI).toBeLessThanOrEqual(21);
  });

  it('puts a nav node on every camp and shop (within 1 m, same floor)', () => {
    const near = (p: Vec3) => map.nav.nodes.some((n) => Math.hypot(n.x - p.x, n.z - p.z) <= 1 && Math.abs(n.y - p.y) < 0.6);
    for (const p of [...map.thickets.map((t) => t.pos), ...map.shops.map((q) => q.pos)]) expect(near(p), JSON.stringify(p)).toBe(true);
  });

  it('roots the perch ropes on the +17 floors of rope houses, reached by their stairs from the flank (#12)', () => {
    const ropes = map.climbs.filter((c) => c.top.y === RING_Y.perch);
    expect(ropes).toHaveLength(4);
    for (const c of ropes) expect(c.bottom.y).toBe(17);
    for (const k of ropes.filter((c) => c.bottom.x > 0)) {
      const door = { x: 111, y: RING_Y.flank, z: k.bottom.z < PERCH.z ? ROPE_HOUSES[0].z1 + 2 : ROPE_HOUSES[1].z0 - 2 };
      const reached = walk(index, door, rect(100, 118, -30, 38), () => false);
      const foot = { x: Math.round(k.bottom.x), z: Math.round(k.bottom.z + (k.bottom.z < PERCH.z ? -0.5 : 0.5)) };
      expect((reached.get(`${foot.x},${foot.z}`) ?? []).some((y) => Math.abs(y - 17) < 0.01), JSON.stringify(k.bottom)).toBe(true);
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
      expect(p.channelS).toBe(4);
      expect(columnClear(index, p.pos.x, p.pos.z, p.pos.y + 0.05, p.pos.y + 2.4), 'headroom in the booth').toBe(true);
      expect(columnClear(index, p.pos.x, p.pos.z, p.pos.y + 0.05, p.pos.y + 3.1), 'booth roof').toBe(false);
    });
  });

  it('15: reaches each Den by its stair house, its open hatch or the Strongroom shaft (D-LEVEL-025), never by a door on a lane (#24)', () => {
    const dens = map.shops.filter((s) => s.neutral);
    expect(dens.map((d) => `${d.pos.x},${d.pos.y},${d.pos.z}`).sort()).toEqual([`${-DEN.x},${RING_Y.cellar},${-DEN.z}`, `${DEN.x},${RING_Y.cellar},${DEN.z}`].sort());
    const region = rect(60, 135, 10, 60);
    const den = (r: Map<string, number[]>) => (r.get(`${DEN.x},${DEN.z}`) ?? []).includes(RING_Y.cellar);
    const flank = { x: 100, y: RING_Y.flank, z: 20 };
    expect(den(walk(index, flank, region, () => false))).toBe(true);
    expect(den(walk(index, flank, region, (x, z) => within([HATCH], x, z)))).toBe(true);
    expect(den(walk(index, flank, region, (x, z) => within([STAIR_HOUSES.den.stair], x, z)))).toBe(true);
    expect(den(walk(index, flank, region, (x, z) => within([HATCH, STAIR_HOUSES.den.stair, DEN_SHAFT], x, z), REACH.jumpMantle))).toBe(false);
    expect(map.climbs.some((c) => c.kind === 'ladder' && c.bottom.y === RING_Y.cellar && c.top.y === RING_Y.flank)).toBe(true);
  });

  it('walks in to the big cellar by stairs inside buildings and out by the rope into the large hall (#22, #23)', () => {
    const region = rect(40, 150, -95, -15);
    const at = (r: Map<string, number[]>, x: number, z: number) => (r.get(`${x},${z}`) ?? []).includes(RING_Y.cellar);
    const town = { x: 54, y: RING_Y.plateau, z: -50 };
    // A concourse cell clear of the pad's booth and the Packing House's stair down.
    const [cx, cz] = [106, -63];
    expect(at(walk(index, town, region, () => false), cx, cz)).toBe(true);
    const stairs = [WALK_IN.stair, STAIR_HOUSES.main.stair, WALK_IN.shaft];
    // The plans' stair down in A's Packing House (D-LEVEL-026) is a third way in, alone.
    expect(at(walk(index, town, region, (x, z) => within(stairs, x, z)), cx, cz)).toBe(true);
    // With all three shut, the cellar is sealed (the rope is the only other way, and it is a climb).
    const shut = walk(index, town, region, (x, z) => within([...stairs, STAIRS_DOWN[0].r], x, z), REACH.jumpMantle);
    expect(at(shut, cx, cz)).toBe(false);
    const rope = map.climbs.find((k) => Math.abs(k.bottom.x - WALK_IN.shaft.x1) < 1 && Math.abs(k.bottom.z + 78) < 1);
    // It starts from a 1 m step, keeping it to GDD §3.8's 12 m (D-LEVEL-027).
    expect(rope && [rope.bottom.y, rope.top.y]).toEqual([RING_Y.cellar + 1, RING_Y.plateau]);
    expect((map.buildings ?? []).filter((b) => b.archetype === 'stair-house')).toHaveLength(8);
  });

  it('walks down each of the plans\' stairs down (A\'s and B\'s) to its concourse, and keeps ground at their twins (D-LEVEL-026)', () => {
    for (const st of STAIRS_DOWN) {
      const { r } = st;
      // From the floor at the stair's head, no drop over 2.4 m, to the concourse's floor beyond its foot.
      const head = st.up === 'e' ? { x: Math.floor(r.x1 - 1), z: Math.round((r.z0 + r.z1) / 2) } : { x: Math.round((r.x0 + r.x1) / 2), z: Math.ceil(r.z0 + 1) };
      const y = standAt(index, head.x, head.z, RING_Y.plateau + 0.5)!;
      const reached = walk(index, { ...head, y }, rect(r.x0 - 6, r.x1 + 6, r.z0 - 6, r.z1 + 6), () => false, REACH.mantleMax, REACH.mantleMax);
      const foot = st.up === 'e' ? { x: Math.ceil(r.x0 + 1), z: r.z0 - 2 } : { x: head.x, z: Math.ceil(r.z1 + 1) };
      expect(reached.get(`${foot.x},${foot.z}`) ?? [], JSON.stringify(foot)).toContain(RING_Y.cellar);
      // Its twin half a turn away is plugged: street ground at +10 over the other concourse.
      const t = turnRect(st.open);
      for (let x = t.x0 + 0.5; x < t.x1; x += 2) for (let z = t.z0 + 0.5; z < t.z1; z += 2) expect(surfacesAt(index, x, z), `twin ${x},${z}`).toContain(RING_Y.plateau);
    }
  });

  it('26: runs each shallow passage through a roofed block: in by a mantle of 2.4 m or less at either end, out the other', () => {
    for (const { r: authored, floor } of SHALLOW) {
      for (const r of twin([authored])) {
        const along = r.x1 - r.x0 > r.z1 - r.z0;
        const mid = { x: Math.round((r.x0 + r.x1) / 2), y: floor, z: Math.round((r.z0 + r.z1) / 2) };
        const name = JSON.stringify(r);
        expect(columnClear(index, mid.x, mid.z, floor + 0.05, 60), `${name} roofed`).toBe(false);
        // The street 2 m beyond each end face, on the passage's axis: the top floor there at most 2.4 m below the floor.
        const ends = along ? [{ x: r.x0 - 2, z: mid.z }, { x: r.x1 + 2, z: mid.z }] : [{ x: mid.x, z: r.z0 - 2 }, { x: mid.x, z: r.z1 + 2 }];
        const region = rect(r.x0 - 3, r.x1 + 3, r.z0 - 3, r.z1 + 3);
        const sides = (x: number, z: number) => (along ? z < r.z0 || z > r.z1 : x < r.x0 || x > r.x1);
        for (const e of ends) {
          const y = Math.max(...surfacesAt(index, e.x, e.z).filter((h) => h < floor + 0.5));
          expect(floor - y, `${name} end ${e.x},${e.z}`).toBeLessThanOrEqual(REACH.mantleMax);
          // In by this end alone (the strips beside the passage shut), and out by the other.
          const inn = walk(index, { ...e, y }, region, sides);
          expect((inn.get(`${mid.x},${mid.z}`) ?? []).some((h) => Math.abs(h - floor) < 0.01), `in at ${e.x},${e.z}`).toBe(true);
          const out = walk(index, mid, region, sides);
          expect((out.get(`${e.x},${e.z}`) ?? []).some((h) => Math.abs(h - y) < 0.01), `out at ${e.x},${e.z}`).toBe(true);
        }
      }
    }
  });

  it('lets no open-sky void into the band but the allowed ones (the street, the stairs, the cut, the hatch, the ramps)', () => {
    const allowed = [FLANK, ...armSteps(), PLAZA, RISE, STAIR_A, STAIR_B, LANE_CUT, HATCH, DEN_SHAFT, WALK_IN.stair, WALK_IN.shaft,
      STAIR_HOUSES.main.stair, STAIR_HOUSES.den.stair, ...CROSS_RAMPS.map(({ r }) => r)];
    const same = (a: Rect, b: Rect) => a.x0 === b.x0 && a.x1 === b.x1 && a.z0 === b.z0 && a.z1 === b.z1;
    for (const flags of [RING_FLAGS, { ...RING_FLAGS, vaultRopes: true }]) {
      for (const v of middleVoids(flags).filter((w) => w.ceiling === OPEN)) {
        expect(allowed.some((a) => same(a, v.r)) || (flags.vaultRopes && same(v.r, SHAFT)), JSON.stringify(v.r)).toBe(true);
      }
    }
  });

  it('keeps open-sky voids and the shallow passages off the lanes (half width + 2 m), but the lane\'s cut and the ramps at its grade', () => {
    const near = (r: Rect, a: Vec3, b: Vec3) => {
      // Distance from the segment ab to the rect, sampled every 0.5 m.
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5));
      let d = Infinity;
      for (let i = 0; i <= n; i++) {
        const x = a.x + ((b.x - a.x) * i) / n;
        const z = a.z + ((b.z - a.z) * i) / n;
        d = Math.min(d, Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)));
      }
      return d;
    };
    const rects = [...middleVoids(RING_FLAGS).filter((w) => w.ceiling === OPEN && w.r !== LANE_CUT && !CROSS_RAMPS.some(({ r }) => r === w.r)).map((w) => w.r), ...SHALLOW.map(({ r }) => r)];
    for (const lane of map.lanes) {
      for (let i = 1; i < lane.path.length; i++) {
        for (const r of twin(rects)) expect(near(r, lane.path[i - 1]!, lane.path[i]!), `${lane.id} by ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(lane.halfWidth + 2);
      }
    }
  });

  it('16: puts two weak camps in each half within 36 m of the centre line, and the band\'s vaults indoors', () => {
    const weak = map.thickets.filter((t) => t.tier === 1);
    expect(weak).toHaveLength(2 * REWARDS.length);
    for (const t of weak) {
      expect(Math.abs(t.pos.z)).toBeGreaterThanOrEqual(26);
      expect(Math.abs(t.pos.z)).toBeLessThanOrEqual(36);
      expect(standAt(index, t.pos.x, t.pos.z, t.pos.y + 0.3)).toBeCloseTo(t.pos.y, 1);
    }
    expect(weak.filter((t) => t.pos.z < 0)).toHaveLength(REWARDS.length);
    const ids = (map.buildings ?? []).map((b) => b.id);
    for (const { id, floor } of VAULTS) {
      const homes = map.thickets.filter((t) => t.tier === 3 && t.building !== undefined && ids[t.building]!.startsWith(id));
      expect(homes, id).toHaveLength(2);
      for (const t of homes) expect(t.pos.y).toBe(floor);
    }
  });

  it('keeps the riverbank cable 15 m or more over the hall\'s lane (out of reach from it)', () => {
    let over = 0;
    for (const u of map.updrafts) {
      for (let i = 1; i < u.points.length; i++) {
        const a = u.points[i - 1]!;
        const b = u.points[i]!;
        for (let t = 0; t <= 1; t += 0.02) {
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          if (Math.abs(x) > HALL.short[0] || Math.abs(z) > HALL.lane) continue;
          over++;
          expect(a.y + (b.y - a.y) * t - RING_Y.hall).toBeGreaterThanOrEqual(15);
        }
      }
    }
    expect(over).toBeGreaterThan(0);
  });

  it('5: closes the deep lines: no walk or mantle reaches their floor; only the flagged crawl gaps (<1 m) open them', { timeout: 60_000 }, () => {
    const region = rect(-200, 200, -100, 100);
    const isDeep = (x: number, z: number, y: number) => layerAt(map, { x, y: y + 0.5, z }) === 'deep';
    for (const m of [map, buildMap(ringSpec({ ...RING_FLAGS, crawlGaps: true } satisfies RingFlags))]) {
      const reached = walk(indexPrims(m.prims), street, region, () => false, REACH.jumpMantle);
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

  it('walks up the flank\'s west end to the +10 street by its flight, both halves (review 2 #13)', () => {
    for (const k of [1, -1]) {
      const foot = { x: k * (FLANK.x0 + FLANK_STEP.run + 1), y: RING_Y.flank, z: k * FLANK_STEP.z };
      const top = { x: k * (FLANK.x0 - 2), y: RING_Y.plateau, z: k * FLANK_STEP.z };
      expect([classifyLink(index, foot, top), classifyLink(index, top, foot)], `${k}`).toEqual(['walk', 'walk']);
    }
  });

  it('37: puts 10% or more of the camps and of the crates in the cellars, equal by twin (review 2 #9)', () => {
    for (const xs of [map.thickets.map((q) => q.pos), map.nests.map((q) => q.pos)]) {
      const below = xs.filter((p) => p.y < RING_Y.flank - 4);
      expect(below.length / xs.length).toBeGreaterThanOrEqual(0.1);
      expect(below.filter((p) => p.z < 0).length).toBe(below.filter((p) => p.z > 0).length);
    }
  });

  it('32: puts a hide within 20 m of each of the band\'s ten camps, each with a nav node inside (review 2 #6)', () => {
    const hides = twin(BAND_HIDES.map((h) => h.r));
    expect(hides).toHaveLength(10);
    for (const h of hides) {
      expect(map.rooms?.some((q) => q.tag === 'hide' && within([h], q.volume.centre.x, q.volume.centre.z)), `room ${h.x0},${h.z0}`).toBe(true);
      expect(map.nav.nodes.some((n) => within([h], n.x, n.z)), `nav ${h.x0},${h.z0}`).toBe(true);
    }
    const camps = map.thickets.filter((c) => Math.abs(c.pos.z) < 45 && c.pos.y > RING_Y.cellar);
    expect(camps).toHaveLength(2 * (REWARDS.length + VAULTS.length));
    for (const c of camps) {
      const near = hides.some((h) => Math.hypot(Math.max(h.x0 - c.pos.x, 0, c.pos.x - h.x1), Math.max(h.z0 - c.pos.z, 0, c.pos.z - h.z1)) <= 20);
      expect(near, `camp ${c.pos.x},${c.pos.z}`).toBe(true);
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

describe('the base (D-LEVEL-026): the roofed spawn tier, its stairs and its launch vents', () => {
  const B = RING_BASE;
  const turned = (p: Vec3): Vec3 => ({ x: -p.x, y: p.y, z: -p.z });
  const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

  it('stands every spawn and the Roost on the spawn floor (+27) under a roof, behind the Patron', () => {
    expect(map.spawns).toHaveLength(12);
    for (const s of map.spawns) {
      expect(standAt(index, s.pos.x, s.pos.z, s.pos.y + 0.5), JSON.stringify(s.pos)).toBe(BASE_TIER.floor);
      expect(columnClear(index, s.pos.x, s.pos.z, s.pos.y + 0.05, s.pos.y + 30), `roofed ${JSON.stringify(s.pos)}`).toBe(false);
    }
    for (const r of map.shops.filter((q) => q.kind === 'roost')) expect(r.pos.y).toBe(BASE_TIER.floor);
    // The whole spawn floor is roofed, and so is each gallery from the hall to its platform.
    for (let x = ROOST_HALL.x0 + 1; x < ROOST_HALL.x1; x += 2) {
      for (let z = ROOST_HALL.z0 + 1; z < ROOST_HALL.z1; z += 2) {
        expect(columnClear(index, x, z, BASE_TIER.floor + 0.05, BASE_TIER.top + 5), `hall ${x},${z}`).toBe(false);
      }
    }
    for (const { pad: [px, pz], from: [fx, fz] } of BASE_VENTS) {
      for (const t of [0.3, 0.5, 0.7]) {
        const [x, z] = [fx + (px - fx) * t, fz + (pz - fz) * t];
        const floor = standAt(index, x, z, BASE_TIER.vent + 0.5)!;
        expect(floor, `gallery ${x},${z}`).toBeGreaterThanOrEqual(BASE_TIER.floor);
        expect(columnClear(index, x, z, floor + 0.05, floor + 10), `gallery roofed ${x},${z}`).toBe(false);
      }
    }
  });

  it('walks from the spawn to each of its lanes\' gates by stairs and doors (no drop over 2.4 m)', () => {
    const spawn = map.spawns.find((s) => s.team === 'dawn')!.pos;
    const reached = walk(index, spawn, rect(-30, 100, -246, -160), () => false, REACH.mantleMax, REACH.mantleMax);
    for (const l of map.lanes) {
      const gate = l.path[0]!;
      const ys = reached.get(`${Math.round(gate.x)},${Math.round(gate.z)}`) ?? [];
      expect(ys.some((y) => Math.abs(y - gate.y) < 0.6), `${l.id} gate ${JSON.stringify(gate)}`).toBe(true);
    }
    // And each vent's platform, up its gallery.
    for (const { pad: [px, pz] } of BASE_VENTS) expect(reached.get(`${px},${pz}`) ?? [], `platform ${px},${pz}`).toContain(BASE_TIER.vent);
  });

  it('launches from each vent on an open platform at +32 onto its side lane, the arc clear all the way', () => {
    const vents = BASE_VENTS.flatMap(({ pad: [x, z] }) => [{ x, y: BASE_TIER.vent, z }, turned({ x, y: BASE_TIER.vent, z })]);
    for (const p of vents) {
      const found = (map.springs ?? []).filter((s) => flat(s.pad, p) < 0.01 && s.pad.y === p.y);
      expect(found, JSON.stringify(p)).toHaveLength(1);
      const s = found[0]!;
      expect(standAt(index, s.pad.x, s.pad.z, s.pad.y + 0.5)).toBe(s.pad.y);
      expect(columnClear(index, s.pad.x, s.pad.z, s.pad.y + 0.05, s.apexY + 2, s.radius), 'open over the pad').toBe(true);
      expect(Math.abs(standAt(index, s.land.x, s.land.z, s.land.y + 1)! - s.land.y), 'lands on the ground').toBeLessThan(0.05);
      // On a side lane, ahead of the base's slope (the lane its pad stands beside).
      const lanes = map.lanes.filter((l) => l.id !== 'riverbank');
      const off = Math.min(...lanes.flatMap((l) => l.path.map((q) => flat(q, s.land))));
      expect(off, `landing ${JSON.stringify(s.land)} near a side lane`).toBeLessThan(6);
      // The controller's arc: up to the apex, down to the landing; a hero's body clear of every prim on the way.
      const vy = Math.sqrt(2 * AIR.gravity * (s.apexY - s.pad.y));
      const T = vy / AIR.gravity + Math.sqrt((2 * (s.apexY - s.land.y)) / AIR.gravity);
      for (let t = 0.1; t < T - 0.15; t += 0.05) {
        const x = s.pad.x + ((s.land.x - s.pad.x) * t) / T;
        const z = s.pad.z + ((s.land.z - s.pad.z) * t) / T;
        const y = s.pad.y + vy * t - (AIR.gravity * t * t) / 2;
        expect(columnClear(index, x, z, y + 0.1, y + REACH.heroHeight, REACH.heroRadius), `arc at ${t.toFixed(2)} s`).toBe(true);
      }
    }
  });

  it('keeps the lane cables clear from the hub out of the base, high over the Patron, and the Patron\'s footing clear', () => {
    const patron = map.structures.find((s) => s.type === 'patron' && s.team === 'dawn')!.pos;
    const centre = { x: B.x, y: 0, z: B.z };
    for (const u of map.updrafts) {
      const len = pathLength(u.points);
      for (let s = 0; s <= len; s += 0.5) {
        const p = pointOnPath(u.points, s);
        if (flat(p, centre) > 70) continue;
        expect(columnClear(index, p.x, p.z, p.y - 3, p.y + 1, 1), `${u.lane} at ${s}`).toBe(true);
        if (flat(p, patron) < 9) expect(p.y, `${u.lane} over the Patron`).toBeGreaterThan(patron.y + 12.5);
      }
    }
    for (let a = 0; a < 16; a++) {
      for (const k of [0.5, 1]) {
        const [x, z] = [patron.x + Math.cos((a * Math.PI) / 8) * 8 * k, patron.z + Math.sin((a * Math.PI) / 8) * 8 * k];
        expect(columnClear(index, x, z, patron.y + 0.05, patron.y + 3), `Patron footing ${x},${z}`).toBe(true);
      }
    }
  });
});
