import { describe, expect, it } from 'vitest';
import { LAYERS_SOLID, SeenBy } from '../core/contracts';
import type { EffectCause, HeroEntity, Vec3 } from '../core/contracts';
import { VISION } from '../data/world';
import { createSim } from '../index';
import { laneLength, laneOf, pointAt } from '../../../tests/helpers/lanes';

const cause = (h: HeroEntity): EffectCause => ({ source: h.id, team: h.team, via: 'ability', ability: null, item: null, values: null,
  songPower: 0, proc: false, origin: { ...h.pos } });

describe('vision at reference distances (D-ARCH-040)', () => {
  it('a hero sees an enemy in its line of sight to 150 m, on the minimap only within 65 m', { timeout: 60_000 }, async () => {
    const sim = await createSim({
      seed: 1, map: 'main',
      roster: [{ team: 'dawn', hero: 'shrike', controller: 'human' }, { team: 'dusk', hero: 'owl', controller: 'dummy' }],
      options: { waves: false, structures: false, neutrals: false, laneStart: false, prematchS: 0 },
    });
    const [me, foe] = sim.ctx.store.list('hero') as [HeroEntity, HeroEntity];
    const place = (h: HeroEntity, p: Vec3): void =>
      sim.ctx.effects.apply({ kind: 'teleport', to: 'point', face: 'keep' }, { entity: h.id, point: p, dir: { x: 0, y: 0, z: 1 } }, cause(h));
    // Find a Riverbank point with a clear 160 m line at head height, along or across the lane, and walk the foe down it.
    const clearFrom = (a: Vec3, dir: Vec3, length: number): boolean =>
      sim.ctx.physics.raycast({ x: a.x, y: a.y + 1.5, z: a.z }, dir, length, LAYERS_SOLID) === null;
    const lane = laneOf(sim.ctx.map, 'riverbank');
    let start: Vec3 | null = null;
    let dir: Vec3 = { x: 0, y: 0, z: 1 };
    const total = laneLength(lane);
    // Nearest 30% of the lane from Dawn's gate first: the gate area has its own cover and slopes.
    const along = Array.from({ length: Math.floor(total / 2) }, (_, i) => i * 2).sort((a, b) => Math.abs(a - 0.3 * total) - Math.abs(b - 0.3 * total));
    for (const s of along) {
      if (start) break;
      const { point, dir: tangent } = pointAt(lane, s);
      const p = { ...point, y: sim.ctx.physics.groundHeight(point.x, point.z, point.y + 2) ?? point.y };
      const dirs = [tangent, { x: -tangent.x, y: 0, z: -tangent.z }, { x: -tangent.z, y: 0, z: tangent.x }, { x: tangent.z, y: 0, z: -tangent.x }];
      const d = dirs.find((q) => clearFrom(p, q, 160));
      if (d) { start = p; dir = d; }
    }
    expect(start, 'a clear 160 m line from Riverbank').not.toBeNull();
    const ground = (d: number): Vec3 => {
      const x = start!.x + dir.x * d;
      const z = start!.z + dir.z * d;
      return { x, y: sim.ctx.physics.groundHeight(x, z, start!.y + 2) ?? start!.y, z };
    };
    place(me, start!);
    const seen = (d: number) => {
      place(foe, ground(d));
      for (let i = 0; i < 3; i++) sim.step();
      const view = sim.view.entities.find((e) => e.id === foe.id)!;
      return { world: (foe.seenBy & SeenBy.dawn) !== 0, map: ((view.mapSeenBy ?? view.seenBy) & SeenBy.dawn) !== 0 };
    };
    expect(seen(50), '50 m').toEqual({ world: true, map: true });
    expect(seen(VISION.heroMap + 30), '95 m').toEqual({ world: true, map: false });
    expect(seen(140), '140 m').toEqual({ world: true, map: false });
    expect(seen(VISION.hero + 8), '158 m').toEqual({ world: false, map: false });
  });
});
