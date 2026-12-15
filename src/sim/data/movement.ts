/**
 * Movement tuning (GDD §3, §5.9 displacement). Owner: Character Controller (Balance & Data from W7).
 * Units: metres, seconds, m/s, m/s², radians (names ending Deg are degrees). Per-hero speeds and stamina are stats
 * (moveSpeed, sprintSpeed, stamina, staminaRecharge) in each hero's data; everything shared lives here.
 */

export const DEGREES_PER_HALF_TURN = 180;
const DEG = Math.PI / DEGREES_PER_HALF_TURN;

/** GDD §3.2; measured against the reference in docs/reference/movement-reference.md (D-PHYS-002). */
export const GROUND = {
  accel: 50,
  /** Deceleration with no input. */
  decel: 40,
  /**
   * Faster than run speed with the input held along the motion (a dash's end, a landing), the excess bleeds off at this
   * rate instead of `accel`: the reference sheds a dash's speed at about 25 m/s².
   */
  overspeedDecel: 25,
  /** Step-up height: stairs and kerbs need no jump. */
  stepUp: 0.45,
  maxSlope: 45 * DEG,
  crouchSpeed: 4.8,
  /** Sprint ramps in over this long once out of combat (the bonus itself is the sprintSpeed stat). */
  sprintRampS: 0.5,
  sprintDelayS: 5,
  /** GDD §5.9: slows never take ground speed below this. */
  minSlowedSpeed: 1.5,
  /** The controller keeps a grounded hero on the ground down steps and slopes up to this drop per tick. */
  snapDown: 0.3,
} as const;

/**
 * GDD §3.3. Measured against the reference (docs/reference/movement-reference.md): hero gravity about 800 hu/s², 20 m/s²
 * (D-PHYS-001). Displacements keep DISPLACE.gravity, so knock-up times and knockback distances are unchanged.
 */
export const AIR = {
  gravity: 20,
  maxFallSpeed: 30,
  jumpApex: 1.6,
  coyoteS: 0.1,
  jumpBufferS: 0.1,
  jumpCost: 1,
  wall: { graceS: 0.1, maxNormalY: 0.25, push: 6, launch: 7, minimumLaunch: 3.5, fatigueS: 1.25, repeatCost: 0.5 },
  /** Air control toward the input; never adds horizontal speed above run speed. */
  accel: 15,
  /** A 'land' movement event needs at least this much airtime (no event for kerbs). */
  landEventMinAirS: 0.1,
  /** A touchdown at this downward speed or more is a 'hardLand' (about a 3.6 m drop), D-PHYS-003. */
  hardLandSpeed: 12,
  /** A ground jump this soon after landing, faster than run speed, is a 'bunnyHop' (the jump buffer makes it easy). */
  hopWindowS: 0.1,
  /**
   * After a slide hop or a bunny hop, holding a key along the motion in the air bleeds horizontal speed above run speed
   * at this rate (m/s²): the reference's brake on hop chains ("not holding W in the air"), at its measured air drag.
   */
  hopDrag: 2.8,
  /**
   * Air drag (m/s²) on horizontal speed above run speed, airborne after an air dash that started in the air: the
   * reference's air dash bleeds about 110 hu/s². An instant air dash (from the ground) and every other flight have none.
   */
  dashDrag: 2.8,
  /** GDD §9 Toboggan: Jump ends the toboggan mode with a hop this high, keeping its horizontal speed. */
  tobogganHopApex: 1.2,
} as const;

/**
 * GDD §3.4, measured (D-PHYS-001): a ground dash holds 578.97 hu/s (14.7 m/s) for about 0.68 s, whatever the speed
 * before it; an air dash adds the same speed to the current velocity and holds the height for 0.47 s.
 */
