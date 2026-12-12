// The match start (D-EP-053, D-ARCH-034 to -036; gap-audit-2 #2): Play opens in a 30 s pre-match in the Roost, a banner
// names the bird's lane, at 0:00 the bird rides its lane's Updraft with no input, and a hands-off bird is alive in its
// own half of its lane at 1:00.
import { expect, test } from '@playwright/test';
import { ViewFlag } from '../src/sim/core/contracts';
import { open, pickHero, READY_TIMEOUT_MS, VIEWPORT } from './game';

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 4);

const TICKS_PER_S = 60;

test('Play: pre-match in the Roost, then the lane\'s Updraft from 0:00 with no input, alive in its own half at 1:00', async ({ page }) => {
  await open(page, '/');
  await pickHero(page, 'Play', 'Kingfisher');
  const before = await page.evaluate(() => window.__perch!.state);
  expect(before.seconds, 'the clock starts below 0:00').toBeLessThan(0);
  await expect(page.getByRole('status', { name: 'Your lane' })).toContainText(/You're on (Hedgerow|Riverbank|Pinewood)/);

  const launched = await page.waitForFunction(() => {
    const h = window.__perch?.hero;
    return h && h.tick >= 0 && { tick: h.tick, flags: h.flags };
  }, null, { timeout: READY_TIMEOUT_MS, polling: 50 });
  const first = (await launched.jsonValue()) as { tick: number; flags: number };
  expect(first.tick, 'looked within the first second').toBeLessThan(TICKS_PER_S);
  expect(first.flags & ViewFlag.OnUpdraft, 'riding at 0:00').toBe(ViewFlag.OnUpdraft);

  const at = await page.waitForFunction((t) => {
    const h = window.__perch?.hero;
    return h && h.tick >= t && { flags: h.flags, z: h.pos.z };
  }, 60 * TICKS_PER_S, { timeout: READY_TIMEOUT_MS * 2 });
  const late = (await at.jsonValue()) as { flags: number; z: number };
  expect(late.flags & ViewFlag.Dead, 'alive at 1:00').toBe(0);
  expect(late.z, 'Dawn\'s own half (z < 0) at 1:00').toBeLessThan(0);
});
