import { HERO_IDS } from '../../sim/core/contracts';
import type { HeroId, SimConfig, SimOptions } from '../../sim/core/contracts';
import { SIEGE_HERO } from '../../sim/ai/siege-proof.testkit';
import { humanRoster } from '../../sim/index';
import { CAMERA_PRESETS } from './contracts';
import type { CameraPreset, MatchSetup, Quality } from './contracts';

/**
 * The `?scene=` router for repeatable screenshots and quick starts:
 *   scene   menu (default) | blockout | sandbox | practice (hub) | lane (Play) | match (1 + 11 bots)
 *           | replay (the Play match with the siege-proof Owl driving the local hero, fast-forwarded to the result)
 *   seed    integer match seed (default 1)
 *   hero    hero id for the human (default shrike)
 *   cam     camera preset (CAMERA_PRESETS); default 'overview' for menu and blockout, 'player' otherwise
 *   quality low | medium | high (overrides the saved setting)
 *   t       seconds of sim to fast-forward before the first frame, also for a match started from the menu (default 0)
 * Bad values fall back to the defaults.
 */
export const SCENES = ['menu', 'blockout', 'sandbox', 'practice', 'lane', 'match', 'replay'] as const;
export type SceneName = (typeof SCENES)[number];

export interface SceneRequest {
  readonly scene: SceneName;
  readonly seed: number;
  readonly hero: HeroId;
  readonly cam: CameraPreset;
  readonly quality: Quality | null;
  readonly t: number;
  /** `?zipline=0`: Play starts on foot at the base, for the browser suites that measure from the spawn (D-ARCH-035). */
  readonly onFoot?: true;
}

const DEFAULT_HERO: HeroId = 'shrike';
const MAX_FAST_FORWARD_S = 3600;
const QUALITIES: readonly string[] = ['low', 'medium', 'high'];

function oneOf<T extends string>(list: readonly T[], v: string | null): T | null {
  return v !== null && (list as readonly string[]).includes(v) ? (v as T) : null;
}

export function parseScene(search: string): SceneRequest {
  const q = new URLSearchParams(search);
  const scene = oneOf(SCENES, q.get('scene')) ?? 'menu';
  const seed = Number(q.get('seed') ?? '1');
  const t = Number(q.get('t') ?? '0');
  return {
    scene,
    seed: Number.isSafeInteger(seed) ? seed : 1,
    hero: oneOf(HERO_IDS, q.get('hero')) ?? DEFAULT_HERO,
    cam: oneOf(CAMERA_PRESETS, q.get('cam')) ?? (scene === 'menu' || scene === 'blockout' ? 'overview' : 'player'),
    quality: QUALITIES.includes(q.get('quality') ?? '') ? (q.get('quality') as Quality) : null,
    t: Number.isFinite(t) ? Math.min(MAX_FAST_FORWARD_S, Math.max(0, t)) : 0,
    ...(q.get('zipline') === '0' && { onFoot: true as const }),
  };
}

/**
 * The normal structure match uses both bases and the full progression rules. The free-cast arena is separate.
 */
export function matchConfig(setup: MatchSetup): SimConfig {
  const { seed, hero, team, difficulty, bots = 0 } = setup;
  const roster = humanRoster(seed, hero, { team, difficulty, bots });
  // Every Stage 4 objective is on in Play (Thickets, Nests, Feeders, runes, the Egg, the Roc); it was off from W3.5 (hotfix).
  return { seed, map: 'main', roster, options: { structures: true, waves: true, neutrals: true } };
}

/** The Practice Hub; `start` puts the player there instead of the spawn (Swap bird, D-EP-040). */
export function practiceConfig(seed: number, hero: HeroId, start?: SimOptions['practiceStart']): SimConfig {
  const candidates = (['shrike', 'albatross', 'lyrebird'] as const).filter((id) => id !== hero);
  const [ally, enemy] = candidates;
  if (!ally || !enemy) throw new Error('Practice needs two distinct target heroes');
  return { seed, map: 'arena', roster: [
    { team: 'dawn', hero, controller: 'human' },
    { team: 'dawn', hero: ally, controller: 'dummy' },
    { team: 'dusk', hero: enemy, controller: 'dummy' },
  ], options: { practiceHub: true, unlockAbilities: true, waves: false, neutrals: false, structures: false, ...(start && { practiceStart: start }) } };
}

/** The sim each scene runs. The menu shows the real map, empty, as its backdrop (D-EP-017). */
export function sceneConfig(req: SceneRequest): SimConfig {
  const { seed, hero } = req;
  switch (req.scene) {
    case 'menu':
    case 'blockout':
      return { seed, map: 'main', roster: [], options: { waves: false, neutrals: false } };
    case 'practice':
      return practiceConfig(seed, hero);
    case 'sandbox':
      return { seed, map: 'arena', roster: humanRoster(seed, hero, { bots: 0 }), options: { unlockAbilities: true } };
    case 'lane':
      return onFoot(matchConfig({ seed, hero, team: 'dawn', difficulty: 'normal' }));
    case 'match':
      return { seed, map: 'main', roster: humanRoster(seed, hero) };
    case 'replay':
      return onFoot(matchConfig({ seed, hero: SIEGE_HERO, team: 'dawn', difficulty: 'normal' }));
  }
}

/**
 * Play and `?scene=match` have the 30 s pre-match and the zipline start (D-ARCH-035, D-ARCH-036). `?scene=lane` (the
 * browser suites' base start), the replay (the siege-proof Owl walks from the base) and `?zipline=0` start at 0:00 on foot,
 * without the neutral objectives (the suites measure walks, shops and sieges from the base).
 */
export const onFoot = (c: SimConfig): SimConfig => ({ ...c, options: { ...c.options, laneStart: false, prematchS: 0, neutrals: false } });
