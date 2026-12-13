/**
 * Shared emitters for ability specs (docs/vfx-abilities.md): named bursts of the transient pool's parts, sized for a
 * bird-sized cast at `size` 1. An Emit scales them (size, count, life) and inks them; a part's own `ink` is its role
 * in the ability's palette (core: the hot centre, glow: the colour, accent: a second colour) unless the Emit overrides
 * it. `dim` darkens a part (additive, so dimmer is fainter). Sizes in metres, times in seconds.
 */
import type { Part } from '../constants';

export type InkRole = 'core' | 'glow' | 'accent';
export type EmitterPart = Omit<Part, 'colour' | 'tint'> & { readonly ink?: InkRole; readonly dim?: number };

export const EMITTERS = {
  /** A hot flash that shrinks away. */
  flash: [{ shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.4, s1: 0.05, life: 0.12, ink: 'core' }],
  /** A soft swelling bloom of colour. */
  bloom: [{ shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 0.9, life: 0.22, dim: 0.5 }],
  /** A ring that opens about the axis. */
  ring: [{ shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1.4, life: 0.25 }],
  /** A wide double ring along the ground: a landing, a slam, an area going off. */
  shockwave: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 4, life: 0.4 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2.4, life: 0.28, ink: 'core' },
  ],
  /** A ring that closes in: a wind-up. */
  implode: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 1.2, s1: 0.15, life: 0.25 },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.1, s1: 0.35, life: 0.25, ink: 'core', dim: 0.6 },
  ],
  /** Short streaks flung along the axis. */
  streaks: [{ shape: 'box', count: 6, speed: 9, spread: 0.3, s0: 0.06, s1: 0.01, len: 0.7, life: 0.14 }],
  /** Long streaks left behind along the axis (travel). */
  trail: [{ shape: 'box', count: 5, speed: 0, spread: 0.1, s0: 0.08, s1: 0.02, len: 2.2, life: 0.28, scatter: 0.45, back: true }],
  /** A cone burst along the axis: a fan of streaks and a ring that travels out. */
  fan: [
    { shape: 'box', count: 9, speed: 16, spread: 0.3, s0: 0.08, s1: 0.02, len: 1.4, life: 0.22 },
    { shape: 'ring', count: 1, speed: 6, spread: 0, s0: 0.3, s1: 2.4, life: 0.22 },
  ],
  /** A column of light up the axis. */
  pillar: [{ shape: 'box', count: 1, speed: 0, spread: 0, s0: 0.25, s1: 0.05, len: 3, life: 0.35, ink: 'core' }],
  /** A shell that settles round the caster. */
  shell: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 1.3, s1: 1, life: 0.3, dim: 0.35 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 1.5, s1: 0.9, life: 0.35 },
  ],
  /** Rings rising up the axis, narrowing: a vortex. */
  vortex: [{ shape: 'ring', count: 3, speed: 3.5, spread: 0, s0: 0.9, s1: 0.2, life: 0.5 }],
  /** Soft motes that float up. */
  motes: [{ shape: 'sphere', count: 8, speed: 2.5, spread: 0.8, s0: 0.14, s1: 0.04, life: 0.9, gravity: -1.5 }],
  /** Tiny sparks that fly and fall. */
  sparks: [{ shape: 'sphere', count: 10, speed: 5, spread: 0.9, s0: 0.06, s1: 0.01, life: 0.5, gravity: 9 }],
  /** Hard shards thrown along the axis. */
  shards: [{ shape: 'box', count: 8, speed: 8, spread: 0.7, s0: 0.07, s1: 0.02, len: 0.5, life: 0.4, gravity: 6 }],
  /** Feathers that drift and fall. */
  feathers: [{ shape: 'box', count: 8, speed: 2, spread: 1, s0: 0.09, s1: 0.05, len: 0.3, life: 1.4, gravity: 2.5 }],
  /** A dull puff: dust, smoke, fog, spray (ink it with an explicit grey or a dim colour). */
  puff: [{ shape: 'sphere', count: 5, speed: 1.5, spread: 1, s0: 0.2, s1: 0.6, life: 0.5, dim: 0.45 }],
  /** Rising sparks in a column (a buff taking hold). */
  rise: [
    { shape: 'sphere', count: 10, speed: 3.5, spread: 0.25, s0: 0.1, s1: 0.03, life: 0.7, scatter: 0.45, gravity: -2 },
    { shape: 'ring', count: 1, speed: 3, spread: 0, s0: 0.7, s1: 0.3, life: 0.45, ink: 'core' },
  ],
  /**
   * Batch 3 (for abilities whose effect lands later than any event: delays, channel pulses). Sizes as `size` 1:
   * a ring that closes from `size` metres onto its site over `life` seconds, with no centre (a pull, or a telegraph
   * that shuts as the blow lands).
   */
  converge: [{ shape: 'ring', count: 1, speed: 0, spread: 0, s0: 1, s1: 0.1, life: 1 }],
  /**
   * Debris that bursts out of the ground about `size` seconds later (0.55–1 × size), within about `size` metres of
   * its site: fired down into the floor (negative speed along the default 'up' axis), which hides it until it turns
   * and comes back up. Fire it at a ground site.
   */
  erupt: [{ shape: 'sphere', count: 8, speed: -2, spread: 0.2, s0: 0.12, s1: 0.26, life: 1.6, gravity: -4, scatter: 1, ink: 'core' }],
  /**
   * A ring that bursts up out of the ground about `size` seconds later (0.6–1 × size), already about 3 × size m
   * across, and opens as it lifts: the blast of a delayed burst (`reach` sizes it to the ability's area). Like
   * erupt, at a ground site with the default axis (a one-sided ring faces up, seen from above).
   */
  upheave: [{ shape: 'ring', count: 1, speed: -1.5, spread: 0, s0: 0.4, s1: 5.6, life: 1.6, gravity: -3, ink: 'core' }],
} as const satisfies Record<string, readonly EmitterPart[]>;
export type EmitterName = keyof typeof EMITTERS;

/** Area specs emit inside their areas this often (seconds). */
export const AREA_EMIT_EVERY = 0.25;
/** Areas wider than this (vision and aura spheres of 30 m and more) emit nothing. */
export const AREA_EMIT_MAX_RADIUS = 15;
/** Model pieces pulse at this rate (Hz). */
export const MODEL_PULSE_HZ = 2;
