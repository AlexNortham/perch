/**
 * Ability signatures (gap audit 3 #4): each of the 96 abilities gets its own cast and landing read from the shared
 * vocabulary in data/vocabulary.ts, not 96 bespoke systems. The kit gives the colours (element) and the motes (motif);
 * the ability's own data gives the form (what it does) and the reach (how far its area goes); its slot gives the
 * scale, and the ultimate adds a shockwave. Built once from the hero registry; pure (no Three).
 */
import type { AbilityDef, AbilityId, Effect, HeroId, Magnitude } from '../../sim/core/contracts';
import { HEROES } from '../../sim/heroes/registry';
import type { Part } from './constants';
import { ELEMENTS, FORMS, KIT_IMPACT, KITS, MOTIF_EXTRA, MOTIFS, REACH, SLOT_SCALE, ULT } from './data/vocabulary';
import type { Element, Form, Motif, Piece, Site } from './data/vocabulary';

export interface Spawn {
  readonly at: Site;
  readonly axis: 'up' | 'aim';
  /** One part, as a list so the mapping hands it to FxSink.parts without allocating. */
  readonly parts: readonly [Part];
}
export interface Signature {
  readonly hero: HeroId;
  readonly slot: number;
  readonly element: Element;
  readonly motif: Motif;
  readonly form: Form;
  readonly start: readonly Spawn[];
  readonly land: readonly Spawn[];
  /** Beam width from the caster to the target on landing; 0 for none. */
  readonly beam: number;
  readonly core: number;
  readonly glow: number;
}
export interface Kit {
  readonly element: Element;
  readonly motif: Motif;
  readonly core: number;
  readonly glow: number;
  /** An ability projectile's impact. */
  readonly impact: readonly Spawn[];
}

const CHANNELS = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;

/** Every effect an ability can apply, nested ones included (areas, delays, projectiles' hits, channels). */
function effectsOf(def: AbilityDef): Effect[] {
  const out: Effect[] = [];
  const walk = (list: readonly Effect[] | undefined): void => {
    for (const e of list ?? []) {
      out.push(e);
      if (e.kind === 'area' || e.kind === 'delay') walk(e.effects);
      if (e.kind === 'projectile') walk(e.onHit);
    }
  };
  walk(def.effects);
  walk(def.selfEffects);
  walk(def.channelEffects);
  return out;
}

/** What an ability does, read from its data: the first rule that matches wins. */
export function formOf(def: AbilityDef): Form {
  const all = effectsOf(def);
  const top = [...def.effects, ...(def.selfEffects ?? [])];
  const has = (kind: Effect['kind'], list: readonly Effect[] = all): boolean => list.some((e) => e.kind === kind);
  if (has('dash', top) || has('teleport', top)) return 'dash';
  if (has('projectile', top)) return 'bolt';
  if (all.some((e) => e.kind === 'area' && e.shape.kind === 'cone')) return 'cone';
  if (has('shield', top)) return 'shield';
  if (has('heal')) return 'heal';
  if (has('summon', top) && def.targeting === 'point') return 'summon';
  if (def.targeting === 'point') return 'blast';
  if (def.targeting === 'unit') return 'link';
  if (def.targeting === 'direction') return 'cone';
  if (has('area') || def.channelS > 0) return 'nova';
  if (has('movementMode', top)) return 'mode';
  return 'buff';
}

function magnitude(def: AbilityDef, m: Magnitude): number {
  if (typeof m === 'number') return m;
  if (typeof m === 'string') return def.values[m] ?? 0;
  return magnitude(def, m.of);
}

/** How far the ability's area reaches (its first area's radius or length), else a self cast's range, else 0. */
export function reachOf(def: AbilityDef): number {
  for (const e of effectsOf(def)) {
    if (e.kind !== 'area') continue;
    const s = e.shape;
    switch (s.kind) {
      case 'sphere':
      case 'cylinder':
        return magnitude(def, s.radius);
      case 'ring':
        return magnitude(def, s.outer);
      case 'cone':
        return magnitude(def, s.length);
      default:
        return Math.max(s.size.x, s.size.z) / 2;
    }
  }
  return def.targeting === 'self' ? def.range : 0;
}

