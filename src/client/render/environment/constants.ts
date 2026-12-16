/** Environment presentation constants (style guide §4.3, §5.8, §7.4, §11.3–§11.6). Model dimensions are art data. */
import type { Quality } from '../../app/contracts';

/** Baked vertex shading (§5.8 weathering, §7.4 AO) and §4.4 per-piece variation. */
export const SHADE = {
  /** Ground contact: 35 % darker at the foot of a wall, gone by 0.3 m. */
  contact: 0.35,
  contactBand: 0.3,
  /** Ground damp: 20 % darker at the foot, gone by 0.8 m. */
  damp: 0.2,
  dampBand: 0.8,
  /** Faces pointing down (under eaves, sills, balconies) are this much darker. */
  underside: 0.3,
  downFacing: -0.5,
  /** Interiors are darker in ambient (§10.3). */
  interior: 0.72,
  /** §4.4: value ±5 %, and a warm/cool tilt standing in for hue ±3°. */
  pieceValue: 0.05,
  pieceTilt: 0.03,
  hashA: 12.9898,
  hashB: 43758.5453,
  /** A chamfer never takes more than this share of a half-extent. */
  maxBevelShare: 0.45,
  /** uv wrap of very thin tubes uses at least this radius (keeps rope texel density sane). */
  minTubeRadius: 0.02,
} as const;

/**
 * Detail bands (§11.4): band 0 is LOD0-only detail (trims, chamfered small pieces, small props, interiors), band 1
 * reaches LOD1 (frames, shutters, rails, medium props), band 2 is always drawn (skins, roofs, trees, landmarks).
 * Band 3 is bands 0 and 1 inside rooms (furniture, rugs, wall dressing), seen only from close by (D-LEVEL-029/030).
 * Bands 4 and 5 are band 2's leaf cards (crowns, canopy, ivy): band 4 in full within `leaf` m, band 5 beyond it
 * with one card in FAR_LEAF.keep, FAR_LEAF.grow times the size (D-LEVEL-031).
 * Visibility is the distance from the camera to the cell's bounds.
 */
export type Band = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const INTERIOR_BAND = 3;
export const LEAF_BAND = 4;
export const LEAF_FAR_BAND = 5;
/** Band 2's opaque pieces that have a cheaper far form: in full (6) within BAND_REACH.trim, the far form (7) beyond. */
export const TRIM_BAND = 6;
export const TRIM_FAR_BAND = 7;
export const BANDS: readonly Band[] = [0, 1, 2, INTERIOR_BAND, LEAF_BAND, LEAF_FAR_BAND, TRIM_BAND, TRIM_FAR_BAND];
/**
 * Band 7's far forms (D-LEVEL-031). A box loses its end faces: a pair under `face` m², on a box at least `long` times
 * that face's size along it, or thinner than `thin` m. Lathes, discs, tubes and radial trunks keep half their sides,
 * at least `sides`. Tubes and trunks keep every other ring, and tubes thinner than `wire` m go.
 */
export const FAR_TRIM = { face: 0.05, long: 4, thin: 0.03, sides: 3, wire: 0.025 } as const;
export const FAR_LEAF = { keep: 3, grow: 1.73, overlap: 0.9 } as const;

/**
 * The visible option (D-LEVEL-031), off: at Medium, band 7 from 25 m and the far leaves (band 5) from 30 m. A measured,
 * visible change kept for the user to weigh. On with PERCH_LOD=visible (Node) or VITE_PERCH_LOD=visible (the client).
 */
export const VISIBLE_LOD = ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.PERCH_LOD
  ?? (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_PERCH_LOD) === 'visible';
/**
 * Show distances (m) of bands 0, 1, 3 (`interior`) and 4 (`leaf`) per quality; band 2 is always drawn, and leaf
 * cards stop altogether at `cards` m (Low: band 4 to 60 m, no band 5). Low draws band 2 only (§11.6: no trims). Band 6 gives
 * way to its far form, band 7, at `trim` m: 35 and 50 m both measured unchanged by the pixel difference (D-LEVEL-031).
 */
export const BAND_REACH: Readonly<Record<Quality, { readonly near: number; readonly mid: number; readonly interior: number; readonly leaf: number; readonly cards: number; readonly trim: number }>> = {
  low: { near: 0, mid: 0, interior: 0, leaf: 60, cards: 60, trim: Infinity },
  medium: { near: 30, mid: 50, interior: 20, leaf: 200, cards: Infinity, trim: 35, ...(VISIBLE_LOD && { leaf: 30, trim: 25 }) },
  high: { near: 45, mid: 100, interior: 30, leaf: 300, cards: Infinity, trim: 50 },
};
/** §11.4: 10 % hysteresis on every switch. */
export const LOD_HYSTERESIS = 0.1;

/** Is a band drawn at distance d (m) from its cell's bounds? h scales the reach (the hysteresis: above 1 if shown). */
export function bandShown(band: Band, d: number, reach: (typeof BAND_REACH)[Quality], h = 1): boolean {
  if (band === 2) return true;
  // Band 5 stands in for band 4 beyond it, taking over a little early (its bigger cards' bounds sit nearer).
  if (band === LEAF_FAR_BAND) return reach.leaf < reach.cards && d < reach.cards && d > reach.leaf * FAR_LEAF.overlap * (2 - h);
  // Band 7 takes over exactly where band 6 stops (the hysteresis mirrored), so the two never draw together.
  if (band === TRIM_FAR_BAND) return d > reach.trim * (2 - h);
  return d < h * (band === 0 ? reach.near : band === 1 ? reach.mid : band === INTERIOR_BAND ? reach.interior : band === TRIM_BAND ? reach.trim : Math.min(reach.leaf, reach.cards));
}
/** Geometry is bucketed in square cells of this size (m), so distant detail drops out cell by cell. */
export const CELL = 32;

/** Visual pieces may project this far beyond a collision face (§5 intro); skins sit just proud of the prims. */
export const PROUD = { skin: 0.03, max: 0.25 } as const;

/**
 * Camera clearance (the player's first sight): visual-only dressing stays out of a cylinder round every spawn and shop
 * (boom plus shoulder plus `margin` wide, `height` tall), and fades within `fade` of the camera-to-hero line at runtime.
 */
export const CAMERA_CLEAR = { margin: 2.5, height: 9, fade: { near: 1.0, far: 1.4, dither: 0.25 } } as const;
/**
 * A Thicket camp: its creatures stand within THICKET.spreadM (1.8 m) of the anchor, so nothing of the layer stands over
 * `yard` (that plus a badger's body); leaves, canopy and brambles keep out to `radius`, up to `height`.
 */
export const CAMP_CLEAR = { yard: 2.8, radius: 4.5, height: 10 } as const;
