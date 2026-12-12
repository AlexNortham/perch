/**
 * Lane dressing (WP-C2, gap-audit-2 gap 4; style guide §1.2, D-EP-047, D-EP-048): the lanes read as streets birds
 * live in, at every scale. Small: rows of birds on the parapets and ridges of every lane front. Middle: feather bunting
 * strung across the lane between facing fronts, birds on the lines; the bridges over the lanes get joists, lanterns,
 * hanging baskets, bunting on their rails and birds along them. Big: on Hedgerow (and more sparsely the other lanes)
 * giant woven nests astride lane-front ridges and perch masts on the corners of flat roofs, so a lane reads as
 * somewhere birds would be in the first second. Visual only (no collision), clear of Updraft cables and stations.
 */
import { Vector3 } from 'three';
import type { BlockoutPrim, Lane, Vec3 } from '../../../../sim/core/contracts';
import { placed } from '../mesher';
import type { Mesher } from '../mesher';
import { hash2 } from '../world';
import type { World } from '../world';
import { inPrim, lantern } from './buildings';
import { nest } from './nest';
import { bunting, flockTint } from './props';
import { perchedBird } from './life';
import { IRON, ROPE, TWIG } from './styles';

/** How far in front of a face a lane may run for the face to front it (m beyond the lane's half width). */
const FRONT_REACH = 9;
const PARAPET = 0.8;
const COPING = 0.12;
/** Bunting hangs this high over the lane surface, under the Updraft riders (cable 12 m, rider ~3 m under it). */
const BUNTING_Y = 5.6;
const BUNTING_STEP = 24;
/** Bridges and stations keep this clear of bunting along the lane (m). */
const CLEAR = 6;
const DARK = { mat: 'timberDark' } as const;

interface Front {
  readonly lane: Lane;
  /** Face centre at ground level, and its outward normal. */
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
  readonly yaw: number;
  readonly width: number;
  /** Distance along the lane of the face's nearest lane point, and that point's height. */
  readonly along: number;
  readonly laneY: number;
  readonly building: number;
}

export function dressLanes(w: World): void {
  const fronts = laneFronts(w);
  const bridges = bridgeDecks(w);
  // A ridge belongs to the building, not the face: dress it once even where two faces front lanes.
  const ridged = new Set<number>();
  fronts.forEach((f, k) => roofLife(w, f, k, ridged));
  for (const b of bridges) bridge(w, b);
  laneBunting(w, fronts, bridges);
}

/** The nearest point of a lane path to (x, z): distance across, distance along, height there and direction. */
export function onLane(lane: Lane, x: number, z: number): { d: number; along: number; y: number; dx: number; dz: number } {
  let best = { d: Infinity, along: 0, y: 0, dx: 0, dz: 1 };
  let run = 0;
  for (let k = 0; k + 1 < lane.path.length; k++) {
    const a = lane.path[k]!;
    const b = lane.path[k + 1]!;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len = Math.hypot(ex, ez) || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (len * len)));
    const d = Math.hypot(x - (a.x + ex * t), z - (a.z + ez * t));
    if (d < best.d) best = { d, along: run + len * t, y: a.y + (b.y - a.y) * t, dx: ex / len, dz: ez / len };
    run += len;
  }
  return best;
}

/** Every building face that fronts a lane (faces it, within reach). */
function laneFronts(w: World): Front[] {
  const out: Front[] = [];
  (w.map.buildings ?? []).forEach((b, i) => {
    const { centre, size, yaw } = b.footprint;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const [lx, lz, fy, width] of [[0, size.z / 2, 0, size.x], [0, -size.z / 2, Math.PI, size.x], [size.x / 2, 0, Math.PI / 2, size.z], [-size.x / 2, 0, -Math.PI / 2, size.z]] as const) {
      const x = centre.x + lx * c + lz * s;
      const z = centre.z - lx * s + lz * c;
      const fyaw = yaw + fy;
      const nx = Math.sin(fyaw);
      const nz = Math.cos(fyaw);
      for (const lane of w.map.lanes) {
        const p = onLane(lane, x, z);
        if (p.d > lane.halfWidth + FRONT_REACH || p.d < 0.5) continue;
        // The lane must lie in front of the face, not beside or behind it.
        const px = x + nx * p.d;
        const pz = z + nz * p.d;
        if (onLane(lane, px, pz).d > lane.halfWidth) continue;
        out.push({ lane, x, z, nx, nz, yaw: fyaw, width, along: p.along, laneY: p.y, building: i });
      }
    }
  });
  return out;
}

