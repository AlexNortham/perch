/**
 * The renderer (client contract `Renderer`): a golden-hour Three.js scene (style guide §10) with the map layer
 * (blockout.ts, painted from the material library), one model per entity from the ModelKit (entities.ts), kit
 * structure models at the map's anchors before a match spawns them, and post-processing at Medium and High.
 * Owner: Rendering & VFX.
 */
import {
  BatchedMesh,
  BoxGeometry,
  CubeTexture,
  ShaderLib,
  ShaderMaterial,
  UniformsUtils,
  CanvasTexture,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  FogExp2,
  Frustum,
  Group,
  HalfFloatType,
  HemisphereLight,
  InstancedMesh,
  MeshDepthMaterial,
  FrontSide,
  BackSide,
  DoubleSide,
  Material,
  LinearSRGBColorSpace,
  MathUtils,
  Matrix4,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Object3D, Side, Texture } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ViewFlag } from '../../sim/core/contracts';
import type { EntityView, HeroId, MapData, PlayerTeam } from '../../sim/core/contracts';
import { STRUCTURE_BODY, STRUCTURE_RADIUS } from '../../sim/data/world';
import type { CameraPose, Frame, ModelKit, Quality, Renderer } from '../app/contracts';
import { blockoutSteps } from './blockout';
import { buildEnvironment, buildEnvironmentSteps } from './environment';
import type { Environment } from './environment';
import type { Blockout } from './blockout';
import { createEntityLayer } from './entities';
import { registerHost } from '../app/render-host';
import { deferWork, runNow, runSliced } from '../app/stages';
import type { RenderHost } from '../app/render-host';
import {
  FAR_MAX,
  FAR_MIN,
  FOG_HEIGHT_REF,
  FOG_OPAQUE,
  IDENTITY,
  LIGHT,
  LIGHT_UNIT,
  NEAR,
  NEAR_PER_HEIGHT,
  POST,
  QUALITY_PRESETS,
  SHADOW_BIAS,
  SHADOW_DISTANCE,
  SHADOW_LAYER,
  SHADOW_UPSUN,
  SHADOW_FIT,
  SHADOW_INTENSITY,
  SHADOW_MAX_HALF,
  SHADOW_MIN_HALF,
  SHADOW_NORMAL_BIAS,
  SHADOW_RADIUS,
  SKY,
  SUN,
  TONE_EXPOSURE,
} from './constants';
import { FIXTURE_MAP } from './fixture';
import { getMaterialLibrary } from './materials';
import { createModelKit } from './models';
import { gradeOutput } from './grade';
import { RideOverlay } from './ride';
import { createUpdraftOwners } from './updraft-owners';
import type { UpdraftOwners } from './updraft-owners';
import { HealthBars } from './bars';
import { identityResolution, rimStrength } from './identity';
import { portraits, registerPortraitSource, uiPortraits } from './portraits';
import { placeholderPortraits, setPortraitProvider } from '../ui/portraits';

export { DAWN_COLOURS, DUSK_COLOURS, TEAM_COLOURS } from '../app/palette';

/** Per-category counts for the §11.3 budget tables (dev builds). */
export interface BudgetReport {
  readonly calls: number;
  readonly triangles: number;
  readonly categories: Readonly<Record<string, { meshes: number; triangles: number }>>;
  readonly textureMB: number;
}

declare global {
  interface Window {
    /** Dev builds only, for measurement: the last frame's draw calls and triangles (all passes), a live quality switch and a §11.3 budget breakdown. */
    __perchRender?: { info(): { calls: number; triangles: number }; setQuality(q: Quality): void; budget(): BudgetReport; portrait(hero: HeroId, team: PlayerTeam): string | null };
  }
}

