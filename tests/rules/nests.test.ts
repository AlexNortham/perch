// Nests, the breakables, and their drops (GDD §7.9, §7.13). Written test-first (D-EP-006, W4.5 QA): gated until
// sim/world, combat and economy land them in wave 5. Run with PERCH_PENDING=1 npx vitest run tests/rules/nests.test.ts
import { describe, expect, it } from 'vitest';
import type { EntityId, StructureEntity } from '../../src/sim/core/contracts';
import { TICK_RATE } from '../../src/sim/data/core';
import { ECONOMY } from '../../src/sim/data/economy';
import { NEST_RULES } from '../../src/sim/data/world';
import type { Sandbox } from '../helpers/sandbox';
import { advanceBy, advanceTo, earned, flat, heavyMelee, lightMelee, minutes, mmss, pickupsOf, seconds, standBeside, world } from '../helpers/world';

const TIMEOUT_MS = 300_000;
// Sprig values are the economy's data (D-BAL-007 retuned them from the GDD's 24 + 1.8 and 48 + 3.6 per minute).
const TWIG_SPRIG = { base: ECONOMY.nest.twig.base, perMin: ECONOMY.nest.twig.perMinute };
const WOVEN_SPRIG = { base: ECONOMY.nest.woven.base, perMin: ECONOMY.nest.woven.perMinute };
const PICKUP_M = 1.5;
const SPRINT_BREAK_MS = 8.5;
const CRUMB_S = 60;
/** GDD §7.9 spawn times. */
const SPAWN_S = { surface: mmss(3), below: mmss(5), hollow: mmss(10) };

const nests = (sb: Sandbox, variant?: 'twig' | 'woven' | 'keepsake'): StructureEntity[] =>
  sb.ctx.store.list('structure').filter((s) => s.structure.type === 'nest' && s.structure.variant !== 'feeder' && !s.removed &&
    (variant === undefined || s.structure.variant === variant));
const hit = (sb: Sandbox, source: EntityId, nest: StructureEntity, via: 'weapon' | 'melee' | 'ability' = 'weapon') =>
  sb.apply({ kind: 'damage', amount: 5_000, type: 'talon' }, nest.id, sb.cause(source, { via }));

type Anchor = Sandbox['ctx']['map']['nests'][number];
/** The sim's own Hollow rule (world/nests.ts): low enough, and inside the Hollow's radius. */
const inHollow = (sb: Sandbox) => (a: Anchor): boolean => {
  const h = sb.ctx.map.hollow;
  return h !== null && a.pos.y <= NEST_RULES.hollowMaxY && Math.hypot(a.pos.x - h.centre.x, a.pos.z - h.centre.z) <= h.radius;
};

/** standBeside from the first side where the hero is not pushed off its spot by a wall (a Nest can stand against one). */
function standClear(sb: Sandbox, hero: EntityId, at: { x: number; y: number; z: number }): void {
  for (const [dx, dz, yaw] of [[-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2], [0, -1, 0], [0, 1, Math.PI]] as const) {
    sb.place(hero, { x: at.x + dx, y: at.y, z: at.z + dz }, yaw);
    sb.aimAt(hero, { x: at.x, y: at.y + 1, z: at.z });
    sb.step();
    const p = sb.hero(hero).pos;
    if (Math.hypot(p.x - (at.x + dx), p.z - (at.z + dz)) < 0.1 && Math.abs(p.y - at.y) < 0.3) return;
  }
  throw new Error('no clear side beside the Nest');
}

async function standing() {
  const sb = await world({ heroes: ['shrike', 'lyrebird'] });
  advanceTo(sb, mmss(10, 5));
  return { sb, hero: sb.heroes[0]!, foe: sb.heroes[1]! };
}

