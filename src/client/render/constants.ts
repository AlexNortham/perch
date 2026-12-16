/** Rendering presentation constants (D-EP-009), to the art style guide (docs/art/style-guide.md, D-DIR-015). */
import type { Quality } from '../app/contracts';
import type { CylinderPrim } from '../../sim/core/contracts';

export interface QualityPreset {
  /** Cap on devicePixelRatio, times the render scale. */
  readonly maxPixelRatio: number;
  readonly renderScale: number;
  readonly antialias: boolean;
  /** Shadow-map size in texels; 0 = no shadows (§11.6: none, 1024 PCF, 2048 soft PCF). */
  readonly shadowMapSize: number;
  /** Exponential-squared fog density at ground level (§10.2: 0.0060 at Medium). */
  readonly fogDensity: number;
  /** Post-processing (§10.4): bloom on emissive, split tone and vignette; 'half' renders bloom at half size. */
  readonly post: 'none' | 'half' | 'full';
}

/** §11.6. Switching preset rebuilds the WebGL context (antialiasing is fixed at context creation). */
export const QUALITY_PRESETS: Readonly<Record<Quality, QualityPreset>> = {
  low: { maxPixelRatio: 1, renderScale: 0.75, antialias: false, shadowMapSize: 0, fogDensity: 0.0068, post: 'none' },
  medium: { maxPixelRatio: 1, renderScale: 1, antialias: true, shadowMapSize: 1024, fogDensity: 0.006, post: 'half' },
  high: { maxPixelRatio: 2, renderScale: 1, antialias: true, shadowMapSize: 2048, fogDensity: 0.0052, post: 'full' },
};

/**
 * Blue hour (§10.1, D-EP-055): the sun is below the horizon. The one shadow caster is the cool key of the bright
 * western sky, low and soft; the hemisphere carries most of the light.
 */
export const SUN = {
  elevationDeg: 30,
  /** Horizontal direction toward the key: south-west is −x (west) and −z (south). */
  azimuth: { x: -Math.SQRT1_2, z: -Math.SQRT1_2 },
  /** Key to fill about 1.5 : 1 (§10.1), in multiples of the surface colour (see LIGHT_UNIT). */
  intensity: 1.3,
  hemiIntensity: 1.35,
} as const;

/** §10.1–§10.2 colours (sRGB). They replace GDD §14.5's, so the renderer keeps its own copy. */
export const LIGHT = {
  sun: 0xa9c2ea,
  hemiSky: 0x5c86b6,
  hemiGround: 0x262c3a,
  /** Deep blue haze. */
  fog: 0x2b3f63,
} as const;

/** §10.2 sky: deep blue overhead, a warm afterglow low over the sunset side, dark cloud bands lit from below it. */
export const SKY = {
  zenith: 0x0c1636,
  horizon: 0x2f4a78,
  /** The horizon under the afterglow, and the afterglow itself just above it. */
  duskHorizon: 0x6c6f9c,
  afterglow: 0xe39a6c,
  /** Where the sun set: south-west, a few degrees under the horizon. */
  glowAzimuth: { x: -Math.SQRT1_2, z: -Math.SQRT1_2 },
  /** Afterglow falloff around its azimuth (higher = narrower), its height (sine of altitude) and strength. */
  glowPower: 3,
  glowHeight: 0.09,
  glowStrength: 0.85,
  cloud: 0x26324f,
  /** Cloud undersides toward the afterglow. */
  cloudLit: 0x8a6a78,
  /** Cloud bands: count, their elevation band (sine of altitude), strength. */
  cloudBands: 4,
  cloudLow: 0.06,
  cloudHigh: 0.38,
  cloudStrength: 0.45,
  cloudWidth: 0.025,
  /** Streaks around the sky per band, and a phase per band so bands don't line up. */
  cloudWaves: 5,
  cloudPhase: 1.7,
  /** Fraction of fog colour mixed into the horizon so distant ground meets the sky without a seam. */
  horizonHaze: 0.45,
  /** Gradient exponent: <1 brings the zenith colour down. */
  curve: 0.55,
  width: 512,
  height: 256,
} as const;

/**
 * Three's lights are physical (a directional light of intensity π lights a facing surface at its full colour); the
 * guide's numbers are art values, so they are scaled by this, then tone-mapped.
 */
export const LIGHT_UNIT = Math.PI;
export const TONE_EXPOSURE = 1.2;

