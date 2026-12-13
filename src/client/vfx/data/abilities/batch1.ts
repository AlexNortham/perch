/**
 * Ability VFX specs, batch 1: Shrike, Albatross, Kingfisher, Lyrebird, Owl, Pelican, Secretarybird, Starling
 * (docs/vfx-abilities.md). PERCH's own reads (D-EP-002): each matches what the ability does and the bird it belongs
 * to. Kit colours come from data/vocabulary.ts unless a palette overrides them here.
 */
import type { AbilitySpec, ModelPiece, SpecTable } from '../../abilities';

/** Shared palettes: the two moon birds and the two sun birds are told apart here. */
const OWL = { core: 0xf4f8ff, glow: 0x9fb8ff, accent: 0xe8e0ff } as const;
const LYRE = { core: 0xfff0ff, glow: 0xc8a0ff, accent: 0xffb8e0 } as const;
const PELICAN = { core: 0xfff2c0, glow: 0xffc21a, accent: 0x7fd0ff } as const;
const SECRETARY = { core: 0xffe8c0, glow: 0xff9a3a, accent: 0xffe060 } as const;
const SHRIKE = { accent: 0xd8ff70 } as const;
const ALBATROSS = { accent: 0x7fc8ff } as const;
const KINGFISHER = { accent: 0xff9a4a } as const;
const STARLING = { accent: 0x6cf0b0 } as const;
const DUST = 0x4a4234;
const DARK = 0x2a1a3a;

/** A ring of `n` upright spikes (cones, apex up) of height h at radius r: a thorn trap. */
const spikes = (n: number, r: number, h: number, w: number): ModelPiece[] =>
  Array.from({ length: n }, (_, i): ModelPiece => {
    const a = (i / n) * Math.PI * 2;
    return { shape: 'cone', size: [w, w, h], at: [Math.cos(a) * r, h, Math.sin(a) * r], face: 'forward', ink: 'glow' };
  });

/** A swarm: `n` small dark streaks orbiting the travel axis at mixed radii and speeds, a few in the accent. */
const swarm = (n: number, r: number): ModelPiece[] =>
  Array.from({ length: n }, (_, i): ModelPiece => {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.4 + 0.6 * ((i * 7) % n) / n);
    return {
      shape: 'box', size: [0.07, 0.03, 0.22], at: [Math.cos(a) * rr, Math.sin(a) * rr, ((i % 3) - 1) * 0.3],
      spin: (i % 2 === 0 ? 1 : -1) * (6 + (i % 4)), ink: i % 3 === 0 ? 'accent' : 'glow',
    };
  });

