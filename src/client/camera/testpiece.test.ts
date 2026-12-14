// Camera test piece (D-CAM-005): the third-person camera in a 4 m cellar, a 5 m x 4 m passage and a 10 m rope shaft.
// Headless, through the real sim and camera rig; the Playwright screenshots are e2e/camera-testpiece.spec.ts.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { pivotHeight } from '../../sim/core/aim';
import type { EntityId, MapData } from '../../sim/core/contracts';
import { HEROES } from '../../sim/heroes/registry';
import { DEFAULT_SETTINGS } from '../app/settings';

const DT = 1 / 60;
const NEAR = 0.04; // the render near plane is 0.05

let map: MapData;
let createSandbox: typeof import('../../../tests/helpers/sandbox').createSandbox;
let createCamera: typeof import('./index').createCamera;
let primDistance: typeof import('./collide').primDistance;
let freeDistance: typeof import('./collide').freeDistance;

beforeAll(async () => {
  vi.stubEnv('PERCH_MAP', 'testpiece');
  vi.resetModules();
  ({ createSandbox } = await import('../../../tests/helpers/sandbox'));
  ({ createCamera } = await import('./index'));
  ({ primDistance, freeDistance } = await import('./collide'));
  map = (await import('../../sim/world/map')).loadMap('main');
});
afterAll(() => vi.unstubAllEnvs());

interface Run { frames: number; minClear: number; maxInside: number; maxJump: number; minBoom: number; blind: number; blindRun: number; minBoomAt: string; endY: number }

/** Drives a hero along `plan(i)` (yaw, pitch, move) for n frames and measures the rig after each. */
async function run(start: { x: number; y: number; z: number }, yaw: number, n: number, plan: (i: number) => { yaw: number; pitch: number; forward: number; right?: number }): Promise<Run> {
  const sb = await createSandbox({ map: 'main', heroes: [{ hero: 'shrike', at: start }] });
  const id = sb.heroes[0] as EntityId;
  const cam = createCamera(DEFAULT_SETTINGS);
  const body = HEROES.shrike.def.body;
  sb.place(id, start, yaw);
  const solids = map.prims.filter((p) => p.solid);
  const r: Run = { frames: 0, minClear: Infinity, maxInside: 0, maxJump: 0, minBoom: Infinity, blind: 0, blindRun: 0, minBoomAt: '', endY: 0 };
  let run = 0;
  let prev = NaN;
  let inside = 0;
  for (let i = 0; i < n; i++) {
    const p = plan(i);
    sb.move(id, p.forward, p.right ?? 0);
    sb.look(id, p.yaw, p.pitch);
    sb.step(1);
    const me = sb.view.entities.find((e) => e.id === id);
    if (!me) throw new Error('hero lost');
    const pose = cam.update({ prev: sb.view, curr: sb.view, alpha: 1, dt: DT }, 'shrike', { yaw: p.yaw, pitch: p.pitch }, 'player');
    const pivot = { x: me.pos.x, y: me.pos.y + pivotHeight(body, false), z: me.pos.z };
    const d = Math.hypot(pose.position.x - pivot.x, pose.position.y - pivot.y, pose.position.z - pivot.z);
    let c = Infinity;
    for (const s of solids) c = Math.min(c, primDistance(s, pose.position));
    r.frames++;
    r.endY = me.pos.y;
    r.minClear = Math.min(r.minClear, c);
    inside = c < 0 ? inside + 1 : 0;
    r.maxInside = Math.max(r.maxInside, inside);
    if (!Number.isNaN(prev)) r.maxJump = Math.max(r.maxJump, Math.abs(d - prev));
    prev = d;
    if (i > 20 && d < r.minBoom) {
      r.minBoom = d;
      r.minBoomAt = `frame ${i} at ${me.pos.x.toFixed(1)},${me.pos.y.toFixed(1)},${me.pos.z.toFixed(1)}`;
    }
    // Lost the hero: something solid between the camera and the hero's chest.
    const blind = freeDistance(map, pose.position, pivot) < d - 0.3;
    run = blind ? run + 1 : 0;
    r.blind += blind ? 1 : 0;
    r.blindRun = Math.max(r.blindRun, run);
  }
  return r;
}

const show = (name: string, r: Run) => console.log(`[testpiece] ${name}: ${JSON.stringify({ ...r, minClear: +r.minClear.toFixed(2), minBoom: +r.minBoom.toFixed(2), maxJump: +r.maxJump.toFixed(2), endY: +r.endY.toFixed(1) })}`);
const sound = (r: Run) => {
  expect(r.minClear, 'camera never closer than the near plane to a surface').toBeGreaterThan(NEAR);
  expect(r.maxInside).toBe(0);
  expect(r.maxJump, 'no pop').toBeLessThan(1);
  expect(r.blindRun, 'hero hidden for no more than the 3-frame ease-in').toBeLessThanOrEqual(4);
};

describe('camera test piece', () => {
  it('cellar: turning on the spot, circling the pillar, looking up and down', async () => {
    for (const pitch of [-0.5, 0.1, 0.6]) {
      const r = await run({ x: -18, y: 0, z: 0 }, 0, 360, (i) => ({ yaw: (i / 360) * Math.PI * 2, pitch, forward: 0 }));
      show(`cellar turn pitch ${pitch}`, r);
      sound(r);
    }
    const r = await run({ x: -19, y: 0, z: 0 }, 0, 480, (i) => ({ yaw: (i / 120) * Math.PI * 2, pitch: 0.1, forward: 1, right: i % 240 < 120 ? 0 : 1 }));
    show('cellar circle', r);
    sound(r);
  }, 60000);

  it('passage: running its 70 m, both ways, with the look high and low', async () => {
    for (const pitch of [-0.4, 0.1, 0.5]) {
      const r = await run({ x: -8, y: 0, z: 0 }, Math.PI / 2, 900, () => ({ yaw: Math.PI / 2, pitch, forward: 1 }));
      show(`passage east pitch ${pitch}`, r);
      sound(r);
      const w = await run({ x: 60, y: 0, z: 0 }, -Math.PI / 2, 900, () => ({ yaw: -Math.PI / 2, pitch, forward: 1 }));
      show(`passage west pitch ${pitch}`, w);
      sound(w);
    }
    // Out of the cellar door and down the passage.
    const d = await run({ x: -14, y: 0, z: 0 }, Math.PI / 2, 300, () => ({ yaw: Math.PI / 2, pitch: 0.1, forward: 1 }));
    show('cellar door', d);
    sound(d);
  }, 120000);

  it('shaft: climbing the rope to the landing', async () => {
    const r = await run({ x: 65, y: 0, z: -1.6 }, 0, 420, () => ({ yaw: 0, pitch: 0.2, forward: 1 }));
    show('rope', r);
    expect(r.endY, 'topped out on the landing').toBeGreaterThan(9.5);
    sound(r);
  }, 60000);
});
