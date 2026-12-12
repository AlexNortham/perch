// Hotfix (Play ran with the neutral objectives off): in Play, Thicket camps are up after 2:30 of match time, in the view
// the renderer draws, with no page errors while the match runs.
import { expect, test } from '@playwright/test';
import { open, pickHero, READY_TIMEOUT_MS, VIEWPORT } from './game';

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 3);

/** Seconds fast-forwarded from the start of the pre-match: 2:40 of match time after the 30 s pre-match. */
const FAST_FORWARD_S = 190;
const RENDER_MS = 2000;

test('Play: Thicket creatures are in the view after 2:30 and render without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, `/?t=${FAST_FORWARD_S}`);
  await pickHero(page, 'Play', 'Shrike');
  const state = await page.evaluate(() => window.__perch!.state);
  expect(state.seconds, 'past 2:30 of match time').toBeGreaterThanOrEqual(150);
  expect(state.creatures['beetle'] ?? 0, `beetle camps (creatures: ${JSON.stringify(state.creatures)})`).toBeGreaterThan(0);
  await page.waitForTimeout(RENDER_MS);
  expect(errors, 'page errors while the camps render').toEqual([]);
});
