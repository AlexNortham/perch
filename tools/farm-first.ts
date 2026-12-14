/**
 * Bot macro behaviour (D-AI-017, the user's farm-first rule), measured from the sim's events and positions.
 *
 *   npx tsx tools/farm-first.ts --seed N --out DIR     one all-bot match on the default map → DIR/seed-N.json
 *   npx tsx tools/farm-first.ts --report DIR           the medians and pooled shares over every seed-*.json in DIR
 *
 * - Engage: a hero damages an enemy hero after 10 s with no hero-to-hero damage dealt or taken. Alone: no allied hero
 *   within 20 m of the attacker and no objective (tower, Shrine, Patron, Roc, Egg, rune, Ember) within 30 m of either.
 * - Threat: an enemy hero damages one of a flock's structures (not a Nest) after 15 s without; answered when a hero of
 *   that flock stands within 40 m of it within 20 s.
 * - Join chance: at an engage, a hero of either side 20–60 m from it with half HP or more and nothing pressing (in lane,
 *   farm or shop mode); joined when it comes within 25 m of the engage point within 10 s.
 * - Alone engages are listed by the attacker's mode and cause: +finish (the victim under half its HP fraction), +aimed
 *   (the bot's chosen target; else an incidental hit).
 * - Income: Seeds gained by reason. Farm = lastHit, pod, share (lane), thicket (camps), nest (crates).
 * - Good farmer: passive + half the value of every enemy fledgling that died in a lane (two laners) + a sixth of the
 *   value of every camp creature spawned on the flock's half (all cleared), at 5, 10 and 20 minutes.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { allBotRoster, createSim } from '../src/sim';
import { botsOf } from '../src/sim/ai';
import type { EntityId, HeroEntity, Team } from '../src/sim/core/contracts';
import { ECONOMY } from '../src/sim/data/economy';

const TICKS = 60;
const ENGAGE_GAP_S = 10;
const ALONE_ALLY_M = 20;
const ALONE_OBJECTIVE_M = 30;
const THREAT_GAP_S = 15;
const ANSWER_S = 20;
const ANSWER_M = 40;
const JOIN_MIN_M = 20;
const JOIN_MAX_M = 60;
const JOIN_HP = 0.5;
const JOIN_S = 10;
const JOINED_M = 25;
/** Heroes with nothing pressing (not fighting, defending, pushing, on an objective or retreating). */
const FREE = ['lane', 'farm', 'shop'];
const SAMPLE_TICKS = 30;
const MARKS = [5, 10, 20] as const;
const FARM = ['lastHit', 'pod', 'share', 'thicket', 'nest'];
const PER_LANE = 2;
const HEROES_PER_FLOCK = 6;

const { values } = parseArgs({ options: { seed: { type: 'string' }, out: { type: 'string' }, report: { type: 'string' }, minutes: { type: 'string', default: '60' } } });

interface MatchResult {
  seed: number;
  minutes: number;
  winner: Team | null;
  kills: number;
  kills10: number;
  engages: number;
  alone: number;
  aloneByMode: Record<string, number>;
  threats: number;
  answered: number;
  joinChances: number;
  joins: number;
  /** Mark (minutes) → mean Seeds a hero by reason, and the good farmer's. */
  income: Record<string, Record<string, number>>;
  goodFarmer: Record<string, number>;
}

const flat = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

