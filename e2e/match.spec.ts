// A siege match from the real menu (INTEG-WEB 6): Play, pick a bird, earn Seeds, level up, buy an item in the shop
// zone and sell it back, open the scoreboard and map. `?t=900` fast-forwards the sim
// 15 minutes before the first frame (the passive income and levels of a long game without the wait); every
// action after the hero appears is a real key press or mouse click.
import { expect, test, type Page } from '@playwright/test';
import { lockPointer, open, pickHero, shot, VIEWPORT, READY_TIMEOUT_MS } from './game';

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 3);

const FAST_FORWARD_S = 900;
const ITEM = 'Quill Clip';
const seedsOf = async (page: Page) => Number((await page.locator('.pu-seeds').innerText()).replace(/[^\d]/g, ''));

test('Play from the menu as Kingfisher: earn, level, buy and sell in the shop zone, scoreboard, map', async ({ page }) => {
  await open(page, `/?t=${FAST_FORWARD_S}&zipline=0`);
  await pickHero(page, 'Play', 'Kingfisher');
  await lockPointer(page);

  const start = await seedsOf(page);
  expect(start, 'passive income earned Seeds by minute 15').toBeGreaterThanOrEqual(800);
  // Lv 2 or higher: bots now take Hawks and share Seeds, so an idle human can reach Lv 3 by 15:00.
  await expect(page.getByText(/^Lv ([2-9]|[1-9][0-9])$/), 'Seeds levelled the hero up').toBeVisible();
  await shot(page, 'match-earned');

  const shop = page.getByRole('dialog', { name: "Magpie's Hoard" });
  await page.keyboard.press('KeyB');
  await expect(shop).toBeVisible();
  await shop.getByRole('tab', { name: 'Talon' }).click(); // buying from a tab takes two clicks (gap audit 2 #7)
  const card = shop.locator('.pu-item:visible', { hasText: ITEM });
  await card.click();
  await expect.poll(() => seedsOf(page), { message: 'buying spends Seeds' }).toBeLessThan(start);
  const spent = await seedsOf(page);
  await expect(shop.locator('.pu-shop-slots')).toContainText(ITEM);
  await shot(page, 'match-shop-bought');
  await card.click({ button: 'right' });
  await expect.poll(() => seedsOf(page), { message: 'selling in the shop zone refunds' }).toBeGreaterThan(spent);
  await shot(page, 'match-shop-sold');
  await page.keyboard.press('KeyB');
  await expect(shop).toBeHidden();
  await lockPointer(page);

  await page.keyboard.down('Tab');
  await expect(page.getByRole('region', { name: 'Scoreboard' })).toBeVisible();
  await shot(page, 'match-scoreboard');
  await page.keyboard.up('Tab');
  await page.keyboard.press('KeyM');
  await expect(page.locator('.pu-bigmap')).toBeVisible();
  await shot(page, 'match-map');
  await page.keyboard.press('KeyM');

  // The damage-number check lives in tracers.spec.ts (Practice dummy): by 15:00 an idle human on the lane is killed by
  // stronger bots (D-SYS-022/025) and the Dusk Hawk is out of reach (D-SYS-020), so a lane walk can't promise a hit.
});
