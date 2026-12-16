/**
 * Bakes the environment off the main thread: receives the MapData, answers first with what the layer covers (the
 * blockout can start on it) and then with the Baked (buffers transferred).
 */
import type { MapData } from '../../../sim/core/contracts';
import { generate, packWorld, transfers } from './bake';

self.onmessage = (e: MessageEvent<MapData>): void => {
  const post = (msg: unknown, buffers: ArrayBuffer[] = []): void => (self as unknown as Worker).postMessage(msg, buffers);
  const world = generate(e.data, undefined, (w) => post({ covered: [...w.covered] }));
  const baked = packWorld(world);
  post(baked, transfers(baked));
};