/** Soft PCF filter radius in shadow-map texels. */
export const SHADOW_RADIUS = 1.2;
export const SHADOW_BIAS = -0.0004;
export const SHADOW_NORMAL_BIAS = 0.08;
/** How much of the key a shadow removes (1 = all): soft at blue hour, the sky lights the shadows (§10.1). */
export const SHADOW_INTENSITY = 0.6;
/** The shadow box follows the camera's target: half-size = camera-to-target distance × this, clamped. */
export const SHADOW_FIT = 1.1;
export const SHADOW_MIN_HALF = 45;
export const SHADOW_MAX_HALF = 240;
/** How far up the sun direction the shadow camera sits, and its depth range. */
export const SHADOW_DISTANCE = 400;
/** Shadow-only proxies live on this layer: the sun's shadow camera sees it, the main camera doesn't. */
export const SHADOW_LAYER = 1;
/** Proxy cylinders (trunks, columns) are this many sided. */
export const SHADOW_PROXY_SIDES = 8;
/** How far up-sun of the shadow box casters still matter: a 40 m wall at 24° throws its shadow about 100 m along the light. */
export const SHADOW_UPSUN = 100;

/**
 * Fog thins with camera height, like aerial haze: density × min(1, FOG_HEIGHT_REF / camera height). The player camera
 * gets the full density; the overview and top cameras see the whole map through light haze.
 */
export const FOG_HEIGHT_REF = 30;
/** exp2 fog is ~99% at density × distance = this: the far plane sits there. */
export const FOG_OPAQUE = 2.15;
export const NEAR = 0.1;
/** High cameras push the near plane out (depth precision for the overview): near = max(NEAR, height × this). */
export const NEAR_PER_HEIGHT = 0.005;
export const FAR_MIN = 300;
export const FAR_MAX = 3000;

/** Post-processing (§10.4): bloom picks up emissive only; a gentle warm/cool split tone and a 10 % vignette. */
export const POST = {
  /**
   * In scene-linear units before tone mapping: above the brightest lit surface at blue hour (a white bird, about 1.5),
   * below emissive layers (scaled by EMISSIVE_HDR), so only lights bloom. The guide's 0.9 is display-referred.
   */
  bloomThreshold: 2.2,
  bloomStrength: 0.45,
  bloomRadius: 0.4,
  /** Split tone: highlights lean warm, shadows cool, by this much. */
  warm: { r: 1.03, g: 1.0, b: 0.97 },
  cool: { r: 0.96, g: 0.99, b: 1.05 },
  vignette: 0.1,
  /** MSAA samples on the HDR scene target: High, and Medium (where the resolve costs an iGPU most). */
  samples: 4,
  samplesHalf: 2,
} as const;

/** §11.4: static architecture merges per 64 × 64 m cell; AO bakes across neighbouring cells. */
export const CELL = { size: 64, aoReach: 1.5, aoVoxel: 0.75 } as const;
/** §11.4 distance bands and the 10 % hysteresis on every LOD switch. */
export const LOD = { near: 40, mid: 90, hysteresis: 0.1 } as const;
/**
 * The map layer's far LOD (D-LEVEL-029/030): cells whose nearest point is beyond `reach` draw a plain version (no
 * bevels, trims, contact loops or subdivision; columns of `sides`), one draw call per 2 × 2 block and kind.
 */
export const COARSE = { reach: LOD.near, sides: 8 } as const;

/** Shape builders (shapes.ts). */
export const SHAPE = {
  /** Faces subdivide to at most this many metres (vertex AO resolution), and at most maxSegments per axis. */
  segment: 4,
  maxSegments: 24,
  minGap: 1e-3,
  /** A chamfer never takes more than this share of the smallest dimension. */
  maxChamferShare: 0.3,
  riser: 0.2,
  columnChamfer: 0.04,
  wideColumn: 1.5,
  columnSides: 16,
  columnSidesWide: 24,
  /** Trunks (§6.1): buttress flare at the base, ridged girth, a little taper. */
  flare: 1.4,
  flareHeight: 1.6,
  /** Extra rings through the flare (fractions of its height), then rings every 2 segments from flareAbove × it. */
  flareRingLow: 0.25,
  flareRingMid: 0.6,
  flareAbove: 1.5,
  taper: 0.25,
  rootLobes: 5,
  rootDepth: 0.3,
  barkLobe: 0.03,
  barkLobes: 11,
  trunkSides: 16,
  /** Leaf clumps: an LCG for card placement, shell bias, y squash, how far cards lean up, size spread. */
  lcgMul: 1664525,
  lcgAdd: 1013904223,
  lcgRange: 4294967296,
  shellBias: 0.35,
  clumpSquash: 0.75,
  cardUp: 0.6,
  cardSizeRange: 0.5,
  /** Clumps are dark inside, up to +15 % on the sun side (§6.1). */
  innerShade: 0.5,
  sunLift: 0.15,
  coreShare: 0.42,
  /** Icosphere subdivisions of a clump's opaque core (0: 20 triangles; the cards carry the silhouette). */
  coreDetail: 0,
  tubeSides: 6,
} as const;

