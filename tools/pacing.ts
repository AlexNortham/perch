// Pacing against the reference (D-DIR-017, gap audit 2 #1 and #8): medians over seeded headless bot matches of each
// hero's net worth (start purse included), level and max-HP multiple at the reference's marks, plus where the Seeds
// came from, match length and first tower falls.
//   npx tsx tools/pacing.ts [--matches 20] [--seed 1] [--parallel 4] [--minutes 60] [--difficulty normal] [--out <file>]
// One child process per match, --parallel at a time (default: 4, or half the logical cores if fewer). Writes the
// summary JSON (default out/pacing/summary-<first>-<last>.json) and prints a table against the targets.
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { BotDifficulty, SeedReason } from '../src/sim/core/contracts';
import { allBotRoster, createSim } from '../src/sim';
import { COMBAT } from '../src/sim/data/combat';
import { TICK_RATE } from '../src/sim/data/core';
import { ECONOMY } from '../src/sim/data/economy';

/** D-DIR-017: the reference's per-hero curve (net worth includes the start purse). */
export const TARGETS = [
  { min: 3, netWorth: 1700, level: 3, hp: 1.12 },
  { min: 10, netWorth: 8000, level: 13, hp: 2.0 },
  { min: 16, netWorth: 15000, level: 19, hp: 3.05 },
  { min: 24, netWorth: 25000, level: 27, hp: 3.8 },
  { min: 30, netWorth: 33000, level: 32, hp: 4.8 },
] as const;
/** Tolerances: net worth and HP ±15%, level ±2. Match length 33–40 min, decided. */
export const TOLERANCE = { netWorth: 0.15, hp: 0.15, level: 2, lengthMin: 33, lengthMax: 40 } as const;
/** Extra marks reported without a target. */
const EXTRA_MARKS = [5, 20, 40];
const MARKS = [...TARGETS.map((t) => t.min), ...EXTRA_MARKS].sort((a, b) => a - b);
const DEFAULT_WIDTH = 4;
const PERCENT = 100;

interface Sample {
  readonly netWorth: number;
  readonly level: number;
  readonly hp: number;
  readonly archetype: string;
  readonly maxHealth: number;
  /** Gun: damage per shot (all pellets), shots per second, magazine, seconds to reload a full magazine. */
  readonly gun: { readonly shot: number; readonly rate: number; readonly magazine: number; readonly reload: number };
}

/**
 * Feel reference §6 time-to-kill windows (seconds): gun only, every shot a body hit, no falloff, no resist items, equal
 * net worth (both heroes from the same match and mark). Lane is 3:00, mid 16:00 (about 15:00), late 30:00.
 */
export const TTK_WINDOWS = [
  { pair: 'carry → squishy', from: ['gunCarry'], to: ['assassin', 'poke', 'spiritBurst', 'support'], lane: [5, 7], mid: [3, 4], late: [2, 3] },
  { pair: 'carry → medium', from: ['gunCarry'], to: ['areaControl', 'skirmisher', 'gunCarry'], lane: [6, 8], mid: [3.5, 5], late: [2.5, 3.5] },
  { pair: 'carry → tank', from: ['gunCarry'], to: ['tank'], lane: [8, 11], mid: [5, 7], late: [4, 5] },
  { pair: 'other → squishy', from: ['assassin', 'poke', 'spiritBurst', 'support', 'areaControl', 'skirmisher', 'tank'],
    to: ['assassin', 'poke', 'spiritBurst', 'support'], lane: [6, 8], mid: [4.5, 6], late: [3.5, 5] },
  { pair: 'other → tank', from: ['assassin', 'poke', 'spiritBurst', 'support', 'areaControl', 'skirmisher', 'tank'],
    to: ['tank'], lane: [10, 13], mid: [7, 9], late: [6, 8] },
] as const;
const TTK_MARKS = { lane: 3, mid: 16, late: 30 } as const;

/** Seconds for `a`'s gun to deal `hp`: shots at its rate, a full reload between magazines. */
export function timeToKill(a: Sample['gun'], hp: number): number {
  const shots = Math.ceil(hp / a.shot);
  const reloads = Math.floor((shots - 1) / a.magazine);
  return (shots - 1 - reloads) / a.rate + reloads * a.reload;
}
interface MatchResult {
  readonly seed: number;
  readonly winner: string | null;
  readonly minutes: number;
  /** Mark (minutes) → one sample per hero. */
  readonly samples: Record<number, Sample[]>;
  /** Mark → Seeds earned so far by reason, summed over heroes. */
  readonly income: Record<number, Partial<Record<SeedReason, number>>>;
  /** First fall of each tower type, minutes. */
  readonly firstFall: Partial<Record<string, number>>;
  readonly wallSeconds: number;
}

