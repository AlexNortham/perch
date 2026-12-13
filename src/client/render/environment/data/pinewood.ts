/**
 * Pinewood, the lane through the woods and stilt houses (WP-C2 follow-up; style guide §1.2, §6.3, D-EP-048). Few
 * fronts face each other here, so instead of bunting: rope lines strung across the lane between trunks, stilt houses
 * and timber posts, hung with warm lanterns (the blue hour's light), feeders and birds; nest platforms ringing the big
 * trunks with boughs reaching over the lane, a lantern and a feeder hung from each; and moss, ferns, roots and
 * mushrooms along the lane edges, low and soft so they never read as cover (§2.5). Visual only, clear of the Updraft
 * riders, the bridges and the stations.
 */
import { Vector3 } from 'three';
import type { BlockoutPrim, Lane } from '../../../../sim/core/contracts';
import { placed } from '../mesher';
import { hash2 } from '../world';
import type { World } from '../world';
import { hangingFeeder, inPrim, inVolume, lantern } from './buildings';
import { nest } from './nest';
import { fern, mushrooms } from './nature';
import { perchedBird } from './life';
import { onLane } from './lanes';
import type { Deck } from './lanes';
import { BARK, IRON, MOSS, ROPE } from './styles';

/** Lines across the lane: spacing along it, height over it (under the riders), reach to an anchor beyond its edge. */
const LINE_STEP = 13;
const LINE_Y = 5.2;
const REACH = 10;
const CLEAR = 6;
const DARK = { mat: 'timberDark' } as const;

type Trunk = BlockoutPrim & { shape: 'cylinder' };

export function dressPinewood(w: World, bridges: readonly Deck[]): void {
  const lane = w.map.lanes.find((l) => l.id === 'pinewood');
  if (!lane) return;
  const trunks = w.map.prims.filter((q): q is Trunk => q.shape === 'cylinder' && q.material === 'trunk' && q.height >= 6);
  lines(w, lane, trunks, bridges);
  for (const t of trunks) {
    const p = onLane(lane, t.centre.x, t.centre.z);
    if (p.d < lane.halfWidth + 8) tree(w, lane, t, Math.round(t.centre.x * 31 + t.centre.z * 17));
  }
  undergrowth(w, lane);
}

