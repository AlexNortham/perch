import { describe, expect, it } from 'vitest';
import { ViewFlag } from '../../sim/core/contracts';
import type { EntityView, SimEvent, SimView } from '../../sim/core/contracts';
import { TICK_RATE } from '../../sim/data/core';
import { BUILDS } from '../../sim/data/builds';
import { ITEMS } from '../../sim/data/items';
import { STRUCTURE_GATE } from '../../sim/data/world';
import { nextQueued, objectiveFeedDeath, statSheet, clockText, countdownSecs, edgeMarker, recapRows, recommendedRows, entityName, leadPercent, ledgerRows, numberPx, outOfGate, pulseAlpha, meleeTargetNear, nextObjective, objectiveBars, OBJECTIVE_HIT_S, OBJECTIVE_NEAR_M, statusWord, stepChunk, stunSeconds, CHUNK_DRAIN_S, CHUNK_HOLD_S, FULL_CHUNK } from './hud-model';
import { createStreaks } from './streaks';
import { CARRIED } from '../../sim/data/combat';
import { createSandbox } from '../../../tests/helpers/sandbox';

const ent = (over: Partial<EntityView> & Pick<EntityView, 'id' | 'kind' | 'type'>): EntityView =>
  ({ team: 'dusk', pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, radius: 1, hp: 100, maxHp: 100, shield: 0, flags: 0, mode: null, seenBy: 0, ...over }) as EntityView;
const view = (entities: EntityView[], seconds = 100): SimView =>
  ({ tick: seconds * TICK_RATE, seconds, localHero: 1, entities, heroes: [{ id: 1, team: 'dawn' }], objectives: {} }) as unknown as SimView;
const me = ent({ id: 1, kind: 'hero', type: 'kingfisher', team: 'dawn' });
const tower = (id: number, x: number, type = 'heron'): EntityView =>
  ent({ id, kind: 'structure', type, pos: { x, y: 0, z: 0 }, structure: { type, lane: 'hedgerow', phase: 1 } as EntityView['structure'] });

describe('names', () => {
  it('structures read as flock plus kind, the Patrons and the Roc by name', () => {
    expect(entityName(tower(2, 0))).toBe('Dusk Heron');
    expect(entityName({ kind: 'structure', team: 'dawn', type: 'patron' })).toBe('Elder Raven');
    expect(entityName({ kind: 'unit', team: 'neutral', type: 'roc' })).toBe('The Roc');
  });
});

describe('scoreboard centre', () => {
  it('the lead is a whole percent of the trailing flock, on the leader\'s side', () => {
    expect(leadPercent(1250, 1000)).toEqual({ side: 'own', pct: 25 });
    expect(leadPercent(1000, 1125)).toEqual({ side: 'enemy', pct: 13 });
    expect(leadPercent(500, 500)).toEqual({ side: null, pct: 0 });
    // Early in a match a tiny trailing total must not give a huge percentage (was +6700%).
    expect(leadPercent(67, 1)).toEqual({ side: null, pct: 0 });
    expect(leadPercent(10, 0)).toEqual({ side: null, pct: 0 });
    expect(leadPercent(999, 5000)).toEqual({ side: null, pct: 0 });
  });

  it('names the soonest upcoming Egg or Roc as a clock window', () => {
    expect(nextObjective({ eggAt: 750 * TICK_RATE, rocAt: 600 * TICK_RATE }, 0)).toBe('Roc 10:00–10:30');
    expect(nextObjective({ eggAt: 750 * TICK_RATE, rocAt: 600 * TICK_RATE }, 700 * TICK_RATE)).toBe('Egg 12:30–13:00');
    expect(nextObjective({ eggAt: null, rocAt: 10 }, 20)).toBeNull();
  });
});

