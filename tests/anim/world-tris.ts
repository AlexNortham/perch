// Triangle counts of the world's models per level of detail (D-ART-016): `npx tsx tests/anim/world-tris.ts`.
import { buildStructure } from '../../src/client/render/models/structures';
import { TEAM_COLOURS } from '../../src/client/render/palette';

const tri = (g: { index: { count: number } | null; getAttribute(n: string): { count: number } }): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
for (const type of ['hawk', 'heron', 'warden', 'shrine', 'patron'] as const) {
  for (const team of ['dawn', 'dusk'] as const) {
    const t0 = performance.now();
    const b = buildStructure(type, team, TEAM_COLOURS[team], { radius: type === 'patron' ? 8 : type === 'warden' ? 1.5 : 2, height: 10 });
    const row = ([0, 1, 2] as const).map((l) => {
      const a = tri(b.arch(l, 0));
      const s = tri(b.statue(l, 0));
      const r = b.rings ? tri(b.rings(l)) : 0;
      return `${a + s + r} (${a}+${s}${r ? `+${r}` : ''})`;
    });
    console.log(`${type} ${team}: ${row.join(' | ')}  ${(performance.now() - t0).toFixed(0)} ms, height ${b.height.toFixed(2)}`);
  }
}

// Units, creatures, the Roc, Nests and pickups.
const { fledglingLevels } = await import('../../src/client/render/models/fledgling');
const { CREATURE_TYPES, creatureLevels, PICKUP_KINDS, pickupGeometry, rocBody, rocHead, rocWing, emberGeometry } = await import('../../src/client/render/models/creatures');
const { NEST_KINDS, nestGeometry } = await import('../../src/client/render/models/structures');
for (const type of ['scrapper', 'slinger'] as const) for (const team of ['dawn', 'dusk'] as const) console.log(`${type} ${team}: ${fledglingLevels(type, TEAM_COLOURS[team]).map(tri).join(' | ')}`);
for (const type of CREATURE_TYPES) console.log(`${type}: ${creatureLevels(type).map(tri).join(' | ')}`);
console.log(`roc: ${([0, 1, 2] as const).map((l) => tri(rocBody(l)) + tri(rocHead(l)) + tri(rocWing(1, 'mantled', l)) + tri(rocWing(-1, 'mantled', l))).join(' | ')} (mantled); wings folded ${tri(rocWing(1, 'folded', 0)) * 2}, spread ${tri(rocWing(1, 'spread', 0)) * 2}`);
console.log(`ember: ${tri(emberGeometry())}`);
console.log(`nests: ${NEST_KINDS.map((k) => `${k} ${tri(nestGeometry(k))}`).join(', ')}`);
console.log(`pickups: ${PICKUP_KINDS.map((k) => `${k} ${tri(pickupGeometry(k))}`).join(', ')}`);

// stages.ts keeps a MessageChannel open, which would hold Node open after the report.
process.exit(0);
