import { describe, expect, it } from 'vitest';
import type { Anchor, BlockoutPrim, LaneId, MapData, NavLinkKind, Vec3 } from '../../core/contracts';
import { TEAM_SIZE } from '../../data/core';
import { corners2d, pathLength, projectOnPath, pointOnPath, wrapAngle } from './build';
import { NAV, REACH, ROOST_HUB_BACK, ROOST_HUB_UP, ROOST_LIP, STATION_SETBACK, UPDRAFT_HEIGHT } from './data/traversal';
import { columnClear, indexPrims, inFootprint, insideSolid, primBottom, primTop, standAt, surfacesAt } from './geometry';
import { STRUCTURE_RADIUS } from '../../data/world';
import { HOLLOW_RAMP } from './data/main';
import { RIVERBANK_HALF } from './data/lanes';
import { BASE, IDENTITY_TOPS, REWORK_LANE } from './data/rework';
import { ARENA, loadMap, loadRework, mapSvg } from './index';

const map = loadMap('main');
const index = indexPrims(map.prims);
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const ground = (x: number, z: number, maxY = 0.5) => standAt(index, x, z, maxY);
// The rework's own specs (its anchors, z mirror, lane ends and cables) load it whatever PERCH_MAP says; every other test
// holds on the default map, whichever it is (the ring under PERCH_MAP=ring, D-LEVEL-027).
const REWORK = loadRework();
const REWORK_INDEX = REWORK === map ? index : indexPrims(REWORK.prims);

describe("loadMap('main')", () => {
  // D-DIR-019 amends D-DIR-013's 600 per quarter: the cap follows measured render cost (the ring's busiest quarter, 751).
  it('stays inside the GDD §6.12 prim budget: 3,000 solid prims, 775 per quarter', () => {
    expect(map.prims.filter((p) => p.solid).length).toBeLessThanOrEqual(3000);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const quarter = map.prims.filter((p) => Math.sign(p.centre.x) === sx && Math.sign(p.centre.z) === sz);
      expect(quarter.length, `quarter ${sx},${sz}`).toBeLessThanOrEqual(775);
    }
  });

  it('builds once and keeps the arena', () => {
    expect(loadMap('main')).toBe(map);
    expect(loadMap('arena')).toBe(ARENA);
    expect(map.id).toBe('main');
  });

  it('has no solid prim thinner than the nav sample step', () => {
    for (const p of map.prims.filter((q) => q.solid)) {
      const thin = p.shape === 'cylinder' ? p.radius * 2 : Math.min(p.size.x, p.size.z);
      expect(thin, JSON.stringify(p)).toBeGreaterThanOrEqual(NAV.sampleStep);
    }
  });

  it('keeps every anchor and lane inside the bounds', () => {
    const { min, max } = map.bounds;
    const inside = (p: Vec3) => p.x >= min.x && p.x <= max.x && p.z >= min.z && p.z <= max.z && p.y >= map.killY;
    const anchors: Anchor[] = [...map.spawns, ...map.shops, ...map.structures, ...map.thickets, ...map.nests,
      ...map.runeSpots, ...map.eggPerches];
    for (const a of anchors) expect(inside(a.pos), JSON.stringify(a)).toBe(true);
    for (const l of map.lanes) for (const p of l.path) expect(inside(p)).toBe(true);
  });

  it('renders a top-down SVG', () => {
    const svg = mapSvg(map);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('Patron');
  });
});

// --- Symmetry ------------------------------------------------------------------------------------------------

const r = (x: number) => (Math.round(x * 1000) / 1000 || 0).toFixed(3);
const vk = (p: Vec3) => `${r(p.x)},${r(p.y)},${r(p.z)}`;
const mz = (p: Vec3): Vec3 => ({ x: p.x, y: p.y, z: -p.z });
const mod = (a: number, m: number) => ((a % m) + m) % m;
/** Yaw as a key: boxes repeat every half turn, ramps every turn. Rounding near the wrap point counts as 0. */
const yawKey = (yaw: number, period: number) => {
  const k = r(mod(yaw, period));
  return k === r(period) ? r(0) : k;
};

function primKey(p: BlockoutPrim): string {
  const base = `${p.shape} ${p.material} ${p.solid} ${vk(p.centre)}`;
  if (p.shape === 'cylinder') return `${base} ${r(p.radius)} ${r(p.height)}`;
  return `${base} ${vk(p.size)} ${yawKey(p.yaw, p.shape === 'box' ? Math.PI : Math.PI * 2)}`;
}

/** The Dusk image, computed independently of build.ts: z → −z, yaw → π − yaw. */
function mirrorKey(p: BlockoutPrim): string {
  const centre = mz(p.centre);
  return primKey(p.shape === 'cylinder' ? { ...p, centre } : { ...p, centre, yaw: Math.PI - p.yaw });
}

