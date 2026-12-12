/**
 * The ability VFX vocabulary (gap audit 3 #4, WP-I): every bird's kit reads in its own element colours and motif, and
 * each ability's form comes from its own data (signatures.ts). Sizes in metres, times in seconds, colours 0xRRGGBB.
 * Elements and motifs are PERCH's own (D-EP-002); no two birds share both.
 */
import type { HeroId } from '../../../sim/core/contracts';
import type { Part } from '../constants';

export type Element = 'ember' | 'sun' | 'venom' | 'bloom' | 'tide' | 'frost' | 'storm' | 'shadow' | 'rose' | 'earth' | 'moon' | 'gale';
/** `core` is the hot near-white centre of a flash, `glow` the saturated colour of rings, trails and motes. */
export const ELEMENTS: Readonly<Record<Element, { readonly core: number; readonly glow: number }>> = {
  ember: { core: 0xffd8a8, glow: 0xff6a1a },
  sun: { core: 0xfff2c0, glow: 0xffc21a },
  venom: { core: 0xecffb8, glow: 0xa8e030 },
  bloom: { core: 0xd2ffd8, glow: 0x46d860 },
  tide: { core: 0xc8e4ff, glow: 0x2a8cff },
  frost: { core: 0xf0fbff, glow: 0x8ad8ff },
  storm: { core: 0xdcdcff, glow: 0x6a6cff },
  shadow: { core: 0xe6ccff, glow: 0x9a40ff },
  rose: { core: 0xffd6ee, glow: 0xff4fae },
  earth: { core: 0xffe4bc, glow: 0xd08a3c },
  moon: { core: 0xf6f4ff, glow: 0xb4b4ec },
  gale: { core: 0xffffff, glow: 0xb8f0dc },
};

/**
 * A motif is the shape of a kit's motes: shards (fast thin streaks), feathers (slow streaks that drift down), orbs
 * (soft spheres that float up), sparks (tiny spheres that fall), rings (an extra shockwave on every landing) or
 * spirals (a vortex of rising rings on every landing). Speed, life and count scale the form's own mote numbers.
 */
export type Motif = 'shard' | 'feather' | 'orb' | 'spark' | 'ring' | 'spiral';
export interface MoteShape {
  readonly shape: 'box' | 'sphere';
  readonly s0: number;
  readonly s1: number;
  readonly len?: number;
  readonly speed: number;
  readonly life: number;
  readonly count: number;
  readonly gravity: number;
  readonly spread: number;
}
export const MOTIFS: Readonly<Record<Motif, MoteShape>> = {
  shard: { shape: 'box', s0: 0.06, s1: 0.01, len: 0.55, speed: 1.5, life: 0.7, count: 1, gravity: 0, spread: 0.5 },
  feather: { shape: 'box', s0: 0.09, s1: 0.04, len: 0.3, speed: 0.6, life: 1.6, count: 1, gravity: 2.5, spread: 1 },
  orb: { shape: 'sphere', s0: 0.15, s1: 0.04, speed: 0.8, life: 1.2, count: 1, gravity: -1.5, spread: 0.8 },
  spark: { shape: 'sphere', s0: 0.06, s1: 0.01, speed: 1.6, life: 0.7, count: 1.5, gravity: 9, spread: 0.9 },
  ring: { shape: 'sphere', s0: 0.1, s1: 0.02, speed: 1, life: 1, count: 1, gravity: 0, spread: 1 },
  spiral: { shape: 'sphere', s0: 0.1, s1: 0.02, speed: 0.9, life: 1.1, count: 1, gravity: -3, spread: 0.6 },
};

