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

// 18/12: on some GPUs (Intel Arc, ANGLE D3D11) KHR_parallel_shader_compile never reports a program complete, so
// compileAsync never resolved and the world never drew (only birds and a few props: "everything is see-through").
// Fake that driver here (the headless software GL has no such extension) and require the scenery to draw anyway.
test('the world draws when parallel shader compile never completes', async ({ page }) => {
  await page.addInitScript(() => {
    const COMPLETION = 0x91b1;
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const ext = C.prototype.getExtension as (this: WebGLRenderingContext, n: string) => unknown;
      const param = C.prototype.getProgramParameter;
      C.prototype.getExtension = function (this: WebGLRenderingContext, n: string) {
        return n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: COMPLETION } : ext.call(this, n);
      } as typeof C.prototype.getExtension;
      C.prototype.getProgramParameter = function (this: WebGLRenderingContext, p: WebGLProgram, n: number) {
        return n === COMPLETION ? false : param.call(this, p, n);
      } as typeof param;
    }
  });
  await page.goto('/?scene=match&cam=overview');
  await page.waitForFunction('window.__perch?.ready === true', null, { timeout: READY_TIMEOUT_MS });
  // The overview sees the whole town: hundreds of thousands of triangles once the scenery draws, a few thousand without.
  await page.waitForFunction(() => (window.__perchRender?.info().triangles ?? 0) > 100_000, null, { timeout: 60_000 });
});
