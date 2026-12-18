import { expect, test } from '@playwright/test';
import { READY_TIMEOUT_MS } from './game';

test.setTimeout(READY_TIMEOUT_MS * 2);

test('boots to a rendered WebGL scene without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await page.waitForFunction('window.__perch?.ready === true', null, { timeout: READY_TIMEOUT_MS });

  // A canvas that already holds a WebGL context refuses a 2D one.
  const webgl = await page.evaluate(() =>
    [...document.querySelectorAll('canvas')].some(
      (c) => c.getContext('2d') === null && (c.getContext('webgl2') ?? c.getContext('webgl')) !== null,
    ),
  );
  expect(webgl, 'a canvas with a WebGL context').toBe(true);
  // The texture workers filled the material library: one placeholder texel a layer is about 0 MB, Medium's layers ~20.
  const textureMB = await page.evaluate(() => window.__perchRender?.budget().textureMB ?? 0);
  expect(textureMB, 'generated material textures in').toBeGreaterThan(5);
  expect(errors).toEqual([]);
});
