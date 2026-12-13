/** VFX presentation constants (D-EP-009). Colours are 0xRRGGBB sRGB; sizes in metres, times in seconds. */
import { ALLY_TEAL, ENEMY_RED } from '../app/palette';

export type Shape = 'box' | 'sphere' | 'cylinder' | 'cone' | 'ring' | 'band';

/** Instance capacity per shape: a full instanced mesh drops new effects instead of growing. */
export const CAPACITY: Readonly<Record<Shape, number>> = { box: 1024, sphere: 1024, cylinder: 128, cone: 64, ring: 256, band: 128 };
/** Transient effect records (tracers, sparks, puffs, rings); the oldest is overwritten when all are live. */
export const TRANSIENT_CAPACITY = 1024;
export const HIT_FLASH_CAPACITY = 16;
export const MAX_TETHERS = 16;

/**
 * Weapons (GDD §14.4, §14.7, D-DIR-018): a bright streak with a round head flies from the muzzle to the hit with a faint
 * trail behind it. Talon tracers are white-gold; enemy shots carry a red tint.
 */
export const TRACER = {
  ally: 0xfff0b8,
  enemy: 0xff8a7a,
  /** Core width: 0.045 m is about 4.3 px at 10 m at 1080p and the 90° view (D-DIR-018: 3–6 px near). */
  width: 0.045,
  /** The bright streak (D-DIR-018: 3–6 m); gun classes scale it within that. */
  coreLength: 4.5,
  /** The round head's radius in core widths. */
  headScale: 1.6,
  /** The core is this much brighter than its colour (above the bloom threshold, so it glows). */
  coreGain: 2.4,
  trailLength: 4,
  trailDim: 0.22,
  /**
   * Nominal m/s of the head. The flight is then stretched or squeezed so the streak is on screen for minLife–maxLife
   * whatever the range (D-DIR-018: 0.1–0.15 s): a 10 m shot slows to 121 m/s, a 60 m miss speeds up to 430 m/s.
   */
  speed: 300,
  minLife: 0.12,
  maxLife: 0.15,
  /** The core starts this far past the muzzle, so the first frame is not a wide bar beside the camera. */
  skip: 1.5,
  /** Length of a hitscan shot that hit nothing. */
  missLength: 60,
  /** Fledglings and structures: wider, in the team's light colour. */
  unitWidth: 0.04,
  structureWidth: 0.12,
} as const;

/**
 * Gun classes (WP-I, gap audit 3 #3), read from a bird's WeaponDef by `gunClass`: three or more pellets is a shotgun,
 * 8+ shots a second an automatic, 2.2 or fewer a marksman's rifle, the rest rifles and pistols.
 */
export type GunClass = 'rifle' | 'auto' | 'shotgun' | 'marksman';
export const GUN_CLASS = { shotgunPellets: 3, autoRate: 8, marksmanRate: 2.2 } as const;
/**
 * Per class: the muzzle burst, the tracer's width and streak length as multiples of TRACER's (every streak stays 3–6 m
 * and every core 3–6 px at 10 m), and the local bird's own muzzle flash scale (it sits 3 m from the camera).
 */
export const GUN = {
  rifle: { muzzle: 'muzzleRifle', width: 1, length: 1 },
  auto: { muzzle: 'muzzleAuto', width: 0.8, length: 0.8 },
  shotgun: { muzzle: 'muzzleShotgun', width: 0.75, length: 0.7 },
  marksman: { muzzle: 'muzzleMarksman', width: 1.3, length: 1.3 },
} as const satisfies Record<GunClass, { muzzle: string; width: number; length: number }>;
export const LOCAL_MUZZLE_SCALE = 0.6;

/**
 * Camera recoil per gun class (WP-I owns the timing; WP-L's recoil pose reads `recoverS`). Each shot kicks to full and
 * the kick returns to rest within recoverS of the last shot, easing out (k²). The kick never turns the view, so the
 * crosshair stays on the sim's aim ray (the app sends the camera's ray as the shot's sight): `lift` raises the camera
 * and its target together (m), `push` moves it in along its own ray (m), `fov` narrows the view by that fraction, and
 * `sway` shifts it sideways, alternating shot to shot (m).
 */
