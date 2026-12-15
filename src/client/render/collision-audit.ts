/**
 * The collision audit: every upward-facing, roughly level surface the renderer draws that a hero could try to stand
 * on, ray-cast down onto the physics world. A surface with no collider within SUPPORT of it is a floor you fall
 * through. Sources: the Environment layer's meshes (each triangle tagged with its generator), the blockout's meshes
 * for the prims the environment leaves to it, and the dressing descriptor's balcony decks and landing boards.
 * Pure Three.js and sim data, so it runs in Node (the test and `npm run collision-audit`).
 */
import { InstancedMesh, Mesh, Vector3 } from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import type { BlockoutPrim, BoxVolume, MapData } from '../../sim/core/contracts';
import { CROUCH_SCALE } from '../../sim/data/core';
import { NESTS, STRUCTURE_BODY, STRUCTURE_RADIUS } from '../../sim/data/world';
import { REACH } from '../../sim/world/map/data/traversal';
import { footprintBounds, inFootprint, primBottom, topAt } from '../../sim/world/map/geometry';
import { buildBlockout } from './blockout';
import { blockoutOf } from './environment';
import { generate } from './environment/bake';
import { SHADOW_LAYER } from './constants';
import { MATERIAL_IDS, getMaterialLibrary } from './materials';

/** A collider surface this close under a visual one (m) holds a hero standing on it. */
export const SUPPORT = 0.2;
/**
 * A surface reads as somewhere to stand when it holds a `side` × `side` square (m) somewhere (a little under a hero's
 * 0.9 m footprint), the unsupported part covers `area` (m²) and the fall from it is at least `drop` (m), a standing
 * hero's height. Eaves, copings, sills and kerb lips are narrower; anything lower is met side-on and stepped or
 * mantled onto, so a missing collider there shows as walking through it, not falling.
 */
export const WALKABLE = { area: 1, side: 0.75, drop: REACH.heroHeight } as const;
/**
 * The strict pass (D-LEVEL-018): the green grass and moss ground you would walk on. Any 0.75 m square of it (a hero's
 * body nearly fits) that falls 0.35 m or more is a hole, with no capping filter (a deck over it is no excuse).
 */
export const GROUND = { area: 1, side: 0.75, drop: 0.35 } as const;
/** The rules in force for the current audit run. */
let rules: { readonly area: number; readonly side: number; readonly drop: number } = WALKABLE;
/** The map's footprint: triangles are rastered only inside it (a 6 km backdrop plane overlaps it from outside). */
let clip = { minX: -Infinity, maxX: Infinity, minZ: -Infinity, maxZ: Infinity };
const GROUND_MATERIALS = new Set(['grass', 'moss']);
/** Level enough to stand on: the surface normal's y component. */
const LEVEL = 0.94;
/** Raster cell (m): each level triangle is sampled at the cell centres it covers. */
const CELL = 0.25;
/** Samples within this many cells of height join one surface. */
const Y_CELL = 0.3;
const GRID = 4;
const DECK = 0.4;
/** Drawn matter more than this over a surface (m) and under a crouching hero's head caps it; nearer is detail on it. */
const DETAIL = 0.1;
/** Columns per side of a patch in the capping pass. */
const PATCH = 16;
/** The standing square in cells (a block of BLOCK × BLOCK covered cells). */
const block = () => Math.round(rules.side / CELL);

/** A visual surface with nothing under it to stand on. */
export interface Unsupported {
  /** Which generator or layer drew it. */
  readonly source: string;
  readonly materials: readonly string[];
  /** Centre and extent of the unsupported part. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly min: readonly [number, number];
  readonly max: readonly [number, number];
  readonly area: number;
  /** How far a hero falls from it: to the collider below, or to the kill plane. */
  readonly drop: number;
}

interface Collider {
  readonly bottom: number;
  readonly top: (x: number, z: number) => number;
  readonly has: (x: number, z: number) => boolean;
}

