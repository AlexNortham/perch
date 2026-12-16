import { expect, test } from '@playwright/test';
import { ViewFlag, type MapData, type NavLinkKind, type TeamAnchor, type Vec3 } from '../src/sim/core/contracts';
import { navFor } from '../src/sim/ai/nav';
import { TICK_RATE } from '../src/sim/data/core';
import { STRUCTURE_BODY, STRUCTURE_RADIUS } from '../src/sim/data/world';
import { loadMap } from '../src/sim/world/map';
import { indexPrims, standAt } from '../src/sim/world/map/geometry';
import { afterTicks, face, fire, hero, lockPointer, open, pickHero, READY_TIMEOUT_MS, VIEWPORT, walkTo, type HeroHook } from './game';

const SPEED_SAMPLE_TICKS = 9;
const RUN_WARMUP_TICKS = 16;
const MIN_WALK_SPEED_M_S = 5;
/** D-PHYS-001: the dash holds 14.7 m/s, about 1.6× a sprinting run (9.1–9.3 m/s), as in the reference. */
const MIN_DASH_TO_WALK_RATIO = 1.4;
/** The measured walk and dash cover about 6 m from a standing start. */
const CLEAR_RUN_M = 8;
const RUN_STEP_M = 0.5;
const HEADINGS = 16;
const BODY_RADIUS_M = 0.5;
const LEVEL_M = 0.3;
/** Another spawn spot on the way is an ally bot's. */
const SPAWN_CLEAR_M = 1.5;
const ROUTE_TIMEOUT_MS = 40_000;
/** A walk link passing this near a tower (beyond its radius) is left out: the graph runs through small ones' anchors. */
const TOWER_CLEAR_M = 1;
/** Nodes near a station searched for its gate. */
const GATE_NODES = 8;

/**
 * The heading from spawn `s`, its facing first, then turning either way, with CLEAR_RUN_M of level floor and no other
 * spawn spot on it (the ring's spawn floor faces a leap-out's 0.9 m sill 2 m ahead, D-LEVEL-027).
 */
function clearHeading(map: MapData, s: TeamAnchor): number {
  const index = indexPrims(map.prims);
  for (let k = 0; k < HEADINGS; k++) {
    const yaw = s.yaw + Math.ceil(k / 2) * (k % 2 === 1 ? 1 : -1) * 2 * Math.PI / HEADINGS;
    let clear = true;
    for (let t = RUN_STEP_M; t <= CLEAR_RUN_M && clear; t += RUN_STEP_M) {
      const x = s.pos.x + Math.sin(yaw) * t;
      const z = s.pos.z + Math.cos(yaw) * t;
      const y = standAt(index, x, z, s.pos.y + LEVEL_M, BODY_RADIUS_M);
      clear = y !== null && Math.abs(y - s.pos.y) < LEVEL_M && map.spawns.every((o) => o === s || Math.hypot(o.pos.x - x, o.pos.z - z) > SPAWN_CLEAR_M);
    }
    if (clear) return yaw;
  }
  throw new Error(`no clear heading from the spawn at \${s.pos.x}, \${s.pos.z}`);
}

/**
 * The map's walking route (walk links only, none through a tower) from the spawn to the node under an Updraft's first
 * station, its gate.
 */