async function runMatch(seed: number, minutes: number): Promise<MatchResult> {
  const sim = await createSim({ seed, roster: allBotRoster(seed) });
  const { ctx } = sim;
  const { store, clock, bus } = ctx;
  const heroOf = (id: EntityId | null): HeroEntity | undefined => {
    if (id === null) return undefined;
    const e = store.get(id);
    if (!e) return undefined;
    if (e.kind === 'hero') return e;
    const owner = (e as unknown as Record<string, { owner?: EntityId | null } | undefined>)[e.kind]?.owner;
    return owner == null ? undefined : store.getKind(owner, 'hero');
  };
  const heroes = (): HeroEntity[] => store.list('hero').filter((x) => !x.health.dead);
  const objectiveNear = (p: { x: number; z: number }): boolean =>
    store.list('structure').some((s) => !s.health.dead && !s.structure.breakable && flat(s.pos, p) <= ALONE_OBJECTIVE_M) ||
    store.list('unit').some((u) => u.unit.type === 'roc' && !u.health.dead && flat(u.pos, p) <= ALONE_OBJECTIVE_M) ||
    store.list('pickup').some((k) => (k.pickup.type === 'egg' || k.pickup.type === 'rune' || k.pickup.type === 'ember') && flat(k.pos, p) <= ALONE_OBJECTIVE_M);
  const modeOf = (id: EntityId): string => botsOf(ctx).find((b) => b.id === id)?.mode() ?? 'human';

  const r: MatchResult = { seed, minutes: 0, winner: null, kills: 0, kills10: 0, engages: 0, alone: 0, aloneByMode: {}, threats: 0, answered: 0, joinChances: 0, joins: 0, income: {}, goodFarmer: {} };
  const lastFight = new Map<EntityId, number>();
  const lastThreat = new Map<EntityId, number>();
  const threats: { s: EntityId; team: Team; at: number; done: boolean }[] = [];
  const joins: { hero: EntityId; p: { x: number; z: number }; at: number; done: boolean }[] = [];
  const seeds: Record<Team, Record<string, number>> = { dawn: {}, dusk: {}, neutral: {} };
  const lanePool: Record<string, number> = {};
  const campPool: Record<Team, number> = { dawn: 0, dusk: 0, neutral: 0 };
  const campSeen = new Set<EntityId>();
  const dawnZ = Math.sign(ctx.map.spawns.find((s) => s.team === 'dawn')?.pos.z ?? -1);

  bus.on('seeds.gained', (e) => {
    const team = store.getKind(e.hero, 'hero')?.team;
    if (team) seeds[team][e.reason] = (seeds[team][e.reason] ?? 0) + e.amount;
  });
  bus.on('entity.died', (e) => {
    if (e.victimKind === 'hero') {
      r.kills++;
      if (clock.seconds < 600) r.kills10++;
      return;
    }
    const base = (ECONOMY.fledgling.base as Partial<Record<string, number>>)[e.victimType];
    const u = e.victimKind === 'unit' ? store.getKind(e.victim, 'unit') : undefined;
    if (base === undefined || !u || u.unit.lane == null || e.victimTeam === 'neutral') return;
    const v = base * Math.min(ECONOMY.fledgling.growthCap, 1 + (ECONOMY.fledgling.growthPerMin * clock.seconds) / 60) * (u.unit.rallied ? ECONOMY.fledgling.rallied : 1);
    const takers: Team = e.victimTeam === 'dawn' ? 'dusk' : 'dawn';
    lanePool[`${takers}/${u.unit.lane}`] = (lanePool[`${takers}/${u.unit.lane}`] ?? 0) + v;
  });
  bus.on('damage.applied', (e) => {
    const now = clock.tick;
    const a = heroOf(e.source);
    if (!a) return;
    if (e.targetKind === 'structure') {
      const s = store.getKind(e.target, 'structure');
      if (!s || s.structure.breakable || s.team === a.team || s.team === 'neutral') return;
      if (now - (lastThreat.get(s.id) ?? -Infinity) > THREAT_GAP_S * TICKS) {
        r.threats++;
        threats.push({ s: s.id, team: s.team, at: now, done: false });
      }
      lastThreat.set(s.id, now);
      return;
    }
    if (e.targetKind !== 'hero') return;
    const b = store.getKind(e.target, 'hero');
    if (!b || b.team === a.team) return;
    const quiet = now - (lastFight.get(a.id) ?? -Infinity) > ENGAGE_GAP_S * TICKS;
    lastFight.set(a.id, now);
    lastFight.set(b.id, now);
    if (!quiet) return;
    r.engages++;
    const allies = heroes().filter((x) => x.team === a.team && x.id !== a.id);
    if (!allies.some((x) => flat(x.pos, a.pos) <= ALONE_ALLY_M) && !objectiveNear(a.pos) && !objectiveNear(b.pos)) {
      r.alone++;
      const fin = b.health.hp / b.stats.final.maxHealth < 0.5 * (a.health.hp / a.stats.final.maxHealth) ? "+finish" : "";
      const aimed = botsOf(ctx).find((x) => x.id === a.id)?.debug().target === b.id ? "+aimed" : "";
      const m = `${modeOf(a.id)}:${e.ability ? "ability" : e.item ? "item" : e.via}${fin}${aimed}`;
      r.aloneByMode[m] = (r.aloneByMode[m] ?? 0) + 1;
    }
    for (const x of heroes()) {
      const d = flat(x.pos, a.pos);
      if (x.id === a.id || x.id === b.id || d <= JOIN_MIN_M || d > JOIN_MAX_M || x.health.hp < x.stats.final.maxHealth * JOIN_HP || !FREE.includes(modeOf(x.id))) continue;
      r.joinChances++;
      joins.push({ hero: x.id, p: { x: a.pos.x, z: a.pos.z }, at: now, done: false });
    }
  });

  const limit = minutes * 60 * TICKS;
  let mark = 0;
  while (!sim.isOver && clock.tick < limit) {
    sim.step();
    sim.drainEvents();
    if (clock.tick % SAMPLE_TICKS !== 0) continue;
    const now = clock.tick;
    const live = heroes();
    for (const t of threats) {
      if (t.done) continue;
      const s = store.getKind(t.s, 'structure');
      if (s && live.some((x) => x.team === t.team && flat(x.pos, s.pos) <= ANSWER_M)) { t.done = true; r.answered++; }
      else if (now - t.at > ANSWER_S * TICKS || !s || s.health.dead) t.done = true;
    }
    for (const j of joins) {
      if (j.done) continue;
      const x = store.getKind(j.hero, 'hero');
      if (x && !x.health.dead && flat(x.pos, j.p) <= JOINED_M) { j.done = true; r.joins++; }
      else if (now - j.at > JOIN_S * TICKS) j.done = true;
    }
    for (const u of store.list('unit')) {
      if (u.team !== 'neutral' || u.unit.camp == null || campSeen.has(u.id)) continue;
      campSeen.add(u.id);
      const anchor = ctx.map.thickets[u.unit.camp];
      const per = ECONOMY.thicket.perCreature[u.unit.type];
      if (!anchor || per === undefined) continue;
      campPool[Math.sign(anchor.pos.z) === dawnZ ? 'dawn' : 'dusk'] += per * (1 + (ECONOMY.thicket.perMinute * clock.seconds) / 60);
    }
    const m = MARKS[mark];
    if (m !== undefined && clock.seconds >= m * 60) {
      mark++;
      const row: Record<string, number> = {};
      for (const team of ['dawn', 'dusk'] as const) for (const [k, v] of Object.entries(seeds[team])) row[k] = (row[k] ?? 0) + v / (2 * HEROES_PER_FLOCK);
      r.income[m] = row;
      let good = 0;
      for (const team of ['dawn', 'dusk'] as const) {
        const lanes = Object.entries(lanePool).filter(([k]) => k.startsWith(`${team}/`)).map(([, v]) => v / PER_LANE);
        const lane = lanes.length ? lanes.reduce((p, q) => p + q, 0) / lanes.length : 0;
        good += ((seeds[team].passive ?? 0) / HEROES_PER_FLOCK + lane + campPool[team] / HEROES_PER_FLOCK) / 2;
      }
      r.goodFarmer[m] = good;
    }
  }
  r.minutes = clock.seconds / 60;
  r.winner = sim.winner;
  return r;
}

