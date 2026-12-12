/**
 * Ability VFX specs, batch 2: Hornbill, Flamingo, Penguin, Puffin, Peacock, Vulture, Swift, Hummingbird (docs/vfx-abilities.md). Abilities not listed here fall back to their
 * derived signature (signatures.ts).
 *
 * Each bird keeps its kit colours (glow, core) and adds one accent of its own (a bill, an ear patch, an eyespot), so
 * its four abilities read as one kit; each ability then gets its own shape: what it does, where it lands, how big.
 * Sizes in metres at `size` 1 (data/emitters.ts), colours 0xRRGGBB.
 */
import type { AbilitySpec, SpecTable } from '../../abilities';

/** Hornbill (earth): the red-orange bill and the casque's brass. A gun carry: loads, seals, bounds, marks. */
const HORNBILL = { accent: 0xff5a24 } as const;
const BRASS = 0xffc23a;
const MUD = 0x8a5a2a;

const hornbill: Record<string, AbilitySpec> = {
  /** Heavy Rounds: a barrel ring closes as the rounds chamber; six brass casings kick out; the ground thumps. */
  'hornbill.heavyRounds': {
    palette: HORNBILL,
    cast: [{ fx: 'implode', at: 'caster', axis: 'aim', ink: 'accent', size: 0.8 }],
    release: [
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'core', size: 0.9 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.75, life: 1.4 },
      { fx: 'shards', at: 'caster', axis: 'up', ink: BRASS, count: 6, size: 0.7 },
      { fx: 'bloom', at: 'caster', ink: 'accent', size: 0.8 },
      { fx: 'shockwave', at: 'feet', ink: 'glow', size: 0.35 },
    ],
  },
  /** Mud Seal: mud wells up at the feet, a dome slaps shut round the bird and clods fly off it. */
  'hornbill.mudSeal': {
    palette: HORNBILL,
    cast: [{ fx: 'puff', at: 'feet', ink: MUD, size: 1.5 }],
    release: [
      { fx: 'shell', at: 'caster', ink: 'glow', size: 0.95 },
      { fx: 'flash', at: 'caster', ink: 'core', size: 1.1 },
      { fx: 'shards', at: 'caster', axis: 'up', ink: MUD, count: 10, size: 1.1 },
      { fx: 'shockwave', at: 'feet', ink: MUD, size: 0.45 },
    ],
  },
  /** Bounding Hop: a dust burst at take-off, launch streaks up, a reload ring and two ejected rounds. */
  'hornbill.boundingHop': {
    palette: HORNBILL,
    cast: [{ fx: 'puff', at: 'feet', ink: 'glow', size: 1.3 }],
    release: [
      { fx: 'shockwave', at: 'feet', ink: 'glow', size: 0.5 },
      { fx: 'streaks', at: 'feet', axis: 'up', ink: 'core', count: 7, size: 1.1 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.45 },
      { fx: 'sparks', at: 'caster', axis: 'up', ink: BRASS, count: 4, size: 0.6 },
    ],
    // T3's slick: slow mud bubbles.
    area: [{ fx: 'puff', at: 'point', ink: MUD, count: 2, size: 0.5, life: 2 }],
  },
  /** Marked Prey: a scope glint, a hunter's line to the prey, a reticle closing on it and a beacon over it. */
  'hornbill.markedPrey': {
    palette: HORNBILL,
    cast: [
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'accent', size: 0.7 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.4, life: 0.8 },
    ],
    release: [
      { fx: 'implode', at: 'target', axis: 'aim', ink: 'accent', size: 1.6, life: 1.6 },
      { fx: 'pillar', at: 'point', ink: 'accent', size: 1.35 },
      { fx: 'shockwave', at: 'point', ink: 'accent', size: 0.8 },
      { fx: 'sparks', at: 'target', ink: 'core', size: 0.8 },
    ],
    beam: { width: 0.07, life: 0.45, ink: 'accent' },
  },
};

export const BATCH2: SpecTable = { ...hornbill };
