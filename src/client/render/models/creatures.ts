/* eslint-disable @typescript-eslint/no-magic-numbers -- authored anatomy: the numbers are the sculpture */
/**
 * Thicket creatures (GDD §7.8, style guide §8.8; D-ART-015): beetles, weasels, rats, toads, badgers and their cubs, on
 * the implicit-body pipeline with the birds' finish (smooth forms, eyes with catchlights, painted gradients, fur and
 * scale surfaces), in neutral earthy palettes with no flock colour. Each family has one tell that glows while it
 * fights (a per-instance state glow): the beetle's wing-case seam, the weasel's and rat's eyes, the toad's throat,
 * the badger's claws. Instanced per family at two levels of detail (≤ 1,200 triangles to 30 m, ≤ 400 beyond).
 */
import { CylinderGeometry, DodecahedronGeometry, Matrix4, SphereGeometry, TorusGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { beak, foot } from './anatomy';
import { CARD, TILE } from './feathers';
import { mix, Sculpt, shade } from './sculpt';
import type { Finish, V3 } from './sculpt';
import { Field } from './sdf';
import { paintSkin } from './skin';
import type { RegionStyle } from './skin';
import { WORLD_BODIES } from './world-bodies';
import type { WorldBody } from './world-bodies';
import { detail } from './sculpted';
import type { Detail, Level } from './sculpted';
import { featherFan, featherWing, glowEye, STATE_GLOW, StaticMesh } from './world-mesh';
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
    back: { paint: (p) => lighten(mix(0x5e5c58, 0x9a9890, Math.max(0, Math.sin(p.x * 40 + p.z * 9)) * 0.55)), finish: FUR(cub ? 0.022 : 0.035, 0.1) },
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

// ---------------------------------------------------------------------------------------------------------------
// The Roc (GDD §7.12): a 9 m giant raptor with flame-tipped wings, asleep in the Hollow until 20:00. Built in its
// bodies' unit frames and scaled by ROC_SCALE; the head and each wing are separate pieces so the rig can tuck the head
// to sleep, lunge on a rake and beat the wings on a Gale Flap. Embers glow #FF7A2E (style guide §7.6, the Hollow).

export const ROC_SCALE = 6.8;
export const EMBER_HEX = 0xff7a2e;
/** Where the neck and the wings hang from the body (unit frame, left side; the right mirrors it). */
export const ROC_PIVOT = { neck: [0, 0.95, 0.16] as V3, shoulder: [0.22, 0.88, -0.08] as V3 } as const;
export const ROC_LOD = [0, 50, 110] as const;

const ROC_FEATHER: Finish = { tile: TILE.scales, size: 0.035, gloss: 0.2 };

/** The Roc's body at a level (0–2): body, thighs, shins, talons and a flame-tipped tail. */
export function rocBody(lod: 0 | 1 | 2): BufferGeometry {
  const k = new Sculpt();
  const d = detailOf(lod);
  const feet: [Sculpt, V3][] = [];
  for (const s of [1, -1] as const) {
    seg3(k, [[s * 0.14, 0.17, 0.1], [s * 0.14, 0.07, 0.12]], [0.045, 0.04], 0xc8a040, { tile: TILE.rings, size: 0.025, gloss: 0.4 }, lod === 0 ? 8 : 5);
    if (lod < 2) {
      const f = new Sculpt();
      foot(f, 0.065, { skin: 0xc8a040, claw: 0x1e1a16, thick: 0.042, clawLen: 0.1, toes: [{ yaw: -0.5, len: 0.19 }, { yaw: 0, len: 0.22 }, { yaw: 0.5, len: 0.19 }, { yaw: Math.PI, len: 0.11 }] }, d, s);
      feet.push([f, [s * 0.14, 0.065, 0.13]]);
    }
  }
  featherFan(k, [0, 0.36, -0.32], [0, -0.45, -1], [0, 0.9, -0.42], { n: lod === 2 ? 6 : 11, len: 0.5, wid: 0.1, spread: 0.85, root: 0x3a2618, tip: EMBER_HEX, rows: d.rows, finish: { glow: STATE(1.4), gloss: 0.2 } });
  const sm = new StaticMesh();
  const level = worldSkin('roc')[lod];
  const regions = new Field(WORLD_BODIES.roc()).regions;
  if (level) sm.skin(paintSkin(level, regions, {
    back: { paint: (p) => mix(0x3e2a1c, 0x5a3e24, Math.max(0, p.y - 0.7) * 2), finish: ROC_FEATHER },
    breast: { paint: (p) => mix(0x6a4a30, 0x8a6440, Math.max(0, Math.sin(p.x * 70) * Math.sin(p.y * 20)) * 0.6), finish: ROC_FEATHER },
    thigh: { paint: 0x5a3e28, finish: { ...ROC_FEATHER, tile: TILE.wood, size: 0.02 } },
    neck: { paint: 0x8a6a3a, finish: ROC_FEATHER },
  }), unitScale());
  sm.sculpt(k, unitScale());
  for (const [f, at] of feet) sm.sculpt(f, unitScale().multiply(new Matrix4().makeTranslation(at[0], at[1], at[2])));
  return sm.build();
}
const unitScale = (): Matrix4 => new Matrix4().makeScale(ROC_SCALE, ROC_SCALE, ROC_SCALE);
const detailOf = (lod: 0 | 1 | 2): Detail => detail(lod as Level);

/** The Roc's neck and head (pivot at the neck's base, at 0): a hooked bill, ember eyes and a flame crest. */
export function rocHead(lod: 0 | 1 | 2): BufferGeometry {
  const k = new Sculpt();
  const d = detailOf(lod);
  beak(k, { at: [0, 0.232, 0.27], len: 0.15, w: 0.046, up: 0.056, dn: 0.03, curve: 0.05, hook: 0.045, base: 0xd8b040, tip: 0x2a2420 }, d);
  for (const s of [1, -1] as const) glowEye(k, [s * 0.06, 0.261, 0.222], [s * 0.6, 0, 0.8], 0.03, EMBER_HEX, STATE(2.2), lod === 0 ? 12 : 6);
  for (let i = 0; i < (lod === 2 ? 4 : 8); i++) {
    const a = (i / 7 - 0.5) * 1.3;
    k.card({ at: [Math.sin(a) * 0.06, 0.32, 0.1 - Math.abs(a) * 0.04], dir: [Math.sin(a) * 0.6, 0.7, -1], face: [0, 1, 0.3], len: 0.26 + 0.06 * Math.cos(a * 2), wid: 0.075, cell: CARD.ragged, root: 0x8a6a3a, tip: EMBER_HEX, curl: -0.3, segs: d.rows, finish: { glow: STATE(1.6) } });
  }
  const sm = new StaticMesh();
  const level = worldSkin('rocHead')[lod];
  if (level) sm.skin(paintSkin(level, new Field(WORLD_BODIES.rocHead()).regions, {
    neck: { paint: 0x8a6a3a, finish: ROC_FEATHER }, crown: { paint: 0x9a7640, finish: ROC_FEATHER }, nape: { paint: 0xa8823e, finish: ROC_FEATHER },
    face: { paint: 0x6a4a2e }, cheek: { paint: 0x7a5636, finish: ROC_FEATHER }, brow: { paint: 0x3a2618, finish: ROC_FEATHER },
    throat: { paint: 0x8a6a40, finish: ROC_FEATHER }, bill: { paint: 0xd8b040, finish: { gloss: 0.6 } }, socket: { paint: 0x1a1210 },
  }), unitScale());
  sm.sculpt(k, unitScale());
  return sm.build();
}

/** One wing (shoulder at 0), folded along the flank or spread for a Gale Flap; its primaries burn at the tips. */
export function rocWing(side: 1 | -1, spread: boolean, lod: 0 | 1 | 2): BufferGeometry {
  const k = new Sculpt();
  const d = detailOf(lod);
  featherWing(k, {
    side, shoulder: [0, 0, 0], span: spread ? 1.15 : 0.85, chord: 0.5, raise: spread ? 0.3 : -0.75, sweep: spread ? 0.05 : 0.95, open: spread ? 1 : 0.1, roll: spread ? 0.25 : 1.45,
    root: 0x4a3222, tip: 0x7a5636, covert: 0x6a4a30, finish: { gloss: 0.2 }, flame: { hex: EMBER_HEX, glow: 1.8 }, rows: d.rows,
    primaries: lod === 2 ? 5 : 9, secondaries: lod === 2 ? 5 : 10,
  });
  return new StaticMesh().sculpt(k, unitScale()).build();
}

/** A Phoenix Ember (GDD §7.12): a curled flame feather round a glowing core, with sparks. Centred, about 1 m tall. */
export function emberGeometry(): BufferGeometry {
  const k = new Sculpt();
  k.mesh(new SphereGeometry(0.2, 12, 8), { paint: 0xffb050, finish: { glow: STATE(1.4), gloss: 1 } });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.card({ at: [Math.sin(a) * 0.08, -0.25, Math.cos(a) * 0.08], dir: [Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35], face: [Math.sin(a), 0, Math.cos(a)], len: 0.7, wid: 0.22, cell: CARD.ragged, root: 0xe08a30, tip: EMBER_HEX, curl: 0.6, sweep: 0.4, segs: 4, finish: { glow: STATE(1.1) } });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    k.mesh(new SphereGeometry(0.035, 5, 3), { at: [Math.sin(a) * 0.32, 0.1 + 0.25 * Math.sin(i * 2.1), Math.cos(a) * 0.32], paint: 0xffc070, finish: { glow: STATE(1.6) } });
  }
  return new StaticMesh().sculpt(k).build();
}

