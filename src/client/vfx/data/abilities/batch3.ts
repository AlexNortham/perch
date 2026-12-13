/**
 * Ability VFX specs, batch 3: Cassowary, Toucan, Woodpecker, Nightjar, Frigatebird, Cockatoo, Swan, Kiwi (docs/vfx-abilities.md). Abilities not listed here fall back to their
 * derived signature (signatures.ts).
 *
 * Every cast here is instant (castS 0), so `cast` and `release` play together: `cast` is the bird's own tell at its
 * body, `release` what the ability does. Effects that land later than any event (Fruit Lob, Seed Crack, Fruit
 * Barrage, Ambush Pit) are timed from the cast: a `converge` ring shuts on the spot as the blow lands, and `erupt`
 * and `upheave` burst out of the floor at about that moment. The Shriek's pulses are rings sent out together at
 * staggered speeds, so one reaches the 15 m edge about every half second.
 * Rings are one-sided: axis 'aim' faces whoever is in front (enemies see it, not the caster's camera), 'back' faces
 * the caster's camera, 'up' is seen from above. Near the caster's own camera everything stays thin and short (G16).
 * PERCH's own designs (D-EP-002): each read comes from the bird and what the ability does.
 */
import type { SpecTable } from '../../abilities';

/** Named inks beyond the kits' (additive, so a dim colour is a faint one). */
const INK = {
  dust: 0x5c5248,
  soil: 0x8a5c30,
  clod: 0xc08048,
  wattleBlue: 0x34b4ff,
  billGreen: 0x8ce83a,
  mango: 0xffa020,
  berry: 0xe84ad0,
  /** Big zone rings are drawn dim, so a 9–15 m ring is an edge, not a slab. */
  dimMango: 0xa04a10,
  dimBerry: 0x7a2468,
  seedLime: 0x9ae830,
  vine: 0x6ad040,
  redCap: 0xff5a24,
  bark: 0x8a6a40,
  moth: 0x4a2a70,
  wingSpot: 0xf4f0ff,
  gold: 0xffb21a,
  balloon: 0xff3aa8,
  rope: 0xd8d4c8,
  sulphur: 0xffdc30,
  dimSulphur: 0x9a8a1c,
  haze: 0x5a5018,
  nut: 0xd8a040,
  mist: 0x6a8aa0,
  billOrange: 0xff9a30,
  moon: 0x9ab4ff,
} as const;