export const RECOIL = {
  recoverS: 0.25,
  rifle: { lift: 0.06, push: 0.14, fov: 0.02, sway: 0.01 },
  auto: { lift: 0.03, push: 0.06, fov: 0.008, sway: 0.025 },
  shotgun: { lift: 0.12, push: 0.3, fov: 0.045, sway: 0 },
  marksman: { lift: 0.1, push: 0.26, fov: 0.035, sway: 0 },
} as const;
/** A unit or structure shot from further than this is drawn as a tracer, nearer as a melee swipe. */
export const RANGED_DISTANCE = 5;
export const RANGED_TYPES: readonly string[] = ['slinger', 'mender', 'turret'];
/** Where on a unit a shot or swipe starts, above its feet. */
export const CHEST = { hero: 1.2, unit: 0.8, structure: 3 } as const;
export const HEAD = { hero: 2.2, unit: 1.4 } as const;

export const PROJECTILE = {
  /** Visual size multiplier on the sim radius, and a floor so bullets stay visible at range. */
  scale: 1.4,
  minRadius: 0.1,
  /** Radius from which a projectile also gets a soft glow shell (ability projectiles). */
  glowFrom: 0.3,
  glowScale: 1.5,
  trailPerSpeed: 0.035,
  trailMax: 4,
  coreAlly: 0xffffff,
  coreEnemy: 0xffb0a0,
} as const;

/**
 * A struck entity flashes white for a moment; at most maxRadius, so a structure never fills the view (§10.7). Small
 * and short since gap audit 3: the impact's own flash and sparks carry the hit, this only says "that one".
 */
export const HIT_FLASH = { life: 0.08, colour: 0xffffff, scale: 0.9, minRadius: 0.3, maxRadius: 0.7, lift: 0.9 } as const;

/** Seed pods (GDD §8.2): rise 0.6 s, ripe 1.4 s, then wither. */
export const POD = {
  riseS: 0.6,
  ripeS: 1.4,
  witherS: 0.4,
  radius: 0.24,
  halo: 2.1,
  pulseHz: 2.2,
  pulseDepth: 0.18,
  /** Gold for the side that can secure it, grey-blue for the side that can deny it. */
  secure: 0xffc83a,
  deny: 0x7a8cd8,
  risingDim: 0.5,
} as const;

/** Areas: the sim view gives a radius and a shape only (interface request), so sizes derive from the radius. */
/**
 * Areas (§10.7, G17): a ground footprint at most 25 % strong and a thin bright rim in the friend-or-foe colour; no
 * standing volumes. The rim is a band this tall (about 4 px at 10 m) or, for boxes and cones, edge strips this wide.
 */
export const AREA = {
  fill: 0.16,
  rim: 1,
  rimAllyDim: 0.7,
  rimHeight: 0.04,
  rimWidth: 0.05,
  fillHeight: 0.02,
  /**
   * Areas larger than this (vision and aura spheres of 30 m and more) get only their rim: a fill that size would tint
   * the whole street the friend-or-foe colour.
   */
  fillMaxRadius: 8,
  coneHalfAngleDeg: 30,
  boxWidthPerRadius: 0.7,
  boxLengthPerRadius: 1.7,
  ringLift: 0.06,
  pulseHz: 1.2,
  pulseDepth: 0.2,
} as const;

/** Melee pose cues drawn from EntityView.meleePose while it lasts. */
export const MELEE = {
  height: 1.2,
  reach: 1.6,
  chargeHz: 4,
  chargeRadius: 0.22,
  guardRadius: 0.9,
  lightLunge: 1.6,
  heavyLunge: 2.4,
  charge: 0xffd27a,
  light: 0xffffff,
  heavy: 0xffe9a0,
  parry: 0xbfeaff,
} as const;

/** Summon placeholders (until the Technical Artist models them). */
export const SUMMON = {
  trap: { radiusScale: 1.4, height: 0.25, colourDim: 0.6 },
  turret: { height: 1.4, radiusScale: 0.9 },
  wall: { width: 4, height: 3, depth: 0.5 },
  fill: 0.35,
} as const;

/** A held barrier: two thin pale bands about the bird, at the chest and the shoulders, pulsing slowly. */
export const BARRIER = {
  colour: 0xcfe8ff,
  alpha: 0.55,
  minRadius: 0.6,
  radiusScale: 1.6,
  bandHeight: 0.04,
  chest: 0.9,
  shoulders: 1.5,
  pulseHz: 1.5,
  pulseDepth: 0.25,
} as const;

