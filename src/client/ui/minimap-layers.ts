/**
 * The minimap's three views (D-UI-050): streets, cellars ('under') and deep lines ('deep'), picked by the layer the
 * local hero stands in (layerAt, D-AI-020). A cellar or deep view greys the surface and draws that layer's floors.
 */
import type { BlockoutPrim, MapData, MapLayer, Vec3 } from '../../sim/core/contracts';
import { layerAt } from '../../sim/world/map/layers';

/** The view to draw: the local hero's layer; streets when there is no hero. */
export const minimapLayer = (map: MapData, hero: Vec3 | undefined): MapLayer => (hero ? layerAt(map, hero) : 'street');

/** Top-face centre of a prim, the point that says which layer it belongs to. */
const top = (p: BlockoutPrim): Vec3 => ({ x: p.centre.x, y: p.centre.y + (p.shape === 'cylinder' ? p.height : p.size.y) / 2, z: p.centre.z });

/**
 * The solid floors of a non-street layer: prims whose top face lies in one of that layer's volumes, in its lower half
 * (so ceilings and the tops of walls are left out), lowest first. The street view is the ordinary surface drawing.
 */
export function layerFloors(map: MapData, layer: MapLayer): BlockoutPrim[] {
  if (layer === 'street') return [];
  const vols = (map.layerVolumes ?? []).filter((v) => v.layer === layer);
  return map.prims
    .filter((p) => {
      if (!p.solid) return false;
      const t = top(p);
      return layerAt(map, t) === layer && vols.some((v) => t.y <= (v.min.y + v.max.y) / 2 && t.x >= v.min.x && t.x <= v.max.x && t.z >= v.min.z && t.z <= v.max.z);
    })
    .sort((a, b) => top(a).y - top(b).y);
}
