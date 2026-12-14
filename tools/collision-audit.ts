// npm run collision-audit: every walkable-looking surface the renderer draws with no collider under it, written to
// out/collision-audit.json (src/client/render/collision-audit.ts).
import { mkdirSync, writeFileSync } from 'node:fs';
import { auditCollisions } from '../src/client/render/collision-audit';
import { loadMap } from '../src/sim/world/map';

const started = Date.now();
const strict = process.argv.includes('--strict');
const hits = auditCollisions(loadMap('main'), strict);
mkdirSync('out', { recursive: true });
writeFileSync(strict ? 'out/collision-audit-strict.json' : 'out/collision-audit.json', `${JSON.stringify({ map: 'main', count: hits.length, hits }, null, 2)}\n`);
const bySource = new Map<string, number>();
for (const h of hits) bySource.set(h.source, (bySource.get(h.source) ?? 0) + 1);
console.log(`collision-audit: ${hits.length} unsupported surfaces in ${((Date.now() - started) / 1000).toFixed(1)} s → out/collision-audit.json`);
for (const [s, n] of [...bySource].sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${s}`);
// three.js resources keep the event loop alive.
process.exit(0);
