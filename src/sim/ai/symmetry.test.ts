// The main map mirrors Dawn's half onto Dusk's across z = 0. A bot and the same bot on the other flock, in mirrored
// world states, must make mirrored choices: where it stands in its lane (the side offset) and where it stands to siege a
// Shrine (the order of the stand fan). Same hero, same seed, so the bot's own RNG draws match too.
import { describe, expect, it } from 'vitest';
import type { PlayerTeam, Sim, Vec3 } from '../core/contracts';
import { assignLanes } from '../core/lanes';
import { HEROES } from '../heroes/registry';
import { createSim } from '../index';
import { botsOf } from './index';

const other = (t: PlayerTeam): PlayerTeam => (t === 'dawn' ? 'dusk' : 'dawn');
const slot = (team: PlayerTeam) => [{ team, hero: 'owl' as const, controller: 'normal' as const }];
const laneOf = (seed: number, team: PlayerTeam) => assignLanes(seed, slot(team), ['hedgerow', 'riverbank', 'pinewood'], (id) => HEROES[id].def.archetype)[0];
/** A seed that lanes the lone Owl on Riverbank for both flocks: the lane every map mirrors onto itself (core seeds each flock's lanes apart, D-ARCH-034). */
const SEED = Array.from({ length: 100 }, (_, i) => i + 1).find((s) => laneOf(s, 'dawn') === 'riverbank' && laneOf(s, 'dusk') === 'riverbank')!;

async function lone(team: PlayerTeam): Promise<Sim> {
  return createSim({
    seed: SEED, map: 'main', roster: slot(team),
    options: { structures: true, waves: false, neutrals: false, laneStart: false, prematchS: 0 },
  });
}

/** The bot's goal after `n` ticks. */
function goalAfter(sim: Sim, n: number): Vec3 {
  for (let i = 0; i < n; i++) sim.step();
  const goal = botsOf(sim.ctx)[0]!.debug().goal as Vec3 | null;
  expect(goal).not.toBeNull();
  return goal!;
}

function expectMirrored(a: Vec3, b: Vec3): void {
  expect(b.x).toBeCloseTo(a.x, 3);
  expect(b.z).toBeCloseTo(-a.z, 3);
}

describe('bots on the mirrored map make mirrored choices', () => {
  it('lane stand: the same side of the lane line for both flocks', async () => {
    const [dawn, dusk] = await Promise.all([lone('dawn'), lone('dusk')]);
    expectMirrored(goalAfter(dawn, 30), goalAfter(dusk, 30));
  });

  it('siege stand: the fan round a Shrine is searched in mirrored order', async () => {
    const goals: Vec3[] = [];
    for (const team of ['dawn', 'dusk'] as const) {
      const sim = await lone(team);
      const ctx = sim.ctx;
      const me = ctx.store.list('hero')[0]!;
      // The enemy's Riverbank towers fall, which opens its Shrines; Rekindle sends the flock to push (GDD §11.3).
      for (const s of ctx.store.list('structure')) {
        if (s.team !== other(team) || s.structure.lane !== 'riverbank') continue;
        ctx.effects.apply({ kind: 'damage', amount: 1e7, type: 'talon' }, { entity: s.id, point: { ...s.pos }, dir: { x: 0, y: 0, z: 1 } },
          { source: me.id, team, via: 'weapon', ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...me.pos } });
      }
      ctx.teams[team].rekindle = { until: Number.MAX_SAFE_INTEGER, charges: 1 };
      goals.push(goalAfter(sim, 60));
      expect(botsOf(ctx)[0]!.mode()).toBe('push');
    }
    expectMirrored(goals[0]!, goals[1]!);
  });
});