const sorted = (xs: string[]) => [...xs].sort();
const swap = (t: string) => (t === 'dawn' ? 'dusk' : t === 'dusk' ? 'dawn' : t);
const anchorKey = (a: Anchor & { team?: string }, team = a.team ?? '') => `${team} ${vk(a.pos)} ${yawKey(a.yaw, Math.PI * 2)}`;
const anchorMirrorKey = (a: Anchor & { team?: string }) =>
  `${swap(a.team ?? '')} ${vk(mz(a.pos))} ${yawKey(Math.PI - a.yaw, Math.PI * 2)}`;

describe('mirror symmetry (z → −z)', () => {
  const map = REWORK;
  it('every prim has its Dusk mirror, but the landmarks\' crowns, which differ by flock on one footprint (D-LEVEL-016)', () => {
    const crowns = new Map<string, number>();
    for (const p of IDENTITY_TOPS) crowns.set(primKey(p), (crowns.get(primKey(p)) ?? 0) + 1);
    const prims = map.prims.filter((p) => {
      const n = crowns.get(primKey(p)) ?? 0;
      if (n > 0) crowns.set(primKey(p), n - 1);
      return n === 0;
    });
    expect([...crowns.values()].every((n) => n === 0), 'every crown is on the map').toBe(true);
    expect(sorted(prims.map(mirrorKey))).toEqual(sorted(prims.map(primKey)));
  });

  it('every anchor has its mirror, with the flock swapped', () => {
    const lists: (readonly (Anchor & { team?: string })[])[] = [
      map.spawns, map.shops, map.structures, map.thickets, map.nests, map.runeSpots, map.eggPerches, map.interactables ?? [],
    ];
    for (const list of lists) expect(sorted(list.map(anchorMirrorKey))).toEqual(sorted(list.map((a) => anchorKey(a))));
    const spots = map.botSpots.map((b) => `${b.kind} ${b.team} ${vk(b.pos)}`);
    expect(sorted(map.botSpots.map((b) => `${b.kind} ${swap(b.team)} ${vk(mz(b.pos))}`))).toEqual(sorted(spots));
  });

  it('lanes, Updrafts, climbs, ledges and the nav graph are their own mirror image', () => {
    for (const l of map.lanes) expect(l.path.map((p) => vk(mz(p))).reverse()).toEqual(l.path.map(vk));
    for (const u of map.updrafts) {
      expect(u.points.map((p) => vk(mz(p))).reverse()).toEqual(u.points.map(vk));
      expect(u.stations.map((p) => vk(mz(p))).reverse()).toEqual(u.stations.map(vk));
    }
    const climb = (c: MapData['climbs'][number], m: (p: Vec3) => Vec3) => `${c.kind} ${vk(m(c.bottom))} ${vk(m(c.top))} ${vk(m(c.out))}`;
    expect(sorted(map.climbs.map((c) => climb(c, mz)))).toEqual(sorted(map.climbs.map((c) => climb(c, (p) => p))));
    const ledge = (a: Vec3, b: Vec3, out: Vec3) => `${sorted([vk(a), vk(b)]).join(' ')} ${vk(out)}`;
    expect(sorted(map.ledges.map((l) => ledge(mz(l.a), mz(l.b), mz(l.out)))))
      .toEqual(sorted(map.ledges.map((l) => ledge(l.a, l.b, l.out))));
    const { nodes, links } = map.nav;
    expect(sorted(nodes.map((n) => vk(mz(n))))).toEqual(sorted(nodes.map(vk)));
    const link = (from: Vec3 | undefined, to: Vec3 | undefined, kind: string) => `${from && vk(from)} ${to && vk(to)} ${kind}`;
    expect(sorted(links.map((l) => link(nodes[l.from] && mz(nodes[l.from] as Vec3), nodes[l.to] && mz(nodes[l.to] as Vec3), l.kind))))
      .toEqual(sorted(links.map((l) => link(nodes[l.from], nodes[l.to], l.kind))));
  });

  it('rooms, openings, Springs and building footprints have their Dusk mirror', () => {
    const box = (b: { centre: Vec3; size: Vec3 }, m: (p: Vec3) => Vec3) => `${vk(m(b.centre))} ${vk(b.size)}`;
    const id = (p: Vec3) => p;
    for (const list of [map.rooms ?? [], (map.buildings ?? []).map((b) => ({ volume: b.footprint }))]) {
      expect(sorted(list.map((r) => box(r.volume, mz)))).toEqual(sorted(list.map((r) => box(r.volume, id))));
    }
    const opening = (o: NonNullable<MapData['openings']>[number], m: (p: Vec3) => Vec3) => `${o.kind} ${vk(m(o.centre))} ${r(o.width)} ${r(o.height)}`;
    expect(sorted((map.openings ?? []).map((o) => opening(o, mz)))).toEqual(sorted((map.openings ?? []).map((o) => opening(o, id))));
    const spring = (s: NonNullable<MapData['springs']>[number], m: (p: Vec3) => Vec3) => `${vk(m(s.pad))} ${vk(m(s.land))} ${r(s.apexY)}`;
    expect(sorted((map.springs ?? []).map((s) => spring(s, mz)))).toEqual(sorted((map.springs ?? []).map((s) => spring(s, id))));
  });

  it('structure and side-stall positions are also mirrored in x; the two districts hold the same camps by tier (D-LEVEL-016)', () => {
    const xk = (p: Vec3) => `${r(p.x)},${r(p.z)}`;
    const xm = (p: Vec3) => `${r(-p.x)},${r(p.z)}`;
    const sides = map.shops.filter((s) => s.kind === 'stall' && Math.abs(s.pos.x) > 50);
    for (const list of [map.structures, sides]) {
      expect(sorted(list.map((a) => xm(a.pos)))).toEqual(sorted(list.map((a) => xk(a.pos))));
    }
    const tiers = (sx: number) => [1, 2, 3].map((t) => map.thickets.filter((c) => Math.sign(c.pos.x) === sx && c.tier === t).length);
    expect(tiers(-1)).toEqual(tiers(1));
  });
});

