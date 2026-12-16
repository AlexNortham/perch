// The Stage 4 interactables (GDD §§7.13–7.15, §8.8) on the reworked map (D-LEVEL-016): Keepsakes, Bell Feeders, Berries,
// Lookouts and the Magpie Den. The rework has no Hides, Bough Springs, ivy curtains or Cellar Run, so their tests went
// with it. Written test-first (D-EP-006, W4.5 QA): gated until
// sim/world, physics, combat and items land them in wave 5.
// Run with PERCH_PENDING=1 npx vitest run tests/rules/interactables.test.ts
import { describe, expect, it } from 'vitest';
import { canSee } from '../../src/sim/core/vision';
import { type EntityId, type InteractableAnchor, type MapData, type PickupEntity, type StatId, type StructureEntity, type Vec3 } from '../../src/sim/core/contracts';
import { loadRework, loadRing } from '../../src/sim/world/map';
import { TICK_RATE } from '../../src/sim/data/core';
import { COMBAT } from '../../src/sim/data/combat';
import { ECONOMY } from '../../src/sim/data/economy';
import type { Sandbox } from '../helpers/sandbox';
import { advanceTo, earned, flat, heavyMelee, lightMelee, minutes, mmss, pickupsOf, seconds, standBeside, world } from '../helpers/world';

const TIMEOUT_MS = 300_000;
const BIG_HP = { stats: [{ stat: 'maxHealth', op: 'add', value: 1_000_000 }] } as const;

// ---- Keepsakes (§7.13) ----------------------------------------------------------------------------------------------

/** Spawn `n` keepsake pickups on the hero and let it collect them (reach 1.5 m, §7.9). */
function grantKeepsakes(sb: Sandbox, hero: EntityId, n: number): void {
  const at = { ...sb.hero(hero).pos };
  for (let i = 0; i < n; i++) {
    sb.ctx.store.spawn({ kind: 'pickup', team: 'neutral', pos: { ...at }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.5,
      pickup: { type: 'keepsake', variant: '', value: 0, expiresAt: null, carrier: null } });
    sb.step(2);
  }
}