export const BATCH3: SpecTable = {
  // ── Cassowary (storm, rings): a black haystack with a blue neck and a casque; everything it does shakes the ground.

  /** Rampage: the casque flares, the ground cracks under the first stride and a blue wake streams ahead of the charge. */
  'cassowary.rampage': {
    palette: { accent: INK.wattleBlue },
    cast: [
      { fx: 'flash', at: 'caster', size: 0.8 },
      { fx: 'implode', at: 'feet', size: 2.2, life: 0.8, ink: 'accent' },
    ],
    release: [
      { fx: 'shockwave', at: 'feet', size: 0.7 },
      { fx: 'streaks', at: 'feet', axis: 'aim', size: 2.2, count: 8, life: 2, ink: 'accent' },
      { fx: 'puff', at: 'feet', axis: 'back', size: 1.6, count: 6, life: 1.6, ink: INK.dust },
      { fx: 'sparks', at: 'feet', axis: 'back', size: 1.2, count: 8, ink: 'core' },
    ],
  },
  /** Dagger Kick: a claw fan forward, three rakes along the ground, blue chips and a hoop punched out (the knockback). */
  'cassowary.daggerKick': {
    palette: { accent: INK.wattleBlue },
    cast: [{ fx: 'flash', at: 'feet', axis: 'aim', size: 0.7 }],
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', size: 1.3, life: 1.6 },
      { fx: 'streaks', at: 'feet', axis: 'aim', size: 1.4, count: 3, life: 3, ink: 'core' },
      { fx: 'shards', at: 'feet', axis: 'aim', size: 0.9, count: 8, ink: 'accent' },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 1.8, life: 0.8 },
      { fx: 'puff', at: 'feet', axis: 'aim', size: 0.8, count: 3, ink: INK.dust },
    ],
  },
  /** Bristle: the plumage stands on end, a shell of quills bursting outward round a settling shield. */
  'cassowary.bristle': {
    palette: { accent: INK.wattleBlue },
    cast: [{ fx: 'implode', at: 'caster', ink: 'accent' }],
    release: [
      { fx: 'shell', at: 'caster', size: 1.15 },
      { fx: 'shards', at: 'caster', size: 1, count: 14, life: 1.4, ink: 'accent' },
      { fx: 'streaks', at: 'caster', size: 1.1, count: 8, life: 2, ink: 'core' },
      { fx: 'ring', at: 'feet', size: 2.6, life: 1.6 },
    ],
  },
  /** Boom Call: a 12 m ring snaps shut on the bird (the pull), then the boom: bass rings and dust thrown up. */
  'cassowary.boomCall': {
    palette: { accent: INK.wattleBlue },
    cast: [
      { fx: 'pillar', at: 'caster', size: 0.8, life: 0.7, ink: 'accent' },
      { fx: 'flash', at: 'caster', size: 1.2 },
    ],
    release: [
      { fx: 'converge', at: 'feet', size: 12, life: 0.6 },
      { fx: 'shockwave', at: 'feet', size: 1.2, life: 1.5, ink: 'accent' },
      { fx: 'ring', at: 'feet', size: 3.6, count: 2, life: 2, ink: 'accent' },
      { fx: 'puff', at: 'feet', size: 2.4, count: 8, life: 2, ink: INK.dust },
      { fx: 'sparks', at: 'caster', size: 1.6, count: 12 },
    ],
  },

  // ── Toucan (ember, orbs): a small bird behind an enormous rainbow bill; fruit, seeds and vines.

  /** Fruit Lob: the bill flicks, a target ring shuts on the spot as the fruit falls (1.2 s), and it bursts in pulp. */
  'toucan.fruitLob': {
    palette: { glow: INK.mango, accent: INK.billGreen },
    cast: [
      { fx: 'bloom', at: 'caster', size: 0.6, ink: 'accent' },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 0.8, count: 4, ink: 'accent' },
    ],
    release: [
      { fx: 'converge', at: 'point', size: 4, life: 1.2 },
      { fx: 'flash', at: 'point', size: 0.5, ink: 'accent' },
      { fx: 'erupt', at: 'point', size: 1.2, count: 10 },
      { fx: 'erupt', at: 'point', size: 1.15, count: 5, ink: 'accent' },
      { fx: 'upheave', at: 'point', size: 1.2, reach: true, ink: 'glow' },
    ],
    area: [
      { fx: 'puff', at: 'point', size: 0.5, count: 2, life: 1.6 },
      { fx: 'motes', at: 'point', size: 0.6, count: 2, ink: 'accent' },
    ],
  },
  /** Seed Spit: a lime seed with a husk hoop; it pops on the target with a rising reveal ping. */
  'toucan.seedSpit': {
    palette: { glow: INK.seedLime, core: 0xf4ffd8, accent: INK.mango },
    cast: [{ fx: 'flash', at: 'caster', axis: 'aim', size: 0.5 }],
    release: [
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 1.4, count: 5, life: 1.6 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.8, life: 0.8, ink: 'accent' },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 0.8, count: 5, ink: 'accent' },
    ],
    projectile: {
      trail: false, // its own tail carries the travel; the kit trail is a slab this wide near the camera
      pieces: [
        { shape: 'sphere', size: [0.1, 0.1, 0.16], ink: 'core', gain: 1.8 },
        { shape: 'cone', size: [0.1, 0.1, 0.4], at: [0, 0, -0.04], flip: true, gain: 1.2 },
        { shape: 'band', size: [0.18, 0.04, 0.18], face: 'forward', pulse: 0.25, ink: 'accent' },
      ],
    },
    impact: [
      { fx: 'flash', at: 'point', size: 0.6 },
      { fx: 'ring', at: 'point', axis: 'aim', size: 0.9 },
      { fx: 'sparks', at: 'point', axis: 'aim', count: 8 },
      { fx: 'vortex', at: 'target', size: 0.5, ink: 'accent' },
    ],
  },
  /** Branch Swing: a vine line to the anchor, a ring where it bites, and leaves shaken loose. */
  'toucan.branchSwing': {
    palette: { glow: INK.vine, core: 0xeaffc8, accent: INK.billOrange },
    cast: [{ fx: 'flash', at: 'caster', axis: 'aim', size: 0.6 }],
    release: [
      { fx: 'ring', at: 'point', axis: 'back', size: 0.9, life: 2, ink: 'accent' },
      { fx: 'feathers', at: 'caster', size: 0.8, count: 6 },
      { fx: 'ring', at: 'feet', size: 1 },
    ],
    beam: { width: 0.05, life: 0.3, ink: 'glow' },
  },
  /** Fruit Barrage: flares go up from the bill, a 9 m ring shuts on the zone, and fruit bursts across it for 3 s. */
  'toucan.fruitBarrage': {
    palette: { glow: 0xff7a1a, core: 0xffe2b0, accent: INK.berry },
    cast: [
      { fx: 'streaks', at: 'caster', size: 1, count: 3, life: 4 },
      { fx: 'sparks', at: 'caster', size: 1.6, count: 10, ink: 'accent' },
    ],
    release: [
      { fx: 'converge', at: 'point', size: 9, life: 1, ink: INK.dimMango },
      { fx: 'ring', at: 'point', size: 6.4, life: 16, ink: INK.dimBerry },
      { fx: 'erupt', at: 'point', size: 1.6, count: 8, life: 1.3 },
      { fx: 'erupt', at: 'point', size: 2.6, count: 8, life: 2, ink: 'accent' },
      { fx: 'erupt', at: 'point', size: 3.6, count: 8, life: 2.7 },
    ],
  },

  // ── Woodpecker (earth, shards): an upright bird with a red cap; drills, chips and bark.

  /** Drumroll: the drill revs at once, rings whirl about the bird and sparks spray forward. */
  'woodpecker.drumroll': {
    cast: [{ fx: 'vortex', at: 'caster', axis: 'aim', size: 0.5 }],
    release: [
      { fx: 'ring', at: 'caster', axis: 'back', size: 0.9, count: 2, life: 1.6 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.9, life: 1.6, ink: INK.redCap },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 0.9, count: 10, ink: INK.redCap },
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 0.8, count: 6 },
      { fx: 'ring', at: 'feet', size: 1 },
    ],
  },
  /** Bore Hole: a fluted drill bit spinning nose first; it bores in with a spray of chips and a spiral. */
  'woodpecker.boreHole': {
    palette: { accent: INK.redCap },
    cast: [{ fx: 'flash', at: 'caster', axis: 'aim', size: 0.5 }],
    release: [
      { fx: 'shards', at: 'caster', axis: 'aim', size: 0.6, count: 5 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.8, life: 0.6, ink: 'accent' },
    ],
    projectile: {
      pieces: [
        { shape: 'cone', size: [0.09, 0.09, 0.6], at: [0, 0, -0.3], ink: 'core', gain: 1.5 },
        { shape: 'box', size: [0.26, 0.035, 0.06], at: [0, 0, -0.1], spin: 28, gain: 1.2 },
        { shape: 'box', size: [0.035, 0.26, 0.06], at: [0, 0, -0.22], spin: 28, gain: 1.2 },
        { shape: 'sphere', size: [0.07, 0.07, 0.07], at: [0, 0, -0.35], ink: 'accent' },
      ],
    },
    impact: [
      { fx: 'flash', at: 'point', size: 0.6 },
      { fx: 'shards', at: 'point', axis: 'aim', count: 12 },
      { fx: 'vortex', at: 'point', axis: 'aim', size: 0.4, ink: 'accent' },
      { fx: 'puff', at: 'point', axis: 'aim', size: 0.6, count: 3, ink: INK.bark },
    ],
  },
  /** Tree Cling: the bird strikes the surface: a ring where it grips and bark chips bursting off it. */
  'woodpecker.treeCling': {
    palette: { accent: INK.redCap },
    cast: [{ fx: 'flash', at: 'caster', axis: 'aim', size: 0.5 }],
    release: [
      { fx: 'ring', at: 'point', axis: 'back', size: 1.1, life: 1.6 },
      { fx: 'shards', at: 'point', axis: 'back', size: 1, count: 10, ink: INK.clod },
      { fx: 'puff', at: 'point', axis: 'back', size: 0.7, count: 4, ink: INK.bark },
      { fx: 'trail', at: 'caster', axis: 'aim', size: 0.6, count: 3, ink: 'accent' },
    ],
  },
  /** Hammerhead: the red crest flares into a crown of streaks, a shockwave thumps out and the drill throws sparks. */
  'woodpecker.hammerhead': {
    palette: { glow: 0xe8a040, accent: INK.redCap },
    cast: [{ fx: 'implode', at: 'caster', ink: 'accent' }],
    release: [
      { fx: 'shockwave', at: 'feet', size: 1.1 },
      { fx: 'streaks', at: 'caster', size: 1.1, count: 6, life: 3, ink: 'accent' },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 1, count: 12 },
      { fx: 'flash', at: 'caster', size: 0.8 },
    ],
  },

  // ── Nightjar (shadow, spirals): a flat wedge with big eyes and a huge gape; dusk, moths and white wing spots.

  /** Gape: the mouth opens as a ring round the bird and the 6 m lunge leaves speed lines streaking past it. */
  'nightjar.gape': {
    cast: [{ fx: 'implode', at: 'caster', axis: 'aim', size: 0.5 }],
    release: [
      { fx: 'ring', at: 'caster', axis: 'aim', size: 1.3, life: 1 },
      { fx: 'ring', at: 'caster', axis: 'back', size: 0.9, life: 0.8, ink: INK.wingSpot },
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 2.5, count: 7, life: 2.6, ink: 'core' },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 1.2, count: 6 },
      { fx: 'flash', at: 'caster', axis: 'aim', size: 0.5, ink: INK.wingSpot },
    ],
  },
  /** Nightfall: a puff of dusk swallows the bird, a spiral rises and white wing spots drift down. */
  'nightjar.nightfall': {
    cast: [{ fx: 'bloom', at: 'caster', size: 1.4 }],
    release: [
      { fx: 'puff', at: 'caster', size: 2.4, count: 8, life: 2, ink: INK.moth },
      { fx: 'vortex', at: 'feet', size: 1.1, life: 1.4 },
      { fx: 'feathers', at: 'caster', size: 0.7, count: 6, ink: INK.wingSpot },
      { fx: 'ring', at: 'feet', size: 1.6, life: 1.2 },
      { fx: 'implode', at: 'caster', size: 1.2, ink: 'core' },
    ],
  },
  /** Churring Call: rings of sound roll out across the cone, carrying motes. */
  'nightjar.churringCall': {
    cast: [{ fx: 'ring', at: 'caster', axis: 'aim', size: 0.5, ink: 'core' }],
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', size: 2, life: 3, count: 4 },
      { fx: 'motes', at: 'caster', axis: 'aim', size: 1.2, count: 6 },
      { fx: 'ring', at: 'caster', axis: 'back', size: 0.9, ink: 'core' },
    ],
  },
  /** Night Swallow: a ring shuts on the prey, the swoop streaks to it and a dark maw gulps it in a spiral. */
  'nightjar.nightSwallow': {
    palette: { glow: 0x8a30ff, core: 0xf0e0ff },
    cast: [
      { fx: 'implode', at: 'target', size: 1.2 },
      { fx: 'flash', at: 'caster', size: 0.8 },
    ],
    release: [
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 2.2, count: 8, life: 1.4 },
      { fx: 'shell', at: 'target', size: 1.3, life: 1.4 },
      { fx: 'ring', at: 'target', size: 3, life: 1.2 },
      { fx: 'vortex', at: 'target', size: 1.4 },
      { fx: 'feathers', at: 'target', size: 1, count: 8, ink: INK.wingSpot },
    ],
    beam: { width: 0.05, life: 0.2 },
  },

  // ── Frigatebird (ember, rings): a black W with a red balloon; a sea raider's plunder, harpoon and pouch.

  /** Plunder Shot: a gold coin tumbling in flight; on a hit, loot flies back toward the shooter. */
  'frigatebird.plunderShot': {
    palette: { glow: INK.gold, core: 0xfff0c0, accent: 0xff6a1a },
    cast: [{ fx: 'flash', at: 'caster', axis: 'aim', size: 0.5 }],
    release: [
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.85 },
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 1.2, count: 4, ink: 'accent' },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 0.8, count: 6 },
    ],
    projectile: {
      trail: false, // its own tail carries the travel; the kit trail is a slab this wide near the camera
      pieces: [
        { shape: 'sphere', size: [0.12, 0.12, 0.12], ink: 'core', gain: 1.8 },
        { shape: 'ring', size: [0.24, 0.24, 0.24], spin: 16, gain: 1.4 },
        { shape: 'cone', size: [0.08, 0.08, 0.45], at: [0, 0, -0.06], flip: true, ink: 'accent', gain: 0.9 },
      ],
    },
    impact: [
      { fx: 'flash', at: 'point', size: 0.7 },
      { fx: 'ring', at: 'point', axis: 'aim' },
      { fx: 'motes', at: 'point', axis: 'aim', size: 2.5, count: 8, life: 0.8 },
      { fx: 'sparks', at: 'point', axis: 'aim', count: 6, ink: 'accent' },
    ],
  },
  /** High Pass: wing streaks shoot up from a take-off ring while a ring marks and shuts on the landing spot. */
  'frigatebird.highPass': {
    palette: { glow: 0xff8a2a, accent: 0xffd27a },
    cast: [
      { fx: 'shockwave', at: 'feet', size: 0.5 },
      { fx: 'puff', at: 'feet', size: 1.2, count: 5, ink: INK.dust },
    ],
    release: [
      { fx: 'streaks', at: 'caster', size: 2.4, count: 6, life: 3, ink: 'core' },
      { fx: 'feathers', at: 'caster', size: 1, count: 8 },
      { fx: 'ring', at: 'point', size: 1.3, life: 4, ink: 'accent' },
      { fx: 'converge', at: 'point', size: 2, life: 0.8 },
    ],
  },
  /** Balloon Boom: the red throat balloon swells and pops: a burst ring, a hot flash and shreds flung out. */
  'frigatebird.balloonBoom': {
    palette: { glow: INK.balloon, core: 0xffd6e6, accent: 0xff6a1a },
    cast: [{ fx: 'bloom', at: 'caster', size: 1.6 }],
    release: [
      { fx: 'shockwave', at: 'caster', size: 1.25, reach: true },
      { fx: 'flash', at: 'caster', size: 1.5 },
      { fx: 'shards', at: 'caster', size: 0.8, count: 10, ink: 'accent' },
      { fx: 'ring', at: 'caster', size: 2, ink: 'accent' },
    ],
  },
  /** Harpoon Line: a barbed head trailing its line; it bites with a reel-in spiral back along the line. */
  'frigatebird.harpoonLine': {
    palette: { glow: 0xff7a1a, core: 0xffe8c8, accent: INK.rope },
    cast: [
      { fx: 'implode', at: 'caster', axis: 'aim', size: 0.8, ink: 'accent' },
      { fx: 'flash', at: 'caster', axis: 'aim', size: 0.7 },
    ],
    release: [
      { fx: 'ring', at: 'caster', axis: 'aim', size: 2, life: 1.2 },
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 1.6, count: 6, life: 2, ink: 'accent' },
      { fx: 'shockwave', at: 'feet', size: 1.05 },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 1.4, count: 10, ink: 'core' },
    ],
    projectile: {
      trail: false, // its own tail carries the travel; the kit trail is a slab this wide near the camera
      pieces: [
        { shape: 'cone', size: [0.14, 0.14, 0.55], at: [0, 0, -0.15], ink: 'core', gain: 1.7 },
        { shape: 'cone', size: [0.05, 0.05, 0.25], at: [0.12, 0, -0.1], flip: true, gain: 1.3 },
        { shape: 'cone', size: [0.05, 0.05, 0.25], at: [-0.12, 0, -0.1], flip: true, gain: 1.3 },
        { shape: 'box', size: [0.03, 0.03, 3], at: [0, 0, -1.8], ink: 'accent', gain: 0.9 },
      ],
    },
    impact: [
      { fx: 'flash', at: 'point', size: 1 },
      { fx: 'ring', at: 'point', axis: 'aim', size: 1.6 },
      { fx: 'shards', at: 'point', axis: 'aim', size: 1.3, count: 10, ink: 'accent' },
      { fx: 'vortex', at: 'point', axis: 'aim', size: 0.8 },
    ],
  },

  // ── Cockatoo (venom, rings): a white bird whose sulphur crest fans up like a flame when it shrieks.

  /** Screech: the crest fans up and a narrow volley of sulphur shrieks tears forward. */
  'cockatoo.screech': {
    palette: { glow: INK.sulphur, core: 0xfffff0, accent: 0xa8e030 },
    cast: [{ fx: 'streaks', at: 'caster', size: 1.2, count: 6 }],
    release: [
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 2.8, count: 9, life: 2.4 },
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 1.6, count: 7, life: 2, ink: 'core' },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 1.2, life: 0.8, ink: 'accent' },
      { fx: 'flash', at: 'caster', axis: 'aim', size: 0.5 },
    ],
  },
  /** Crest Flare: the crest becomes a flame: a crown of sulphur streaks up from the head, sparks rising round it. */
  'cockatoo.crestFlare': {
    palette: { glow: 0xffd23a, core: 0xfffbe0, accent: 0xff9a2a },
    cast: [{ fx: 'implode', at: 'feet', ink: 'accent' }],
    release: [
      { fx: 'streaks', at: 'caster', size: 1.1, count: 10, life: 3 },
      { fx: 'rise', at: 'feet' },
      { fx: 'ring', at: 'caster', size: 1.2, ink: 'accent' },
      { fx: 'flash', at: 'caster', size: 0.6, ink: 'glow' },
    ],
  },
  /** Seed Crack: a nut lands and glows while a 5 m ring shuts on it; at 0.8 s it cracks and the husk erupts. */
  'cockatoo.seedCrack': {
    palette: { glow: INK.nut, core: 0xfff0c0, accent: 0xa8e030 },
    cast: [
      { fx: 'flash', at: 'caster', axis: 'aim', size: 0.5 },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 1.2, count: 4 },
    ],
    release: [
      { fx: 'flash', at: 'point', size: 0.8, life: 6 },
      { fx: 'converge', at: 'point', size: 5, life: 0.8, ink: 'accent' },
      { fx: 'erupt', at: 'point', size: 0.8 },
      { fx: 'upheave', at: 'point', size: 0.8, ink: 'glow' },
    ],
  },
  /**
   * Sulphur Shriek: the crest burns and sulphur embers rise for the whole channel, while dim rings roll out together
   * at four speeds, one reaching the 15 m edge about every half second (the pulses); the last pulse bursts out.
   */
  'cockatoo.sulphurShriek': {
    palette: { glow: INK.sulphur, core: 0xffffe8, accent: 0xb8f040 },
    cast: [
      { fx: 'streaks', at: 'caster', size: 1.6, count: 10, life: 5 },
      { fx: 'flash', at: 'caster', size: 1, ink: 'glow' },
    ],
    release: [
      { fx: 'ring', at: 'feet', size: 11, life: 2, ink: INK.dimSulphur },
      { fx: 'ring', at: 'feet', size: 11, life: 4, ink: INK.dimSulphur },
      { fx: 'ring', at: 'feet', size: 11, life: 6, ink: INK.dimSulphur },
      { fx: 'ring', at: 'feet', size: 11, life: 8, ink: 'accent' },
      { fx: 'vortex', at: 'caster', life: 4, ink: 'core' },
      { fx: 'rise', at: 'caster', size: 0.7, life: 2.8 },
      { fx: 'puff', at: 'caster', size: 1.6, count: 5, life: 4, ink: INK.haze },
    ],
    end: [
      { fx: 'shockwave', at: 'feet', size: 3.75, life: 1.2, ink: INK.dimSulphur },
      { fx: 'flash', at: 'caster', size: 1.2 },
      { fx: 'sparks', at: 'caster', size: 1.6, count: 12 },
    ],
  },

  // ── Swan (frost, feathers): a white heart with a long neck; still water, mist and grace.

  /** Grace Link: a silver line to the ally, a ring about it and white feathers settling on it. */
  'swan.graceLink': {
    cast: [{ fx: 'bloom', at: 'caster' }],
    release: [
      { fx: 'ring', at: 'target', size: 1.2 },
      { fx: 'feathers', at: 'target', count: 6, ink: 'core' },
      { fx: 'motes', at: 'caster', size: 0.8, count: 4 },
    ],
    beam: { width: 0.05, life: 0.6, ink: 'core' },
  },
  /** Hiss: a gust of mist with white feathers blown along the cone. */
  'swan.hiss': {
    palette: { glow: 0xbfe8ff, core: 0xffffff, accent: INK.billOrange },
    cast: [{ fx: 'ring', at: 'caster', axis: 'aim', size: 0.6, ink: 'accent' }],
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', size: 1.2 },
      { fx: 'puff', at: 'caster', axis: 'aim', size: 1.5, count: 6, life: 1, ink: INK.mist },
      { fx: 'streaks', at: 'caster', axis: 'aim', size: 1.6, count: 5, ink: 'core' },
      { fx: 'feathers', at: 'caster', axis: 'aim', size: 1, count: 5, ink: 'core' },
    ],
  },
  /** Lake Glide: ripples spread from the bird's feet and keep rippling under it and its flock. */
  'swan.lakeGlide': {
    cast: [{ fx: 'ring', at: 'feet', size: 1.1 }],
    release: [
      { fx: 'shockwave', at: 'feet', size: 0.75 },
      { fx: 'ring', at: 'feet', size: 2.2, life: 2, ink: 'core' },
      { fx: 'puff', at: 'feet', axis: 'back', size: 1, count: 4, ink: INK.mist },
      { fx: 'feathers', at: 'feet', count: 5, ink: 'core' },
    ],
    area: [{ fx: 'ring', at: 'point', size: 0.45, life: 2 }],
  },
  /** Swan Song: a slender column of light and a gold halo, a great ripple to 15 m and white feathers in a spiral. */
  'swan.swanSong': {
    palette: { glow: 0xcfeaff, core: 0xffffff, accent: 0xffc870 },
    cast: [
      { fx: 'bloom', at: 'caster', size: 1, ink: 'core' },
      { fx: 'pillar', at: 'caster', size: 0.45, ink: 'glow' },
    ],
    release: [
      { fx: 'shockwave', at: 'feet', size: 1.5, reach: true },
      { fx: 'feathers', at: 'caster', size: 0.7, count: 12, life: 1.6, ink: 'accent' },
      { fx: 'rise', at: 'feet', size: 1.6, ink: 'accent' },
      { fx: 'ring', at: 'caster', size: 3, life: 2, ink: 'accent' },
      { fx: 'vortex', at: 'feet', size: 1.6, life: 2 },
      { fx: 'motes', at: 'feet', count: 8, life: 4, ink: 'accent' },
    ],
  },

  // ── Kiwi (bloom, spirals): a furry ball with a long curved bill; it lives underground and hunts by night.

  /** Burrow: dives head first in a spray of clods; resurfacing bursts the ground open in a ring. */
  'kiwi.burrow': {
    palette: { accent: INK.clod },
    cast: [{ fx: 'implode', at: 'feet', size: 1.2, ink: 'accent' }],
    release: [
      { fx: 'puff', at: 'feet', size: 1.4, count: 6, life: 1.4, ink: INK.soil },
      { fx: 'shards', at: 'feet', size: 0.8, count: 10, ink: 'accent' },
      { fx: 'ring', at: 'feet', size: 1.2 },
    ],
    end: [
      { fx: 'shockwave', at: 'feet', size: 1, reach: true },
      { fx: 'shards', at: 'feet', size: 0.7, count: 12, ink: 'accent' },
      { fx: 'puff', at: 'feet', size: 1.6, count: 6, ink: INK.soil },
      { fx: 'flash', at: 'feet', size: 1 },
      { fx: 'streaks', at: 'feet', size: 1.2, count: 6 },
    ],
  },
  /** Probe: the bill stabs out as a spear of light, sparks at its tip. */
  'kiwi.probe': {
    palette: { glow: 0x7aff8a, core: 0xeaffea, accent: 0xc89050 },
    cast: [{ fx: 'flash', at: 'caster', axis: 'aim', size: 0.4 }],
    release: [
      { fx: 'pillar', at: 'caster', axis: 'aim', size: 0.6 },
      { fx: 'sparks', at: 'caster', axis: 'aim', size: 1.2, count: 8 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.7, ink: 'accent' },
    ],
  },
  /** Night Sense: a sonar ping across the ground, a slower second one behind it, and fireflies about the bird. */
  'kiwi.nightSense': {
    palette: { glow: 0x8aff9a, core: 0xffffff, accent: INK.moon },
    cast: [{ fx: 'implode', at: 'caster', size: 1.2, ink: 'accent' }],
    release: [
      { fx: 'shockwave', at: 'feet', size: 1.2, life: 2 },
      { fx: 'ring', at: 'feet', size: 4, life: 6, ink: 'accent' },
      { fx: 'vortex', at: 'caster', size: 0.6, ink: 'core' },
      { fx: 'motes', at: 'feet', size: 0.7, count: 10, life: 2 },
    ],
  },
  /** Ambush Pit: dives in; at the spot a 6 m ring shuts over 1 s, then the ground erupts in clods and a ring. */
  'kiwi.ambushPit': {
    palette: { accent: INK.clod },
    cast: [
      { fx: 'implode', at: 'feet', size: 1.4, ink: 'accent' },
      { fx: 'puff', at: 'feet', size: 1.4, count: 5, ink: INK.soil },
    ],
    release: [
      { fx: 'converge', at: 'point', size: 6, life: 1 },
      { fx: 'erupt', at: 'point', size: 1, count: 10, ink: 'accent' },
      { fx: 'erupt', at: 'point', size: 1.05, count: 6 },
      { fx: 'upheave', at: 'point', size: 1, count: 2 },
    ],
  },
};
