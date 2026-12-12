/* eslint-disable @typescript-eslint/no-magic-numbers -- authored anatomy: the numbers are the sculpture */
/**
 * Thicket creatures (GDD §7.8, style guide §8.8; D-ART-014): beetles, weasels, rats, toads, badgers and their cubs, on
 * the implicit-body pipeline with the birds' finish (smooth forms, eyes with catchlights, painted gradients, fur and
 * scale surfaces), in neutral earthy palettes with no flock colour. Each family has one tell that glows while it
 * fights (a per-instance state glow): the beetle's wing-case seam, the weasel's and rat's eyes, the toad's throat,
 * the badger's claws. Instanced per family at two levels of detail (≤ 1,200 triangles to 30 m, ≤ 400 beyond).
 */
import { CylinderGeometry, SphereGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { CARD, TILE } from './feathers';
import { mix, Sculpt, shade } from './sculpt';
import type { Finish, V3 } from './sculpt';
import { Field } from './sdf';
import { paintSkin } from './skin';
import type { RegionStyle } from './skin';
import { WORLD_BODIES } from './world-bodies';
import type { WorldBody } from './world-bodies';
import { glowEye, STATE_GLOW, StaticMesh } from './world-mesh';
import { worldSkin } from './world-skins';

export type CreatureType = 'beetle' | 'weasel' | 'rat' | 'toad' | 'badger' | 'cub';
export const CREATURE_TYPES: readonly CreatureType[] = ['beetle', 'weasel', 'rat', 'toad', 'badger', 'cub'];
/** Distances each level starts at (style guide §11.3). */
export const CREATURE_LOD = [0, 30] as const;
/** The sizes the models are built at (GDD §7.8, sim CREATURES radius). */
export const CREATURE_RADIUS: Readonly<Record<CreatureType, number>> = { beetle: 0.5, weasel: 0.45, rat: 0.3, toad: 0.6, badger: 0.9, cub: 0.5 };

const STATE = (k: number): number => STATE_GLOW + k;
const FUR = (size: number, gloss = 0.08): Finish => ({ tile: TILE.wood, size, gloss });
const TELL = { beetle: 0xffb040, weasel: 0xffb848, rat: 0xc8e05a, toad: 0xf0d860, badger: 0xffa040 } as const;

/** Paint a world skin's level and add it under the sculpt's parts. */
function build(name: WorldBody, lod: 0 | 1, style: Readonly<Record<string, RegionStyle>>, k: Sculpt): BufferGeometry {
  const sm = new StaticMesh();
  const level = worldSkin(name)[lod];
  if (level) sm.skin(paintSkin(level, new Field(WORLD_BODIES[name]()).regions, style));
  sm.sculpt(k);
  return sm.build();
}

/** A tapered segment from a to b (radii ra → rb). */
function seg3(k: Sculpt, pts: readonly V3[], r: readonly number[], paint: number, finish: Finish, seg: number): void {
  k.loft(pts.map((c, i) => ({ c, w: r[i] ?? 0.01, up: r[i] ?? 0.01 })), { seg, paint, finish, ref: [0, 0, 1] });
}

function beetle(lod: 0 | 1): BufferGeometry {
  const k = new Sculpt();
  const shell: Finish = { gloss: 0.8, iri: 0.35 };
  const leg = 0x1a120c;
  for (const s of [1, -1] as const) {
    // Antler mandibles: a curved beam with an inner tine and a dark tip.
    seg3(k, [[s * 0.06, 0.31, 0.5], [s * 0.15, 0.34, 0.66], [s * 0.1, 0.35, 0.8], [s * 0.03, 0.34, 0.86]], [0.032, 0.024, 0.015, 0.004], 0x3a2214, { gloss: 0.7 }, lod === 0 ? 6 : 4);
    if (lod === 0) {
      seg3(k, [[s * 0.135, 0.34, 0.64], [s * 0.08, 0.36, 0.68], [s * 0.05, 0.37, 0.67]], [0.012, 0.007, 0.002], 0x2a160c, { gloss: 0.7 }, 4);
      seg3(k, [[s * 0.12, 0.36, 0.5], [s * 0.18, 0.43, 0.58], [s * 0.21, 0.46, 0.64]], [0.006, 0.005, 0.004], leg, { gloss: 0.5 }, 3);
      k.mesh(new SphereGeometry(0.016, 5, 3), { at: [s * 0.215, 0.465, 0.65], scale: [1, 0.7, 1.4], paint: leg, finish: { gloss: 0.5 } });
    }
    // Six jointed legs, feet on the ground.
    for (const [z, out] of [[0.24, 0.1], [0.02, -0.05], [-0.22, -0.25]] as const) {
      const hip: V3 = [s * 0.2, 0.24, z];
      const knee: V3 = [s * 0.38, 0.32, z + out * 0.5];
      const foot: V3 = [s * 0.48, 0.0, z + out];
      if (lod === 0) {
        seg3(k, [hip, knee], [0.022, 0.018], leg, { gloss: 0.6 }, 5);
        seg3(k, [knee, [s * 0.44, 0.15, z + out * 0.8], foot], [0.016, 0.012, 0.006], leg, { gloss: 0.6 }, 5);
      } else {
        seg3(k, [hip, knee, foot], [0.02, 0.016, 0.006], leg, { gloss: 0.6 }, 3);
      }
    }
  }
  // The wing-case seam: dark until it fights, then it glows (the beetle's tell).
  k.loft([0.16, 0.0, -0.2, -0.4, -0.55].map((z) => ({ c: [0, 0.5 + 0.035 * Math.cos((z + 0.2) * 3.5), z] as V3, w: 0.012, up: 0.008 })), { seg: lod === 0 ? 5 : 3, paint: 0x7a3e10, finish: { glow: STATE(2.6), gloss: 0.5 } });
  return build('beetle', lod, {
    shell: { paint: (p) => mix(0x3a2418, 0x5a3420, Math.max(0, p.y - 0.4) * 4), finish: shell }, pronotum: { paint: 0x24180f, finish: shell },
    head: { paint: 0x1e140c, finish: shell }, under: { paint: 0x140e0a, finish: { gloss: 0.4 } }, eye: { paint: 0x0a0806, finish: { gloss: 1 } },
  }, k);
}

function weasel(lod: 0 | 1): BufferGeometry {
  const k = new Sculpt();
  for (const s of [1, -1] as const) {
    glowEye(k, [s * 0.052, 0.49, 0.565], [s * 0.6, 0.05, 0.8], 0.02, TELL.weasel, STATE(2.2), lod === 0 ? 7 : 4);
    if (lod === 0) for (const dy of [-0.008, 0.008]) k.card({ at: [s * 0.03, 0.445 + dy, 0.66], dir: [s * 1, dy * 4, 0.25], face: [0, 1, 0], len: 0.09, wid: 0.004, cell: CARD.hair, root: 0xd8ccb8, tip: 0xf0e8dc, segs: 2 });
  }
  return build('weasel', lod, {
    fur: { paint: 0x8b5a2b, finish: FUR(0.025) }, belly: { paint: 0xead8ac, finish: FUR(0.02) }, dark: { paint: 0x5a3a1e, finish: FUR(0.02) },
    tip: { paint: 0x2a1e16, finish: FUR(0.025) }, muzzle: { paint: 0xa87848, finish: FUR(0.015) }, nose: { paint: 0x1a1210, finish: { gloss: 0.8 } }, ear: { paint: 0x6e4626 },
  }, k);
}

function rat(lod: 0 | 1): BufferGeometry {
  const k = new Sculpt();
  for (const s of [1, -1] as const) {
    glowEye(k, [s * 0.043, 0.236, 0.302], [s * 0.6, 0.1, 0.8], 0.016, TELL.rat, STATE(2.2), lod === 0 ? 7 : 4);
    if (lod === 0) for (const dy of [-0.006, 0.006]) k.card({ at: [s * 0.02, 0.185 + dy, 0.39], dir: [s * 1, dy * 5, 0.3], face: [0, 1, 0], len: 0.08, wid: 0.003, cell: CARD.hair, root: 0xc8bca8, tip: 0xe8e0d4, segs: 2 });
  }
  // The long scaly tail, curving out behind and resting on the ground.
  const tail: V3[] = [[0, 0.12, -0.28], [0.05, 0.05, -0.42], [0.12, 0.02, -0.58], [0.1, 0.015, -0.74], [0.02, 0.012, -0.86]];
  k.loft(tail.map((c, i) => ({ c, w: 0.028 - 0.005 * i, up: 0.028 - 0.005 * i })), { n: lod === 0 ? 10 : 5, seg: lod === 0 ? 6 : 4, paint: (t) => mix(0xc89090, 0xb88080, t), finish: { tile: TILE.rings, size: 0.03, gloss: 0.3 } });
  return build('rat', lod, {
    fur: { paint: 0x6e625a, finish: FUR(0.02) }, belly: { paint: 0xa89a88, finish: FUR(0.018) }, skin: { paint: 0xd8a0a0, finish: { gloss: 0.3 } },
    ear: { paint: 0xd09898, finish: { gloss: 0.2 } }, nose: { paint: 0xe0a0a0, finish: { gloss: 0.7 } },
  }, k);
}

function toad(lod: 0 | 1): BufferGeometry {
  const k = new Sculpt();
  for (const s of [1, -1] as const) {
    // Golden bulging eyes with a slot pupil.
    const at: V3 = [s * 0.235, 0.68, 0.36];
    k.mesh(new SphereGeometry(0.07, lod === 0 ? 10 : 5, lod === 0 ? 7 : 4), { at, paint: (p) => (Math.abs(p.y) < 0.012 && p.z > 0.03 ? 0x080604 : mix(0xd4a030, 0x8a5a10, Math.max(0, -p.y * 10))), finish: { gloss: 1 } });
    if (lod === 0) k.mesh(new SphereGeometry(0.012, 4, 3), { at: [at[0] + s * 0.01, at[1] + 0.035, at[2] + 0.055], paint: 0xffffff, finish: { glow: 0.85, gloss: 1 } });
  }
  return build('toad', lod, {
    skin: { paint: (p) => mix(0x6b6a3a, 0x4e5a2c, Math.max(0, Math.sin(p.x * 17) * Math.sin(p.z * 13 + p.y * 7))), finish: { tile: TILE.mottle, size: 0.12, gloss: 0.35 } },
    belly: { paint: 0xc8b888, finish: { gloss: 0.3 } }, throat: { paint: TELL.toad, finish: { glow: STATE(1.8), gloss: 0.5 } },
    gland: { paint: 0x7a6a3a, finish: { tile: TILE.mottle, size: 0.06, gloss: 0.4 } }, wart: { paint: 0x5a4a2a, finish: { gloss: 0.3 } },
  }, k);
}

function badger(lod: 0 | 1, cub: boolean): BufferGeometry {
  const k = new Sculpt();
  const s0 = cub ? 0.56 : 1;
  const eyeAt = (s: number): V3 => (cub ? [s * 0.095 * 1.3 * s0, (0.66 * 1.3 - 0.2) * s0, (0.84 * 1.3 - 0.28) * s0] : [s * 0.095, 0.66, 0.84]);
  for (const s of [1, -1] as const) {
    glowEye(k, eyeAt(s), [s * 0.5, 0.05, 0.86], cub ? 0.03 : 0.03, 0x2a1a10, 0, lod === 0 ? 7 : 4);
    // Digging claws on the forepaws: the badger's tell glows when it fights.
    if (lod === 0 && !cub) for (let c = 0; c < 3; c++) {
      const x = s * (0.24 + (c - 1) * 0.04);
      k.mesh(new CylinderGeometry(0, 0.018, 0.1, 4).rotateX(Math.PI / 2 + 0.5), { at: [x, 0.03, 0.73], paint: 0x8a6a40, finish: { glow: STATE(2.2), gloss: 0.7 } });
    }
  }
  const lighten = (hex: number): number => (cub ? mix(hex, 0xffffff, 0.12) : hex);
  return build(cub ? 'cub' : 'badger', lod, {
    back: { paint: (p) => lighten(mix(0x8a8a86, 0xa8a8a2, Math.max(0, Math.sin(p.x * 40 + p.z * 9)) * 0.5)), finish: FUR(cub ? 0.022 : 0.035, 0.1) },
    dark: { paint: lighten(0x2a2622), finish: FUR(0.03) }, face: { paint: 0xe8e4da, finish: FUR(0.02) }, stripe: { paint: 0x1e1c1a, finish: FUR(0.02) },
    nose: { paint: 0x2a2a2a, finish: { gloss: 0.8 } }, ear: { paint: shade(0x2a2622, 1.2), finish: FUR(0.015) },
  }, k);
}

/** A creature family's levels of detail, finest first, in the model frame (feet at 0, facing +z). */
export function creatureLevels(type: CreatureType): BufferGeometry[] {
  return ([0, 1] as const).map((lod) => {
    switch (type) {
      case 'beetle': return beetle(lod);
      case 'weasel': return weasel(lod);
      case 'rat': return rat(lod);
      case 'toad': return toad(lod);
      case 'badger': return badger(lod, false);
      case 'cub': return badger(lod, true);
    }
  });
}
