import { describe, expect, it } from 'vitest';
import { Button, IDLE_COMMAND, ViewFlag } from '../core/contracts';
import type { LaneId, PlayerTeam, Sim, Vec3 } from '../core/contracts';
import { arcLengthAt, makeLine, mayRide, ownedTo, pointOnLine, projectFlat, segmentAt, segmentCount } from '../core/updrafts';
import { TICK_RATE } from '../data/core';
import { UPDRAFT_CLAIM } from '../data/world';
import { allBotRoster, createSim, humanRoster } from '../index';
import { createSandbox } from '../../../tests/helpers/sandbox';
import { pointOnPath, projectOnPath } from './map/build';

const SEG = UPDRAFT_CLAIM.segmentM;
/** Waves and structures on, nothing else moving: the Play match without bots, the pre-match or the start ride. */
const QUIET = { structures: true, waves: true, neutrals: false, prematchS: 0, laneStart: false } as const;

const riverbank = (sim: Sim): number => sim.ctx.map.updrafts.findIndex((u) => u.lane === 'riverbank');
const owners = (sim: Sim): (PlayerTeam | null)[] => sim.ctx.objectives.updrafts![riverbank(sim)]!;
const stepTo = (sim: Sim, tick: number): void => {
  while (sim.tick < tick) sim.step();
};

/** Arc along cable `i` of the ground point (x, z) under it. */
const arcAt = (sim: Sim, i: number, x: number, z: number): number => {
  const at = { s: 0, d2: 0 };
  projectFlat(makeLine(sim.ctx.map.updrafts[i]!.points), x, z, at);
  return at.s;
};
/** Fells `team`'s tower of `type` in `lane` (a world hit, past any gate). */
function fell(sim: Sim, team: PlayerTeam, type: 'hawk' | 'heron', lane: LaneId): void {
  const s = sim.ctx.store.list('structure').find((e) => e.team === team && e.structure.type === type && e.structure.lane === lane)!;
  sim.ctx.effects.apply({ kind: 'damage', amount: 1e7, type: 'talon' }, { entity: s.id, point: { ...s.pos }, dir: { x: 0, y: 0, z: 1 } },
    { source: null, team: team === 'dawn' ? 'dusk' : 'dawn', via: 'objective', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...s.pos } });
  sim.step();
  expect(s.health.dead, `${team} ${lane} ${type} fell`).toBe(true);
}

