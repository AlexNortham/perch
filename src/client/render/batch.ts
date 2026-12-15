/**
 * The instancing and level-of-detail framework (style guide §11.3, §11.4). Owner: Rendering & VFX.
 *
 * - `CellBatch`: static unique geometry merged per material kind per 64 × 64 m cell, in distance bands (`near`
 *   pieces such as props and trims under 0.5 m hide beyond 40 m, `mid` beyond 90 m, `far` always draw), with baked
 *   vertex AO across neighbouring cells. One draw call per cell, kind and band; frustum culling per cell.
 * - `LodInstances`: any mesh repeated 8 or more times becomes instances, bucketed every frame by frustum and camera
 *   distance into one InstancedMesh per LOD level (one draw call per level, however many instances).
 * - `updateBands` / `LodInstances.update` run each frame from the renderer, with 10 % hysteresis on every switch.
 *
 *   const batch = new CellBatch();
 *   batch.add(paint(wallGeometry, 'brick'), { band: 'far' });
 *   batch.add(paint(sillGeometry, 'ashlar'), { band: 'near' });
 *   const root = batch.build(lib, 'terrace-row');           // then each frame: updateBands(root, cameraPosition)
 */
import { Box3, BufferAttribute, Frustum, Group, InstancedMesh, Matrix4, Mesh, Sphere, Vector3 } from 'three';
import type { BufferGeometry, Camera, Color, Material, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bakeAOAllSteps, compactSteps } from './materials';
import { runNow } from '../app/stages';
import type { MaterialKind, MaterialLibrary } from './materials';
import { CELL, LOD, SHADOW_LAYER } from './constants';

export type Band = 'near' | 'mid' | 'far';
export const BAND_DISTANCE: Readonly<Record<Band, number>> = { near: LOD.near, mid: LOD.mid, far: Infinity };

export interface PieceOptions {
  /** 'shadow': a plain shadow-casting proxy, drawn only in the sun's shadow pass (layer SHADOW_LAYER). */
  readonly kind?: MaterialKind | 'shadow';
  readonly band?: Band;
  /** Casts shadows (§11.4: only geometry ≥ 0.5 m; cards at High only). Default: opaque yes, cutout no. */
  readonly cast?: boolean;
  /** Take part in the ray-traced AO bake (default: opaque primary forms, band 'far'). Huge pieces opt out. */
  readonly rays?: boolean;
}

/** One mesh per cell, kind and band; inside it, the pieces that take the ray AO bake and those that don't. */
interface Bucket {
  readonly baked: BufferGeometry[];
  readonly plain: BufferGeometry[];
  readonly kind: MaterialKind | 'shadow';
  readonly band: Band;
  cast: boolean;
  readonly cell: string;
}

const ATTRS = ['position', 'normal', 'uv', 'matLayer', 'color'] as const;
const SIZES: Readonly<Record<(typeof ATTRS)[number], number>> = { position: 3, normal: 3, uv: 2, matLayer: 1, color: 3 };

/** Give a painted geometry exactly the library's attributes (non-indexed) so any two merge. */
function normalise(g: BufferGeometry): BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) if (!(ATTRS as readonly string[]).includes(name)) out.deleteAttribute(name);
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  const n = out.getAttribute('position').count;
  for (const name of ATTRS) {
    if (!out.getAttribute(name)) out.setAttribute(name, new BufferAttribute(new Float32Array(n * SIZES[name]).fill(name === 'color' ? 1 : 0), SIZES[name]));
  }
  return out;
}

export class CellBatch {
  private readonly buckets = new Map<string, Bucket>();
  private readonly centre = new Vector3();
  /**
   * With `shadowProxies`, painted meshes cast no shadows; pieces added with kind 'shadow' (plain collision-sized
   * shapes) cast instead, a fraction of the triangles in the shadow pass (§11.3: at most half the main pass).
   * `coarse` builds a far version (D-LEVEL-029): no ray AO bake and no shadow pieces (the detailed batch casts).
   */
  constructor(private readonly cellSize: number = CELL.size, private readonly opts: { readonly shadowProxies?: boolean; readonly coarse?: boolean } = {}) {}

