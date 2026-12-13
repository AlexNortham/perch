import { describe, expect, it } from 'vitest';
import { Button, IDLE_COMMAND, ViewFlag } from '../core/contracts';
import type { PlayerTeam, Sim, Vec3 } from '../core/contracts';
import { arcLengthAt, makeLine, mayRide, ownedTo, segmentAt, segmentCount } from '../core/updrafts';
import { TICK_RATE } from '../data/core';
import { UPDRAFT_CLAIM } from '../data/world';
import { createSim, humanRoster } from '../index';

const SEG = UPDRAFT_CLAIM.segmentM;
/** Waves and structures on, nothing else moving: the Play match without bots, the pre-match or the start ride. */
const QUIET = { structures: true, waves: true, neutrals: false, prematchS: 0, laneStart: false } as const;

const riverbank = (sim: Sim): number => sim.ctx.map.updrafts.findIndex((u) => u.lane === 'riverbank');
const owners = (sim: Sim): (PlayerTeam | null)[] => sim.ctx.objectives.updrafts![riverbank(sim)]!;
const stepTo = (sim: Sim, tick: number): void => {
  while (sim.tick < tick) sim.step();
};

/** A lane unit standing at `pos` that nothing steers (claiming reads every lane unit on foot). */
function stand(sim: Sim, team: PlayerTeam, pos: Vec3): void {
  sim.ctx.store.spawn({
    kind: 'unit', team, pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.4,
    unit: { type: 'scrapper', lane: 'riverbank', height: 0.8, owner: null, summon: null, target: null, attacking: false },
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
      expect(Math.abs(own.filter((t) => t === 'dawn').length - own.filter((t) => t === 'dusk').length), `${u.lane}: even, but for the short last stretch`).toBeLessThanOrEqual(1);
    }
    const view = sim.view.objectives.updrafts!;
    expect(view).toEqual(sim.ctx.objectives.updrafts);
    expect(view[0], 'a copy, not the live array').not.toBe(sim.ctx.objectives.updrafts![0]);
    const off = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: { ...QUIET, waves: false } });
    expect(off.ctx.objectives.updrafts, 'no waves: no ownership, every cable open').toBeUndefined();
  });

  it('fledglings on foot claim the stretch over them, not when both flocks stand there, nor in the other base hold', async () => {
    const sim = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: QUIET });
    const own = owners(sim);
    const kAt = (z: number) => segmentAt(own, z + 112);
    stand(sim, 'dawn', { x: 1, y: 0, z: 0 });
    stand(sim, 'dawn', { x: -3, y: 0, z: 30 });
    stand(sim, 'dusk', { x: 0, y: 0, z: 30.5 });
    stand(sim, 'dawn', { x: 0, y: 0, z: 108 });
    stand(sim, 'dusk', { x: 20, y: 0, z: -20 });
    sim.step();
    expect(own[kAt(0)], 'claimed').toBe('dawn');
    expect(own[kAt(30)], 'contested: unchanged').toBeNull();
    expect(own[kAt(108)], 'the Dusk base hold').toBe('dusk');
    expect(own[kAt(-20)], 'too far from the cable to be under it').toBeNull();
    expect(own[kAt(-100)], 'the Dawn hold is Dawn\'s').toBe('dawn');
  });

  it('a rider is set down where its flock\'s stretches end, and can\'t latch on another\'s', async () => {
    const sim = await createSim({ seed: 1, roster: humanRoster(1, 'kingfisher', { bots: 0 }), options: { ...QUIET, laneStart: true } });
    const me = sim.ctx.store.getKind(sim.view.localHero!, 'hero')!;
    // Dawn's stretches of its lane's cable end at arc 40, on the first leg, short of the start ride's stop at its Hawk.
    const i = sim.ctx.map.updrafts.findIndex((u) => u.lane === me.hero.lane);
    const lane = sim.ctx.objectives.updrafts![i]!;
    lane.fill(null);
    for (let k = 0; k < 40 / SEG; k++) lane[k] = 'dawn';
    sim.step();
    expect(me.motor.updraft, 'the start ride').toBe(i);
    for (let t = 0; t < 10 * TICK_RATE && me.motor.updraft !== null; t++) sim.step();
    const line = makeLine(sim.ctx.map.updrafts[i]!.points);
    const end = line.points[0]!;
    const arc = Math.hypot(me.pos.x - end.x, me.pos.z - end.z);
    expect(me.motor.updraft, 'set down').toBeNull();
    expect(arc, 'set down at the boundary').toBeCloseTo(40, 0);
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
    const y = line.points[0]!.y + UPDRAFT_CLAIM.hangAboveM;
    expect(mine().every((u) => Math.abs(u.pos.y - y) < 1e-6), 'hanging under the cable').toBe(true);
    const rider = mine()[0]!;
    expect(sim.view.entities.find((e) => e.id === rider.id)!.flags & ViewFlag.OnUpdraft, 'the view shows the ride').toBeTruthy();
    // Shoot one down: it drops at once and lands on the lane.
    const hurt = mine()[1]!;
    sim.ctx.effects.apply({ kind: 'damage', amount: 1, type: 'talon' }, { entity: hurt.id, point: { ...hurt.pos }, dir: { x: 0, y: 0, z: 1 } },
      { source: null, team: 'dusk', via: 'objective', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...hurt.pos } });
    stepTo(sim, 32 * TICK_RATE);
    expect(hurt.unit.updraft ?? null, 'hurt: dropped').toBeNull();
    expect(hurt.pos.y, 'and on the ground').toBeLessThan(1);
    // The rest drop UPDRAFT_CLAIM.dropShortM short of the front: Dawn's stretches end by its Hawk until they land.
    const front = ownedTo(owners(sim), 0, 1, 'dawn');
    const dropped = new Map<number, number>();
    while (sim.tick < 42 * TICK_RATE) {
      sim.step();
      for (const u of mine()) if (u.id !== hurt.id && u.unit.updraft == null && !dropped.has(u.id)) dropped.set(u.id, u.pos.z - line.points[0]!.z);
    }
    expect(dropped.size, 'all landed by 0:42').toBe(mine().length - 1);
    for (const arc of dropped.values()) expect(arc).toBeCloseTo(front - UPDRAFT_CLAIM.dropShortM, 0);
  });
});