export const DASH = {
  groundDistance: 10,
  /** The air dash's push from rest: airDistance / airDurationS is added to the velocity (D-PHYS-004). */
  airDistance: 6.9,
  /** Ground dash duration; the air dash has its own. */
  durationS: 0.68,
  airDurationS: 0.47,
  /** An air dash never takes horizontal speed above this (the fastest the reference shows, about 1,125 hu/s). */
  airMaxSpeed: 28,
  /** A dash leaves at least at run speed + this (ability dashes: exactly this, D-SYS-003). */
  exitBonus: 1,
  /** Fraction of the ground dash's speed carried out of it (the excess then bleeds at GROUND.overspeedDecel). */
  exitKeep: 1,
  lockoutS: 0.5,
  cost: 1,
  jumpWindowOpenS: 0.1,
  jumpWindowCloseS: 0.6,
  jumpCost: 1,
  down: { tapWindowS: 0.25, speed: 18, cost: 0.5 },
  /** Measured: 471–504 hu/s forward and about 290 hu/s up out of the dash (apex 1.35 m). */
  jumpHorizontal: 12.5,
  jumpVertical: 7.4,
  /**
   * A fresh Crouch press cancels a dash, keeping its velocity; a ground jump within this long after is a short hop: a
   * smaller dash-jump for the dash's one pip (D-PHYS-004).
   */
  shortHopWindowS: 0.1,
  /**
   * Ability dashes along the aim (DashEffect dir 'aim' without arcHeight) follow the aim pitch up to this far upward,
   * any angle down, unless the effect specifies its own cap.
   */
  aimMaxPitchUp: 30 * DEG,
} as const;

/** GDD §3.5. */
export const SLIDE = {
  /**
   * A slide needs this speed on flat ground and ends below it (downhill: any speed). The reference needs 8.9 m/s and its
   * slides end at 8.5–8.6, so a slide comes from a sprint, a dash or a landing, never from a plain run.
   */
  minSpeed: 8.5,
  boost: 2,
  maxStartSpeed: 10,
  /**
   * Flat-ground friction, the fraction of the slide's speed lost per second: the reference loses 1.9–2.3 m/s² at
   * 10–12 m/s and 2.8–3.0 at 14–16 (D-PHYS-007). A sprint slide (10 m/s) lasts 0.86 s and 7.9 m.
   */
  friction: 0.19,
  /** Downhill slopes steeper than this add gravity along the slope. */
  minSlope: 8 * DEG,
  maxSlopeSpeed: 16,
  steerPerS: 45 * DEG,
  boostCooldownS: 1,
  /**
   * The slide penalty (D-PHYS-007): the first slide this soon after a ground dash starts (out of the dash, or on landing
   * from its dash-jump) is held to penaltySpeed, and a jump out of it keeps only run speed. Releasing Crouch and pressing
   * it again (the reference's double crouch) starts a fresh slide without the penalty.
   */
  penaltyS: 1.5,
  /** The reference's slides out of a dash run at 11.6–12.8 m/s. */
  penaltySpeed: 12,
} as const;

/**
 * Ledge and corner boosts (D-PHYS-005), the reference's edge boost, corner boost and mantle wall glide. A boost is a
 * wall jump (the first in an airtime free, later ones AIR.wall.repeatCost, with fatigue) that launches at fixed speeds.
 */
export const BOOST = {
  /** A wall jump off a wall whose top is at most this far above the feet (a fence, a ledge lip) is a boost … */
  edgeTopAbove: 2.4,
  /** … a corner boost while the top is at most this far above the feet (the capsule's rounded bottom on the lip). */
  cornerTopAbove: 0.9,
  /** Edge and mantle boost launch: at least this fast forward (input, else along the wall) and this fast up. */
  forward: 16,
  up: 12.5,
  /** Corner boost: a wall jump's push with this much up (measured about 500 hu/s, 12.7 m/s). */
  cornerUp: 12.7,
} as const;

/**
 * Movement event thresholds for effects (D-PHYS-003): 'carryStart' once horizontal speed is above carryStartFactor ×
 * run speed (sprint included), 'carryEnd' once it is back under carryEndFactor × run speed.
 */
export const MOVE_FX = { carryStartFactor: 1.25, carryEndFactor: 1.1 } as const;