  /** Queue a painted geometry (world space). The batch owns it from here. */
  add(geometry: BufferGeometry, opts: PieceOptions = {}): void {
    const kind = opts.kind ?? 'opaque';
    const band = opts.band ?? 'far';
    const cast = opts.cast ?? kind === 'opaque';
    if (kind === 'shadow' && this.opts.coarse) return;
    const rays = !this.opts.coarse && (opts.rays ?? (kind === 'opaque' && band === 'far'));
    geometry.computeBoundingBox();
    geometry.boundingBox?.getCenter(this.centre);
    const cell = `${Math.floor(this.centre.x / this.cellSize)},${Math.floor(this.centre.z / this.cellSize)}`;
    const key = `${cell}:${kind}:${band}`;
    let b = this.buckets.get(key);
    if (!b) {
      b = { baked: [], plain: [], kind, band, cast, cell };
      this.buckets.set(key, b);
    }
    // A mesh casts if any of its pieces does (pieces that shouldn't, such as small trims, go in their own band).
    b.cast ||= cast;
    if (kind === 'shadow') {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
      b.plain.push(g);
      return;
    }
    (rays ? b.baked : b.plain).push(normalise(geometry));
  }

  /**
   * Merge every bucket into a mesh, bake ray AO into opaque cells (neighbouring cells occlude), and return them in
   * a group. `ground` adds nothing here: bake contact gradients per piece with bakeAO before adding.
   */
  build(lib: MaterialLibrary, name: string): Group {
    return runNow(this.buildSteps(lib, name));
  }

  /** build() as a stepped job: it yields between buckets and bake chunks (runSliced, D-RENDER-019). */
  *buildSteps(lib: MaterialLibrary, name: string): Generator<unknown, Group, void> {
    const root = new Group();
    root.name = name;
    const merge = (list: BufferGeometry[]): BufferGeometry | null => {
      const g = list.length === 1 ? list[0] : list.length > 1 ? mergeGeometries(list) : null;
      if (list.length > 1) for (const p of list) p.dispose();
      g?.computeBoundingBox();
      return g ?? null;
    };
    const merged: { b: Bucket; baked: BufferGeometry | null; plain: BufferGeometry | null }[] = [];
    for (const b of this.buckets.values()) {
      merged.push({ b, baked: merge(b.baked), plain: merge(b.plain) });
      yield;
    }
    const occluders = merged.filter(({ b }) => b.kind === 'opaque' && b.band === 'far').flatMap(({ baked, plain }) => [baked, plain]).filter((g): g is BufferGeometry => g !== null);
    // One bake for every cell: a shared voxel grid, each occluder voxelised once.
    const baked = merged.map((m) => m.baked).filter((g): g is BufferGeometry => g !== null);
    yield* bakeAOAllSteps(baked, { occluders, reach: CELL.aoReach, voxel: CELL.aoVoxel, underside: false });
    for (const { b, baked, plain } of merged) {
      const mergedG = baked && plain ? mergeGeometries([baked, plain]) : (baked ?? plain);
      if (baked && plain) {
        baked.dispose();
        plain.dispose();
      }
      if (!mergedG) continue;
      // Weld and pack: indexed, small attribute types (vertex memory, W5b joint pass with the Environment Artist).
      const g = yield* compactSteps(mergedG);
      const mesh = new Mesh(g, b.kind === 'cutout' ? lib.cutout : lib.opaque);
      mesh.name = `${name}:${b.cell}:${b.kind}:${b.band}`;
      mesh.userData['cell'] = b.cell;
      if (b.kind === 'shadow') {
        mesh.layers.set(SHADOW_LAYER);
        mesh.castShadow = true;
        mesh.userData['budget'] = 'shadow';
        root.add(mesh);
        yield;
        continue;
      }
      mesh.castShadow = b.cast && !this.opts.shadowProxies;
      mesh.receiveShadow = true;
      if (b.kind === 'cutout') mesh.customDepthMaterial = lib.cutoutDepth;
      mesh.userData['band'] = BAND_DISTANCE[b.band];
      mesh.userData['budget'] = 'map';
      root.add(mesh);
      yield;
    }
    this.buckets.clear();
    return root;
  }
}

const eyeBox = new Vector3();

/** A far block's four cells in ring order, so any run of neighbours around it is one index range (D-LEVEL-030). */
const RING: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** A 2 × 2 block of far cells: its cells in ring order and one mesh per kind and band, each drawing a range of them. */
interface Block {
  readonly cells: readonly string[];
  readonly meshes: readonly Mesh[];
}

/**
 * Far LOD (D-LEVEL-029/030): a detailed cell whose nearest point is beyond `reach` hides and its block's far mesh draws
 * it instead (the shadow proxies stay). A block draws one ring run of cells, the longest run of far cells; a far cell
 * outside it stays detailed. Call after updateBands, with `coarse` prepared by prepareLod.
 */
