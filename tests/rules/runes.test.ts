// Feather runes (GDD §7.10). Written test-first (D-EP-006, W4.5 QA): gated until sim/world lands them in wave 5.
// Run with PERCH_PENDING=1 npx vitest run tests/rules/runes.test.ts
import { describe, expect, it } from 'vitest';
import type { EntityId, PickupEntity, StatId } from '../../src/sim/core/contracts';
import { TICK_RATE } from '../../src/sim/data/core';
import type { Sandbox } from '../helpers/sandbox';
import { advanceBy, advanceTo, heavyMelee, lethal, lightMelee, mmss, objectiveEvents, pickupsOf, standBeside, world } from '../helpers/world';

const TIMEOUT_MS = 300_000;
const DURATION_S = 150;
const T_FIRST = mmss(5);
const T_LAST = mmss(40);
const TYPES = ['swift', 'fierce', 'sage', 'stout'] as const;
type RuneType = (typeof TYPES)[number];

/** GDD §7.10 strength table: [stat, value at 5:00, value at 40:00]. */
const STRENGTH: Record<RuneType, readonly (readonly [StatId, number, number])[]> = {
  swift: [['sprintSpeed', 1.5, 3.0], ['stamina', 1, 2]],
  fierce: [['fireRate', 0.12, 0.3], ['magazine', 0.3, 0.6]],
  sage: [['songPower', 15, 60], ['cooldownReduction', 0.1, 0.2]],
  stout: [['maxHealth', 200, 700], ['healthRegen', 5, 35]],
};

const typeOf = (p: PickupEntity): RuneType => TYPES.find((t) => p.pickup.variant.includes(t))!;
const runes = (sb: Sandbox) => pickupsOf(sb, 'rune');
const pair = (sb: Sandbox) => runes(sb).map(typeOf).sort();
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));

async function claimAt(timeS: number, seed = 1) {
  const sb = await world({ heroes: ['shrike', 'lyrebird'], seed, regen: true });
  const hero = sb.heroes[0]!;
  advanceTo(sb, timeS + 0.5);
  const base = { ...sb.hero(hero).stats.final };
  const rune = runes(sb)[0]!;
  standBeside(sb, hero, rune.pos);
  heavyMelee(sb, hero);
  return { sb, hero, rune, base, type: typeOf(rune) };
}