/** How the map layer turns prims into architecture (blockout.ts). Sizes in metres. */
export const ART = {
  deg: 0.017453292519943295,
  hashA: 12.9898,
  hashB: 43758.5453,
  epsilon: 1e-9,
  seedStride: 31,
  /** Within this of a team's spawn centroid is its Home Roost. */
  baseRadius: 46,
  /** §4.3: chamfer 4 % of the smallest dimension, 2–15 cm. */
  chamferShare: 0.04,
  chamferMin: 0.02,
  chamferMax: 0.15,
  trimChamfer: 0.025,
  hedgeChamfer: 0.2,
  /** Pieces longer than this skip ray AO (ground slabs, perimeter walls). */
  hugePiece: 70,
  groundEps: 0.05,
  contactLoop: 0.3,
  dampLoop: 0.8,
  /** Only pieces this tall get the contact and damp loops; huge pieces subdivide this coarsely. */
  loopMinHeight: 1.5,
  hugeSegment: 16,
  /** Pieces inside a building footprint (shells, D-LEVEL-029) subdivide to this many metres: AO at room scale. */
  shellSegment: 8,
  topNormalY: 0.7,
  roofNormalY: 0.2,
  slabHeight: 0.8,
  slabFootprint: 3,
  thinWall: 1.2,
  mossAbove: 1,
  /** §5.1 trims on stone and brick masses at least this tall and this deep. */
  trimMinHeight: 3,
  trimMinFootprint: 0.4,
  /** A prim within this of a building footprint counts as inside it (the environment layer dresses it). */
  footprintMargin: 0.5,
  storey: 4,
  minTrimGap: 0.5,
  plinth: { height: 0.8, out: 0.07 },
  string: { height: 0.28, out: 0.14 },
  cornice: { height: 0.4, out: 0.18 },
  corniceSeed: 97,
  postRatio: 2.5,
  boardHeight: 0.5,
  stairMin: 0.26,
  stairMax: 0.87,
  fringeSpacing: 0.9,
  fringeMax: 120,
  fringeSize: 0.35,
  hedgeLeafTint: 0xa6bf8c,
  /** Canopy clumps from a foliage cylinder. */
  canopyMinClumps: 2,
  canopyMaxClumps: 6,
  canopyAreaPerClump: 18,
  clumpOfRadius: 0.55,
  clumpOfHeight: 0.6,
  cardsPerM2: 2.6,
  /** Low: this share of the cards, each this much bigger, so clumps keep their silhouette. */
  lowCards: 0.45,
  lowCardGrow: 1.4,
  canopyCard: 1.4,
  canopyTint: 0x8fae80,
  canopyTintAlt: 0x9fb784,
  canopyTintSalt: 3,
  coreTint: 0x5a6e4c,
  /** A bare trunk prim gets a crown: radius × this, height × crownHeight, centred crownLift radii above the top. */
  crownOfTrunk: 4.5,
  crownHeight: 0.9,
  crownLift: 0.15,
  /** §7.6 faded flock tints for base dressing (saturation ≤ 45 %, value ≤ 60 % after the albedo). */
  dawnFaded: 0xf0e4cc,
  duskFaded: 0xc8c8e2,
  /** Blue slate walls of the Dusk base from granite. */
  duskStoneTint: 0xa4b4e0,
} as const;

/** The crown ART gives a bare trunk (no foliage prim over it): the blockout and the dressing draw the same one. */
export function crownOf(p: CylinderPrim): CylinderPrim {
  const r = p.radius * ART.crownOfTrunk;
  return { ...p, material: 'foliage', solid: false, radius: r, height: r * ART.crownHeight, centre: { x: p.centre.x, y: p.centre.y + p.height / 2 + r * ART.crownLift, z: p.centre.z } };
}

