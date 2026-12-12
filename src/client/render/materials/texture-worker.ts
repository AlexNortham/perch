/**
 * Generates material layers off the main thread (D-RENDER-019). The same pure code and seeds as the main thread, so
 * the bytes are identical. Request: `{ ids, size, ormSize, normal }`; one answer per layer, its buffers transferred.
 */
import { layerPixels } from './layers';
import type { MaterialId } from './data/recipes';

interface Request {
  readonly ids: readonly MaterialId[];
  readonly size: number;
  readonly ormSize: number;
  readonly normal: boolean;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<Request>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};

scope.onmessage = (e) => {
  const { ids, size, ormSize, normal } = e.data;
  for (const id of ids) {
    const l = layerPixels(id, size, ormSize, normal);
    const transfer: Transferable[] = [l.albedo.buffer, l.orm.buffer];
    if (l.normal) transfer.push(l.normal.buffer);
    scope.postMessage({ id, albedo: l.albedo, orm: l.orm, normal: l.normal }, transfer);
  }
};
