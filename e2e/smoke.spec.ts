import { expect, test } from '@playwright/test';
import { pickHero, READY_TIMEOUT_MS } from './game';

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

// 30/12: a match could be played for 15 to 27 s before the ground, buildings and trees were drawn (D-ARCH-042).
for (const route of ['Play', 'link'] as const) {
  test(`a match is never shown or run before the world has drawn (${route})`, async ({ page }) => {
    await page.addInitScript(() => {
      // The scenery bakes in workers: start them late, so the world is always later than the match.
      const Real = window.Worker;
      window.Worker = class extends Real {
        override postMessage(...m: unknown[]): void { setTimeout(() => (super.postMessage as (...x: unknown[]) => void)(...m), 8000); }
      };
      const w = window as unknown as { __early: string[] };
      w.__early = [];
      const look = (): void => {
        const g = window.__perch;
        if (g && g.stage !== 'world' && g.camera.screen === 'match' && (!document.querySelector('.pu-loading') || (g.hero?.tick ?? 0) > w0)) w.__early.push(`${g.stage} tick ${g.hero?.tick}`);
        requestAnimationFrame(look);
      };
      // Both routes start at the pre-match's first tick; a running clock counts up from it.
      let w0 = Infinity;
      const first = (): void => { const t = window.__perch?.hero?.tick; if (t === undefined) requestAnimationFrame(first); else w0 = t; };
      first();
      requestAnimationFrame(look);
    });
    await page.goto(route === 'link' ? '/?scene=match&cam=player' : '/');
    await page.waitForFunction("window.__perch?.stage === 'menu'", null, { timeout: READY_TIMEOUT_MS });
    if (route === 'Play') await pickHero(page, 'Play', 'Shrike');
    expect(await page.evaluate(() => window.__perch?.stage), 'still loading, so the check means something').toBe('menu');
    await expect(page.locator('.pu-loading')).toBeVisible();
    await page.waitForFunction("window.__perch?.ready === true && window.__perch.camera.screen === 'match'", null, { timeout: READY_TIMEOUT_MS });
    await expect(page.locator('.pu-loading')).toHaveCount(0);
    const t = await page.evaluate(() => window.__perch!.hero!.tick);
    await page.waitForFunction((from) => window.__perch!.hero!.tick > from, t);
    expect(await page.evaluate(() => (window as unknown as { __early: string[] }).__early)).toEqual([]);
  });
}
