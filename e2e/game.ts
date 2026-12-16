import { expect, type Page } from '@playwright/test';
import type {} from '../src/client/app/app';
import type { MapData, NavLinkKind, Vec3 } from '../src/sim/core/contracts';
import { navFor } from '../src/sim/ai/nav';
import { STRUCTURE_BODY, STRUCTURE_RADIUS } from '../src/sim/data/world';

/**
 * Page load to `__perch.ready`. Measured on the ring default (lane scene, mains, 16/12/2026, with the bake posting
 * `covered` before interiors and ground cover): 8.1 to 8.3 s with 1 worker, 17 to 31 s with 8 and nothing else running.
 * The standard 8-worker suite runs heavier specs alongside, so the wait is about three times the 8-worker worst.
 */
export const READY_TIMEOUT_MS = 90_000;
/** Wall-clock allowance per skipped match second when `?t=` fast-forwards (about 50 ms measured under load, D-ARCH-033). */
const FAST_FORWARD_MS_PER_S = 100;
export const VIEWPORT = { width: 1280, height: 720 };

export interface HeroHook {
  pos: Vec3;
  tick: number;
  flags: number;
  shotsFired: number;
}

export async function open(page: Page, url = '/'): Promise<void> {
  await page.goto(url);
  await page.waitForFunction('window.__perch?.ready === true', null, { timeout: READY_TIMEOUT_MS });
}

