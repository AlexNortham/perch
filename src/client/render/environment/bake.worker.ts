/**
 * Bakes the environment off the main thread: receives the MapData, answers first with what the layer covers (the
 * blockout can start on it) and then with the Baked (buffers transferred).
 */
import type { MapData } from '../../../sim/core/contracts';
import { generate, packWorld, transfers } from './bake';

self.onmessage = (e: MessageEvent<MapData>): void => {
  const world = generate(e.data);
  const post = (msg: unknown, buffers: ArrayBuffer[] = []): void => (self as unknown as Worker).postMessage(msg, buffers);
  post({ covered: [...world.covered] });
  const baked = packWorld(world);
  post(baked, transfers(baked));
};
