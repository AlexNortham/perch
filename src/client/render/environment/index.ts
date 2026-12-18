/**
 * The environment layer (style guide §1, §4–§7, §11; D-EP-047, D-EP-048). Owner: Environment Artist. Builds the
 * visual town over the Level Designer's collision: facades, roofs, interiors, bird street life, the jungle and the
 * dressing around objectives, all painted with the shared material library (../materials).
 *
 * Everything is merged per 32 m cell and detail band, then drawn through three BatchedMeshes (opaque, opaque that
 * casts shadows, alpha-tested cards): three draw calls for the whole layer with WEBGL_multi_draw, per-cell frustum
 * culling, and per-cell LOD by distance (bands, constants.ts). Adds no collision (D-EP-047).
 *
 *   const env = buildEnvironment(map, 'medium');
 *   scene.add(env.root);
 *   const blockout = buildBlockout(env.blockoutMap);   // the map without the prims the environment re-skins
 */
import { BatchedMesh, Box3, BufferAttribute, BufferGeometry, Group, Matrix4, Quaternion, Sphere, Vector3 } from 'three';
import type { Camera, Material } from 'three';
import type { MapData } from '../../../sim/core/contracts';
import type { Quality } from '../../app/contracts';
import { getMaterialLibrary } from '../materials';
import type { MaterialLibrary } from '../materials';
import { CAMERA } from '../../../sim/data/core';
import { GROUND } from '../../../sim/data/movement';
import { BAND_REACH, CAMERA_CLEAR, LOD_HYSTERESIS, bandShown } from './constants';
import type { Band } from './constants';
import type { Pass } from './world';
import { bake } from './bake';
import { roomSight } from './rooms';
import type { Baked, BakedEntry } from './bake';

export { generate } from './bake';

export interface EnvironmentStats {
  /** Triangles per band (all cells), and in total. */
  readonly triangles: readonly [number, number, number];
  readonly total: number;
  readonly cells: number;
}

export interface Environment {
  readonly root: Group;
  /** The map for the blockout: without the prims and climbs the environment draws itself. */
  readonly blockoutMap: MapData;
  readonly stats: EnvironmentStats;
  setQuality(q: Quality): void;
  dispose(): void;
}

interface Entry {
  readonly id: number;
  readonly band: Band;
  /** The room whose interior this is, or −1 (D-LEVEL-031: drawn only while the camera can see into it). */
  readonly room: number;
  readonly box: Box3;
  shown: boolean;
}

// ── Camera fade (visual-only dressing never sits between the camera and the hero) ───────────────────────────────

/**
 * The third-person camera looks along its boom past the hero: everything of this layer within `fade.near` m of the
 * camera, widening to `fade.far` m at the boom's far end (the hero, beside the view line by the shoulder offset),
 * is discarded, with a dithered rim so it fades rather than pops. The layer adds no collision, so anything there is
 * dressing the camera can pass through; the camera's own collision keeps walls out of that space.
 *
 * A face the camera sees from above that a bird could stand on (no steeper than GROUND.maxSlope: floors, treads,
 * rugs, tiles, litter lying flat) never fades: the hero stands on it, it does not hide the hero, and cutting it showed
 * the blockout's floor through the dressing's (D-ENV-007). Its normal is the triangle's own, from screen derivatives.
 */
const FADE_UNIFORMS = {
  uFadeCam: { value: new Vector3() },
  uFadeDir: { value: new Vector3(0, 0, -1) },
  uFadeLen: { value: CAMERA.boomMax + 1 },
};
const FADE_KEEP_MARGIN = 0.02;
/** The fade keeps faces whose world normal has |y| above this, seen from above: the sim's walkable slope, with a margin so
 * 45° chamfers and the derivatives' rounding keep too (leaf cards stand steeper, |y| at most 0.65). */