const shrike: Record<string, AbilitySpec> = {
  'shrike.thornLarder': {
    palette: SHRIKE,
    cast: [{ fx: 'implode', at: 'caster', size: 0.7 }],
    release: [
      { fx: 'shards', at: 'point', axis: 'up', size: 0.8, count: 6 },
      { fx: 'ring', at: 'point', size: 0.9 },
      { fx: 'puff', at: 'point', ink: DUST, count: 3 },
      { fx: 'flash', at: 'caster', axis: 'aim', size: 0.6 },
    ],
    summon: {
      pieces: [
        ...spikes(6, 0.42, 0.45, 0.06),
        { shape: 'sphere', size: [0.12, 0.12, 0.12], at: [0, 0.2, 0], ink: 'accent', pulse: 0.3, gain: 1.4 },
        { shape: 'ring', size: [0.55, 0.55, 0.55], at: [0, 0.03, 0], ink: 'glow', gain: 0.6 },
      ],
    },
  },
  'shrike.briarPatch': {
    palette: SHRIKE,
    cast: [{ fx: 'implode', at: 'caster', size: 0.8 }],
    release: [
      { fx: 'shockwave', at: 'point', reach: true, size: 0.9 },
      { fx: 'shards', at: 'point', axis: 'up', count: 12 },
      { fx: 'puff', at: 'point', ink: DUST, count: 4, size: 1.3 },
    ],
    area: [
      { fx: 'shards', at: 'point', axis: 'up', count: 2, size: 0.6 },
      { fx: 'sparks', at: 'point', ink: 'accent', count: 2, size: 0.6 },
    ],
  },
  'shrike.impalingBolt': {
    palette: SHRIKE,
    release: [
      { fx: 'flash', at: 'caster', axis: 'aim', size: 1.1 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.9, life: 1.2 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'accent', count: 4 },
    ],
    projectile: {
      pieces: [
        { shape: 'cone', size: [0.09, 0.09, 0.75], at: [0, 0, 0.3], flip: true, ink: 'core', gain: 1.6 },
        { shape: 'box', size: [0.035, 0.035, 0.9], at: [0, 0, -0.5], ink: 'glow', gain: 1.3 },
        { shape: 'cone', size: [0.05, 0.05, 0.25], at: [0, 0.07, -0.2], flip: true, ink: 'accent' },
        { shape: 'cone', size: [0.05, 0.05, 0.25], at: [0, -0.07, -0.2], flip: true, ink: 'accent' },
      ],
    },
    impact: [
      { fx: 'flash', at: 'point', size: 0.9 },
      { fx: 'shards', at: 'point', axis: 'aim', size: 1.2 },
      { fx: 'ring', at: 'point', axis: 'aim', size: 0.8 },
    ],
  },
  'shrike.butchersRing': {
    palette: SHRIKE,
    cast: [{ fx: 'implode', at: 'caster', size: 1.4 }],
    release: [
      { fx: 'shockwave', at: 'point', reach: true, size: 1.4 },
      { fx: 'pillar', at: 'point', size: 1.2 },
      { fx: 'shards', at: 'point', axis: 'up', count: 16, size: 1.3 },
      { fx: 'flash', at: 'caster', axis: 'aim' },
    ],
    area: [
      { fx: 'shards', at: 'point', axis: 'up', count: 3, size: 0.9 },
      { fx: 'sparks', at: 'point', ink: 'accent', count: 2, size: 0.7 },
    ],
  },
};

const albatross: Record<string, AbilitySpec> = {
  'albatross.galeShield': {
    palette: ALBATROSS,
    release: [
      { fx: 'ring', at: 'caster', axis: 'aim', size: 2, life: 1.2 },
      { fx: 'streaks', at: 'caster', axis: 'aim', count: 8, size: 1.3 },
      { fx: 'feathers', at: 'caster', count: 6 },
    ],
    summon: {
      pieces: [
        ...[-1.6, -0.8, 0, 0.8, 1.6].map((x, i): ModelPiece => ({
          shape: 'box', size: [0.035, 2.6, 0.035], at: [x, 1.5, 0], ink: i % 2 === 0 ? 'glow' : 'accent', pulse: 0.15, gain: 0.8,
        })),
        { shape: 'band', size: [0.9, 0.05, 0.9], at: [0, 1.5, 0.05], face: 'forward', spin: 5, ink: 'accent', gain: 0.8 },
        { shape: 'band', size: [0.6, 0.05, 0.6], at: [0, 1.5, 0.05], face: 'forward', spin: -7, ink: 'glow', gain: 0.8 },
      ],
    },
  },
  'albatross.wingSlam': {
    palette: ALBATROSS,
    release: [
      { fx: 'trail', at: 'caster', axis: 'aim', size: 1.3 },
      { fx: 'fan', at: 'caster', axis: 'aim', size: 0.7 },
      { fx: 'feathers', at: 'caster', count: 10, size: 1.2 },
      { fx: 'ring', at: 'feet', size: 1.3 },
    ],
  },
  'albatross.saltHide': {
    palette: ALBATROSS,
    release: [
      { fx: 'shell', at: 'caster', ink: 'accent' },
      { fx: 'rise', at: 'feet' },
      { fx: 'sparks', at: 'caster', ink: 0xffffff, size: 0.6, count: 14 },
    ],
  },
  'albatross.tempestDive': {
    palette: ALBATROSS,
    release: [
      { fx: 'vortex', at: 'feet', size: 1.6 },
      { fx: 'feathers', at: 'feet', count: 14, size: 1.4 },
      { fx: 'shockwave', at: 'point', size: 1.6, life: 1.6 },
      { fx: 'pillar', at: 'point', ink: 'accent', size: 1.4 },
      { fx: 'implode', at: 'target', size: 2.5, life: 3 },
    ],
  },
};

