/** One material layer's bytes at a tier's sizes: the unit both the main thread and the texture workers generate. */
import { halve, renderLayer } from './generate';
import { MATERIAL_IDS, RECIPES } from './data/recipes';
import type { MaterialId } from './data/recipes';

/** Seeds are per layer and fixed, so every run and every thread produces the same bytes. */
export const SEED_BASE = 7919;

export interface LayerBytes {
  readonly albedo: Uint8Array;
  readonly orm: Uint8Array;
  readonly normal: Uint8Array | null;
}

export function layerPixels(id: MaterialId, size: number, ormSize: number, withNormal: boolean): LayerBytes {
  const l = renderLayer(RECIPES[id], size, SEED_BASE + MATERIAL_IDS.indexOf(id), withNormal);
  let orm = l.orm;
  for (let s = size; s > ormSize; s /= 2) orm = halve(orm, s);
  return { albedo: l.albedo, orm, normal: l.normal };
}
