// Movement technique cues (GDD §13, W6 movement catalogue): one recognisable sound per technique, synthesised in code.
// Grounded moves are low and thumpy (feet, feather brush); air moves are airy (wing beats, wind); each technique has its own
// shape so a player can hear which one they just did. Data under the lint exemption for data/.
import { hiss, later, seq, tone, type Voice } from '../synth';

const wingBeat = (g = 0.25): Voice => (c, o, t) => hiss(c, o, t, { f: 300, f2: 900, dur: 0.14, g, q: 0.8, a: 0.03 });

export const jump: Voice = seq((c, o, t) => tone(c, o, t, { f: 140, f2: 80, dur: 0.07, g: 0.3 }), (c, o, t) => hiss(c, o, t, { f: 800, f2: 1800, dur: 0.1, g: 0.18 }));
export const airJump: Voice = seq(wingBeat(0.3), later(0.12, wingBeat(0.22)));
export const wallJump: Voice = seq(
  (c, o, t) => hiss(c, o, t, { f: 1800, dur: 0.04, g: 0.35, type: 'highpass' }), // claw scuff
  (c, o, t) => tone(c, o, t, { f: 110, f2: 60, dur: 0.09, g: 0.4 }),
  later(0.05, wingBeat(0.3)));
export const dash: Voice = seq(
  (c, o, t) => hiss(c, o, t, { f: 400, f2: 2600, dur: 0.3, g: 0.38, q: 1.2 }),
  (c, o, t) => tone(c, o, t, { f: 200, f2: 100, dur: 0.07, g: 0.25 }));
export const dashJump: Voice = seq(dash, later(0.18, wingBeat(0.28)));
export const airDash: Voice = seq(
  (c, o, t) => hiss(c, o, t, { f: 600, f2: 3200, dur: 0.26, g: 0.34, q: 1.5 }),
  wingBeat(0.25));
export const downDash: Voice = seq(
  (c, o, t) => hiss(c, o, t, { f: 3000, f2: 300, dur: 0.35, g: 0.38, q: 1.5 }),
  (c, o, t) => tone(c, o, t, { f: 1400, f2: 200, dur: 0.35, g: 0.12, type: 'triangle' }));
export const mantle: Voice = seq(
  (c, o, t) => hiss(c, o, t, { f: 1500, dur: 0.05, g: 0.3, type: 'highpass' }),
  later(0.06, (c, o, t) => tone(c, o, t, { f: 150, f2: 90, dur: 0.1, g: 0.35 })),
  later(0.14, (c, o, t) => hiss(c, o, t, { f: 500, f2: 900, dur: 0.12, g: 0.15, type: 'lowpass' })));
export const mantleGlide: Voice = (c, o, t) => hiss(c, o, t, { f: 700, f2: 1400, dur: 0.4, g: 0.15, q: 0.8, a: 0.12 });
export const slideStart: Voice = seq(
  (c, o, t) => hiss(c, o, t, { f: 300, f2: 700, dur: 0.12, g: 0.3, type: 'lowpass' }),
  (c, o, t) => hiss(c, o, t, { f: 2200, dur: 0.3, g: 0.12, q: 1.5, a: 0.05 })); // gravel hiss
export const slideHop: Voice = seq((c, o, t) => hiss(c, o, t, { f: 900, f2: 2400, dur: 0.16, g: 0.25 }), later(0.03, wingBeat(0.2)));
export const climbGrip: Voice = (c, o, t) => [0, 0.05].forEach((d) => hiss(c, o, t + d, { f: 2800, dur: 0.025, g: 0.3, q: 6 }));
export const climbOff: Voice = (c, o, t) => hiss(c, o, t, { f: 1200, f2: 500, dur: 0.2, g: 0.45 });

/** Land: `s` is 0 (a hop) to 1 (a fall at or beyond HARD_FALL m/s): thump pitch drops, weight and dust rise, a hard one cracks. */
export const FALL_SOFT = 4; // m/s below which a landing is a light step
export const FALL_HARD = 20; // m/s at which it is the heaviest
export const landing = (s: number): Voice => (c, o, t) => {
  tone(c, o, t, { f: 120 - 60 * s, f2: 50 - 15 * s, dur: 0.08 + 0.22 * s, g: 0.25 + 0.5 * s });
  hiss(c, o, t, { f: 1400 - 700 * s, f2: 300, dur: 0.06 + 0.2 * s, g: 0.12 + 0.3 * s, type: 'lowpass' });
  if (s > 0.6) hiss(c, o, t, { f: 2500, dur: 0.05, g: 0.4 * s, type: 'highpass' }); // hard landing crack
};
/** Normalised landing strength from the fall speed (m/s, positive). */
export const landStrength = (fall: number): number => Math.min(1, Math.max(0, (fall - FALL_SOFT) / (FALL_HARD - FALL_SOFT)));

/** Wind of carried speed (a loop-like bed): starts at RUSH_FROM m/s, full at RUSH_FULL. */
export const RUSH = { from: 10, full: 32, gain: 0.16, loHz: 500, hiHz: 3200, smooth: 0.12 } as const;
export const rushLevel = (speed: number): number => Math.min(1, Math.max(0, (speed - RUSH.from) / (RUSH.full - RUSH.from)));

// ---- Contract events with speed (W11): sounds scale with how fast the move was ----
/** The voice at `k` times its level. */
export const scaled = (v: Voice, k: number): Voice => (c, o, t) => {
  const g = c.createGain();
  g.gain.value = k;
  g.connect(o);
  v(c, g, t);
};
export const SPEED_SCALE = { min: 0.6, span: 0.7 } as const;
/** 0.6 at a walk to 1.3 at full carried speed. */
export const bySpeed = (v: Voice, speed: number): Voice => scaled(v, SPEED_SCALE.min + SPEED_SCALE.span * rushLevel(speed));
export const HARD_LAND_MIN = 0.7; // a hardLand event is never lighter than this strength
export const bunnyHop: Voice = seq(
  (c, o, t) => tone(c, o, t, { f: 180, f2: 120, dur: 0.05, g: 0.3 }),
  (c, o, t) => hiss(c, o, t, { f: 1200, f2: 3200, dur: 0.12, g: 0.22, q: 1.5 }));
export const slideEnd: Voice = (c, o, t) => hiss(c, o, t, { f: 1800, f2: 500, dur: 0.22, g: 0.4, type: 'lowpass' });
export const dashEnd: Voice = (c, o, t) => hiss(c, o, t, { f: 2200, f2: 700, dur: 0.2, g: 0.4, q: 1 });
export const carryStart: Voice = (c, o, t) => hiss(c, o, t, { f: 500, f2: 2400, dur: 0.45, g: 0.2, q: 0.7, a: 0.15 });
export const carryEnd: Voice = (c, o, t) => hiss(c, o, t, { f: 1800, f2: 400, dur: 0.4, g: 0.3, q: 0.7, a: 0.05 });
export const CARRY_FLOOR = 0.25; // wind bed level while the sim says the hero is carrying speed