interface Options {
  readonly seed: number;
  readonly matches: number;
  readonly parallel: number;
  readonly minutes: number;
  readonly difficulty: BotDifficulty;
  readonly out: string | undefined;
  readonly child: boolean;
}

function options(): Options {
  const { values } = parseArgs({
    options: {
      seed: { type: 'string', default: '1' },
      matches: { type: 'string', default: '20' },
      parallel: { type: 'string', default: String(Math.max(1, Math.min(DEFAULT_WIDTH, Math.floor(availableParallelism() / 2)))) },
      minutes: { type: 'string', default: '60' },
      difficulty: { type: 'string', default: 'normal' },
      out: { type: 'string' },
      child: { type: 'boolean', default: false },
    },
  });
  const o = {
    seed: Number(values.seed),
    matches: Number(values.matches),
    parallel: Number(values.parallel),
    minutes: Number(values.minutes),
    difficulty: values.difficulty as BotDifficulty,
    out: values.out,
    child: values.child,
  };
  if (![o.seed, o.matches, o.parallel].every(Number.isInteger) || o.matches < 1 || o.parallel < 1 || !(o.minutes > 0) ||
      !['easy', 'normal', 'hard'].includes(o.difficulty)) {
    console.error('pacing: bad --seed, --matches, --parallel, --minutes or --difficulty');
    process.exit(2);
  }
  return o;
}

/** One match, sampled at the marks of match time (0:00 is tick 0; a pre-match runs at negative ticks). */
async function runMatch(s: number, minutes: number, difficulty: BotDifficulty): Promise<MatchResult> {
  const started = performance.now();
  const sim = await createSim({ seed: s, roster: allBotRoster(s, undefined, difficulty) });
  const heroes = sim.ctx.store.list('hero');
  const income: Partial<Record<SeedReason, number>> = {};
  sim.ctx.bus.on('seeds.gained', (e) => void (income[e.reason] = (income[e.reason] ?? 0) + e.amount));
  const samples: Record<number, Sample[]> = {};
  const incomeAt: Record<number, Partial<Record<SeedReason, number>>> = {};
  const markTicks = new Map(MARKS.map((m) => [Math.round(m * 60 * TICK_RATE), m]));
  const limit = Math.round(minutes * 60 * TICK_RATE);
  while (!sim.isOver && sim.tick < limit) {
    sim.step();
    const mark = markTicks.get(sim.tick);
    if (mark === undefined) continue;
    // The purse is spendable, not earned, so progress.netWorth leaves it out (GDD §8.1); the reference counts it.
    samples[mark] = heroes.map((h): Sample => {
      const def = sim.ctx.heroes[h.hero.heroId].def;
      const st = h.stats.final;
      const w = def.weapon;
      const magazine = Math.max(1, Math.round(st.magazine));
      const fullReload = w.reload === 'magazine' ? w.reloadS : (w.perRoundStartS ?? COMBAT.perRoundStartS) + w.reloadS * magazine;
      return {
        netWorth: h.progress.netWorth + ECONOMY.startSeeds,
        level: h.progress.level,
        hp: st.maxHealth / (def.stats.maxHealth ?? st.maxHealth),
        archetype: def.archetype,
        maxHealth: st.maxHealth,
        gun: {
          shot: st.weaponDamage * (1 + st.gunDamage) * w.pellets,
          rate: w.fireRate * (1 + st.fireRate),
          magazine,
          reload: fullReload / (1 + st.reloadSpeed),
        },
      };
    });
    incomeAt[mark] = { ...income };
  }
  const t = sim.telemetry();
  const firstFall: Partial<Record<string, number>> = {};
  for (const o of t.objectives) {
    if (['hawk', 'heron', 'warden', 'shrine', 'patron'].includes(o.what)) firstFall[o.what] ??= o.s / 60;
  }
  return { seed: s, winner: sim.winner, minutes: t.seconds / 60, samples, income: incomeAt, firstFall, wallSeconds: (performance.now() - started) / 1000 };
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n === 0 ? NaN : n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
};
const fmt = (n: number, d = 0): string => (Number.isFinite(n) ? n.toFixed(d) : '–');

