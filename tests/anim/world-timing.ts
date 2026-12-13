// Main-thread cost of the world's model pieces (D-ART-016): `npx tsx tests/anim/world-timing.ts`. For step-wise builds
// (structures) it prints the longest single step, which is what runSliced cannot split: it must stay under 100 ms in the
// browser (about 1.7× these Node numbers on this machine).
import { buildStructure } from '../../src/client/render/models/structures';
import type { Steps } from '../../src/client/render/models/structures';
import { creatureLevels, CREATURE_TYPES, rocBody, rocHead, rocWing } from '../../src/client/render/models/creatures';
import { fledglingLevels } from '../../src/client/render/models/fledgling';
import { TEAM_COLOURS } from '../../src/client/render/palette';

let worst = 0;
const time = (label: string, f: () => unknown): void => {
  const t0 = performance.now();
  f();
  const ms = performance.now() - t0;
  worst = Math.max(worst, ms);
  if (ms > 15) console.log(`${label}: ${ms.toFixed(0)} ms`);
};
const steps = (label: string, s: Steps<unknown>): void => {
  let total = 0;
  let longest = 0;
  for (;;) {
    const t0 = performance.now();
    const r = s.next();
    const ms = performance.now() - t0;
    total += ms;
    longest = Math.max(longest, ms);
    if (r.done) break;
  }
  worst = Math.max(worst, longest);
  if (longest > 10) console.log(`${label}: ${total.toFixed(0)} ms, longest step ${longest.toFixed(0)} ms`);
};
for (const type of ['hawk', 'heron', 'warden', 'shrine', 'patron'] as const) {
  for (const team of ['dawn', 'dusk'] as const) {
    const b = buildStructure(type, team, TEAM_COLOURS[team], { radius: type === 'patron' ? 8 : 2, height: 10 });
    for (const l of [0, 1, 2] as const) {
      steps(`${team} ${type} arch ${l}`, b.archSteps(l, 0));
      steps(`${team} ${type} statue ${l}`, b.statueSteps(l, 0));
      if (b.rings) time(`${team} ${type} rings ${l}`, () => b.rings?.(l));
    }
    steps(`${team} ${type} arch 0 cracked`, b.archSteps(0, 1));
    steps(`${team} ${type} arch 0 rubble`, b.archSteps(0, 3));
    if (type === 'patron') steps(`${team} patron statue 0 phase 2`, b.statueSteps(0, 1));
  }
}
for (const type of CREATURE_TYPES) time(`creature ${type}`, () => creatureLevels(type));
for (const type of ['scrapper', 'slinger'] as const) time(`fledgling ${type}`, () => fledglingLevels(type, TEAM_COLOURS.dawn));
for (const l of [0, 1, 2] as const) time(`roc ${l}`, () => [rocBody(l), rocHead(l), rocWing(1, 'folded', l), rocWing(-1, 'folded', l), rocWing(1, 'mantled', l), rocWing(-1, 'mantled', l), rocWing(1, 'spread', l), rocWing(-1, 'spread', l)]);
console.log(`longest single block: ${worst.toFixed(0)} ms`);

// stages.ts keeps a MessageChannel open, which would hold Node open after the report.
process.exit(0);