export const TETHER = { width: 0.09, pulseHz: 6, pulseDepth: 0.4, ally: ALLY_TEAL, enemy: ENEMY_RED } as const;

/** Status markers, from ViewFlag.Stunned/Silenced and the hero's StatusView ids. */
export const MARKER = {
  stun: 0xffe14a,
  silence: 0xb070ff,
  disarm: 0xff9a3a,
  root: 0x66d06a,
  slow: 0x5ad2ff,
  grounded: 0xb08a5a,
  orbitRadius: 0.45,
  orbitHz: 1.6,
  dot: 0.1,
  ringScale: 1.8,
  ringLift: 0.08,
} as const;
/** Hero status ids (src/sim/data/combat.ts) that get a marker. */
export const STATUS_MARKERS: Readonly<Record<string, keyof typeof MARKER_BITS>> = {
  stun: 'stun',
  silence: 'silence',
  disarm: 'disarm',
  root: 'root',
  slow: 'slow',
  grounded: 'grounded',
};
export const MARKER_BITS = { stun: 1, silence: 2, disarm: 4, root: 8, slow: 16, grounded: 32 } as const;

/** Movement: slide sparks and Updraft wind are spawned every so often while the flag is up. */
export const SLIDE_SPARK_EVERY = 0.04;
export const WIND_EVERY = 0.05;
export const WIND_RADIUS = 1.2;
/**
 * Movement techniques (W11 events, D-PHYS-003): dust puffs every SLIDE_DUST_EVERY while sliding, a streak trail every
 * DASH_TRAIL_EVERY while dashing and speed lines every CARRY_EVERY while a bird carries momentum (others' birds; the
 * local bird's are drawn in screen space by render/ride.ts at CARRY.level of a ride's strength).
 */
export const SLIDE_DUST_EVERY = 0.08;
export const DASH_TRAIL_EVERY = 0.03;
export const CARRY_EVERY = 0.06;
export const CARRY = { level: 0.6, lineRadius: 0.7 } as const;
/** Landings scale with fall speed: dust at fallSpeed / ref, clamped; hard landings from 1 up. */
export const LAND_FX = { ref: 8, min: 0.5, max: 1.4, hardRef: 12, hardMax: 1.8 } as const;

export const SELF_TEST = {
  /** Effects age at this fraction of real time in the self-test so a screenshot catches them alive. */
  timeScale: 0.04,
  /** Seconds between repeats of the synthetic events. */
  repeatS: 2,
  fakeBase: 900000,
} as const;

/**
 * One burst is a few parts. `tint` parts take the caller's colour (team colour for casts). A part spawns `count`
 * records: spheres and boxes fly along a direction blended between the burst axis and a random one (`spread` 0..1),
 * rings expand about the axis. Boxes are streaks of length `len` along that direction.
 */
export interface Part {
  readonly shape: 'box' | 'sphere' | 'ring';
  readonly count: number;
  readonly speed: number;
  readonly spread: number;
  readonly s0: number;
  readonly s1: number;
  readonly len?: number;
  readonly life: number;
  readonly colour: number;
  readonly tint?: boolean;
  readonly gravity?: number;
  readonly scatter?: number;
  /** Streaks that trail behind the burst axis (the direction of travel) instead of flying out along it. */
  readonly back?: boolean;
}