describe('W5 Keepsakes (§7.13)', { timeout: TIMEOUT_MS }, () => {
  it('§7.13 each keepsake is one type drawn by weight; the strength is the time bucket\'s value (0–9:59, 10:00–29:59, 30:00+)', async () => {
    /** [stat, value in each bucket]. */
    const TABLE: readonly (readonly [StatId, readonly [number, number, number]])[] = [
      ['gunDamage', [0.025, 0.035, 0.05]], ['fireRate', [0.015, 0.02, 0.03]], ['magazine', [0.04, 0.06, 0.08]],
      ['maxHealth', [15, 25, 35]], ['songPower', [2, 3, 4]], ['talonResist', [0.0075, 0.01, 0.015]],
      ['songResist', [0.0075, 0.01, 0.015]], ['cooldownReduction', [0.005, 0.0075, 0.01]],
      ['moveSpeed', [0.1, 0.15, 0.2]], ['staminaRecharge', [0.02, 0.03, 0.04]],
    ];
    for (const [bucket, at] of [[0, mmss(5)], [1, mmss(15)], [2, mmss(35)]] as const) {
      const sb = await world({ heroes: ['shrike', 'lyrebird'] });
      const hero = sb.heroes[0]!;
      advanceTo(sb, at);
      grantKeepsakes(sb, hero, 12);
      const k = sb.hero(hero).keepsakes!;
      expect(k.count).toBe(12);
      for (const [stat, value] of Object.entries(k.totals) as [StatId, number][]) {
        const row = TABLE.find(([s]) => s === stat);
        expect(row, `${stat} is a keepsake stat`).toBeDefined();
        const n = value / row![1][bucket];
        expect(Math.abs(n - Math.round(n)), `${stat} total is a whole number of keepsakes at bucket ${bucket}`).toBeLessThan(0.01);
      }
      const sum = (Object.entries(k.totals) as [StatId, number][]).reduce((t, [s, v]) => t + Math.round(v / TABLE.find(([n]) => n === s)![1][bucket]), 0);
      expect(sum, 'twelve keepsakes, twelve draws').toBe(12);
    }
  });

  it('§7.13 the type received last has its weight halved for the next draw (repeats are rarer than independent draws)', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const hero = sb.heroes[0]!;
    advanceTo(sb, mmss(5));
    const seq: string[] = [];
    for (let i = 0; i < 1000; i++) {
      sb.clearEvents();
      grantKeepsakes(sb, hero, 1);
      const e = sb.eventsOf('objective').find((x) => x.action === 'keepsakeGained');
      seq.push(e?.variant ?? '?');
    }
    expect(seq.includes('?'), 'every pickup fires keepsakeGained with its variant').toBe(false);
    const repeats = seq.slice(1).filter((v, i) => v === seq[i]).length / (seq.length - 1);
    // Independent draws repeat 11.5% of the time (Σw² / (Σw)² for the §7.13 weights); with the halving, about 7%.
    expect(repeats).toBeLessThan(0.095);
    expect(new Set(seq).size, 'all ten types appear').toBe(10);
  });

  it('§7.13 keepsakes of one type add together and count as ONE source in the resist and CDR stacks (world:keepsakes)', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const hero = sb.heroes[0]!;
    advanceTo(sb, mmss(5));
    sb.modify(hero, 'qa-resist', { stats: [{ stat: 'talonResist', op: 'stack', value: 0.12 }, { stat: 'cooldownReduction', op: 'stack', value: 0.08 }] });
    grantKeepsakes(sb, hero, 60);
    expect(sb.hero(hero).stats.sources.has('world:keepsakes'), 'D-ARCH-024: one source').toBe(true);
    const { totals } = sb.hero(hero).keepsakes!;
    const f = sb.hero(hero).stats.final;
    expect(f.talonResist).toBeCloseTo(1 - (1 - 0.12) * (1 - (totals.talonResist ?? 0)), 3);
    expect(f.cooldownReduction).toBeCloseTo(1 - (1 - 0.08) * (1 - (totals.cooldownReduction ?? 0)), 3);
  });

  it('§7.13 caps from keepsakes alone: 15% per resist, 10% CDR, +2.0 m/s move speed', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const hero = sb.heroes[0]!;
    advanceTo(sb, mmss(35));
    grantKeepsakes(sb, hero, 600);
    const t = sb.hero(hero).keepsakes!.totals;
    expect(t.talonResist).toBeCloseTo(0.15, 3);
    expect(t.songResist).toBeCloseTo(0.15, 3);
    expect(t.cooldownReduction).toBeCloseTo(0.1, 3);
    expect(t.moveSpeed).toBeCloseTo(2, 2);
  });

  it('§7.13 keepsakes survive death and last the match; the hero view carries the count for the HUD', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const [hero, foe] = sb.heroes as [EntityId, EntityId];
    advanceTo(sb, mmss(5));
    grantKeepsakes(sb, hero, 5);
    sb.apply({ kind: 'damage', amount: 1_000_000, type: 'talon' }, hero, sb.cause(foe, { via: 'weapon' }));
    sb.step(2);
    expect(sb.hero(hero).keepsakes!.count).toBe(5);
    expect(sb.view.heroes.find((h) => h.id === hero)?.keepsakes?.count, 'HeroView.keepsakes').toBe(5);
  });
});

// ---- Bell Feeders (§7.14) -------------------------------------------------------------------------------------------

const feederAnchors = (sb: Sandbox): InteractableAnchor[] => (sb.ctx.map.interactables ?? []).filter((i) => i.kind === 'feeder');
const feeders = (sb: Sandbox): StructureEntity[] =>
  sb.ctx.store.list('structure').filter((s) => s.structure.variant === 'feeder' && !s.removed);
/** The rework's Feeders in Dawn's half (D-LEVEL-016); Dusk's mirror them in z. */
const FEEDERS_DAWN = [[-92, 0, -58], [48, 0, -112]] as const;
/** Each map's Dusk twin of a point: the ring turns (x, z) to (−x, −z), the rework mirrors z. Twins match by count per quarter. */
const MAPS = [
  { name: 'ring', map: loadRing(), twin: (p: Vec3): Vec3 => ({ x: -p.x, y: p.y, z: -p.z }), feeders: 8, lookouts: 14 },
  { name: 'rework', map: loadRework(), twin: (p: Vec3): Vec3 => ({ x: p.x, y: p.y, z: -p.z }), feeders: 4, lookouts: 4 },
] as const;
const kindOn = (map: MapData, kind: InteractableAnchor['kind']) => (map.interactables ?? []).filter((i) => i.kind === kind);
/** Quarters whose count differs from their twin quarter's. */
const twinned = (anchors: readonly InteractableAnchor[], twin: (p: Vec3) => Vec3) => [[1, -1], [-1, -1], [-1, 1], [1, 1]].filter(([sx, sz]) => {
  const t = twin({ x: sx!, y: 0, z: sz! });
  const n = (x: number, z: number) => anchors.filter((a) => Math.sign(a.pos.x) === x && Math.sign(a.pos.z) === z).length;
  return n(sx!, sz!) !== n(Math.sign(t.x), Math.sign(t.z));
});