const DEG = MathUtils.DEG2RAD;
const RGBA = 4;
const BYTE = 255;
/** Shadow box half-sizes snap to this step so the texel size (and edge shimmer) only changes in jumps. */
const SHADOW_HALF_STEP = 5;
const UP = new Vector3(0, 1, 0);
/** Stands in for each post pass's full-screen triangle when its program is linked ahead (relink): position and uv only. */
const QUAD = new PlaneGeometry(2, 2).deleteAttribute('normal');
/** Stands in for three's background box (WebGLBackground, a cube texture background) when relink links its program. */
const BACKGROUND = ((): Mesh => {
  const { uniforms = {}, vertexShader = '', fragmentShader = '' } = ShaderLib.backgroundCube ?? {};
  const m = new ShaderMaterial({ name: 'BackgroundCubeMaterial', uniforms: UniformsUtils.clone(uniforms), vertexShader, fragmentShader, side: BackSide, depthTest: false, depthWrite: false, fog: false });
  const env = m.uniforms['envMap'];
  if (env) env.value = new CubeTexture();
  Object.defineProperty(m, 'envMap', { get: () => env?.value as unknown });
  const g = new BoxGeometry(1, 1, 1).deleteAttribute('normal').deleteAttribute('uv');
  return new Mesh(g, m);
})();
/** The shadow pass's side for each material side (three's WebGLShadowMap). */
const SHADOW_SIDE: Record<Side, Side> = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide };
const TO_SUN = new Vector3(SUN.azimuth.x * Math.cos(SUN.elevationDeg * DEG), Math.sin(SUN.elevationDeg * DEG), SUN.azimuth.z * Math.cos(SUN.elevationDeg * DEG)).normalize();
/** Horizontal direction of the afterglow (the sun has set there). */
const TO_GLOW = new Vector3(SKY.glowAzimuth.x, 0, SKY.glowAzimuth.z).normalize();
const MB = 1_048_576;
/** The ?renderTeams demo: three a side, 3 m apart, each side this far either side of the target. */
const TEAM_DEMO = { size: 3, spacing: 3, depth: 2, firstId: 9001 } as const;
const TRI = 3;
/** Texture memory is reported to 0.1 MB. */
const MB_STEPS = 10;

/**
 * Equirectangular blue-hour sky (§10.2): deep blue overhead, a warm afterglow low over the sunset side, dark cloud
 * bands lit from below on that side, and the blue haze below the horizon. Painted a column per step (a stepped job:
 * about 100 ms in one piece).
 */
