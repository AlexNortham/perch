import { describe, expect, it } from 'vitest';
import { HUD_STYLES } from './data/hud-styles';
import { MATCH_STYLES } from './match-styles';
import { OPTIONS_STYLES, STYLES } from './styles';

/** Selectors that are a single bare class, one rule per line: `.pu-grid{...}`. */
const bareClasses = (css: string): string[] => [...css.matchAll(/^(\.[\w-]+)\{/gm)].map((m) => m[1] ?? '');

/** Known, deliberate splits: the root sets its scale variable in the HUD sheet; the end table's width and borders live in two sheets. */
const SPLIT = new Set(['.pu-root', '.pu-endtable']);

describe('UI stylesheets', () => {
  it('no bare class is defined in two places (the HUD item grid once squashed the hero picker)', () => {
    const seen = new Map<string, number>();
    for (const sheet of [STYLES, OPTIONS_STYLES, MATCH_STYLES, HUD_STYLES]) for (const c of new Set(bareClasses(sheet))) seen.set(c, (seen.get(c) ?? 0) + 1);
    expect([...seen].filter(([c, n]) => n > 1 && !SPLIT.has(c)).map(([c]) => c)).toEqual([]);
  });

  it('on an Updraft the ability icons and the item actives both dim (D-UI-011, D-SYS-032)', () => {
    const rule = HUD_STYLES.split('\n').find((l) => l.startsWith('.pu-hud.riding'));
    expect(rule).toContain('.pu-hud.riding .pu-slot .ico');
    expect(rule).toContain('.pu-hud.riding .pu-act');
    expect(rule).toContain('grayscale(1)');
  });

  it('on an Updraft the melee hint is hidden, as nothing is usable there (D-SYS-032)', () => {
    expect(HUD_STYLES.split('\n')).toContain('.pu-hud.riding .pu-melee{display:none}');
  });
});