async function feederWorld() {
  const sb = await world({ heroes: ['shrike', { hero: 'kingfisher', team: 'dawn' }, 'lyrebird'] });
  advanceTo(sb, mmss(8, 1));
  const [hero, ally, foe] = sb.heroes as [EntityId, EntityId, EntityId];
  const feeder = feeders(sb)[0]!;
  sb.modify(hero, 'qa-hp', BIG_HP);
  sb.modify(ally, 'qa-hp', BIG_HP);
  standBeside(sb, hero, feeder.pos);
  return { sb, hero, ally, foe, feeder, F: ECONOMY.feeder.base + ECONOMY.feeder.perMinute * minutes(sb) };
}

describe('W5 Bell Feeders (§7.14)', { timeout: TIMEOUT_MS }, () => {
  it('§7.14 where: 8 on the ring, two per quarter, each in a vault room beside its tier-3 camp (D-LEVEL-032); 4 on the rework (D-LEVEL-016); twin quarters hold as many; none tied to a camp', () => {
    for (const { name, map, twin, feeders: n } of MAPS) {
      const anchors = kindOn(map, 'feeder');
      expect(anchors, name).toHaveLength(n);
      expect(twinned(anchors, twin), `${name}: each quarter has as many Feeders as its twin`).toHaveLength(0);
      expect(anchors.filter((a) => a.camp !== undefined), `${name}: no camp hybrids`).toHaveLength(0);
    }
    const ring = MAPS[0].map;
    for (const [sx, sz] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) {
      expect(kindOn(ring, 'feeder').filter((a) => Math.sign(a.pos.x) === sx && Math.sign(a.pos.z) === sz), `two in the quarter (${sx}, ${sz})`).toHaveLength(2);
    }
    for (const a of kindOn(ring, 'feeder')) {
      const camp = ring.thickets.some((t) => t.tier === 3 && Math.abs(t.pos.y - a.pos.y) < 1 && Math.hypot(t.pos.x - a.pos.x, t.pos.z - a.pos.z) < 8);
      expect(camp, `the ring's Feeder at (${a.pos.x}, ${a.pos.y}, ${a.pos.z}) stands in a vault beside its tier-3 camp`).toBe(true);
    }
    const rework = kindOn(MAPS[1].map, 'feeder');
    for (const [x, y, z] of FEEDERS_DAWN) {
      expect(rework.some((a) => Math.abs(a.pos.x - x) < 1.5 && Math.abs(a.pos.y - y) < 1 && Math.abs(a.pos.z - z) < 1.5), `rework (${x}, ${y}, ${z})`).toBe(true);
    }
  });

  it('§7.14 spawn at 8:00 with 480 HP; only melee damages it (a light hit 60, a heavy hit 120); bullets and abilities do nothing', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    advanceTo(sb, mmss(7, 59));
    expect(feeders(sb)).toHaveLength(0);
    advanceTo(sb, mmss(8, 1));
    expect(feederAnchors(sb).length, 'the map has Feeders').toBeGreaterThan(0);
    expect(feeders(sb), 'every Feeder of the map').toHaveLength(feederAnchors(sb).length);
    const [hero] = sb.heroes as [EntityId];
    const f = feeders(sb)[0]!;
    expect(f.stats.final.maxHealth).toBe(480);
    sb.apply({ kind: 'damage', amount: 500, type: 'talon' }, f.id, sb.cause(hero, { via: 'weapon' }));
    sb.apply({ kind: 'damage', amount: 500, type: 'song' }, f.id, sb.cause(hero, { via: 'ability' }));
    sb.step();
    expect(f.health.hp, 'not by bullets or abilities').toBe(480);
    sb.modify(hero, 'qa-hp', BIG_HP);
    standBeside(sb, hero, f.pos);
    lightMelee(sb, hero);
    expect(f.health.hp, 'light hit: 60, whatever the level or items').toBe(420);
    heavyMelee(sb, hero);
    expect(f.health.hp, 'heavy hit: 120').toBe(300);
  });

  it('§7.14 swing-back: each melee hit costs the hitter 70 Song damage (resists apply), except while the Feeder chimes', async () => {
    const { sb, hero, feeder } = await feederWorld();
    sb.clearEvents();
    lightMelee(sb, hero);
    const swing = sb.eventsOf('damage.applied').find((e) => e.target === hero && e.damageType === 'song')!;
    expect(swing.amount).toBeCloseTo(70 * (1 - sb.hero(hero).stats.final.songResist), 0);
    while (feeder.health.hp > 180 + 1) lightMelee(sb, hero);
    lightMelee(sb, hero);
    expect(feeder.health.hp).toBeLessThanOrEqual(180);
    sb.clearEvents();
    lightMelee(sb, hero);
    expect(sb.eventsOf('damage.applied').filter((e) => e.target === hero && e.damageType === 'song'), 'no swing-back while it chimes').toHaveLength(0);
  });

  it('§7.14 seeds: F = base + perMinute × minutes (economy data, D-BAL-007) set at the first hit; a light hit pays F/16, a heavy hit F/8', async () => {
    const { sb, hero, F } = await feederWorld();
    sb.clearEvents();
    lightMelee(sb, hero);
    expect(earned(sb, hero, 'nest')).toBe(Math.floor(F / 16));
    sb.clearEvents();
    heavyMelee(sb, hero);
    expect(earned(sb, hero, 'nest')).toBe(Math.floor(F / 8));
  });

  it('§7.14 chime: at 180 HP the lamp is lit 0.5 s in every 1.5 s (60%) or 0.3 s in every 1.0 s (40%); no swing-back while it chimes', async () => {
    const { sb, hero, feeder } = await feederWorld();
    while (feeder.health.hp > 180) heavyMelee(sb, hero);
    const samples: boolean[] = [];
    for (let i = 0; i < 6 * TICK_RATE; i++) {
      sb.step();
      samples.push(feeder.structure.lit === true);
    }
    const lit = samples.filter(Boolean).length / samples.length;
    const shortLit = Math.abs(lit - 0.5 / 1.5) < 0.06;
    const longLit = Math.abs(lit - 0.3 / 1.0) < 0.06;
    expect(shortLit || longLit, `lit fraction ${lit.toFixed(2)} is 1/3 or 3/10`).toBe(true);
  });

  it('§7.14 the breaking hit also pays F/2, split evenly among the heroes who hit it in the last 5 s', async () => {
    const { sb, hero, ally, feeder, F } = await feederWorld();
    standBeside(sb, ally, feeder.pos, 1.2);
    while (feeder.health.hp > 120) lightMelee(sb, hero);
    lightMelee(sb, ally);
    sb.clearEvents();
    while (!feeder.health.dead && !feeder.removed) heavyMelee(sb, hero);
    const half = Math.floor(F / 2 / 2);
    expect(earned(sb, ally, 'nest'), 'the ally who hit in the last 5 s shares the F/2').toBeGreaterThanOrEqual(half);
  });

  it('§7.14 full chime: a breaking hit while the lamp is lit gives 1 keepsake for a light hit, 3 for a heavy hit; off the beat, seeds only', async () => {
    for (const heavy of [false, true]) {
      const { sb, hero, feeder } = await feederWorld();
      while (feeder.health.hp > 180) heavyMelee(sb, hero);
      // Reduce to the last hit, then wait for a lit moment.
      while (feeder.health.hp > (heavy ? 120 : 60)) lightMelee(sb, hero);
      expect(sb.stepUntil(() => feeder.structure.lit === true, 3 * TICK_RATE), 'the lamp lights').not.toBeNull();
      if (heavy) {
        // A heavy hit lands 0.6 s after its press, longer than either lit window (D-OBJ-013): press ahead of the beat
        // so it lands just after the lamp next lights.
        const start = sb.sim.tick;
        sb.stepUntil(() => feeder.structure.lit === false, 3 * TICK_RATE);
        sb.stepUntil(() => feeder.structure.lit === true, 3 * TICK_RATE);
        const period = sb.sim.tick - start;
        sb.step(period - Math.round(COMBAT.melee.heavyWindupS * TICK_RATE) + 2);
        heavyMelee(sb, hero);
      } else lightMelee(sb, hero);
      expect(sb.hero(hero).keepsakes?.count ?? 0, heavy ? 'heavy on the beat: 3' : 'light on the beat: 1').toBe(heavy ? 3 : 1);
    }
    const { sb, hero, feeder } = await feederWorld();
    while (feeder.health.hp > 180) heavyMelee(sb, hero);
    while (feeder.health.hp > 60) lightMelee(sb, hero);
    expect(sb.stepUntil(() => feeder.structure.lit === false, 3 * TICK_RATE)).not.toBeNull();
    lightMelee(sb, hero);
    expect(sb.hero(hero).keepsakes?.count ?? 0, 'off the beat: seeds only').toBe(0);
  });

  it('§7.14 respawn: 5:00 after it breaks (Granary: 5:00 after both the Feeder and its Rat camp are cleared)', async () => {
    const { sb, hero, feeder } = await feederWorld();
    const idx = feeder.structure.anchor!;
    while (!feeder.health.dead && !feeder.removed) heavyMelee(sb, hero);
    const at = seconds(sb);
    advanceTo(sb, at + mmss(5) - 3);
    expect(sb.ctx.objectives.interactableAt?.[idx], 'scheduled').not.toBeNull();
    advanceTo(sb, at + mmss(5) + 3);
    expect(feeders(sb).some((f) => f.structure.anchor === idx), 'back after 5:00').toBe(true);
  });
});