// --- GDD §6.3 anchors ----------------------------------------------------------------------------------------

/** The rework's Dawn anchors (D-LEVEL-016); each is checked for both flocks (Dusk: z negated). */
const GATE_X: Record<LaneId, number> = { hedgerow: -BASE.sideGate, riverbank: 0, pinewood: BASE.sideGate };
const LANE_IDS: LaneId[] = ['hedgerow', 'riverbank', 'pinewood'];

const at = <T extends Anchor>(list: readonly T[], x: number, z: number, tol = 1e-6): T[] =>
  list.filter((a) => Math.abs(a.pos.x - x) < tol && Math.abs(a.pos.z - z) < tol);

describe('GDD §6.3 anchors, on the rework (D-LEVEL-016)', () => {
  const map = REWORK;
  const index = REWORK_INDEX;
  const ground = (x: number, z: number, maxY = 0.5) => standAt(index, x, z, maxY);
  for (const [team, sz] of [['dawn', 1], ['dusk', -1]] as const) {
    const Z = (z: number) => z * sz;
    it(`${team}: Home Roost, Patron, Shrines and spawns`, () => {
      const roost = map.shops.filter((s) => s.team === team && s.kind === 'roost');
      expect(roost).toHaveLength(1);
      expect(roost[0]).toMatchObject({ pos: { x: 0, y: 2, z: Z(BASE.spawnZ) }, radius: 10 });
      expect(ground(0, Z(BASE.spawnZ), 2.5)).toBe(2);
      const patron = map.structures.filter((s) => s.team === team && s.type === 'patron');
      expect(patron).toHaveLength(1);
      expect(patron[0]?.pos).toEqual({ x: 0, y: 3, z: Z(BASE.patronZ) });
      expect(ground(0, Z(BASE.patronZ), 3.5)).toBe(3);
      const shrines = map.structures.filter((s) => s.team === team && s.type === 'shrine');
      for (const x of [-BASE.shrineX, BASE.shrineX]) expect(at(shrines, x, Z(BASE.shrineZ))).toHaveLength(1);
      const spawns = map.spawns.filter((s) => s.team === team);
      expect(spawns.length).toBeGreaterThanOrEqual(TEAM_SIZE);
      for (const s of spawns) {
        expect(flat(s.pos, { x: 0, y: 0, z: Z(BASE.spawnZ) })).toBeLessThanOrEqual(10);
        expect(ground(s.pos.x, s.pos.z, s.pos.y + 0.5)).toBe(s.pos.y);
      }
    });

    it(`${team}: walled base with three 12 m gates`, () => {
      const wz = (BASE.wallZ + BASE.gateZ - 2) / 2;
      for (const x of [-70, -24, 24, 70]) expect(columnClear(index, x, Z(wz), 1, 5), `wall at ${x}`).toBe(false);
      for (const x of [-BASE.halfX - 1, BASE.halfX + 1]) expect(columnClear(index, x, Z(BASE.patronZ), 1, 5), `side wall at ${x}`).toBe(false);
      for (const lane of LANE_IDS) {
        const gx = GATE_X[lane];
        for (const dx of [-5.5, 0, 5.5]) expect(ground(gx + dx, Z(wz)), `${lane} gate`).toBe(0);
        for (const dx of [-6.5, 6.5]) expect(columnClear(index, gx + dx, Z(wz), 1, 5)).toBe(false);
      }
    });

    it(`${team}: Wardens at each gate, a Heron and a Hawk on each lane, the Heron nearer its gate`, () => {
      const mine = map.structures.filter((s) => s.team === team);
      for (const lane of LANE_IDS) {
        const gx = GATE_X[lane];
        for (const x of [gx - 6, gx + 6]) expect(at(mine.filter((s) => s.type === 'warden' && s.lane === lane), x, Z(BASE.gateZ + 4))).toHaveLength(1);
        const path = map.lanes.find((l) => l.id === lane)!.path;
        const len = pathLength(path);
        const along = (type: 'heron' | 'hawk') => {
          const t = mine.filter((s) => s.type === type && s.lane === lane);
          expect(t, `${lane} ${type}`).toHaveLength(1);
          const p = t[0]!.pos;
          const s = projectOnPath(path, p);
          expect(flat(pointOnPath(path, s), p), `${lane} ${type} on its lane`).toBeLessThan(0.01);
          return sz > 0 ? s : len - s;
        };
        const heron = along('heron');
        const hawk = along('hawk');
        expect(heron).toBeLessThan(hawk);
        expect(hawk).toBeLessThan(len / 2);
      }
      expect(mine).toHaveLength(1 + 2 + 6 + 3 + 3);
    });

    it(`${team}: Magpie stalls`, () => {
      const stalls = map.shops.filter((s) => s.team === team && s.kind === 'stall' && !s.neutral);
      expect(stalls).toHaveLength(3);
      for (const [x, z] of [[-141.68, -81.73], [13, -79.4], [141.68, -81.73]] as const) {
        const s = at(stalls, x, Z(z), 0.01);
        expect(s, `${x},${z}`).toHaveLength(1);
        expect(s[0]).toMatchObject({ radius: 6 });
        expect(ground(x, Z(z))).toBe(0);
      }
    });

    it(`${team}: Thickets by tier and family (GDD §6.10): the works west, the gardens east`, () => {
      const camps: [number, number, number, number, string][] = [
        [-90, 0, -62, 3, 'badgers'], [-145, 0, -40, 3, 'badgers'], [-120, 0, -72, 2, 'weasels'], [-45, 0, -68, 2, 'rats'],
        [-78, 0, -118, 2, 'toads'], [-40, 0, -132, 2, 'weasels'], [-110, 0, -36, 2, 'rats'], [-32, 0, -162, 1, 'beetles'],
        [-122, 0, -86, 1, 'beetles'],
        [88, 4.5, -76, 3, 'badgers'], [130, 0, -45, 3, 'badgers'], [40, 0, -137, 2, 'toads'], [40, 0, -50, 2, 'rats'],
        [61, 0, -118, 2, 'weasels'], [92, 0, -48, 2, 'toads'], [98, 2, -104, 2, 'weasels'], [32, 0, -165, 1, 'beetles'],
        [40, 0, -112, 1, 'beetles'],
      ];
      expect(map.thickets.filter((k) => Math.sign(k.pos.z) === -sz)).toHaveLength(camps.length);
      for (const [x, y, z, tier, family] of camps) {
        const t = at(map.thickets, x, Z(z));
        expect(t, `${x},${z}`).toHaveLength(1);
        expect(t[0]?.tier).toBe(tier);
        expect(t[0]?.family).toBe(family);
        expect(t[0]?.pos.y).toBe(y);
        expect(standAt(index, x, Z(z), y + 0.5), `${x},${z}`).toBe(y);
      }
    });
  }

  it('lane paths, widths and lengths', () => {
    const lane = (id: LaneId) => map.lanes.find((l) => l.id === id);
    for (const id of LANE_IDS) {
      const path = lane(id)?.path ?? [];
      expect(path[0], id).toMatchObject({ x: GATE_X[id], y: 0, z: BASE.gateZ });
      expect(path[path.length - 1], id).toMatchObject({ x: GATE_X[id], y: 0, z: -BASE.gateZ });
    }
    expect([lane('hedgerow')?.halfWidth, lane('riverbank')?.halfWidth, lane('pinewood')?.halfWidth])
      .toEqual([REWORK_LANE.side, REWORK_LANE.mid, REWORK_LANE.side]);
    expect(pathLength(lane('hedgerow')?.path ?? [])).toBeCloseTo(470.7, 1);
    expect(pathLength(lane('pinewood')?.path ?? [])).toBeCloseTo(470.7, 1);
    expect(pathLength(lane('riverbank')?.path ?? [])).toBeCloseTo(-2 * BASE.gateZ, 5);
  });

  it('the Hollow, the Old Mill Bridge, Egg Perches and rune bridges', () => {
    expect(map.hollow).toEqual({ centre: { x: 0, y: -10, z: 0 }, radius: 22, floorY: -10 });
    for (const [x, z] of [[15, 8], [-15, 10], [0, 18], [12, -12]] as const) expect(ground(x, z, -9.5), `${x},${z}`).toBe(-10);
    for (let z = -22; z <= 22; z += 2) for (const x of [-4, 0, 4]) expect(ground(x, z), `deck ${x},${z}`).toBe(0);
    // The rework's Egg Perches and rune bridges (D-LEVEL-016).
    for (const x of [-55, 55]) {
      expect(at(map.eggPerches, x, 0)[0]?.pos.y).toBe(1);
      for (const [dx, dz] of [[2.9, 0], [-2.9, 0], [0, 2.9], [0, -2.9]] as const) expect(ground(x + dx, dz, 1.5)).toBe(1);
    }
    for (const x of [-130, 130]) {
      expect(at(map.runeSpots, x, 0)[0]?.pos.y).toBe(7);
      expect(ground(x, 0, 7.5)).toBe(7);
      expect(ground(x - 10, 0), 'the band runs under the bridge').toBe(0);
    }
  });

  it('the Old Mill Bridge is the lane: all 18 m of it holds a hero over the whole Hollow (D-LEVEL-015)', () => {
    for (let z = -22; z <= 22; z += 0.5) {
      // To within 5 cm of each edge (a point on the edge itself is neither on nor off); a cover crate on it is cover.
      for (let x = -RIVERBANK_HALF + 0.05; x <= RIVERBANK_HALF; x += 0.5) {
        if (columnClear(index, x, z, 0.05, 1)) expect(ground(x, z), `deck ${x},${z}`).toBe(0);
      }
    }
  });

  it('the Hollow is entered on foot only by its two ramps, HOLLOW_RAMP wide on z = 0 east and west (D-LEVEL-015)', () => {
    // Walk the pit's whole boundary but the bridge's ends: the rim's diagonal and east-west edges just outside the pit
    // (apothem 22.25), and both sides of the bridge just past its rails' inner face. Open is where a hero walks through.
    const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
    const lines: [Vec3, Vec3][] = [];
    const R = 22.25;
    const c = R * (Math.SQRT2 - 1);
    for (const sx of [-1, 1]) {
      lines.push([v(sx * R, 0, -c), v(sx * R, 0, c)]);
      for (const sz of [-1, 1]) lines.push([v(sx * c, 0, sz * R), v(sx * R, 0, sz * c)]);
      lines.push([v(sx * (RIVERBANK_HALF + 0.25), 0, -22), v(sx * (RIVERBANK_HALF + 0.25), 0, 22)]);
    }
    const step = 0.05;
    const openings: { centre: Vec3; width: number }[] = [];
    for (const [a, b] of lines) {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      let run: Vec3[] = [];
      const close = () => {
        if (run.length * step >= REACH.heroRadius * 2) openings.push({ centre: run[Math.floor(run.length / 2)]!, width: run.length * step });
        run = [];
      };
      for (let t = 0; t <= len; t += step) {
        const p = v(a.x + ((b.x - a.x) * t) / len, 0.7, a.z + ((b.z - a.z) * t) / len);
        if (insideSolid(index, p)) close();
        else run.push(p);
      }
      close();
    }
    expect(openings.map((o) => [Math.sign(o.centre.x), Math.round(o.centre.z * 10) / 10])).toEqual([[-1, 0], [1, 0]]);
    for (const o of openings) expect(o.width).toBeCloseTo(HOLLOW_RAMP, 0);
    // Each opening is a ramp's head: a 3 m ramp from the rim to the floor.
    const ramps = map.prims.filter((p) => p.shape === 'ramp' && Math.hypot(p.centre.x, p.centre.z) < 22 && primBottom(p) <= -10 + 0.01);
    expect(ramps.map((p) => p.shape === 'box' || p.shape === 'ramp' ? Math.min(p.size.x, p.size.z) : 0)).toEqual([HOLLOW_RAMP, HOLLOW_RAMP]);
  });

  it('counts per half (GDD §6.5, as reworked)', () => {
    const dawn = <T extends { pos?: Vec3; bottom?: Vec3 }>(xs: readonly T[]) => xs.filter((x) => (x.pos ?? x.bottom ?? { z: 0 }).z < 0);
    // The rework's counts (D-LEVEL-016): more, shorter Chimneys than GDD §6.5's 6.
    expect(dawn(map.nests)).toHaveLength(46);
    expect(dawn(map.thickets)).toHaveLength(18);
    expect(dawn(map.climbs.filter((c) => c.kind === 'chimney'))).toHaveLength(17);
    expect(dawn(map.climbs.filter((c) => c.kind === 'vine')).length).toBeGreaterThanOrEqual(10);
    expect(map.runeSpots).toHaveLength(2);
    expect(map.eggPerches).toHaveLength(2);
  });

  it('a Chimney within 25 m of every tier-2/3 Thicket and every Hawk; Vines at the Hawks and Egg Perches', () => {
    const chimneys = map.climbs.filter((c) => c.kind === 'chimney');
    const vines = map.climbs.filter((c) => c.kind === 'vine');
    const nearest = (cs: typeof chimneys, p: Vec3) => Math.min(...cs.map((c) => flat(c.bottom, p)));
    for (const t of map.thickets.filter((k) => k.tier >= 2)) expect(nearest(chimneys, t.pos)).toBeLessThanOrEqual(25);
    for (const h of map.structures.filter((s) => s.type === 'hawk')) {
      expect(nearest(chimneys, h.pos)).toBeLessThanOrEqual(25);
      expect(nearest(vines, h.pos)).toBeLessThanOrEqual(16);
    }
    for (const e of map.eggPerches) expect(nearest(vines, { ...e.pos, z: -8 })).toBeLessThanOrEqual(12);
  });
});

