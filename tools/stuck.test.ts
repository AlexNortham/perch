import { describe as suite, expect, it } from 'vitest';
import { allBotRoster, createSim } from '../src/sim';
import { TICK_RATE } from '../src/sim/data/core';
import { createStuckWatch, describe } from './stuck';

// Hotfix 3.2: before the fix this match had fledglings hanging in the air under the cables from 1:07 (shot off a ride
// with a target in reach, they stood without falling) and Scrappers stood under them for good. The release matches run
// the same watch over 20 whole matches (scripts/release-matches.sh).
suite('stuck units (Hotfix 3.2)', () => {
  it('no fledgling or creature stalls or floats in the first 3 minutes of a 12-bot match', { timeout: 600_000 }, async () => {
    const sim = await createSim({ seed: 1, roster: allBotRoster(1, 12) });
    const watch = createStuckWatch(sim);
    while (sim.tick < 3 * 60 * TICK_RATE) {
      sim.step();
      watch.sample();
    }
    expect(watch.reports.map(describe)).toEqual([]);
  });
});