/** Birds along a lane front's parapet or ridge; on some fronts a giant nest or a perch mast (bird-scale statements). */
function roofLife(w: World, f: Front, k: number, ridged: Set<number>): void {
  const d = w.dressing.buildings[f.building];
  const b = w.map.buildings?.[f.building];
  if (!d || !b) return;
  const seed = 9100 + f.building * 31 + k * 7;
  const g = w.m('opaque', 1, f.x, f.z, f.laneY);
  const hedgerow = f.lane.id === 'hedgerow';
  if (d.roof.style === 'flat') {
    // A parapet only where the wall rises past the roof (as the facades draw it).
    const inner = { x: f.x - f.nx * 0.25, y: d.roof.top + 0.4, z: f.z - f.nz * 0.25 };
    if (!w.map.prims.some((q) => q.solid && inPrim(q, inner, 0.02))) return;
    const y = d.roof.top + PARAPET + COPING;
    g.frame.copy(placed(f.x, 0, f.z, f.yaw));
    birdRow(g, f.width, y, -0.2, seed);
    // A perch mast on the lane-side corner of the roof (every Hedgerow front, elsewhere about one in three).
    if ((hedgerow || hash2(seed, 1) < 0.3) && f.width > 5) {
      const u = (hash2(seed, 2) < 0.5 ? -1 : 1) * (f.width / 2 - 0.7);
      mast(w, f, u, d.roof.top, seed);
    }
    return;
  }
  if ((d.roof.style !== 'gable' && d.roof.style !== 'steep') || ridged.has(f.building)) return;
  ridged.add(f.building);
  // Ridge: in the building's frame, along x or z at the roof's top.
  const { centre, size, yaw } = b.footprint;
  const alongX = d.roof.ridge === 'x';
  const len = alongX ? size.x : size.z;
  const gr = w.m('opaque', 1, centre.x, centre.z, f.laneY);
  gr.frame.copy(placed(centre.x, 0, centre.z, yaw + (alongX ? 0 : Math.PI / 2)));
  birdRow(gr, len * 0.8, d.roof.top + 0.22, 0, seed);
  if (hash2(seed, 3) < (hedgerow ? 0.55 : 0.2) && !d.roof.nestCrown && len > 6) {
    // A giant woven nest astride the ridge near one end, two big birds on its rim.
    const t = (hash2(seed, 4) < 0.5 ? -1 : 1) * (len / 2 - 2.4);
    const r = 1.5 + hash2(seed, 5) * 0.6;
    const g2 = w.m('opaque', 2, centre.x, centre.z, f.laneY);
    g2.frame.copy(gr.frame);
    const g1 = w.m('opaque', 1, centre.x, centre.z, f.laneY);
    g1.frame.copy(gr.frame);
    nest(g2, t, d.roof.top - 0.55, 0, r, r * 0.6, seed + 6, 2, 14, g1);
    for (const a of [0.6, 2.6]) bigBird(g1, t + Math.cos(a) * r * 0.9, d.roof.top - 0.55 + r * 0.62, Math.sin(a) * r * 0.9, a + Math.PI / 2, seed + a * 10);
  }
}

/** One to three clusters of 3–6 birds along a line in the mesher's frame (local x from -len/2 to len/2, at y, z). */
function birdRow(g: Mesher, len: number, y: number, z: number, seed: number): void {
  const clusters = 1 + Math.floor(hash2(seed, 10) * Math.min(3, len / 6));
  for (let c = 0; c < clusters; c++) {
    const n = 3 + Math.floor(hash2(seed, 11 + c) * 4);
    const u0 = (hash2(seed, 15 + c) - 0.5) * (len - n * 0.45 - 0.4);
    for (let k = 0; k < n; k++) {
      const u = u0 + (k - (n - 1) / 2) * (0.38 + hash2(seed, 20 + k) * 0.14);
      perchedBird(g, u, y, z, (hash2(seed, 30 + k + c * 7) - 0.5) * 1.4, seed + c * 13 + k, hash2(seed, 40 + k) < 0.15);
    }
  }
}