// --- Traversability -------------------------------------------------------------------------------------------

describe('traversal', () => {
  it('lane paths run from gate to gate on walkable ground with no step a fledgling cannot take (the rework)', () => {
    const map = REWORK;
    const index = REWORK_INDEX;
    for (const lane of map.lanes) {
      const gx = GATE_X[lane.id];
      const gz = BASE.gateZ;
      expect(lane.path[0]).toMatchObject({ x: gx, z: gz });
      expect(lane.path[lane.path.length - 1]).toMatchObject({ x: gx, z: -gz });
      const len = pathLength(lane.path);
      for (const side of [-1, 0, 1]) {
        let prev: number | null = null;
        for (let s = 0; s <= len; s += 0.5) {
          const p = pointOnPath(lane.path, s);
          const q = pointOnPath(lane.path, Math.min(len, s + 0.1));
          const d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
          // Fledglings march two wide, 1.5 m apart: check the centre line and 1 m either side.
          const x = p.x + ((q.z - p.z) / d) * side;
          const z = p.z - ((q.x - p.x) / d) * side;
          const y = standAt(index, x, z, p.y + REACH.step, 0.3);
          expect(y, `${lane.id} at ${x.toFixed(1)},${z.toFixed(1)}`).not.toBeNull();
          expect(Math.abs((y ?? 0) - p.y)).toBeLessThanOrEqual(0.05);
          if (prev !== null) expect(Math.abs((y ?? 0) - prev)).toBeLessThanOrEqual(REACH.step);
          prev = y;
        }
      }
    }
  });

  it('Updrafts run 12 m over the lanes\' corners (level over causeways) and on to the Roost hubs, clear of geometry, with stations on the line (the rework)', () => {
    const map = REWORK;
    const index = REWORK_INDEX;
    expect(map.updrafts.map((u) => u.lane).sort()).toEqual([...LANE_IDS].sort());
    const spawns = map.spawns.filter((s) => s.team === 'dawn');
    const hub = {
      x: spawns.reduce((a, s) => a + s.pos.x, 0) / spawns.length,
      y: UPDRAFT_HEIGHT + ROOST_HUB_UP,
      z: spawns.reduce((a, s) => a + s.pos.z, 0) / spawns.length - ROOST_HUB_BACK,
    };
    for (const u of map.updrafts) {
      const lane = map.lanes.find((l) => l.id === u.lane);
      // D-SYS-023: [hub, lip, …lane corners…, lip, hub]; the lip holds the hub's height ROOST_LIP out, over the Patron.
      expect(u.points.slice(2, -2)).toEqual(corners2d(lane?.path ?? []).map((p) => ({ ...p, y: p.y + UPDRAFT_HEIGHT })));
      expect(u.points[0]).toEqual(hub);
      expect(u.points[1]?.y).toBe(hub.y);
      expect(flat(u.points[0]!, u.points[1]!)).toBeCloseTo(ROOST_LIP, 6);
      // Clear over the Patron (its collider, STRUCTURE_BODY: 11 m on its plinth, 8 m round) by a rider's height.
      const patron = map.structures.find((s) => s.type === 'patron' && s.team === 'dawn')!.pos;
      for (let s = 0; s <= pathLength(u.points.slice(0, 3)); s += 0.5) {
        const p = pointOnPath(u.points, s);
        if (flat(p, patron) < 8 + 1) expect(p.y, `${u.lane} over the Patron at ${s}`).toBeGreaterThan(patron.y + 11 + 1.5);
      }
      const len = pathLength(u.points);
      for (let s = 0; s <= len; s += 0.5) {
        const p = pointOnPath(u.points, s);
        // A rider hangs below the line: keep 3 m under and 1 m over it clear, 1 m around.
        expect(columnClear(index, p.x, p.z, p.y - 3, p.y + 1, 1), `${u.lane} at ${s}`).toBe(true);
      }
      expect(u.stations).toHaveLength(7);
      for (const st of u.stations) expect(flat(pointOnPath(u.points, projectOnPath(u.points, st)), st)).toBeLessThan(1e-6);
      expect(u.stations[0]).toEqual({ x: GATE_X[u.lane], y: UPDRAFT_HEIGHT, z: BASE.gateZ });
      expect(u.stations[3]?.z).toBe(0);
      // Heron and Hawk stations sit STATION_SETBACK metres along the lane toward their own gate.
      for (const t of map.structures.filter((s) => s.team === 'dawn' && s.lane === u.lane && (s.type === 'heron' || s.type === 'hawk'))) {
        const s = projectOnPath(u.points, { ...t.pos, y: 0 });
        const along = u.stations.map((st) => projectOnPath(u.points, st));
        expect(along.some((a) => Math.abs(s - STATION_SETBACK - a) < 1e-6)).toBe(true);
      }
    }
  });

  it('structures stand on the ground with their footprint clear of prims', () => {
    const footprint: Record<string, number> = { patron: 8, shrine: 2, warden: 1, hawk: 1.5, heron: 3 };
    for (const s of map.structures) {
      expect(ground(s.pos.x, s.pos.z, s.pos.y + 0.5), `${s.type} ${vk(s.pos)}`).toBe(s.pos.y);
      const rad = footprint[s.type] ?? 1;
      for (const [k, angle] of [0, 1, 2, 3, 4, 5, 6, 7].flatMap((a) => [[1, a], [0.5, a]] as const)) {
        const x = s.pos.x + Math.cos((angle * Math.PI) / 4) * rad * k;
        const z = s.pos.z + Math.sin((angle * Math.PI) / 4) * rad * k;
        expect(columnClear(index, x, z, s.pos.y + 0.05, s.pos.y + 3), `${s.type} ${vk(s.pos)}`).toBe(true);
      }
    }
  });

  // A unit that walks under a tower or its plinth stalls there, out of reach of the tower it wants (the ring's seed-4
  // Scrappers under a Warden). Nowhere a unit fits under a structure, half a metre in from its rim, is there ground
  // more than a step below its base. Layers further down (cellars, the ring's deep lines) are rooms under solid ground.
  it('leaves no walkable gap under any structure or its plinth', () => {
    const DEPTH = 12;
    for (const s of map.structures) {
      const rim = STRUCTURE_RADIUS[s.type] - 0.5;
      for (let r = 0; r <= rim; r += 0.25) {
        for (let k = 0; k < 16; k++) {
          const x = s.pos.x + Math.cos((k * Math.PI) / 8) * r;
          const z = s.pos.z + Math.sin((k * Math.PI) / 8) * r;
          const under = surfacesAt(index, x, z).filter((y) => y < s.pos.y - REACH.step && y > s.pos.y - DEPTH);
          expect(under, `${s.team} ${s.type} ${vk(s.pos)} at ${x.toFixed(1)},${z.toFixed(1)}`).toEqual([]);
        }
      }
    }
  });

  it('every ledge is within mantle reach, with room on top', () => {
    expect(map.ledges.length).toBeGreaterThan(50);
    for (const l of map.ledges) {
      expect(Math.hypot(l.out.x, l.out.z)).toBeCloseTo(1, 6);
      expect(l.a.y).toBe(l.b.y);
      const m = { x: (l.a.x + l.b.x) / 2, z: (l.a.z + l.b.z) / 2 };
      const top = standAt(index, m.x + l.out.x * 0.6, m.z + l.out.z * 0.6, l.a.y + 0.01);
      const front = standAt(index, m.x - l.out.x * 0.6, m.z - l.out.z * 0.6, l.a.y - REACH.mantleMin);
      expect(top).toBe(l.a.y);
      const rise = l.a.y - (front ?? -Infinity);
      expect(rise).toBeGreaterThanOrEqual(REACH.mantleMin);
      expect(rise).toBeLessThanOrEqual(REACH.mantleMax);
    }
  });

  it('every ramp but the gable roofs is walkable (≤ 45°)', () => {
    const ramps = map.prims.filter((p) => p.shape === 'ramp' && p.material !== 'roof');
    expect(ramps.length).toBeGreaterThan(10);
    for (const p of ramps) {
      if (p.shape !== 'ramp') continue;
      expect(Math.atan2(p.size.y, p.size.z) * (180 / Math.PI), JSON.stringify(p.centre)).toBeLessThanOrEqual(REACH.maxSlopeDeg);
    }
  });

  it('no open ground wider than 25 m without hard cover, outside the market squares and the Hollow (GDD §6.5)', () => {
    // Proxy: every walkable ground point on a 4 m grid (Dawn half; Dusk mirrors it) is within 12.5 m of a solid prim
    // that stands at least 1 m above that ground.
    const cover = map.prims.filter((p) => p.solid && primTop(p) - primBottom(p) >= 1);
    const bare: string[] = [];
    for (let x = -128; x <= 128; x += 4) {
      for (let z = -148; z <= 0; z += 4) {
        if (Math.abs(x) < 24 && Math.abs(z) < 24) continue;
        if (map.structures.some((s) => s.type === 'hawk' && s.lane === 'riverbank' && flat(s.pos, { x, y: 0, z }) < 16)) continue;
        const y = ground(x, z);
        if (y === null) continue;
        const covered = cover.some((p) => primBottom(p) <= y + 0.5 && primTop(p) >= y + 1 && inFootprint(p, x, z, 12.5));
        if (!covered) bare.push(`${x},${z}`);
      }
    }
    expect(bare).toEqual([]);
  });

  it('climbs rise within the GDD §3.8 heights, with a clear shaft and a roof to land on', () => {
    for (const c of map.climbs) {
      const rise = c.top.y - c.bottom.y;
      if (c.kind === 'chimney') {
        // GDD §3.8 says 8–14 m. The rework's Chimneys onto its 4.5–7 m sheds and terraces rise from 3.5 m: a stopgap
        // until the verticality pass (D-LEVEL-016).
        expect(rise).toBeGreaterThanOrEqual(3.5);
        expect(rise).toBeLessThanOrEqual(14);
        expect(c.out).toEqual({ x: 0, y: 0, z: 0 });
      } else {
        // Ladders climb one storey or more (GDD §6.8); Vines 5–12 m (§3.8).
        expect(rise).toBeGreaterThanOrEqual(c.kind === 'ladder' ? 3.5 : 5);
        expect(rise).toBeLessThanOrEqual(12);
        expect(Math.hypot(c.out.x, c.out.z)).toBeCloseTo(1, 6);
      }
      expect(ground(c.bottom.x, c.bottom.z, c.bottom.y + 0.5), vk(c.bottom)).toBe(c.bottom.y);
      expect(columnClear(index, c.bottom.x, c.bottom.z, c.bottom.y + 0.05, c.top.y, c.kind === 'chimney' ? 1 : 0.3), `${c.kind} ${vk(c.bottom)}`).toBe(true);
    }
  });
});