interface MarkRow {
  readonly min: number;
  readonly matches: number;
  readonly netWorth: number;
  readonly level: number;
  readonly hp: number;
  readonly target: (typeof TARGETS)[number] | null;
  readonly pass: { readonly netWorth: boolean; readonly level: boolean; readonly hp: boolean } | null;
  readonly incomePerHero: Record<string, number>;
}
interface Summary {
  readonly matches: number;
  readonly decided: number;
  readonly lengthMin: { readonly median: number; readonly min: number; readonly max: number };
  readonly firstFallMin: Record<string, number>;
  readonly rows: readonly MarkRow[];
  /** Median time-to-kill per archetype pair at the lane, mid and late marks, beside its window. */
  readonly ttk: readonly { readonly pair: string; readonly lane: number; readonly mid: number; readonly late: number;
    readonly window: { readonly lane: readonly number[]; readonly mid: readonly number[]; readonly late: readonly number[] } }[];
}

function ttkMedian(results: readonly MatchResult[], mark: number, w: (typeof TTK_WINDOWS)[number]): number {
  const times: number[] = [];
  for (const r of results) {
    const s = r.samples[mark] ?? [];
    for (const a of s) {
      if (!(w.from as readonly string[]).includes(a.archetype)) continue;
      for (const b of s) if (b !== a && (w.to as readonly string[]).includes(b.archetype)) times.push(timeToKill(a.gun, b.maxHealth));
    }
  }
  return median(times);
}

function report(results: readonly MatchResult[]): Summary {
  const rows = MARKS.map((m): MarkRow => {
    const all = results.flatMap((r) => r.samples[m] ?? []);
    const t = TARGETS.find((x) => x.min === m);
    const nw = median(all.map((x) => x.netWorth));
    const level = median(all.map((x) => x.level));
    const hp = median(all.map((x) => x.hp));
    const incomeRows = results.flatMap((r) => (r.income[m] ? [r.income[m]] : []));
    const reasons = [...new Set(incomeRows.flatMap((x) => Object.keys(x)))].sort() as SeedReason[];
    const perHero = Object.fromEntries(reasons.map((k) => [k, median(incomeRows.map((x) => (x[k] ?? 0) / 12))]));
    return {
      min: m,
      matches: results.filter((r) => r.samples[m]).length,
      netWorth: nw,
      level,
      hp,
      target: t ?? null,
      pass: t && all.length ? { netWorth: Math.abs(nw / t.netWorth - 1) <= TOLERANCE.netWorth, level: Math.abs(level - t.level) <= TOLERANCE.level,
        hp: Math.abs(hp / t.hp - 1) <= TOLERANCE.hp } : null,
      incomePerHero: perHero,
    };
  });
  const lengths = results.map((r) => r.minutes);
  const decided = results.filter((r) => r.winner).length;
  const falls = Object.fromEntries(['hawk', 'heron', 'warden', 'shrine'].map((k) => [k, median(results.flatMap((r) => r.firstFall[k] ?? []))]));
  return {
    matches: results.length,
    decided,
    lengthMin: { median: median(lengths), min: Math.min(...lengths), max: Math.max(...lengths) },
    firstFallMin: falls,
    rows,
    ttk: TTK_WINDOWS.map((w) => ({
      pair: w.pair,
      lane: ttkMedian(results, TTK_MARKS.lane, w),
      mid: ttkMedian(results, TTK_MARKS.mid, w),
      late: ttkMedian(results, TTK_MARKS.late, w),
      window: { lane: w.lane, mid: w.mid, late: w.late },
    })),
  };
}