/** What heroes stand on (physics/rapier.ts): solid prims but sight-only ones, the structures and the Woven Nests. */
function colliders(map: MapData): Near {
  const list: { c: Collider; b: { minX: number; maxX: number; minZ: number; maxZ: number } }[] = [];
  for (const p of map.prims) {
    if (!p.solid || p.blocks === 'sight') continue;
    const prim: BlockoutPrim = p;
    list.push({ c: { bottom: primBottom(prim), top: (x, z) => topAt(prim, x, z), has: (x, z) => inFootprint(prim, x, z) }, b: footprintBounds(prim) });
  }
  const cylinder = (x0: number, y0: number, z0: number, r: number, h: number) => list.push({
    c: { bottom: y0, top: () => y0 + h, has: (x, z) => Math.hypot(x - x0, z - z0) <= r },
    b: { minX: x0 - r, maxX: x0 + r, minZ: z0 - r, maxZ: z0 + r },
  });
  for (const s of map.structures) {
    cylinder(s.pos.x, s.pos.y, s.pos.z, STRUCTURE_RADIUS[s.type], STRUCTURE_BODY[s.type].height);
  }
  for (const n of map.nests) {
    const def = NESTS[n.variant ?? 'twig'];
    if (def.solid) cylinder(n.pos.x, n.pos.y, n.pos.z, def.radius, def.height);
  }
  const cells = new Map<number, Collider[]>();
  const key = (i: number, k: number) => i * KEY + k;
  for (const { c, b } of list) {
    for (let i = Math.floor(b.minX / GRID); i <= Math.floor(b.maxX / GRID); i++) {
      for (let k = Math.floor(b.minZ / GRID); k <= Math.floor(b.maxZ / GRID); k++) {
        const cell = cells.get(key(i, k)) ?? [];
        cell.push(c);
        cells.set(key(i, k), cell);
      }
    }
  }
  const none: readonly Collider[] = [];
  return (x, z) => cells.get(key(Math.floor(x / GRID), Math.floor(z / GRID))) ?? none;
}

/** The colliders whose grid cell holds (x, z): test `has` before using one. */
type Near = (x: number, z: number) => readonly Collider[];
/** Grid keys: i * KEY + k, unique while |k| < KEY / 2 cells. */
const KEY = 65_536;

type Verdict = { readonly kind: 'held' | 'buried' } | { readonly kind: 'falls'; readonly drop: number };
/** A fall worth reporting. */
const far = (v: Verdict): boolean => v.kind === 'falls' && v.drop >= rules.drop;

/** Headroom (m) a hero needs to stand on a surface at all: crouched height. */
const ROOM = REACH.heroHeight * CROUCH_SCALE;

/** Ray down from just above (x, y, z): is there a collider top within SUPPORT under the point? */
function verdict(near: Near, killY: number, x: number, y: number, z: number): Verdict {
  let best = -Infinity;
  for (const c of near(x, z)) {
    if (!c.has(x, z)) continue;
    const top = c.top(x, z);
    // Inside a solid, or capped by one lower than a crouching hero: nobody can stand there.
    if (c.bottom < y + ROOM && top > y + SUPPORT) return { kind: 'buried' };
    if (top <= y + SUPPORT) best = Math.max(best, top);
  }
  if (best >= y - SUPPORT) return { kind: 'held' };
  return { kind: 'falls', drop: y - Math.max(best, killY) };
}

interface Sample {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly drop: number;
  readonly source: string;
  readonly material: string;
}

/**
 * The cell centres of one level triangle that nothing holds up (none if its corners, edges and centre are all held).
 * `facing` is the y of its shading normal: an underside (a ceiling, a deck's soffit) faces down and is skipped.
 */
