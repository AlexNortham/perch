import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import type { EntityView } from '../../sim/core/contracts';
import type { Frame } from '../app/contracts';
import { Bound } from './bound';
import type { Source } from './bound';
import { createDraw, Transients } from './fx';
import { signatureOf } from './signatures';
import { HERO_IDS } from '../../sim/core/contracts';
import { HEROES } from '../../sim/heroes/registry';
import { dimHex, resolveEmit, resolveModel, SPEC_BATCHES, SPECS } from './abilities';
import { EMITTERS } from './data/emitters';

const ids = new Set(HERO_IDS.flatMap((h) => HEROES[h].def.abilities.map((a) => a.id)));
const palette = { core: 0xffffff, glow: 0x336699, accent: 0xff8800 };

describe('ability spec API (docs/vfx-abilities.md)', () => {
  it('only specs real abilities, each in one batch', () => {
    const seen = new Set<string>();
    for (const batch of SPEC_BATCHES) {
      for (const id of Object.keys(batch)) {
        expect(ids.has(id), `${id} is no bird's ability`).toBe(true);
        expect(seen.has(id), `${id} is in two batches`).toBe(false);
        seen.add(id);
      }
    }
    expect(Object.keys(SPECS).length).toBe(seen.size);
  });

  it('resolves an emit: inks by role or hex, sizes and lives scaled, reach clamped', () => {
    const ring = resolveEmit({ fx: 'ring', at: 'point', size: 2, life: 0.5 }, palette, 0);
    const base = EMITTERS.ring[0];
    expect(ring.axis).toBe('up');
    expect(ring.parts[0]?.colour).toBe(palette.glow);
    expect(ring.parts[0]?.s1).toBeCloseTo(base.s1 * 2);
    expect(ring.parts[0]?.life).toBeCloseTo(base.life * 0.5);
    expect(resolveEmit({ fx: 'flash', at: 'caster' }, palette, 0).parts[0]?.colour).toBe(palette.core);
    expect(resolveEmit({ fx: 'ring', at: 'feet', ink: 0x123456 }, palette, 0).parts[0]?.colour).toBe(0x123456);
    const far = resolveEmit({ fx: 'ring', at: 'feet', reach: true }, palette, 100).parts[0]?.s1 ?? 0;
    expect(far).toBeCloseTo(base.s1 * 1.6);
  });

  it('resolves a model\'s inks and keeps its trail unless told not to', () => {
    const m = resolveModel({ pieces: [{ shape: 'cone', size: [0.1, 0.1, 0.4], ink: 'accent' }, { shape: 'sphere', size: [0.1, 0.1, 0.1] }] }, palette);
    expect(m.trail).toBe(true);
    expect(m.pieces.map((p) => p.colour)).toEqual([palette.accent, palette.glow]);
    expect(resolveModel({ pieces: [], trail: false }, palette).trail).toBe(false);
    expect(dimHex(0x808080, 0.5)).toBe(0x404040);
  });
});

describe('batch 1 (Shrike, Albatross, Kingfisher, Lyrebird, Owl, Pelican, Secretarybird, Starling)', () => {
  const birds = ['shrike', 'albatross', 'kingfisher', 'lyrebird', 'owl', 'pelican', 'secretarybird', 'starling'] as const;

  it('writes a spec for every ability of its eight birds, and a model for each projectile and summon', () => {
    for (const h of birds) {
      for (const a of HEROES[h].def.abilities) {
        const sig = signatureOf(a.id);
        expect(sig?.bespoke, a.id).toBe(true);
        const json = JSON.stringify(a.effects);
        if (json.includes('"kind":"projectile"')) expect(sig?.projectile, `${a.id} projectile`).toBeDefined();
        if (/"summon":"(trap|wall|turret)"/.test(json)) expect(sig?.summon, `${a.id} summon`).toBeDefined();
      }
    }
  });

  const view = (entities: EntityView[]) => ({ entities, seconds: 1, localHero: null }) as unknown as Frame['curr'];
  const drawOnce = (e: EntityView, frames = 1): { drawn: number; spawned: number } => {
    const draw = createDraw(new Group());
    const fx = new Transients();
    const bound = new Bound(draw, fx);
    const src: Source = { entity: () => e, entities: [e], statusBits: new Map(), barriers: new Set(), localTeam: 'dawn', now: null, podBorn: null, timeScale: 1 };
    for (let i = 0; i < frames; i++) {
      for (const l of Object.values(draw.layers)) l.reset();
      bound.frame({ prev: view([e]), curr: view([e]), alpha: 1, dt: 0.1 }, src);
    }
    return { drawn: Object.values(draw.layers).reduce((n, l) => n + l.n, 0), spawned: fx.liveCount };
  };
  const base = (kind: EntityView['kind'], type: string): EntityView => ({
    id: 5, kind, team: 'dawn', type, pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 30 }, yaw: 0, pitch: 0, radius: 0.3, hp: 1, maxHp: 1,
    shield: 0, flags: 0, mode: null, seenBy: 3,
  });

  it('draws an ability projectile with its own model, a summon with its construct and lives inside its areas', () => {
    const bolt = { ...base('projectile', ''), projectile: { owner: 1, source: 'ability', ability: 'shrike.impalingBolt', expiresAt: 99 } } as EntityView;
    const pieces = signatureOf('shrike.impalingBolt')?.projectile?.pieces.length ?? 0;
    expect(drawOnce(bolt).drawn).toBeGreaterThanOrEqual(pieces);
    const trap = { ...base('unit', 'trap'), vel: { x: 0, y: 0, z: 0 } };
    expect(drawOnce(trap).drawn).toBeGreaterThanOrEqual(signatureOf('shrike.thornLarder')?.summon?.pieces.length ?? 99);
    const patch = { ...base('area', 'cylinder'), radius: 5, area: { owner: 1, ability: 'shrike.briarPatch', shape: 'cylinder', expiresAt: 99 } } as EntityView;
    expect(drawOnce(patch, 4).spawned).toBeGreaterThan(0);
    const plain = { ...patch, area: { owner: 1, ability: 'hornbill.mudSeal', shape: 'cylinder', expiresAt: 99 } } as EntityView;
    expect(drawOnce(plain, 4).spawned).toBe(0);
  });
});