function print(r: Summary): void {
  const ok = (b: boolean | undefined): string => (b === undefined ? '' : b ? ' ok' : ' MISS');
  console.log('| Mark | Matches | Net worth (target) | Level (target) | Max HP × (target) |');
  console.log('|---|---|---|---|---|');
  for (const x of r.rows) {
    const t = x.target;
    console.log(`| ${x.min}:00 | ${x.matches} | ${fmt(x.netWorth)}${t ? ` (${t.netWorth})${ok(x.pass?.netWorth)}` : ''} | ${fmt(x.level, 1)}` +
      `${t ? ` (${t.level})${ok(x.pass?.level)}` : ''} | ${fmt(x.hp, 2)}${t ? ` (${t.hp})${ok(x.pass?.hp)}` : ''} |`);
  }
  for (const m of [10, 30]) {
    const x = r.rows.find((y) => y.min === m);
    if (!x) continue;
    const total = Object.values(x.incomePerHero).reduce((a, b) => a + b, 0);
    const mix = Object.entries(x.incomePerHero).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${fmt(v)} (${fmt((PERCENT * v) / total)}%)`);
    console.log(`Seeds earned per hero by ${m}:00 (medians): ${mix.join(', ')}`);
  }
  const inWindow = (v: number, [lo, hi]: readonly number[]): string => `${fmt(v, 1)} (${lo}–${hi})${v >= lo! && v <= hi! ? ' ok' : ' MISS'}`;
  console.log(`\n| Gun TTK, s | Lane ${TTK_MARKS.lane}:00 | Mid ${TTK_MARKS.mid}:00 | Late ${TTK_MARKS.late}:00 |`);
  console.log('|---|---|---|---|');
  for (const x of r.ttk) console.log(`| ${x.pair} | ${inWindow(x.lane, x.window.lane)} | ${inWindow(x.mid, x.window.mid)} | ${inWindow(x.late, x.window.late)} |`);
  const f = r.firstFallMin;
  console.log(`Matches:${r.matches}, decided ${r.decided}; length median ${fmt(r.lengthMin.median, 1)} min (${fmt(r.lengthMin.min, 1)}–` +
    `${fmt(r.lengthMin.max, 1)}; target ${TOLERANCE.lengthMin}–${TOLERANCE.lengthMax}). First fall, median min: Hawk ${fmt(f.hawk ?? NaN, 1)}, ` +
    `Heron ${fmt(f.heron ?? NaN, 1)}, Warden ${fmt(f.warden ?? NaN, 1)}, Shrine ${fmt(f.shrine ?? NaN, 1)}.`);
}

function runChild(s: number, minutes: number, difficulty: BotDifficulty): Promise<MatchResult | { seed: number; error: string }> {
  const args = ['--child', '--seed', String(s), '--minutes', String(minutes), '--difficulty', difficulty];
  return new Promise((done) => {
    let reply: MatchResult | { seed: number; error: string } | undefined;
    fork(process.argv[1] ?? '', args)
      .on('message', (m) => (reply = m as MatchResult))
      .on('exit', (code) => done(reply ?? { seed: s, error: `exited with code ${code} and no result` }));
  });
}

async function main(): Promise<void> {
  const { seed, matches, parallel, minutes, difficulty, out, child } = options();
  if (child) {
    try {
      process.send?.(await runMatch(seed, minutes, difficulty));
    } catch (err) {
      process.send?.({ seed, error: err instanceof Error ? (err.stack ?? err.message) : String(err) });
      process.exitCode = 1;
    }
    return;
  }
  const last = seed + matches - 1;
  const file = resolve(out ?? `out/pacing/summary-${seed}-${last}.json`);
  const todo = Array.from({ length: matches }, (_, i) => seed + i);
  const results: MatchResult[] = [];
  const crashes: { seed: number; error: string }[] = [];
  const started = performance.now();
  await Promise.all(Array.from({ length: Math.min(parallel, matches) }, async () => {
    for (let s = todo.shift(); s !== undefined; s = todo.shift()) {
      const r = await runChild(s, minutes, difficulty);
      if ('error' in r) crashes.push(r);
      else results.push(r);
      console.error(`pacing: seed ${s} ${'error' in r ? `crashed: ${r.error.split('\n')[0]}` : `${r.minutes.toFixed(1)} min, winner ${r.winner ?? 'none'}, ${r.wallSeconds.toFixed(0)} s`}`);
    }
  }));
  results.sort((a, b) => a.seed - b.seed);
  const summary = { seeds: [seed, last], difficulty, wallMinutes: (performance.now() - started) / 60_000, crashes, ...report(results) };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(summary, null, 2)}\n`);
  print(summary);
  console.log(`pacing: ${results.length} matches, ${crashes.length} crashed → ${file}`);
  if (crashes.length) process.exitCode = 1;
}

// Run as a script (or as one of its match children), not when a test imports TARGETS or timeToKill.
if (/pacing\.ts$/.test(process.argv[1] ?? '')) await main();