function triangleSamples(near: Near, killY: number, a: Vector3, b: Vector3, c: Vector3, facing: number, source: string, material: string, out: Sample[]): void {
  const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
  const len = n.length();
  if (len === 0 || Math.abs(n.y) / len < LEVEL || facing < 0) return;
  const probes = [a, b, c, a.clone().add(b).add(c).divideScalar(XYZ), a.clone().lerp(b, HALF), b.clone().lerp(c, HALF), c.clone().lerp(a, HALF)];
  if (!probes.some((p) => far(verdict(near, killY, p.x, p.y, p.z)))) return;
  // Barycentric raster over the cell centres inside the triangle's footprint.
  const det = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
  const eps = 1e-6;
  const [i0, i1] = [Math.floor(Math.max(clip.minX, Math.min(a.x, b.x, c.x)) / CELL), Math.floor(Math.min(clip.maxX, Math.max(a.x, b.x, c.x)) / CELL)];
  const [k0, k1] = [Math.floor(Math.max(clip.minZ, Math.min(a.z, b.z, c.z)) / CELL), Math.floor(Math.min(clip.maxZ, Math.max(a.z, b.z, c.z)) / CELL)];
  for (let i = i0; i <= i1; i++) {
    for (let k = k0; k <= k1; k++) {
      const x = (i + HALF) * CELL;
      const z = (k + HALF) * CELL;
      const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / det;
      const w = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / det;
      if (u < -eps || w < -eps || u + w > 1 + eps) continue;
      const y = a.y + (b.y - a.y) * u + (c.y - a.y) * w;
      const v = verdict(near, killY, x, y, z);
      if (v.kind === 'falls' && far(v)) out.push({ x, y, z, drop: v.drop, source, material });
    }
  }
}

const HALF = 0.5;
const CENTI = 100;

const XYZ = 3;

/**
 * Every triangle of a geometry in world space, with the y of its shading normal (the vertex normals' mean, which is
 * what lighting reads; the winding where there are none) and its material layer if it has one.
 */
function* triangles(g: BufferGeometry, world?: Object3D): Generator<[Vector3, Vector3, Vector3, number, number]> {
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const layer = g.getAttribute('matLayer');
  const index = g.getIndex();
  const count = index ? index.count : pos.count;
  const at = (i: number): Vector3 => {
    const v = new Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
    return world ? v.applyMatrix4(world.matrixWorld) : v;
  };
  const normal = (i: number): Vector3 => {
    const v = new Vector3(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    return world ? v.transformDirection(world.matrixWorld) : v;
  };
  for (let t = 0; t + 2 < count; t += XYZ) {
    const [i, j, k] = index ? [index.getX(t), index.getX(t + 1), index.getX(t + 2)] : [t, t + 1, t + 2];
    const [a, b, c] = [at(i), at(j), at(k)];
    const facing = nrm ? normal(i).add(normal(j)).add(normal(k)).y : new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).y;
    yield [a, b, c, facing, layer ? layer.getX(i) : -1];
  }
}

type Tri = readonly [Vector3, Vector3, Vector3, number, string, string];

/**
 * The samples with no drawn matter between DETAIL and ROOM over them. Nobody stands under a stack's cap or a lintel,
 * whatever holds it up: this drops the inner faces of stacked boxes (a chimney's brick under its soot under its cap).
 */
function uncapped(samples: readonly Sample[], drawn: Iterable<Tri>): Sample[] {
  const columns = new Map<number, Sample[]>();
  const column = (i: number, k: number) => i * KEY + k;
  // Blocks of PATCH × PATCH columns holding a sample: a big triangle (a field, a roof) skips the empty ones.
  const patches = new Set<number>();
  for (const s of samples) {
    const [i, k] = [Math.floor(s.x / CELL), Math.floor(s.z / CELL)];
    const list = columns.get(column(i, k)) ?? [];
    list.push(s);
    columns.set(column(i, k), list);
    patches.add(column(Math.floor(i / PATCH), Math.floor(k / PATCH)));
  }
  const capped = new Set<Sample>();
  const eps = 1e-6;
  for (const [a, b, c] of drawn) {
    const det = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(det) < eps) continue;
    const [i0, i1] = [Math.floor(Math.min(a.x, b.x, c.x) / CELL), Math.floor(Math.max(a.x, b.x, c.x) / CELL)];
    const [k0, k1] = [Math.floor(Math.min(a.z, b.z, c.z) / CELL), Math.floor(Math.max(a.z, b.z, c.z) / CELL)];
    for (let i = i0; i <= i1; i++) {
      for (let k = k0; k <= k1; k++) {
        if (!patches.has(column(Math.floor(i / PATCH), Math.floor(k / PATCH)))) {
          k = Math.max(k, (Math.floor(k / PATCH) + 1) * PATCH - 1);
          continue;
        }
        const list = columns.get(column(i, k));
        if (!list) continue;
        const x = (i + HALF) * CELL;
        const z = (k + HALF) * CELL;
        const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / det;
        const w = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / det;
        if (u < -eps || w < -eps || u + w > 1 + eps) continue;
        const y = a.y + (b.y - a.y) * u + (c.y - a.y) * w;
        for (const s of list) if (y > s.y + DETAIL && y < s.y + ROOM) capped.add(s);
      }
    }
  }
  return samples.filter((s) => !capped.has(s));
}