/** A perched bird three times the street birds' size: a statement on a nest rim or a mast top. */
function bigBird(g: Mesher, x: number, y: number, z: number, yaw: number, seed: number): void {
  g.within(placed(x, y, z, yaw).scale(new Vector3(3, 3, 3)), () => perchedBird(g, 0, 0, 0, 0, Math.round(seed)));
}

/** A perch mast on a flat roof's corner: a pole with crossbar perches, a nest box and a pennant, birds on the bars. */
function mast(w: World, f: Front, u: number, roof: number, seed: number): void {
  const g = w.m('opaque', 2, f.x, f.z, f.laneY);
  const fr = placed(f.x, 0, f.z, f.yaw);
  g.frame.copy(fr);
  const z = -0.7;
  // Tall enough to stand over the steep roofs between (a skyline of masts down the lane).
  const h = 7.5 + hash2(seed, 50) * 1.8;
  g.paint(DARK, seed).tube([new Vector3(u, roof, z), new Vector3(u, roof + h, z)], [0.13, 0.08], 6);
  const g1 = w.m('opaque', 1, f.x, f.z, f.laneY);
  g1.frame.copy(fr);
  for (let k = 0; k < 3; k++) {
    const y = roof + h * (0.4 + k * 0.17);
    const a = k * 1.1 + hash2(seed, 51);
    const ax = Math.cos(a) * 0.8;
    const az = Math.sin(a) * 0.8;
    g.paint({ mat: 'timber' }, seed + k).tube([new Vector3(u - ax, y, z - az), new Vector3(u + ax, y, z + az)], 0.04, 5);
    perchedBird(g1, u + ax * 0.6, y + 0.04, z + az * 0.6, a, seed + k * 3);
    if (k !== 1) perchedBird(g1, u - ax * 0.5, y + 0.04, z - az * 0.5, a + Math.PI, seed + k * 3 + 1);
  }
  // A nest box half way up; a woven nest platform on top with two big birds; a long pennant in the flock's colour.
  g.paint({ mat: 'boards', tint: 0xd8c4a8 }, seed).box(u, roof + h * 0.3, z + 0.24, 0.4, 0.48, 0.34);
  g.paint(DARK, seed).box(u, roof + h * 0.3 + 0.06, z + 0.415, 0.11, 0.11, 0.01);
  nest(g, u, roof + h - 0.1, z, 0.95, 0.55, seed + 7, 1, 12, g1);
  bigBird(g1, u - 0.35, roof + h + 0.38, z, (hash2(seed, 52) - 0.5) * 0.8, seed + 9);
  bigBird(g1, u + 0.4, roof + h + 0.38, z + 0.2, 0.9 + hash2(seed, 53), seed + 10);
  const flag = [new Vector3(u, roof + h - 1.0, z), new Vector3(u + 1.7, roof + h - 1.25, z + 0.08), new Vector3(u + 1.4, roof + h - 1.45, z + 0.06), new Vector3(u, roof + h - 1.7, z)];
  g.paint({ mat: 'canvas', tint: flockTint(f.z) }, seed);
  g.poly(flag, new Vector3(0, 0, 1));
  g.poly(flag, new Vector3(0, 0, -1));
}

export interface Deck {
  readonly q: BlockoutPrim & { shape: 'box' };
  readonly lane: Lane;
  /** Along the lane at the crossing. */
  readonly along: number;
}

/** Bridge decks: thin raised boxes whose long axis crosses a lane that runs under them. */
export function bridgeDecks(w: World): Deck[] {
  const out: Deck[] = [];
  for (const q of w.map.prims) {
    if (q.shape !== 'box' || q.size.y > 0.9 || q.centre.y < 2.5 || Math.max(q.size.x, q.size.z) < 4) continue;
    // Rope walkways are dressed as rope bridges by the props.
    if (w.dressing.props.some((p) => p.kind === 'rope-walkway' && Math.hypot(p.pos.x - q.centre.x, p.pos.z - q.centre.z) < 1.5)) continue;
    const long = q.size.x >= q.size.z ? 0 : Math.PI / 2;
    const ax = Math.cos((q.yaw ?? 0) + long);
    const az = -Math.sin((q.yaw ?? 0) + long);
    const half = Math.max(q.size.x, q.size.z) / 2;
    for (const lane of w.map.lanes) {
      const p = onLane(lane, q.centre.x, q.centre.z);
      if (p.d > half + 1 || Math.abs(ax * p.dx + az * p.dz) > 0.5 || q.centre.y - p.y < 2.5) continue;
      out.push({ q: q as BlockoutPrim & { shape: 'box' }, lane, along: p.along });
    }
  }
  return out;
}

