import { Bone, Vector3 } from 'three';
import type { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { ViewFlag } from '../../../sim/core/contracts';
import type { EntityView, HeroId } from '../../../sim/core/contracts';
import { HEROES } from '../../../sim/heroes/registry';
import { createModelKit } from '../models/index';
import { BirdRig } from './bird-rig';
import { RIDE } from './ride';

const FRAMES = 90;
const DT = 1 / 60;
const RIDE_SPEED = 14;

const entity = (type: HeroId, flags: number, yaw = 0): EntityView =>
  ({ id: 1, kind: 'hero', team: 'dawn', type, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: flags & ViewFlag.OnUpdraft ? RIDE_SPEED : 0 }, yaw, pitch: 0, radius: 0.4, hp: 100, maxHp: 100, shield: 0, flags, mode: null, seenBy: 3 }) as EntityView;

const kit = createModelKit();
function posed(type: HeroId, flags: number, yaw = 0): BirdRig {
  const rig = kit.create(entity(type, flags, yaw));
  if (!(rig instanceof BirdRig)) throw new Error('not a bird rig');
  rig.rotation.y = yaw;
  const e = entity(type, flags, yaw);
  for (let i = 0; i < FRAMES; i++) rig.animate(e, DT, i * DT, false);
  rig.updateMatrixWorld(true);
  return rig;
}
const world = (o: Object3D, local = new Vector3()): Vector3 => local.applyMatrix4(o.matrixWorld);
function hookOf(rig: BirdRig): Object3D {
  const h = rig.getObjectByName('rideHook');
  if (!h) throw new Error('no ride hook');
  return h;
}

describe('the ride hang (gap 13)', () => {
  it.each(['shrike', 'swan', 'kiwi', 'frigatebird'] as const)('%s hangs under the cable by a hook while it rides', (type) => {
    const plan = HEROES[type].def.body;
    const rig = posed(type, ViewFlag.OnUpdraft, 0.6);
    const hook = hookOf(rig);
    expect(hook.visible).toBe(true);
    // The pulley sits on the drawn cable, RIDE.cableAbove over the ride line (the rider's feet).
    const pulley = world(hook, new Vector3(0, hook.userData['length'] as number, 0));
    expect(pulley.y).toBeCloseTo(RIDE.cableAbove - RIDE.wheel, 2);
    // The hook meets the bird's back: the strap's foot is behind and below the head, above the hips.
    const foot = world(hook);
    const head = rig.getObjectByName('head') as Bone;
    const headAt = world(head);
    expect(foot.y).toBeGreaterThan(plan.height * 0.45);
    expect(foot.y).toBeLessThan(headAt.y);
    // The cable clears the head of every bird up to 2 m tall by at least 0.25 m.
    expect(RIDE.cableAbove - (headAt.y + plan.head.radius)).toBeGreaterThanOrEqual(plan.height <= 2 ? 0.25 : 0);
  });

  it('dangles the legs instead of standing on the line, and draws no hook on foot', () => {
    const riding = posed('shrike', ViewFlag.OnUpdraft);
    const standing = posed('shrike', ViewFlag.Grounded);
    expect(hookOf(standing).visible).toBe(false);
    const footOf = (rig: BirdRig): Vector3 => world(rig.getObjectByName('footL') as Bone);
    // The legs hang limp from the leaning body instead of planting under the hips.
    expect(footOf(riding).distanceTo(footOf(standing))).toBeGreaterThan(0.05);
  });
});
