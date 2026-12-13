import { Group, InstancedMesh, LOD, Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { ViewFlag } from '../../../sim/core/contracts';
import type { EntityView, SimView, Team } from '../../../sim/core/contracts';
import type { Frame } from '../../app/contracts';
import { CreatureProxy } from '../rigs/fledgling-rig';
import { EmberRig, RocRig } from '../rigs/roc-rig';
import { CREATURE_TYPES, creatureLevels, PICKUP_KINDS, pickupGeometry, ROC_WING_POSES, rocBody, rocHead, rocWing } from './creatures';
import { NEST_KINDS, nestGeometry } from './structures';
import { PropProxy } from '../rigs/fledgling-rig';
import { BirdRig } from '../rigs/bird-rig';
import { createModelKit } from './index';

/** Style guide §11.3: a Thicket creature at ≤ 1,200 triangles to 30 m and ≤ 400 beyond. */
const CREATURE_TRIANGLES = [1200, 400] as const;
/** The Roc: one model, near the Patrons' detail (no §11.3 row); a far level for the Hollow seen from the lanes. */
const ROC_TRIANGLES = [24_000, 9_000, 3_500] as const;

const tris = (g: BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
const unit = (id: number, type: string, flags: number = ViewFlag.Grounded, kind: EntityView['kind'] = 'unit', team: Team = 'neutral'): EntityView => ({
  id, kind, team, type, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, radius: 0.5, hp: 100, maxHp: 100, shield: 0, flags, mode: null, seenBy: 3,
}) as EntityView;
const view = (tick: number, entities: readonly EntityView[]): SimView => ({ tick, seconds: tick / 60, entities, heroes: [], localHero: null }) as unknown as SimView;
const frame = (tick: number, entities: readonly EntityView[]): Frame => ({ prev: view(tick, entities), curr: view(tick, entities), alpha: 1, dt: 1 / 60 });

describe('Thicket creatures, the Roc and the Embers (style guide §8.8, D-ART-016)', () => {
  it('keeps every creature family within 1,200 triangles near and 400 far', () => {
    for (const type of CREATURE_TYPES) creatureLevels(type).forEach((g, i) => expect(tris(g), `${type} level ${i}`).toBeLessThanOrEqual(CREATURE_TRIANGLES[i] ?? 0));
  });

  it('draws each family instanced, with no placeholder box, and lights its tell while it fights', () => {
    const kit = createModelKit();
    const scene = new Group();
    const all = CREATURE_TYPES.flatMap((type, t) => [0, 1, 2].map((i) => unit(t * 10 + i + 1, type, i === 0 ? ViewFlag.Grounded | ViewFlag.Attacking : ViewFlag.Grounded)));
    const models = all.map((e) => {
      const m = kit.create(e);
      expect(m, e.type).toBeInstanceOf(CreatureProxy);
      scene.add(m);
      return m;
    });
    for (let t = 0; t < 90; t++) all.forEach((e, i) => models[i] && kit.pose(models[i], e, frame(t, all)));
    const meshes = scene.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh);
    // Two levels per family; only the near level holds instances here.
    expect(meshes).toHaveLength(CREATURE_TYPES.length * 2);
    expect(scene.children.some((o) => o instanceof Mesh && !(o instanceof InstancedMesh))).toBe(false);
    for (const m of meshes.filter((x) => x.count > 0)) {
      expect(m.count).toBe(3);
      const glow = m.geometry.getAttribute('instanceGlow');
      const lit = [0, 1, 2].map((i) => glow.getX(i));
      expect(Math.max(...lit), 'the fighter glows').toBeGreaterThan(0.7);
      expect(Math.min(...lit), 'the others do not').toBeLessThan(0.05);
    }
  });

  it('builds the Roc in three levels of four pieces within its budget', () => {
    ([0, 1, 2] as const).forEach((l) => {
      const total = tris(rocBody(l)) + tris(rocHead(l)) + Math.max(...ROC_WING_POSES.map((pose) => tris(rocWing(1, pose, l)) + tris(rocWing(-1, pose, l))));
      expect(total, `Roc level ${l}`).toBeLessThanOrEqual(ROC_TRIANGLES[l]);
    });
  });

  it('tucks the sleeping Roc\'s head and spreads its wings when it fights', () => {
    const kit = createModelKit();
    const sleep = unit(7, 'roc', ViewFlag.Grounded | ViewFlag.Asleep);
    const rig = kit.create(sleep);
    expect(rig).toBeInstanceOf(RocRig);
    let lod: LOD | null = null;
    rig.traverse((o) => {
      if (o instanceof LOD) lod = o;
    });
    const near = (lod as LOD | null)?.levels[0]?.object;
    if (!near) throw new Error('no LOD');
    let meshes = 0;
    near.traverse((o) => o instanceof Mesh && meshes++);
    expect(meshes, 'body, head and two wings').toBe(4);
    const neck = near.children[1] as Object3D;
    const wing = (near.children[2] as Object3D).children[0] as Mesh;
    for (let t = 0; t < 240; t++) kit.pose(rig, sleep, frame(t, [sleep]));
    expect(neck.rotation.y, 'head tucked back').toBeGreaterThan(2);
    const folded = wing.geometry;
    const fight = unit(7, 'roc', ViewFlag.Grounded | ViewFlag.Attacking | ViewFlag.Enraged);
    for (let t = 240; t < 480; t++) kit.pose(rig, fight, frame(t, [fight]));
    expect(Math.abs(neck.rotation.y), 'head up').toBeLessThan(0.5);
    expect(wing.geometry, 'wings spread').not.toBe(folded);
  });

  it('draws the Phoenix Ember as its own model, not a box', () => {
    const kit = createModelKit();
    const e = unit(9, 'ember', 0, 'pickup');
    const m = kit.create(e);
    expect(m).toBeInstanceOf(EmberRig);
    kit.pose(m, e, frame(1, [e]));
  });

  it('keeps Nests within 400 triangles, Feeders within 900 and pickups within 400 (style guide §11.3)', () => {
    for (const k of NEST_KINDS) expect(tris(nestGeometry(k)), k).toBeLessThanOrEqual(k === 'feeder' ? 900 : 400);
    for (const k of PICKUP_KINDS) expect(tris(pickupGeometry(k)), k).toBeLessThanOrEqual(400);
  });

  it('draws every Nest, Feeder and pickup instanced, never as a box', () => {
    const kit = createModelKit();
    const scene = new Group();
    const things = [
      ...NEST_KINDS.map((v, i) => ({ ...unit(60 + i, 'nest', ViewFlag.Grounded, 'structure'), variant: v }) as EntityView),
      ...PICKUP_KINDS.map((t, i) => unit(70 + i, t, 0, 'pickup')),
    ];
    for (const e of things) {
      const m = kit.create(e);
      expect(m, e.variant ?? e.type).toBeInstanceOf(PropProxy);
      scene.add(m);
      kit.pose(m, e, frame(1, things));
    }
    expect(scene.children.some((o) => o instanceof Mesh && !(o instanceof InstancedMesh))).toBe(false);
  });

  it('draws a decoy as a Lyrebird of its flock (the only hero that summons one)', () => {
    const kit = createModelKit();
    const e = { ...unit(80, 'decoy', ViewFlag.Grounded, 'unit', 'dusk'), vel: { x: 4, y: 0, z: 0 } } as EntityView;
    const m = kit.create(e);
    expect(m).toBeInstanceOf(BirdRig);
    expect(m.name).toBe('lyrebird');
    kit.pose(m, e, frame(1, [e]));
  });
});