export function updateLod(detail: Object3D, coarse: Object3D, eye: Vector3, reach: number): void {
  const blocks = coarse.userData['blocks'] as readonly Block[];
  const boxes = coarse.userData['boxes'] as ReadonlyMap<string, Box3>;
  const drawn = coarse.userData['drawn'] as Map<string, boolean>;
  for (const { cells, meshes } of blocks) {
    // Each cell's wish (null: no far geometry there), with hysteresis on what it drew last frame.
    const far = cells.map((c) => {
      const box = boxes.get(c);
      return box ? box.distanceToPoint(eye) > reach * (drawn.get(c) ? 1 - LOD.hysteresis : 1 + LOD.hysteresis) : null;
    });
    // The longest ring run holding no near cell (runs grow from each start until a near cell stops them).
    const best = { start: 0, length: 0, count: 0 };
    for (let start = 0; start < RING.length; start++) {
      let count = 0;
      for (let length = 1; length <= RING.length; length++) {
        const wish = far[(start + length - 1) % RING.length];
        if (wish === false) break;
        if (wish === true) count++;
        if (count > best.count) {
          best.start = start;
          best.length = length;
          best.count = count;
        }
      }
    }
    cells.forEach((c, i) => drawn.set(c, best.count > 0 && far[i] === true && (i - best.start + RING.length) % RING.length < best.length));
    for (const m of meshes) {
      const starts = m.userData['starts'] as readonly number[];
      const total = starts[RING.length] ?? 0;
      const from = starts[best.start] ?? 0;
      const end = best.start + best.length;
      const to = end <= RING.length ? (starts[end] ?? 0) : total + (starts[end - RING.length] ?? 0);
      m.geometry.setDrawRange(from, to - from);
      m.visible = best.count > 0 && to > from;
    }
  }
  for (const o of detail.children) {
    const cell = o.userData['cell'] as string | undefined;
    if (cell !== undefined && o.layers.mask !== 1 << SHADOW_LAYER && drawn.get(cell)) o.visible = false;
  }
}

/**
 * Merge a far CellBatch group (cells the size of the detailed ones) into 2 × 2 blocks for updateLod: per block, kind
 * and band one mesh whose index holds its cells in ring order, written twice; each cell's square for the distance.
 */