describe('contextual objective bars (G02)', () => {
  it('shows a structure only within 40 m, or for 5 s after the local bird hit it', () => {
    const near = tower(2, OBJECTIVE_NEAR_M - 1);
    const far = tower(3, OBJECTIVE_NEAR_M + 1);
    expect(objectiveBars(view([me, near, far]), new Map()).map((b) => b.id)).toEqual([2]);
    expect(objectiveBars(view([me, far], 100), new Map([[3, 100 - OBJECTIVE_HIT_S]])).map((b) => b.id)).toEqual([3]);
    expect(objectiveBars(view([me, far], 100), new Map([[3, 100 - OBJECTIVE_HIT_S - 1]]))).toEqual([]);
  });

  it('keeps at most two, recent hits first then nearest, and gives the Patron and the Roc the wide bar', () => {
    const list = [tower(2, 10), tower(3, 20), tower(4, 30)];
    expect(objectiveBars(view([me, ...list]), new Map()).map((b) => b.id)).toEqual([2, 3]);
    expect(objectiveBars(view([me, ...list], 100), new Map([[4, 99]])).map((b) => b.id)).toEqual([4, 2]);
    const wide = objectiveBars(view([me, tower(5, 5, 'patron'), ent({ id: 6, kind: 'unit', type: 'roc', pos: { x: 6, y: 0, z: 0 } })]), new Map());
    expect(wide.every((b) => b.wide)).toBe(true);
  });

  it('skips Nests and the dead, and flags a Brood Ward and the local flock\'s own structures', () => {
    const ward = ent({ ...tower(7, 5, 'warden'), team: 'dawn', structure: { type: 'warden', lane: null, phase: 1, broodWard: true } as EntityView['structure'] });
    const nest = ent({ id: 8, kind: 'structure', type: 'nest', structure: { type: 'nest', lane: null, phase: 1 } as EntityView['structure'] });
    const dead = ent({ ...tower(9, 5), hp: 0 });
    const bars = objectiveBars(view([me, ward, nest, dead]), new Map());
    expect(bars).toHaveLength(1);
    expect(bars[0]).toMatchObject({ ward: true, own: true });
  });
});

describe('contextual prompts', () => {
  it('a strong effect names itself (G10), stun before silence before root and disarm', () => {
    expect(statusWord(ViewFlag.Stunned | ViewFlag.Silenced, [])).toBe('STUNNED');
    expect(statusWord(ViewFlag.Silenced, [])).toBe('SILENCED');
    expect(statusWord(0, [{ id: 'rooted' }])).toBe('ROOTED');
    expect(statusWord(0, [{ id: 'disarm' }])).toBe('DISARMED');
    expect(statusWord(0, [{ id: 'slow' }])).toBeNull();
  });

  it('the melee hint wants a claimable pickup or Woven Nest within 3.5 m', () => {
    const egg = (x: number) => ent({ id: 20, kind: 'pickup', type: 'egg', team: 'neutral', pos: { x, y: 0, z: 0 } });
    expect(meleeTargetNear(view([me, egg(3)]))).toBe(true);
    expect(meleeTargetNear(view([me, egg(4)]))).toBe(false);
    expect(meleeTargetNear(view([me, ent({ id: 21, kind: 'pickup', type: 'pod', pos: { x: 1, y: 0, z: 0 } })]))).toBe(false);
    expect(meleeTargetNear(view([me, ent({ id: 22, kind: 'structure', type: 'nest', variant: 'woven', pos: { x: 1, y: 0, z: 0 } })]))).toBe(true);
  });
});

describe('health gauge chunk (G03)', () => {
  it('holds for 0.5 s after a hit, drains over 0.4 s, and jumps up with healing', () => {
    let c = stepChunk(FULL_CHUNK, 0.6, 0);
    expect(c.shown).toBe(1);
    c = stepChunk(c, 0.6, CHUNK_HOLD_S);
    expect(c.shown).toBe(1);
    c = stepChunk(c, 0.6, CHUNK_DRAIN_S / 2);
    expect(c.shown).toBeCloseTo(0.8);
    c = stepChunk(c, 0.6, CHUNK_DRAIN_S);
    expect(c.shown).toBeCloseTo(0.6);
    expect(stepChunk(c, 0.9, 0.1).shown).toBe(0.9);
  });

  it('a second hit while draining restarts the hold from where the chunk is', () => {
    let c = stepChunk(FULL_CHUNK, 0.8, 0);
    c = stepChunk(c, 0.8, CHUNK_HOLD_S + CHUNK_DRAIN_S / 2);
    const mid = c.shown;
    c = stepChunk(c, 0.5, 0);
    expect(c.shown).toBeCloseTo(mid);
    expect(stepChunk(c, 0.5, CHUNK_HOLD_S).shown).toBeCloseTo(mid);
  });
});