/** Joists and bearers under a bridge, lanterns at its ends, baskets hung from its edges, bunting and birds on its rails. */
function bridge(w: World, b: Deck): void {
  const { q } = b;
  const alongX = q.size.x >= q.size.z;
  const len = alongX ? q.size.x : q.size.z;
  const wid = alongX ? q.size.z : q.size.x;
  const fr = placed(q.centre.x, 0, q.centre.z, (q.yaw ?? 0) + (alongX ? 0 : Math.PI / 2));
  const top = q.centre.y + q.size.y / 2;
  const under = q.centre.y - q.size.y / 2;
  const seed = Math.round(q.centre.x * 13 + q.centre.z * 7);
  const stone = q.material === 'stone';
  const g2 = w.m('cast', 2, q.centre.x, q.centre.z, b.lane.path[0]?.y ?? 0);
  g2.frame.copy(fr);
  const g1 = w.m('opaque', 1, q.centre.x, q.centre.z, b.lane.path[0]?.y ?? 0);
  g1.frame.copy(fr);
  if (!stone) {
    // Two bearers along the edges and joists across every 1.2 m.
    g2.paint(DARK, seed);
    for (const s of [-1, 1]) g2.span(-len / 2, len / 2, under - 0.26, under, s * wid / 2 - (s > 0 ? 0.2 : 0), s * wid / 2 + (s < 0 ? 0.2 : 0), 0, '+y');
    g1.paint({ mat: 'timber' }, seed);
    for (let x = -len / 2 + 0.6; x < len / 2; x += 1.2) g1.span(x - 0.07, x + 0.07, under - 0.18, under, -wid / 2 + 0.2, wid / 2 - 0.2, 0, '+y');
  }
  // Lanterns on brackets at both ends of the downstream rail, and baskets hung from the edges at the quarter points.
  for (const e of [-1, 1]) {
    const x = e * (len / 2 - 0.4);
    g1.paint(IRON, seed).tube([new Vector3(x, top + 1.05, wid / 2), new Vector3(x, top + 1.05, wid / 2 + 0.35), new Vector3(x, top + 0.95, wid / 2 + 0.35)], 0.015, 4);
    lantern(g1, x, top + 0.95, wid / 2 + 0.35, seed + e);
    for (const s of [-1, 1]) basket(g1, e * len * 0.25, under, s * (wid / 2 + 0.05), seed + e * 3 + s);
  }
  // Bunting on both rails, and birds along them (perches for the street birds).
  for (const s of [-1, 1]) {
    g1.within(placed(0, 0, s * (wid / 2 + 0.03), 0), () => bunting(g1, -len / 2 + 0.3, len / 2 - 0.3, top + 1.0, 0.12, flockTint(q.centre.z), seed + s));
    for (let x = -len / 2 + 1; x < len / 2 - 0.8; x += 1.4) w.perch(fr, x, top + 1.02, s * (wid / 2), s > 0 ? 0 : Math.PI);
  }
}

/** A hanging basket of trailing greens and flowers under a deck edge. */
function basket(g: Mesher, x: number, under: number, z: number, seed: number): void {
  const y = under - 0.9;
  g.paint(ROPE, seed);
  for (const a of [0, 2.1, 4.2]) g.tube([new Vector3(x, under, z), new Vector3(x + Math.cos(a) * 0.22, y + 0.2, z + Math.sin(a) * 0.22)], 0.008, 3);
  g.paint(TWIG, seed).within(placed(x, y, z, 0), () => g.lathe([[0.08, 0], [0.22, 0.08], [0.26, 0.2], [0.23, 0.22]], 8));
  g.paint({ mat: 'hedge', tint: 0x6a8a5a }, seed).within(placed(x, y + 0.2, z, 0), () => g.lathe([[0.25, 0], [0.18, 0.12], [0.001, 0.16]], 7));
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + hash2(seed, k);
    g.paint({ mat: 'plaster', tint: [0xd85a4a, 0xf0d060, 0xe8e0f0][k % 3] }, seed + k).bead(x + Math.cos(a) * 0.2, y + 0.24, z + Math.sin(a) * 0.2, 0.05);
  }
}

