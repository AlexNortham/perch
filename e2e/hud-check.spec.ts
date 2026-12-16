// Stamina pips sit centred under the crosshair, and the reload ring fills part-way through a reload.
import { expect, test } from '@playwright/test';
import { lockPointer, open, pickHero, VIEWPORT, READY_TIMEOUT_MS } from './game';

test.use({ viewport: VIEWPORT });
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
  await page.waitForTimeout(700);
  // One read for both: on a slow page (the parallel suite) the reload can end between two.
  const { deg, bottom } = await page.locator('.pu-reload').evaluate((e) => ({ deg: parseFloat(getComputedStyle(e).getPropertyValue('--p')), bottom: e.getBoundingClientRect().bottom }));
  expect(deg, 'ring part-way').toBeGreaterThan(20);
  expect(deg).toBeLessThan(340);
  expect(pips.y, 'pips clear of the ring').toBeGreaterThanOrEqual(bottom);
  await expect(page.locator('.pu-cross > i').first()).toBeHidden();
  await page.screenshot({ path: 'out/hud-check/pips-and-reload.png' });
});