/** Each bird's kit: element and motif. Every (element, motif) pair is used once. */
export const KITS: Readonly<Record<HeroId, { readonly element: Element; readonly motif: Motif }>> = {
  shrike: { element: 'bloom', motif: 'shard' },
  albatross: { element: 'gale', motif: 'ring' },
  kingfisher: { element: 'tide', motif: 'shard' },
  lyrebird: { element: 'moon', motif: 'ring' },
  hornbill: { element: 'earth', motif: 'orb' },
  flamingo: { element: 'rose', motif: 'orb' },
  penguin: { element: 'frost', motif: 'shard' },
  puffin: { element: 'tide', motif: 'orb' },
  peacock: { element: 'storm', motif: 'feather' },
  vulture: { element: 'venom', motif: 'spiral' },
  swift: { element: 'gale', motif: 'feather' },
  hummingbird: { element: 'rose', motif: 'spark' },
  owl: { element: 'moon', motif: 'feather' },
  pelican: { element: 'sun', motif: 'orb' },
  secretarybird: { element: 'sun', motif: 'shard' },
  starling: { element: 'shadow', motif: 'feather' },
  cassowary: { element: 'storm', motif: 'ring' },
  toucan: { element: 'ember', motif: 'orb' },
  woodpecker: { element: 'earth', motif: 'shard' },
  nightjar: { element: 'shadow', motif: 'spiral' },
  frigatebird: { element: 'ember', motif: 'ring' },
  cockatoo: { element: 'venom', motif: 'ring' },
  swan: { element: 'frost', motif: 'feather' },
  kiwi: { element: 'bloom', motif: 'spiral' },
};

/**
 * Forms, from an ability's data: dash (dash, teleport), bolt (projectile), cone (a cone area or a forward hook),
 * shield, heal, link (a unit cast), summon, blast (a point cast), nova (a self area), mode (a movement mode) and buff
 * (a self buff).
 */
export type Form = 'dash' | 'bolt' | 'cone' | 'shield' | 'heal' | 'link' | 'summon' | 'blast' | 'nova' | 'mode' | 'buff';

/**
 * Where a piece spawns: the caster's chest, the caster's feet, the event's point, or the point at chest height (a unit
 * target). Its axis is up or the aim (caster's chest toward the point). `ink` picks the element colour; `dim` darkens
 * it (additive, so dimmer is fainter). `reach` pieces end at the ability's own reach (its range or area, clamped).
 */
export type Site = 'caster' | 'feet' | 'point' | 'target';
export interface Piece {
  readonly at: Site;
  readonly axis: 'up' | 'aim';
  readonly ink: 'core' | 'glow';
  readonly dim?: number;
  readonly reach?: boolean;
  /** A fixed part (its colour is the ink), or `motes`: this many of the kit's motif motes at this speed. */
  readonly part?: Omit<Part, 'colour'>;
  readonly motes?: { readonly count: number; readonly speed: number; readonly spread?: number; readonly scatter?: number };
}
export interface FormDef {
  /** At the wind-up ('start'); instant casts play it with the landing. */
  readonly start: readonly Piece[];
  /** When the effects land. */
  readonly land: readonly Piece[];
  /** A beam from the caster's chest to the target's chest on landing (width, 0 for none). */
  readonly beam: number;
}

const GATHER: readonly Piece[] = [
  { at: 'caster', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 1.1, s1: 0.15, life: 0.25 } },
  { at: 'caster', axis: 'up', ink: 'core', dim: 0.6, part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.1, s1: 0.35, life: 0.25 } },
];
const FLASH = (s0: number): Piece => ({ at: 'caster', axis: 'aim', ink: 'core', part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0, s1: 0.05, life: 0.12 } });

