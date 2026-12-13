import { describe, expect, it } from 'vitest';
import { LAYERS_SOLID, SeenBy } from '../core/contracts';
import type { EffectCause, HeroEntity, Vec3 } from '../core/contracts';
import { VISION } from '../data/world';
import { createSim } from '../index';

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
    const ground = (x: number, z: number): Vec3 => ({ x, y: sim.ctx.physics.groundHeight(x, z, 30) ?? 0, z });
    // Riverbank runs along x = 0; find a stretch where a 160 m line at head height is clear.
    const clearFrom = (a: Vec3, length: number): boolean =>
      sim.ctx.physics.raycast({ x: a.x, y: a.y + 1.5, z: a.z }, { x: 0, y: 0, z: 1 }, length, LAYERS_SOLID) === null;
    let start: Vec3 | null = null;
    for (let z = -100; z <= -20 && !start; z += 2) {
      const p = ground(0, z);
      if (clearFrom(p, 160)) start = p;
    }
    expect(start, 'a clear 160 m line down Riverbank').not.toBeNull();
    place(me, start!);
    const seen = (d: number) => {
      place(foe, ground(start!.x, start!.z + d));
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
