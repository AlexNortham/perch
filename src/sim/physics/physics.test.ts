import { describe, expect, it, vi } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { Layer, LAYERS_SOLID } from '../core/contracts';
import type { EntityId, MapData, MapId, PlayerTeam, SimContext, Vec3 } from '../core/contracts';
import { createSim } from '../index';
import { HEROES } from '../heroes/registry';
import { ARENA } from '../world/map';
import { ramp } from '../world/map/data/kit';

const fixture = vi.hoisted(() => ({ map: null as MapData | null }));
vi.mock('../world/map', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../world/map')>();
  return { ...orig, loadMap: (id: MapId) => fixture.map ?? orig.loadMap(id) };
});

const DOWN = { x: 0, y: -1, z: 0 };

async function arena(map: MapData | null = null, heroes = 1) {
  fixture.map = map;
  const roster = (['owl', 'swan', 'kiwi', 'puffin'] as const).slice(0, heroes).map((hero, i) => ({
    team: (i % 2 ? 'dusk' : 'dawn') as PlayerTeam,
    hero,
    controller: i === 0 ? ('human' as const) : ('easy' as const),
  }));
  const sim = await createSim({ seed: 1, map: 'arena', roster });
  fixture.map = null;
  return sim;
}

function spawnUnit(ctx: SimContext, pos: Vec3): EntityId {
  return ctx.store.spawn({
    kind: 'unit',
    team: 'dawn',
    pos: { ...pos },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    radius: 0.4,
    unit: { type: 'scrapper', lane: null, height: 1, owner: null, summon: null, target: null, attacking: false },
    health: { hp: 1, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
    stats: ctx.stats.create({}),
    statuses: [],
  }).id;
}

function spawnStructure(ctx: SimContext, pos: Vec3, radius: number, height: number): EntityId {
  return ctx.store.spawn({
    kind: 'structure',
    team: 'dusk',
    pos: { ...pos },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    radius,
    structure: { type: 'hawk', lane: null, phase: 1, target: null, body: { radius, height }, weakPoint: null },
    health: { hp: 1, talonShield: 0, songShield: 0, barrier: 0, dead: false, respawnAt: null, inCombatUntil: 0 },
    stats: ctx.stats.create({}),
    statuses: [],
  }).id;
}

describe('PhysicsService on the arena', () => {
  it('raycasts and ground heights hit the map prims (box top y 2, ramp mid-height 1, ground 0)', async () => {
    const { ctx } = await arena();
    const hit = ctx.physics.raycast({ x: 8, y: 10, z: 0 }, DOWN, 50, LAYERS_SOLID);
    expect(hit?.distance).toBeCloseTo(8, 4);
    expect(hit?.point.y).toBeCloseTo(2, 4);
    expect(hit?.normal.y).toBeCloseTo(1, 4);
    expect(hit?.entity).toBeNull();
    expect(ctx.physics.raycast({ x: 8, y: 10, z: 0 }, DOWN, 5, LAYERS_SOLID)).toBeNull();
    expect(ctx.physics.raycast({ x: 8, y: 10, z: 0 }, DOWN, 50, Layer.Hero)).toBeNull();
    expect(ctx.physics.groundHeight(8, 0, 10)).toBeCloseTo(2, 4);
    // From inside a solid the ray is blocked at once.
    expect(ctx.physics.groundHeight(8, 0, 1)).toBeCloseTo(1, 4);
    expect(ctx.physics.groundHeight(5, 0, 3)).toBeCloseTo(0, 4);
    expect(ctx.physics.groundHeight(0, 5, 10)).toBeCloseTo(0, 4);
    expect(ctx.physics.groundHeight(-8, 0, 10)).toBeCloseTo(1, 3);
    expect(ctx.physics.groundHeight(100, 0, 10)).toBeNull();
    const cast = ctx.physics.shapeCast({ kind: 'sphere', radius: 0.5 }, { x: 0, y: 5, z: 0 }, DOWN, 50, LAYERS_SOLID);
    expect(cast?.distance).toBeCloseTo(4.5, 3);
    expect(cast?.point.y).toBeCloseTo(0, 3);
  });

  it('finds hero capsules on Layer.Hero, honours ignore, and drops dead heroes', async () => {
    const sim = await arena(null, 2);
    const { ctx } = sim;
    const [a, b] = ctx.store.list('hero');
    if (!a || !b) throw new Error('heroes missing');
    // The hit capsule runs from the feet to the bottom of the head (the head is a separate hitbox): at half that
    // height it is as wide as the hero's radius, whatever the bird's body plan.
    const body = HEROES[a.hero.heroId].def.body;
    const from = { x: a.pos.x, y: (body.head.centre.up - body.head.radius) / 2, z: a.pos.z - 5 };
    const hit = ctx.physics.raycast(from, { x: 0, y: 0, z: 1 }, 10, Layer.Hero);
    expect(hit?.entity).toBe(a.id);
    expect(hit?.distance).toBeCloseTo(5 - body.radius, 3);
    expect(ctx.physics.raycast(from, { x: 0, y: 0, z: 1 }, 10, Layer.Hero, a.id)).toBeNull();
    const out: EntityId[] = [];
    expect(ctx.physics.overlap({ kind: 'sphere', radius: 1 }, { x: b.pos.x, y: 1, z: b.pos.z }, Layer.Hero, out)).toEqual([b.id]);
    expect(ctx.physics.overlap({ kind: 'box', halfExtents: { x: 40, y: 2, z: 40 }, yaw: 0.3 }, { x: 0, y: 1, z: 0 }, Layer.Hero, out))
      .toEqual([a.id, b.id]);
    a.health.dead = true;
    sim.step();
    expect(ctx.physics.raycast(from, { x: 0, y: 0, z: 1 }, 10, Layer.Hero)).toBeNull();
  });

  it('gives structures a collider on spawn and removes it on despawn', async () => {
    const sim = await arena();
    const { ctx } = sim;
    const id = spawnStructure(ctx, { x: 20, y: 0, z: 20 }, 2, 8);
    const hit = ctx.physics.raycast({ x: 10, y: 4, z: 20 }, { x: 1, y: 0, z: 0 }, 50, LAYERS_SOLID);
    expect(hit?.entity).toBe(id);
    expect(hit?.distance).toBeCloseTo(8, 3);
    expect(ctx.physics.raycast({ x: 10, y: 4, z: 20 }, { x: 1, y: 0, z: 0 }, 50, Layer.World)).toBeNull();
    expect(ctx.physics.raycast({ x: 10, y: 4, z: 20 }, { x: 1, y: 0, z: 0 }, 50, LAYERS_SOLID, id)).toBeNull();
    expect(ctx.physics.groundHeight(20, 20, 20)).toBeCloseTo(8, 3);
    const out: EntityId[] = [];
    expect(ctx.physics.overlap({ kind: 'capsule', radius: 0.5, halfHeight: 1 }, { x: 22, y: 1, z: 20 }, Layer.Structure, out)).toEqual([id]);
    ctx.store.despawn(id);
    sim.step();
    expect(ctx.physics.raycast({ x: 10, y: 4, z: 20 }, { x: 1, y: 0, z: 0 }, 50, LAYERS_SOLID)).toBeNull();
    expect(ctx.physics.overlap({ kind: 'sphere', radius: 3 }, { x: 20, y: 1, z: 20 }, LAYERS_SOLID, out)).toEqual([]);
  });

  it('moves units cheaply over the ground: up the ramp, no controller', async () => {
    const { ctx } = await arena();
    const id = spawnUnit(ctx, { x: -8, y: 0, z: -6 });
    const unit = ctx.store.get(id);
    if (!unit) throw new Error('unit missing');
    const out = { pos: { x: 0, y: 0, z: 0 }, grounded: false, wall: null };
    const originalPos = out.pos;
    for (let i = 0; i < 60; i++) {
      const m = ctx.physics.moveCharacter(id, { x: 0, y: -0.1, z: 0.1 }, out);
      expect(m).toBe(out);
      expect(m.pos).toBe(originalPos);
      Object.assign(unit.pos, m.pos);
      expect(m.grounded).toBe(true);
    }
    // Ramp: 6 m long, rises 2 m from local −z (z −3) to +z (z 3); the unit is at z 0 → height 1.
    expect(unit.pos.z).toBeCloseTo(0, 6);
    expect(unit.pos.y).toBeCloseTo(1, 1);
    expect(ctx.physics.moveCharacter(id, { x: 0, y: 0, z: 0 }).wall).toBeNull();
  });

  // The ring's seed-4 stall (map/integrate 1362fa17e60cf1d9): a Scrapper met the stone block under a Dusk ramp, whose
  // column still held the +10 grass buried under it, and walked on inside the base block at its old height.
  it('a unit pushed at a wall taller than stepUp stops or slides at it, never inside it, and still climbs a low step', async () => {
    const floor = { shape: 'box', centre: { x: 0, y: -0.5, z: 0 }, size: { x: 44, y: 1, z: 44 }, yaw: 0, material: 'ground', solid: true } as const;
    // A block x 2 to 6 from y −5 to 7: the floor's top runs on under it. A 0.3 m step at z −8 to −6. A ramp x −16 to −8,
    // z 8 to 12, rising 0 to 4 m eastward: rays meet only its hollow twin, so its inside must still count as solid.
    const block = { ...floor, centre: { x: 4, y: 1, z: 0 }, size: { x: 4, y: 12, z: 30 }, material: 'stone' } as const;
    const step = { ...floor, centre: { x: -4, y: 0.15, z: -7 }, size: { x: 4, y: 0.3, z: 2 }, material: 'stone' } as const;
    const wedge = ramp(-16, -8, 8, 12, 0, 4, 'e', 'stone');
    const { ctx } = await arena({ ...ARENA, bounds: { min: { x: -22, y: -10, z: -22 }, max: { x: 22, y: 20, z: 22 } }, killY: -10, prims: [floor, block, step, wedge] });
    const inside = (p: Vec3): boolean => (p.x > 2 && p.x < 6 && p.y < 7 && Math.abs(p.z) < 15)
      || (p.x > -16 && p.x < -8 && p.z > 8 && p.z < 12 && p.y < ((p.x + 16) / 8) * 4 - 0.01);
    const push = (id: EntityId, d: Vec3, ticks: number): { wall: boolean } => {
      const u = ctx.store.get(id)!;
      let wall = false;
      for (let i = 0; i < ticks; i++) {
        const m = ctx.physics.moveCharacter(id, d);
        Object.assign(u.pos, m.pos);
        wall ||= m.wall !== null;
        expect(inside(u.pos), `inside a solid at (${u.pos.x}, ${u.pos.y}, ${u.pos.z})`).toBe(false);
      }
      return { wall };
    };
    const head = spawnUnit(ctx, { x: -2, y: 0, z: 0 });
    expect(push(head, { x: 0.1, y: -0.1, z: 0 }, 60).wall, 'met the wall').toBe(true);
    expect(ctx.store.get(head)!.pos.x, 'stopped at its face').toBeLessThan(2);
    expect(ctx.store.get(head)!.pos.y).toBeCloseTo(0, 6);
    const slant = spawnUnit(ctx, { x: 1, y: 0, z: 0 });
    push(slant, { x: 0.1, y: -0.1, z: 0.1 }, 30);
    expect(ctx.store.get(slant)!.pos.z, 'slid along it').toBeGreaterThan(2.5);
    const climber = spawnUnit(ctx, { x: -4, y: 0, z: -10 });
    push(climber, { x: 0, y: -0.1, z: 0.1 }, 30);
    expect(ctx.store.get(climber)!.pos.y, 'up the 0.3 m step').toBeCloseTo(0.3, 4);
    const side = spawnUnit(ctx, { x: -10, y: 0, z: 6 });
    expect(push(side, { x: 0, y: -0.1, z: 0.1 }, 40).wall, "met the ramp's side").toBe(true);
    expect(ctx.store.get(side)!.pos.z).toBeLessThan(8);
  });
});

describe('Rapier safety (D-PHYS-008)', () => {
  // The seed 11 crash (Bot AI's 60ec382, tick 66,531): a vision ray grazing the Hollow's east ramp panicked inside
  // Rapier 0.21's convex-hull ray cast ("unreachable"), and every later call threw "memory access out of bounds".
  const hollowRamp = ramp(6, 22, -2, 2, -10, 0, 'e', 'stone');
  /** The Hollow's floor and east ramp alone. */
  const hollow: MapData = {
    ...ARENA,
    bounds: { min: { x: -40, y: -20, z: -40 }, max: { x: 40, y: 40, z: 40 } },
    killY: -20,
    prims: [{ shape: 'box', centre: { x: 0, y: -10.5, z: 0 }, size: { x: 44, y: 1, z: 44 }, yaw: 0, material: 'ground', solid: true }, hollowRamp],
  };
  const origin = { x: -2.688225817948073, y: -7.8499677912650085, z: -9.552520992958392 };
  const dir = { x: 0.6644915298364593, y: -0.04554623928583825, z: 0.745906526893631 };

  it("the crash's ray over the Hollow ramp is answered by the ramp's mesh twin: no panic, no hit", async () => {
    const { ctx } = await arena(hollow);
    expect(ctx.physics.raycast(origin, dir, 30.187650784935006, LAYERS_SOLID | Layer.Sight)).toBeNull();
    // The twin answers rays as the wedge: straight down onto the slope's middle (x 14: 5 m up the 10 m rise).
    const hit = ctx.physics.raycast({ x: 14, y: 5, z: 0 }, DOWN, 20, LAYERS_SOLID);
    expect(hit?.point.y).toBeCloseTo(-5, 4);
    expect(hit?.normal.y).toBeCloseTo(16 / Math.hypot(16, 10), 4);
    expect(ctx.physics.groundHeight(14, 0, 5)).toBeCloseTo(-5, 4);
  });

  it('heroes still move on the ramp itself (the hull), and units on its cached ground (the twin)', async () => {
    const { ctx } = await arena(hollow);
    const id = spawnUnit(ctx, { x: 14, y: -4, z: 0 });
    // Unit ground is cast at the 0.25 m cell's centre (x 14.125: 4.92 m up).
    expect(ctx.physics.moveCharacter(id, { x: 0, y: -2, z: 0 }).pos.y).toBeCloseTo(-10 + (10 * 8.125) / 16, 3);
    const hero = ctx.store.list('hero')[0]!;
    hero.pos = { x: 18, y: -2, z: 0 };
    const r = ctx.physics.moveCharacter(hero.id, { x: 0, y: -1, z: 0 });
    expect(r.grounded).toBe(true);
    // On the 32° slope the capsule's round foot rests a few cm above the surface below its centre.
    expect(Math.abs(r.pos.y + 2.5)).toBeLessThan(0.1);
  });

  it('a Rapier panic fails loudly once, with the call, its arguments and the tick; every later call names it', async () => {
    const { ctx } = await arena(hollow);
    const panic = Object.assign(new Error('unreachable'), { name: 'RuntimeError' });
    const cast = vi.spyOn(RAPIER.World.prototype, 'castRayAndGetNormal').mockImplementationOnce(() => {
      throw panic;
    });
    try {
      expect(() => ctx.physics.raycast(origin, dir, 30, LAYERS_SOLID)).toThrow(
        /^physics: Rapier panicked in raycast at tick -?\d+ with \[\{"x":-2\.68.*: unreachable$/,
      );
      expect(() => ctx.physics.groundHeight(14, 0, 5)).toThrow(/^physics: Rapier is unusable after its panic in raycast at tick/);
    } finally {
      cast.mockRestore();
    }
  });
});