describe('W5 Nests (§7.9)', { timeout: TIMEOUT_MS }, () => {
  it('§7.9 map: Twig, Woven and Keepsake Nests, the Hollow ones among the Twig', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const anchors = sb.ctx.map.nests;
    const of = (v: string) => anchors.filter((a) => (a.variant ?? 'twig') === v);
    expect(of('twig').length + of('woven').length + of('keepsake').length, 'only the three kinds').toBe(anchors.length);
    for (const v of ['twig', 'woven', 'keepsake']) expect(of(v).length, v).toBeGreaterThan(0);
    expect(of('twig').length, 'Twig is the common kind').toBeGreaterThan(of('woven').length);
    expect(of('woven').length, 'Woven is commoner than Keepsake').toBeGreaterThan(of('keepsake').length);
  });

  it('§7.9 spawn: surface Nests at 3:00, those below ground at 5:00, the Hollow ones at 10:00', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    const hollow = inHollow(sb);
    const klass = (a: Anchor) => (hollow(a) ? 'hollow' : (a.storey ?? 0) < 0 || a.pos.y < NEST_RULES.belowY ? 'below' : 'surface');
    const anchors = sb.ctx.map.nests;
    const want = (k: string) => anchors.filter((a) => klass(a) === k).length;
    const count = (k: string) => nests(sb).filter((s) => klass(anchors[s.structure.anchor!]!) === k).length;
    advanceTo(sb, SPAWN_S.surface - 2);
    expect(nests(sb), 'none before 3:00').toHaveLength(0);
    advanceTo(sb, SPAWN_S.surface + 2);
    expect(count('surface')).toBeGreaterThan(0);
    expect(count('below') + count('hollow'), 'below ground and the Hollow wait').toBe(0);
    advanceTo(sb, SPAWN_S.below + 2);
    expect(count('below')).toBe(want('below'));
    expect(count('hollow')).toBe(0);
    advanceTo(sb, SPAWN_S.hollow + 2);
    expect(count('hollow')).toBe(want('hollow'));
  });

  it('§7.9 solidity: Twig and Keepsake Nests never block movement; Woven Nests are solid, 1.2 m wide and 1.0 m tall', async () => {
    const { sb } = await standing();
    expect(nests(sb, 'twig').length + nests(sb, 'keepsake').length + nests(sb, 'woven').length, 'the Nests exist').toBe(sb.ctx.map.nests.length);
    for (const n of [...nests(sb, 'twig'), ...nests(sb, 'keepsake')]) expect(n.structure.solid, n.structure.variant).toBe(false);
    for (const n of nests(sb, 'woven')) {
      expect(n.structure.solid).not.toBe(false);
      expect(n.structure.body.radius * 2).toBeCloseTo(1.2, 1);
      expect(n.structure.body.height).toBeCloseTo(1.0, 1);
    }
  });

  it('§7.9 Twig breaks on a bullet, a melee hit or an ability hit', async () => {
    const { sb, hero } = await standing();
    const [a, b, c] = nests(sb, 'twig').slice(0, 3) as [StructureEntity, StructureEntity, StructureEntity];
    hit(sb, hero, a, 'weapon');
    hit(sb, hero, b, 'melee');
    hit(sb, hero, c, 'ability');
    sb.step(2);
    for (const n of [a, b, c]) expect(n.health.dead || n.removed, `${n.id}`).toBe(true);
  });

  it('§7.9 Twig breaks when a hero passes through at ≥ 8.5 m/s (a sprint), not at a walk', async () => {
    const { sb, hero } = await standing();
    const [slow, fast] = nests(sb, 'twig').slice(0, 2) as [StructureEntity, StructureEntity];
    // A hero running forward sprints (run 7 m/s + sprint 2 m/s ≥ 8.5), so the walk takes its speed down to 3 m/s.
    // Each judged straight after its own run: the sprint's 30 m path may cross the other Nest.
    for (const [nest, speed, sprint] of [[slow, -4, -2], [fast, SPRINT_BREAK_MS + 1, SPRINT_BREAK_MS + 1]] as const) {
      sb.place(hero, { x: nest.pos.x - 3, y: nest.pos.y, z: nest.pos.z }, Math.PI / 2);
      sb.modify(hero, 'qa-speed', { stats: [{ stat: 'sprintSpeed', op: 'add', value: sprint }, { stat: 'moveSpeed', op: 'add', value: speed }] });
      sb.move(hero, 1);
      sb.step(2 * TICK_RATE);
      sb.move(hero, 0);
      if (nest === slow) expect(slow.health.dead || slow.removed, 'a walk does not break it').toBeFalsy();
    }
    expect(fast.health.dead || fast.removed, 'a sprint does').toBe(true);
  });

  it('§7.9 Woven breaks only on one heavy melee hit: a bullet, a light hit and an ability do nothing', async () => {
    const { sb, hero } = await standing();
    const woven = nests(sb, 'woven')[0]!;
    hit(sb, hero, woven, 'weapon');
    hit(sb, hero, woven, 'ability');
    sb.step();
    standBeside(sb, hero, woven.pos);
    lightMelee(sb, hero);
    expect(woven.health.dead || woven.removed, 'bullet, ability and light melee leave it standing').toBeFalsy();
    heavyMelee(sb, hero);
    expect(woven.health.dead || woven.removed, 'one heavy hit').toBe(true);
  });

  it('§7.9 Twig drops: about 60% a seed sprig worth base + perMinute × minutes (fixed at the drop), an independent 15% crumb', async () => {
    const { sb, hero } = await standing();
    const all = nests(sb, 'twig');
    for (const n of all) hit(sb, hero, n);
    sb.step(2);
    const sprigs = pickupsOf(sb, 'sprig');
    expect(sprigs.length, '60% of the 60, within sampling error').toBeGreaterThan(all.length * 0.4);
    expect(sprigs.length).toBeLessThan(all.length * 0.8);
    const value = (TWIG_SPRIG.base + TWIG_SPRIG.perMin * minutes(sb)) * (sb.ctx.map.nestValue ?? 1);
    // Rounded down at the drop, a tick or two before `minutes(sb)`.
    for (const s of sprigs) expect(Math.abs(s.pickup.value - value)).toBeLessThan(1.5);
    const crumbs = pickupsOf(sb, 'crumb').length;
    expect(crumbs, '15% of 60').toBeGreaterThan(0);
    expect(crumbs).toBeLessThan(all.length * 0.35);
  });

  it('§7.9 Woven drops always: a seed sprig worth base + perMinute × minutes, plus a 25% crumb roll', async () => {
    const { sb, hero } = await standing();
    const all = nests(sb, 'woven');
    expect(all, 'every Woven Nest stands').toHaveLength(sb.ctx.map.nests.filter((a) => a.variant === 'woven').length);
    for (const n of all) {
      standClear(sb, hero, n.pos);
      sb.clearEvents();
      heavyMelee(sb, hero);
      // The melee hit leaves the hero within 1.5 m, so it collects the sprig at once (seeds paid for 'nest').
      const paid = sb.eventsOf('seeds.gained').filter((e) => e.hero === hero && e.reason === 'nest');
      expect(paid, 'every Woven Nest drops a sprig').toHaveLength(1);
      expect(Math.abs(paid[0]!.amount - (WOVEN_SPRIG.base + WOVEN_SPRIG.perMin * minutes(sb)) * (sb.ctx.map.nestValue ?? 1))).toBeLessThan(1.5);
    }
  });

  it('§7.9 Keepsake Nest: 50% to drop one keepsake pickup; collecting it adds a keepsake and fires keepsakeGained', async () => {
    const { sb, hero } = await standing();
    const all = nests(sb, 'keepsake');
    for (const n of all) hit(sb, hero, n);
    sb.step(2);
    const drops = pickupsOf(sb, 'keepsake');
    expect(drops.length, '50% of 12').toBeGreaterThan(0);
    expect(drops.length).toBeLessThan(all.length);
    sb.clearEvents();
    sb.place(hero, drops[0]!.pos);
    sb.step(3);
    expect(sb.hero(hero).keepsakes?.count).toBe(1);
    expect(sb.eventsOf('objective').filter((e) => e.action === 'keepsakeGained' && e.hero === hero)).toHaveLength(1);
  });

  it('§7.9 pickups: any hero of either flock collects a drop within 1.5 m (not at 2 m); a sprig pays its value; it stays until collected', async () => {
    const { sb, hero, foe } = await standing();
    for (const n of nests(sb, 'twig')) hit(sb, hero, n);
    sb.step(2);
    const sprig = pickupsOf(sb, 'sprig')[0]!;
    const value = sprig.pickup.value;
    sb.place(hero, { x: sprig.pos.x - 2, y: sprig.pos.y, z: sprig.pos.z });
    advanceBy(sb, 30);
    expect(sprig.removed, 'a pickup stays until collected').toBeFalsy();
    sb.clearEvents();
    sb.place(foe, { x: sprig.pos.x - (PICKUP_M - 0.3), y: sprig.pos.y, z: sprig.pos.z });
    sb.step(3);
    expect(sprig.removed || pickupsOf(sb, 'sprig').every((s) => s.id !== sprig.id), 'the other flock collected it').toBe(true);
    expect(earned(sb, foe, 'nest')).toBe(Math.floor(value));
  });

  it('§7.9 respawn: 3:00 after the Nest breaks (5:00 below ground), or after its drop is collected, whichever is later', async () => {
    const { sb, hero } = await standing();
    const nest = nests(sb, 'twig').find((n) => (sb.ctx.map.nests[n.structure.anchor!]!.storey ?? 0) >= 0 && n.pos.y > -2)!;
    const anchor = nest.structure.anchor!;
    hit(sb, hero, nest);
    sb.step(2);
    const brokeAt = seconds(sb);
    expect(sb.ctx.objectives.nestAt?.[anchor], 'respawn scheduled').toBeGreaterThanOrEqual((brokeAt + 178) * TICK_RATE);
    advanceTo(sb, brokeAt + 175);
    expect(nests(sb).some((n) => n.structure.anchor === anchor), 'still broken at 2:55').toBe(false);
    const dropped = pickupsOf(sb, 'sprig').find((s) => flat(s.pos, nest.pos) < 2);
    if (dropped) {
      sb.place(hero, dropped.pos);
      sb.step(3);
    }
    advanceTo(sb, Math.max(brokeAt + 185, seconds(sb) + 185 * (dropped ? 1 : 0)));
    expect(nests(sb).some((n) => n.structure.anchor === anchor), 'back').toBe(true);
  });

  it('§7.9 crumbs: Quick +15% fire rate, Light +1 m/s move speed, Sweet +15 SP, for 60 s; lost on death; a new crumb replaces an older one', async () => {
    const seen = new Map<string, number>();
    const effects: Record<string, { stat: 'fireRate' | 'moveSpeed' | 'songPower'; value: number }> = {
      quick: { stat: 'fireRate', value: 0.15 }, light: { stat: 'moveSpeed', value: 1 }, sweet: { stat: 'songPower', value: 15 },
    };
    for (const seed of [1, 2, 3]) {
      const sb = await world({ heroes: ['shrike', 'lyrebird'], seed });
      advanceTo(sb, mmss(10, 5));
      const hero = sb.heroes[0]!;
      for (const n of nests(sb, 'twig')) hit(sb, hero, n);
      for (const n of nests(sb, 'woven')) {
        standBeside(sb, hero, n.pos);
        heavyMelee(sb, hero);
      }
      sb.step(2);
      for (const crumb of pickupsOf(sb, 'crumb')) {
        const variant = Object.keys(effects).find((v) => crumb.pickup.variant.includes(v)) ?? '';
        const spec = effects[variant];
        expect(spec, `crumb variant ${crumb.pickup.variant} is one of quick, light, sweet`).toBeDefined();
        if (seen.has(variant)) continue;
        seen.set(variant, seed);
        const before = sb.hero(hero).stats.final[spec!.stat];
        sb.place(hero, crumb.pos);
        sb.step(3);
        expect(sb.hero(hero).stats.final[spec!.stat] - before, `${variant} crumb`).toBeCloseTo(spec!.value, 2);
        // On at 57 s, gone after 60 s: compared with itself, as seeds picked up meanwhile can level the hero.
        advanceBy(sb, CRUMB_S - 3);
        const late = sb.hero(hero).stats.final[spec!.stat];
        advanceBy(sb, 5);
        expect(late - sb.hero(hero).stats.final[spec!.stat], 'still on at 57 s, gone after 60 s').toBeCloseTo(spec!.value, 2);
        sb.place(hero, crumb.pos);
      }
      if (seen.size === 3) break;
    }
    expect([...seen.keys()].sort(), 'all three crumbs drop within three seeded matches').toEqual(['light', 'quick', 'sweet']);
  });

  it('§7.9 crumbs are lost on death, and a new crumb replaces the older one', async () => {
    const sb = await world({ heroes: ['shrike', 'lyrebird'] });
    advanceTo(sb, mmss(10, 5));
    const [hero, foe] = sb.heroes as [EntityId, EntityId];
    for (const n of nests(sb, 'twig')) hit(sb, hero, n);
    sb.step(2);
    const [first, second] = pickupsOf(sb, 'crumb').filter((c, i, all) => c.pickup.variant !== all[0]!.pickup.variant || i === 0) as [ReturnType<typeof pickupsOf>[number], ReturnType<typeof pickupsOf>[number]];
    expect(second, 'two crumbs of different kinds drop from 60 Twig Nests').toBeDefined();
    const base = { ...sb.hero(hero).stats.final };
    const changed = (): string[] => (['fireRate', 'moveSpeed', 'songPower'] as const).filter((k) => sb.hero(hero).stats.final[k] !== base[k]);
    sb.place(hero, first.pos);
    sb.step(3);
    const one = changed();
    expect(one, 'one crumb active').toHaveLength(1);
    sb.place(hero, second.pos);
    sb.step(3);
    expect(changed(), 'the new crumb replaces the old one: still one buff, a different one').toHaveLength(1);
    expect(changed()).not.toEqual(one);
    sb.apply({ kind: 'damage', amount: 1_000_000, type: 'talon' }, hero, sb.cause(foe, { via: 'weapon' }));
    sb.step(2);
    sb.place(hero, { x: 0, y: 0, z: 40 });
    expect(changed(), 'lost on death').toHaveLength(0);
  });
});