// ---------------------------------------------------------------------------------------------------------------
// Pickups (GDD §7.9–§7.13): runes, the Golden Egg, Berries, seed sprigs and crumbs, keepsakes. Centred on the
// pickup's position (it is its radius above the ground), instanced per type and drawn to PICKUP_CULL.

export type PickupKind = 'rune' | 'egg' | 'berry' | 'sprig' | 'crumb' | 'keepsake';
export const PICKUP_KINDS: readonly PickupKind[] = ['rune', 'egg', 'berry', 'sprig', 'crumb', 'keepsake'];
export const PICKUP_CULL: Readonly<Record<PickupKind, number>> = { rune: 90, egg: 120, berry: 45, sprig: 45, crumb: 35, keepsake: 45 };
/** Pickups that bob and turn, and which glow all the time. */
export const PICKUP_MOTION: Readonly<Record<PickupKind, { bob: number; spin: number; glow: boolean }>> = {
  rune: { bob: 0.1, spin: 0.9, glow: true }, egg: { bob: 0, spin: 0.3, glow: false }, berry: { bob: 0, spin: 0, glow: false },
  sprig: { bob: 0.05, spin: 1.2, glow: false }, crumb: { bob: 0.04, spin: 1.5, glow: false }, keepsake: { bob: 0.08, spin: 1.1, glow: true },
};