const kingfisher: Record<string, AbilitySpec> = {
  'kingfisher.plunge': {
    palette: KINGFISHER,
    release: [
      { fx: 'trail', at: 'caster', axis: 'aim', size: 1.1 },
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'glow' },
      { fx: 'sparks', at: 'caster', axis: 'aim', ink: 'core', size: 0.8, count: 12 },
      { fx: 'ring', at: 'caster', axis: 'aim', ink: 'accent', size: 0.8 },
    ],
  },
  'kingfisher.glint': {
    palette: KINGFISHER,
    release: [
      { fx: 'bloom', at: 'caster', size: 1.3 },
      { fx: 'sparks', at: 'caster', ink: 'core', count: 16, size: 0.7 },
      { fx: 'implode', at: 'caster', size: 1.1 },
      { fx: 'ring', at: 'feet', ink: 'accent', size: 1 },
    ],
  },
  'kingfisher.spearBill': {
    palette: KINGFISHER,
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', size: 0.55, count: 5 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'accent', count: 3, size: 1.6 },
      { fx: 'flash', at: 'target', ink: 'core', size: 0.9 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.8 },
    ],
  },
  'kingfisher.riverstrike': {
    palette: KINGFISHER,
    cast: [
      { fx: 'implode', at: 'caster', size: 1.3, life: 2 },
      { fx: 'ring', at: 'point', ink: 'accent', size: 1.2, life: 2 },
      { fx: 'pillar', at: 'point', ink: 'glow', size: 0.8, life: 1.4 },
    ],
    release: [
      { fx: 'flash', at: 'target', size: 1.6 },
      { fx: 'shards', at: 'target', axis: 'aim', size: 1.3 },
      { fx: 'shockwave', at: 'point', ink: 'glow' },
      { fx: 'sparks', at: 'target', ink: 'accent', count: 14 },
    ],
    beam: { width: 0.1, life: 0.2, ink: 'accent' },
  },
};

const lyrebird: Record<string, AbilitySpec> = {
  'lyrebird.mendedSong': {
    palette: LYRE,
    release: [
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.8 },
      { fx: 'rise', at: 'point', ink: 'accent' },
      { fx: 'ring', at: 'point', size: 1.1 },
    ],
    beam: { width: 0.06, life: 0.35, ink: 'accent' },
  },
  'lyrebird.echoDouble': {
    palette: LYRE,
    release: [
      { fx: 'bloom', at: 'caster', size: 1.2 },
      { fx: 'feathers', at: 'caster', ink: 'accent', count: 10 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 1.1 },
      { fx: 'ring', at: 'feet', size: 1.2 },
    ],
  },
  'lyrebird.discord': {
    palette: LYRE,
    cast: [{ fx: 'ring', at: 'caster', axis: 'aim', size: 0.7 }],
    release: [
      { fx: 'shockwave', at: 'point', reach: true },
      { fx: 'ring', at: 'target', axis: 'aim', size: 2, life: 1.2 },
      { fx: 'ring', at: 'target', axis: 'aim', size: 3, life: 1.6 },
      { fx: 'sparks', at: 'target', ink: 'accent', count: 12 },
    ],
  },
  'lyrebird.grandChorus': {
    palette: LYRE,
    cast: [{ fx: 'implode', at: 'caster', size: 1.5 }],
    release: [
      { fx: 'shockwave', at: 'feet', reach: true, size: 1.2 },
      { fx: 'vortex', at: 'feet', size: 1.4 },
      { fx: 'motes', at: 'caster', ink: 'accent', count: 14 },
    ],
    end: [
      { fx: 'ring', at: 'feet', size: 3 },
      { fx: 'motes', at: 'caster', count: 8 },
    ],
    area: [{ fx: 'motes', at: 'point', ink: 'accent', count: 2, size: 0.8 }],
  },
};

