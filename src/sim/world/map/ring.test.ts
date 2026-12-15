import { describe, expect, it } from 'vitest';
import type { BlockoutPrim, Vec3 } from '../../core/contracts';
import { pathLength, pointOnPath } from './build';
import { BUILT, RING_BASE, RING_LANE, RING_R, RING_Y } from './data/ring';
import { DISTRICTS, KITS } from './data/ring-districts';
import { HALL, LANE_CUT, MID_Z, WALK_IN } from './data/ring-middle';
import { REACH } from './data/traversal';
import { indexPrims, standAt } from './geometry';
import { loadRing } from './index';

// D-LEVEL-017: the ring, phase 1 (the skeleton). Opt-in (PERCH_MAP=ring) until its districts land, so these tests load
// it directly.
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

  it('gives the lanes their widths (mid 19 m, sides 13 m), joins each through z = 0 and keeps them walkable at 5 to 9°', () => {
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
      const steps = ys.slice(1).map((y, i) => Math.abs(y - ys[i]!));
      expect(Math.max(...steps), l.id).toBeLessThanOrEqual(REACH.step);
      // The hall's cut (|z| 24 to 36, review 1) ramps the mid lane down 3.5 m at about 16°; elsewhere 9° at most.
      const cut = (s: number) => { const p = pointOnPath(l.path, s); return Math.abs(p.x) <= LANE_CUT.x1 && Math.abs(p.z) >= HALL.lane - 5 && Math.abs(p.z) <= HALL.cut + 5; };
      const grades = ys.slice(5).map((y, i) => (Math.atan(Math.abs(y - ys[i]!) / 5) * 180) / Math.PI);
      expect(Math.max(...grades.filter((_, i) => !cut(i))), l.id).toBeLessThanOrEqual(9);
      expect(Math.max(...grades), l.id).toBeLessThanOrEqual(17);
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

  it('pairs the districts diagonally: A and B (plain), C and D (rich) match in camps, crates, vents, ropes, shops, pickups', () => {
    const tally = (i: number) => {
      const p = BUILT[i]!.part;
      const camps = (tier: number, inside: boolean) => p.thickets.filter((c) => c.tier === tier && (c.building !== undefined) === inside).length;
      return {
        camps: [camps(1, false), camps(2, false), camps(3, false), camps(3, true)],
        crates: p.nests.length, woven: p.nests.filter((n) => n.variant === 'woven').length,
        keepsakes: p.nests.filter((n) => n.variant === 'keepsake').length,
        vents: (p.springs ?? []).length, ropes: p.climbs.length, shops: BUILT[i]!.shops.length,
        berries: (p.interactables ?? []).filter((b) => b.kind === 'berry').length,
      };
    };
    expect(DISTRICTS.map((d) => d.kit)).toEqual(['plain', 'plain', 'rich', 'rich']);
    expect(tally(0)).toEqual(tally(1));
    expect(tally(2)).toEqual(tally(3));
    const plain = KITS.plain;
    expect(tally(0)).toMatchObject({ camps: [plain.camps[1], plain.camps[2], plain.camps[3], plain.vaults], crates: plain.crates, vents: plain.vents, ropes: plain.ropes });
    const rich = KITS.rich;
    expect(tally(2)).toMatchObject({ camps: [rich.camps[1], rich.camps[2], rich.camps[3], rich.vaults], crates: rich.crates, vents: rich.vents, ropes: rich.ropes });
    // Each flock owns one of each kit.
    for (const team of ['dawn', 'dusk']) expect(DISTRICTS.filter((d) => d.team === team).map((d) => d.kit).sort()).toEqual(['plain', 'rich']);
  });

  it('makes every district building enterable from two faces, with only a route wall and a sightline block solid', () => {
    for (const [i, d] of DISTRICTS.entries()) {
      const { halls } = BUILT[i]!;
      for (const h of halls) {
        expect(new Set(h.doors.map(([face]) => face)).size, h.id).toBeGreaterThanOrEqual(2);
        // Upper storeys have stairs: a hall is multi-storey only where a stair fits.
        if (h.storeys > 1) expect(Math.min(h.x1 - h.x0, h.z1 - h.z0), h.id).toBeGreaterThanOrEqual(10);
      }
      expect(BUILT[i]!.part.prims, d.id).toHaveLength(2);
      // No two halls overlap.
      for (const [k, a] of halls.entries()) {
        for (const b of halls.slice(k + 1)) expect(a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0, `${a.id} ${b.id}`).toBe(true);
      }
    }
  });

  it('builds about 40 to 45% of each district\'s footprint, all of it enterable (the study\'s 1 m grid, lanes and bases excluded)', () => {
    const segSq = (x: number, z: number, a: Vec3, b: Vec3) => {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      return (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2;
    };
    const offLanes = (x: number, z: number) => map.lanes.every((l) => l.path.every((p, i) => i === 0 || segSq(x, z, l.path[i - 1]!, p) >= l.halfWidth ** 2));
    const reach = (RING_BASE.r + RING_BASE.slope) ** 2;
    const offBases = (x: number, z: number) => [1, -1].every((s) => (x - s * RING_BASE.x) ** 2 + (z - s * RING_BASE.z) ** 2 >= reach);
    const inside = (x: number, z: number, [x0, x1, z0, z1]: readonly number[]) => x > x0! && x < x1! && z > z0! && z < z1!;
    for (const [i, d] of DISTRICTS.entries()) {
      const { halls, masses } = BUILT[i]!;
      const key = (x: number, z: number) => `${x},${z}`;
      const start: [number, number] = [d.seed[0] + 0.5, d.seed[1] + 0.5];
      const seen = new Set([key(...start)]);
      const cells = [start];
      for (let k = 0; k < cells.length; k++) {
        const [x, z] = cells[k]!;
        for (const [a, b] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]] as const) {
          if (seen.has(key(a, b)) || Math.abs(b) < MID_Z || ground(a, b, RING_Y.plateau + 0.5) !== RING_Y.plateau || !offLanes(a, b) || !offBases(a, b)) continue;
          seen.add(key(a, b));
          cells.push([a, b]);
        }
      }
      const solid = cells.filter(([x, z]) => masses.some((m) => inside(x, z, m))).length / cells.length;
      // The middle's walk-in houses (D-LEVEL-021) stand on district ground and are enterable: they count as built.
      const houses = [WALK_IN.house, WALK_IN.hall].flatMap((r) => [[r.x0, r.x1, r.z0, r.z1], [-r.x1, -r.x0, -r.z1, -r.z0]]);
      const built = cells.filter(([x, z]) => halls.some((h) => inside(x, z, [h.x0, h.x1, h.z0, h.z1])) || houses.some((r) => inside(x, z, r))).length / cells.length;
      // The shallow passages' blocks (D-LEVEL-024) take a little of A's ground until the districts are ported.
      expect(built, d.id).toBeGreaterThanOrEqual(0.37);
      expect(built, d.id).toBeLessThanOrEqual(0.5);
      expect(solid, d.id).toBeLessThan(0.03);
    }
  });
});
