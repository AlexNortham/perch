// Shop depth (gap audit 3 #8): the stat sheet changes when an item is bought, and an item queued with Shift+click is
// bought by the queue from the pre-match base, with a purchase toast in play.
import { expect, test } from '@playwright/test';
import { lockPointer, open, pickHero, shot, VIEWPORT, READY_TIMEOUT_MS } from './game';

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 2);

test('queue Quill Clip from a tab, see it bought, and see the stat sheet change', async ({ page }) => {
  await open(page);
  await pickHero(page, 'Play', 'Kingfisher');
  await lockPointer(page);
  const shop = page.getByRole('dialog', { name: "Magpie's Hoard" });
  await page.keyboard.press('KeyB');
  await expect(shop).toBeVisible();
  const magazine = shop.locator('.pu-shop-sheet .row', { hasText: 'Magazine' }).locator('b');
  const before = Number(await magazine.innerText());
  await shop.getByRole('tab', { name: 'Talon' }).click();
  await shop.locator('.pu-item:visible', { hasText: 'Quill Clip' }).click({ modifiers: ['Shift'] });
  await expect(page.locator('.pu-toast'), 'a purchase toast').toContainText('Bought Quill Clip');
  await expect.poll(async () => Number(await magazine.innerText()), 'the stat sheet changed').toBeGreaterThan(before);
  await expect(shop.locator('.pu-shop-slots'), 'the item is owned').toContainText('Quill Clip');
  await shot(page, 'shop-depth');
});