function* skyTexture(): Generator<unknown, CanvasTexture, void> {
  const { width, height } = SKY;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const tex = new CanvasTexture(canvas);
  if (!ctx) return tex;
  const img = ctx.createImageData(width, height);
  // Raw sRGB components (no conversion to linear): the canvas is sRGB.
  const c = (hex: number): Color => new Color().setHex(hex, LinearSRGBColorSpace);
  const fog = c(LIGHT.fog);
  const zenith = c(SKY.zenith);
  const glow = c(SKY.afterglow);
  const cloud = c(SKY.cloud);
  const cloudLit = c(SKY.cloudLit);
  const out = new Color();
  const lit = new Color();
  for (let x = 0; x < width; x++) {
    yield;
    // Three's equirect lookup: u = atan2(z, x) / 2π + ½.
    const theta = ((x + 1 / 2) / width - 1 / 2) * 2 * Math.PI;
    // How far round toward the sunset this column faces: 1 under the afterglow, 0 opposite it.
    const toward = Math.max(0, Math.cos(theta) * TO_GLOW.x + Math.sin(theta) * TO_GLOW.z) ** SKY.glowPower;
    const horizon = c(SKY.horizon).lerp(c(SKY.duskHorizon), toward).lerp(fog, SKY.horizonHaze);
    for (let y = 0; y < height; y++) {
      const alt = (1 / 2 - (y + 1 / 2) / height) * Math.PI;
      const up = Math.sin(alt);
      if (up <= 0) {
        out.copy(fog);
      } else {
        out.copy(horizon).lerp(zenith, up ** SKY.curve);
        let band = 0;
        for (let b = 0; b < SKY.cloudBands; b++) {
          const centre = SKY.cloudLow + ((SKY.cloudHigh - SKY.cloudLow) * (b + 1 / 2)) / SKY.cloudBands;
          const streak = 1 / 2 + Math.sin(theta * (SKY.cloudWaves + b * 2) + b * SKY.cloudPhase) / 2;
          band += Math.exp(-(((up - centre) / SKY.cloudWidth) ** 2)) * streak * streak;
        }
        out.lerp(lit.copy(cloud).lerp(cloudLit, toward), Math.min(1, band) * SKY.cloudStrength);
        out.lerp(glow, Math.min(1, toward * Math.exp(-up / SKY.glowHeight) * SKY.glowStrength));
      }
      img.data.set([out.r * BYTE, out.g * BYTE, out.b * BYTE, BYTE], (y * width + x) * RGBA);
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.colorSpace = SRGBColorSpace;
  tex.mapping = EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

/** A structure view for a map anchor, so the menu and blockout scenes show the real models, not placeholders. */
function anchorView(map: MapData, i: number): EntityView | null {
  const a = map.structures[i];
  if (!a) return null;
  const radius = STRUCTURE_RADIUS[a.type];
  return {
    id: -1 - i, kind: 'structure', team: a.team, type: a.type, pos: a.pos, vel: { x: 0, y: 0, z: 0 }, yaw: a.yaw, pitch: 0, radius,
    hp: 1, maxHp: 1, shield: 0, flags: 0, mode: null, seenBy: 3,
    structure: { type: a.type, lane: a.lane, phase: 1, target: null, body: { radius, height: STRUCTURE_BODY[a.type].height }, weakPoint: null },
  } as EntityView;
}

/**
 * Dev only (?renderTeams): three allies and three enemies around the camera target, so team identification can be
 * judged at 40 m (G18) while bots don't yet leave spawn. The middle enemy is revealed (x-ray through walls).
 */
function withTeams(frame: Frame, pose: CameraPose): Frame {
  const local = frame.curr.heroes.find((h) => h.id === frame.curr.localHero)?.team ?? 'dawn';
  const other = local === 'dawn' ? 'dusk' : 'dawn';
  const { target: t, position: c } = pose;
  const yaw = Math.atan2(c.x - t.x, c.z - t.z);
  const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  const types = ['shrike', 'albatross', 'kingfisher', 'owl', 'pelican', 'starling'] as const;
  const extra = types.map((type, i): EntityView => {
    const enemy = i >= TEAM_DEMO.size;
    const k = (i % TEAM_DEMO.size) - 1;
    const back = enemy ? -TEAM_DEMO.depth : TEAM_DEMO.depth;
    return {
      id: TEAM_DEMO.firstId + i, kind: 'hero', team: enemy ? other : local, type, pos: { x: t.x + rx * k * TEAM_DEMO.spacing + fx * back, y: t.y, z: t.z + rz * k * TEAM_DEMO.spacing + fz * back },
      vel: { x: 0, y: 0, z: 0 }, yaw, pitch: 0, radius: 0.5, hp: 1, maxHp: 1, shield: 0, flags: enemy && k === 0 ? ViewFlag.Revealed : 0, mode: null, seenBy: 3,
    } as EntityView;
  });
  const curr = { ...frame.curr, entities: [...frame.curr.entities, ...extra] };
  return { ...frame, prev: { ...frame.prev, entities: [...frame.prev.entities, ...extra] }, curr };
}

/** Counts for the §11.3 budget: meshes in the camera frustum, by the `budget` tag on them or an ancestor. */
function budgetOf(scene: Scene, camera: PerspectiveCamera, calls: number, triangles: number, textureMB: number): BudgetReport {
  const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const categories: Record<string, { meshes: number; triangles: number }> = {};
  const visit = (o: Object3D, tag: string): void => {
    if (!o.visible) return;
    const t = (o.userData['budget'] as string | undefined) ?? tag;
    if (o instanceof Mesh && (!o.frustumCulled || frustum.intersectsObject(o))) {
      const g = o.geometry;
      // A BatchedMesh draws only the entries its culling kept this frame (multi-draw counts), not its capacity.
      const drawn = o instanceof BatchedMesh ? (o as unknown as { _multiDrawCount: number; _multiDrawCounts: Int32Array }) : null;
      const tris = drawn ? Array.from(drawn._multiDrawCounts.subarray(0, drawn._multiDrawCount)).reduce((a, b) => a + b, 0) / TRI : Math.min(g.drawRange.count, (g.index ? g.index.count : g.getAttribute('position').count) - g.drawRange.start) / TRI;
      const n = o instanceof InstancedMesh ? o.count : 1;
      if (n > 0) {
        const c = (categories[t] ??= { meshes: 0, triangles: 0 });
        c.meshes++;
        c.triangles += tris * n;
      }
    }
    for (const child of o.children) visit(child, t);
  };
  visit(scene, 'other');
  return { calls, triangles, categories, textureMB };
}

/** The renderer, built at once (tests, tools). */
export function createRenderer(container: HTMLElement, map: MapData, quality: Quality): Renderer {
  return runNow(rendererSteps(container, map, quality));
}

/**
 * The renderer built in slices of main-thread time between frames, so the page never freezes while it loads; resolves
 * once its textures are in and its first shaders are compiled (D-RENDER-019). The app's `renderer` deferred job.
 */
export function createRendererAsync(container: HTMLElement, map: MapData, quality: Quality): Promise<Renderer> {
  return runSliced(rendererSteps(container, map, quality));
}

function* rendererSteps(container: HTMLElement, map: MapData, quality: Quality): Generator<unknown, Renderer, void> {
  let preset = QUALITY_PRESETS[quality];
  // Dev builds only, for frame-time diagnosis: ?renderOff=post,shadow,backdrop,cards switches parts off; scenery leaves
  // only the birds and units on black (masks for the readability captures).
  const off = import.meta.env.DEV ? (new URLSearchParams(location.search).get('renderOff') ?? '').split(',') : [];
  let lib = getMaterialLibrary(quality);
  let size = { width: Math.max(1, container.clientWidth), height: Math.max(1, container.clientHeight) };

  const scene = new Scene();
  const sky = yield* skyTexture();
  scene.background = sky;
  const fog = new FogExp2(LIGHT.fog, preset.fogDensity);
  scene.fog = fog;
  scene.add(new HemisphereLight(LIGHT.hemiSky, LIGHT.hemiGround, SUN.hemiIntensity * LIGHT_UNIT));
  const sun = new DirectionalLight(LIGHT.sun, SUN.intensity * LIGHT_UNIT);
  const shadowRight = new Vector3().crossVectors(UP, TO_SUN).normalize();
  const shadowUp = new Vector3().crossVectors(TO_SUN, shadowRight);
  sun.shadow.bias = SHADOW_BIAS;
  sun.shadow.normalBias = SHADOW_NORMAL_BIAS;
  sun.shadow.radius = SHADOW_RADIUS;
  sun.shadow.intensity = SHADOW_INTENSITY;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = SHADOW_DISTANCE * 2;
  sun.shadow.camera.layers.enable(SHADOW_LAYER);
  scene.add(sun, sun.target);

  let env: Texture | null = null;
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  const camera = new PerspectiveCamera(1, size.width / size.height, NEAR, FAR_MIN);

  const makeGl = (): WebGLRenderer => {
    rimStrength.value = preset.post === 'none' ? IDENTITY.rimLow : IDENTITY.rim;
    identityResolution.set(size.width, size.height);
    const r = new WebGLRenderer({ antialias: preset.antialias && preset.post === 'none', powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio) * preset.renderScale);
    r.setSize(size.width, size.height);
    r.toneMapping = NeutralToneMapping;
    r.toneMappingExposure = TONE_EXPOSURE;
    r.shadowMap.enabled = preset.shadowMapSize > 0 && !off.includes('shadow');
    r.shadowMap.type = preset.post === 'full' ? PCFSoftShadowMap : PCFShadowMap;
    // Counters add up over every pass of a frame (shadow, scene, bloom, output); render() resets them.
    r.info.autoReset = false;
    r.domElement.style.cssText = 'display:block;width:100%;height:100%';
    sun.castShadow = preset.shadowMapSize > 0 && !off.includes('shadow');
    sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    // §7.3: a small prefiltered environment from the sky, so metal and glass catch the sky instead of going black.
    const pmrem = new PMREMGenerator(r);
    env?.dispose();
    env = pmrem.fromEquirectangular(sky).texture;
    pmrem.dispose();
    lib.setEnvironment(env);
    composer?.dispose();
    composer = null;
    bloom = null;
    if (preset.post !== 'none' && !off.includes('post')) {
      const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: preset.antialias && !off.includes('msaa') ? (preset.post === 'full' ? POST.samples : POST.samplesHalf) : 0 });
      composer = new EffectComposer(r, target);
      composer.addPass(new RenderPass(scene, camera));
      const res = new Vector2(size.width, size.height).multiplyScalar(preset.post === 'half' ? 1 / 2 : 1);
      bloom = new UnrealBloomPass(res, POST.bloomStrength, POST.bloomRadius, POST.bloomThreshold);
      if (!off.includes('bloom')) composer.addPass(bloom);
      composer.addPass(gradeOutput(new OutputPass(), POST));
      composer.setPixelRatio(r.getPixelRatio());
      composer.setSize(size.width, size.height);
    }
    return r;
  };
  let gl = makeGl();
  container.appendChild(gl.domElement);
  yield;

  // Dev builds only, for framing renderer screenshots: ?renderFixture swaps the main map for the renderer's own test
  // map (fixture.ts); ?renderCam=x,y,z,tx,ty,tz fixes the camera position and target.
  const dev = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
  const devCam = (dev?.get('renderCam') ?? '').split(',').map(Number);
  const [cx, cy, cz, tx, ty, tz] = devCam;
  const devPose = tz !== undefined && devCam.every(Number.isFinite) && cx !== undefined && cy !== undefined && cz !== undefined && tx !== undefined && ty !== undefined
    ? { position: { x: cx, y: cy, z: cz }, target: { x: tx, y: ty, z: tz } }
    : null;

  const devTeams = dev?.has('renderTeams') ?? false;
  // Dev captures only (?renderReveal): draw every entity and its bar whatever the fog of war.
  const devReveal = dev?.has('renderReveal') ?? false;
  const kit: ModelKit = createModelKit({}, { library: () => lib, sliced: true });
  const entities = createEntityLayer(scene, kit);
  registerPortraitSource({ gl: () => gl, kit });
  setPortraitProvider(uiPortraits);
  /** The real structure models at the map's anchors, shown until a match spawns structures. */
  const anchors = new Group();
  anchors.name = 'structure-anchors';
  anchors.userData['budget'] = 'structures';
  scene.add(anchors);
  let anchorModels: { model: Object3D; view: EntityView }[] = [];

  let blockout: Blockout | null = null;
  /** The cables' ownership colours (D-SYS-018), rebuilt with the map. */
  let owners: UpdraftOwners | null = null;
  // The environment layer (Environment Artist, environment/): the blockout draws the map without what it re-skins.
  let layer: Environment | null = null;
  let layerQuality = quality;
  let current: MapData | null = null;
  // The first map's scenery is built without blocking the page, as its own deferred job (D-ARCH-031); a later map
  // (quality change, map switch) is built at once. `dressed` counts maps so a superseded job does nothing.
  let dressLater = true;
  let dressed = 0;
  function* setMapSteps(m: MapData): Generator<unknown, void, void> {
    const next = m.id === 'main' && dev?.has('renderFixture') ? FIXTURE_MAP : m;
    if (next === current) return;
    current = next;
    if (owners) scene.remove(owners.root);
    owners?.dispose();
    owners = createUpdraftOwners(next);
    scene.add(owners.root);
    const mine = ++dressed;
    /** Dresses the map with its environment; sliced, it yields between pieces and gives way to a newer map. */
    function* dress(env: Environment, sliced: boolean, ready?: Blockout): Generator<unknown, void, void> {
      if (mine !== dressed) {
        env.dispose();
        ready?.dispose();
        return;
      }
      if (blockout) {
        scene.remove(blockout.root);
        blockout.dispose();
        blockout = null;
      }
      if (layer) scene.remove(layer.root);
      layer?.dispose();
      layer = env;
      yield;
      const made = ready ?? (yield* blockoutSteps(env.blockoutMap, lib));
      if (mine !== dressed) {
        made.dispose();
        return;
      }
      made.root.traverse((o) => {
        if (off.includes('backdrop') && o.name.startsWith('backdrop')) o.visible = false;
        if (off.includes('cards') && o instanceof Mesh && o.material === lib.cutout) o.visible = false;
      });
      blockout = made;
      scene.add(env.root, made.root);
      // Draws wait while the new scenery's programs link off the main thread; a sliced build waits for them too.
      const linked = relink();
      if (sliced) yield linked;
    }
    // The first map's scenery starts baking in a worker now and is batched, then dressed, in slices in its job, so the
    // first screen stays responsive.
    if (dressLater) {
      const { blockoutMap, steps } = buildEnvironmentSteps(next, layerQuality);
      const first = function* (): Generator<unknown, void, void> {
        // The blockout needs only what the layer covers, which the worker posts before it packs the geometry: it
        // builds in slices meanwhile.
        const known: { map?: MapData } = {};
        yield blockoutMap.then((m) => {
          known.map = m;
        });
        const ready = yield* blockoutSteps(known.map!, lib);
        yield* dress(yield* steps, true, ready);
      };
      deferWork('environment', () => runSliced(first()));
    } else runNow(dress(buildEnvironment(next, layerQuality), false));
    dressLater = false;
    anchors.clear();
    anchorModels = [];
    // One structure model per step: each is a sizeable build, so the page gets a turn between them.
    for (let i = 0; i < next.structures.length; i++) {
      const view = anchorView(next, i);
      if (!view) continue;
      const model = kit.create(view);
      model.position.set(view.pos.x, view.pos.y, view.pos.z);
      model.rotation.y = view.yaw;
      anchors.add(model);
      anchorModels.push({ model, view });
      yield;
    }
  }
  const setMap = (m: MapData): void => runNow(setMapSteps(m));
  yield* setMapSteps(map);

  const host: RenderHost = { scene, beforeRender: null };
  /** Draw calls and triangles of the last completed frame, all passes (the dev counters read this). */
  const lastFrame = { calls: 0, triangles: 0 };
  const ride = new RideOverlay();
  const bars = new HealthBars();

  let shadowHalf = 0;
  const target = new Vector3();
  const centre = new Vector3();
  /** Fit the sun's shadow box around what the camera looks at, snapped to whole texels so edges don't shimmer. */
  const fitShadow = (pose: CameraPose): void => {
    if (!sun.castShadow) return;
    target.set(pose.target.x, pose.target.y, pose.target.z);
    const dist = target.distanceTo(centre.set(pose.position.x, pose.position.y, pose.position.z));
    const half = Math.ceil(Math.min(SHADOW_MAX_HALF, Math.max(SHADOW_MIN_HALF, dist * SHADOW_FIT)) / SHADOW_HALF_STEP) * SHADOW_HALF_STEP;
    if (half !== shadowHalf) {
      shadowHalf = half;
      const cam = sun.shadow.camera;
      [cam.left, cam.right, cam.top, cam.bottom] = [-half, half, half, -half];
      // Depth: from the up-sun reach of tall casters to the far side of the box; nothing beyond casts into view.
      cam.near = Math.max(1, SHADOW_DISTANCE - half - SHADOW_UPSUN);
      cam.far = SHADOW_DISTANCE + half;
      cam.updateProjectionMatrix();
    }
    const texel = (2 * half) / preset.shadowMapSize;
    const snap = (axis: Vector3): number => {
      const d = target.dot(axis);
      return Math.round(d / texel) * texel - d;
    };
    centre.copy(target).addScaledVector(shadowRight, snap(shadowRight)).addScaledVector(shadowUp, snap(shadowUp));
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(TO_SUN, SHADOW_DISTANCE);
  };

  /**
   * Links every program the next frame needs off the main thread (KHR_parallel_shader_compile) and holds draws until
   * they are ready, so new content never freezes a frame compiling shaders: the scene as the composer's RenderPass
   * draws it (into a render target, hence the bound target: no tone mapping, linear output) and the post passes' own
   * materials, each shadow caster's depth program and the background box's.
   */
  function relink(): Promise<unknown> {
    const post = new Scene();
    for (const pass of composer?.passes ?? []) {
      // OutputPass sets these defines at its first render (renderer's sRGB output, NeutralToneMapping from makeGl).
      if (pass instanceof OutputPass) pass.material.defines = { SRGB_TRANSFER: '', NEUTRAL_TONE_MAPPING: '' };
      for (const v of Object.values(pass) as unknown[]) for (const m of Array.isArray(v) ? (v as unknown[]) : [v]) if (m instanceof Material) post.add(new Mesh(QUAD, m));
    }
    gl.setRenderTarget(composer?.renderTarget1 ?? null);
    if (scene.background) scene.add(BACKGROUND);
    const jobs = [gl.compileAsync(scene, camera), gl.compileAsync(post, camera)];
    scene.remove(BACKGROUND);
    // The shadow pass draws each caster with a depth material set up from the caster's own (three's
    // WebGLShadowMap.getDepthMaterial); stand-ins set up the same way get the same programs, which are shared by key.
    const casters: [Mesh, Material | Material[]][] = [];
    scene.traverse((o) => {
      if (!(o instanceof Mesh) || !o.castShadow || Array.isArray(o.material)) return;
      const m = o.material as MeshDepthMaterial;
      const d = (o.customDepthMaterial as MeshDepthMaterial | undefined) ?? depthStandIns.get(m) ?? new MeshDepthMaterial();
      if (!o.customDepthMaterial) depthStandIns.set(m, d);
      d.side = m.shadowSide ?? SHADOW_SIDE[m.side];
      d.alphaTest = m.alphaToCoverage ? 1 / 2 : m.alphaTest;
      d.map = m.map ?? null;
      d.alphaMap = m.alphaMap ?? null;
      casters.push([o, o.material]);
      o.material = d;
    });
    // The shadow pass draws without a scene, so without fog.
    const fogged = scene.fog;
    scene.fog = null;
    const shadowTarget = new WebGLRenderTarget(1, 1);
    gl.setRenderTarget(shadowTarget);
    jobs.push(gl.compileAsync(scene, camera));
    scene.fog = fogged;
    for (const [o, m] of casters) o.material = m;
    shadowTarget.dispose();
    // On some GPUs (Intel Arc on ANGLE D3D11, 18/12) KHR_parallel_shader_compile never reports a program complete, so
    // compileAsync never resolves: without a cap the frame hold and the sliced scenery build waited forever and the
    // world never drew. After LINK_WAIT_MS draws go ahead and link on first use (a hitch at worst, never a blank world).
    const ready = Promise.race([Promise.all(jobs), new Promise((done) => setTimeout(done, LINK_WAIT_MS))]);
    gl.setRenderTarget(null);
    held = ready;
    const r = gl;
    void ready.then(() => {
      // First use checks each program and reads its uniforms with synchronous calls, which wait for the GPU process to
      // finish its queue: do it here, before the frame that uploads the new textures and buffers, not inside it.
      for (const program of r.info.programs ?? []) program.getUniforms();
      if (held === ready) held = null;
    });
    return ready;
  }
  let held: Promise<unknown> | null = null;
  /** The longest draws and builds wait for programs to link off the main thread (see relink). */
  const LINK_WAIT_MS = 1500;
  const depthStandIns = new WeakMap<Material, MeshDepthMaterial>();
  let warmed = false;

  const poseAnchors = (frame: Frame, show: boolean): void => {
    anchors.visible = show;
    if (!show) return;
    for (const { model, view } of anchorModels) kit.pose(model, view, frame);
  };

  const renderer: Renderer = {
    get canvas() {
      return gl.domElement;
    },
    render(frame, cameraPose) {
      const pose = devPose ? { ...cameraPose, ...devPose } : cameraPose;
      gl.info.reset();
      host.beforeRender?.(frame);
      const structures = entities.sync(devTeams ? withTeams(frame, pose) : frame, pose.position, devReveal);
      poseAnchors(frame, !structures);
      if (off.includes('scenery')) {
        scene.background = null;
        anchors.visible = false;
        if (layer) layer.root.visible = false;
        if (blockout) blockout.root.visible = false;
        for (const o of scene.children) if (o.userData['budget'] && o.userData['budget'] !== 'birds') o.visible = false;
      }

      // Haze thins with height: the player camera gets the full density, the overview cameras see the whole map.
      fog.density = preset.fogDensity * Math.min(1, FOG_HEIGHT_REF / Math.max(1, pose.position.y));
      camera.near = Math.max(NEAR, pose.position.y * NEAR_PER_HEIGHT);
      camera.far = Math.min(FAR_MAX, Math.max(FAR_MIN, FOG_OPAQUE / fog.density));
      // Settings and poses use horizontal FOV; Three wants vertical.
      const halfH = (pose.fovDeg * DEG) / 2;
      camera.fov = (2 * Math.atan(Math.tan(halfH) / camera.aspect)) / DEG;
      camera.updateProjectionMatrix();
      camera.position.set(pose.position.x, pose.position.y, pose.position.z);
      camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
      camera.updateMatrixWorld();
      const seconds = frame.prev.seconds + (frame.curr.seconds - frame.prev.seconds) * frame.alpha;
      blockout?.update(camera, seconds);
      owners?.update(frame);
      lib.tick(seconds);
      fitShadow(pose);
      // The first frame's models exist only now (entities.sync): link their programs before anything is drawn.
      if (!warmed) {
        warmed = true;
        void relink();
      }
      if (held) return;
      if (composer) composer.render();
      else gl.render(scene, camera);
      bars.render(gl, frame, camera, size.width, size.height, devReveal);
      ride.render(gl, frame, size.width, size.height);
      // The frame's own counts: one-off bakes between frames (portraits, the environment map) never count against it.
      lastFrame.calls = gl.info.render.calls;
      lastFrame.triangles = gl.info.render.triangles;
    },
    setMap,
    setQuality(q) {
      const next = QUALITY_PRESETS[q];
      if (next === preset) return;
      // Antialiasing is fixed when a WebGL context is created, so a new preset gets a new context.
      preset = next;
      lib = getMaterialLibrary(q);
      warmed = false;
      layerQuality = q;
      shadowHalf = 0;
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      const old = gl;
      gl = makeGl();
      old.domElement.replaceWith(gl.domElement);
      old.dispose();
      old.forceContextLoss();
      // The map layer is built per tier (§11.6: Low has no geometric bevels or trims): rebuild it, on the new context.
      const map = current;
      current = null;
      if (map) setMap(map);
    },
    resize(width, height) {
      size = { width: Math.max(1, width), height: Math.max(1, height) };
      gl.setSize(size.width, size.height);
      composer?.setSize(size.width, size.height);
      bloom?.setSize(size.width * (preset.post === 'half' ? 1 / 2 : 1), size.height * (preset.post === 'half' ? 1 / 2 : 1));
      identityResolution.set(size.width, size.height);
      camera.aspect = size.width / size.height;
      camera.updateProjectionMatrix();
    },
    dispose() {
      registerPortraitSource(null);
      setPortraitProvider(placeholderPortraits);
      blockout?.dispose();
      owners?.dispose();
      layer?.dispose();
      ride.dispose();
      bars.dispose();
      composer?.dispose();
      env?.dispose();
      gl.dispose();
    },
  };
  // The scene counts as built once its textures are in.
  yield lib.ready;
  registerHost(renderer, host);
  if (import.meta.env.DEV) {
    window.__perchRender = {
      info: () => ({ ...lastFrame }),
      setQuality: renderer.setQuality,
      portrait: (hero, team) => portraits.get(hero, team),
      budget: () => budgetOf(scene, camera, lastFrame.calls, lastFrame.triangles, Math.round((lib.textureBytes / MB) * MB_STEPS) / MB_STEPS),
    };
  }
  return renderer;
}