/** A lane unit standing at `pos` that nothing steers (claiming reads every lane unit on foot). */
function stand(sim: Sim, team: PlayerTeam, pos: Vec3, lane: LaneId = 'riverbank'): void {
  sim.ctx.store.spawn({
    kind: 'unit', team, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.4,
    unit: { type: 'scrapper', lane, height: 0.8, owner: null, summon: null, target: null, attacking: false },
    health: { hp: 1e6, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
    stats: sim.ctx.stats.create({ maxHealth: 1e6, moveSpeed: 0 }), statuses: [],
  });
}

describe('Updraft ownership helpers (D-SYS-018)', () => {
  const o: (PlayerTeam | null)[] = ['dawn', 'dawn', 'dawn', null, 'dusk', 'dusk'];
  it('finds the stretch under an arc and where a flock\'s run of stretches ends', () => {
    expect(segmentCount(23)).toBe(Math.ceil(23 / SEG));
    expect([segmentAt(o, 0), segmentAt(o, SEG * 2.5), segmentAt(o, -1), segmentAt(o, 1e9)]).toEqual([0, 2, 0, 5]);
    expect(ownedTo(o, SEG * 0.5, 1, 'dawn'), 'dawn rides out to its last stretch').toBe(SEG * 3);
    expect(ownedTo(o, SEG * 2.5, -1, 'dawn'), 'and home to its end').toBe(0);
    expect(ownedTo(o, SEG * 4.5, 1, 'dusk'), 'past the far end').toBe(SEG * 6);
    expect(ownedTo(o, SEG * 3.5, 1, 'dawn'), 'no one\'s stretch: nowhere').toBe(SEG * 3.5);
    expect([mayRide(o, SEG, 'dawn'), mayRide(o, SEG, 'dusk'), mayRide(o, SEG * 3.2, 'dawn'), mayRide(undefined, 0, 'dusk')])
      .toEqual([true, false, false, true]);
  });
});

describe('Updraft ownership in a match (D-SYS-018)', () => {
  it('starts with each flock owning its end up to its Hawk\'s station, the middle no one\'s; the view copies it', async () => {
    const sim = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: QUIET });
    const map = sim.ctx.map;
    for (const [i, u] of map.updrafts.entries()) {
      const line = makeLine(u.points);
      const own = sim.ctx.objectives.updrafts![i]!;
      expect(own).toHaveLength(segmentCount(line.length));
      // Each flock's stretches end at the first stretch edge past its Hawk's station, where the start ride drops it.
      const station = (team: PlayerTeam): number => {
        const hawk = map.structures.find((s) => s.type === 'hawk' && s.team === team && s.lane === u.lane)!.pos;
        const d = (p: Vec3) => Math.hypot(p.x - hawk.x, p.z - hawk.z);
        return arcLengthAt(line, u.stations.reduce((b, p) => (d(p) < d(b) ? p : b)));
      };
      const reach = ownedTo(own, 0, 1, 'dawn');
      const back = ownedTo(own, line.length, -1, 'dusk');
      expect(reach - station('dawn'), `${u.lane}: Dawn's end`).toBeGreaterThanOrEqual(0);
      expect(reach - station('dawn'), `${u.lane}: Dawn's end`).toBeLessThan(SEG);
      expect(station('dusk') - back, `${u.lane}: Dusk's end`).toBeGreaterThanOrEqual(0);
      expect(station('dusk') - back, `${u.lane}: Dusk's end`).toBeLessThan(SEG + 1);
      expect(own.slice(reach / SEG, back / SEG).every((t) => t === null), `${u.lane}: the middle is no one's`).toBe(true);
      // Even, but for the short last stretch and the halves' difference out to their Hawks (on the ring each side lane
      // is one flock's long half and the other's short one, D-LEVEL-017).
      const skew = Math.abs(station('dawn') - (line.length - station('dusk'))) / SEG;
      expect(Math.abs(own.filter((t) => t === 'dawn').length - own.filter((t) => t === 'dusk').length), `${u.lane}: even, but for the short last stretch`).toBeLessThanOrEqual(skew + 1);
    }
    const view = sim.view.objectives.updrafts!;
    expect(view).toEqual(sim.ctx.objectives.updrafts);
    expect(view[0], 'a copy, not the live array').not.toBe(sim.ctx.objectives.updrafts![0]);
    const off = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: { ...QUIET, waves: false } });
    expect(off.ctx.objectives.updrafts, 'no waves: no ownership, every cable open').toBeUndefined();
  });

  it('D-SYS-023: the lane phase holds the start split until a tower in that lane falls, either flock\'s; the view shows it', async () => {
    const sim = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: QUIET });
    const i = riverbank(sim);
    const own = owners(sim);
    const k = segmentAt(own, arcAt(sim, i, 0, 0));
    const side = sim.ctx.map.updrafts.findIndex((u) => u.lane === 'pinewood');
    const sideOwn = sim.ctx.objectives.updrafts![side]!;
    // Where Pinewood crosses z = 0 (x 185 on the rework, D-LEVEL-016; 212 on the ring).
    const crossX = sim.ctx.map.lanes.find((l) => l.id === 'pinewood')!.path.reduce((b, p) => (Math.abs(p.z) < Math.abs(b.z) ? p : b)).x;
    const sideK = segmentAt(sideOwn, arcAt(sim, side, crossX, 0));
    expect(sim.ctx.objectives.updraftsOpen, 'every cable locked at 0:00').toEqual([false, false, false]);
    stand(sim, 'dawn', { x: 1, y: 0, z: 0 });
    stand(sim, 'dusk', { x: 0, y: 0, z: -60 });
    stand(sim, 'dawn', { x: crossX, y: 0, z: 1 }, 'pinewood');
    const start = own.slice();
    for (let t = 0; t < TICK_RATE; t++) sim.step();
    expect(own, 'locked: fledglings on foot claim nothing, even under the other flock\'s stretch').toEqual(start);
    expect(sideOwn[sideK]).toBeNull();
    fell(sim, 'dusk', 'hawk', 'riverbank');
    sim.step();
    expect(sim.ctx.objectives.updraftsOpen![i], 'Dusk\'s Riverbank Hawk fell: Riverbank opens').toBe(true);
    expect(sim.view.objectives.updraftsOpen).toEqual(sim.ctx.objectives.updraftsOpen);
    expect(own[k], 'then the claiming rules apply').toBe('dawn');
    expect(own[segmentAt(own, arcAt(sim, i, 0, -60))], 'both ways').toBe('dusk');
    expect(sideOwn[sideK], 'Pinewood stays locked').toBeNull();
    fell(sim, 'dawn', 'hawk', 'pinewood');
    sim.step();
    expect(sideOwn[sideK], 'until a tower falls there, here Dawn\'s own').toBe('dawn');
  });

  it('fledglings on foot claim the stretch over them, not when both flocks stand there, nor in the other base hold', async () => {
    const sim = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: QUIET });
    const own = owners(sim);
    sim.ctx.objectives.updraftsOpen![riverbank(sim)] = true;
    const kAt = (z: number) => segmentAt(own, arcAt(sim, riverbank(sim), 0, z));
    stand(sim, 'dawn', { x: 1, y: 0, z: 0 });
    stand(sim, 'dawn', { x: -3, y: 0, z: 30 });
    stand(sim, 'dusk', { x: 0, y: 0, z: 30 });
    // The base holds: the rework's gates are at z ±180 (D-LEVEL-016).
    stand(sim, 'dawn', { x: 0, y: 0, z: 174 });
    stand(sim, 'dusk', { x: 20, y: 0, z: -20 });
    stand(sim, 'dusk', { x: 0, y: 0, z: -176 });
    sim.step();
    expect(own[kAt(0)], 'claimed').toBe('dawn');
    expect(own[kAt(30)], 'contested: unchanged').toBeNull();
    expect(own[kAt(174)], 'the Dusk base hold').toBe('dusk');
    expect(own[kAt(-20)], 'too far from the cable to be under it').toBeNull();
    expect(own[kAt(-166)], 'the Dawn hold is Dawn\'s').toBe('dawn');
    expect(own[kAt(-176)], 'from its Roost spur to 12 m past its gate').toBe('dawn');
  });

  it('a rider is set down where its flock\'s stretches end, and can\'t latch on another\'s', async () => {
    const sim = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: { ...QUIET, laneStart: true } });
    const me = sim.ctx.store.getKind(sim.view.localHero!, 'hero')!;
    // Dawn's stretches of its lane's cable end 8 m or so past its gate, short of the start ride's stop at its Hawk.
    const i = sim.ctx.map.updrafts.findIndex((u) => u.lane === me.hero.lane);
    const line = makeLine(sim.ctx.map.updrafts[i]!.points);
    const edge = Math.ceil((arcLengthAt(line, line.points[2]!) + 8) / SEG) * SEG;
    const lane = sim.ctx.objectives.updrafts![i]!;
    lane.fill(null);
    for (let k = 0; k < edge / SEG; k++) lane[k] = 'dawn';
    sim.step();
    expect(me.motor.updraft, 'the start ride').toBe(i);
    expect(arcLengthAt(line, me.pos), 'from the Roost hub (D-SYS-023)').toBeLessThan(1);
    for (let t = 0; t < 10 * TICK_RATE && me.motor.updraft !== null; t++) sim.step();
    expect(me.motor.updraft, 'set down').toBeNull();
    expect(arcAt(sim, i, me.pos.x, me.pos.z), 'set down at the boundary').toBeCloseTo(edge, 0);
    // On the ground under Dusk's stretch: no prompt, and holding Jump doesn't latch. Under Dawn's: it does.
    lane.fill('dusk');
    for (let t = 0; t < 2 * TICK_RATE; t++) sim.step();
    me.vel = { x: 0, y: 0, z: 0 };
    for (let t = 0; t < TICK_RATE; t++) sim.step([{ hero: me.id, command: { ...IDLE_COMMAND, held: Button.Jump } }]);
    expect(sim.view.heroes.find((h) => h.id === me.id)?.updraftInReach, 'no prompt under the other flock\'s stretch').toBeFalsy();
    expect(me.motor.updraft, 'no latch').toBeNull();
    lane.fill('dawn');
    for (let t = 0; t < TICK_RATE && me.motor.updraft === null; t++) sim.step([{ hero: me.id, command: { ...IDLE_COMMAND, held: Button.Jump } }]);
    expect(me.motor.updraft, 'latches under its own').toBe(i);
  });

  it('new fledglings ride out to just short of the front, shown riding, and drop when hurt', async () => {
    const sim = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: QUIET });
    const i = riverbank(sim);
    const line = makeLine(sim.ctx.map.updrafts[i]!.points);
    stepTo(sim, 30 * TICK_RATE + 2);
    const mine = () => sim.ctx.store.list('unit').filter((u) => u.team === 'dawn' && u.unit.lane === 'riverbank');
    expect(mine().length).toBeGreaterThan(0);
    expect(mine().every((u) => u.unit.updraft === i), 'all ride').toBe(true);
    // Each hangs under the cable where it is (the ring's cables fall away from the gate, D-LEVEL-017).
    const on = { x: 0, y: 0, z: 0 };
    const tan = { x: 0, y: 0, z: 0 };
    const hangs = (u: { pos: Vec3 }) => {
      pointOnLine(line, arcAt(sim, i, u.pos.x, u.pos.z), on, tan);
      return Math.abs(u.pos.y - on.y - UPDRAFT_CLAIM.hangAboveM) < 1e-3;
    };
    expect(mine().every(hangs), 'hanging under the cable').toBe(true);
    const rider = mine()[0]!;
    expect(sim.view.entities.find((e) => e.id === rider.id)!.flags & ViewFlag.OnUpdraft, 'the view shows the ride').toBeTruthy();
    // Shoot one down: it drops at once and lands on the lane.
    const hurt = mine()[1]!;
    sim.ctx.effects.apply({ kind: 'damage', amount: 1, type: 'talon' }, { entity: hurt.id, point: { ...hurt.pos }, dir: { x: 0, y: 0, z: 1 } },
      { source: null, team: 'dusk', via: 'objective', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...hurt.pos } });
    stepTo(sim, 32 * TICK_RATE);
    expect(hurt.unit.updraft ?? null, 'hurt: dropped').toBeNull();
    const lane = sim.ctx.map.lanes.find((l) => l.id === 'riverbank')!.path;
    expect(hurt.pos.y - pointOnPath(lane, projectOnPath(lane, hurt.pos)).y, 'and on the ground').toBeLessThan(1);
    // The rest drop UPDRAFT_CLAIM.dropShortM short of the front: Dawn's stretches end by its Hawk until they land.
    const front = ownedTo(owners(sim), 0, 1, 'dawn');
    const dropped = new Map<number, number>();
    while (sim.tick < 42 * TICK_RATE) {
      sim.step();
      for (const u of mine()) if (u.id !== hurt.id && u.unit.updraft == null && !dropped.has(u.id)) dropped.set(u.id, arcAt(sim, i, u.pos.x, u.pos.z));
    }
    expect(dropped.size, 'all landed by 0:42').toBe(mine().length - 1);
    for (const arc of dropped.values()) expect(arc).toBeCloseTo(front - UPDRAFT_CLAIM.dropShortM, 0);
  });
});

