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

/** Puffin (tide): sea water and fog, with the bill's orange. Area control: burrows, spray, fog, a wave. */
const PUFFIN = { accent: 0xff7a1a } as const;
const SAND = 0xc8a878;
const FOG = 0xb8d0e8;
const FOG_LOW = 0x7890a8;

const puffin: Record<string, AbilitySpec> = {
  /**
   * Burrow Colony: sand and clods thrown up where the burrow is dug. The turret is a puffling on its mound: a blue
   * body with a pale belly and face, a big orange bill facing its aim and a pulsing sight at the bill's tip.
   */
  'puffin.burrowColony': {
    palette: PUFFIN,
    cast: [
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.45 },
      { fx: 'bloom', at: 'caster', ink: 'glow', size: 0.6 },
    ],
    release: [
      { fx: 'puff', at: 'point', ink: SAND, size: 1.2 },
      { fx: 'shards', at: 'point', axis: 'up', ink: 'accent', count: 8, size: 0.9 },
      { fx: 'ring', at: 'point', ink: 'glow', size: 1.1 },
      { fx: 'flash', at: 'point', ink: 'core', size: 0.8 },
    ],
    summon: {
      pieces: [
        { shape: 'sphere', size: [0.62, 0.2, 0.62], ink: 'glow', gain: 0.35 },
        { shape: 'ring', size: [0.6, 0.6, 0.6], at: [0, 0.08, 0], ink: 'accent', gain: 0.7 },
        { shape: 'sphere', size: [0.26, 0.32, 0.24], at: [0, 0.48, 0], ink: 'glow', gain: 0.75 },
        { shape: 'sphere', size: [0.17, 0.24, 0.1], at: [0, 0.46, 0.17], ink: 'core', gain: 0.9 },
        { shape: 'sphere', size: [0.07, 0.2, 0.14], at: [-0.27, 0.5, 0], ink: 'glow', gain: 0.6 },
        { shape: 'sphere', size: [0.07, 0.2, 0.14], at: [0.27, 0.5, 0], ink: 'glow', gain: 0.6 },
        { shape: 'sphere', size: [0.18, 0.18, 0.18], at: [0, 0.86, 0.02], ink: 'glow', gain: 0.8 },
        { shape: 'sphere', size: [0.12, 0.11, 0.06], at: [0, 0.86, 0.15], ink: 'core', gain: 0.9 },
        { shape: 'cone', size: [0.09, 0.13, 0.24], at: [0, 0.84, 0.42], flip: true, ink: 'accent', gain: 1.7 },
        { shape: 'ring', size: [0.06, 0.06, 0.06], at: [0, 0.85, 0.46], face: 'forward', ink: 'core', gain: 1.8, pulse: 0.4 },
      ],
    },
  },
  /** Sea Spray: a blast of sea water down the cone: a rushing fan, white foam streaks and a burst of mist. */
  'puffin.seaSpray': {
    palette: PUFFIN,
    cast: [{ fx: 'implode', at: 'caster', axis: 'aim', ink: 'glow', size: 0.6 }],
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', ink: 'glow', size: 1.5, life: 1.3 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'core', count: 10, size: 1.4, life: 1.5 },
      { fx: 'puff', at: 'caster', axis: 'aim', ink: 'core', count: 3, size: 0.8 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'core', size: 0.8 },
    ],
  },
  /** Fog Bank: sea fog billows out where it lands and a pale ring rolls to its edge; inside, slow banks of fog. */
  'puffin.fogBank': {
    palette: PUFFIN,
    cast: [
      { fx: 'bloom', at: 'caster', ink: 'core', size: 0.7 },
      { fx: 'puff', at: 'caster', axis: 'aim', ink: 'glow', count: 3, size: 0.6 },
    ],
    release: [
      { fx: 'puff', at: 'point', ink: FOG, count: 8, size: 2.6, life: 2 },
      { fx: 'shockwave', at: 'point', ink: 'core', reach: true, size: 0.9 },
      { fx: 'ring', at: 'point', ink: 'glow', size: 1.5, life: 2 },
    ],
    // Two areas (allies, enemies) emit each tick, so one bank each.
    area: [{ fx: 'puff', at: 'point', ink: FOG_LOW, count: 1, size: 1.8, life: 3 }],
  },
  /** Rogue Wave: water swirls up round the feet, a wave front stands up and surges out; the wave itself throws spray. */
  'puffin.rogueWave': {
    palette: PUFFIN,
    cast: [
      { fx: 'implode', at: 'feet', ink: 'glow', size: 2 },
      { fx: 'vortex', at: 'feet', ink: 'core', size: 1.3 },
    ],
    release: [
      { fx: 'shockwave', at: 'feet', ink: 'glow', size: 1.25 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'glow', size: 2.6, life: 1.4 },
      { fx: 'streaks', at: 'feet', axis: 'up', ink: 'core', count: 10, size: 1.6 },
      { fx: 'puff', at: 'feet', ink: 'core', count: 5, size: 1.5 },
    ],
    area: [
      { fx: 'streaks', at: 'point', ink: 'core', count: 4, size: 1.2 },
      { fx: 'puff', at: 'point', ink: 'glow', count: 1, size: 1.4 },
    ],
  },
};