/** Feather bunting across the lane between facing fronts, every ~24 m, birds on the lines; clear of bridges and stations. */
function laneBunting(w: World, fronts: readonly Front[], bridges: readonly Deck[]): void {
  const stations = w.map.updrafts.flatMap((u) => u.stations);
  const used: { lane: Lane; along: number }[] = [];
  for (const a of fronts) {
    if (used.some((u) => u.lane === a.lane && Math.abs(u.along - a.along) < BUNTING_STEP)) continue;
    // The facing front across the lane at about the same place along it.
    const b = fronts.find((o) => o.lane === a.lane && o.building !== a.building && Math.abs(o.along - a.along) < 3 && a.nx * o.nx + a.nz * o.nz < -0.8);
    if (!b) continue;
    if (bridges.some((d) => d.lane === a.lane && Math.abs(d.along - a.along) < CLEAR)) continue;
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if (stations.some((s) => Math.hypot(s.x - mid.x, s.z - mid.z) < CLEAR)) continue;
    used.push({ lane: a.lane, along: a.along });
    // Anchor on each wall face at the same along-lane line through the midpoint.
    const span = lineAcross(a, b, mid);
    if (!span) continue;
    const y = a.laneY + BUNTING_Y;
    const dx = span[1].x - span[0].x;
    const dz = span[1].z - span[0].z;
    const len = Math.hypot(dx, dz);
    if (len < 6 || len > 32) continue;
    const seed = Math.round(mid.x * 11 + mid.z * 5);
    const g = w.m('opaque', 1, mid.x, mid.z, a.laneY);
    const fr = placed((span[0].x + span[1].x) / 2, 0, (span[0].z + span[1].z) / 2, Math.atan2(dz, dx) * -1);
    g.frame.copy(fr);
    bunting(g, -len / 2, len / 2, y, len * 0.04, flockTint(mid.z), seed);
    // Iron eyes on both walls, and birds on the line (sag follows the bunting's sine).
    g.paint(IRON, seed);
    for (const s of [-1, 1]) g.box(s * (len / 2 - 0.05), y, 0, 0.1, 0.06, 0.06);
    for (const t of [-0.3, 0.12, 0.33]) {
      if (hash2(seed, t * 10) < 0.35) continue;
      perchedBird(g, t * len, y - Math.sin((t + 0.5) * Math.PI) * len * 0.04 + 0.01, 0, Math.PI / 2 + (hash2(seed, t * 20) - 0.5), seed + Math.round(t * 50));
    }
    // A big woven feeder slung from the line's middle (every line on Hedgerow, every other elsewhere), birds on its rim:
    // a statement at eye level, its bottom well over a bird's head.
    if (a.lane.id === 'hedgerow' || used.length % 2 === 0) {
      const sag = y - len * 0.04;
      g.paint(ROPE, seed);
      for (const s of [-1, 1]) g.tube([new Vector3(0, sag, 0), new Vector3(s * 0.32, sag - 0.75, 0)], 0.012, 3);
      nest(g, 0, sag - 1.25, 0, 0.55, 0.5, seed + 3, 0, 9);
      g.paint({ mat: 'gravel', tint: 0xe0c890 }, seed).within(placed(0, sag - 0.85, 0, 0), () => g.lathe([[0.4, 0], [0.2, 0.06], [0.001, 0.08]], 8));
      for (const a2 of [0.4, 2.5, 4.4]) {
        if (hash2(seed, a2) < 0.3) continue;
        perchedBird(g, Math.cos(a2) * 0.5, sag - 0.72, Math.sin(a2) * 0.5, -a2 + Math.PI / 2, seed + Math.round(a2 * 9), hash2(seed, a2 + 1) < 0.5);
      }
    }
  }
}

/** The line across the lane from front a's wall to front b's wall through `mid`, perpendicular to the walls. */
function lineAcross(a: Front, b: Front, mid: Vec3 | { x: number; z: number }): [{ x: number; z: number }, { x: number; z: number }] | null {
  // Project mid onto each wall's plane along that wall's normal.
  const toA = (mid.x - a.x) * a.nx + (mid.z - a.z) * a.nz;
  const toB = (mid.x - b.x) * b.nx + (mid.z - b.z) * b.nz;
  if (toA <= 0 || toB <= 0) return null;
  return [{ x: mid.x - a.nx * toA, z: mid.z - a.nz * toA }, { x: mid.x - b.nx * toB, z: mid.z - b.nz * toB }];
}
