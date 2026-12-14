// Stacked-floor layers (D-AI-020). Frozen contract: the Level Designer fills MapData.layerVolumes, bots and the
// minimap read layerAt.
import type { MapData, MapLayer, Vec3 } from '../../core/contracts';

/** The layer of the first volume holding `pos` (bounds inclusive); 'street' outside every volume. */
export function layerAt(map: MapData, pos: Vec3): MapLayer {
  for (const v of map.layerVolumes ?? []) {
    if (
      pos.x >= v.min.x && pos.x <= v.max.x &&
      pos.y >= v.min.y && pos.y <= v.max.y &&
      pos.z >= v.min.z && pos.z <= v.max.z
    ) return v.layer;
  }
  return 'street';
}
