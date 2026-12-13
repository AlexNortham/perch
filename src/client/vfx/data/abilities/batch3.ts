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
};