export async function pickHero(page: Page, mode: 'Play' | 'Practice Hub', name: string): Promise<void> {
  await expect(page.getByRole('button', { name: mode, exact: true }), `menu offers ${mode}`).toBeVisible();
  await page.getByRole('button', { name: mode, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Choose your bird' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${name}\\b`) }).click();
  // Play fast-forwards the 12-bot match to `?t=` before the local hero exists (D-ARCH-033): 18–45 s at t=900 with
  // bots fighting, so the wait scales with the seconds being skipped.
  const skip = Number(new URL(page.url()).searchParams.get('t') ?? 0);
  await page.waitForFunction('window.__perch?.hero != null', null, { timeout: READY_TIMEOUT_MS + skip * FAST_FORWARD_MS_PER_S });
}

export const hero = (page: Page) => page.evaluate<HeroHook>('window.__perch.hero');

export async function afterTicks(page: Page, firstTick: number, ticks: number): Promise<HeroHook> {
  const snapshot = await page.waitForFunction(
    (tick) => {
      const hero = window.__perch?.hero;
      return hero && hero.tick >= tick && hero;
    },
    firstTick + ticks,
  );
  return await snapshot.jsonValue() as HeroHook;
}

export async function lockPointer(page: Page): Promise<void> {
  await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2);
  await page.waitForFunction('document.pointerLockElement !== null');
}

/** Evidence screenshots live under out/web (gitignored); returns the path written. */
export async function shot(page: Page, name: string): Promise<string> {
  const path = `out/web/${name}.png`;
  await page.screenshot({ path });
  return path;
}

/** The crouch key a fresh profile gets in this browser (D-EP-030): Left Ctrl where keyboard lock exists, C elsewhere. */
export const crouchKey = (page: Page) =>
  page.evaluate(() => (typeof (navigator as { keyboard?: { lock?: unknown } }).keyboard?.lock === 'function' ? 'ControlLeft' : 'KeyC'));

const COUNTS_PER_PIXEL = 2.65; // 0.06 deg per count at sensitivity 1, 90 degree vertical FOV on a 720 px viewport
const DUMMY_BODY_BELOW_LABEL_PX = 95;
const AIM_TOLERANCE_PX = 8;
const mousePos = new WeakMap<Page, { x: number; y: number }>();

/** Turn with real mouse movement until the crosshair sits on a practice dummy's body (found by its world label). */
export async function aimAtDummy(page: Page, which: 'enemy' | 'ally'): Promise<void> {
  const label = page.locator(which === 'enemy' ? '.pu-dlabel.enemy' : '.pu-dlabel:not(.enemy)');
  const at = mousePos.get(page) ?? { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
  for (let i = 0; i < 10; i++) {
    const box = await label.boundingBox();
    expect(box, `${which} dummy label is on screen`).not.toBeNull();
    const dx = box!.x + box!.width / 2 - VIEWPORT.width / 2;
    const dy = box!.y + box!.height / 2 + DUMMY_BODY_BELOW_LABEL_PX - VIEWPORT.height / 2;
    if (Math.abs(dx) < AIM_TOLERANCE_PX && Math.abs(dy) < AIM_TOLERANCE_PX) break;
    at.x += dx * COUNTS_PER_PIXEL;
    at.y += dy * COUNTS_PER_PIXEL;
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(150);
  }
  mousePos.set(page, at);
}

const STEER_MS = 100;
const WAYPOINT_RADIUS_M = 1.5;
/** How far under its route walkTo lets the hero drop (off a stair's side, say) before it re-routes from where it landed. */
const FELL_M = 2;
const DEGREES_PER_COUNT = 0.06;
const PITCH_LIMIT_DEG = 80;

/**
 * Level the view whatever earlier mouse movement did to the pitch (a click while the pointer is locked turns the
 * camera too): look up past the +80° clamp, then down exactly 80°. walkTo and later steering keep that mouse height.
 */
export async function levelView(page: Page): Promise<void> {
  const at = mousePos.get(page) ?? { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
  at.y -= (2 * PITCH_LIMIT_DEG) / DEGREES_PER_COUNT;
  await page.mouse.move(at.x, at.y);
  at.y += PITCH_LIMIT_DEG / DEGREES_PER_COUNT;
  await page.mouse.move(at.x, at.y);
  mousePos.set(page, at);
}

/** Turn the view right by `degrees` (left when negative) with real mouse movement, keeping the pitch. */
export async function turn(page: Page, degrees: number): Promise<void> {
  const at = mousePos.get(page) ?? { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
  at.x += degrees / DEGREES_PER_COUNT;
  await page.mouse.move(at.x, at.y);
  mousePos.set(page, at);
}

/** Turn the view to face `yaw` (W walks along sin, cos of it) with real mouse movement, from the camera's own yaw. */
export async function face(page: Page, yaw: number): Promise<void> {
  const look = await page.evaluate<number>('window.__perch.camera.look.yaw');
  // Mouse right turns the view right, which lowers the yaw.
  await turn(page, -Math.atan2(Math.sin(yaw - look), Math.cos(yaw - look)) * 180 / Math.PI);
}

/**
 * Hold W and steer with real mouse movement through the waypoints `route` gives from the hero's position, facing each in
 * turn until the hero is within WAYPOINT_RADIUS_M of it (flat distance). Stops W at the last. A slow page steers only a
 * few times a second and can carry the hero off the side of a stair: then it asks `route` again from where it landed.
 */
export async function walkTo(page: Page, route: (from: Vec3) => readonly Vec3[], timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let waypoints = route((await hero(page)).pos);
  let next = 0;
  await page.keyboard.down('KeyW');
  try {
    while (next < waypoints.length) {
      const pos = (await hero(page)).pos;
      const goal = waypoints[next]!;
      const at = (v: Vec3) => `(${v.x.toFixed(1)}, ${v.y.toFixed(1)}, ${v.z.toFixed(1)})`;
      expect(Date.now(), `reached waypoint ${next} of ${waypoints.length} ${at(goal)} in time, from ${at(pos)}`).toBeLessThan(deadline);
      // Again while still falling: a route asked for in mid-air can start on the stair overhead.
      if (pos.y < Math.min(goal.y, waypoints[next - 1]?.y ?? goal.y) - FELL_M) {
        waypoints = route(pos);
        next = 0;
        continue;
      }
      if (Math.hypot(goal.x - pos.x, goal.z - pos.z) < WAYPOINT_RADIUS_M) { next++; continue; }
      await face(page, Math.atan2(goal.x - pos.x, goal.z - pos.z));
      await page.waitForTimeout(STEER_MS);
    }
  } finally {
    await page.keyboard.up('KeyW');
  }
}

/** walkRoute's start: the best of this many nodes near the hero within LEVEL_DY_M of its feet. */
const START_NODES = 64;
const LEVEL_DY_M = 1.5;
/** A walk link passing this near a tower (beyond its radius) is left out. */
const TOWER_CLEAR_M = 1;
const WALK_ONLY = { walk: 1, jump: Infinity, dashJump: Infinity, mantle: Infinity, chimney: Infinity, vine: Infinity, updraft: Infinity, drop: Infinity } satisfies Record<NavLinkKind, number>;

/**
 * The map's walking route from `from` to nav node `to`, as waypoints for walkTo: walk links only, none through a tower
 * (the graph threads lanes through small towers' anchors; bots steer round them).
 */
export function walkRoute(map: MapData, from: Vec3, to: number): Vec3[] {
  const nav = navFor(map);
  const towers = map.structures.map((t) => ({ ...t.pos, r: STRUCTURE_RADIUS[t.type] + TOWER_CLEAR_M, top: t.pos.y + STRUCTURE_BODY[t.type].height }));
  const through = (a: Vec3, b: Vec3): boolean => towers.some((t) => {
    if (Math.max(a.y, b.y) < t.y - 1 || Math.min(a.y, b.y) > t.top) return false;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const k = Math.min(1, Math.max(0, ((t.x - a.x) * dx + (t.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a.x + dx * k - t.x, a.z + dz * k - t.z) < t.r;
  });
  const blocked = new Set(map.nav.links.flatMap((l) => (through(nav.node(l.from), nav.node(l.to)) ? [nav.link(l.from, l.to)] : [])));
  // Start from a node at the hero's level, not one over its head (a stair above it, after a fall off its side).
  const start = nav.near(from, START_NODES).find((i) => Math.abs(nav.node(i).y - from.y) < LEVEL_DY_M) ?? nav.nearest(from);
  const route = nav.route(start, to, WALK_ONLY, blocked);
  if (!route) throw new Error(`no walking route from ${from.x}, ${from.z}`);
  return route.nodes.map((i) => nav.node(i));
}

export async function fire(page: Page): Promise<void> {
  const before = await hero(page);
  await page.mouse.down();
  try {
    await page.waitForFunction((shots) => (window.__perch?.hero?.shotsFired ?? 0) > shots, before.shotsFired);
  } finally {
    await page.mouse.up();
  }
}
