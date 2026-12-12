// Formant "babble" voice (GDD §13, D-EP-002): original, generated in code, no recordings and no speech engine. Text is
// split into syllables; each vowel is a sawtooth through two band-pass formants, each consonant a short noise burst, so
// a line has a recognisable rhythm and contour without being any real voice. Used by the announcer and the hero barks.
import { envelope, hiss, type Voice } from '../synth';

/** [F1, F2] in Hz for an adult voice; `Timbre.scale` shifts them for small or large birds. */
const FORMANTS: Record<string, readonly [number, number]> = {
  a: [800, 1250], e: [550, 1900], i: [310, 2300], o: [500, 950], u: [330, 850], y: [310, 2200],
};
const BURST_HZ = 3500;
const BURST_LETTERS = /[sfhckpt]/;
const SYLLABLE = /([^aeiouy]*)([aeiouy]+)/gi;
const SYLLABLE_SECONDS = 0.16;
const WORD_GAP = 0.07;
const FALL = 0.25; // pitch drop across a word
const EXCLAIM_LIFT = 1.15;
const QUESTION_LIFT = 1.3;
const FORMANT_Q = 7;
const FORMANT_GAIN = 3;
const VOICE_GAIN = 0.3;
const BURST_GAIN = 0.12;
const BURST_SECONDS = 0.035;

export interface Timbre {
  /** Fundamental in Hz. */
  readonly hz: number;
  /** Formant multiplier: above 1 sounds smaller, below 1 larger. */
  readonly scale: number;
  readonly wave: OscillatorType;
  /** Seconds per syllable; omitted = SYLLABLE_SECONDS. */
  readonly pace?: number;
}

const words = (text: string): string[] => text.toLowerCase().split(/\s+/).filter(Boolean);
const syllables = (word: string): RegExpMatchArray[] => [...word.matchAll(SYLLABLE)];

/** Seconds the line lasts, for voice-stealing and announcer queueing. */
export const lengthOf = (text: string, tim: Timbre): number =>
  words(text).reduce((s, w) => s + syllables(w).length * (tim.pace ?? SYLLABLE_SECONDS) + WORD_GAP, 0);

export const speak = (text: string, tim: Timbre): Voice => (c, out, t0) => {
  let t = t0;
  const dur = tim.pace ?? SYLLABLE_SECONDS;
  for (const w of words(text)) {
    const syl = syllables(w);
    const lift = text.includes('?') ? QUESTION_LIFT : text.includes('!') ? EXCLAIM_LIFT : 1;
    syl.forEach((m, i) => {
      const cons = (m[1] ?? '').toLowerCase();
      const [f1, f2] = FORMANTS[(m[2] ?? 'a')[0]!.toLowerCase()] ?? FORMANTS.a!;
      const f0 = tim.hz * lift * (1 - (FALL * i) / Math.max(1, syl.length));
      if (BURST_LETTERS.test(cons)) hiss(c, out, t, { f: BURST_HZ, dur: BURST_SECONDS, g: BURST_GAIN, type: 'highpass' });
      const osc = c.createOscillator();
      osc.type = tim.wave;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * (1 - FALL / 2), t + dur);
      const env = envelope(c, out, t + (cons ? BURST_SECONDS : 0), dur, VOICE_GAIN, dur / 4);
      for (const f of [f1, f2]) {
        const bp = c.createBiquadFilter(), g = c.createGain();
        bp.type = 'bandpass'; bp.Q.value = FORMANT_Q; bp.frequency.value = f * tim.scale;
        g.gain.value = FORMANT_GAIN;
        osc.connect(bp); bp.connect(g); g.connect(env);
      }
      osc.start(t);
      osc.stop(t + dur + (cons ? BURST_SECONDS : 0) + 0.02);
      t += dur;
    });
    t += WORD_GAP;
  }
};
