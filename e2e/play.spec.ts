import { expect, test, type Page } from '@playwright/test';
import { ViewFlag } from '../src/sim/core/contracts';
import { TICK_RATE } from '../src/sim/data/core';
import { loadMap } from '../src/sim/world/map';
import { afterTicks, fire, hero, lockPointer, open, pickHero, READY_TIMEOUT_MS, VIEWPORT, type HeroHook } from './game';

const SPEED_SAMPLE_TICKS = 9;
const RUN_WARMUP_TICKS = 16;
const MIN_WALK_SPEED_M_S = 5;
/** D-PHYS-001: the dash holds 14.7 m/s, about 1.6× a sprinting run (9.1–9.3 m/s), as in the reference. */
const MIN_DASH_TO_WALK_RATIO = 1.4;
const STATION_APPROACH_M = 0.65;

const horizontalSpeed = (a: HeroHook, b: HeroHook): number =>
  Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) * TICK_RATE / (b.tick - a.tick);

async function moveTo(page: Page, key: string, axis: 'x' | 'z', threshold: number, direction = 1): Promise<void> {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(({ axis, threshold, direction }) => {
      const pos = window.__perch?.hero?.pos[axis];
      return pos !== undefined && (pos - threshold) * direction >= 0;
    }, { axis, threshold, direction }, { timeout: 12_000 });
  } finally {
    await page.keyboard.up(key);
  }
}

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
  const riverbank = loadMap('main').updrafts.find(({ lane }) => lane === 'riverbank')!;
  const gate = riverbank.stations[0]!;

  // The reworked map (D-LEVEL-016): west along the spawn row, down the Roost's western ramp clear of the Shrine, then
  // east to line up on the gate (the classic route ran round the Patron's dais at z -122).
  await moveTo(page, 'KeyD', 'x', -16.5, -1);
  await moveTo(page, 'KeyW', 'z', -190);
  await moveTo(page, 'KeyA', 'x', gate.x - STATION_APPROACH_M);
  await moveTo(page, 'KeyW', 'z', gate.z - STATION_APPROACH_M);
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