describe('the Roost hub: every lane boards from the spawn, no walking (D-SYS-023)', () => {
  /** The yaw out along cable `i` from `team`'s hub, and the hub's arc. */
  const way = (sim: Sim, i: number, team: PlayerTeam): { yaw: number; arc: number } => {
    const pts = sim.ctx.map.updrafts[i]!.points;
    const n = pts.length;
    const [a, b] = team === 'dawn' ? [pts[0]!, pts[1]!] : [pts[n - 1]!, pts[n - 2]!];
    return { yaw: Math.atan2(b.x - a.x, b.z - a.z), arc: team === 'dawn' ? 0 : makeLine(pts).length };
  };

  it('from every spawn point of both flocks, holding Jump facing a lane\'s way out latches that lane\'s cable and rides it out', async () => {
    const sb = await createSandbox({ map: 'main', heroes: [{ hero: 'shrike', team: 'dawn' }, { hero: 'kingfisher', team: 'dusk' }], options: { waves: true, structures: true, laneStart: false } });
    for (const id of sb.heroes) {
      const team = sb.hero(id).team as PlayerTeam;
      for (const spawn of sb.ctx.map.spawns.filter((s) => s.team === team)) {
        for (const [i, u] of sb.ctx.map.updrafts.entries()) {
          const { yaw, arc } = way(sb.sim, i, team);
          sb.release(id, Button.Jump);
          sb.place(id, spawn.pos, yaw);
          sb.step(Math.ceil(1.2 * TICK_RATE));
          expect(sb.hero(id).motor.updraftInReach, `${team} ${u.lane}: the prompt at the spawn`).toBe(i);
          sb.look(id, yaw);
          sb.hold(id, Button.Jump);
          expect(sb.stepUntil(() => sb.hero(id).motor.updraft !== null, TICK_RATE), `${team} ${u.lane} from ${spawn.pos.x}`).not.toBeNull();
          expect(sb.hero(id).motor.updraft, `${team} ${u.lane}: the faced lane`).toBe(i);
          sb.step(2 * TICK_RATE);
          const line = makeLine(u.points);
          expect(Math.abs(arcLengthAt(line, sb.hero(id).pos) - arc), `${team} ${u.lane}: riding out`).toBeGreaterThan(10);
        }
      }
    }
  });

  it('a bot that respawns boards its lane\'s cable at the hub without walking off', async () => {
    const sim = await createSim({ seed: 3, roster: allBotRoster(3) });
    stepTo(sim, 40 * TICK_RATE);
    const bot = sim.ctx.store.list('hero').find((h) => h.team === 'dawn')!;
    sim.ctx.effects.apply({ kind: 'damage', amount: 1e7, type: 'talon' }, { entity: bot.id, point: { ...bot.pos }, dir: { x: 0, y: 0, z: 1 } },
      { source: null, team: 'dusk', via: 'objective', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...bot.pos } });
    sim.step();
    expect(bot.health.dead).toBe(true);
    for (let t = 0; t < 90 * TICK_RATE && bot.health.dead; t++) sim.step();
    expect(bot.health.dead, 'respawned').toBe(false);
    const from = { ...bot.pos };
    let walked = 0;
    for (let t = 0; t < 5 * TICK_RATE && bot.motor.updraft === null; t++) {
      sim.step();
      if (bot.motor.updraft === null) walked = Math.max(walked, Math.hypot(bot.pos.x - from.x, bot.pos.z - from.z));
    }
    const i = sim.ctx.map.updrafts.findIndex((u) => u.lane === bot.hero.lane);
    expect(bot.motor.updraft, 'on its lane\'s cable').toBe(i);
    expect(walked, 'without walking off the spawn').toBeLessThan(1.5);
  }, 120_000);
});