const owl: Record<string, AbilitySpec> = {
  'owl.hush': {
    palette: OWL,
    release: [
      { fx: 'flash', at: 'caster', axis: 'aim', size: 0.8 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 0.8, life: 1.2 },
      { fx: 'feathers', at: 'caster', axis: 'aim', ink: 'accent', count: 4, size: 0.7 },
    ],
    projectile: {
      pieces: [
        { shape: 'ring', size: [0.26, 0.26, 0.26], face: 'forward', spin: 9, ink: 'glow', gain: 1.4 },
        { shape: 'sphere', size: [0.08, 0.08, 0.08], ink: 'core', gain: 1.8 },
        { shape: 'box', size: [0.14, 0.02, 0.4], at: [0.12, 0, -0.3], ink: 'accent' },
        { shape: 'box', size: [0.14, 0.02, 0.4], at: [-0.12, 0, -0.3], ink: 'accent' },
      ],
    },
    impact: [
      { fx: 'bloom', at: 'point', size: 1.4 },
      { fx: 'ring', at: 'point', size: 2.1 },
      { fx: 'feathers', at: 'point', ink: 'accent', count: 8 },
    ],
  },
  'owl.nightEyes': {
    palette: OWL,
    release: [
      { fx: 'shockwave', at: 'feet', reach: true, life: 2.5 },
      { fx: 'bloom', at: 'caster', ink: 'accent' },
      { fx: 'sparks', at: 'caster', ink: 'core', count: 8, size: 0.5 },
    ],
  },
  'owl.silentWing': {
    palette: OWL,
    release: [
      { fx: 'trail', at: 'caster', axis: 'up', size: 1.1 },
      { fx: 'feathers', at: 'feet', ink: 'accent', count: 12, size: 1.2 },
      { fx: 'ring', at: 'feet', size: 1.4 },
    ],
  },
  'owl.moonlitMark': {
    palette: OWL,
    cast: [
      { fx: 'implode', at: 'caster', size: 1.6, life: 4.8 },
      { fx: 'ring', at: 'feet', ink: 'accent', size: 1.2, life: 4.8 },
      { fx: 'bloom', at: 'caster', size: 0.8, life: 5 },
    ],
    release: [
      { fx: 'flash', at: 'caster', axis: 'aim', size: 1.6 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 3 },
      { fx: 'streaks', at: 'caster', axis: 'aim', ink: 'accent', count: 8, size: 1.5 },
    ],
    projectile: {
      pieces: [
        { shape: 'box', size: [0.06, 0.06, 2.2], at: [0, 0, -0.9], ink: 'core', gain: 2 },
        { shape: 'sphere', size: [0.15, 0.15, 0.15], ink: 'core', gain: 2 },
        { shape: 'ring', size: [0.3, 0.3, 0.3], face: 'forward', at: [0, 0, -0.2], spin: 14, ink: 'glow', gain: 1.4 },
        { shape: 'ring', size: [0.22, 0.22, 0.22], face: 'forward', at: [0, 0, -0.9], spin: -10, ink: 'accent' },
      ],
    },
    impact: [
      { fx: 'shockwave', at: 'point', axis: 'aim', size: 0.6 },
      { fx: 'flash', at: 'point', size: 1.4 },
      { fx: 'shards', at: 'point', axis: 'aim', ink: 'core', size: 1.1 },
    ],
  },
};

const pelican: Record<string, AbilitySpec> = {
  'pelican.gulp': {
    palette: PELICAN,
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', ink: 'accent', size: 0.5 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 1 },
      { fx: 'puff', at: 'caster', axis: 'aim', ink: 0x3a6a88, count: 4 },
    ],
  },
  'pelican.feedingFrenzy': {
    palette: PELICAN,
    release: [
      { fx: 'flash', at: 'caster', size: 1.2 },
      { fx: 'rise', at: 'feet' },
      { fx: 'ring', at: 'feet', size: 1.2 },
      { fx: 'sparks', at: 'caster', count: 12, size: 0.7 },
    ],
  },
  'pelican.bellyFlop': {
    palette: PELICAN,
    release: [
      { fx: 'puff', at: 'feet', ink: DUST, count: 4 },
      { fx: 'ring', at: 'point', ink: 'accent', size: 1.3, life: 2.5 },
      { fx: 'shockwave', at: 'point', ink: 'accent', reach: true, life: 1.6 },
      { fx: 'puff', at: 'point', ink: 0x3a6a88, count: 6, size: 1.3, life: 1.6 },
    ],
  },
  'pelican.bottomlessPouch': {
    palette: PELICAN,
    release: [
      { fx: 'shell', at: 'caster' },
      { fx: 'vortex', at: 'feet', size: 1.3 },
      { fx: 'shockwave', at: 'feet' },
      { fx: 'sparks', at: 'caster', count: 18 },
      { fx: 'flash', at: 'caster', size: 1.4 },
    ],
  },
};