/** Walk the lane; string a line across wherever both sides have an anchor (a wall, a trunk, else a new post). */
function lines(w: World, lane: Lane, trunks: readonly Trunk[], bridges: readonly Deck[]): void {
  const stations = w.map.updrafts.flatMap((u) => u.stations);
  let along = 0;
  let n = 0;
  for (let k = 0; k + 1 < lane.path.length; k++) {
    const a = lane.path[k]!;
    const b = lane.path[k + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len;
    const dz = (b.z - a.z) / len;
    for (let t = LINE_STEP / 2; t < len; t += LINE_STEP) {
      const x = a.x + dx * t;
      const z = a.z + dz * t;
      const y = a.y + (b.y - a.y) * (t / len);
      const s = along + t;
      if (bridges.some((d) => d.lane === lane && Math.abs(d.along - s) < CLEAR)) continue;
      if (stations.some((st) => Math.hypot(st.x - x, st.z - z) < CLEAR)) continue;
      const ends = [1, -1].map((side) => anchor(w, trunks, x, z, dz * side, -dx * side, lane.halfWidth, y));
      if (!ends[0] && !ends[1]) continue;
      const seed = Math.round(x * 13 + z * 7);
      // A side with nothing to tie to gets a timber post at the lane's edge, its own lantern on top.
      const [p, q] = ends.map((e, i) => e ?? post(w, x + dz * (i ? -1 : 1) * (lane.halfWidth + 0.9), z - dx * (i ? -1 : 1) * (lane.halfWidth + 0.9), y, seed + i)) as [Anchor, Anchor];
      line(w, p, q, y + LINE_Y, seed, n++ % 2 === 0);
    }
    along += len;
  }
}

interface Anchor {
  readonly x: number;
  readonly z: number;
  /** A trunk the line wraps round (radius), or 0 for a wall eye or a post. */
  readonly wrap: number;
}

/** The nearest wall or trunk across the lane edge along (sx, sz) from (x, z), tall enough to carry the line. */
function anchor(w: World, trunks: readonly Trunk[], x: number, z: number, sx: number, sz: number, half: number, laneY: number): Anchor | null {
  let best: { t: number; wrap: number } | null = null;
  const top = laneY + LINE_Y + 0.6;
  for (const b of w.map.buildings ?? []) {
    const { centre, size, yaw } = b.footprint;
    if (centre.y + size.y / 2 < top || Math.hypot(centre.x - x, centre.z - z) > half + REACH + Math.max(size.x, size.z)) continue;
    // The ray in the footprint's frame, against its x and z slabs.
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const ox = (x - centre.x) * c - (z - centre.z) * s;
    const oz = (x - centre.x) * s + (z - centre.z) * c;
    const ux = sx * c - sz * s;
    const uz = sx * s + sz * c;
    let t0 = 0;
    let t1 = half + REACH;
    for (const [o, u, h] of [[ox, ux, size.x / 2], [oz, uz, size.z / 2]] as const) {
      if (Math.abs(u) < 1e-6) {
        if (Math.abs(o) > h) t0 = Infinity;
        continue;
      }
      const ta = (-h - o) / u;
      const tb = (h - o) / u;
      t0 = Math.max(t0, Math.min(ta, tb));
      t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (t0 <= t1 && t0 > half - 1 && (!best || t0 < best.t)) best = { t: t0, wrap: 0 };
  }
  for (const q of trunks) {
    if (q.centre.y + q.height / 2 < top) continue;
    const ox = q.centre.x - x;
    const oz = q.centre.z - z;
    const along = ox * sx + oz * sz;
    const off = Math.abs(ox * sz - oz * sx);
    if (along < half - 1 || along > half + REACH || off > q.radius + 0.2) continue;
    if (!best || along < best.t) best = { t: along, wrap: q.radius };
  }
  if (!best) return null;
  return { x: x + sx * best.t, z: z + sz * best.t, wrap: best.wrap };
}

/** A timber post at the lane's edge with a lantern on its arm. */
function post(w: World, x: number, z: number, y: number, seed: number): Anchor {
  const g = w.m('opaque', 1, x, z, y);
  const h = LINE_Y + 0.8;
  g.paint(DARK, seed).tube([new Vector3(x, y, z), new Vector3(x, y + h, z)], [0.1, 0.07], 6);
  g.paint(BARK, seed).within(placed(x, y, z, 0), () => g.lathe([[0.22, 0], [0.12, 0.25], [0.1, 0.4]], 7));
  g.paint(IRON, seed).tube([new Vector3(x, y + h - 0.2, z), new Vector3(x + 0.4, y + h - 0.2, z)], 0.02, 4);
  lantern(g, x + 0.4, y + h - 0.25, z, seed);
  return { x, z, wrap: 0 };
}

/** A rope line between two anchors: lanterns along it, a feeder in its middle on every other line, birds on it. */
function line(w: World, p: Anchor, q: Anchor, y: number, seed: number, feeder: boolean): void {
  const dx = q.x - p.x;
  const dz = q.z - p.z;
  const len = Math.hypot(dx, dz);
  if (len < 4 || len > 34) return;
  const mx = (p.x + q.x) / 2;
  const mz = (p.z + q.z) / 2;
  const g = w.m('opaque', 1, mx, mz, y - LINE_Y);
  g.frame.copy(placed(mx, 0, mz, Math.atan2(-dz, dx)));
  const sag = len * 0.035;
  const at = (u: number): number => y - Math.sin((u / len + 0.5) * Math.PI) * sag;
  // The rope, wrapped round a trunk end (a turn of rope) or tied to an iron eye.
  const pts: Vector3[] = [];
  for (let k = 0; k <= 10; k++) {
    const u = -len / 2 + (len * k) / 10;
    pts.push(new Vector3(u, at(u), 0));
  }
  g.paint(ROPE, seed).tube(pts, 0.018, 4);
  for (const [s, e] of [[-1, p], [1, q]] as const) {
    if (e.wrap > 0) g.within(placed(s * len / 2 + s * e.wrap * 0.2, y, 0, 0), () => g.lathe([[e.wrap + 0.03, -0.06], [e.wrap + 0.05, 0], [e.wrap + 0.03, 0.06]], 8));
    else g.paint(IRON, seed).box(s * (len / 2 - 0.05), y, 0, 0.12, 0.07, 0.07);
    g.paint(ROPE, seed);
  }
  // Warm lanterns every ~5 m (the lane's light at the blue hour), hung on short drops.
  const lamps = Math.max(1, Math.floor(len / 5));
  for (let k = 0; k < lamps; k++) {
    const u = -len / 2 + (len * (k + 0.5)) / lamps;
    if (feeder && Math.abs(u) < 1.2) continue;
    const ly = at(u);
    g.paint(ROPE, seed).tube([new Vector3(u, ly, 0), new Vector3(u, ly - 0.35, 0)], 0.01, 3);
    lantern(g, u, ly - 0.35, 0, seed + k);
  }
  if (feeder) {
    hangingFeeder(g, 0, at(0), 0, seed);
    perchedBird(g, 0.12, at(0) - 0.55, 0.12, 0.4, seed + 5, true);
  }
  for (const u of [-0.32, 0.18, 0.36]) {
    if (hash2(seed, u * 10) < 0.3) continue;
    perchedBird(g, u * len, at(u * len) + 0.01, 0, Math.PI / 2 + (hash2(seed, u * 20) - 0.5), seed + Math.round(u * 40));
  }
}

/** Big trunks get a nest platform; every trunk beside the lane a bough over it with a lantern and a feeder. */
function tree(w: World, lane: Lane, t: Trunk, seed: number): void {
  const { x, z } = t.centre;
  const base = t.centre.y - t.height / 2;
  // The bough reaches toward the lane's centre line.
  const [tx, tz] = towardLane(lane, x, z);
  const g = w.m('opaque', 1, x, z, base);
  const r = t.radius;
  // The map's nest platform round this trunk (a solid wooden disc): dressed as a plank ring on three brackets, a rope
  // rail on six posts, a nest and birds on it.
  const k = w.map.prims.findIndex((q) => q.shape === 'cylinder' && q.material === 'wood' && q.radius > r && Math.hypot(q.centre.x - x, q.centre.z - z) < 0.01);
  const deck = w.map.prims[k];
  if (deck && deck.shape === 'cylinder') {
    w.covered.add(k);
    const y = deck.centre.y + deck.height / 2;
    const ring = deck.radius;
    g.paint({ mat: 'boards', tint: 0xd8c4a8 }, seed).within(placed(x, y, z, 0), () => g.lathe([[r + 0.02, -0.08], [ring, -0.08], [ring, 0], [r + 0.02, 0]], 12));
    g.paint(DARK, seed);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      g.tube([new Vector3(x + Math.cos(a) * r, y - 1.1, z + Math.sin(a) * r), new Vector3(x + Math.cos(a) * ring * 0.85, y - 0.08, z + Math.sin(a) * ring * 0.85)], 0.05, 4);
    }
    const rail: Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const px = x + Math.cos(a) * (ring - 0.08);
      const pz = z + Math.sin(a) * (ring - 0.08);
      if (k < 6) g.tube([new Vector3(px, y, pz), new Vector3(px, y + 0.7, pz)], 0.03, 4);
      rail.push(new Vector3(px, y + 0.68, pz));
    }
    g.paint(ROPE, seed).tube(rail, 0.02, 3);
    const na = hash2(seed, 1) * Math.PI * 2;
    nest(g, x + Math.cos(na) * (r + 0.5), y, z + Math.sin(na) * (r + 0.5), 0.42, 0.3, seed + 2, 2, 8);
    for (let k = 0; k < 3; k++) {
      const a = na + 1.4 + k * 1.3;
      w.perch(placed(0, 0, 0, 0), x + Math.cos(a) * (ring - 0.08), y + 0.7, z + Math.sin(a) * (ring - 0.08), -a + Math.PI / 2);
    }
  }
  // A bough over the lane at 5 m (or 60 % up a short trunk), a lantern at its tip and a feeder half way.
  const by = base + Math.min(5.2, t.height * 0.6);
  const reach = 1.8 + hash2(seed, 3) * 0.6;
  const sx = x + tx * r;
  const sz = z + tz * r;
  const ex = x + tx * (r + reach);
  const ez = z + tz * (r + reach);
  g.paint(BARK, seed).tube([new Vector3(sx, by - 0.3, sz), new Vector3((sx + ex) / 2, by, (sz + ez) / 2), new Vector3(ex, by + 0.15, ez)], [0.16, 0.1, 0.05], 5);
  g.paint(ROPE, seed).tube([new Vector3(ex, by + 0.1, ez), new Vector3(ex, by - 0.45, ez)], 0.01, 3);
  lantern(g, ex, by - 0.45, ez, seed + 4);
  g.within(placed((sx + ex) / 2, 0, (sz + ez) / 2, Math.atan2(tx, tz)), () => hangingFeeder(g, 0, by - 0.05, 0, seed + 5));
  w.perch(placed(0, 0, 0, 0), (sx + ex) / 2 + tz * 0.05, by + 0.08, (sz + ez) / 2 - tx * 0.05, Math.atan2(tz, -tx));
}