/**
 * Peacock (storm): iridescent blue-violet, the train's green and the eyespots' gold. The kit's violet is lifted a
 * step so it holds against blue hour. Spirit burst: eyes, fan, strut, display.
 */
const PEACOCK = { glow: 0x8a8cff, accent: 0xffc83a } as const;
const TRAIN = 0x2ee0b0;

const peacock: Record<string, AbilitySpec> = {
  /**
   * Hundred Eyes: the fan's eyes open and fly. Each dart is an eye: a gold iris in a violet rim with a white glint,
   * trailing a green quill; it blinks shut where it hits and sheds a green plume.
   */
  'peacock.hundredEyes': {
    palette: PEACOCK,
    cast: [
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.6 },
      { fx: 'feathers', at: 'caster', ink: TRAIN, count: 5, size: 0.8 },
    ],
    release: [
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'core', size: 0.9 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'glow', size: 0.9 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'accent', count: 5, size: 1.2 },
    ],
    impact: [
      { fx: 'flash', at: 'point', ink: 'accent', size: 0.6 },
      { fx: 'ring', at: 'point', axis: 'aim', ink: 'glow', size: 0.5 },
      { fx: 'feathers', at: 'point', ink: TRAIN, count: 4, size: 0.6 },
    ],
    projectile: {
      pieces: [
        { shape: 'sphere', size: [0.13, 0.13, 0.13], ink: 'accent', gain: 1.5 },
        { shape: 'sphere', size: [0.05, 0.05, 0.05], at: [0, 0.02, 0.1], ink: 'core', gain: 2 },
        { shape: 'ring', size: [0.22, 0.22, 0.22], face: 'forward', ink: 'glow', gain: 1.4, pulse: 0.15 },
        { shape: 'cone', size: [0.06, 0.06, 0.7], at: [0, 0, -0.75], ink: TRAIN, gain: 1.1 },
      ],
    },
  },
  /** Dazzle: the fan flashes: a white burst, a gold eyespot disc standing in front, white glints and gold glitter flung down the cone. */
  'peacock.dazzle': {
    palette: PEACOCK,
    cast: [{ fx: 'implode', at: 'caster', axis: 'aim', ink: 'accent', size: 0.9 }],
    release: [
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'core', size: 2.2 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 1.6, life: 1.3 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'core', count: 10, size: 1.5 },
      { fx: 'sparks', at: 'caster', axis: 'aim', ink: 'accent', count: 8, size: 1.4 },
    ],
  },
  /** Strut: gold eyespot feathers flick off, the green train fans open behind and green sparks lift the step. */
  'peacock.strut': {
    palette: PEACOCK,
    cast: [{ fx: 'feathers', at: 'caster', ink: 'accent', count: 6, size: 1 }],
    release: [
      { fx: 'ring', at: 'caster', axis: 'back', ink: TRAIN, size: 1.1, life: 1.6 },
      { fx: 'rise', at: 'feet', ink: TRAIN, size: 0.8 },
      { fx: 'trail', at: 'feet', axis: 'aim', ink: 'glow', size: 0.6 },
    ],
  },
  /**
   * Full Display: the telegraph is the wind-up: for the 1 s root the green fan opens to 3 m, a gold ring closes at
   * the feet and eyespots rise. Then the display goes off across the front: a huge fan, gold glints and a wide wave.
   */
  'peacock.fullDisplay': {
    palette: PEACOCK,
    cast: [
      { fx: 'ring', at: 'caster', axis: 'aim', ink: TRAIN, size: 2.4, life: 4 },
      { fx: 'implode', at: 'feet', ink: 'accent', size: 2.5, life: 4 },
      { fx: 'motes', at: 'caster', ink: 'accent', count: 10, size: 1.3, life: 1.2 },
    ],
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', ink: 'glow', size: 2.2 },
      { fx: 'shockwave', at: 'feet', ink: 'accent', size: 1.4 },
      { fx: 'flash', at: 'caster', ink: 'core', size: 2.5 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'accent', count: 12, size: 2 },
    ],
  },
};