/** Lanes (§2.5, `IXU64ax4IAY t0030`): calm paving with a kerb band of setts each side. */
export const LANE_ART = {
  segment: 4,
  kerb: 0.6,
  lift: 0.03,
  kerbLift: 0.01,
  /** Paving needs a walkable surface this close (m) under each corner, or that piece is left out. */
  ground: 0.35,
  tint: 0xe8e2d8,
  kerbTint: 0xf4efe6,
  paving: { hedgerow: 'flagstone', riverbank: 'flagstone', pinewood: 'earth' },
} as const;

/** Updraft stations (§1.4): mast, crossarm, pulley wheel and feather pennant. */
export const STATION_ART = {
  cable: 0.05,
  mast: 0.22,
  above: 1.6,
  arm: 1.8,
  armSection: 0.16,
  armAt: 0.55,
  wheel: 0.42,
  wheelTube: 0.07,
  wheelSides: 6,
  wheelSegments: 16,
  wheelUp: 0.1,
  pennant: { w: 0.5, h: 1.4 },
  pennantTint: 0xf3e3c3,
} as const;

/** Vines (§1.4): rope-wrapped frame posts, thick wavy stems, leaves and cream blossom. */
export const VINE_ART = {
  width: 1.2,
  off: 0.12,
  post: 0.08,
  stems: 3,
  stemSpread: 0.7,
  step: 0.6,
  waveFreq: 1.7,
  wave: 0.12,
  stem: 0.05,
  stemTint: 0x9a8a6a,
  clump: 0.3,
  cardsPerClump: 3,
  leafCard: 0.55,
  leafTint: 0x7f9a6a,
  blossomChance: 0.45,
  blossom: 0.14,
  blossomCards: 2,
  blossomOut: 0.1,
  blossomTint: 0xfff4dc,
} as const;

/** Seed stalls at shops (§5.6). */
export const SHOP_ART = {
  width: 3,
  roostScale: 1.5,
  post: 0.1,
  height: 2.6,
  rise: 1.1,
  overhang: 1.15,
  ringWidth: 0.6,
  ringLift: 0.025,
  ringSides: 48,
  awningSides: 4,
} as const;

/** Updraft cables run 12 m above the lane (GDD §3.7). */
export const UPDRAFT_HEIGHT = 12;
/** Chimneys: 1.5 m warm-air shafts (GDD §3.8). */
export const CHIMNEY_RADIUS = 1.5;

/** The forest and floor beyond the map (never collides). */
export const BACKDROP = {
  floorSize: 6000,
  floorY: -0.3,
  floorTint: 0x9aa58c,
  refDepth: 300,
  minScale: 0.4,
  margin: 28,
  rings: 3,
  ringSpacing: 22,
  treeSpacing: 20,
  stride: 7,
  scatter: 0.4,
  trunkRadius: 3.6,
  trunkHeight: 34,
  scaleMin: 0.75,
  scaleMax: 1.2,
  /** Canopy clumps as [x, y, z, radius] around the trunk top. */
  clumps: [
    { x: 0, y: 33, z: 0, r: 10 },
    { x: 7, y: 29, z: 4, r: 7 },
    { x: -6, y: 30, z: -5, r: 7.5 },
    { x: 3, y: 37, z: -6, r: 6.5 },
    { x: -4, y: 27, z: 7, r: 6 },
  ],
  cardsPerClump: 34,
  cardOfClump: 0.55,
  canopySeed: 4242,
  leafTint: 0x86a477,
  shadeMin: 0.75,
  trunkSeed: 3,
  /** Hash salts for per-tree yaw and canopy shade. */
  yawSalt: 3,
  shadeSalt: 4,
  shimmerSides: 16,
  shimmerColour: 0xffc890,
  shimmerStrength: 0.22,
} as const;

/**
 * The local Updraft ride (G16): screen-space speed lines. Feel gap limits: lines at most 3 px wide, 25 % strength,
 * 15 % of the screen height long, never inside the central 50 % of the screen. Speeds are in box-edge lengths per
 * second; a line runs from the central box edge out to (1 + reach) × it, then respawns.
 */