const median = (a: number[]): number => {
  const s = [...a].sort((p, q) => p - q);
  return s.length === 0 ? NaN : s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};

function report(dir: string): void {
  const rs: MatchResult[] = readdirSync(dir).filter((f) => /^seed-\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
  const sum = (k: keyof MatchResult): number => rs.reduce((p, x) => p + (x[k] as number), 0);
  const pct = (a: number, b: number): string => `${((a / Math.max(1, b)) * 100).toFixed(0)}%`;
  const modes: Record<string, number> = {};
  for (const x of rs) for (const [k, v] of Object.entries(x.aloneByMode)) modes[k] = (modes[k] ?? 0) + v;
  console.log(`${dir}: ${rs.length} matches, decided ${rs.filter((x) => x.winner).length}, length median ${median(rs.map((x) => x.minutes)).toFixed(1)} min`);
  console.log(`  kills/min median ${median(rs.map((x) => x.kills / x.minutes)).toFixed(2)}, kills by 10:00 median ${median(rs.map((x) => x.kills10))}`);
  const picked = Object.entries(modes).filter(([k]) => k.includes("+aimed") && !k.includes("+finish")).reduce((p, [, v]) => p + v, 0);
  console.log(`  engages ${sum('engages')}, alone ${sum('alone')} (${pct(sum('alone'), sum('engages'))}; a match median ${median(rs.map((x) => x.alone))}; picked, not finishing: ${picked}) by mode ${JSON.stringify(modes)}`);
  console.log(`  threats answered ${pct(sum('answered'), sum('threats'))} of ${sum('threats')}; fights joined by free heroes ${pct(sum('joins'), sum('joinChances'))} of ${sum('joinChances')}`);
  for (const m of MARKS) {
    const rows = rs.map((x) => x.income[m]).filter((x): x is Record<string, number> => !!x);
    const total = median(rows.map((x) => Object.entries(x).filter(([k]) => k !== 'passive').reduce((p, [, v]) => p + v, 0)));
    const farm = median(rows.map((x) => FARM.reduce((p, k) => p + (x[k] ?? 0), 0)));
    const all = median(rows.map((x) => Object.values(x).reduce((p, v) => p + v, 0)));
    console.log(`  ${m}:00 a hero: ${all.toFixed(0)} Seeds (farm ${farm.toFixed(0)}, ${pct(farm, total)} of earned) against a good farmer's ${median(rs.map((x) => x.goodFarmer[m] ?? NaN).filter((v) => !Number.isNaN(v))).toFixed(0)}`);
  }
}

if (values.report) report(values.report);
else {
  const seed = Number(values.seed ?? 1);
  const dir = values.out ?? 'out/farm-first';
  mkdirSync(dir, { recursive: true });
  const res = await runMatch(seed, Number(values.minutes));
  writeFileSync(`${dir}/seed-${seed}.json`, `${JSON.stringify(res)}\n`);
  console.log(`farm-first: seed ${seed} ${res.minutes.toFixed(1)} min, ${res.kills} kills, ${res.alone}/${res.engages} engages alone`);
}