/** GDD §3.6. Heights are above the ground the hero last stood on (or its feet, if lower). */
export const MANTLE = {
  minHeight: 0.6,
  maxHeight: 2.4,
  durationS: 0.35,
  reach: 0.8,
  exitSpeedFraction: 0.5,
  /** The ledge-top probe lands this far past the wall face. */
  probeIn: 0.1,
  /** Rise during the first part of the mantle, move onto the ledge during the last part. */
  riseEnd: 0.6,
  moveStart: 0.4,
  /** A wall triggers a mantle only if the hero pushes into it: −dot(wall normal, move direction) ≥ this. */
  facing: 0.5,
} as const;

/** GDD §3.7 (D-EP-039): no key; a held Jump latches anywhere along the cable. */
export const UPDRAFT = {
  /** Latch reach: feet within this horizontal distance of the cable's line on the ground … */
  reach: 2.5,
  /** … with the cable between these heights above the feet. */
  reachAboveMin: 0.5,
  reachAboveMax: 14,
  /** Airborne within this distance of the cable (3D), the hold attaches in attachS instead of pulling up. */
  airReach: 1.5,
  /** Jump held this long within reach latches; a tap never does. */
  latchHoldS: 0.2,
  /** From the ground (or airborne beyond airReach) the hold pulls the hero up to the cable at this speed. */
  pullSpeed: 30,
  attachS: 0.15,
  /** No latch for this long after taking damage from an enemy hero, or after leaving an Updraft. */
  damageLockoutS: 3,
  leaveLockoutS: 1,
  // Ride speed is the lane's, UPDRAFT_CLAIM.rideSpeed in data/world.ts: the reference's 18 m/s on Riverbank and 21 m/s
  // on the outer lanes, for heroes as for fledglings, whatever the hero's own speed (D-SYS-033).
  /**
   * The boost, the reference's (D-SYS-031): Dash pressed while riding multiplies the ride speed by boostMult, ramping in
   * over boostRampS, for boostS, on or off the cable and through death; it is ready again boostCooldownS after the
   * press. It starts on cooldown: first ready at boostUnlockS of match time (6:00).
   */
  boostMult: 1.8,
  boostRampS: 1,
  boostS: 32,
  boostCooldownS: 360,
  boostUnlockS: 360,
  /**
   * Knock-off (D-SYS-030): enemy hero damage on a rider drops it straight down, costs knockHealthFrac of max health
   * (Song damage) and stuns it until knockStunS after it lands. Never on a ride that boarded at a Roost hub, nor the
   * 0:00 start ride. PERCH knocks off for the whole ride (the user); the reference only in the first 3 s, after which
   * the rider can't be knocked off but takes about 54% more damage (not built): set knockWindowS to 3 for its window.
   */
  knockWindowS: Infinity,
  knockHealthFrac: 0.15,
  knockStunS: 2.5,
  /** A fresh Jump press jumps off with +dismountUp m/s and dismountKeep of the ride velocity; Crouch drops off. */
  dismountUp: 4,
  dismountKeep: 0.7,
  /**
   * The Roost hub (D-SYS-023): feet within this horizontal distance of a cable end over a spawn, below it, hold Jump to
   * latch the faced lane's cable there (the one whose way out is nearest the facing, within 90°). Covers the spawn row.
   */
  hubReach: 10,
  /** @deprecated Stage 3 station mount; tools/wiki still prints it. Stations are only signposts now (§3.7). */
  stationRadius: 2,
  /** @deprecated Stage 3 air mount; tools/wiki still prints it. Use airReach. */
  airMountRadius: 1.5,
} as const;

/** GDD §7.15 Bough Springs: a pad launches along its authored arc (MapData.springs). */
export const SPRING = {
  /** At most one launch per hero per this long. */
  cooldownS: 1,
  /** Feet within this height of the pad count as standing on it (its radius is map data). */
  padHeight: 0.6,
  /** Air control after the apex, as a fraction of AIR.accel (none before it). */
  airControl: 0.3,
  /** Enemy hero damage this soon after the launch clips it: vertical speed 0 and a slow. */
  clipS: 0.6,
  clipSlow: 0.3,
  clipSlowS: 1.5,
} as const;

