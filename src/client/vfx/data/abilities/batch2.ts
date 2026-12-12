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

/** Flamingo (rose): pink water and plumes, with a coral accent from the wings. A support: pools, poise, dance, tide. */
const FLAMINGO = { accent: 0xff8a5c } as const;

const flamingo: Record<string, AbilitySpec> = {
  /** Pink Pool: a splash crown where it lands, a ripple out to the pool's edge; inside, ripples and rising bubbles. */
  'flamingo.pinkPool': {
    palette: FLAMINGO,
    cast: [
      { fx: 'bloom', at: 'caster', size: 0.8 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.45 },
    ],
    release: [
      { fx: 'streaks', at: 'point', axis: 'up', ink: 'core', count: 10, size: 1.4, life: 2 },
      { fx: 'shockwave', at: 'point', ink: 'glow', reach: true, size: 1.2 },
      { fx: 'sparks', at: 'point', axis: 'up', ink: 'glow', count: 14, size: 1.1 },
      { fx: 'bloom', at: 'point', ink: 'glow', size: 2.4 },
    ],
    area: [
      { fx: 'ring', at: 'point', ink: 'glow', size: 0.7, life: 3 },
      { fx: 'motes', at: 'point', ink: 'core', count: 3, size: 0.7 },
    ],
  },
  /** Poise: a fine line to the ally, a coral shell, rings rising up the body like a pirouette, plumes drifting off. */
  'flamingo.poise': {
    palette: FLAMINGO,
    cast: [
      { fx: 'flash', at: 'caster', ink: 'core', size: 0.6 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'glow', count: 4, size: 0.6 },
    ],
    release: [
      { fx: 'shell', at: 'target', ink: 'accent', size: 0.8 },
      { fx: 'vortex', at: 'point', ink: 'glow', size: 0.9 },
      { fx: 'feathers', at: 'target', ink: 'glow', count: 6, size: 0.8 },
    ],
    beam: { width: 0.05, life: 0.35, ink: 'glow' },
  },
  /** Flock Dance: a ring gathers at the feet, then a spin throws plumes out and a wave rolls to the dance's edge. */
  'flamingo.flockDance': {
    palette: FLAMINGO,
    cast: [{ fx: 'implode', at: 'feet', ink: 'glow', size: 1.2 }],
    release: [
      { fx: 'shockwave', at: 'feet', ink: 'glow', reach: true, size: 1.1 },
      { fx: 'shards', at: 'caster', axis: 'up', ink: 'glow', count: 10, size: 1.05 },
      { fx: 'feathers', at: 'caster', ink: 'accent', count: 10, size: 1.3 },
      { fx: 'flash', at: 'caster', ink: 'core', size: 1 },
    ],
  },
  /** Tide Turn: a surge of pink water round the ally, rings climbing a bright column, a wide wave and coral motes. */
  'flamingo.tideTurn': {
    palette: FLAMINGO,
    cast: [
      { fx: 'implode', at: 'caster', ink: 'glow', size: 1.5 },
      { fx: 'rise', at: 'feet', ink: 'glow', size: 0.8 },
    ],
    release: [
      { fx: 'vortex', at: 'point', ink: 'glow', count: 5, size: 1.6 },
      { fx: 'pillar', at: 'point', ink: 'core', size: 1.1 },
      { fx: 'shockwave', at: 'point', ink: 'glow', size: 1.15 },
      { fx: 'motes', at: 'target', ink: 'accent', count: 12, size: 1.2 },
      { fx: 'flash', at: 'target', ink: 'core', size: 1.4 },
    ],
    beam: { width: 0.1, life: 0.45, ink: 'glow' },
  },
};

/** Penguin (frost): ice and snow, with the gold of the ear patches. A tank: slides, huddles, freezes, marches. */
const PENGUIN = { accent: 0xffb21e } as const;

const penguin: Record<string, AbilitySpec> = {
  /** Toboggan: a snow puff, ice chips sprayed back, and the slide's lane lit ahead of the belly for a moment. */
  'penguin.toboggan': {
    palette: PENGUIN,
    cast: [{ fx: 'puff', at: 'feet', axis: 'back', ink: 'core', size: 1.2 }],
    release: [
      { fx: 'shards', at: 'feet', axis: 'back', ink: 'glow', count: 10, size: 1.1 },
      { fx: 'trail', at: 'feet', axis: 'back', ink: 'core', size: 1.2 },
      { fx: 'ring', at: 'feet', ink: 'glow', size: 1 },
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'core', size: 0.8 },
    ],
  },
  /** Huddle: a frost ring closes in on the bird as the flock packs tight, then a dome, a cold wave and gold warmth. */
  'penguin.huddle': {
    palette: PENGUIN,
    cast: [{ fx: 'implode', at: 'feet', ink: 'glow', size: 3, life: 1.6 }],
    release: [
      { fx: 'shell', at: 'caster', ink: 'glow', size: 1.05 },
      { fx: 'shockwave', at: 'feet', ink: 'core', reach: true, size: 0.8 },
      { fx: 'rise', at: 'feet', ink: 'accent', size: 1 },
      { fx: 'shards', at: 'caster', axis: 'up', ink: 'core', count: 6, size: 0.7 },
    ],
  },
  /** Ice Floe: an ice slab cracks down where it lands and frost rolls to its edge; on it, glints and low mist. */
  'penguin.iceFloe': {
    palette: PENGUIN,
    cast: [
      { fx: 'shards', at: 'caster', axis: 'aim', ink: 'core', count: 5, size: 0.7 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'glow', size: 0.5 },
    ],
    release: [
      { fx: 'shards', at: 'point', axis: 'up', ink: 'glow', count: 14, size: 1.6 },
      { fx: 'shockwave', at: 'point', ink: 'glow', reach: true, size: 1.5 },
      { fx: 'flash', at: 'point', ink: 'core', size: 1.5 },
      { fx: 'puff', at: 'point', ink: 'core', count: 4, size: 1.6 },
    ],
    // Two areas (enemies, allies) emit each tick, so each emits little.
    area: [
      { fx: 'flash', at: 'point', ink: 'core', size: 0.35 },
      { fx: 'puff', at: 'point', ink: 'glow', count: 1, size: 0.5, life: 2 },
    ],
  },
  /** Emperor's March: a gold ring closes at the feet, then a stamp: a wide wave, a gold crown rising, ice thrown up, the charge's line ahead. */
  'penguin.emperorsMarch': {
    palette: PENGUIN,
    cast: [
      { fx: 'implode', at: 'feet', ink: 'accent', size: 1.6 },
      { fx: 'flash', at: 'caster', ink: 'core', size: 1.2 },
    ],
    release: [
      { fx: 'shockwave', at: 'feet', ink: 'glow', size: 1.3 },
      { fx: 'rise', at: 'caster', ink: 'accent', size: 1.2 },
      { fx: 'shards', at: 'feet', axis: 'up', ink: 'glow', count: 14, size: 1.3 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 1.1 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'core', count: 8, size: 1.5 },
    ],
  },
};

export const BATCH2: SpecTable = { ...hornbill, ...flamingo, ...penguin };