/** Vulture (venom): sickly green, the bald head's red and old bone. Area control: circles, rends, lifts, spirals. */
const VULTURE = { accent: 0xe8506a } as const;
const BONE = 0xf0e6c8;
/** The venom glow at about half: a ring's tube is 18 % of its radius, so an 8 m sweep is a 1.5 m band and must stay soft. */
const VENOM_SOFT = 0x5c7b1a;

const vulture: Record<string, AbilitySpec> = {
  /**
   * Carrion Circle: the 1 s delay is telegraphed: a ring spreads to the circle's edge as it lands, a spiral climbs and
   * red feathers rain. Inside, feathers keep falling from the birds overhead and green miasma rises.
   */
  'vulture.carrionCircle': {
    palette: VULTURE,
    cast: [
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'glow', size: 0.5 },
      { fx: 'feathers', at: 'caster', ink: 'accent', count: 4, size: 0.7 },
    ],
    release: [
      { fx: 'ring', at: 'point', ink: 'glow', reach: true, size: 4.3, life: 4 },
      { fx: 'vortex', at: 'point', ink: 'glow', size: 1.5, life: 2 },
      { fx: 'feathers', at: 'point', ink: 'accent', count: 8, size: 1.6 },
    ],
    area: [
      { fx: 'feathers', at: 'point', ink: 'accent', count: 2, size: 1.2 },
      { fx: 'motes', at: 'point', ink: 'glow', count: 2, size: 0.8 },
    ],
  },
  /** Pick the Bones: a red rake down the cone, bone splinters flung with it, and green life rising back into the bird. */
  'vulture.pickTheBones': {
    palette: VULTURE,
    cast: [{ fx: 'implode', at: 'caster', axis: 'aim', ink: 'accent', size: 0.6 }],
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', ink: 'accent', size: 1.1 },
      { fx: 'shards', at: 'caster', axis: 'aim', ink: BONE, count: 8, size: 1 },
      { fx: 'rise', at: 'feet', ink: 'glow', size: 0.7 },
    ],
  },
  /** Thermal: warm air: rings climb a column, updraft streaks shoot up and a ring marks its foot; inside, more of both. */
  'vulture.thermal': {
    palette: { ...VULTURE, core: 0xfff0c8 },
    cast: [
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'core', size: 0.5 },
      { fx: 'bloom', at: 'caster', ink: 'glow', size: 0.6 },
    ],
    release: [
      { fx: 'vortex', at: 'point', ink: 'core', count: 4, size: 1.2, life: 1.4 },
      { fx: 'streaks', at: 'point', axis: 'up', ink: 'glow', count: 8, size: 1.6 },
      { fx: 'ring', at: 'point', ink: 'glow', size: 2.2 },
      { fx: 'puff', at: 'point', ink: 'glow', count: 3, size: 1 },
    ],
    area: [
      { fx: 'streaks', at: 'point', ink: 'glow', count: 2, size: 1.4, life: 2 },
      { fx: 'vortex', at: 'point', ink: 'core', count: 1, size: 0.9, life: 1.5 },
    ],
  },
  /**
   * Death Spiral: a ring 8 m out sweeps in to the vortex's centre (the pull), rings spiral up and red
   * feathers whirl out. Its area is too wide for emitters (AREA.fillMaxRadius), so the release carries the read.
   */
  'vulture.deathSpiral': {
    palette: VULTURE,
    cast: [
      { fx: 'vortex', at: 'caster', ink: 'glow', size: 0.8 },
      { fx: 'implode', at: 'caster', ink: 'accent', size: 1 },
    ],
    release: [
      { fx: 'implode', at: 'point', ink: VENOM_SOFT, size: 7, life: 3 },
      { fx: 'vortex', at: 'point', ink: 'core', count: 5, size: 2.2, life: 2 },
      { fx: 'feathers', at: 'point', ink: 'accent', count: 14, size: 3, life: 2.5 },
      { fx: 'puff', at: 'point', ink: 'glow', count: 6, size: 2.5 },
    ],
  },
};

