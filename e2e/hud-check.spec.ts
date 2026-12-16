// Stamina pips sit centred under the crosshair, and the reload ring fills part-way through a reload.
import { expect, test } from '@playwright/test';
import { lockPointer, open, pickHero, VIEWPORT, READY_TIMEOUT_MS } from './game';

test.use({ viewport: VIEWPORT });
const PART_WAY_MS = 5_000;
test.setTimeout(READY_TIMEOUT_MS * 2);

test('pips under the crosshair and a part-filled reload ring', async ({ page }) => {
  await open(page, '/?t=0');
  await pickHero(page, 'Practice Hub', 'Lyrebird');
  await lockPointer(page);
  await expect(page.locator('.pu-pip')).toHaveCount(3);
  const pips = (await page.locator('.pu-pips').boundingBox())!;
  expect(Math.abs(pips.x + pips.width / 2 - VIEWPORT.width / 2), 'pips centred').toBeLessThan(2);
  expect(pips.y, 'pips below the crosshair').toBeGreaterThan(VIEWPORT.height / 2);
  expect(pips.y - VIEWPORT.height / 2, 'pips close under it').toBeLessThan(40);
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  await page.keyboard.press('ShiftLeft'); // spend a pip
  await page.keyboard.press('KeyR');
  await expect(page.locator('.pu-reload.on')).toBeVisible();
  // Read in a frame where the ring is part-way (20° to 340°), not after a fixed wait: a slow page (the parallel suite)
  // can be near the end of the reload by then.
  const partWay = await page.waitForFunction(() => {
    const e = document.querySelector('.pu-reload');
    const deg = e ? parseFloat(getComputedStyle(e).getPropertyValue('--p')) : 0;
    return e && deg > 20 && deg < 340 ? { bottom: e.getBoundingClientRect().bottom } : null;
  }, null, { polling: 'raf', timeout: PART_WAY_MS });
  const { bottom } = (await partWay.jsonValue())!;
  expect(pips.y, 'pips clear of the ring').toBeGreaterThanOrEqual(bottom);
  await expect(page.locator('.pu-cross > i').first()).toBeHidden();
  await page.screenshot({ path: 'out/hud-check/pips-and-reload.png' });
});