describe('kill callouts', () => {
  const died = (victim: number, credit: number | null, revives = false): SimEvent => ({ type: 'entity.died', victim, victimKind: 'hero', creditHero: credit, revives }) as unknown as SimEvent;

  it('First Blood once, then streak names; a death ends the streak', () => {
    const s = createStreaks();
    expect(s.onEvents([died(7, 1)]).map((c) => c.text)).toEqual(['First Blood']);
    expect(s.onEvents([died(8, 1)]).map((c) => c.text)).toEqual(['Twin Strike']);
    expect(s.onEvents([died(9, 1)]).map((c) => c.text)).toEqual(['Hat Trick']);
    expect(s.of(1)).toBe(3);
    s.onEvents([died(1, 7)]);
    expect(s.of(1)).toBe(0);
    expect(s.onEvents([died(8, 1)])).toEqual([]);
  });

  it('a Rekindle revive is no kill and no streak change, and the world or a structure earns no callout', () => {
    const s = createStreaks();
    expect(s.onEvents([died(7, 1, true), died(8, null)])).toEqual([]);
    expect(s.of(1)).toBe(0);
  });
});

describe('damage numbers (gap audit 2 #11)', () => {
  it('a 70 hit is drawn larger than a 14 hit, within 18 to 40 px', () => {
    expect(numberPx(70)).toBeGreaterThan(numberPx(14));
    expect(numberPx(0)).toBe(18);
    expect(numberPx(10_000, 1.3)).toBe(40);
  });
});

describe('HUD feedback (gap audit 2 #11)', () => {
  it('the ledger lists boons before harms and drops ended statuses', () => {
    const t = 10 * TICK_RATE;
    const rows = ledgerRows(
      [
        { id: 'slow', name: 'Slow', negative: true, stacks: 1, expiresAt: t + 2 * TICK_RATE },
        { id: 'haste', name: 'Haste', negative: false, stacks: 1, expiresAt: t + 5 * TICK_RATE },
        { id: 'old', name: 'Old', negative: false, stacks: 1, expiresAt: t - 1 },
      ],
      t,
    );
    expect(rows.map((r) => r.id)).toEqual(['haste', 'slow']);
    expect(rows[0]?.secs).toBe(5);
  });

  it('puts an off-screen ally marker toward the ally', () => {
    expect(edgeMarker(0, 10, 0).y).toBeLessThan(0.2); // ahead: top
    expect(edgeMarker(0, -10, 0).y).toBeGreaterThan(0.8); // behind: bottom
    expect(edgeMarker(-10, 0, 0).x).toBeGreaterThan(0.5); // -x is the viewer's right when facing +z
    expect(edgeMarker(10, 0, 0).x).toBeLessThan(0.5);
  });

  it('the hit pulse is stronger for a bigger share of max HP, capped', () => {
    expect(pulseAlpha(200, 500)).toBeGreaterThan(pulseAlpha(20, 500));
    expect(pulseAlpha(9999, 500)).toBe(0.9);
  });
});

describe('shop Recommended tab', () => {
  it('has a build row set for every hero that has a build, with real items', () => {
    for (const build of Object.values(BUILDS.builds)) {
      const rows = recommendedRows(build, ITEMS);
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) expect(r.items.length).toBeGreaterThan(0);
    }
    expect(recommendedRows(undefined, ITEMS)).toEqual([]);
  });
});

describe('pre-match countdown and death recap (gap audit 2 #12)', () => {
  it('counts down in the pre-match and shows the clock after', () => {
    expect(countdownSecs({ phase: 'prematch', seconds: -29.2 })).toBe(30);
    expect(countdownSecs({ phase: 'prematch', seconds: -0.1 })).toBe(1);
    expect(clockText({ phase: 'prematch', seconds: -25 })).toBe('-0:25');
    expect(countdownSecs({ phase: 'match', seconds: 5 })).toBeNull();
    expect(clockText({ phase: 'match', seconds: 65 })).toBe('1:05');
  });

  it('the recap groups recent damage by source, biggest first, and ignores old hits', () => {
    const now = 100 * TICK_RATE;
    const rows = recapRows(
      [
        { tick: now - 2 * TICK_RATE, label: 'Owl: Hush', amount: 90 },
        { tick: now - TICK_RATE, label: 'Owl: Hush', amount: 60 },
        { tick: now - 3 * TICK_RATE, label: 'Dusk Hawk', amount: 40 },
        { tick: now - 60 * TICK_RATE, label: 'Old', amount: 999 },
      ],
      now,
    );
    expect(rows).toEqual([
      { label: 'Owl: Hush', amount: 150 },
      { label: 'Dusk Hawk', amount: 40 },
    ]);
  });
});