/** Swift (gale): pale rushing air with a sky-blue edge. A skirmisher: slips, screams, throws a sickle, flies. */
const SWIFT = { accent: 0x8ec8ff } as const;

const swift: Record<string, AbilitySpec> = {
  /** Slipstream: an air ring snaps at the start and long wind streaks lie along the dash's path; a few feathers shed. */
  'swift.slipstream': {
    palette: SWIFT,
    cast: [{ fx: 'ring', at: 'caster', axis: 'aim', ink: 'core', size: 0.6 }],
    release: [
      // 'back' turns the trail's streaks round: they lie ahead, along the dash.
      { fx: 'trail', at: 'caster', axis: 'back', ink: 'glow', count: 4, size: 1.4 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'glow', size: 1.2, life: 1.4 },
      { fx: 'feathers', at: 'caster', ink: 'accent', count: 4, size: 0.8 },
    ],
  },
  /** Screaming Party: a ring tightens, then the scream: a wave out to its reach, a standing ring and flung air; inside, small cries keep popping. */
  'swift.screamingParty': {
    palette: SWIFT,
    cast: [{ fx: 'implode', at: 'caster', ink: 'core', size: 0.9 }],
    release: [
      { fx: 'shockwave', at: 'feet', ink: 'glow', reach: true, size: 1 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 1.3 },
      { fx: 'shards', at: 'caster', axis: 'up', ink: 'glow', count: 10, size: 0.9 },
    ],
    area: [
      { fx: 'ring', at: 'point', ink: 'glow', size: 0.6 },
      { fx: 'streaks', at: 'point', ink: 'core', count: 2, size: 0.6 },
    ],
  },
  /**
   * Wing Scythe: a sickle whirling about its flight: a bright blade spinning like a rotor inside a flat edge ring,
   * with two swept-back wing tips. It throws metal sparks and a slash where it cuts.
   */
  'swift.wingScythe': {
    palette: SWIFT,
    cast: [{ fx: 'ring', at: 'caster', axis: 'aim', ink: 'core', size: 0.7, life: 0.8 }],
    release: [
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'core', size: 0.7 },
      { fx: 'ring', at: 'caster', ink: 'glow', size: 1 },
      { fx: 'feathers', at: 'caster', ink: 'accent', count: 3, size: 0.6 },
    ],
    impact: [
      { fx: 'sparks', at: 'point', axis: 'aim', ink: 'core', count: 8, size: 0.9 },
      { fx: 'streaks', at: 'point', axis: 'aim', ink: 'glow', count: 4, size: 0.9 },
      { fx: 'flash', at: 'point', ink: 'core', size: 0.6 },
    ],
    projectile: {
      pieces: [
        { shape: 'ring', size: [0.55, 0.55, 0.55], ink: 'glow', gain: 1.4 },
        { shape: 'box', size: [1.1, 0.05, 0.12], ink: 'core', gain: 1.6, spin: 18 },
        { shape: 'cone', size: [0.05, 0.05, 0.45], at: [-0.55, 0, -0.45], ink: 'accent', gain: 1.2 },
        { shape: 'cone', size: [0.05, 0.05, 0.45], at: [0.55, 0, -0.45], ink: 'accent', gain: 1.2 },
        { shape: 'sphere', size: [0.1, 0.1, 0.1], ink: 'core', gain: 2 },
      ],
      // The kit trail is sized by the 0.6 m radius: a slab behind a blade that comes back.
      trail: false,
    },
  },
  /** Sky Stitch: a ring closes at the feet, then lift-off: a wide gust, rings climbing with the bird, sky streaks shooting up. */
  'swift.skyStitch': {
    palette: SWIFT,
    cast: [
      { fx: 'implode', at: 'feet', ink: 'glow', size: 1.4 },
      { fx: 'flash', at: 'caster', ink: 'core', size: 0.8 },
    ],
    release: [
      { fx: 'shockwave', at: 'feet', ink: 'glow', size: 1.2 },
      { fx: 'vortex', at: 'feet', ink: 'glow', count: 4, size: 1.4 },
      { fx: 'streaks', at: 'feet', axis: 'up', ink: 'accent', count: 10, size: 1.3 },
      { fx: 'feathers', at: 'caster', ink: 'glow', count: 8, size: 1.3 },
    ],
  },
};

