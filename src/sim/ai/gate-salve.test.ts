// Bots and the W12 rules: the range gate on Hawks and Herons (D-SYS-020) and the Mender's Salve (D-SYS-019).
import { describe, expect, it } from 'vitest';
import type { EntityId, HeroEntity, PlayerTeam, Sim, StructureEntity, UnitType, Vec3 } from '../core/contracts';
import { TICK_RATE } from '../data/core';
import { STRUCTURE_GATE } from '../data/world';
import { createSim } from '../index';

const QUIET = { structures: true, waves: false, neutrals: false, prematchS: 0, laneStart: false } as const;

async function oneBot(): Promise<{ sim: Sim; bot: HeroEntity; hawk: StructureEntity }> {
  const sim = await createSim({ seed: 3, map: 'main', options: QUIET, roster: [{ team: 'dawn', hero: 'owl', controller: 'hard' }] });
  const bot = sim.ctx.store.list('hero')[0]!;
  // On Riverbank, with nothing to spend (no shop trip).
  (bot.hero as { lane: string }).lane = 'riverbank';
  bot.progress.seeds = 0;
  const hawk = sim.ctx.store.list('structure').find((s) => s.team === 'dusk' && s.structure.type === 'hawk' && s.structure.lane === 'riverbank')!;
  return { sim, bot, hawk };
}

function put(sim: Sim, id: EntityId, at: Vec3): void {
  const y = sim.ctx.physics.groundHeight(at.x, at.z, at.y + 5) ?? at.y;
  sim.ctx.effects.apply({ kind: 'teleport', to: 'point', face: 'keep' }, { entity: id, point: { ...at, y }, dir: { x: 0, y: 0, z: 1 } },
    { source: id, team: 'dawn', via: 'weapon', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...at } });
}

/** A unit that nothing steers, standing where it is put. */
function unit(sim: Sim, team: PlayerTeam, type: UnitType, pos: Vec3, hp: number): EntityId {
  return sim.ctx.store.spawn({
    kind: 'unit', team, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.4,
    unit: { type, lane: 'riverbank', height: 0.8, owner: null, summon: null, target: null, attacking: false },
    health: { hp, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
    stats: sim.ctx.stats.create({ maxHealth: hp, moveSpeed: 0 }), statuses: [],
  }).id;
}

const dist3 = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('bots and the range gate (D-SYS-020)', () => {
  it('a bot holds fire on an idle Hawk while it walks up outside the gate', async () => {
    const { sim, bot, hawk } = await oneBot();
    // 40 m out: not yet in the idle Hawk's reach (22 + 2 + 4 m), so before the gate the bot shot it walking up.
    put(sim, bot.id, { x: 0, y: 0, z: hawk.pos.z - 40 });
    let fired = 0;
    for (let t = 0; t < 6 * TICK_RATE; t++) {
      sim.step();
      for (const e of sim.drainEvents()) if (e.type === 'weapon.fired' && e.shooter === bot.id) fired++;
    }
    expect(fired).toBe(0);
    expect(hawk.health.hp).toBe(hawk.stats.final.maxHealth);
  });

  it('with its wave tanking the Hawk, a bot walks inside the gate and hurts it', async () => {
    const { sim, bot, hawk } = await oneBot();
    unit(sim, 'dawn', 'scrapper', { x: hawk.pos.x, y: hawk.pos.y, z: hawk.pos.z - 4 }, 1e7);
    put(sim, bot.id, { x: 0, y: 0, z: hawk.pos.z - 45 });
    let hitFrom: number | null = null;
    for (let t = 0; t < 20 * TICK_RATE && hitFrom === null; t++) {
      sim.step();
      for (const e of sim.drainEvents()) if (e.type === 'damage.applied' && e.source === bot.id && e.target === hawk.id && e.amount > 0) hitFrom = dist3(bot.pos, hawk.pos);
    }
    expect(hitFrom, 'the bot hurt the Hawk').not.toBeNull();
    expect(hitFrom!).toBeLessThanOrEqual(STRUCTURE_GATE.hawk!);
  });
});

describe('bots and the Salve (D-SYS-019)', () => {
  it('a hurt bot walks to an enemy Mender\'s Salve and takes it', async () => {
    const { sim, bot, hawk } = await oneBot();
    // Just north of the Hollow (r 22) on the rework, the Mender 28 m short of the Hawk as before (D-LEVEL-016).
    const at = { x: 0, y: 0, z: hawk.pos.z - 36 };
    put(sim, bot.id, at);
    sim.step();
    const mender = unit(sim, 'dusk', 'mender', { x: bot.pos.x, y: bot.pos.y, z: bot.pos.z + 8 }, 10);
    sim.ctx.effects.apply({ kind: 'damage', amount: 1000, type: 'talon' }, { entity: mender, point: { ...bot.pos }, dir: { x: 0, y: 0, z: 1 } },
      { source: null, team: 'dawn', via: 'unit', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...bot.pos } });
    sim.step();
    const salve = (): boolean => sim.ctx.store.list('pickup').some((p) => p.pickup.type === 'salve');
    expect(salve(), 'dropped').toBe(true);
    bot.health.hp = bot.stats.final.maxHealth * 0.6;
    const hurt = bot.health.hp;
    let taken = false;
    for (let t = 0; t < 8 * TICK_RATE && !taken; t++) {
      sim.step();
      taken = !salve();
    }
    expect(taken, 'taken within its life').toBe(true);
    for (let t = 0; t < 4 * TICK_RATE; t++) sim.step();
    expect(bot.health.hp).toBeGreaterThan(hurt);
  });
});