export const FORMS: Readonly<Record<Form, FormDef>> = {
  dash: {
    start: GATHER,
    land: [
      FLASH(0.45),
      { at: 'caster', axis: 'aim', ink: 'glow', part: { shape: 'box', count: 6, speed: 0, spread: 0.1, s0: 0.09, s1: 0.02, len: 2.4, life: 0.3, scatter: 0.5, back: true } },
      { at: 'feet', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2.2, life: 0.3 } },
      { at: 'feet', axis: 'up', ink: 'glow', motes: { count: 6, speed: 2.5 } },
    ],
    beam: 0,
  },
  bolt: {
    start: GATHER,
    land: [
      FLASH(0.4),
      { at: 'caster', axis: 'aim', ink: 'glow', part: { shape: 'ring', count: 1, speed: 2, spread: 0, s0: 0.15, s1: 1.2, life: 0.15 } },
      { at: 'caster', axis: 'aim', ink: 'glow', part: { shape: 'box', count: 4, speed: 8, spread: 0.25, s0: 0.06, s1: 0.01, len: 0.7, life: 0.12 } },
      { at: 'caster', axis: 'aim', ink: 'glow', motes: { count: 4, speed: 4, spread: 0.4 } },
    ],
    beam: 0,
  },
  cone: {
    start: GATHER,
    land: [
      FLASH(0.35),
      { at: 'caster', axis: 'aim', ink: 'glow', part: { shape: 'box', count: 9, speed: 16, spread: 0.3, s0: 0.08, s1: 0.02, len: 1.4, life: 0.22 } },
      { at: 'caster', axis: 'aim', ink: 'glow', part: { shape: 'ring', count: 1, speed: 6, spread: 0, s0: 0.3, s1: 2.4, life: 0.22 } },
      { at: 'caster', axis: 'aim', ink: 'core', part: { shape: 'ring', count: 1, speed: 3, spread: 0, s0: 0.2, s1: 1.2, life: 0.15 } },
      { at: 'caster', axis: 'aim', ink: 'glow', motes: { count: 8, speed: 9, spread: 0.35 } },
    ],
    beam: 0,
  },
  shield: {
    start: GATHER,
    land: [
      FLASH(0.5),
      { at: 'caster', axis: 'up', ink: 'glow', dim: 0.35, part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 1.3, s1: 1, life: 0.3 } },
      { at: 'caster', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 1.5, s1: 0.9, life: 0.35 } },
      { at: 'feet', axis: 'up', ink: 'core', part: { shape: 'ring', count: 1, speed: 3, spread: 0, s0: 0.9, s1: 1.1, life: 0.4 } },
      { at: 'caster', axis: 'up', ink: 'glow', motes: { count: 8, speed: 2, scatter: 0.6 } },
    ],
    beam: 0,
  },
  heal: {
    start: GATHER,
    land: [
      { at: 'target', axis: 'up', ink: 'core', part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 0.1, life: 0.15 } },
      { at: 'point', axis: 'up', ink: 'glow', reach: true, part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 1.6, life: 0.4 } },
      { at: 'point', axis: 'up', ink: 'glow', motes: { count: 12, speed: 3, spread: 0.2, scatter: 0.5 } },
    ],
    beam: 0.06,
  },
  link: {
    start: GATHER,
    land: [
      FLASH(0.3),
      { at: 'target', axis: 'up', ink: 'core', part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.45, s1: 0.08, life: 0.15 } },
      { at: 'target', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1.3, life: 0.25 } },
      { at: 'target', axis: 'up', ink: 'glow', motes: { count: 6, speed: 3 } },
    ],
    beam: 0.08,
  },
  summon: {
    start: GATHER,
    land: [
      FLASH(0.3),
      { at: 'point', axis: 'up', ink: 'core', part: { shape: 'box', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 0.05, len: 3, life: 0.35 } },
      { at: 'point', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.4, s1: 2.4, life: 0.35 } },
      { at: 'point', axis: 'up', ink: 'glow', dim: 0.7, part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.6, s1: 0.1, life: 0.2 } },
      { at: 'point', axis: 'up', ink: 'glow', motes: { count: 8, speed: 3, spread: 0.4 } },
    ],
    beam: 0,
  },
  blast: {
    start: GATHER,
    land: [
      FLASH(0.3),
      { at: 'point', axis: 'up', ink: 'glow', reach: true, part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 3.5, life: 0.4 } },
      { at: 'point', axis: 'up', ink: 'core', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2, life: 0.25 } },
      { at: 'point', axis: 'up', ink: 'core', part: { shape: 'box', count: 1, speed: 0, spread: 0, s0: 0.22, s1: 0.04, len: 2.6, life: 0.3 } },
      { at: 'point', axis: 'up', ink: 'glow', dim: 0.7, part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.9, s1: 0.2, life: 0.2 } },
      { at: 'point', axis: 'up', ink: 'glow', motes: { count: 10, speed: 4, spread: 0.6 } },
    ],
    beam: 0,
  },
  nova: {
    start: GATHER,
    land: [
      { at: 'caster', axis: 'up', ink: 'glow', dim: 0.8, part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.7, s1: 0.15, life: 0.18 } },
      { at: 'feet', axis: 'up', ink: 'glow', reach: true, part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 5, life: 0.4 } },
      { at: 'feet', axis: 'up', ink: 'core', reach: true, part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 3, life: 0.3 } },
      { at: 'caster', axis: 'up', ink: 'glow', motes: { count: 12, speed: 5, spread: 1 } },
    ],
    beam: 0,
  },
  mode: {
    start: GATHER,
    land: [
      FLASH(0.35),
      { at: 'feet', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.4, s1: 2, life: 0.35 } },
      { at: 'caster', axis: 'up', ink: 'glow', part: { shape: 'box', count: 6, speed: 5, spread: 1, s0: 0.06, s1: 0.01, len: 0.9, life: 0.3 } },
      { at: 'feet', axis: 'up', ink: 'glow', motes: { count: 8, speed: 2.5 } },
    ],
    beam: 0,
  },
  buff: {
    start: GATHER,
    land: [
      FLASH(0.35),
      { at: 'feet', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 1.4, life: 0.3 } },
      { at: 'feet', axis: 'up', ink: 'core', part: { shape: 'ring', count: 1, speed: 3, spread: 0, s0: 0.7, s1: 0.3, life: 0.45 } },
      { at: 'feet', axis: 'up', ink: 'glow', part: { shape: 'ring', count: 1, speed: 2, spread: 0, s0: 0.9, s1: 0.4, life: 0.5 } },
      { at: 'feet', axis: 'up', ink: 'glow', motes: { count: 10, speed: 3.5, spread: 0.25, scatter: 0.45 } },
    ],
    beam: 0,
  },
};

