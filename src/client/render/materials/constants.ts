/** Material library presentation constants (style guide §7, §11.5, §11.6). */
import type { Quality } from '../../app/contracts';

export interface MaterialTier {
  /** Albedo (and normal) layer size in texels; a 2 m tile at 256 is 128 px/m. */
  readonly size: number;
  /** Packed AO/roughness/metalness layer size. */
  readonly ormSize: number;
  /** PBR (albedo + ORM) or Lambert with albedo only. */
  readonly pbr: boolean;
  readonly normal: boolean;
  readonly anisotropy: number;
  /** Cards use alpha-to-coverage where the frame has MSAA. */
  readonly alphaToCoverage: boolean;
}

/**
 * §11.6 tiers. Medium generates 256² layers (128 px/m on a 2 m tile) so all 37 layers generate in about a second;
 * High generates 512² (the guide's 256 px/m) with normal maps (D-RENDER-011).
 */
export const MATERIAL_TIERS: Readonly<Record<Quality, MaterialTier>> = {
  low: { size: 128, ormSize: 128, pbr: false, normal: false, anisotropy: 1, alphaToCoverage: false },
  medium: { size: 256, ormSize: 128, pbr: true, normal: false, anisotropy: 4, alphaToCoverage: true },
  high: { size: 512, ormSize: 256, pbr: true, normal: true, anisotropy: 8, alphaToCoverage: true },
};

/** §7.1 anti-tiling: world-space value variation, two octaves (wavelengths in metres), ± strength. */
export const MACRO_VARIATION = { strength: 0.07, far: 7, near: 2.3 } as const;
/** Emissive layers (art values 0.6–1.0, §5.2) scale by this in scene-linear light, so they clear the bloom threshold. */
export const EMISSIVE_HDR = 8;
/**
 * Blue hour (§10.1, §10.5): the scenery's albedo is scaled by this, so under the same light it sits darker than the
 * birds, structures and effects, which do not use the library. Emissive layers keep their full strength.
 */
export const DUSK_ALBEDO = 0.72;
/** §7.3: the sky environment map's strength on metal and glass. */
export const ENV_INTENSITY = 0.4;
/** Water scrolls this many tiles per second along u and v. */
export const WATER_FLOW = { u: 0.02, v: 0.013 } as const;
/** Texture workers: at most this many, one fewer than the cores (this many cores assumed when unknown). */
export const TEXTURE_WORKERS = { max: 4, fallbackCores: 4 } as const;
/**
 * Placeholder layers (one texel each) until the generated ones arrive: the base colour as sRGB bytes, the alpha
 * index, neutral ORM and a flat normal.
 */
export const PLACEHOLDER = { byte: 255, alpha: 3, roughness: 204, flat: 128 } as const;
/** compactGeometry: weld keys (positions to 1 mm, other attributes to 1/1000), hash constants, packing ranges. */
export const COMPACT = {
  /** A stepped weld may pause every this many vertices. */
  stepEvery: 8192,
  positionSteps: 1000,
  attributeSteps: 1000,
  hashSeed: -2128831035,
  hashPrime: 16777619,
  int8: 127,
  uint8: 255,
  uint16Max: 65535,
} as const;
/** Cards: the alpha cut-out (§8.2). */
export const ALPHA_CUTOFF = 0.5;
/** §4.4 per-piece colour: value ±5 %, hue ±3° (applied as a warm/cool tilt); hash constants for the seed. */
export const PIECE_VARIATION = { value: 0.05, hueDeg: 3, fullTurnDeg: 360, hueTilt: 6, hashA: 12.9898, hashB: 43758.5453 } as const;

/**
 * Baked AO (§7.4): concave edges 25–35 % darker (concave × occluded share), faces under overhangs 30 %, the 0.3 m
 * ground-contact band 35 %, and the §5.8 damp gradient (20 % at the foot, gone by 0.8 m) on walls.
 */
export const AO = {
  voxel: 0.25,
  reach: 1.5,
  rays: 5,
  /** π(3 − √5): spreads the ray directions evenly. */
  goldenAngle: 2.399963229728653,
  /** Start rays this many voxels off the surface so a face doesn't occlude itself. */
  lift: 1.2,
  /** Bits in the voxel grid before the voxel grows (64 M bits = 8 MB). */
  maxVoxels: 64_000_000,
  voxelGrowth: 1.25,
  /** Voxelising stops splitting a triangle once its edges are this many voxels long. */
  leafVoxels: 2.5,
  /** The mask of space near baked vertices is this many voxels per cell (and never finer than the reach). */
  coarseVoxels: 4,
  /** A stepped bake may pause every this many triangles or vertices. */
  stepEvery: 384,
  /** Sample points that agree to 1 cm share one trace; keys pack x, y, z (±200 m) into one safe integer. */
  keyScale: 100,
  keyOffset: 20_000,
  keySpan: 40_000,
  concave: 0.75,
  downFacing: -0.5,
  underside: 0.3,
  wallNormalY: 0.7,
  contact: 0.35,
  contactBand: 0.3,
  damp: 0.2,
  dampBand: 0.8,
  /** Cylinder mapping never uses a radius below this (thin posts). */
  minRadius: 0.05,
} as const;
