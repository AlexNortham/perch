// In-browser soak (Stage 4 Release 1 gate, D-QA-018; two matches since D-RENDER-024).
//   npm run soak -- [--matches 2] [--minutes 40] [--hero kingfisher] [--seed 1] [--out out/soak/soak.json]
// Serves the app on a free port, opens a real 1 + 11 Play match in Edge and lets it run in real time to its end screen,
// then "Play again" for the same match, `--matches` times in one page. A sample every 10 s of the JS heap (after a forced
// GC), the frame time (rAF deltas) and the sim tick, and END_SAMPLES more on each end screen. A leak is growth that
// survives a match: the gate compares the end-screen heap of the last match with the first's, per minute of play between
// them. The first match's climb is not a leak: caches, damage stages and ruins are built as the match first reaches
// them, and the end screen is the same state each time. Exit 1 on a page error, a match that has not ended within
// `--minutes`, heap carried from match to match over HEAP_MB_PER_MIN_MAX a minute, or a last match whose mean p95 frame
// time is over FRAME_GROWTH_MAX times the first's.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { args, channel } from './browser';

const { values } = parseArgs({
  options: {
    matches: { type: 'string', default: '2' },
    minutes: { type: 'string', default: '40' },
    hero: { type: 'string', default: 'Kingfisher' },
    seed: { type: 'string', default: '1' },
    out: { type: 'string', default: 'out/soak/soak.json' },
  },
});
const matches = Math.max(2, Number(values.matches));
/** The most minutes one match may take before the soak gives up on it. */
const minutes = Number(values.minutes);
const SAMPLE_MS = 10_000;
/** Samples taken on each end screen; their mean is the match's end heap. */
const END_SAMPLES = 6;
/** Heap carried from match to match, MB a minute of play: a leak there reached 0.65 (D-RENDER-021). */
const HEAP_MB_PER_MIN_MAX = 0.2;
const FRAME_GROWTH_MAX = 1.5;

const port = await new Promise<number>((done) => {
  const probe = createServer().listen(0, '127.0.0.1', () => {
    const p = (probe.address() as { port: number }).port;
    probe.close(() => done(p));
  });
});
const server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { shell: true, stdio: 'ignore' });
// On Windows kill() stops only the shell, and vite outlives it holding node_modules open: kill the whole tree.
const stop = (): void => {
  if (process.platform === 'win32' && server.pid !== undefined) spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  else server.kill();
};
process.on('exit', stop);

interface Sample { match: number; end: boolean; minute: number; heapMB: number; tick: number; frameMean: number; frameP95: number; frameMax: number }
const samples: Sample[] = [];
const errors: string[] = [];
let unfinished = 0;
const started = Date.now();
try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(`http://127.0.0.1:${port}/`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 1_000));
  }
  const browser = await chromium.launch({ channel, args: [...args, '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  // tsx (esbuild keepNames) wraps the named helpers inside page.evaluate callbacks in `__name(...)`, which the page lacks.
  await page.addInitScript({ content: 'globalThis.__name = (f) => f;' });
  await page.goto(`http://127.0.0.1:${port}/?seed=${values.seed}`);
  await page.waitForFunction('window.__perch?.ready === true', null, { timeout: 60_000 });
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[] };
    w.__frames = [];
    let last = performance.now();
    const tick = (now: number): void => {
      w.__frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const sample = async (match: number, end: boolean): Promise<void> => {
    await page.waitForTimeout(SAMPLE_MS);
    const s = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; gc?: () => void; __perch: { state: { tick: number } } };
      const f = w.__frames.splice(0).sort((a, b) => a - b);
      w.gc?.();
      const heap = (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1_048_576;
      const at = (q: number): number => f[Math.min(f.length - 1, Math.floor(f.length * q))] ?? 0;
      return { heapMB: heap, tick: w.__perch.state.tick, frameMean: f.reduce((a, b) => a + b, 0) / (f.length || 1), frameP95: at(0.95), frameMax: f[f.length - 1] ?? 0 };
    });
    const row = { match, end, minute: (Date.now() - started) / 60_000, ...s };
    samples.push(row);
    console.log(`${row.minute.toFixed(1).padStart(5)} min  match ${match}${end ? ' end' : '    '}  heap ${row.heapMB.toFixed(1)} MB  tick ${row.tick}  frame mean ${row.frameMean.toFixed(1)} p95 ${row.frameP95.toFixed(1)} max ${row.frameMax.toFixed(0)} ms`);
  };
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  for (let m = 1; m <= matches; m++) {
    if (m > 1) await page.getByRole('button', { name: 'Play again' }).click();
    await page.getByRole('button', { name: new RegExp(`^${values.hero}\\b`) }).click();
    await page.waitForFunction('window.__perch?.state.screen === "match" && window.__perch?.hero != null', null, { timeout: 60_000 });
    // Loading and the screens between matches are not play.
    await page.evaluate('window.__frames.length = 0');
    const from = Date.now();
    while (!(await page.evaluate('window.__perch.state.over'))) {
      if (Date.now() - from > minutes * 60_000) break;
      await sample(m, false);
    }
    if (!(await page.evaluate('window.__perch.state.over'))) {
      unfinished = m;
      break;
    }
    await page.waitForFunction('window.__perch.state.screen === "end"', null, { timeout: 60_000 });
    for (let i = 0; i < END_SAMPLES; i++) await sample(m, true);
  }
  await browser.close();
} finally {
  stop();
}

const mean = (xs: number[]): number => xs.reduce((a, x) => a + x, 0) / (xs.length || 1);
const ends = Array.from({ length: matches }, (_, i) => samples.filter((s) => s.match === i + 1 && s.end));
const play = (m: number): Sample[] => samples.filter((s) => s.match === m && !s.end);
const [first, last] = [ends[0] ?? [], ends[matches - 1] ?? []];
// Heap the last end screen holds over the first, per minute between them (a whole match of play or more).
const carried = first.length && last.length ? (mean(last.map((s) => s.heapMB)) - mean(first.map((s) => s.heapMB))) / Math.max(1e-6, mean(last.map((s) => s.minute)) - mean(first.map((s) => s.minute))) : NaN;
const frameGrowth = mean(play(matches).map((s) => s.frameP95)) / Math.max(1e-6, mean(play(1).map((s) => s.frameP95)));
const endHeaps = ends.map((e) => Number(mean(e.map((s) => s.heapMB)).toFixed(1)));
const verdict = { matches, endHeapMB: endHeaps, heapMBPerMinCarried: carried, frameP95Growth: frameGrowth, unfinishedMatch: unfinished || null, pageErrors: errors, samples };
mkdirSync(dirname(resolve(values.out)), { recursive: true });
writeFileSync(resolve(values.out), JSON.stringify(verdict, null, 2));
if (unfinished) console.log(`soak: match ${unfinished} had not ended after ${minutes} min (raise --minutes)`);
console.log(`soak: end-screen heap ${endHeaps.join(' → ')} MB, ${carried.toFixed(2)} MB/min carried from match 1 to ${matches}, frame p95 x${frameGrowth.toFixed(2)} match 1 to ${matches}, ${errors.length} page errors → ${values.out}`);
if (errors.length || unfinished || !(carried <= HEAP_MB_PER_MIN_MAX) || frameGrowth > FRAME_GROWTH_MAX) process.exitCode = 1;