/** A hex colour with each channel scaled by k. */
function dimHex(hex: number, k: number): number {
  const c = (shift: number): number => Math.round(((hex >> shift) & CHANNELS) * k) << shift;
  return c(RED_SHIFT) | c(GREEN_SHIFT) | c(0);
}

function resolve(p: Piece, motif: Motif, colours: { core: number; glow: number }, scale: number, reach: number): Spawn {
  const colour = dimHex(p.ink === 'core' ? colours.core : colours.glow, p.dim ?? 1);
  if (p.part) {
    const grow = p.reach && reach > 0 ? Math.min(REACH.max, Math.max(REACH.min, reach / REACH.per)) : 1;
    const part: Part = {
      ...p.part,
      colour,
      s0: p.part.s0 * scale,
      s1: p.part.s1 * scale * grow,
      speed: p.part.speed * scale,
      ...(p.part.len !== undefined && { len: p.part.len * scale }),
      ...(p.part.scatter !== undefined && { scatter: p.part.scatter * scale }),
    };
    return { at: p.at, axis: p.axis, parts: [part] };
  }
  const m = MOTIFS[motif];
  const n = p.motes ?? { count: 0, speed: 0 };
  const part: Part = {
    shape: m.shape,
    count: Math.round(n.count * m.count),
    speed: n.speed * m.speed * scale,
    spread: n.spread ?? m.spread,
    s0: m.s0 * scale,
    s1: m.s1 * scale,
    life: m.life,
    colour,
    gravity: m.gravity,
    ...(m.len !== undefined && { len: m.len * scale }),
    ...(n.scatter !== undefined && { scatter: n.scatter * scale }),
  };
  return { at: p.at, axis: p.axis, parts: [part] };
}

function build(hero: HeroId, slot: number, def: AbilityDef): Signature {
  const { element, motif } = KITS[hero];
  const colours = ELEMENTS[element];
  const form = formOf(def);
  const f = FORMS[form];
  const scale = SLOT_SCALE[slot] ?? 1;
  const reach = reachOf(def);
  const land = f.land.map((p) => resolve(p, motif, colours, scale, reach));
  const extra = MOTIF_EXTRA[motif];
  const first = f.land.find((p) => p.at !== 'caster') ?? f.land[0];
  if (extra && first) land.push(resolve({ at: first.at, axis: 'up', ink: 'core', part: extra }, motif, colours, scale, reach));
  if (slot === SLOT_SCALE.length - 1) for (const p of ULT) land.push(resolve(p, motif, colours, 1, reach));
  return {
    hero,
    slot,
    element,
    motif,
    form,
    start: f.start.map((p) => resolve(p, motif, colours, scale, reach)),
    land,
    beam: f.beam * scale,
    core: colours.core,
    glow: colours.glow,
  };
}

const SIGNATURES = new Map<AbilityId, Signature>();
const KIT_BY_HERO = new Map<HeroId, Kit>();
for (const [hero, mod] of Object.entries(HEROES) as [HeroId, (typeof HEROES)[HeroId]][]) {
  mod.def.abilities.forEach((def, slot) => SIGNATURES.set(def.id, build(hero, slot, def)));
  const { element, motif } = KITS[hero];
  const colours = ELEMENTS[element];
  KIT_BY_HERO.set(hero, { element, motif, ...colours, impact: KIT_IMPACT.map((p) => resolve(p, motif, colours, 1, 0)) });
}

/** The ability's signature, or undefined for an id no bird has (the self-test's demo cast). */
export const signatureOf = (id: AbilityId): Signature | undefined => SIGNATURES.get(id);
/** A bird's kit (colours, motif, projectile impact). */
export const kitOf = (hero: HeroId): Kit | undefined => KIT_BY_HERO.get(hero);
/** The kit of the bird whose ability this is. */
export const kitOfAbility = (id: AbilityId | null | undefined): Kit | undefined => {
  const s = id ? SIGNATURES.get(id) : undefined;
  return s ? KIT_BY_HERO.get(s.hero) : undefined;
};
export const allSignatures = (): ReadonlyMap<AbilityId, Signature> => SIGNATURES;
