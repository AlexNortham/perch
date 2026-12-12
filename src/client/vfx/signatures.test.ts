import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import type { EntityView, SimEvent, Vec3 } from '../../sim/core/contracts';
import { HERO_IDS } from '../../sim/core/contracts';
import { HEROES } from '../../sim/heroes/registry';
import { createDraw, Transients } from './fx';
import { mapEvents } from './mapping';
import type { FxSink, Lookup } from './mapping';
import { KITS } from './data/vocabulary';
import { allSignatures, formOf, kitOf, signatureOf } from './signatures';

const v = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
const hero = (id: number, type: string, team: 'dawn' | 'dusk' = 'dawn', pos = v()): EntityView => ({
  id, kind: 'hero', team, type, pos, vel: v(), yaw: 0, pitch: 0, radius: 0.4, hp: 1, maxHp: 1, shield: 0, flags: 0, mode: null, seenBy: 3,
});

describe('ability signatures (gap audit 3 #4)', () => {
  const abilities = HERO_IDS.flatMap((h) => HEROES[h].def.abilities.map((a, slot) => ({ hero: h, slot, def: a })));

  it('maps every ability id of the 24 birds to its own recipe', () => {
    expect(abilities).toHaveLength(96);
    const seen = new Set<string>();
    for (const { hero: h, slot, def } of abilities) {
      const sig = signatureOf(def.id);
      expect(sig, def.id).toBeDefined();
      expect(sig?.hero).toBe(h);
      expect(sig?.slot).toBe(slot);
      const key = JSON.stringify({ start: sig?.start, land: sig?.land, beam: sig?.beam });
      expect(seen.has(key), `${def.id} repeats another ability's recipe`).toBe(false);
      seen.add(key);
    }
    expect(allSignatures().size).toBe(96);
  });

  it('gives no two birds the same kit (element and motif)', () => {
    const kits = HERO_IDS.map((h) => `${KITS[h].element}/${KITS[h].motif}`);
    expect(new Set(kits).size).toBe(HERO_IDS.length);
  });

  it('reads the form from the ability data', () => {
    const form = (id: string): string => {
      const def = abilities.find((a) => a.def.id === id)?.def;
      return def ? formOf(def) : '';
    };
    expect(form('hornbill.heavyRounds')).toBe('buff');
    expect(form('hornbill.mudSeal')).toBe('shield');
    expect(form('hornbill.boundingHop')).toBe('dash');
    expect(form('hornbill.markedPrey')).toBe('link');
    expect(form('shrike.impalingBolt')).toBe('bolt');
    expect(form('peacock.dazzle')).toBe('cone');
    expect(form('flamingo.pinkPool')).toBe('heal');
    expect(form('vulture.carrionCircle')).toBe('blast');
    expect(form('cassowary.boomCall')).toBe('nova');
    expect(form('penguin.toboggan')).toBe('mode');
    expect(form('puffin.burrowColony')).toBe('summon');
  });

  it('shows something big enough to see within 0.3 s of every cast, the ultimates biggest', () => {
    for (const { def, slot } of abilities) {
      const sig = signatureOf(def.id);
      if (!sig) continue;
      const fx = new Transients();
      const draw = createDraw(new Group());
      for (const s of [...sig.start, ...sig.land]) fx.parts(s.parts, v(0, 1, 0), v(0, 1, 0), 0xffffff);
      fx.update(0.15, draw);
      const drawn = Object.values(draw.layers).reduce((n, l) => n + l.n, 0);
      expect(drawn, def.id).toBeGreaterThan(3);
      const biggest = Math.max(...sig.land.map((s) => Math.max(s.parts[0].s0, s.parts[0].s1, s.parts[0].len ?? 0)));
      expect(biggest, def.id).toBeGreaterThanOrEqual(slot === 3 ? 4 : 1);
    }
  });

  it('casts each signature in place of the shared flash, with a beam for unit casts, and falls back for unknown ids', () => {
    const world = [hero(1, 'hornbill'), hero(2, 'owl', 'dusk', v(0, 0, 10))];
    const lookup: Lookup = { entity: (id) => world.find((e) => e.id === id), hitscan: () => false, localTeam: 'dawn' };
    const log: string[] = [];
    const sink: FxSink = {
      burst: (kind) => log.push(kind),
      parts: () => log.push('parts'),
      tracer: () => log.push('tracer'),
      beam: () => log.push('beam'),
      hitFlash: () => undefined,
      tether: () => undefined,
    };
    const cast = (ability: string, stage: 'start' | 'land', point = v()): SimEvent => ({ type: 'ability', caster: 1, slot: 0, ability, stage, point });
    mapEvents([cast('hornbill.heavyRounds', 'start'), cast('hornbill.heavyRounds', 'land')], lookup, sink);
    expect(log.length).toBeGreaterThan(4);
    expect(log.every((k) => k === 'parts')).toBe(true);
    log.length = 0;
    mapEvents([cast('hornbill.markedPrey', 'land', v(0, 0, 10))], lookup, sink);
    expect(log).toContain('beam');
    log.length = 0;
    mapEvents([cast('demo', 'start'), cast('demo', 'land')], lookup, sink);
    expect(log).toEqual(['castFlash', 'abilityLand']);
  });

  it('lands an ability projectile in its bird\'s kit, a gun bullet as an ordinary impact', () => {
    const world = [hero(1, 'shrike'), hero(2, 'owl', 'dusk', v(0, 0, 10))];
    const lookup: Lookup = { entity: (id) => world.find((e) => e.id === id), hitscan: () => false, localTeam: 'dawn' };
    const log: string[] = [];
    const sink: FxSink = { burst: (kind) => log.push(kind), parts: () => log.push('parts'), tracer: () => undefined, hitFlash: () => undefined, tether: () => undefined };
    const impact = (via: 'weapon' | 'ability'): SimEvent => ({ type: 'projectile.impact', owner: 1, pos: v(0, 1, 10), normal: v(0, 0, -1), target: 2, beakShot: false, via });
    mapEvents([impact('ability')], lookup, sink);
    expect(log).toEqual(kitOf('shrike')?.impact.map(() => 'parts'));
    log.length = 0;
    mapEvents([impact('weapon')], lookup, sink);
    expect(log).toEqual(['impactBody']);
  });
});
