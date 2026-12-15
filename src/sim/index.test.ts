import { describe, expect, it } from 'vitest';
import { Button, HERO_IDS, IDLE_COMMAND, Layer, RETIRED_BUTTONS, ViewFlag } from './core/contracts';
import { MUZZLE_CLEARANCE_M, TICK_RATE } from './data/core';
import { HEROES } from './heroes/registry';
import { PHYSICS_LAYERS } from './data/movement';
import type { HeroCommand, RosterSlot, Sim } from './core/contracts';
import { allBotRoster, createSim, humanRoster } from './index';
import { loadMap } from './world/map';

async function run(seed: number, ticks: number, drive?: (sim: Sim) => HeroCommand[]): Promise<Sim> {
  const sim = await createSim({ seed, roster: allBotRoster(seed) });
  for (let i = 0; i < ticks; i++) sim.step(drive?.(sim) ?? []);
  return sim;
}

describe('createSim', () => {
  // Three 12-bot sims of 600 ticks: 0.8 s alone, but 5.5 s in a parallel `npm test` beside browser work, so 20 s.
  it('is deterministic: same seed and commands give the same hash', { timeout: 20_000 }, async () => {
    const drive = (sim: Sim): HeroCommand[] => [
      { hero: 1, command: { ...IDLE_COMMAND, yaw: sim.tick * 0.01, pressed: sim.tick % 50 === 0 ? Button.ShoulderSwap : 0 } },
    ];
    const a = await run(1, 600, drive);
    const b = await run(1, 600, drive);
    expect(a.hash()).toBe(b.hash());
    expect(a.hash()).not.toBe((await run(2, 600, drive)).hash());
  });

  it('picks 12 distinct heroes, six per team, seeded', () => {
    const roster = allBotRoster(7);
    expect(new Set(roster.map((r) => r.hero)).size).toBe(12);
    expect(roster.filter((r) => r.team === 'dawn').length).toBe(6);
    expect(roster.every((r) => HERO_IDS.includes(r.hero) && r.controller === 'normal')).toBe(true);
    expect(allBotRoster(7)).toEqual(roster);
    expect(allBotRoster(8)).not.toEqual(roster);
    const withHuman = humanRoster(7, 'kiwi');
    expect(withHuman[0]).toEqual({ team: 'dawn', hero: 'kiwi', controller: 'human' });
    expect(new Set(withHuman.map((r) => r.hero)).size).toBe(12);
    expect(() => allBotRoster(1, 13)).toThrow();
    const dusk = humanRoster(7, 'kiwi', { team: 'dusk', difficulty: 'mixed' });
    expect(dusk.filter((r) => r.team === 'dusk').length).toBe(6);
    const allies = dusk.filter((r) => r.team === 'dusk' && r.controller !== 'human');
    expect(allies.every((r) => r.controller === 'normal')).toBe(true);
  });

  it('rejects bad rosters', async () => {
    await expect(
      createSim({
        seed: 1,
        roster: [
          { team: 'dawn', hero: 'owl', controller: 'easy' },
          { team: 'dusk', hero: 'owl', controller: 'easy' },
        ],
      }),
    ).rejects.toThrow(/twice/);
    await expect(createSim({ seed: 1.5, roster: [] })).rejects.toThrow(/integer/);
  });

  it('practiceStart puts the Practice Hub player there, facing its yaw; the training targets stay (D-ARCH-026)', async () => {
    const roster: RosterSlot[] = [
      { team: 'dawn', hero: 'swan', controller: 'human' },
      { team: 'dusk', hero: 'shrike', controller: 'dummy' },
    ];
    const options = { practiceHub: true, waves: false, neutrals: false, structures: false };
    const practiceStart = { pos: { x: 5, y: 0, z: 7 }, yaw: 1 };
    const plain = await createSim({ seed: 1, map: 'arena', roster, options });
    const moved = await createSim({ seed: 1, map: 'arena', roster, options: { ...options, practiceStart } });
    moved.step([]);
    const [me, dummy] = moved.ctx.store.list('hero');
    expect([me?.pos.x, me?.pos.z, me?.yaw]).toEqual([5, 7, 1]);
    expect(dummy?.pos).toEqual(plain.ctx.store.list('hero')[1]?.pos);
    await expect(createSim({ seed: 1, map: 'arena', roster, options: { practiceStart } })).rejects.toThrow(/practiceHub/);
    const turned = await createSim({ seed: 1, map: 'arena', roster, options: { ...options, practiceStart: { ...practiceStart, yaw: 1 + 4 * Math.PI } } });
    expect(turned.ctx.store.list('hero')[0]?.yaw).toBeCloseTo(1);
    const nan = { ...practiceStart, yaw: Number.NaN };
    await expect(createSim({ seed: 1, map: 'arena', roster, options: { ...options, practiceStart: nan } })).rejects.toThrow(/finite/);
  });

  it('latches commands: look, shoulder swap, one-shot fields cleared when not refreshed', async () => {
    const sim = await createSim({ seed: 3, map: 'arena', roster: humanRoster(3, 'swan', { bots: 1 }) });
    const me = sim.view.localHero;
    expect(me).not.toBeNull();
    const id = me as number;
    const cmd = { ...IDLE_COMMAND, yaw: 1, pitch: 99, pressed: Button.ShoulderSwap | Button.Fire };
    sim.step([{ hero: id, command: cmd }]);
    const h = sim.view.heroes[0];
    expect(h?.shoulder).toBe(-1);
    expect(sim.view.entities.find((e) => e.id === id)?.yaw).toBe(1);
    sim.step();
    const hero = sim.ctx.store.getKind(id, 'hero');
    expect(hero?.command.pressed).toBe(0);
    expect(hero?.command.yaw).toBe(1);
    expect(sim.view.heroes[0]?.shoulder).toBe(-1);
  });

  it('keeps presses from a command object reused every tick, and repeats no presses when not refreshed', async () => {
    const sim = await createSim({ seed: 3, map: 'arena', roster: humanRoster(3, 'swan', { bots: 0 }) });
    const id = sim.view.localHero as number;
    const reused = { ...IDLE_COMMAND, pressed: Button.ShoulderSwap };
    sim.step([{ hero: id, command: reused }]);
    sim.step([{ hero: id, command: reused }]);
    expect(sim.view.heroes[0]?.shoulder).toBe(1);
    // A bot that assigns its own reused object during the ai phase is the same case as above: not core's latch.
    const h = sim.ctx.store.getKind(id, 'hero');
    if (!h) throw new Error('no hero');
    h.command = reused;
    sim.step();
    expect(sim.view.heroes[0]?.shoulder).toBe(-1);
    sim.step();
    expect(h.command.pressed).toBe(0);
    expect(sim.view.heroes[0]?.shoulder).toBe(-1);
  });

  it('sanitises commands: NaN and out-of-range look and axes never reach the sim', async () => {
    const sim = await createSim({ seed: 3, map: 'arena', roster: humanRoster(3, 'swan', { bots: 0 }) });
    const id = sim.view.localHero as number;
    const h = sim.ctx.store.getKind(id, 'hero');
    if (!h) throw new Error('no hero');
    sim.step([{ hero: id, command: { ...IDLE_COMMAND, yaw: 0.5, pitch: 0.25 } }]);
    const bad = { ...IDLE_COMMAND, yaw: Number.NaN, pitch: Infinity, right: 7, forward: Number.NaN, upgrade: 9 };
    sim.step([{ hero: id, command: bad }]);
    expect([h.yaw, h.pitch, h.command.right, h.command.forward, h.command.upgrade]).toEqual([0.5, 0.25, 1, 0, null]);
    sim.step([{ hero: id, command: { ...IDLE_COMMAND, yaw: 4.5 * Math.PI, pitch: -9 } }]);
    expect(h.yaw).toBeCloseTo(0.5 * Math.PI);
    expect(h.pitch).toBeCloseTo((-80 * Math.PI) / 180);
    const ping = { kind: 'danger' as const, pos: { x: Number.NaN, y: 0, z: 0 }, target: null };
    sim.drainEvents();
    sim.step([{ hero: id, command: { ...IDLE_COMMAND, ping } }]);
    expect(sim.drainEvents().filter((e) => e.type === 'ping')).toEqual([]);
    // D-ARCH-025: retired and unknown bits never reach a system; live ones pass.
    const junk = RETIRED_BUTTONS.Interact | 0x4000_0000;
    sim.step([{ hero: id, command: { ...IDLE_COMMAND, held: junk | Button.Jump, pressed: junk | Button.Fire } }]);
    expect([h.command.held, h.command.pressed]).toEqual([Button.Jump, Button.Fire]);
  });

  it('gives the client a snapshot view and the last step\'s events', async () => {
    const sim = await createSim({ seed: 4, map: 'arena', roster: humanRoster(4, 'owl', { bots: 0 }) });
    expect(sim.drainEvents().map((e) => e.type)).toEqual(['entity.spawned', 'match.started']);
    const before = sim.view;
    const pos = { x: 5, y: 0, z: 5 };
    const ping = { kind: 'danger' as const, pos, target: null };
    sim.step([{ hero: 1, command: { ...IDLE_COMMAND, ping } }]);
    expect(sim.drainEvents()).toEqual([{ type: 'ping', by: 1, team: 'dawn', ...ping }]);
    expect(sim.drainEvents()).toEqual([]);
    let pings = 1;
    for (let i = 0; i < 10; i++) {
      sim.step([{ hero: 1, command: { ...IDLE_COMMAND, ping } }]);
      pings += sim.drainEvents().length;
    }
    expect(pings).toBe(3);
    expect(before.tick).toBe(0);
    expect(sim.view.tick).toBe(11);
    expect(sim.view).toBe(sim.view);
  });

  it('keeps the local hero in its own view every tick, dead or alive (W6 EP stability check)', async () => {
    const sim = await createSim({ seed: 5, map: 'arena', roster: humanRoster(5, 'kingfisher', { bots: 1 }) });
    const me = sim.view.localHero!;
    const inView = (): boolean => sim.view.entities.some((e) => e.id === me) && sim.view.heroes.some((h) => h.id === me);
    expect(inView()).toBe(true);
    const hero = sim.ctx.store.getKind(me, 'hero')!;
    const cause = { source: null, team: 'neutral' as const, via: 'objective' as const, ability: null, item: null, values: null, songPower: 0,
      proc: false, origin: { ...hero.pos } };
    sim.ctx.effects.apply({ kind: 'damage', amount: 1e6, type: 'talon' }, { entity: me, point: { ...hero.pos }, dir: { x: 0, y: 0, z: 1 } }, cause);
    let died = false;
    for (let i = 0; i < 60 * TICK_RATE && !(died && !hero.health.dead); i++) {
      sim.step();
      died ||= hero.health.dead;
      expect(inView(), `tick ${sim.tick}, dead ${hero.health.dead}`).toBe(true);
    }
    expect(died && !hero.health.dead, 'died and respawned').toBe(true);
  });

  it('projects castSlot, variants, camps, the Roc flags and detached objective timers (W4.5)', async () => {
    const sim = await createSim({ seed: 4, map: 'arena', roster: humanRoster(4, 'owl', { bots: 0 }) });
    const h = sim.ctx.store.getKind(1, 'hero');
    if (!h) throw new Error('no hero');
    h.abilities.casting = 2;
    h.motor.updraftInReach = 0;
    h.keepsakes = { count: 2, totals: { maxHealth: 30 } };
    const roc = sim.ctx.store.spawn({
      kind: 'unit', team: 'neutral', pos: { x: 0, y: 0, z: 9 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 2,
      unit: { type: 'roc', lane: null, height: 9, owner: null, summon: null, target: null, attacking: false, camp: 3, asleep: true, enraged: true },
      health: { hp: 1, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
      stats: sim.ctx.stats.create({}), statuses: [],
    });
    sim.ctx.objectives.campAt = [null, 600];
    sim.step();
    const v = sim.view;
    const rocView = v.entities.find((e) => e.id === roc.id);
    expect(v.entities.find((e) => e.id === 1)?.castSlot).toBe(2);
    expect(rocView?.camp).toBe(3);
    expect((rocView?.flags ?? 0) & (ViewFlag.Asleep | ViewFlag.Enraged)).toBe(ViewFlag.Asleep | ViewFlag.Enraged);
    expect(v.objectives.campAt).toEqual([null, 600]);
    sim.ctx.objectives.campAt[0] = 900;
    expect(v.objectives.campAt).toEqual([null, 600]);
    expect(v.heroes[0]).toMatchObject({ updraftInReach: true, keepsakes: { count: 2, totals: { maxHealth: 30 } } });
    h.keepsakes.totals.maxHealth = 45;
    expect(v.heroes[0]?.keepsakes?.totals.maxHealth).toBe(30);
  });
});

describe('contracts', () => {
  it('every gun sits clear of its bird: the muzzle is the body radius + 0.15 m to the right (gap-audit-3 #10)', () => {
    for (const id of HERO_IDS) {
      const { radius, muzzle } = HEROES[id].def.body;
      expect(muzzle.right, id).toBeCloseTo(radius + MUZZLE_CLEARANCE_M, 2);
      expect(muzzle.forward, id).toBeGreaterThanOrEqual(0.45);
    }
  });

  it('a bird hugging a wall on its right shoots from its own side of the wall (D-ARCH-039)', async () => {
    const sim = await createSim({ seed: 2, map: 'main', roster: humanRoster(2, 'albatross', { bots: 0 }), options: { prematchS: 0, laneStart: false } });
    const me = sim.ctx.store.getKind(sim.view.localHero!, 'hero')!;
    const body = HEROES.albatross.def.body;
    // Yaw 0 faces north (+z); the bird's right is (−cos yaw, sin yaw). Take the nearest wall round the spawn at muzzle
    // height, turn the bird so that wall is on its right, and stand it against the wall face.
    const eye = { x: me.pos.x, y: me.pos.y + body.muzzle.up, z: me.pos.z };
    const walls = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const hit = sim.ctx.physics.raycast(eye, { x: Math.cos(a), y: 0, z: Math.sin(a) }, 200, Layer.World);
      return hit && Math.abs(hit.normal.y) < 0.1 ? hit : null;
    }).filter((h) => h !== null);
    const first = walls.sort((p, q) => p.distance - q.distance)[0];
    expect(first, 'a wall near the spawn').toBeDefined();
    // Face the wall squarely: the horizontal normal, and the ray back along it for the exact face.
    const n = first!.normal;
    const nh = Math.hypot(n.x, n.z);
    const nx = n.x / nh;
    const nz = n.z / nh;
    const face = sim.ctx.physics.raycast(eye, { x: -nx, y: 0, z: -nz }, 200, Layer.World)!;
    expect(face, 'the wall face').not.toBeNull();
    const yaw = Math.atan2(-nz, nx);
    me.pos = { x: face.point.x + nx * (body.radius + 0.02), y: me.pos.y, z: face.point.z + nz * (body.radius + 0.02) };
    me.yaw = yaw;
    sim.drainEvents();
    sim.step([{ hero: me.id, command: { ...IDLE_COMMAND, yaw, pitch: 0, held: Button.Fire, pressed: Button.Fire } }]);
    const fired = sim.drainEvents().find((e) => e.type === 'weapon.fired' && e.shooter === me.id);
    expect(fired, 'it fired').toBeDefined();
    if (fired?.type !== 'weapon.fired') return;
    expect((fired.muzzle.x - face.point.x) * nx + (fired.muzzle.z - face.point.z) * nz, 'the shot starts on the open side of the wall face, not inside it').toBeGreaterThan(0);
  });

  it('Layer owns the physics-only bits; data/movement still mirrors them until Physics points at Layer (D-ARCH-027)', () => {
    expect(PHYSICS_LAYERS).toEqual({ sight: Layer.Sight, movement: Layer.Movement, eggCarrier: Layer.EggCarrier });
  });

  it('MapData carries the dressing, one BuildingDress per Building (D-ARCH-028)', () => {
    const main = loadMap('main');
    expect(main.dressing?.buildings.length).toBe(main.buildings?.length);
    expect(main.dressing?.props, 'an array, empty on the rework until it is dressed').toBeDefined();
    expect(loadMap('arena').dressing).toBeUndefined();
  });
});