export const BURSTS = {
  /**
   * Muzzle flashes by gun class (gap audit 3 #3): a hot core, a soft glow, a flare ring about the barrel and a star of
   * short streaks, all gone within a tenth of a second; shotguns and marksman rifles also leave a puff of smoke.
   */
  muzzleRifle: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.14, s1: 0.04, life: 0.07, colour: 0xfff4d0 },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 0.18, life: 0.09, colour: 0x6a4818 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.06, s1: 0.28, life: 0.07, colour: 0xffd27a },
    { shape: 'box', count: 4, speed: 4, spread: 0.4, s0: 0.045, s1: 0.01, len: 0.42, life: 0.08, colour: 0xffe08a },
  ],
  muzzleAuto: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.1, s1: 0.03, life: 0.05, colour: 0xfff4d0 },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 0.12, life: 0.06, colour: 0x5a3c14 },
    { shape: 'box', count: 2, speed: 3, spread: 0.35, s0: 0.035, s1: 0.01, len: 0.3, life: 0.05, colour: 0xffe08a },
  ],
  muzzleShotgun: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 0.05, life: 0.08, colour: 0xfff4d0 },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.45, s1: 0.25, life: 0.1, colour: 0x7a4c14 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.08, s1: 0.45, life: 0.08, colour: 0xffc860 },
    { shape: 'box', count: 7, speed: 5, spread: 0.55, s0: 0.05, s1: 0.01, len: 0.5, life: 0.09, colour: 0xffd070 },
    { shape: 'sphere', count: 2, speed: 1.2, spread: 0.4, s0: 0.12, s1: 0.42, life: 0.45, colour: 0x2e2c28, gravity: -0.6 },
  ],
  muzzleMarksman: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.18, s1: 0.04, life: 0.08, colour: 0xfff8e0 },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.4, s1: 0.22, life: 0.11, colour: 0x6a4818 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.08, s1: 0.5, life: 0.1, colour: 0xffe0a0 },
    { shape: 'box', count: 1, speed: 0, spread: 0, s0: 0.07, s1: 0.01, len: 1.2, life: 0.08, colour: 0xfff0c0 },
    { shape: 'box', count: 4, speed: 5, spread: 0.6, s0: 0.04, s1: 0.01, len: 0.4, life: 0.08, colour: 0xffe08a },
    { shape: 'sphere', count: 2, speed: 1, spread: 0.3, s0: 0.1, s1: 0.36, life: 0.4, colour: 0x2e2c28, gravity: -0.6 },
  ],
  /** Impacts: a hot pinpoint flash, sparks that streak and fall, and a puff of what was hit. */
  impactWorld: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.15, s1: 0.03, life: 0.06, colour: 0xfff2c8 },
    { shape: 'box', count: 6, speed: 7, spread: 0.7, s0: 0.035, s1: 0.01, len: 0.22, life: 0.22, colour: 0xffd890, gravity: 14 },
    { shape: 'sphere', count: 2, speed: 1, spread: 0.5, s0: 0.16, s1: 0.5, life: 0.35, colour: 0x5a5648 },
  ],
  impactBody: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 0.04, life: 0.07, colour: 0xffffff },
    { shape: 'box', count: 5, speed: 6, spread: 0.8, s0: 0.035, s1: 0.01, len: 0.2, life: 0.18, colour: 0xfff0d0, gravity: 10 },
    { shape: 'sphere', count: 3, speed: 1.4, spread: 1, s0: 0.1, s1: 0.28, life: 0.4, colour: 0x8a8070, gravity: 1.5 },
  ],
  impactStructure: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.18, s1: 0.04, life: 0.06, colour: 0xfff2c8 },
    { shape: 'box', count: 5, speed: 6, spread: 0.9, s0: 0.08, s1: 0.04, len: 0.2, life: 0.4, colour: 0xc8b890, gravity: 14 },
    { shape: 'sphere', count: 2, speed: 1, spread: 0.6, s0: 0.3, s1: 0.7, life: 0.4, colour: 0x6e6a58 },
  ],
  /**
   * The beak-shot flash (GDD §14.4), the crit read: a gold burst on the head with a double ring and a star of gold
   * streaks, bigger and goldener than any body hit.
   */
  beakFlash: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.55, s1: 0.08, life: 0.14, colour: 0xffd23a },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1.4, life: 0.2, colour: 0xffc21f },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.1, s1: 0.8, life: 0.14, colour: 0xfff0a0 },
    { shape: 'box', count: 8, speed: 9, spread: 1, s0: 0.06, s1: 0.01, len: 0.55, life: 0.18, colour: 0xffe27a },
  ],
  podSecured: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 1.8, life: 0.25, colour: 0xffd75a },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2.6, life: 0.35, colour: 0xffe9a0 },
    { shape: 'sphere', count: 10, speed: 4, spread: 1, s0: 0.12, s1: 0.02, life: 0.6, colour: 0xffd23a, gravity: -3 },
  ],
  podDenied: [
    { shape: 'sphere', count: 6, speed: 2, spread: 1, s0: 0.3, s1: 0.7, life: 0.5, colour: 0x6a7488 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 1.4, s1: 0.2, life: 0.22, colour: 0x7d8aa5 },
  ],
  dust: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2.2, life: 0.35, colour: 0x8a826c },
    { shape: 'sphere', count: 6, speed: 2.5, spread: 1, s0: 0.25, s1: 0.6, life: 0.4, colour: 0x7a7260 },
  ],
  jump: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1.1, life: 0.25, colour: 0x8a826c },
    { shape: 'sphere', count: 3, speed: 1.5, spread: 1, s0: 0.15, s1: 0.4, life: 0.3, colour: 0x7a7260 },
  ],
  teleport: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 1.2, s1: 0.1, life: 0.2, colour: 0xd8c8ff },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2, life: 0.3, colour: 0xb89aff },
  ],
  death: [{ shape: 'sphere', count: 8, speed: 3, spread: 1, s0: 0.3, s1: 0.8, life: 0.6, colour: 0xa8a090, gravity: 1 }],
  castFlash: [
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.8, s1: 0.1, life: 0.15, colour: 0xffffff, tint: true },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1.6, life: 0.25, colour: 0xffffff, tint: true },
  ],
  abilityLand: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 4, life: 0.35, colour: 0xffffff, tint: true },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 1, s1: 0.2, life: 0.2, colour: 0xffffff, tint: true },
  ],
  swipe: [
    { shape: 'box', count: 3, speed: 0, spread: 0.45, s0: 0.1, s1: 0.02, len: 1.4, life: 0.12, colour: 0xffffff, tint: true, scatter: 0.35 },
  ],
  swipeHeavy: [
    { shape: 'box', count: 5, speed: 0, spread: 0.5, s0: 0.16, s1: 0.03, len: 2.2, life: 0.18, colour: 0xffffff, tint: true, scatter: 0.5 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 1.8, life: 0.2, colour: 0xffe9a0 },
  ],
  parry: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1.8, life: 0.25, colour: 0xbfeaff },
    { shape: 'box', count: 5, speed: 7, spread: 1, s0: 0.05, s1: 0.01, len: 0.4, life: 0.2, colour: 0xe8f8ff },
  ],
  whiff: [{ shape: 'box', count: 2, speed: 0, spread: 0.3, s0: 0.04, s1: 0.01, len: 1.2, life: 0.1, colour: 0xdddddd, tint: true, scatter: 0.2 }],
  parryStart: [{ shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.1, s1: 1, life: 0.15, colour: 0x9fd0e8 }],
  parryWhiff: [{ shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.8, s1: 0.2, life: 0.2, colour: 0x707880 }],
  structureBlast: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 6, life: 0.4, colour: 0xffffff, tint: true },
    { shape: 'sphere', count: 10, speed: 5, spread: 1, s0: 0.3, s1: 0.9, life: 0.5, colour: 0xffe9a0, gravity: 2 },
  ],
  /** Axis = the direction of travel; the streak trails behind. */
  dash: [
    { shape: 'box', count: 6, speed: 0, spread: 0.1, s0: 0.09, s1: 0.02, len: 2.6, life: 0.24, colour: 0xdff6ff, scatter: 0.55, back: true },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.6, s1: 0.1, life: 0.12, colour: 0xbfe6ff },
  ],
  slideSpark: [{ shape: 'sphere', count: 2, speed: 3, spread: 0.7, s0: 0.07, s1: 0.01, life: 0.18, colour: 0xffd27a, gravity: 10 }],
  /** Axis = up: rising streaks. */
  wind: [{ shape: 'box', count: 2, speed: 7, spread: 0, s0: 0.025, s1: 0.01, len: 1.2, life: 0.5, colour: 0x6f7780, scatter: WIND_RADIUS }],
  updraftBoost: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2.4, life: 0.3, colour: 0xdfeeff },
    { shape: 'box', count: 8, speed: 9, spread: 0.1, s0: 0.03, s1: 0.01, len: 1.4, life: 0.4, colour: 0x8a8f98, scatter: 1 },
  ],
  wallSlam: [
    { shape: 'sphere', count: 6, speed: 4, spread: 1, s0: 0.3, s1: 0.8, life: 0.4, colour: 0x8a826c },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2.5, life: 0.25, colour: 0xffe9a0 },
  ],
  /**
   * Movement techniques (W11): pale air streaks and rings for moves through the air, warm grey dust and chips for moves
   * off the ground and walls; all short so a chain of moves never clutters the street.
   */
  /** Axis = backwards from the dash: dust kicked up behind a ground dash. */
  dashKick: [
    { shape: 'sphere', count: 4, speed: 3, spread: 0.5, s0: 0.2, s1: 0.55, life: 0.35, colour: 0x6e6858 },
    { shape: 'box', count: 2, speed: 1, spread: 0.1, s0: 0.12, s1: 0.04, len: 1.4, life: 0.3, colour: 0x4a4436, scatter: 0.25 },
  ],
  /** Edge, corner and mantle boosts (axis = the launch): thin white speed streaks flung out and a grey dust puff. */
  boost: [
    { shape: 'box', count: 8, speed: 10, spread: 0.25, s0: 0.03, s1: 0.008, len: 1.1, life: 0.22, colour: 0xf0f6ff, scatter: 0.3 },
    { shape: 'sphere', count: 4, speed: 1.5, spread: 1, s0: 0.15, s1: 0.45, life: 0.4, colour: 0x5e5a52 },
  ],
  /** Axis = the dash direction (up or down included): streaks behind, a ring it bursts through, a flash. */
  airDash: [
    { shape: 'box', count: 7, speed: 0, spread: 0.12, s0: 0.08, s1: 0.02, len: 3, life: 0.28, colour: 0xe8f6ff, scatter: 0.5, back: true },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 1.6, life: 0.22, colour: 0xcfe8ff },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 0.1, life: 0.1, colour: 0xeaf6ff },
  ],
  dashEnd: [
    { shape: 'sphere', count: 3, speed: 1.5, spread: 1, s0: 0.15, s1: 0.4, life: 0.3, colour: 0x7a8088 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 0.9, life: 0.18, colour: 0xbfdfff },
  ],
  /** While dashing (axis = travel): two thin streaks behind. */
  dashTrail: [{ shape: 'box', count: 2, speed: 0, spread: 0.05, s0: 0.05, s1: 0.01, len: 1.6, life: 0.16, colour: 0xdff6ff, scatter: 0.4, back: true }],
  /** Axis = down: a ring of air under the feet and a little puff pushed down. */
  airJump: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 1.4, life: 0.25, colour: 0xdfeeff },
    { shape: 'sphere', count: 4, speed: 2, spread: 0.6, s0: 0.12, s1: 0.3, life: 0.35, colour: 0x8a96a8 },
  ],
  /** Axis = the hop's direction. */
  bunnyHop: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1, life: 0.2, colour: 0x8a826c },
    { shape: 'box', count: 3, speed: 0, spread: 0.1, s0: 0.05, s1: 0.01, len: 1.2, life: 0.2, colour: 0xdfeeff, scatter: 0.3, back: true },
  ],
  slideHop: [
    { shape: 'sphere', count: 5, speed: 3.5, spread: 0.5, s0: 0.15, s1: 0.45, life: 0.4, colour: 0x7a7260 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 1.4, life: 0.25, colour: 0x8a826c },
  ],
  /** Axis = the push off the wall: a ring on the wall, a puff and chips blown out of it. */
  wallJump: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.2, s1: 1.3, life: 0.25, colour: 0xcfd8e0 },
    { shape: 'sphere', count: 6, speed: 2.5, spread: 0.7, s0: 0.18, s1: 0.5, life: 0.45, colour: 0x7a7466 },
    { shape: 'box', count: 4, speed: 5, spread: 0.6, s0: 0.05, s1: 0.04, len: 0.12, life: 0.4, colour: 0xa89c80, gravity: 12 },
  ],
  /** Axis = down: streaks above the bird and a flash. */
  downDash: [
    { shape: 'box', count: 5, speed: 0, spread: 0.08, s0: 0.08, s1: 0.02, len: 2.4, life: 0.25, colour: 0xe8f6ff, scatter: 0.4, back: true },
    { shape: 'sphere', count: 1, speed: 0, spread: 0, s0: 0.4, s1: 0.1, life: 0.1, colour: 0xeaf6ff },
  ],
  /** A touchdown at 12 m/s or more: a shockwave, a dust cloud and chips thrown out. */
  hardLand: [
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.5, s1: 4, life: 0.4, colour: 0xd8ccb0 },
    { shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 2.4, life: 0.28, colour: 0xfff0d0 },
    { shape: 'sphere', count: 10, speed: 4, spread: 1, s0: 0.3, s1: 0.8, life: 0.55, colour: 0x7a7260, gravity: 1 },
    { shape: 'box', count: 8, speed: 7, spread: 0.8, s0: 0.07, s1: 0.05, len: 0.15, life: 0.5, colour: 0xb0a488, gravity: 16 },
  ],
  /** Axis = backwards from the slide. */
  slideStart: [{ shape: 'sphere', count: 4, speed: 2, spread: 0.6, s0: 0.12, s1: 0.4, life: 0.4, colour: 0x5a5448 }],
  slideEnd: [{ shape: 'sphere', count: 3, speed: 1.2, spread: 0.8, s0: 0.15, s1: 0.4, life: 0.35, colour: 0x7a7260 }],
  slideDust: [{ shape: 'sphere', count: 1, speed: 0.8, spread: 0.6, s0: 0.12, s1: 0.4, life: 0.4, colour: 0x5e5a4c }],
  /** Others' birds carrying momentum (axis = travel): faint air lines streaming past them. */
  carry: [{ shape: 'box', count: 2, speed: 0, spread: 0.05, s0: 0.025, s1: 0.008, len: 1.8, life: 0.2, colour: 0xb8c8d8, scatter: CARRY.lineRadius, back: true }],
  updraftOn: [{ shape: 'ring', count: 1, speed: 0, spread: 0, s0: 0.3, s1: 1.6, life: 0.25, colour: 0xdfeeff }],
  /** Axis = off the wall toward the bird. */
  climbOn: [{ shape: 'sphere', count: 3, speed: 1.5, spread: 0.6, s0: 0.12, s1: 0.3, life: 0.3, colour: 0x7a7466 }],
} as const satisfies Record<string, readonly Part[]>;
export type BurstKind = keyof typeof BURSTS;