// ---- Berries, Hides, Springs, Lookouts, ivy, Cellar Run, Magpie Den (§7.15) -----------------------------------------

const berries = (sb: Sandbox): PickupEntity[] => pickupsOf(sb, 'berry');

describe('W5 Berries (§7.15)', { timeout: TIMEOUT_MS }, () => {
  it('§7.15 Berries: every Berry of the map is out, first at 2:30; eating (within 1.2 m) heals 15% of max HP over 4 s; respawns 3:00 after eaten', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const [hero, foe] = sb.heroes as [EntityId, EntityId];
    const total = (sb.ctx.map.interactables ?? []).filter((i) => i.kind === 'berry').length;
    expect(total, 'the map has Berries').toBeGreaterThan(0);
    advanceTo(sb, mmss(2, 29));
    expect(berries(sb)).toHaveLength(0);
    advanceTo(sb, mmss(2, 31));
    expect(berries(sb)).toHaveLength(total);
    const b = berries(sb)[0]!;
    const max = sb.hero(hero).stats.final.maxHealth;
    sb.apply({ kind: 'damage', amount: max * 0.6, type: 'talon' }, hero, sb.cause(foe, { via: 'weapon' }));
    sb.step();
    const hurt = sb.health(hero).hp;
    sb.place(hero, { x: b.pos.x - 2, y: b.pos.y, z: b.pos.z });
    sb.step(TICK_RATE);
    expect(b.removed, 'not eaten from 2 m').toBeFalsy();
    sb.place(hero, { x: b.pos.x - 1.1, y: b.pos.y, z: b.pos.z });
    sb.step(2);
    expect(sb.eventsOf('objective').filter((e) => e.action === 'berryEaten' && e.hero === hero)).toHaveLength(1);
    sb.step(2 * TICK_RATE);
    expect(sb.health(hero).hp - hurt, 'half the heal after 2 s').toBeCloseTo(max * 0.15 / 2, -1);
    sb.step(2 * TICK_RATE + 6);
    expect(sb.health(hero).hp - hurt, '15% of max HP in all').toBeCloseTo(max * 0.15, 0);
    const eaten = seconds(sb);
    sb.place(hero, { x: b.pos.x - 10, y: b.pos.y, z: b.pos.z }); // away, or it eats the Berry again as it returns
    advanceTo(sb, eaten + mmss(3) - 6);
    expect(berries(sb)).toHaveLength(total - 1);
    advanceTo(sb, eaten + mmss(3) + 6);
    expect(berries(sb)).toHaveLength(total);
  });
});