describe('W5 Feather runes (§7.10)', { timeout: TIMEOUT_MS }, () => {
  it('§7.10 spots: one on each rune bridge, the two on opposite sides of the map', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const spots = sb.ctx.map.runeSpots.map((s) => s.pos);
    expect(spots).toHaveLength(2);
    expect(Math.sign(spots[0]!.x)).toBe(-Math.sign(spots[1]!.x));
    for (const s of spots) {
      expect(Math.abs(s.x), 'a bridge, well out from the centre').toBeGreaterThan(50);
    }
  });

  it('§7.10 spawn: nothing before 5:00; at 5:00 a rune on both bridges at once with runeSpawned for each', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    advanceTo(sb, T_FIRST - 2);
    expect(runes(sb)).toHaveLength(0);
    expect(sb.ctx.objectives.runesAt).toBe(T_FIRST * TICK_RATE);
    advanceTo(sb, T_FIRST + 1);
    expect(runes(sb)).toHaveLength(2);
    expect(objectiveEvents(sb, 'runeSpawned')).toHaveLength(2);
    expect(runes(sb).map((r) => Math.round(r.pos.x)).sort((a, b) => a - b)).toEqual(sb.ctx.map.runeSpots.map((s) => Math.round(s.pos.x)).sort((a, b) => a - b));
  });

  it('§7.10 types: each spawn offers two different types; 10:00 offers the two the 5:00 spawn did not; later pairs differ from the pair before', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const pairs: string[][] = [];
    for (let t = T_FIRST; t <= T_LAST; t += mmss(5)) {
      advanceTo(sb, t + 1);
      const p = pair(sb);
      expect(new Set(p).size, `${t / 60}:00 offers two different types`).toBe(2);
      pairs.push(p);
    }
    expect(pairs[1], '10:00 is the complement of 5:00').toEqual(TYPES.filter((t) => !pairs[0]!.includes(t)).sort());
    for (let i = 1; i < pairs.length; i++) expect(pairs[i], `pair ${i} differs from pair ${i - 1}`).not.toEqual(pairs[i - 1]);
  });

  it('§7.10 an unclaimed rune is replaced by the next spawn', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    advanceTo(sb, T_FIRST + 1);
    const old = runes(sb).map((r) => r.id);
    advanceTo(sb, mmss(10, 1));
    expect(runes(sb)).toHaveLength(2);
    for (const r of runes(sb)) expect(old).not.toContain(r.id);
  });

  it('§7.10 claim: walking through does nothing and a light hit does nothing; a heavy melee hit on the 1.0 m sphere claims it', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const hero = sb.heroes[0]!;
    advanceTo(sb, T_FIRST + 1);
    const rune = runes(sb)[0]!;
    sb.place(hero, rune.pos);
    sb.step(2 * TICK_RATE);
    expect(objectiveEvents(sb, 'runeTaken'), 'walking through').toHaveLength(0);
    standBeside(sb, hero, rune.pos);
    lightMelee(sb, hero);
    expect(objectiveEvents(sb, 'runeTaken'), 'light melee').toHaveLength(0);
    heavyMelee(sb, hero);
    expect(objectiveEvents(sb, 'runeTaken')).toHaveLength(1);
    expect(objectiveEvents(sb, 'runeTaken')[0]!.hero).toBe(hero);
    expect(runes(sb), 'the other bridge keeps its rune').toHaveLength(1);
  });

  // One match through 45:00 claims every type at each time (W5a integration: the per-type, per-seed matches took over
  // six minutes). At each time a fresh pair is called early and the rune's type set before the claim, and each gain
  // is read as the drop when the rune is cleansed off a tick later, so level-ups from passive income can't shift it.
  it('§7.10 strength: each type claimed at 5:00, 22:30, 40:00 and 45:00 is linear from its 5:00 value to its 40:00 value and held after', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'], regen: true });
    const hero = sb.heroes[0]!;
    let claimedAt = -1;
    sb.ctx.bus.on('objective', (e) => { if (e.action === 'runeTaken') claimedAt = sb.sim.tick; });
    const cleanse = () => {
      sb.apply({ kind: 'cleanse', remove: ['rune'] }, hero, sb.cause(null));
      sb.step();
    };
    for (const at of [T_FIRST, mmss(22, 30), T_LAST, mmss(45)]) {
      advanceTo(sb, at + 0.5);
      for (const type of TYPES) {
        cleanse();
        sb.ctx.objectives.runesAt = sb.sim.tick + 1;
        sb.step(2);
        const rune = runes(sb)[0]!;
        (rune.pickup as { variant: string }).variant = type;
        standBeside(sb, hero, rune.pos);
        claimedAt = -1;
        heavyMelee(sb, hero);
        expect(claimedAt, `${type} claimed at ${at / 60} min`).toBeGreaterThan(0);
        const on = { ...sb.hero(hero).stats.final };
        cleanse();
        const off = sb.hero(hero).stats.final;
        const f = (claimedAt / TICK_RATE - T_FIRST) / (T_LAST - T_FIRST);
        for (const [stat, lo, hi] of STRENGTH[type]) {
          // "+30% magazine size" is a share of the hero's own magazine (D-OBJ-014); the rest add flat.
          const gain = stat === 'magazine' ? on[stat] / off[stat] - 1 : on[stat] - off[stat];
          expect(gain, `${type} ${stat} at ${at / 60} min`).toBeCloseTo(lerp(lo, hi, f), 1);
        }
      }
    }
  });

  it('§7.10 duration: 150 s, then gone; lost on death; a new rune replaces the one a hero holds', async () => {
    const { sb, hero, base, type } = await claimAt(T_FIRST);
    const [stat] = STRENGTH[type][0]!;
    const on = sb.hero(hero).stats.final[stat] - base[stat];
    expect(on).toBeGreaterThan(0);
    advanceBy(sb, DURATION_S - 5);
    expect(sb.hero(hero).stats.final[stat] - base[stat], 'still on at 145 s').toBeGreaterThan(0);
    advanceBy(sb, 8);
    expect(sb.hero(hero).stats.final[stat] - base[stat], 'off after 150 s').toBeCloseTo(0, 2);

    const second = await claimAt(T_FIRST, 2);
    const foe = second.sb.heroes[1] as EntityId;
    lethal(second.sb, foe, second.hero);
    second.sb.step(2);
    const [s2] = STRENGTH[second.type][0]!;
    expect(second.sb.hero(second.hero).stats.final[s2] - second.base[s2], 'lost on death').toBeCloseTo(0, 2);
  });

  it('§7.10 a new rune replaces the one a hero holds (they do not stack)', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'], regen: true }); // Stout's +HP/s needs regeneration on
    const hero = sb.heroes[0]!;
    advanceTo(sb, T_FIRST + 1);
    const base = { ...sb.hero(hero).stats.final };
    const [a, b] = runes(sb) as [PickupEntity, PickupEntity];
    standBeside(sb, hero, a.pos);
    heavyMelee(sb, hero);
    standBeside(sb, hero, b.pos);
    heavyMelee(sb, hero);
    const statsOfB = STRENGTH[typeOf(b)].map(([s]) => s);
    const statsOfA = STRENGTH[typeOf(a)].map(([s]) => s);
    for (const s of statsOfA) expect(sb.hero(hero).stats.final[s], `A's ${s} is gone`).toBeCloseTo(base[s], 2);
    for (const s of statsOfB) expect(sb.hero(hero).stats.final[s]).not.toBeCloseTo(base[s], 2);
  });
});