export const FADE_KEEP_NY = Math.cos(GROUND.maxSlope) - FADE_KEEP_MARGIN;
const FADE_DECL = /* glsl */ `
uniform vec3 uFadeCam;
uniform vec3 uFadeDir;
uniform float uFadeLen;
`;
const FADE_FRAG = /* glsl */ `
{
  vec3 fd = vMatWorld - uFadeCam;
  float ft = clamp( dot( fd, uFadeDir ), 0.0, uFadeLen );
  float fr = length( fd - uFadeDir * ft );
  float fR = mix( ${CAMERA_CLEAR.fade.near.toFixed(2)}, ${CAMERA_CLEAR.fade.far.toFixed(2)}, ft / uFadeLen );
  vec3 fn = normalize( cross( dFdx( vMatWorld ), dFdy( vMatWorld ) ) );
  bool standing = abs( fn.y ) > ${FADE_KEEP_NY} && fd.y < 0.0;
  if ( ! standing && dot( fd, uFadeDir ) < uFadeLen && fr < fR ) {
    float edge = clamp( ( fR - fr ) / ${CAMERA_CLEAR.fade.dither.toFixed(2)}, 0.0, 1.0 );
    float n = fract( sin( dot( floor( gl_FragCoord.xy ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    if ( n < edge ) discard;
  }
}
#include <alphatest_fragment>
`;
const fadeCache = new WeakMap<Material, Material>();

/** The library material with the camera fade added (one clone per library material, shared by every batch). */
function fading(base: Material): Material {
  const hit = fadeCache.get(base);
  if (hit) return hit;
  const m = base.clone();
  m.defines = { ...base.defines };
  m.userData = { ...base.userData };
  const inner = base.onBeforeCompile.bind(base);
  m.onBeforeCompile = (shader, renderer) => {
    inner(shader, renderer);
    Object.assign(shader.uniforms, FADE_UNIFORMS);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FADE_DECL}`)
      .replace('#include <alphatest_fragment>', FADE_FRAG);
  };
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()}:fade`;
  fadeCache.set(base, m);
  baseOf.set(m, base);
  return m;
}

/** Aim the fade along this frame's camera; keep the clone's environment map in step with the library's. */
function aimFade(camera: Camera, material: Material): void {
  FADE_UNIFORMS.uFadeCam.value.setFromMatrixPosition(camera.matrixWorld);
  FADE_UNIFORMS.uFadeDir.value.set(0, 0, -1).transformDirection(camera.matrixWorld);
  const base = baseOf.get(material);
  if (base && 'envMap' in base && 'envMap' in material && material.envMap !== base.envMap) {
    material.envMap = base.envMap;
    material.needsUpdate = true;
  }
}
const baseOf = new WeakMap<Material, Material>();