/** Motif extras on a form's first landing site: a second shockwave (ring) or a rising vortex (spiral). */
export const MOTIF_EXTRA: Readonly<Partial<Record<Motif, Omit<Part, 'colour'>>>> = {
  ring: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 2.6, life: 0.35 },
  spiral: { shape: 'ring', count: 3, speed: 3.5, spread: 0, s0: 0.9, s1: 0.2, life: 0.5 },
};

/** Slot scales (sizes, speeds, scatter) so no two abilities in a kit read the same; the ultimate also gets ULT. */
export const SLOT_SCALE: readonly number[] = [0.85, 1, 1.15, 1.45];
export const ULT: readonly Piece[] = [
  { at: 'feet', axis: 'up', ink: 'glow', dim: 0.8, part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.6, s1: 6, life: 0.5 } },
  { at: 'caster', axis: 'up', ink: 'core', part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.8, s1: 0.12, life: 0.18 } },
];
/** `reach` pieces end at reach / REACH.per of their own size, clamped to REACH.min..max times it. */
export const REACH = { per: 6, min: 0.6, max: 1.6 } as const;
/** Ability projectiles' impact, in the owner's kit (projectile.impact carries no ability id). */
export const KIT_IMPACT: readonly Piece[] = [
  { at: 'point', axis: 'aim', ink: 'core', part: { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 0.05, life: 0.1 } },
  { at: 'point', axis: 'aim', ink: 'glow', part: { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.15, s1: 1.1, life: 0.2 } },
  { at: 'point', axis: 'aim', ink: 'glow', motes: { count: 6, speed: 5 } },
];
/** A beam lasts this long and fades. */
export const BEAM_LIFE = 0.25;
