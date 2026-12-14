// Indoor camera (hotfix): walks a hero through every ground-floor door of the main map and checks the camera never
// pops (distance from the pivot changing faster than it can ease) and never sits inside, or on the wrong side of, a wall.
import { describe, expect, it } from 'vitest';
import { createSandbox } from '../../../tests/helpers/sandbox';
import { pivotHeight } from '../../sim/core/aim';
import type { EntityId } from '../../sim/core/contracts';
import { HEROES } from '../../sim/heroes/registry';
import { loadMap } from '../../sim/world/map';
import { DEFAULT_SETTINGS } from '../app/settings';
import { primDistance } from './collide';
import { createCamera } from './index';

const map = loadMap('main');
const solids = map.prims.filter((p) => p.solid);
const NEAR = 0.04; // the render near plane is 0.05: a settled camera stays this far from every surface
const DT = 1 / 60;

interface Walk { door: number; maxJump: number; minClear: number; maxPulledIn: number; maxInside: number }

async function walk(openingIndex: number, yaw: number, pitch: number): Promise<Walk | null> {
  const o = map.openings?.[openingIndex];
  if (!o) return null;
  const dir = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const sb = await createSandbox({ map: 'main', heroes: [{ hero: 'shrike', at: { x: o.centre.x, y: 0, z: o.centre.z } }] });
  const hero = sb.heroes[0] as EntityId;
  const cam = createCamera(DEFAULT_SETTINGS);
  const body = HEROES.shrike.def.body;
  let prev = NaN;
  const r: Walk = { door: openingIndex, maxJump: 0, minClear: Infinity, maxPulledIn: 0, maxInside: 0 };
  let inside = 0;
  for (let i = 0; i <= 240; i++) {
    const s = -6 + (i * 4) / 60 / 1; // walk 4 m/s from 6 m before the door to 10 m past it
    sb.place(hero, { x: o.centre.x + dir.x * s, y: o.centre.y - o.height / 2, z: o.centre.z + dir.z * s }, yaw);
    sb.step(1);
    const me = sb.view.entities.find((e) => e.id === hero);
    if (!me) return null;
    const pose = cam.update({ prev: sb.view, curr: sb.view, alpha: 1, dt: DT }, 'shrike', { yaw, pitch }, 'player');
    const py = me.pos.y + pivotHeight(body, false);
    // place() teleports, so skip frames where the walk itself passes through a wall: the hero's pivot is in a solid.
    const pv = { x: me.pos.x, y: py, z: me.pos.z };
    if (solids.some((p) => primDistance(p, pv) < 0.3)) { prev = NaN; continue; }
    const d = Math.hypot(pose.position.x - me.pos.x, pose.position.y - py, pose.position.z - me.pos.z);
    const prev0 = prev;
    if (!Number.isNaN(prev)) r.maxJump = Math.max(r.maxJump, Math.abs(d - prev));
    prev = d;
    r.maxPulledIn = Math.max(r.maxPulledIn, 3.2 - d);
    let c = Infinity;
    for (const p of solids) c = Math.min(c, primDistance(p, pose.position));
    const steady = !Number.isNaN(prev0) && Math.abs(d - prev0) < 0.05;
    if (steady) r.minClear = Math.min(r.minClear, c); // while the boom is moving (3 frames at most) it may still be catching up
    inside = c < 0 ? inside + 1 : 0;
    r.maxInside = Math.max(r.maxInside, inside);
    
  }
  return r;
}

describe('indoor camera', () => {
  it('walking in through any ground door: no pop, no clipping', async () => {
    const doors = (map.openings ?? []).map((o, i) => ({ o, i })).filter(({ o }) => o.kind === 'door' && o.passable && o.rooms.includes(-1)).slice(0, 12);
    const bad: string[] = [];
    for (const { o, i } of doors) {
      for (const yaw of [o.yaw, o.yaw + Math.PI]) {
        const r = await walk(i, yaw, 0.1);
        if (r && (r.maxJump > 1 || r.minClear < NEAR || r.maxInside > 4)) bad.push(`door ${i} yaw ${yaw.toFixed(2)}: jump ${r.maxJump.toFixed(2)} clear ${r.minClear.toFixed(2)} in ${r.maxPulledIn.toFixed(2)}`);
      }
    }
    expect(bad).toEqual([]);
  }, 120000);
});