/**
 * Hummingbird: its kit is rose like the Flamingo's, so its abilities glow in its own iridescent green with a ruby
 * throat accent; the kit's pale rose stays as the hot core. A skirmisher: darts, sips, blurs, beats.
 */
const HUMMINGBIRD = { glow: 0x3ef0a0, accent: 0xff2a6a } as const;

const hummingbird: Record<string, AbilitySpec> = {
  /** Dart: ruby needles shoot ahead along the zip, a ruby ring snaps where it left and green sparks spit off. */
  'hummingbird.dart': {
    palette: HUMMINGBIRD,
    cast: [{ fx: 'flash', at: 'caster', axis: 'aim', ink: 'core', size: 0.5 }],
    release: [
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'accent', count: 4, size: 1.8 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.9 },
      { fx: 'sparks', at: 'caster', ink: 'glow', count: 8, size: 0.8 },
    ],
  },
  /** Nectar Sip: a ruby line to the prey, a ring closing on it and ruby droplets drawn off it; green life rises in the bird. */
  'hummingbird.nectarSip': {
    palette: HUMMINGBIRD,
    cast: [{ fx: 'implode', at: 'caster', axis: 'aim', ink: 'accent', size: 0.5 }],
    release: [
      { fx: 'implode', at: 'target', ink: 'accent', size: 1.2 },
      { fx: 'motes', at: 'target', ink: 'accent', count: 8, size: 0.8 },
      { fx: 'rise', at: 'feet', ink: 'glow', size: 0.6 },
    ],
    beam: { width: 0.05, life: 0.5, ink: 'accent' },
  },
  /** Blur: twin ruby rings flick at the waist, a thin green shell wraps the bird and a shimmer of green motes and white sparks lifts off it. */
  'hummingbird.blur': {
    palette: HUMMINGBIRD,
    cast: [{ fx: 'ring', at: 'caster', ink: 'accent', count: 2, size: 0.7 }],
    release: [
      { fx: 'shell', at: 'caster', ink: 'glow', size: 0.7 },
      { fx: 'motes', at: 'caster', ink: 'glow', count: 10, size: 0.9 },
      { fx: 'sparks', at: 'caster', ink: 'core', count: 8, size: 0.8 },
    ],
  },
  /** Thousand Beats: the wings become blades: a green wave, a ruby wing disc, blade glints and a storm of sparks. */
  'hummingbird.thousandBeats': {
    palette: HUMMINGBIRD,
    cast: [
      { fx: 'implode', at: 'caster', ink: 'glow', size: 1.3 },
      { fx: 'sparks', at: 'caster', ink: 'accent', count: 12, size: 1 },
    ],
    release: [
      { fx: 'shockwave', at: 'feet', ink: 'glow', size: 1.1 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 1.6 },
      { fx: 'sparks', at: 'caster', ink: 'glow', count: 16, size: 1.3 },
      { fx: 'flash', at: 'caster', ink: 'core', size: 1.1 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'core', count: 8, size: 1.3 },
    ],
  },
};

export const BATCH2: SpecTable = { ...hornbill, ...flamingo, ...penguin, ...puffin, ...peacock, ...vulture, ...swift, ...hummingbird };
