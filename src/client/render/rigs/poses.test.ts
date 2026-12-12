import { Quaternion, Vector3 } from 'three';
import type { Bone } from 'three';
import { describe, expect, it } from 'vitest';
import { ViewFlag } from '../../../sim/core/contracts';
import type { EntityView, HeroId } from '../../../sim/core/contracts';
import { HEROES } from '../../../sim/heroes/registry';
import { RIG } from '../models/constants';
import { createModelKit } from '../models/index';
import { BirdRig } from './bird-rig';

// Gap-audit-3 gap 10: the run lean, the recoil kick, the hit reaction and the death fall each read as a pose.
const DT = 1 / 60;
const kit = createModelKit();
const BIRDS: readonly HeroId[] = ['shrike', 'owl', 'kiwi', 'cassowary'];

type Over = Partial<Omit<EntityView, 'vel'>> & { speed?: number };
const entity = (type: HeroId, o: Over = {}): EntityView =>
  ({ id: 2, kind: 'hero', team: 'dawn', type, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: o.speed ?? 0 }, yaw: 0, pitch: 0, radius: 0.4, hp: 100, maxHp: 100, shield: 0, flags: ViewFlag.Grounded, mode: null, seenBy: 3, ...o }) as EntityView;

function rigFor(type: HeroId): BirdRig {
  const r = kit.create(entity(type));
  if (!(r instanceof BirdRig)) throw new Error('not a bird rig');
  return r;
}
/** Run `frames` frames of `e` (optionally reporting a hit on the first), from clock `t0`. */
function play(rig: BirdRig, e: EntityView, frames: number, t0 = 0, hitFirst = false): void {
  for (let i = 0; i < frames; i++) rig.animate(e, DT, t0 + i * DT, hitFirst && i === 0);
  rig.updateMatrixWorld(true);
}
const bone = (rig: BirdRig, name: keyof BirdRig['bones']): Bone => rig.bones[name];
/** The body's forward lean (rad, + forward) and roll (rad) from its world orientation. */
function tilt(rig: BirdRig): { lean: number; roll: number } {
  const q = bone(rig, 'body').getWorldQuaternion(new Quaternion());
  const up = new Vector3(0, 1, 0).applyQuaternion(q);
  return { lean: Math.atan2(up.z, up.y), roll: Math.atan2(-up.x, up.y) };
}

describe('pose reads (gap 10)', () => {
  it.each(BIRDS)('%s leans into a run and further into a sprint', (type) => {
    const idle = rigFor(type);
    play(idle, entity(type), 90);
    const run = rigFor(type);
    play(run, entity(type, { speed: 6.5 }), 90);
    const sprint = rigFor(type);
    play(sprint, entity(type, { speed: 9.5 }), 90);
    expect(tilt(run).lean - tilt(idle).lean).toBeGreaterThan(0.15);
    expect(tilt(sprint).lean - tilt(run).lean).toBeGreaterThan(0.08);
  });

  it.each(BIRDS)('%s kicks the gun back and up on a shot, then settles', (type) => {
    const aim = rigFor(type);
    play(aim, entity(type), 60);
    const rest = bone(aim, 'gun').getWorldPosition(new Vector3());
    const restDir = new Vector3(0, 0, 1).applyQuaternion(bone(aim, 'gun').getWorldQuaternion(new Quaternion()));
    // The kick peaks a few frames after the trigger.
    const fire = rigFor(type);
    play(fire, entity(type), 60);
    play(fire, entity(type, { flags: ViewFlag.Grounded | ViewFlag.Firing }), 3, 1);
    const kick = bone(fire, 'gun').getWorldPosition(new Vector3());
    const kickDir = new Vector3(0, 0, 1).applyQuaternion(bone(fire, 'gun').getWorldQuaternion(new Quaternion()));
    expect(rest.z - kick.z, 'kicked back').toBeGreaterThan(0.03);
    expect(kickDir.y - restDir.y, 'muzzle climbs').toBeGreaterThan(0.05);
    play(fire, entity(type), 30, 1.1);
    expect(bone(fire, 'gun').getWorldPosition(new Vector3()).distanceTo(rest), 'settled').toBeLessThan(0.01);
  });

  it.each(BIRDS)('%s flinches back on a hit, head snapping back, then recovers', (type) => {
    const idle = rigFor(type);
    play(idle, entity(type), 60);
    const hit = rigFor(type);
    play(hit, entity(type), 60);
    play(hit, entity(type), 3, 1, true);
    expect(tilt(idle).lean - tilt(hit).lean, 'thrown back').toBeGreaterThan(0.2);
    expect(bone(idle, 'head').rotation.x - bone(hit, 'head').rotation.x, 'head snaps back').toBeGreaterThan(0.2);
    play(hit, entity(type), Math.ceil((RIG.flinchTime * 2) / DT), 1.05);
    expect(Math.abs(tilt(hit).lean - tilt(idle).lean), 'recovered').toBeLessThan(0.03);
  });

  it.each(BIRDS)('%s falls to the ground when it dies', (type) => {
    const dead = rigFor(type);
    play(dead, entity(type, { flags: ViewFlag.Dead }), 60);
    expect(Math.abs(tilt(dead).roll), 'on its side').toBeGreaterThan(1.2);
    expect(bone(dead, 'body').getWorldPosition(new Vector3()).y, 'down').toBeLessThan(HEROES[type].def.body.height * 0.35);
  });
});