describe('W5 Lookouts (§7.15)', { timeout: TIMEOUT_MS }, () => {
  it('§7.15 map: 14 Lookouts on the ring, 3 per district on roofs and one on each rune perch deck (D-LEVEL-032); 4 on the rework; twin quarters hold as many', () => {
    for (const { name, map, twin, lookouts: n } of MAPS) {
      const anchors = kindOn(map, 'lookout');
      expect(anchors, name).toHaveLength(n);
      expect(twinned(anchors, twin), `${name}: each quarter has as many Lookouts as its twin`).toHaveLength(0);
    }
    const ring = MAPS[0].map;
    const onRoof = kindOn(ring, 'lookout').filter((a) => (ring.buildings ?? []).some((b) => b.roof.walkable && Math.abs(b.roof.y - a.pos.y) < 0.1
      && Math.abs(a.pos.x - b.footprint.centre.x) < b.footprint.size.x / 2 && Math.abs(a.pos.z - b.footprint.centre.z) < b.footprint.size.z / 2));
    expect(onRoof, 'the districts\' 12 stand on walkable roofs').toHaveLength(12);
    for (const r of ring.runeSpots) {
      expect(kindOn(ring, 'lookout').some((a) => Math.abs(a.pos.y - r.pos.y) < 0.1 && Math.hypot(a.pos.x - r.pos.x, a.pos.z - r.pos.z) < 6), 'one on each rune perch deck').toBe(true);
    }
  });

  it('§7.15 within 3 m of a Lookout the sight radius is 60 m instead of 40 m: an enemy 50 m away is seen only from the Lookout', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const [hero, foe] = sb.heroes as [EntityId, EntityId];
    // Buildings sit on most 50 m lines of the detailed map, so try each Lookout in eight compass directions. A sample
    // counts when the foe (about 54 m from a hero standing 20 m behind the Lookout) is NOT seen from there, and IS seen
    // from the Lookout itself, 50 m off.
    let seenOnlyFromLookout = 0;
    for (const lookout of (sb.ctx.map.interactables ?? []).filter((i) => i.kind === 'lookout')) {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        sb.place(foe, { x: lookout.pos.x + 50 * Math.cos(a), y: lookout.pos.y, z: lookout.pos.z + 50 * Math.sin(a) });
        sb.place(hero, { x: lookout.pos.x - 20 * Math.cos(a), y: lookout.pos.y, z: lookout.pos.z - 20 * Math.sin(a) });
        sb.step(3);
        if (canSee('dawn', sb.hero(foe))) continue;
        sb.place(hero, { x: lookout.pos.x + 1, y: lookout.pos.y, z: lookout.pos.z });
        sb.step(3);
        if (canSee('dawn', sb.hero(foe))) seenOnlyFromLookout++;
      }
    }
    expect(seenOnlyFromLookout, 'a clear 50 m line exists from some Lookout, and only the Lookout sees along it').toBeGreaterThan(0);
  });
});