// --- Nav graph -----------------------------------------------------------------------------------------------

/** Links out of each node (and into it, for reverse searches). */
const outLinks = map.nav.nodes.map(() => [] as (typeof map.nav.links)[number][]);
const inLinks = map.nav.nodes.map(() => [] as (typeof map.nav.links)[number][]);
for (const l of map.nav.links) {
  outLinks[l.from]?.push(l);
  inLinks[l.to]?.push(l);
}

function reach(start: number, kinds: ReadonlySet<NavLinkKind> | null, reverse = false): Set<number> {
  const seen = new Set([start]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i] ?? -1;
    for (const l of (reverse ? inLinks : outLinks)[at] ?? []) {
      const to = reverse ? l.from : l.to;
      if (seen.has(to) || (kinds && !kinds.has(l.kind))) continue;
      seen.add(to);
      queue.push(to);
    }
  }
  return seen;
}

function nodeNear(p: Vec3, maxFlat = 3, maxRise = 1): number {
  let best = -1;
  let bestD = Infinity;
  map.nav.nodes.forEach((n, i) => {
    const d = flat(n, p);
    if (d <= maxFlat && Math.abs(n.y - p.y) <= maxRise && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

describe('nav graph', () => {
  const { nodes, links } = map.nav;

  it('is well formed', () => {
    expect(nodes.length).toBeGreaterThan(200);
    for (const l of links) {
      expect(nodes[l.from]).toBeDefined();
      expect(nodes[l.to]).toBeDefined();
      expect(l.from).not.toBe(l.to);
    }
    const kinds = new Set(links.map((l) => l.kind));
    // Chimney links where the map has chimneys (the ring has none).
    const chimneys = map.climbs.some((c) => c.kind === 'chimney');
    for (const k of ['walk', 'drop', 'mantle', 'jump', ...(chimneys ? ['chimney'] as const : []), 'vine', 'updraft'] as const) expect(kinds.has(k), k).toBe(true);
    const pair = new Set(links.map((l) => `${l.from}>${l.to}>${l.kind}`));
    // Walking is two-way; a Bough Spring's launch is a one-way walk link (GDD §6.7).
    for (const l of links.filter((k) => k.kind === 'walk' && k.spring === undefined)) expect(pair.has(`${l.to}>${l.from}>walk`)).toBe(true);
    expect(map.nav.nodeRoom).toHaveLength(nodes.length);
  });

  it('every node is reachable from both spawns and back', () => {
    for (const team of ['dawn', 'dusk'] as const) {
      const spawn = map.spawns.find((s) => s.team === team);
      const start = spawn ? nodeNear(spawn.pos) : -1;
      expect(start).toBeGreaterThanOrEqual(0);
      expect(reach(start, null).size).toBe(nodes.length);
      expect(reach(start, null, true).size).toBe(nodes.length);
    }
  });

  it('every named point has a node', () => {
    const named: Vec3[] = [
      ...map.spawns, ...map.shops, ...map.structures, ...map.thickets, ...map.nests, ...map.runeSpots, ...map.eggPerches,
      ...map.botSpots, ...(map.interactables ?? []),
    ].map((a) => a.pos);
    for (const s of map.springs ?? []) named.push(s.pad, s.land);
    if (map.hollow) named.push(map.hollow.centre);
    for (const p of named) expect(nodeNear(p), vk(p)).toBeGreaterThanOrEqual(0);
  });

  it('links every climb and Updraft station', () => {
    for (const c of map.climbs) {
      const bottom = nodeNear(c.bottom);
      // Ladders are vine links for bots (GDD §6.7).
      const kind = c.kind === 'ladder' ? 'vine' : c.kind;
      expect(links.some((l) => l.from === bottom && l.kind === kind && (nodes[l.to]?.y ?? 0) > c.bottom.y + 2), vk(c.bottom)).toBe(true);
    }
    for (const u of map.updrafts) {
      for (const st of u.stations) {
        const i = nodes.findIndex((n) => flat(n, st) < 1e-6 && n.y === st.y);
        expect(i).toBeGreaterThanOrEqual(0);
        // Mounted from the ground under it (the rework's is at 0; the ring's lanes run at 6 to 17 m).
        expect(links.some((l) => l.to === i && l.kind === 'updraft' && nodes[l.from] !== undefined && flat(nodes[l.from]!, st) <= 2.5 && nodes[l.from]!.y < st.y)).toBe(true);
      }
    }
  });

  it('the Egg carrier (no mantle, climb or ride) can walk between the Egg Perches both ways', () => {
    const walkOnly = new Set<NavLinkKind>(['walk']);
    const [a, b] = map.eggPerches.map((e) => nodeNear(e.pos));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(reach(a ?? -1, walkOnly).has(b ?? -1)).toBe(true);
    expect(reach(b ?? -1, walkOnly).has(a ?? -1)).toBe(true);
  });
});

describe('helpers', () => {
  it('wrapAngle stays in (−π, π]', () => {
    expect(wrapAngle(Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(-Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(-0.5)).toBeCloseTo(-0.5, 12);
  });
});