export function prepareLod(coarse: Group): void {
  const boxes = new Map<string, Box3>();
  const groups = new Map<string, { block: string; meshes: Map<string, Mesh> }>();
  for (const o of [...coarse.children]) {
    if (!(o instanceof Mesh)) continue;
    const cell = o.userData['cell'] as string;
    const [x = 0, z = 0] = cell.split(',').map(Number);
    // The cell's own square (heights from its pieces): a long piece reaching out of a far cell doesn't keep it near.
    o.geometry.computeBoundingBox();
    const box = boxes.get(cell) ?? new Box3(new Vector3(x * CELL.size, Infinity, z * CELL.size), new Vector3((x + 1) * CELL.size, -Infinity, (z + 1) * CELL.size));
    box.min.y = Math.min(box.min.y, o.geometry.boundingBox?.min.y ?? 0);
    box.max.y = Math.max(box.max.y, o.geometry.boundingBox?.max.y ?? 0);
    boxes.set(cell, box);
    const block = `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
    const key = `${block}:${o.name.split(':').slice(2).join(':')}`;
    const g = groups.get(key) ?? { block, meshes: new Map<string, Mesh>() };
    g.meshes.set(cell, o);
    groups.set(key, g);
    coarse.remove(o);
  }
  const blocks = new Map<string, { cells: string[]; meshes: Mesh[] }>();
  for (const [key, { block, meshes }] of groups) {
    const [bx = 0, bz = 0] = block.split(',').map(Number);
    const cells = RING.map(([dx, dz]) => `${bx * 2 + dx},${bz * 2 + dz}`);
    const parts = cells.map((c) => meshes.get(c)).filter((m): m is Mesh => m !== undefined);
    const first = parts[0];
    if (!first) continue;
    const merged = parts.length > 1 ? mergeGeometries(parts.map((m) => m.geometry)) : first.geometry;
    const index = merged?.index;
    if (!merged || !index) continue;
    const starts = [0];
    for (const c of cells) starts.push((starts[starts.length - 1] ?? 0) + (meshes.get(c)?.geometry.index?.count ?? 0));
    const twice = new (index.array.constructor as Uint32ArrayConstructor)(index.count * 2);
    twice.set(index.array);
    twice.set(index.array, index.count);
    merged.setIndex(new BufferAttribute(twice, 1));
    if (parts.length > 1) for (const m of parts) m.geometry.dispose();
    const mesh = new Mesh(merged, first.material);
    mesh.name = `${first.name.split(':')[0] ?? 'coarse'}:${key}`;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    if (first.customDepthMaterial) mesh.customDepthMaterial = first.customDepthMaterial;
    mesh.userData = { ...first.userData, cell: block, starts, cells };
    coarse.add(mesh);
    const b = blocks.get(block) ?? { cells, meshes: [] };
    b.meshes.push(mesh);
    blocks.set(block, b);
  }
  coarse.userData['blocks'] = [...blocks.values()];
  coarse.userData['boxes'] = boxes;
  coarse.userData['drawn'] = new Map<string, boolean>();
}
/** Show or hide band meshes under `root` by the eye's distance to each mesh's bounds, with LOD.hysteresis. */
export function updateBands(root: Object3D, eye: Vector3): void {
  for (const o of root.children) {
    const max = o.userData['band'] as number | undefined;
    if (max === undefined || max === Infinity || !(o instanceof Mesh)) continue;
    const box = o.geometry.boundingBox;
    if (!box) continue;
    const d = box.clampPoint(eye, eyeBox).distanceTo(eye);
    o.visible = d < max * (o.visible ? 1 + LOD.hysteresis : 1);
  }
}

export interface LodLevel {
  readonly geometry: BufferGeometry;
  /** Instances up to this camera distance use this level; the last level's distance caps drawing. */
  readonly maxDistance: number;
}

/**
 * Instances of one kind of thing with LOD levels: each frame (when the camera moved), instances are frustum-tested
 * and bucketed by distance into the InstancedMesh of their level.
 */
export class LodInstances {
  readonly root = new Group();
  private readonly meshes: InstancedMesh[];
  private readonly matrices: Matrix4[] = [];
  private readonly colours: (Color | null)[] = [];
  private readonly spheres: Sphere[] = [];
  private readonly level: number[] = [];
  private readonly radius: number;
  private readonly frustum = new Frustum();
  private readonly pv = new Matrix4();
  private readonly last = new Matrix4();
  private readonly pos = new Vector3();
  private dirty = true;

  constructor(private readonly levels: readonly LodLevel[], material: Material, private readonly capacity: number, opts: { name: string; cast?: boolean; depth?: Material }) {
    this.meshes = levels.map((l, i) => {
      const m = new InstancedMesh(l.geometry, material, capacity);
      m.count = 0;
      m.name = `${opts.name}:lod${i}`;
      m.castShadow = opts.cast ?? false;
      m.receiveShadow = true;
      // Culling is done here per instance; the mesh's own bounds would be one instance's.
      m.frustumCulled = false;
      if (opts.depth) m.customDepthMaterial = opts.depth;
      m.userData['budget'] = 'map';
      this.root.add(m);
      return m;
    });
    this.root.name = opts.name;
    const s = levels[0]?.geometry;
    s?.computeBoundingSphere();
    this.radius = s?.boundingSphere?.radius ?? 1;
  }

  get count(): number {
    return this.matrices.length;
  }

  add(matrix: Matrix4, colour: Color | null = null): void {
    if (this.matrices.length >= this.capacity) return;
    this.matrices.push(matrix.clone());
    this.colours.push(colour);
    // Instance colours from the start, not at the first update: they change the program, which relink links ahead.
    if (colour) for (const m of this.meshes) if (!m.instanceColor) m.setColorAt(0, colour);
    this.pos.setFromMatrixPosition(matrix);
    this.spheres.push(new Sphere(this.pos.clone(), this.radius * matrix.getMaxScaleOnAxis()));
    this.level.push(-1);
    this.dirty = true;
  }

  update(camera: Camera): void {
    this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.dirty && this.pv.equals(this.last)) return;
    this.last.copy(this.pv);
    this.dirty = false;
    this.frustum.setFromProjectionMatrix(this.pv);
    camera.getWorldPosition(this.pos);
    const counts = this.meshes.map(() => 0);
    for (let i = 0; i < this.matrices.length; i++) {
      const s = this.spheres[i];
      const m = this.matrices[i];
      if (!s || !m || !this.frustum.intersectsSphere(s)) continue;
      const d = Math.max(0, s.center.distanceTo(this.pos) - s.radius);
      const prev = this.level[i] ?? -1;
      let lv = this.levels.findIndex((l) => d < l.maxDistance * (prev >= 0 ? 1 + LOD.hysteresis : 1));
      if (prev >= 0 && lv > prev && d < (this.levels[prev]?.maxDistance ?? 0) * (1 + LOD.hysteresis)) lv = prev;
      this.level[i] = lv;
      const mesh = lv >= 0 ? this.meshes[lv] : undefined;
      if (!mesh) continue;
      const k = counts[lv] ?? 0;
      mesh.setMatrixAt(k, m);
      const c = this.colours[i];
      if (c) mesh.setColorAt(k, c);
      counts[lv] = k + 1;
    }
    this.meshes.forEach((m, i) => {
      m.count = counts[i] ?? 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }

  dispose(): void {
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.dispose();
    }
  }
}