function routeToGate(map: MapData, s: TeamAnchor, gate: { x: number; y: number; z: number }): { x: number; z: number }[] {
  const nav = navFor(map);
  const cost = { walk: 1, jump: Infinity, dashJump: Infinity, mantle: Infinity, chimney: Infinity, vine: Infinity, updraft: Infinity, drop: Infinity } satisfies Record<NavLinkKind, number>;
  const towers = map.structures.map((t) => ({ ...t.pos, r: STRUCTURE_RADIUS[t.type] + TOWER_CLEAR_M, top: t.pos.y + STRUCTURE_BODY[t.type].height }));
  const through = (a: Vec3, b: Vec3): boolean => towers.some((t) => {
    if (Math.max(a.y, b.y) < t.y - 1 || Math.min(a.y, b.y) > t.top) return false;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const k = Math.min(1, Math.max(0, ((t.x - a.x) * dx + (t.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a.x + dx * k - t.x, a.z + dz * k - t.z) < t.r;
  });
  const blocked = new Set(map.nav.links.flatMap((l) => (through(nav.node(l.from), nav.node(l.to)) ? [nav.link(l.from, l.to)] : [])));
  // The gate's ground node: the nearest node below the station (the station's own node hangs on the cable).
  const foot = nav.near(gate, GATE_NODES).find((i) => nav.node(i).y < gate.y - 1);
  const route = foot === undefined ? null : nav.route(nav.nearest(s.pos), foot, cost, blocked);
  if (!route) throw new Error('no walking route from the spawn to the gate');
  return [...route.nodes.map((i) => nav.node(i)), gate];
}

const horizontalSpeed = (a: HeroHook, b: HeroHook): number =>
  Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) * TICK_RATE / (b.tick - a.tick);

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 2);

test('Play → Shrike card → Dawn lane: pointer lock, measured walk and dash, gunfire', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await open(page, '/?zipline=0');
  await pickHero(page, 'Play', 'Shrike');
  const spawn = loadMap('main').spawns.find((s) => s.team === 'dawn')!;
  const start = await hero(page);
  expect(start.pos.x, 'Dawn roster spawn on Old Mossmarket').toBeCloseTo(spawn.pos.x);
  expect(start.pos.z).toBeCloseTo(spawn.pos.z);
  expect(start.shotsFired).toBe(0);
  await expect(page.getByText('Briar Patch', { exact: true })).toBeVisible();
  await lockPointer(page);
  await face(page, clearHeading(loadMap('main'), spawn));

  await page.keyboard.down('KeyW');
  try {
    const walking = await afterTicks(page, (await hero(page)).tick, RUN_WARMUP_TICKS);
    const walked = await afterTicks(page, walking.tick, SPEED_SAMPLE_TICKS);
    await page.keyboard.press('ShiftLeft');
    const dashed = await afterTicks(page, walked.tick, SPEED_SAMPLE_TICKS);
    const walkSpeed = horizontalSpeed(walking, walked);
    const dashSpeed = horizontalSpeed(walked, dashed);
    await info.attach('measured movement', { body: JSON.stringify({ walking, walked, dashed, walkSpeed, dashSpeed }), contentType: 'application/json' });
    expect(walkSpeed, 'steady walk advances in metres per simulated second').toBeGreaterThan(MIN_WALK_SPEED_M_S);
    expect(dashSpeed, 'dash advances materially faster than walking over the same simulated interval').toBeGreaterThan(walkSpeed * MIN_DASH_TO_WALK_RATIO);
  } finally {
    await page.keyboard.up('KeyW');
  }

  await fire(page);
  expect(errors).toEqual([]);
});

test('Riverbank Updraft: mount at the real gate, ride; no boost before 6:00, no gun on the cable; jump off and shoot', async ({ page }, info) => {
  await open(page, '/?zipline=0');
  await pickHero(page, 'Play', 'Shrike');
  await lockPointer(page);
  const map = loadMap('main');
  const riverbank = map.updrafts.find(({ lane }) => lane === 'riverbank')!;
  const gate = riverbank.stations[0]!;

  // The map's own walking route from the spawn down to the gate (the ring's: west along the spawn floor, down the outer
  // stair to the court; the rework's: west along the spawn row and down the Roost's western ramp).
  await walkTo(page, routeToGate(map, map.spawns.find((s) => s.team === 'dawn')!, gate), ROUTE_TIMEOUT_MS);
  const approached = await hero(page);
  expect(Math.hypot(approached.pos.x - gate.x, approached.pos.z - gate.z), 'walk reaches the gate station').toBeLessThan(2);
  // D-EP-039: no Interact key. A held Jump (at least 0.2 s, GDD §3.7) latches the Updraft.
  await page.keyboard.down('Space');
  await expect.poll(async () => (await hero(page)).flags & ViewFlag.OnUpdraft, {
    message: 'a held Jump latches the actual Riverbank Updraft at the gate', timeout: 3_000,
  }).toBeTruthy();
  await page.keyboard.up('Space');

  const mounted = await hero(page);
  const riding = await afterTicks(page, mounted.tick, 24);
  expect(riding.pos.y, 'rider ascends to the elevated line').toBeGreaterThan(approached.pos.y + 6);
  await page.screenshot({ path: info.outputPath('riverbank-updraft.png') });
  const cruise = await hero(page);
  const cruised = await afterTicks(page, cruise.tick, SPEED_SAMPLE_TICKS);
  await page.keyboard.press('ShiftLeft');
  const boosted = await afterTicks(page, cruised.tick, SPEED_SAMPLE_TICKS);
  const rideSpeed = horizontalSpeed(cruise, cruised);
  const boostSpeed = horizontalSpeed(cruised, boosted);
  await info.attach('measured Updraft', { body: JSON.stringify({ gate, mounted, riding, rideSpeed, boostSpeed }), contentType: 'application/json' });
  expect(rideSpeed, 'mounted hero travels along the line').toBeGreaterThan(9);
  // D-SYS-031: the boost starts on cooldown until 6:00.
  expect(boostSpeed, 'Shift does nothing before 6:00').toBeLessThan(rideSpeed * 1.1);
  // D-SYS-029: no gun on the cable.
  const aiming = await hero(page);
  await page.mouse.down();
  const held = await afterTicks(page, aiming.tick, SPEED_SAMPLE_TICKS * 3);
  await page.mouse.up();
  expect(held.shotsFired, 'holding fire on the cable fires nothing').toBe(aiming.shotsFired);
  expect(held.flags & ViewFlag.OnUpdraft, 'still mounted').toBeTruthy();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await hero(page)).flags & ViewFlag.OnUpdraft, { message: 'Space dismounts' }).toBe(0);
  await fire(page);
});