/** Unit vector (x, z) from a point toward the lane's centre line. */
function towardLane(lane: Lane, x: number, z: number): [number, number] {
  const [px, pz] = nearest(lane, x, z);
  const d = Math.hypot(px - x, pz - z) || 1;
  return [(px - x) / d, (pz - z) / d];
}

function nearest(lane: Lane, x: number, z: number): [number, number] {
  let best: [number, number] = [x, z];
  let bd = Infinity;
  for (let k = 0; k + 1 < lane.path.length; k++) {
    const a = lane.path[k]!;
    const b = lane.path[k + 1]!;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
    const px = a.x + ex * t;
    const pz = a.z + ez * t;
    const d = Math.hypot(px - x, pz - z);
    if (d < bd) {
      bd = d;
      best = [px, pz];
    }
  }
  return best;
}

/** Moss, ferns, roots and mushrooms along both lane edges every ~2.6 m, low and soft, clear of walls, doors and props. */
function undergrowth(w: World, lane: Lane): void {
  const doors = (w.map.openings ?? []).filter((o) => o.passable);
  let along = 0;
  for (let k = 0; k + 1 < lane.path.length; k++) {
    const a = lane.path[k]!;
    const b = lane.path[k + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len;
    const dz = (b.z - a.z) / len;
    // Only where the lane is at ground level (not along the raised causeways).
    if (Math.abs(a.y) > 0.1 || Math.abs(b.y) > 0.1) {
      along += len;
      continue;
    }
    for (let t = 1.3; t < len; t += 2.6) {
      for (const side of [1, -1]) {
        const seed = Math.round((along + t) * 7 + side * 3);
        const off = lane.halfWidth + 0.3 + hash2(seed, 1) * 1.4;
        const x = a.x + dx * t + dz * side * off;
        const z = a.z + dz * t - dx * side * off;
        if (!soft(w, doors, x, z)) continue;
        place(w, x, z, seed, Math.atan2(dz * side, -dx * side));
      }
    }
    along += len;
  }
}

/** Free ground: not in a building, a solid, a doorway or a prop. */
function soft(w: World, doors: readonly { centre: { x: number; z: number } }[], x: number, z: number): boolean {
  if ((w.map.buildings ?? []).some((b) => inVolume(b.footprint, { x, y: b.footprint.centre.y, z }, 0.4))) return false;
  if (w.map.prims.some((q) => q.solid && q.material !== 'grass' && q.material !== 'ground' && q.material !== 'road' && inPrim(q, { x, y: 0.3, z }, 0.4))) return false;
  if (doors.some((o) => Math.hypot(o.centre.x - x, o.centre.z - z) < 2.5)) return false;
  return !w.dressing.props.some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < Math.max(p.size.x, p.size.z) / 2 + 0.6);
}

/** One undergrowth piece: a fern with moss at its foot, a mossy root, or a ring of mushrooms. */
function place(w: World, x: number, z: number, seed: number, out: number): void {
  const g = w.m('opaque', 0, x, z, 0);
  const pick = hash2(seed, 2);
  g.paint(MOSS, seed).within(placed(x, 0, z, 0), () => g.lathe([[0.5 + hash2(seed, 3) * 0.4, 0], [0.3, 0.05], [0.001, 0.07]], 7));
  if (pick < 0.5) {
    fern(w.m('cutout', 0, x, z, 0), x, 0, z, 0.55 + hash2(seed, 4) * 0.3, seed);
  } else if (pick < 0.78) {
    // A root arching out of the moss toward the lane.
    g.paint(BARK, seed).within(placed(x, 0, z, out), () => g.tube([new Vector3(-0.5, -0.05, -0.2), new Vector3(0, 0.16, 0), new Vector3(0.55, -0.05, 0.25)], [0.09, 0.07, 0.03], 5));
  } else {
    mushrooms(g, x, 0, z, 0.5, seed);
  }
}