/** One pass's batch, an entry at a time: a generator, so a caller can give the page a turn between entries. */
function* batch(pass: Pass, baked: readonly BakedEntry[], lib: MaterialLibrary): Generator<void, { mesh: BatchedMesh; entries: Entry[] }> {
  const verts = baked.reduce((s, e) => s + e.position.length / XYZ, 0);
  const index = baked.reduce((s, e) => s + e.index.length, 0);
  const mesh = new BatchedMesh(Math.max(1, baked.length), Math.max(1, verts), Math.max(1, index), fading(pass === 'cutout' ? lib.cutout : lib.opaque));
  mesh.name = `environment-${pass}`;
  mesh.castShadow = pass === 'cast';
  mesh.receiveShadow = true;
  if (pass === 'cutout') mesh.customDepthMaterial = lib.cutoutDepth;
  // The batch spans the map; cells are culled one by one.
  mesh.frustumCulled = false;
  const entries: Entry[] = [];
  for (const e of baked) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(e.position, XYZ, true));
    g.setAttribute('normal', new BufferAttribute(e.normal, XYZ, true));
    g.setAttribute('uv', new BufferAttribute(e.uv, 2));
    g.setAttribute('color', new BufferAttribute(e.color, XYZ, true));
    g.setAttribute('matLayer', new BufferAttribute(e.matLayer, 1));
    g.setIndex(new BufferAttribute(e.index, 1));
    // Culling bounds in the packed space, given rather than measured (the vertex data goes after upload, below).
    const [x0, y0, z0, x1, y1, z1] = e.box as [number, number, number, number, number, number];
    const c = new Vector3(e.centre[0], e.centre[1], e.centre[2]);
    const box = new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
    g.boundingBox = box.clone().translate(c.clone().negate()).applyMatrix4(new Matrix4().makeScale(1 / e.extent, 1 / e.extent, 1 / e.extent));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere());
    const id = mesh.addInstance(mesh.addGeometry(g));
    mesh.setMatrixAt(id, new Matrix4().compose(c, new Quaternion(), new Vector3(e.extent, e.extent, e.extent)));
    g.dispose();
    entries.push({ id, band: e.band, room: e.room, box, shown: true });
    yield;
  }
  // The batch copies the half-float uv bits as they are; tell WebGL what they are.
  const uv = mesh.geometry.getAttribute('uv') as unknown as { isFloat16BufferAttribute?: boolean } | undefined;
  if (uv) uv.isFloat16BufferAttribute = true;
  // Memory (W7): once WebGL holds the batch, the CPU copy goes; a lost context rebuilds it from the map (below).
  for (const a of [...Object.values(mesh.geometry.attributes), mesh.geometry.index]) {
    if (a instanceof BufferAttribute) a.onUpload(release);
  }
  return { mesh, entries };
}

/** Drop an uploaded attribute's array, keeping its type (the batch reads the index's bytes per element). */
function release(this: BufferAttribute): void {
  this.array = this.array.slice(0, 0);
}

const XYZ = 3;