/** GDD §7.15 the Cellar Run: run speed inside a 'tunnel' room (the sprint bonus, dashes and slides unchanged). */
export const TUNNEL = { runSpeedMult: 1.3 } as const;

/**
 * Collider layers physics adds to the contract's Layer bits (D-SYS-010). A query mask that includes a bit hits those
 * colliders; LAYERS_SOLID alone (bullets, sight, areas) hits neither the movement nor the sight prims.
 * - sight: PrimBase.blocks 'sight' (ivy curtains); vision and `unit` targeting add it to their mask.
 * - movement: PrimBase.blocks 'movement' (shot-window fillers); heroes and units collide with them.
 * - eggCarrier: Opening.blocksEggCarrier gaps; only an Egg carrier's moves collide with them.
 */
export const PHYSICS_LAYERS = { sight: 0x10, movement: 0x20, eggCarrier: 0x40 } as const;
/** Opening.blocksEggCarrier: the blocker is a slab this thick (m) across the gap. */
export const EGG_BLOCKER_DEPTH = 0.2;

/** GDD §3.8. */
export const CHIMNEY = {
  radius: 1.5,
  liftSpeed: 9,
  exitUp: 6,
  /** The shaft base: entered between this far below the bottom point and baseHeight above it. */
  baseBelow: 0.5,
  baseHeight: 2,
} as const;

/** GDD §3.8. */
export const VINE = {
  climbSpeed: 4.5,
  shimmySpeed: 2,
  jumpOffSpeed: 5,
  /** Grab distance from the wall to the capsule's front. */
  reach: 0.4,
  /** How far either side of the vine line a hero can grab and shimmy. */
  halfWidth: 1,
  /** Grabbable from this far below the vine's bottom point. */
  grabBelow: 0.5,
  /** −dot(move direction, out) needed to grab (moving into the wall). */
  facing: 0.5,
} as const;

/** GDD §3.9, §5.9. */
export const DISPLACE = {
  /** Gravity while displaced or knocked up, and for units: knock-up times and knockback arcs are designed on it. */
  gravity: 25,
  /** Push, pull and along launch at this angle (radians) so the arc lands `distance` away on flat ground. */
  launch: 20 * DEG,
  /** Air control while displaced, as a fraction of AIR.accel. */
  airControl: 0.2,
  knockUpMaxS: 1.5,
  /** D-SYS-024: after a displacement ends (landing or knock-up timeout) the hero cannot be displaced again for this long. */
  immuneS: 1,
  /** GDD §3.9: wall slam effects (DisplaceEffect.onWall) need at least this displacement speed toward the wall. */
  wallSlamSpeed: 4,
  /** Default for teleport 'behindTarget' without `behind`. */
  behindDefault: 1.5,
  /** Teleports look for ground from this far above the destination. */
  groundProbe: 2,
} as const;

/** Rapier character controller and query settings. */
export const CONTROLLER = {
  /** Gap the controller keeps from obstacles. */
  skin: 0.02,
  /** A step must be at least this deep to auto-step onto. */
  stepMinWidth: 0.2,
  /** Cell size of the cached ground heights units move on (moveCharacter without a controller). */
  unitGroundCell: 0.25,
  /** The unit ground cache is a fixed table of 2^this slots (about 1.9 MB with unitGroundTops), never a growing map. */
  unitGroundSlotBits: 15,
  /** Surfaces kept per cached column; a column with more (rare: stacked floors) is cast every time. */
  unitGroundTops: 6,
  /**
   * A hero standing still on the ground ignores controller moves smaller than this (sum of |x|, |y|, |z|): Rapier's
   * contact tolerance moves the feet ~1e-4 m a tick, while one tick of free fall from rest is 3.5e-3 m.
   */
  restBand: 1e-3,
} as const;