export const RIDE = {
  /** m/s: riding is 18 or 21 by lane, boosting 32.4 or 37.8 (sim UPDRAFT_CLAIM.rideSpeed × UPDRAFT.boostMult); above this the line counts as boosted. */
  boostSpeed: 27,
  colour: 0xdfeeff,
  boostColour: 0xffe2b8,
  count: 22,
  max: 44,
  width: 3,
  length: 0.15,
  alpha: 0.25,
  speedMin: 0.6,
  speedMax: 1.4,
  reach: 1.2,
  lengthMin: 0.4,
  stretch: 0.5,
  boostSpeedUp: 1.2,
  fadeIn: 0.25,
  fadeOut: 0.4,
  maxDt: 0.1,
  flicker: 0.5,
  /** The central 50 %: a box of half the width and height, so its half-size is a quarter of each. */
  boxDiv: 4,
  eps: 1e-3,
  segments: 8,
  rgb: 3,
  seed: 4711,
  lcgMul: 1664525,
  lcgAdd: 1013904223,
  lcgRange: 4294967296,
} as const;

/** Friend-or-foe overlays and the bird rim (GDD §14.4, style guide §8.7). */
export const IDENTITY = {
  outlinePx: 2,
  /** X-ray silhouettes: this much flat fill under a fresnel rim. */
  xrayFill: 0.06,
  rim: 0.25,
  rimLow: 0.15,
  rimColour: 0xffe6c0,
  /** Bird materials named with this prefix carry their own rim (models/bird-material.ts). */
  rimmedPrefix: 'bird-',
  /** Draw order: x-rays after the world and before bodies, so only pixels walls hide pass the greater test. */
  xrayOrder: 1,
  bodyOrder: 2,
} as const;

/** Scoreboard portraits (D-EP-041): framing, light and size. */
export const PORTRAIT = {
  size: 128,
  samples: 4,
  rgba: 4,
  entityId: -100,
  settleFrames: 12,
  settleDt: 0.1,
  fovDeg: 24,
  near: 0.05,
  far: 50,
  halfTurnDeg: 180,
  /** Three-quarter view from the bird's right, a little above the eyes. */
  yawDeg: 28,
  rise: 0.12,
  /** Aim this many head radii below the head centre; frame this many head radii plus body radii. */
  aimDrop: 0.8,
  frameRadii: 2.2,
  frameBody: 0.35,
  sky: 0xc8d4ea,
  ground: 0x5a5040,
  hemi: 1.6,
  ambientColour: 0xffffff,
  ambient: 0.35,
  key: 0xffe2b8,
  keyIntensity: 3.2,
  keyDir: { x: 1.5, y: 2, z: 2.5 },
  rim: 0xffe6c0,
  rimIntensity: 2.6,
  rimDir: { x: -2, y: 1.5, z: -2.5 },
} as const;

/** Allied invisible heroes (ghosts) draw at this opacity; the local hero fades out as the camera comes within LOCAL_FADE_M of its head. */
export const GHOST_OPACITY = 0.35;
export const LOCAL_FADE_M = 1;
/** Height of the local hero's head above its feet for the fade distance. */
export const LOCAL_HEAD_M = 1.6;

/**
 * World health bars (bars.ts): sizes in px at 1080 lines (scaled with the window), lift above the feet in metres (or
 * per metre of radius for creatures), and the distance band over which each fades out.
 */
export const BARS = {
  unit: { w: 34, h: 4, lift: 1.65, fadeFrom: 40, fadeTo: 55 },
  creature: { w: 42, h: 5, lift: 0, perRadius: 2.4, fadeFrom: 40, fadeTo: 55 },
  roc: { w: 140, h: 9, lift: 0, perRadius: 1.6, fadeFrom: 90, fadeTo: 120 },
  hero: { w: 76, h: 7, lift: 2.55, fadeFrom: 70, fadeTo: 100 },
  /** The dark backing shows this many px round the bar, at this opacity; the empty part of the bar is this dark. */
  border: 1,
  backing: 0.72,
  empty: 0.16,
  /** Shield after the health, pale. */
  shield: 0xe8f2ff,
  /** Hero labels: level badge and name heights in px, the gap above the bar. */
  badge: 13,
  name: 13,
  gap: 3,
  /** Off-screen margin (NDC) beyond which a bar is not drawn. */
  margin: 1.1,
  capacity: 2048,
  /** The atlas: size, its white cell, glyph cells and the font size they are drawn at. */
  atlas: { width: 1024, height: 256, white: 4, cellW: 20, cellH: 32, font: 24, pad: 6, outline: 4 },
  lines: 1080,
} as const;