/** The top face of a dressing volume as two triangles at `y`. */
function topOf(v: BoxVolume, y: number): [Vector3, Vector3, Vector3][] {
  const c = Math.cos(v.yaw);
  const s = Math.sin(v.yaw);
  const corner = (i: number, k: number) => new Vector3(
    v.centre.x + (i * v.size.x * c) / 2 + (k * v.size.z * s) / 2, y, v.centre.z - (i * v.size.x * s) / 2 + (k * v.size.z * c) / 2,
  );
  const [a, b, d, e] = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  return [[a, d, b], [a, e, d]];
}

/**
 * Cluster unsupported samples into surfaces (cells touching side or corner, within a Y_CELL of height) and keep the
 * part of each that reads as somewhere to stand: the cells inside a BLOCK × BLOCK square of the surface that falls
 * at least WALKABLE.drop.
 */
function surfaces(samples: readonly Sample[]): Unsupported[] {
  const key = (i: number, j: number, k: number) => `${i},${j},${k}`;
  const cells = new Map<string, Sample[]>();
  for (const s of samples) {
    if (s.drop < rules.drop) continue;
    const k = key(Math.floor(s.x / CELL), Math.floor(s.y / Y_CELL), Math.floor(s.z / CELL));
    const list = cells.get(k) ?? [];
    list.push(s);
    cells.set(k, list);
  }
  const seen = new Set<string>();
  const out: Unsupported[] = [];
  for (const start of cells.keys()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const group: string[] = [start];
    for (let g = 0; g < group.length; g++) {
      const [i, j, k] = (group[g] ?? '').split(',').map(Number) as [number, number, number];
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          for (let dk = -1; dk <= 1; dk++) {
            const n = key(i + di, j + dj, k + dk);
            if (cells.has(n) && !seen.has(n)) {
              seen.add(n);
              group.push(n);
            }
          }
        }
      }
    }
    // The standing part: columns covered by some BLOCK × BLOCK square that lies wholly on the surface.
    const columns = new Set(group.map((g) => {
      const [i, , k] = g.split(',');
      return `${i},${k}`;
    }));
    const core = new Set<string>();
    for (const c of columns) {
      const [i, k] = c.split(',').map(Number) as [number, number];
      const square: string[] = [];
      for (let di = 0; di < block(); di++) for (let dk = 0; dk < block(); dk++) square.push(`${i + di},${k + dk}`);
      if (square.every((s) => columns.has(s))) for (const s of square) core.add(s);
    }
    const area = core.size * CELL * CELL;
    if (area < rules.area) continue;
    const pts = group.flatMap((g) => cells.get(g) ?? []).filter((p) => core.has(`${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`));
    const min: [number, number] = [Infinity, Infinity];
    const max: [number, number] = [-Infinity, -Infinity];
    let drop = Infinity;
    for (const p of pts) {
      min[0] = Math.min(min[0], p.x);
      min[1] = Math.min(min[1], p.z);
      max[0] = Math.max(max[0], p.x);
      max[1] = Math.max(max[1], p.z);
      drop = Math.min(drop, p.drop);
    }
    const round = (n: number) => Math.round(n * CENTI) / CENTI;
    out.push({
      source: [...new Set(pts.map((p) => p.source))].sort().join(' + '),
      materials: [...new Set(pts.map((p) => p.material))].sort(),
      x: round((min[0] + max[0]) / 2), y: round(pts.reduce((s, p) => s + p.y, 0) / pts.length), z: round((min[1] + max[1]) / 2),
      min: [round(min[0]), round(min[1])], max: [round(max[0]), round(max[1])], area: round(area), drop: round(drop),
    });
  }
  return out.sort((a, b) => b.area - a.area);
}

