import { describe, expect, it } from 'vitest';
import type { BlockoutPrim, Vec3 } from '../../core/contracts';
import { classifyLink, pathLength, pointOnPath } from './build';
import { BUILT, footprint, RING_BASE, RING_LANE, RING_R, RING_Y, STEP_UPS } from './data/ring';
import { DISTRICT_Y, DISTRICTS, solidsOf, type Rect4 } from './data/ring-districts';
import { HALL, LANE_CUT, SHALLOW, STAIR_HOUSES, STAIRS_DOWN, WALK_IN } from './data/ring-middle';
import { REACH } from './data/traversal';
import { AIR, UPDRAFT } from '../../data/movement';
import { STRUCTURE_BODY, STRUCTURE_RADIUS, UPDRAFT_CLAIM, WAVES } from '../../data/world';
import { columnClear, indexPrims, standAt } from './geometry';
import { loadRing } from './index';

// D-LEVEL-017: the ring, phase 1 (the skeleton). The default map, but these tests load it directly so they hold whatever
// PERCH_MAP says.
const map = loadRing();
// The skeleton's ground: every prim but the districts' halls and masses.
const DISTRICT_PRIMS = new Set(BUILT.flatMap((d) => [...d.part.prims, ...(d.part.fabric ?? [])]));
const index = indexPrims(map.prims.filter((p) => !DISTRICT_PRIMS.has(p)));
const r1 = (a: number) => Math.round(a * 10) / 10 || 0;
const pt = (p: Vec3) => `${r1(p.x)},${r1(p.y)},${r1(p.z)}`;
const turned = (p: Vec3): Vec3 => ({ x: -p.x, y: p.y, z: -p.z });
/** A prim's footprint as a string: boxes look the same turned half a turn; a ramp's rise turns with it. */
function primKey(p: BlockoutPrim, turn: boolean): string {
  const c = turn ? turned(p.centre) : p.centre;
  if (p.shape === 'cylinder') return `c|${p.material}|${pt(c)}|${r1(p.radius)}|${r1(p.height)}`;
  const yaw = p.yaw + (turn ? Math.PI : 0);
  const dir = p.shape === 'ramp' ? `${r1(Math.sin(yaw))},${r1(Math.cos(yaw))}` : `${r1(Math.abs(Math.sin(yaw)))}`;
  return `${p.shape}|${p.material}|${pt(c)}|${pt(p.size)}|${dir}`;
}
const ground = (x: number, z: number, top = RING_Y.base + 1) => standAt(index, x, z, top);
const lane = (id: string) => map.lanes.find((l) => l.id === id)!;

