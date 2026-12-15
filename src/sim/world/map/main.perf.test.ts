/** The map build time budget (D-EP-022): serial, in `npm run perf`, median of PERF_RUNS builds, for every map spec. */
import { describe, expect, it } from 'vitest';
import type { MapData } from '../../core/contracts';
import { PERF_RUNS } from '../../../../tests/helpers/perf';
import { buildMap } from './build';
import type { MapSpec } from './data/kit';
import { MAIN_SPEC } from './data/main';
import { REWORK_SPEC } from './data/rework';
import { RING_SPEC } from './data/ring';
import { loadRework, loadRing } from './index';

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] as number;

// Each fresh build is compared with the same spec's cached one (the default map is the rework, so comparing the
// classic spec with loadMap('main') compared two different maps).
const SPECS: readonly (readonly [string, MapSpec, () => MapData])[] = [
  ['classic', MAIN_SPEC, () => buildMap(MAIN_SPEC)],
  ['rework', REWORK_SPEC, loadRework],
  ['ring', RING_SPEC, loadRing],
];

describe('map builds', () => {
  for (const [name, spec, load] of SPECS) {
    it(`${name} builds fast: 100 ms for the map, 250 ms for the nav graph`, () => {
      const nodes = load().nav.nodes.length;
      // eslint-disable-next-line no-restricted-properties -- a test timing a load budget, not sim logic
      const now = () => performance.now();
      const build: number[] = [];
      const nav: number[] = [];
      for (let i = 0; i < PERF_RUNS; i++) {
        const t0 = now();
        const fresh = buildMap(spec);
        const t1 = now();
        expect(fresh.nav.nodes.length).toBe(nodes);
        const t2 = now();
        build.push(t1 - t0);
        nav.push(t2 - t1);
      }
      console.log(`${name}: map ${median(build).toFixed(0)} ms, nav ${median(nav).toFixed(0)} ms (${nodes} nodes)`);
      expect(median(build)).toBeLessThan(100);
      expect(median(nav)).toBeLessThan(250);
    });
  }
});