export function pickupGeometry(kind: PickupKind): BufferGeometry {
  const k = new Sculpt();
  switch (kind) {
    case 'rune': {
      // A rune stone: a hexagonal slab of pale stone with a carved feather glyph that glows on both faces.
      k.mesh(new CylinderGeometry(0.34, 0.34, 0.1, 6).rotateX(Math.PI / 2), { paint: 0x9a9282, finish: { tile: TILE.mottle, size: 0.2, gloss: 0.2 } });
      for (const z of [0.052, -0.052]) k.card({ at: [0, -0.22, z], dir: [0, 1, 0], face: [0, 0, z > 0 ? 1 : -1], len: 0.44, wid: 0.16, cell: CARD.contour, root: 0xffe8a0, tip: 0xfff4d0, segs: 3, finish: { glow: STATE(1.6) } });
      break;
    }
    case 'egg':
      // The Golden Egg: gold with darker speckles and a soft sheen.
      k.mesh(new SphereGeometry(0.42, 14, 10), { scale: [1, 1.28, 1], paint: (p) => (Math.sin(p.x * 50) * Math.sin(p.y * 37 + p.z * 23) > 0.85 ? 0xa8781c : mix(0xe8b840, 0xffe08a, Math.max(0, p.y))), finish: { gloss: 0.9, glow: 0.12 } });
      break;
    case 'berry':
      // A cluster of glossy berries on two leaves.
      for (const [x, y, z] of [[0, 0, 0], [0.09, -0.04, 0.05], [-0.08, -0.05, 0.06], [0.03, -0.06, -0.09], [-0.05, 0.07, -0.03]] as const) {
        k.mesh(new SphereGeometry(0.07, 7, 5), { at: [x, y, z], paint: 0xc83a7a, finish: { gloss: 0.9 } });
      }
      for (const s of [1, -1]) k.card({ at: [0, 0.05, 0], dir: [s, 0.4, 0.2], face: [0, 1, 0], len: 0.2, wid: 0.1, cell: CARD.contour, root: 0x3e6b3a, tip: 0x6a9a48, curl: 0.3, segs: 2 });
      break;
    case 'sprig':
      // A sprig of millet: a stem and seed heads.
      k.mesh(new CylinderGeometry(0.008, 0.012, 0.36, 3), { paint: 0x8a7a3a });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3;
        k.mesh(new SphereGeometry(0.04, 5, 3), { at: [Math.sin(a) * 0.05, 0.02 + i * 0.04, Math.cos(a) * 0.05], scale: [0.8, 1.6, 0.8], paint: 0xe0c060, finish: { tile: TILE.scales, size: 0.02 } });
      }
      break;
    case 'crumb':
      // A crumb of seed cake.
      k.mesh(new DodecahedronGeometry(0.1, 0), { scale: [1.2, 0.7, 1], paint: (p) => (Math.sin(p.x * 90 + p.z * 70) > 0.7 ? 0xe8d4a0 : 0x9a7040), finish: { gloss: 0.2 } });
      break;
    case 'keepsake':
      // A keepsake: a gold feather token in a small ring, glowing.
      k.card({ at: [0, -0.18, 0], dir: [0, 1, 0], face: [0, 0, 1], len: 0.36, wid: 0.15, cell: CARD.contour, root: 0xc89a3a, tip: 0xffe08a, segs: 3, finish: { glow: STATE(1.2), gloss: 0.9 } });
      k.mesh(new TorusGeometry(0.2, 0.018, 4, 14), { paint: 0xd8aa48, finish: { gloss: 0.9, glow: STATE(0.6) } });
      break;
  }
  return new StaticMesh().sculpt(k).build();
}