/** Every walkable-looking surface the renderer draws with no collision under it. */
export function auditCollisions(map: MapData, strict = false): Unsupported[] {
  rules = strict ? GROUND : WALKABLE;
  clip = { minX: map.bounds.min.x, maxX: map.bounds.max.x, minZ: map.bounds.min.z, maxZ: map.bounds.max.z };
  try {
    return audit(map, strict);
  } finally {
    rules = WALKABLE;
    clip = { minX: -Infinity, maxX: Infinity, minZ: -Infinity, maxZ: Infinity };
  }
}

function audit(map: MapData, strict: boolean): Unsupported[] {
  const near = colliders(map);
  const samples: Sample[] = [];
  const overlaps = (a: Vector3, b: Vector3, c: Vector3) => Math.max(a.x, b.x, c.x) >= clip.minX && Math.min(a.x, b.x, c.x) <= clip.maxX && Math.max(a.z, b.z, c.z) >= clip.minZ && Math.min(a.z, b.z, c.z) <= clip.maxZ;
  const add = (a: Vector3, b: Vector3, c: Vector3, facing: number, source: string, material: string) => {
    if (overlaps(a, b, c)) triangleSamples(near, map.killY, a, b, c, facing, source, material, samples);
  };

  // The Environment layer: which generator drew each triangle, from the bucket sizes after each one.
  const marks = new Map<string, { name: string; until: number }[]>();
  const world = generate(map, (name, w) => {
    for (const [k, b] of w.buckets) {
      const list = marks.get(k) ?? [];
      list.push({ name, until: b.mesher.triangles });
      marks.set(k, list);
    }
  });
  const built = [...world.buckets].flatMap(([k, b]) => {
    const g = b.pass === 'cutout' ? null : b.mesher.build();
    return g ? [{ g, stages: marks.get(k) ?? [] }] : [];
  });
  // The blockout: the prims, climbs and stations the environment leaves to it (environment/index.ts blockoutOf).
  const blockout = buildBlockout(blockoutOf(map, [...world.covered]), getMaterialLibrary('low'));
  blockout.root.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  blockout.root.traverse((o) => {
    // Shadow proxies (D-LEVEL-029) draw only into the shadow map.
    if (!(o instanceof Mesh) || o instanceof InstancedMesh || o.layers.mask === 1 << SHADOW_LAYER) return;
    const materials: Material[] = Array.isArray(o.material) ? o.material : [o.material];
    if (!materials.every((m) => m.alphaTest > 0 || m.transparent)) meshes.push(o);
  });
  function* drawn(): Generator<Tri> {
    for (const { g, stages } of built) {
      let t = 0;
      for (const [a, b, c, facing, layer] of triangles(g)) {
        const stage = stages.find((s) => t < s.until)?.name ?? 'environment';
        yield [a, b, c, facing, `environment/${stage}`, MATERIAL_IDS[layer] ?? 'unknown'];
        t++;
      }
    }
    for (const o of meshes) for (const [a, b, c, facing, layer] of triangles(o.geometry as BufferGeometry, o)) yield [a, b, c, facing, 'blockout', MATERIAL_IDS[layer] ?? o.name];
  }
  for (const [a, b, c, facing, source, material] of drawn()) add(a, b, c, facing, source, material);

  // The dressing descriptor: balcony decks (their top is DECK over the volume's bottom) and landing boards.
  for (const d of map.dressing?.buildings ?? []) {
    for (const v of d.balconies) for (const [a, b, c] of topOf(v, v.centre.y - v.size.y / 2 + DECK)) add(a, b, c, 1, 'dressing/balcony', 'deck');
    for (const v of d.landings) for (const [a, b, c] of topOf(v, v.centre.y + v.size.y / 2)) add(a, b, c, 1, 'dressing/landing', 'board');
  }

  // Strict: only the ground materials; a deck over them doesn't excuse a hole (nothing is capped away).
  const hits = surfaces(strict ? samples.filter((s) => GROUND_MATERIALS.has(s.material)) : uncapped(samples, drawn()));
  blockout.dispose();
  return hits;
}