describe('the ring (D-LEVEL-017, phase 1)', () => {
  it('is point-symmetric outside its districts: every prim, anchor and lane has its twin half a turn about the centre', () => {
    const own = new Set(BUILT.flatMap((d) => [...d.part.prims, ...(d.part.fabric ?? [])]).map((p) => primKey(p, false)));
    const skeleton = map.prims.filter((p) => !own.has(primKey(p, false)));
    const keys = skeleton.map((p) => primKey(p, false)).sort();
    expect(skeleton.map((p) => primKey(p, true)).sort()).toEqual(keys);
    const anchors = (list: readonly { pos: Vec3; team: string }[]) => list.map((a) => `${a.team}|${pt(a.pos)}`).sort();
    const swapped = (list: readonly { pos: Vec3; team: string }[]) =>
      list.map((a) => `${a.team === 'dawn' ? 'dusk' : a.team === 'dusk' ? 'dawn' : a.team}|${pt(turned(a.pos))}`).sort();
    const shops = map.shops.filter((s) => s.kind === 'roost' || s.neutral);
    for (const list of [map.spawns, shops, map.structures]) expect(swapped(list)).toEqual(anchors(list));
    // Turned, each side lane lands on the other (each flock's left lane is the other's right).
    const twin = (id: string) => (id === 'hedgerow' ? 'pinewood' : id === 'pinewood' ? 'hedgerow' : id);
    for (const l of map.lanes) expect(l.path.map((p) => pt(turned(p))).reverse()).toEqual(lane(twin(l.id)).path.map(pt));
  });

  it('is round: every nav node lies inside the 245 m circle', () => {
    expect(Math.max(...map.nav.nodes.map((n) => Math.hypot(n.x, n.z)))).toBeLessThan(RING_R);
  });

  it('puts the bases at z = ±220, 35 m off the mid axis, on +17 terraces', () => {
    const patron = (team: string) => map.structures.find((s) => s.type === 'patron' && s.team === team)!.pos;
    expect(patron('dawn')).toEqual({ x: RING_BASE.x, y: RING_Y.base, z: -220 });
    expect(patron('dusk')).toEqual({ x: -RING_BASE.x, y: RING_Y.base, z: 220 });
    for (const s of map.spawns) expect(ground(s.pos.x, s.pos.z)).toBe(RING_Y.base);
  });

  it('terraces the ground at the brief\'s heights (13.3): plateau +10, lowlands +6, flanks +7.8, arm +0.5, crossing +3.5', () => {
    expect(ground(-60, -130)).toBe(RING_Y.plateau);
    expect(ground(210, -60)).toBe(RING_Y.low);
    expect(ground(-180, -60)).toBe(RING_Y.low);
    expect(ground(215, -15, RING_Y.crossing + 1)).toBe(RING_Y.crossing);
    expect(ground(120, -30)).toBeCloseTo(RING_Y.flank, 6);
    expect(ground(-120, 30)).toBeCloseTo(RING_Y.flank, 6);
    expect(ground(110, 1, RING_Y.arm + 1)).toBe(RING_Y.arm);
    expect(ground(160, 5)).toBe(RING_Y.plaza);
    expect(ground(0, -10, RING_Y.hall + 1)).toBe(RING_Y.hall);
    expect(ground(0, 0, RING_Y.floor + 1)).toBe(RING_Y.floor);
    expect(ground(108, 4, RING_Y.perch + 1)).toBe(RING_Y.perch);
    expect(ground(60, -40)).toBe(RING_Y.plateau);
  });

  it('gives the lanes their widths (mid 19 m, sides 13 m), joins each through z = 0 and keeps them walkable at 5 to 9°, the base step-ups at 36° at most', () => {
    expect(lane('riverbank').halfWidth * 2).toBe(19);
    expect(lane('hedgerow').halfWidth * 2).toBe(13);
    expect(lane('pinewood').halfWidth).toBe(RING_LANE.side);
    for (const l of map.lanes) {
      const len = pathLength(l.path);
      const ys: number[] = [];
      for (let s = 0; s <= len; s += 1) {
        const p = pointOnPath(l.path, s);
        // Read under the path, not on the hall roof or the crossing walkway over it.
        ys.push(ground(p.x, p.z, p.y + 1) ?? Number.NaN);
      }
      // Each base's step-ups (D-LEVEL-028) ramp the lane 7 m up to its gate at 31 to 34°, within the 36° stair cap.
      const near = (s: number, m: number) => { const p = pointOnPath(l.path, s); return STEP_UPS.some(({ r }) => [p, { x: -p.x, z: -p.z }].some((q) => q.x > r.x0 - m && q.x < r.x1 + m && q.z > r.z0 - m && q.z < r.z1 + m)); };
      const steps = ys.slice(1).map((y, i) => Math.abs(y - ys[i]!));
      expect(Math.max(...steps.filter((_, i) => !near(i, 1))), l.id).toBeLessThanOrEqual(REACH.step);
      // The hall's cut (|z| 24 to 36, review 1) ramps the mid lane down 3.5 m at about 16°; elsewhere 9° at most.
      const cut = (s: number) => { const p = pointOnPath(l.path, s); return Math.abs(p.x) <= LANE_CUT.x1 && Math.abs(p.z) >= HALL.lane - 5 && Math.abs(p.z) <= HALL.cut + 5; };
      const grades = ys.slice(5).map((y, i) => (Math.atan(Math.abs(y - ys[i]!) / 5) * 180) / Math.PI);
      expect(Math.max(...grades.filter((_, i) => !cut(i) && !near(i, 6))), l.id).toBeLessThanOrEqual(9);
      expect(Math.max(...grades.filter((_, i) => !near(i, 6))), l.id).toBeLessThanOrEqual(17);
      expect(Math.max(...grades), l.id).toBeLessThanOrEqual(36);
    }
  });

  it('keeps travel near the reference: side lanes about 1.5 times the mid lane, the mid lane an S', () => {
    const mid = pathLength(lane('riverbank').path);
    expect(mid).toBeGreaterThan(400);
    expect(mid).toBeLessThan(440);
    for (const id of ['hedgerow', 'pinewood']) expect(pathLength(lane(id).path) / mid).toBeGreaterThan(1.45);
    const xs = lane('riverbank').path.map((p) => p.x);
    expect(Math.min(...xs)).toBe(-RING_BASE.x);
    expect(Math.max(...xs)).toBe(RING_BASE.x);
  });

  it('puts each flock\'s left Hawk at its lane\'s widest point, the right one further in, and kinks the mid Heron left', () => {
    for (const team of ['dawn', 'dusk'] as const) {
      const hawks = map.structures.filter((s) => s.team === team && s.type === 'hawk' && s.lane !== 'riverbank');
      const [outer, inner] = [...hawks].sort((a, b) => Math.abs(b.pos.x) - Math.abs(a.pos.x));
      const widest = Math.max(...lane(outer!.lane!).path.map((p) => Math.abs(p.x)));
      expect(widest - Math.abs(outer!.pos.x), team).toBeLessThan(1);
      expect(Math.abs(outer!.pos.x) - Math.abs(inner!.pos.x), team).toBeGreaterThan(20);
      const heron = map.structures.find((s) => s.team === team && s.type === 'heron' && s.lane === 'riverbank')!;
      expect(Math.sign(heron.pos.x)).toBe(Math.sign(outer!.pos.x));
    }
  });

  it('has every spawn, tower, shop, camp, rune and perch on the nav graph (kept only if reached from Dawn\'s spawn and back)', () => {
    const anchors = [...map.spawns, ...map.structures, ...map.shops, ...map.runeSpots, ...map.eggPerches, ...map.thickets];
    const far = anchors.filter((a) => !map.nav.nodes.some((n) => Math.hypot(n.x - a.pos.x, n.y - a.pos.y, n.z - a.pos.z) < 3));
    expect(far.map((a) => pt(a.pos))).toEqual([]);
  });

  it('stands the Granary\'s yard camp 12 m clear of g2, in sight of every node in farm range (review 2 #1, D-LEVEL-027)', () => {
    const all = indexPrims(map.prims);
    const g2 = DISTRICTS[1]!.bl.find((b) => b.id === 'g2')!.r;
    const camp = map.thickets.find((t) => t.pos.x < -158 && t.pos.x > -166 && t.pos.z > 121 && t.pos.z < 129)!;
    expect(camp).toBeDefined();
    const { x, y, z } = camp.pos;
    expect(Math.hypot(Math.max(g2[0] - x, 0, x - g2[1]), Math.max(g2[2] - z, 0, z - g2[3]))).toBeGreaterThanOrEqual(12);
    const seen = (n: Vec3) => {
      const k = Math.ceil(Math.hypot(n.x - x, n.z - z) / 0.25);
      for (let i = 1; i < k; i++) {
        const t = i / k;
        const h = n.y + (y - n.y) * t + 1.2;
        if (!columnClear(all, n.x + (x - n.x) * t, n.z + (z - n.z) * t, h, h + 0.05)) return false;
      }
      return true;
    };
    const near = map.nav.nodes.filter((n) => Math.hypot(n.x - x, n.z - z) <= 12 && Math.abs(n.y - y) < 2.5);
    expect(near.length).toBeGreaterThan(4);
    expect(near.filter((n) => !seen(n)).map(pt)).toEqual([]);
  });

  it('holds every district sightline to 45 m at eye height on the built map, through doors and gaps alike (review 2 #7)', () => {
    // Sight stops at anything solid that blocks it, canvas screens and ivy curtains included (heroes walk through them).
    // From every open 2 m cell well inside a district, 72 headings at 1 m over the floor (under the window sills).
    const sight = indexPrims(map.prims.filter((p) => p.solid && p.blocks !== 'movement').map((p) => ({ ...p, blocks: undefined })));
    const [S, EYE] = [0.5, DISTRICT_Y + 1];
    const blocked = new Map<string, boolean>();
    const bl = (x: number, z: number) => {
      const [i, j] = [Math.round(x / S), Math.round(z / S)];
      const k = `${i},${j}`;
      if (!blocked.has(k)) blocked.set(k, !columnClear(sight, i * S, j * S, EYE, EYE + 0.05));
      return blocked.get(k)!;
    };
    const long: string[] = [];
    for (const d of DISTRICTS) {
      const inFoot = footprint(d.seed);
      const on = (x: number, z: number) => inFoot(Math.round(x / 2) * 2, Math.round(z / 2) * 2);
      const deep = (x: number, z: number) => on(x, z) && on(x + 2, z) && on(x - 2, z) && on(x, z + 2) && on(x, z - 2);
      const lo = -2 * Math.floor(RING_R / 2);
      for (let cx = lo; cx <= -lo; cx += 2) {
        for (let cz = lo; cz <= -lo; cz += 2) {
          if (!deep(cx, cz) || bl(cx, cz) || standAt(index, cx, cz, DISTRICT_Y + 0.5) !== DISTRICT_Y) continue;
          for (let h = 0; h < 72; h++) {
            const [dx, dz] = [Math.cos((h * Math.PI) / 36), Math.sin((h * Math.PI) / 36)];
            let t = 0;
            while (t <= 45 && !bl(cx + dx * (t + S), cz + dz * (t + S)) && deep(cx + dx * (t + S), cz + dz * (t + S))) t += S;
            if (t > 45) long.push(`${d.id} ${cx},${cz} heading ${h * 5}`);
          }
        }
      }
    }
    expect(long).toEqual([]);
  }, 60_000);

  it('lands no cable dismount inside a structure: stations and ends (drop or jump), fledgling drops 1 m clear (Wardens 4 m) (D-LEVEL-027)', () => {
    const all = indexPrims(map.prims);
    const structures = map.structures.map((q) => ({
      name: `${q.team} ${q.type} ${pt(q.pos)}`, type: q.type, x: q.pos.x, z: q.pos.z, lo: q.pos.y - 1, hi: q.pos.y + STRUCTURE_BODY[q.type].height + 0.5,
      r: STRUCTURE_RADIUS[q.type] + 0.5,
    }));
    /** Structures whose collision (grown by `margin`) holds the point. */
    const inside = (x: number, y: number, z: number, only?: readonly string[], margin = 0) => structures
      .filter((q) => (!only || only.includes(q.type)) && Math.hypot(x - q.x, z - q.z) < q.r + margin && y > q.lo && y < q.hi).map((q) => q.name);
    const bad: string[] = [];
    for (const u of map.updrafts) {
      const pts = u.points;
      const seg = (p: Vec3) => {
        let best = Infinity;
        let out = { ux: 0, uz: 0 };
        for (let i = 0; i + 1 < pts.length; i++) {
          const a = pts[i]!;
          const b = pts[i + 1]!;
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          const ux = (b.x - a.x) / len;
          const uz = (b.z - a.z) / len;
          const t = Math.max(0, Math.min(len, (p.x - a.x) * ux + (p.z - a.z) * uz));
          const d = Math.hypot(a.x + ux * t - p.x, a.z + uz * t - p.z);
          if (d < best) { best = d; out = { ux, uz }; }
        }
        return out;
      };
      // A jump off (GDD §3.7: dismountKeep of the ride velocity, dismountUp up), flown to the ground.
      const jump = (p: Vec3, ux: number, uz: number): Vec3 | null => {
        const v = UPDRAFT_CLAIM.rideSpeed[u.lane] * UPDRAFT.dismountKeep;
        let [x, y, z, vy] = [p.x, p.y, p.z, UPDRAFT.dismountUp];
        for (let k = 0; k < 500; k++) {
          x += ux * v * 0.02;
          z += uz * v * 0.02;
          vy -= AIR.gravity * 0.02;
          y += vy * 0.02;
          const g = standAt(all, x, z, y + 0.3);
          if (vy < 0 && g !== null && y <= g) return { x, y: g, z };
        }
        return null;
      };
      const dismounts: [string, Vec3, number[]][] = [
        ...u.stations.map((st): [string, Vec3, number[]] => ['station', st, [1, -1]]),
        // At an end, only the ride that arrives there gets off.
        ['end', pts[0]!, [-1]], ['end', pts[pts.length - 1]!, [1]],
      ];
      for (const [kind, p, dirs] of dismounts) {
        const { ux, uz } = seg(p);
        const drop = standAt(all, p.x, p.z, p.y - 0.5);
        const lands = [...(drop === null ? [] : [{ x: p.x, y: drop, z: p.z }]), ...dirs.map((d) => jump(p, ux * d, uz * d))];
        for (const l of lands) if (l) for (const n of inside(l.x, l.y, l.z)) bad.push(`${u.lane} ${kind} ${pt(p)} lands in ${n}`);
      }
      // Fledglings drop straight down from anywhere a front leaves them on the lane's stretch of cable (they board on the
      // lane, past the Patron), either file: never within 1 m of a structure, 4 m of a Warden or Shrine (a knock, a drift).
      const lane = map.lanes.find((l) => l.id === u.lane)!.path;
      const near = (q: Vec3) => pts.reduce((best, p, k) => (Math.hypot(p.x - q.x, p.z - q.z) < Math.hypot(pts[best]!.x - q.x, pts[best]!.z - q.z) ? k : best), 0);
      const [i0, i1] = [near(lane[0]!), near(lane[lane.length - 1]!)].sort((a, b) => a - b) as [number, number];
      for (let i = i0; i < i1; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        for (let t = 0; t <= len; t += 0.5) {
          const x = a.x + ((b.x - a.x) * t) / len;
          const z = a.z + ((b.z - a.z) * t) / len;
          const y = a.y + ((b.y - a.y) * t) / len;
          for (const side of [-1, 1].map((k) => (k * WAVES.gap) / 2)) {
            const fx = x - ((b.z - a.z) / len) * side;
            const fz = z + ((b.x - a.x) / len) * side;
            const g = standAt(all, fx, fz, y);
            if (g !== null) for (const n of [...inside(fx, g, fz, ['warden', 'shrine'], 4), ...inside(fx, g, fz, ['heron', 'hawk', 'patron'], 1)]) bad.push(`${u.lane} fledgling drop ${r1(fx)},${r1(fz)} lands in ${n}`);
          }
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('puts every base objective ahead of each lane\'s end, so fledglings close in from the gate', () => {
    for (const l of map.lanes) {
      for (const [end, prev] of [[l.path[0]!, l.path[1]!], [l.path.at(-1)!, l.path.at(-2)!]] as const) {
        const team = end.z < 0 ? 'dawn' : 'dusk';
        for (const s of map.structures.filter((t) => t.team === team && (t.type === 'shrine' || t.type === 'patron'))) {
          expect((s.pos.x - end.x) * (end.x - prev.x) + (s.pos.z - end.z) * (end.z - prev.z), `${l.id} ${s.type} ${pt(s.pos)}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('pairs the districts diagonally: A and B (plain), C and D (rich) match in camps by tier, vault kits, crates, heals and stalls', () => {
    const tally = (i: number) => {
      const { part: p, plan } = BUILT[i]!;
      return {
        camps: [1, 2, 3].map((t) => p.thickets.filter((c) => c.tier === t).length), vaults: plan.vaults.length,
        crates: p.nests.length, berries: (p.interactables ?? []).filter((b) => b.kind === 'berry').length, stalls: BUILT[i]!.shops.length,
        // The plans' safe-farm camps (#37) carry their tag (D-LEVEL-027).
        safe: p.thickets.filter((c) => c.safe).length,
      };
    };
    expect(DISTRICTS.map((d) => d.kit)).toEqual(['plain', 'plain', 'rich', 'rich']);
    expect(tally(0)).toEqual(tally(1));
    expect(tally(2)).toEqual(tally(3));
    // The band owns the weak camps (D-LEVEL-024).
    for (const i of [0, 2]) expect(tally(i).camps[0]).toBe(0);
    // 120 each in the plans, less six each for the cellars (D-LEVEL-027).
    expect(tally(0).crates).toBe(114);
    for (const i of [0, 2]) expect(tally(i).safe).toBe(3);
    expect(tally(2).crates).toBe(114);
    for (const team of ['dawn', 'dusk']) expect(DISTRICTS.filter((d) => d.team === team).map((d) => d.kit).sort()).toEqual(['plain', 'rich']);
  });

  /** Each district's ground (2 m cells of its footprint) and the district checks (D-LEVEL-025, the planners' checks). */
  const cellsOf = (seed: readonly [number, number]) => {
    const inFoot = footprint(seed);
    const out: [number, number][] = [];
    const lo = -2 * Math.floor(RING_R / 2);
    for (let x = lo; x <= -lo; x += 2) for (let z = lo; z <= -lo; z += 2) if (inFoot(x, z)) out.push([x, z]);
    return out;
  };
  const GROUND = DISTRICTS.map((d) => cellsOf(d.seed));
  const area = ([x0, x1, z0, z1]: Rect4) => (x1 - x0) * (z1 - z0);
  const ovl = (a: Rect4, b: Rect4) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[2], b[2]));
  const turn = ([x0, x1, z0, z1]: Rect4): Rect4 => [-x1, -x0, -z1, -z0];
  const both = (rs: readonly Rect4[]) => [...rs, ...rs.map(turn)];
  const box = (r: { x0: number; x1: number; z0: number; z1: number }): Rect4 => [r.x0, r.x1, r.z0, r.z1];
  const HOUSES = both([WALK_IN.house, WALK_IN.hall, STAIR_HOUSES.main.house, STAIR_HOUSES.den.house].map(box));
  const PASSAGES = both(SHALLOW.map(({ r }) => box(r)));

  it('roofs half the walkable floor or more in every district (ground, upper floors and walkable roofs)', () => {
    for (const [i, d] of DISTRICTS.entries()) {
      const g = GROUND[i]!.length * 4;
      const covered = d.bl.reduce((s, b) => s + area(b.r), 0);
      const upper = d.bl.reduce((s, b) => s + area(b.r) * (b.floors.length - 1), 0);
      const roofs = d.bl.reduce((s, b) => s + (b.roof === 'flat' ? area(b.r) : 0), 0);
      expect((covered + upper) / (g + upper + roofs), d.id).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('keeps every off-lane sightline in the districts to 45 m (rays from every free cell, every 5°)', () => {
    for (const [i, d] of DISTRICTS.entries()) {
      const S = 0.5;
      const key = (x: number, z: number) => `${Math.round(x / S)},${Math.round(z / S)}`;
      const blocked = new Set<string>();
      const mark = ([x0, x1, z0, z1]: Rect4) => { for (let x = x0; x <= x1; x += S) for (let z = z0; z <= z1; z += S) blocked.add(key(x, z)); };
      solidsOf(d).filter((_, k) => k >= d.bl.length || d.bl[k]!.roof !== 'open').forEach(mark);
      [...HOUSES, ...PASSAGES].forEach(mark);
      const cells = new Set(GROUND[i]!.map(([x, z]) => `${x / 2},${z / 2}`));
      const on = (x: number, z: number) => cells.has(`${Math.round(x / 2)},${Math.round(z / 2)}`);
      // Rays ignore the 2 m sliver at the footprint's edge (as the planners' check): a cell counts with its 4 neighbours.
      const deep = (x: number, z: number) => on(x, z) && on(x + 2, z) && on(x - 2, z) && on(x, z + 2) && on(x, z - 2);
      let best = 0;
      let at: number[] = [];
      for (const [cx, cz] of GROUND[i]!) {
        if (blocked.has(key(cx, cz)) || !deep(cx, cz)) continue;
        for (let h = 0; h < 72; h++) {
          const dx = Math.cos((h * Math.PI) / 36);
          const dz = Math.sin((h * Math.PI) / 36);
          let t = 0;
          while (t < 200 && !blocked.has(key(cx + dx * (t + S), cz + dz * (t + S))) && deep(cx + dx * (t + S), cz + dz * (t + S))) t += S;
          if (t > best) { best = t; at = [cx, cz, h * 5]; }
        }
      }
      expect(best, `${d.id} ${JSON.stringify(at)}`).toBeLessThanOrEqual(45);
    }
  }, 120_000);

  it('puts every flat district roof on the nav graph: each has a way up and down (review 2 #3)', () => {
    const off = DISTRICTS.flatMap((d) => d.bl.filter((b) => b.roof === 'flat').filter(({ r: [x0, x1, z0, z1], top }) =>
      !map.nav.nodes.some((n) => n.x > x0 && n.x < x1 && n.z > z0 && n.z < z1 && Math.abs(n.y - top) < 0.5)).map((b) => b.id));
    expect(off).toEqual([]);
  });

  it('opens every district door onto floor both sides: a walk through it, no stair within 1.5 m inside (review 2 #2)', () => {
    const all = indexPrims(map.prims);
    const ids = new Set(DISTRICTS.flatMap((d) => [...d.bl.map((b) => b.id), ...d.hides.map((_, k) => `${d.id}-hide-${k}`)]));
    const rooms = map.rooms ?? [];
    const buildings = map.buildings ?? [];
    // Stairs (square-on wood or stone ramps; not roofs or the terrain's slopes) as [x0, x1, z0, z1, y0, y1].
    const stairs = map.prims.filter((p) => p.shape === 'ramp' && (p.material === 'wood' || p.material === 'stone') && Math.abs(Math.sin(2 * p.yaw)) < 1e-6).map((p) => {
      const q = p as Extract<BlockoutPrim, { shape: 'ramp' }>;
      const [sx, sz] = Math.abs(Math.sin(q.yaw)) > 0.5 ? [q.size.z, q.size.x] : [q.size.x, q.size.z];
      return [q.centre.x - sx / 2, q.centre.x + sx / 2, q.centre.z - sz / 2, q.centre.z + sz / 2, q.centre.y - q.size.y / 2, q.centre.y + q.size.y / 2];
    });
    const bad: string[] = [];
    let doors = 0;
    for (const o of map.openings ?? []) {
      const room = rooms[o.rooms[0]];
      if (!(o.kind === 'door' || o.kind === 'arch') || !o.passable || o.rooms[1] !== -1 || room?.storey !== 0) continue;
      const b = buildings[room.building];
      if (!b || !ids.has(b.id)) continue;
      doors++;
      const y = room.volume.centre.y - room.volume.size.y / 2;
      // Outward normal (sin yaw, cos yaw); the wall is 0.5 m thick.
      const nx = Math.round(Math.sin(o.yaw));
      const nz = Math.round(Math.cos(o.yaw));
      const at = (d: number): Vec3 => ({ x: o.centre.x + nx * d, y, z: o.centre.z + nz * d });
      const name = `${b.id} ${pt(o.centre)}`;
      if (classifyLink(all, at(-1.5), at(1.75)) !== 'walk' || classifyLink(all, at(1.75), at(-1.5)) !== 'walk') bad.push(`${name}: no walk through`);
      // In front of the door, inside: its width and 0.5 m either side, 1.5 m deep from the wall's inner face.
      const half = o.width / 2 + 0.5;
      const [p, q] = [at(-0.25), at(-1.75)];
      const box = [Math.min(p.x, q.x) - Math.abs(nz) * half, Math.max(p.x, q.x) + Math.abs(nz) * half, Math.min(p.z, q.z) - Math.abs(nx) * half, Math.max(p.z, q.z) + Math.abs(nx) * half];
      if (stairs.some((r) => r[0]! < box[1]! && r[1]! > box[0]! && r[2]! < box[3]! && r[3]! > box[2]! && r[4]! < y + 3 && r[5]! > y + 0.1)) bad.push(`${name}: stair inside`);
    }
    expect(doors).toBeGreaterThan(200);
    expect(bad).toEqual([]);
  });

  it('stands every district building on its ground, apart, off the passages and the middle\'s houses, with a door or a job', () => {
    for (const [i, d] of DISTRICTS.entries()) {
      const cells = new Set(GROUND[i]!.map(([x, z]) => `${x / 2},${z / 2}`));
      for (const [k, b] of d.bl.entries()) {
        let n = 0;
        let off = 0;
        for (let x = b.r[0] + 1; x < b.r[1]; x += 2) for (let z = b.r[2] + 1; z < b.r[3]; z += 2) {
          n++;
          // A stair down's well is the building's own (D-LEVEL-026), not missing ground.
          if (!cells.has(`${Math.round(x / 2)},${Math.round(z / 2)}`) && !STAIRS_DOWN.some(({ r }) => x > r.x0 - 1 && x < r.x1 + 1 && z > r.z0 - 1 && z < r.z1 + 1)) off++;
        }
        expect(off / n, `${b.id} on ground`).toBeLessThanOrEqual(0.05);
        expect([...PASSAGES, ...HOUSES].some((r) => ovl(b.r, r) > 0), `${b.id} clear`).toBe(false);
        for (const o of d.bl.slice(k + 1)) expect(ovl(b.r, o.r), `${b.id} / ${o.id}`).toBeLessThanOrEqual(0.5);
        expect(b.gaps.length > 0 || b.job.length > 0, b.id).toBe(true);
      }
    }
  });

  it('gives each district one farm area: 3 camps (A, B: one tier-3; C, D: two) and 24 crates inside, at normal pay, no marker', () => {
    const inPoly = (poly: readonly (readonly [number, number])[], x: number, z: number) => {
      let c = false;
      for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
        const [xa, za] = poly[a]!;
        const [xb, zb] = poly[b]!;
        if ((za > z) !== (zb > z) && x < ((xb - xa) * (z - za)) / (zb - za) + xa) c = !c;
      }
      return c;
    };
    for (const d of DISTRICTS) {
      const camps = d.camps.filter(([x, , z]) => inPoly(d.farm.poly, x, z));
      expect(camps.map((c) => c[3]).sort(), d.id).toEqual(d.kit === 'plain' ? [2, 2, 3] : [2, 3, 3]);
      expect(d.crates.filter(([x, , z]) => inPoly(d.farm.poly, x, z)), d.id).toHaveLength(24);
    }
    // No minimap marker and no special rules: the farm areas add no map record of their own.
    expect(Object.keys(map).some((k) => /farm/i.test(k))).toBe(false);
  });

  it('builds the Granary as a farm (round silos with doors, sacks, a threshing floor, a crane) and glazes the Aviary Hall (review 2 #8)', () => {
    const all = indexPrims(map.prims);
    const granary = DISTRICTS.find((d) => d.farm.name === 'The Granary')!;
    const solid = map.prims.filter((p) => p.solid);
    // Round silos: 12 or more stone sides each, and a walk in through the door, both ways (g5 is no longer sealed).
    expect(granary.silos.length).toBeGreaterThanOrEqual(2);
    for (const [x, z, r, , face] of granary.silos) {
      const sides = solid.filter((p) => p.shape === 'box' && p.material === 'stone' && Math.abs(Math.hypot(p.centre.x - x, p.centre.z - z) - (r - p.size.z / 2)) < 0.05);
      expect(sides.length, `silo ${x},${z}`).toBeGreaterThanOrEqual(12);
      const [dx, dz] = ({ e: [1, 0], w: [-1, 0], n: [0, 1], s: [0, -1] } as const)[face];
      const [inner, outer] = [{ x, y: DISTRICT_Y, z }, { x: x + dx * (r + 1.5), y: DISTRICT_Y, z: z + dz * (r + 1.5) }];
      expect([classifyLink(all, outer, inner), classifyLink(all, inner, outer)], `silo ${x},${z}`).toEqual(['walk', 'walk']);
    }
    // Sack stacks (sacking you can stand behind), the threshing floor's stone disc, a crane's post 8 m tall or more.
    expect(granary.sacks.length).toBeGreaterThanOrEqual(2);
    for (const [x0, x1, z0, z1] of granary.sacks) expect(solid.some((p) => p.material === 'canvas' && Math.abs(p.centre.x - (x0 + x1) / 2) < 0.01 && Math.abs(p.centre.z - (z0 + z1) / 2) < 0.01)).toBe(true);
    expect(granary.discs.some(([x, z, r]) => r >= 5 && solid.some((p) => p.shape === 'cylinder' && p.material === 'stone' && p.centre.x === x && p.centre.z === z))).toBe(true);
    expect(granary.cranes.length).toBeGreaterThanOrEqual(1);
    for (const [x, z, top] of granary.cranes) {
      expect(top - DISTRICT_Y).toBeGreaterThanOrEqual(8);
      expect(columnClear(all, x, z, DISTRICT_Y + 0.05, top - 0.05)).toBe(false);
    }
    // The Aviary Hall: a glass gable over it with iron ribs.
    const hall = DISTRICTS.flatMap((d) => d.bl).find((b) => b.name === 'Aviary Hall')!;
    expect(hall.roof).toBe('glass');
    const [x0, x1, z0, z1] = hall.r;
    const over = map.prims.filter((p) => p.centre.x > x0 - 0.5 && p.centre.x < x1 + 0.5 && p.centre.z > z0 - 0.5 && p.centre.z < z1 + 0.5 && p.centre.y > hall.top);
    expect(over.filter((p) => p.solid && p.material === 'glass').length).toBe(2);
    expect(over.filter((p) => !p.solid && p.material === 'metal').length).toBeGreaterThanOrEqual(10);
  });

  it('puts 6 or 7 camps per flock in the safe band (|z| 100 to 130) and tags exactly those safe', () => {
    for (const team of ['dawn', 'dusk'] as const) {
      const camps = DISTRICTS.filter((d) => d.team === team).flatMap((d) => d.camps);
      for (const c of camps) expect(c[6], JSON.stringify(c)).toBe(Math.abs(c[2]) >= 100 && Math.abs(c[2]) <= 130);
      expect(camps.filter((c) => c[6]).length, team).toBeGreaterThanOrEqual(6);
      expect(camps.filter((c) => c[6]).length, team).toBeLessThanOrEqual(7);
    }
  });

  it('lays each twin pair out apart: building raster overlap with the other\'s half-turn image under 0.5', () => {
    const raster = (d: (typeof DISTRICTS)[number], flip: boolean) => {
      const s = new Set<string>();
      for (const b of d.bl) {
        const r = flip ? turn(b.r) : b.r;
        for (let x = r[0]; x < r[1]; x += 4) for (let z = r[2]; z < r[3]; z += 4) s.add(`${Math.floor(x / 4)},${Math.floor(z / 4)}`);
      }
      return s;
    };
    const iou = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };
    expect(iou(raster(DISTRICTS[0]!, false), raster(DISTRICTS[1]!, true))).toBeLessThan(0.5);
    expect(iou(raster(DISTRICTS[2]!, false), raster(DISTRICTS[3]!, true))).toBeLessThan(0.5);
  });
});
