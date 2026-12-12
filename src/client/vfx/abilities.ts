/**
 * The per-ability VFX spec API (docs/vfx-abilities.md). An AbilitySpec says, as data, what one ability looks like at
 * each stage: its wind-up (cast), its release (land), its end, its projectile's impact, a beam to its target, a model
 * for its projectiles and for its summons (traps, walls, turrets), and what lives inside its areas. Stages it leaves
 * out fall back to the derived signature (signatures.ts), so every ability always reads. Specs live in the batch
 * files under data/abilities/, one per artist; this module resolves them into spawns and models. Pure (no Three).
 */
import type { AbilityId } from '../../sim/core/contracts';
import type { Part } from './constants';
import { EMITTERS } from './data/emitters';
import type { EmitterName, InkRole } from './data/emitters';
import { REACH } from './data/vocabulary';
import type { Site } from './data/vocabulary';
import { BATCH1 } from './data/abilities/batch1';
import { BATCH2 } from './data/abilities/batch2';
import { BATCH3 } from './data/abilities/batch3';

/** A palette role or an explicit 0xRRGGBB. */
export type Ink = InkRole | number;
export type Axis = 'up' | 'down' | 'aim' | 'back';

/** One shared emitter fired at a site. */
export interface Emit {
  readonly fx: EmitterName;
  readonly at: Site;
  /** Default 'up'. 'aim' is from the caster's chest toward the point (the impact normal for impacts). */
  readonly axis?: Axis;
  /** Every part in this ink; default each part's own role. */
  readonly ink?: Ink;
  /** Scales sizes, lengths, speeds and scatter (default 1). */
  readonly size?: number;
  readonly count?: number;
  /** Scales lifetimes (default 1). */
  readonly life?: number;
  /** Also scale the end size by the ability's reach (its area or self range, REACH). */
  readonly reach?: boolean;
}

/**
 * A model piece in the entity's own frame: x right, y up, z forward (a projectile's travel, a summon's facing).
 * Shapes are the effect layers' unit shapes: sphere (radius 1), box (1 m cube), cone (apex at the origin, base at
 * z = 1), ring and band (radius 1, flat about y). `face: 'forward'` stands a ring or band up to face along z;
 * `flip` turns the piece about y (a cone pointing back). `spin` turns it about z (rad/s), `pulse` swells it.
 */
export interface ModelPiece {
  readonly shape: 'sphere' | 'box' | 'cone' | 'ring' | 'band' | 'cylinder';
  readonly size: readonly [number, number, number];
  readonly at?: readonly [number, number, number];
  readonly ink?: Ink;
  readonly gain?: number;
  readonly face?: 'up' | 'forward';
  readonly flip?: boolean;
  readonly spin?: number;
  readonly pulse?: number;
}
export interface ModelSpec {
  readonly pieces: readonly ModelPiece[];
  /** Projectiles: keep the glowing trail behind the model (default true). */
  readonly trail?: boolean;
}

export interface AbilitySpec {
  /** Overrides of the kit's colours for this ability. */
  readonly palette?: { readonly core?: number; readonly glow?: number; readonly accent?: number };
  readonly cast?: readonly Emit[];
  readonly release?: readonly Emit[];
  readonly end?: readonly Emit[];
  /** Where its projectile hits ('point' is the hit, 'aim' the surface normal). */
  readonly impact?: readonly Emit[];
  readonly beam?: { readonly width: number; readonly life?: number; readonly ink?: Ink };
  readonly projectile?: ModelSpec;
  readonly summon?: ModelSpec;
  /** Emitted at random points inside its areas every AREA_EMIT_EVERY s, over the friend-or-foe footprint. */
  readonly area?: readonly Emit[];
}
export type SpecTable = Readonly<Record<AbilityId, AbilitySpec>>;

export interface Palette {
  readonly core: number;
  readonly glow: number;
  readonly accent: number;
}
export interface Spawn {
  readonly at: Site;
  readonly axis: Axis;
  readonly parts: readonly Part[];
}
export interface ResolvedPiece extends Omit<ModelPiece, 'ink'> {
  readonly colour: number;
}
export interface Model {
  readonly pieces: readonly ResolvedPiece[];
  readonly trail: boolean;
}

/** Every spec, batch by batch; an id in two batches is a mistake the tests catch. */
export const SPECS: SpecTable = { ...BATCH1, ...BATCH2, ...BATCH3 };
export const SPEC_BATCHES: readonly SpecTable[] = [BATCH1, BATCH2, BATCH3];

const CHANNELS = 0xff;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;

/** A hex colour with each channel scaled by k. */
export function dimHex(hex: number, k: number): number {
  const c = (shift: number): number => Math.min(CHANNELS, Math.round(((hex >> shift) & CHANNELS) * k)) << shift;
  return c(RED_SHIFT) | c(GREEN_SHIFT) | c(0);
}

export const inkOf = (ink: Ink, p: Palette): number => (typeof ink === 'number' ? ink : p[ink]);

/** An Emit as spawnable parts. */
export function resolveEmit(e: Emit, p: Palette, reach: number): Spawn {
  const size = e.size ?? 1;
  const grow = e.reach && reach > 0 ? Math.min(REACH.max, Math.max(REACH.min, reach / REACH.per)) : 1;
  const parts = EMITTERS[e.fx].map((q): Part => {
    const { ink, dim, ...part } = q as typeof q & { ink?: InkRole; dim?: number; len?: number; scatter?: number };
    return {
      ...part,
      colour: dimHex(inkOf(e.ink ?? ink ?? 'glow', p), dim ?? 1),
      count: e.count ?? part.count,
      s0: part.s0 * size,
      s1: part.s1 * size * grow,
      speed: part.speed * size,
      life: part.life * (e.life ?? 1),
      ...(part.len !== undefined && { len: part.len * size }),
      ...(part.scatter !== undefined && { scatter: part.scatter * size }),
    };
  });
  return { at: e.at, axis: e.axis ?? 'up', parts };
}

export const resolveModel = (m: ModelSpec, p: Palette): Model => ({
  trail: m.trail ?? true,
  pieces: m.pieces.map(({ ink, ...piece }) => ({ ...piece, colour: inkOf(ink ?? 'glow', p) })),
});

/** The spec of an ability, if an artist has written one. */
export const specOf = (id: AbilityId): AbilitySpec | undefined => SPECS[id];
