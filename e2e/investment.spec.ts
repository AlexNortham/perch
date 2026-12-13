// Category investment (D-ITEM-INVEST): buying a Talon item fills the Talon bar in the shop.
import { expect, test } from '@playwright/test';
import { lockPointer, open, pickHero, READY_TIMEOUT_MS, VIEWPORT } from './game';

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 2);

test('buying a Talon item fills the Talon investment bar', async ({ page }) => {
  await open(page);
  await pickHero(page, 'Play', 'Kingfisher');
  await lockPointer(page);
  const shop = page.getByRole('dialog', { name: "Magpie's Hoard" });
  await page.keyboard.press('KeyB');
  await expect(shop).toBeVisible();
  const talon = shop.locator('.pu-invest .inv[data-cat="talon"]');
  await expect(talon.locator('.line')).toContainText('0 Seeds');
  await shop.getByRole('tab', { name: 'Talon' }).click();
  await shop.locator('.pu-item:visible', { hasText: 'Quill Clip' }).click({ modifiers: ['Shift'] });
  await expect(shop.locator('.pu-shop-slots')).toContainText('Quill Clip');
  await expect.poll(async () => talon.locator('.fill').evaluate((e) => parseFloat((e as HTMLElement).style.width))).toBeGreaterThan(0);
  await expect(talon.locator('.tick')).toHaveCount(11);
});
