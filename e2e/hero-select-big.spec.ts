// Hero select (gap audit 3 #13): hovering a bird shows a large portrait with its four ability icons, and a Play pick
// holds a loading card that names the bird for at least two seconds.
import { expect, test } from '@playwright/test';
import { open, VIEWPORT, READY_TIMEOUT_MS } from './game';

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 2);

test('big portrait and four ability icons on hover; the loading card holds', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const card = page.getByRole('button', { name: /^Kingfisher\b/ });
  await card.hover();
  await expect(page.locator('.pu-hero-big .face')).toBeVisible();
  await expect(page.locator('.pu-hero-big .ico svg')).toHaveCount(4);
  await card.click();
  const loading = page.locator('.pu-loading');
  await expect(loading).toContainText('Loading Kingfisher');
  const shownAt = Date.now();
  await page.waitForTimeout(1500);
  await expect(loading, 'still held after 1.5 s').toBeVisible();
  await page.waitForFunction('window.__perch?.hero != null', null, { timeout: READY_TIMEOUT_MS });
  expect(Date.now() - shownAt, 'the card held at least 2 s').toBeGreaterThanOrEqual(1900);
});