describe('the pre-match and the zipline start (GDD §3.7, §6.6, D-ARCH-034 to -036)', () => {
  const stepTo = (sim: Sim, tick: number): void => {
    while (sim.tick < tick) sim.step();
  };

  it('pre-match from −0:30 in the Roost: the shop works, nothing moves, every bot owns an item by 0:00', { timeout: 60_000 }, async () => {
    // The cheapest item costs 800 and the purse is 600 (ECONOMY.startSeeds, WP-A1's): 800 here makes one affordable.
    const sim = await createSim({ seed: 3, roster: humanRoster(3, 'kingfisher', { bots: 11 }), options: { startSeeds: 800 } });
    expect([sim.tick, sim.view.seconds, sim.view.phase]).toEqual([-30 * TICK_RATE, -30, 'prematch']);
    const me = sim.ctx.store.getKind(sim.view.localHero!, 'hero')!;
    const start = { ...me.pos };
    const item = sim.itemCatalogue.find((i) => i.cost === 800 && i.component === null && !i.active)!;
    stepTo(sim, -20 * TICK_RATE - 1);
    sim.step([{ hero: me.id, command: { ...IDLE_COMMAND, forward: 1, buy: item.id } }]);
    expect(me.inventory.items.map((o) => o.item), 'bought at −0:20').toContain(item.id);
    stepTo(sim, -1);
    expect(me.pos, 'stood still').toEqual(start);
    expect(sim.view.phase).toBe('prematch');
    const bare = sim.ctx.store.list('hero').filter((h) => h.hero.controller !== 'human' && h.inventory.items.length === 0);
    expect(bare.map((h) => h.hero.heroId), 'bots without an item at 0:00').toEqual([]);
    sim.step();
    expect([sim.tick, sim.view.phase]).toEqual([0, 'match']);
  });

  it('at 0:00 every hero rides its own lane\'s Updraft out from its Roost hub, the cable end nearest its base; the view has the lane', { timeout: 60_000 }, async () => {
    const sim = await createSim({ seed: 3, roster: humanRoster(3, 'kingfisher', { bots: 11 }) });
    stepTo(sim, 1);
    const map = sim.ctx.map;
    for (const h of sim.ctx.store.list('hero')) {
      const u = h.motor.updraft === null ? undefined : map.updrafts[h.motor.updraft];
      expect(u?.lane, `${h.hero.heroId} rides`).toBe(h.hero.lane);
      expect(sim.view.heroes.find((v) => v.id === h.id)?.lane).toBe(h.hero.lane);
      // Out from its own end: a tick of riding has moved it toward the enemy base, from the hub in its Roost (D-SYS-023).
      const own = map.spawns.find((s) => s.team === h.team)!.pos;
      const ends = [u!.points[0]!, u!.points.at(-1)!].sort((a, b) => Math.abs(a.z - own.z) - Math.abs(b.z - own.z));
      expect(Math.abs(h.pos.z - ends[0]!.z), `${h.hero.heroId} starts by its own end`).toBeLessThan(1);
      expect(Math.sign(h.vel.z), `${h.hero.heroId} rides out`).toBe(Math.sign(ends[1]!.z - ends[0]!.z));
    }
  });

  it('a hands-off bird drops by its own Hawk and is alive in its own half of its lane at 1:00', { timeout: 60_000 }, async () => {
    for (const seed of [1, 3]) {
      const sim = await createSim({ seed, roster: humanRoster(seed, 'kingfisher', { bots: 11 }) });
      const me = sim.ctx.store.getKind(sim.view.localHero!, 'hero')!;
      stepTo(sim, 60 * TICK_RATE);
      const lane = sim.ctx.map.lanes.find((l) => l.id === me.hero.lane)!;
      const ownEnd = lane.path[0]!;
      const middle = (lane.path[0]!.z + lane.path.at(-1)!.z) / 2;
      expect(me.health.dead, `seed ${seed}: alive at 1:00`).toBe(false);
      expect(me.motor.updraft, `seed ${seed}: off the cable`).toBeNull();
      expect(Math.sign(me.pos.z - middle), `seed ${seed}: in its own half (z ${me.pos.z.toFixed(1)})`).toBe(Math.sign(ownEnd.z - middle));
      expect(Math.abs(me.pos.x - lane.path.reduce((best, p) => (Math.abs(p.z - me.pos.z) < Math.abs(best.z - me.pos.z) ? p : best)).x), 'beside its lane')
        .toBeLessThan(lane.halfWidth + 20);
    }
  });

  it('a dead bird can buy and sell, as at its Roost (gap-audit-2 #12)', { timeout: 30_000 }, async () => {
    const sim = await createSim({ seed: 3, roster: humanRoster(3, 'kingfisher', { bots: 1 }), options: { prematchS: 0, laneStart: false, startSeeds: 3000 } });
    const me = sim.ctx.store.getKind(sim.view.localHero!, 'hero')!;
    me.pos = { x: 0, y: 2, z: 0 };
    sim.ctx.effects.apply({ kind: 'damage', amount: 1e6, type: 'talon' }, { entity: me.id, point: { ...me.pos }, dir: { x: 0, y: 0, z: 1 } },
      { source: null, team: 'neutral', via: 'objective', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...me.pos } });
    sim.step();
    expect(me.health.dead).toBe(true);
    const item = sim.itemCatalogue.find((i) => i.cost === 800 && i.component === null && !i.active)!;
    sim.step([{ hero: me.id, command: { ...IDLE_COMMAND, buy: item.id } }]);
    expect(me.inventory.items.map((o) => o.item)).toContain(item.id);
    sim.step();
    sim.step([{ hero: me.id, command: { ...IDLE_COMMAND, sell: item.id } }]);
    expect(me.inventory.items).toHaveLength(0);
  });

  it('respawns on foot; laneStart: false, dummies and the Practice Hub start on foot', { timeout: 60_000 }, async () => {
    const sim = await createSim({ seed: 3, roster: humanRoster(3, 'kingfisher', { bots: 11 }) });
    stepTo(sim, 1);
    const me = sim.ctx.store.getKind(sim.view.localHero!, 'hero')!;
    sim.ctx.effects.apply({ kind: 'damage', amount: 1e6, type: 'talon' }, { entity: me.id, point: { ...me.pos }, dir: { x: 0, y: 0, z: 1 } },
      { source: null, team: 'neutral', via: 'objective', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...me.pos } });
    sim.step();
    expect(me.health.dead, 'killed').toBe(true);
    for (let i = 0; i < 60 * TICK_RATE && me.health.dead; i++) sim.step();
    expect(me.health.dead, 'respawned').toBe(false);
    expect(me.motor.updraft, 'a respawn is on foot').toBeNull();
    const off = await createSim({ seed: 3, roster: humanRoster(3, 'kingfisher', { bots: 11 }), options: { laneStart: false } });
    stepTo(off, 1);
    expect(off.ctx.store.list('hero').every((h) => h.motor.updraft === null && h.hero.lane !== undefined)).toBe(true);
    const dummies = await createSim({ seed: 3, roster: allBotRoster(3, 12).map((s) => ({ ...s, controller: 'dummy' as const })) });
    stepTo(dummies, 1);
    expect(dummies.ctx.store.list('hero').every((h) => h.motor.updraft === null)).toBe(true);
    const hub = await createSim({ seed: 3, map: 'arena', roster: humanRoster(3, 'kingfisher', { bots: 0 }), options: { practiceHub: true } });
    hub.step();
    expect(hub.ctx.store.list('hero').every((h) => h.motor.updraft === null && h.hero.lane === undefined)).toBe(true);
  });
});

describe('concession', () => {
  it('ends the match for the other flock only from 15:00', { timeout: 60_000 }, async () => {
    // The human alone: concession needs no opponent, and a bot's 15 minutes of AI quadrupled the run (it hit 5 s under load).
    const sim = await createSim({ seed: 9, map: 'arena', roster: humanRoster(9, 'owl', { bots: 0 }) });
    const hero = sim.view.localHero as number;
    sim.step([{ hero, command: { ...IDLE_COMMAND, concede: true } }]);
    expect(sim.isOver).toBe(false);
    // sim.tick, not sim.view: a view is built on each read after a step, and 54,000 of them pushed this past 5 s.
    while (sim.tick < 15 * 60 * TICK_RATE) sim.step();
    sim.step([{ hero, command: { ...IDLE_COMMAND, concede: true } }]);
    expect(sim.winner).toBe('dusk');
    const tick = sim.tick;
    sim.step();
    expect(sim.tick).toBe(tick);
    expect(sim.telemetry().winner).toBe('dusk');
  });
});