const secretarybird: Record<string, AbilitySpec> = {
  'secretarybird.stompKick': {
    palette: SECRETARY,
    release: [
      { fx: 'fan', at: 'caster', axis: 'aim', size: 0.6 },
      { fx: 'flash', at: 'caster', axis: 'aim', ink: 'accent' },
      { fx: 'puff', at: 'feet', ink: DUST, count: 5 },
      { fx: 'ring', at: 'feet', size: 1 },
    ],
  },
  'secretarybird.longStride': {
    palette: SECRETARY,
    release: [
      { fx: 'trail', at: 'caster', axis: 'aim', ink: 'accent' },
      { fx: 'puff', at: 'feet', axis: 'back', ink: DUST, count: 5 },
      { fx: 'ring', at: 'feet', size: 0.9 },
    ],
  },
  'secretarybird.snakeStamp': {
    palette: SECRETARY,
    release: [
      { fx: 'puff', at: 'feet', ink: DUST, count: 3 },
      { fx: 'shockwave', at: 'point', reach: true, life: 1.5 },
      { fx: 'shards', at: 'point', axis: 'up', ink: 0x8a7a5a, count: 10, life: 1.5 },
      { fx: 'ring', at: 'point', ink: 'accent', size: 1.2, life: 2.5 },
    ],
  },
  'secretarybird.viperDance': {
    palette: SECRETARY,
    release: [
      { fx: 'vortex', at: 'feet', size: 1.1 },
      { fx: 'shockwave', at: 'point', ink: 'accent' },
      { fx: 'sparks', at: 'target', count: 16 },
      { fx: 'streaks', at: 'target', axis: 'up', ink: 'accent', count: 8 },
    ],
    beam: { width: 0.05, life: 2, ink: 'accent' },
  },
};

const starling: Record<string, AbilitySpec> = {
  'starling.murmuration': {
    palette: STARLING,
    release: [
      { fx: 'feathers', at: 'caster', axis: 'aim', count: 10 },
      { fx: 'ring', at: 'caster', axis: 'aim', size: 1.3 },
    ],
    projectile: { pieces: [...swarm(12, 1), { shape: 'sphere', size: [0.3, 0.3, 0.3], ink: 'glow', gain: 0.35 }] },
    impact: [
      { fx: 'feathers', at: 'point', count: 6 },
      { fx: 'puff', at: 'point', ink: DARK, count: 3 },
    ],
  },
  'starling.mob': {
    palette: STARLING,
    release: [
      { fx: 'feathers', at: 'point', count: 14, size: 1.3 },
      { fx: 'ring', at: 'point', reach: true, size: 2.4 },
      { fx: 'puff', at: 'point', ink: DARK, count: 5, size: 1.4 },
    ],
    area: [
      { fx: 'feathers', at: 'point', count: 2, size: 0.9 },
      { fx: 'sparks', at: 'point', ink: 'accent', count: 2, size: 0.5 },
    ],
  },
  'starling.scatter': {
    palette: STARLING,
    release: [
      { fx: 'feathers', at: 'caster', count: 16, size: 1.3 },
      { fx: 'trail', at: 'caster', axis: 'aim', ink: 'accent', size: 0.9 },
      { fx: 'puff', at: 'caster', ink: DARK, count: 4 },
      { fx: 'ring', at: 'feet', size: 1.1 },
    ],
  },
  'starling.blackSun': {
    palette: STARLING,
    cast: [
      { fx: 'implode', at: 'caster', size: 2, life: 3 },
      { fx: 'bloom', at: 'caster', ink: DARK, size: 1.5, life: 3 },
    ],
    release: [
      { fx: 'shockwave', at: 'feet', size: 2.5 },
      { fx: 'vortex', at: 'feet', size: 2 },
      { fx: 'feathers', at: 'caster', count: 20, size: 1.5 },
      { fx: 'flash', at: 'caster', size: 1.5 },
    ],
    area: [
      { fx: 'feathers', at: 'point', count: 3 },
      { fx: 'motes', at: 'point', ink: 'accent', count: 2, size: 0.7 },
    ],
  },
};

export const BATCH1: SpecTable = { ...shrike, ...albatross, ...kingfisher, ...lyrebird, ...owl, ...pelican, ...secretarybird, ...starling };