describe('kill feed (gap audit 3 #7)', () => {
  it('a Nest breaking is not a feed line, a Hawk or the Roc is', () => {
    expect(objectiveFeedDeath('structure', 'nest')).toBe(false);
    expect(objectiveFeedDeath('structure', 'hawk')).toBe(true);
    expect(objectiveFeedDeath('unit', 'roc')).toBe(true);
    expect(objectiveFeedDeath('unit', 'beetle')).toBe(false);
  });
});

describe('shop depth (gap audit 3 #8)', () => {
  it('the stat sheet changes when an item is owned', () => {
    const withItem = ITEMS.find((d) => (d.passive.stats ?? []).some((m) => m.stat === 'maxHealth' && m.op === 'add'));
    expect(withItem, 'some item adds health').toBeDefined();
    const before = statSheet('owl', []).find((r) => r.id === 'maxHealth');
    const after = statSheet('owl', withItem ? [withItem] : []).find((r) => r.id === 'maxHealth');
    expect(after?.value).toBeGreaterThan(before?.value ?? 0);
    expect(before?.value).toBe(before?.base);
  });

  it('the sheet shows the whole magazine the sim gives, rounded up as stats.ts does (Shrike 24 + 15% = 28, Owl 6 + 25% = 8)', () => {
    const owned = (...ids: string[]) => ids.map((id) => ITEMS.find((d) => d.id === id)!);
    const magazine = (hero: 'shrike' | 'owl', ids: string[]) => statSheet(hero, owned(...ids)).find((r) => r.id === 'magazine')?.value;
    expect(magazine('shrike', ['apex-talon'])).toBe(28);
    expect(magazine('owl', ['quill-clip'])).toBe(8);
    expect(magazine('shrike', [])).toBe(24);
  });

  it('the stun label times any status that stuns, Carried included (D-UI-011)', async () => {
    const carried = { id: 'carried', stuns: true as const, expiresAt: 120 };
    const slow = { id: 'slow', expiresAt: 600 };
    expect(stunSeconds(ViewFlag.Stunned, [carried, slow], 60)).toBe(1);
    expect(stunSeconds(0, [carried], 60), 'not stunned').toBe(0);
    // The view marks it: Pelican's Gulp carries the bird with no 'stun' status at all.
    const sb = await createSandbox({ heroes: ['shrike', 'pelican'] });
    const [me, pelican] = sb.heroes as [number, number];
    sb.apply({ kind: 'applyStatus', status: CARRIED, durationS: 1 }, me, sb.cause(pelican));
    sb.step();
    const statuses = sb.view.heroes.find((h) => h.id === me)!.statuses;
    expect(statuses.map((s) => s.id)).toEqual(['carried']);
    expect(stunSeconds(sb.view.entities.find((e) => e.id === me)!.flags, statuses, sb.view.tick)).toBeGreaterThan(0.9);
  });

  it('the buy queue picks the first item that can be bought now', () => {
    expect(nextQueued(['a', 'b', 'c'], (id) => id !== 'a')).toBe('b');
    expect(nextQueued(['a'], () => false)).toBeNull();
    expect(nextQueued([], () => true)).toBeNull();
  });
});

describe('the range gate cue (D-SYS-020)', () => {
  const tower = (type: string, team: 'dawn' | 'dusk', hp = 1000): EntityView =>
    ({ id: 2, kind: 'structure', type, team, hp, pos: { x: 0, y: 0, z: 0 }, structure: { type } }) as unknown as EntityView;
  const view = (z: number, t: EntityView) =>
    ({ localHero: 1, entities: [{ id: 1, kind: 'hero', team: 'dawn', hp: 500, pos: { x: 0, y: 0, z } } as unknown as EntityView, t] });
  it('says OUT OF RANGE only on an enemy Hawk or Heron the bird stands outside the range of', () => {
    for (const type of ['hawk', 'heron'] as const) {
      const gate = STRUCTURE_GATE[type]!;
      expect(outOfGate(view(gate + 1, tower(type, 'dusk')), 2), type + ' outside').toBe(true);
      expect(outOfGate(view(gate - 1, tower(type, 'dusk')), 2), type + ' inside').toBe(false);
      expect(outOfGate(view(gate + 1, tower(type, 'dawn')), 2), type + ' own flock').toBe(false);
      expect(outOfGate(view(gate + 1, tower(type, 'dusk', 0)), 2), type + ' fallen').toBe(false);
    }
    expect(outOfGate(view(60, tower('warden', 'dusk')), 2), 'Wardens are not gated').toBe(false);
    expect(outOfGate(view(60, tower('hawk', 'dusk')), null), 'nothing under the crosshair').toBe(false);
  });
});