// ── Draw-time literals, named (W4 lint pass, D-EP-009). Sizes in metres, alphas 0..1, scales are multipliers. ──────
export const HALF_TURN_DEG = 180;
/** Slide sparks trail behind the hero and sit just above the ground. */
export const SLIDE_SPARK = { trail: 0.05, lift: 0.1 } as const;
export const PROJECTILE_DRAW = { glowAlpha: 0.45, trailThickness: 0.9, trailAlpha: 0.7 } as const;
export const POD_DRAW = { witherShrink: 0.6, haloAlpha: 0.22 } as const;
export const AREA_DRAW = { innerScale: 0.9 } as const;
/** Walls are a faint pane with bright edges in the friend-or-foe colour, never a solid slab (§10.7, gap audit 3). */
export const SUMMON_DRAW = { trapCore: 0.5, trapAlpha: 0.6, turretAlpha: 0.7, wallFill: 0.1, wallPane: 0.2 } as const;
export const MELEE_DRAW = {
  chargeSwell: 0.3, chargeAt: 0.5, heavyWidth: 0.5, lightWidth: 0.25, thickness: 0.12, alpha: 0.7, guardAt: 0.6,
} as const;
export const MARKER_DRAW = {
  stunDots: 3, disarmScale: 1.3, disarmDrop: 0.2, silenceLift: 0.35, silenceSwell: 0.25, silenceDot: 1.4,
  silenceRing: 0.7, silenceRingAlpha: 0.8, footMin: 0.6, slowScale: 1.2, groundedScale: 0.8, groundedSteps: 3,
  ringAlpha: 0.9,
} as const;
export const TETHER_DRAW = { minLength: 1e-3, alpha: 0.9 } as const;
export const HIT_FLASH_DRAW = { radiusScale: 1.2, alpha: 0.55 } as const;
/** Particle pool: instance colour is RGB, and the generator is a fixed-seed LCG so effects look the same every run. */
export const FX_DRAW = {
  colourComponents: 3, seed: 12345, minLength: 1e-6, coneBaseShift: 0.5, jitterCentre: 0.5,
  boxFlatten: 0.6, speedFloor: 0.6, speedRange: 0.4, lifeFloor: 0.85, lifeRange: 0.3, half: 0.5,
} as const;
export const MAPPING_DRAW = { beamWidthScale: 0.6, reachForward: 1.2, deathLift: 0.8 } as const;
