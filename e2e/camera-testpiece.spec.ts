// Camera test piece (D-CAM-005): walks the real client through the cellar, passage and rope shaft of the test piece map and
// saves screenshots under out/camera-test/. Run it with VITE_PERCH_MAP=testpiece (skipped otherwise):
//   VITE_PERCH_MAP=testpiece npx playwright test camera-testpiece
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { hero, lockPointer, open, READY_TIMEOUT_MS, VIEWPORT } from './game';

test.skip(process.env['VITE_PERCH_MAP'] !== 'testpiece', 'needs VITE_PERCH_MAP=testpiece');
test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 3);

const OUT = 'out/camera-test';
const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });
const yawOf = (page: Page) => page.evaluate<number>('window.__perch.camera.look.yaw');
const pos = async (page: Page) => (await hero(page)).pos;

/** Turn the view by mouse counts until the yaw is within a degree of `want` (radians). */
async function faceYaw(page: Page, want: number, perCount: number): Promise<void> {
  for (let i = 0; i < 12; i++) {
    let d = want - (await yawOf(page));
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < 0.02) return;
    await page.evaluate((n) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: n, movementY: 0 })), Math.round(d / perCount));
    await page.waitForTimeout(80);
  }
}
async function until(page: Page, key: string, done: (p: { x: number; y: number; z: number }) => boolean, ms = 15_000): Promise<void> {
  await page.keyboard.down(key);
  try {
    const t = Date.now();
    while (!done(await pos(page)) && Date.now() - t < ms) await page.waitForTimeout(40);
  } finally {
    await page.keyboard.up(key);
  }
}

test('camera in the cellar, the passage and the rope shaft', async ({ page }) => {
  mkdirSync(OUT, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The Practice Hub: no bots, two dummy targets standing in the cellar's spawn rows.
  await open(page, '/?scene=practice&hero=shrike');
  await page.waitForFunction('window.__perch?.hero != null', null, { timeout: READY_TIMEOUT_MS });
  await lockPointer(page);
  // Calibrate the mouse: yaw per count.
  const y0 = await yawOf(page);
  await page.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 0 })));
  await page.waitForTimeout(100);
  const perCount = (await yawOf(page) - y0) / 100;
  expect(Math.abs(perCount)).toBeGreaterThan(0);

  // Cellar: walking, turning, fighting.
  await shot(page, '01-cellar-spawn');
  await until(page, 'KeyW', (p) => p.z > -1.5, 4000);
  await shot(page, '02-cellar-walk');
  for (const [i, deg] of [90, 180, 270, 360].entries()) {
    await faceYaw(page, (deg * Math.PI) / 180 + y0, perCount);
    await shot(page, `03-cellar-turn-${i}`);
  }
  await faceYaw(page, y0 + Math.PI, perCount);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await shot(page, '04-cellar-fire');
  await page.mouse.up();
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyA');
  await shot(page, '05-cellar-strafe');

  // Passage: through the door at x = -10 and along it.
  await faceYaw(page, Math.PI / 2, perCount);
  await until(page, 'KeyW', (p) => p.x > -10.5, 8000);
  await shot(page, '06-door');
  await until(page, 'KeyW', (p) => p.x > 0, 8000);
  await shot(page, '07-passage-start');
  await until(page, 'KeyW', (p) => p.x > 30, 12000);
  await shot(page, '08-passage-mid');
  await until(page, 'KeyW', (p) => p.x > 58, 12000);
  await shot(page, '09-passage-end');

  // Rope: stop under it at x = 65, face north (+z) and climb.
  await until(page, 'KeyW', (p) => p.x > 63.3, 5000);
  // Step to the south side of the shaft (z < -2), then face the rope's wall.
  await until(page, 'KeyD', (p) => p.z < -2.5, 3000);
  if ((await pos(page)).z > -2) await until(page, 'KeyA', (p) => p.z < -2.5, 3000);
  await faceYaw(page, 0, perCount);
  console.log('before climb', JSON.stringify(await pos(page)), await yawOf(page));
  await page.keyboard.down('KeyW');
  let shots = 0;
  const t = Date.now();
  try {
    while (Date.now() - t < 10_000) {
      const p = await pos(page);
      if (shots === 0 && p.y > 3) await shot(page, '10-rope-low'), shots++;
      if (shots === 1 && p.y > 6.5) await shot(page, '11-rope-mid'), shots++;
      if (shots === 2 && p.y > 9.3) { await shot(page, '12-rope-top'), shots++; break; }
      await page.waitForTimeout(30);
    }
  } finally {
    await page.keyboard.up('KeyW');
  }
  await page.waitForTimeout(600);
  await shot(page, '13-landing');
  const end = await pos(page);
  console.log('after climb', JSON.stringify(end));
  expect(end.y, 'climbed the rope to the landing').toBeGreaterThan(9.5);
  expect(errors).toEqual([]);
});
