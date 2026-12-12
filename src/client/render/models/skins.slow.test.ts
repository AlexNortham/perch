// The slow tier (D-QA-020): every committed skin is re-baked from bodies.ts at its hero's BodyPlan and compared byte for
// byte (D-ART-008). A bake takes 5 to 75 s (the Cassowary is the longest), 21 of them are about 9 minutes, so this
// runs in `npm run slow` and in `npm run check -- --release`, not in `npm test`. If it fails, re-bake:
// `npx tsx tests/anim/bake-skins.ts`. skins.test.ts keeps a one-bird smoke check in the quick run.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../../../sim/heroes/registry';
import { BODIES } from './bodies';
import { bakeBody } from './mesher';
import { skinModule, skinOf } from './skin-file';

const BAKE_MS = 300_000;
const DIR = resolve(__dirname, 'data/skins');

describe('every committed skin is what the generator bakes (D-ART-008)', () => {
  for (const id of Object.keys(BODIES) as (keyof typeof BODIES)[]) {
    it(`${id}`, async () => {
      const committed = skinOf(readFileSync(`${DIR}/${id}.ts`, 'utf8'));
      const baked = skinOf(skinModule(id, await bakeBody(BODIES[id](HEROES[id].def.body))));
      expect(baked === committed, `${id}: stale bake, run npx tsx tests/anim/bake-skins.ts`).toBe(true);
    }, BAKE_MS);
  }
});
