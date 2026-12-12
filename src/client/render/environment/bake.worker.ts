/** Bakes the environment off the main thread: receives the MapData, answers with the Baked (buffers transferred). */
import type { MapData } from '../../../sim/core/contracts';
import { bake, transfers } from './bake';

self.onmessage = (e: MessageEvent<MapData>): void => {
  const baked = bake(e.data);
  (self as unknown as Worker).postMessage(baked, transfers(baked));
};
