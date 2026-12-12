// Hero barks (GDD §13): three short voice-like lines per bird (ready, kill, ultimate), spoken through data/voice.ts with a
// timbre chosen to suit the bird: small birds high and bright, large ones low and broad. All text is PERCH's own.
import type { HeroId } from '../../../sim/core/contracts';
import type { Voice } from '../synth';
import { lengthOf, speak, type Timbre } from './voice';

export type BarkKind = 'ready' | 'kill' | 'ult';
interface Bark { readonly timbre: Timbre; readonly lines: Readonly<Record<BarkKind, string>> }
const t = (hz: number, scale: number, wave: OscillatorType = 'sawtooth', pace = 0.13): Timbre => ({ hz, scale, wave, pace });

export const BARKS: Record<HeroId, Bark> = {
  shrike: { timbre: t(420, 1.2), lines: { ready: 'Sharp eyes, sharp talons!', kill: 'Skewered!', ult: 'Larder time!' } },
  albatross: { timbre: t(150, 0.85, 'sawtooth', 0.18), lines: { ready: 'Wide wings, long road.', kill: 'Down you go!', ult: 'Storm winds, rise!' } },
  kingfisher: { timbre: t(520, 1.25, 'square'), lines: { ready: 'Still water, steady aim.', kill: 'Dive and done!', ult: 'Splash down!' } },
  lyrebird: { timbre: t(380, 1.1, 'triangle'), lines: { ready: 'Listen closely!', kill: 'Heard that coming!', ult: 'Every voice at once!' } },
  owl: { timbre: t(200, 0.95, 'triangle', 0.2), lines: { ready: 'Who dares the dark?', kill: 'Who now?', ult: 'Silence, all of you!' } },
  pelican: { timbre: t(170, 0.88), lines: { ready: 'Mouth open, plans bigger.', kill: 'Swallowed whole!', ult: 'Big gulp coming!' } },
  secretarybird: { timbre: t(260, 1), lines: { ready: 'Stomp first, ask later.', kill: 'Stamped out!', ult: 'Snake dance!' } },
  starling: { timbre: t(560, 1.25), lines: { ready: 'Flock with me!', kill: 'Gotcha, gotcha!', ult: 'All together now!' } },
  hornbill: { timbre: t(240, 0.95), lines: { ready: 'Solid as a casque.', kill: 'Knocked flat!', ult: 'Hold the hollow!' } },
  flamingo: { timbre: t(330, 1.05, 'sawtooth', 0.11), lines: { ready: 'Pink and prepared!', kill: 'One leg, no problem!', ult: 'Dance of the flock!' } },
  penguin: { timbre: t(300, 0.98, 'square'), lines: { ready: 'Slide on in!', kill: 'Belly flop!', ult: 'Toboggan time!' } },
  puffin: { timbre: t(190, 0.9, 'square'), lines: { ready: 'Burrow ready.', kill: 'Popped!', ult: 'Mind the cliffs!' } },
  peacock: { timbre: t(450, 1.1), lines: { ready: 'Behold the plumage!', kill: 'Dazzled!', ult: 'Every eye on me!' } },
  vulture: { timbre: t(210, 0.92), lines: { ready: 'Patience pays.', kill: 'Dinner is served.', ult: 'The circle tightens!' } },
  swift: { timbre: t(640, 1.3, 'triangle', 0.09), lines: { ready: 'Blink and miss me!', kill: 'Too slow!', ult: 'Faster than the wind!' } },
  hummingbird: { timbre: t(720, 1.4, 'square', 0.08), lines: { ready: 'Zip zip zip!', kill: 'Sweet and quick!', ult: 'Nectar rush!' } },
  cassowary: { timbre: t(110, 0.78, 'sawtooth', 0.2), lines: { ready: 'Mind the claws.', kill: 'Kicked clean!', ult: 'Thunder legs!' } },
  toucan: { timbre: t(280, 1, 'sawtooth', 0.12), lines: { ready: 'Bright beak, bold plans!', kill: 'Fruit salad!', ult: 'Rainbow barrage!' } },
  woodpecker: { timbre: t(480, 1.15, 'square', 0.07), lines: { ready: 'Knock knock knock!', kill: 'Tap tap, timber!', ult: 'Drumroll!' } },
  nightjar: { timbre: t(160, 0.9, 'triangle', 0.15), lines: { ready: 'Out of the dusk.', kill: 'Never saw me.', ult: 'Night falls!' } },
  frigatebird: { timbre: t(140, 0.85, 'sawtooth', 0.16), lines: { ready: 'Red throat, red alert!', kill: 'Mine now!', ult: 'Sky pirate!' } },
  cockatoo: { timbre: t(600, 1.25, 'sawtooth', 0.1), lines: { ready: 'Crest up, noise up!', kill: 'Screech!', ult: 'Loudest one yet!' } },
  swan: { timbre: t(310, 1, 'triangle', 0.15), lines: { ready: 'Graceful, and ready.', kill: 'Elegantly done.', ult: 'Wings wide!' } },
  kiwi: { timbre: t(350, 1.05, 'triangle', 0.12), lines: { ready: 'Small bird, big nose!', kill: 'Sniffed you out!', ult: 'Burrow burst!' } },
};

export const bark = (hero: string, kind: BarkKind): Voice => {
  const b = BARKS[hero as HeroId] ?? BARKS.owl;
  return speak(b.lines[kind], b.timbre);
};
export const barkSeconds = (hero: string, kind: BarkKind): number => {
  const b = BARKS[hero as HeroId] ?? BARKS.owl;
  return lengthOf(b.lines[kind], b.timbre);
};
