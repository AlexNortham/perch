import { describe, expect, it } from 'vitest';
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