/** Run a generator to its end at once. */
function finish<T>(g: Generator<void, T>): T {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** Bake in a Web Worker so the page stays responsive; inline where a worker cannot run. */
function bakeLater(map: MapData): { covered: Promise<readonly number[]>; baked: Promise<Baked> } {
  let covered: (c: readonly number[]) => void = () => undefined;
  const early = new Promise<readonly number[]>((resolve) => (covered = resolve));
  const baked = (async (): Promise<Baked> => {
    if (typeof Worker === 'undefined') return bake(map);
    let worker: Worker | null = null;
    try {
      const { default: BakeWorker } = await import('./bake.worker?worker&inline');
      const w = (worker = new BakeWorker());
      return await new Promise<Baked>((resolve, reject) => {
        // First what the layer covers, then the geometry.
        w.onmessage = (e: MessageEvent<Baked | { covered: number[] }>) => ('passes' in e.data ? resolve(e.data) : covered(e.data.covered));
        w.onerror = (e) => reject(new Error(e.message));
        w.postMessage(map);
      });
    } catch (err) {
      console.warn('PERCH environment: baking on the main thread, the worker failed:', err);
      return bake(map);
    } finally {
      worker?.terminate();
    }
  })();
  // Without a worker (or if it failed) the covered set comes with the geometry.
  void baked.then((b) => covered(b.covered));
  return { covered: early, baked };
}

/** The map for the blockout: without the prims and climbs the environment draws itself. */
export function blockoutOf(map: MapData, covered: readonly number[]): MapData {
  const skip = new Set(covered);
  return {
    ...map,
    prims: map.prims.filter((_, i) => !skip.has(i)),
    // Vines are drawn as flowering vines in rope frames (§1.4).
    climbs: map.climbs.filter((c) => c.kind !== 'vine'),
    // Updraft stations are the environment's woven masts; the blockout keeps the cables.
    updrafts: map.updrafts.map((u) => ({ ...u, stations: [] })),
  };
}

function* environment(map: MapData, quality: Quality, baked: Baked): Generator<void, Environment> {
  let lib = getMaterialLibrary(quality);
  let reach = BAND_REACH[quality];
  const sight = roomSight(map);
  const root = new Group();
  root.name = 'environment';
  // Its own §11.3 category: the batch geometry holds every cell and band, so mesh-level counts are capacity, not drawn.
  root.userData['budget'] = 'environment';
  let meshes: BatchedMesh[] = [];
  let disposed = false;
  // The canvas whose lost-and-restored context needs the batches rebuilt (their CPU copies are gone).
  let canvas: HTMLCanvasElement | null = null;
  // The old batches' GL objects died with the old context: drop them without deleting them.
  const restore = (): void => {
    void bakeLater(map).baked.then((b) => {
      if (!disposed) finish(draw(b, false));
    });
  };
  function* draw(b: Baked, dispose = true): Generator<void> {
    const next: BatchedMesh[] = [];
    for (const { pass, entries: baked } of b.passes) {
      if (baked.length === 0) continue;
      const { mesh, entries } = yield* batch(pass, baked, lib);
      const cam = new Vector3();
      const cull = mesh.onBeforeRender.bind(mesh);
      // Per-cell LOD before the batch's own culling (the shadow pass reuses the last frame's choice).
      mesh.onBeforeRender = (renderer, scene, camera: Camera, geometry, material: Material, group) => {
        if (!canvas) {
          canvas = renderer.domElement;
          canvas.addEventListener('webglcontextrestored', restore);
        }
        cam.setFromMatrixPosition(camera.matrixWorld);
        aimFade(camera, mesh.material as Material);
        sight.update(cam);
        for (const e of entries) {
          if (e.band === 2) continue;
          const show = bandShown(e.band, e.box.distanceToPoint(cam), reach, e.shown ? 1 + LOD_HYSTERESIS : 1 - LOD_HYSTERESIS) && (e.room < 0 || sight.seen(e.room));
          if (show !== e.shown) {
            e.shown = show;
            mesh.setVisibleAt(e.id, show);
          }
        }
        cull(renderer, scene, camera, geometry, material, group);
      };
      next.push(mesh);
    }
    for (const m of meshes) {
      root.remove(m);
      if (dispose) m.dispose();
    }
    meshes = next;
    for (const m of meshes) root.add(m);
  }
  yield* draw(baked);

  const triangles = baked.triangles;
  const blockoutMap = blockoutOf(map, baked.covered);

  return {
    root,
    blockoutMap,
    stats: { triangles, total: triangles[0] + triangles[1] + triangles[2], cells: meshes.reduce((s, m) => s + m.instanceCount, 0) },
    setQuality(q) {
      lib = getMaterialLibrary(q);
      reach = BAND_REACH[q];
      for (const m of meshes) {
        m.material = fading(m.name.endsWith('cutout') ? lib.cutout : lib.opaque);
        if (m.customDepthMaterial) m.customDepthMaterial = lib.cutoutDepth;
      }
    },
    dispose() {
      disposed = true;
      canvas?.removeEventListener('webglcontextrestored', restore);
      for (const m of meshes) m.dispose();
    },
  };
}

/** Build the layer at once (tests, tools, and a map after the first). */
export function buildEnvironment(map: MapData, quality: Quality): Environment {
  return finish(environment(map, quality, bake(map)));
}

/**
 * The layer's build as steps for `runSliced` (D-ARCH-031, D-RENDER-019). The geometry starts baking in a Web Worker
 * at this call, so it overlaps whatever runs before the steps do. `blockoutMap` resolves as soon as the worker knows
 * what the layer covers (before it packs the geometry), so the blockout can build meanwhile; the steps await the
 * geometry (a yielded promise), then batch on the main thread an entry at a time.
 */
export function buildEnvironmentSteps(map: MapData, quality: Quality): { blockoutMap: Promise<MapData>; steps: Generator<unknown, Environment, void> } {
  const out: { baked?: Baked } = {};
  const { covered, baked } = bakeLater(map);
  const baking = baked.then((b) => {
    out.baked = b;
  });
  return {
    blockoutMap: covered.then((c) => blockoutOf(map, c)),
    steps: (function* steps(): Generator<unknown, Environment, void> {
      yield baking;
      return yield* environment(map, quality, out.baked!);
    })(),
  };
}
