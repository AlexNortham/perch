// The announcer (GDD §13): short spoken-style lines for match events, voiced by data/voice.ts. Text is PERCH's own.
import type { ObjectiveAction } from '../../../sim/core/contracts';
import { lengthOf, speak, type Timbre } from './voice';
import type { Voice } from '../synth';

export type AnnounceId =
  | 'firstBlood' | 'allyTowerDown' | 'enemyTowerDown' | 'patronCracked' | 'eggSpawned' | 'eggTakenAlly' | 'eggTakenEnemy'
  | 'eggDropped' | 'eggSpoiled' | 'eggDeliveredAlly' | 'eggDeliveredEnemy' | 'rocWoke' | 'rocSlainAlly' | 'rocSlainEnemy'
  | 'emberDropped' | 'emberClaimed' | 'runeSpawned' | 'victory' | 'defeat';

export const ANNOUNCER_TIMBRE: Timbre = { hz: 125, scale: 0.9, wave: 'sawtooth', pace: 0.17 };

export const LINES: Record<AnnounceId, string> = {
  firstBlood: 'First feather falls!',
  allyTowerDown: 'Our tower has fallen!',
  enemyTowerDown: 'Enemy tower down!',
  patronCracked: 'The Patron awakens!',
  eggSpawned: 'The Golden Egg descends!',
  eggTakenAlly: 'We have the Egg!',
  eggTakenEnemy: 'They have the Egg!',
  eggDropped: 'The Egg is loose!',
  eggSpoiled: 'The Egg has cracked!',
  eggDeliveredAlly: 'Egg delivered, well flown!',
  eggDeliveredEnemy: 'They delivered the Egg!',
  rocWoke: 'The Roc has woken!',
  rocSlainAlly: 'We felled the Roc!',
  rocSlainEnemy: 'They felled the Roc!',
  emberDropped: 'Embers fall from the sky!',
  emberClaimed: 'An Ember is claimed!',
  runeSpawned: 'A rune has appeared!',
  victory: 'Victory is ours!',
  defeat: 'Our Roost has fallen!',
};

/** Which line each objective action announces; null = deliberately silent (too frequent or too minor). */
export const OBJECTIVE_LINE: Record<ObjectiveAction, AnnounceId | null | 'team'> = {
  eggSpawned: 'eggSpawned', eggTaken: 'team', eggDropped: 'eggDropped', eggRolling: null, eggSpoiled: 'eggSpoiled',
  eggDelivered: 'team', rocSpawned: 'rocWoke', emberDropped: 'emberDropped', emberClaimed: 'emberClaimed',
  runeSpawned: 'runeSpawned', runeTaken: null, campSpawned: null, campCleared: null, keepsakeGained: null, berryEaten: null,
};

export const announce = (id: AnnounceId): Voice => speak(LINES[id], ANNOUNCER_TIMBRE);
export const announceSeconds = (id: AnnounceId): number => lengthOf(LINES[id], ANNOUNCER_TIMBRE);