describe('W5 the Magpie Den (§7.15, §8.8)', { timeout: TIMEOUT_MS }, () => {
  it('§7.15 Magpie Den: neutral shops, as many in each half, with a 5 m zone; either flock can buy there (§8.8), and not from outside the zone', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'], startSeeds: 5_000 });
    const [dawn, dusk] = sb.heroes as [EntityId, EntityId];
    const dens = sb.ctx.map.shops.filter((s) => s.neutral);
    expect(dens.length, 'the map has Dens').toBeGreaterThan(0);
    expect(dens.filter((d) => d.pos.z < 0), 'as many in each half').toHaveLength(dens.length / 2);
    for (const d of dens) expect(d.radius).toBeCloseTo(5, 1);
    const den = dens[0]!;
    sb.place(dawn, { x: den.pos.x + 7, y: den.pos.y, z: den.pos.z });
    sb.trade(dawn, { buy: 'quick-refrain' });
    sb.step(2);
    expect(sb.hero(dawn).inventory.items.some((i) => i.item === 'quick-refrain'), 'outside the 5 m zone').toBe(false);
    for (const h of [dawn, dusk]) {
      sb.place(h, { x: den.pos.x + 1, y: den.pos.y, z: den.pos.z });
      sb.trade(h, { buy: 'quick-refrain' });
      sb.step(2);
      expect(sb.hero(h).inventory.items.some((i) => i.item === 'quick-refrain'), `${sb.hero(h).team} buys at the Den`).toBe(true);
    }
    expect(flat(den.pos, sb.ctx.map.shops.find((s) => s.neutral && s !== den)!.pos)).toBeGreaterThan(20);
  });
});
