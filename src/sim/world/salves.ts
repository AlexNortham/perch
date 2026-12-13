/**
 * The Mender's Salve (D-SYS-019, docs/reference/trooper-reference.md): a dying Mender drops one where it fell. Only a
 * hero of the other flock takes it, within SALVE.reachM (flat, in the pickups' height band), before SALVE.lifeS runs
 * out. Taking it heals the taker's flock within SALVE.radiusM over SALVE.overS: each hero (missing health × missing +
 * base + perMinute × minutes) ÷ the heroes there, each fledgling that × unitMult. On whenever fledglings are.
 */
import type { EffectCause, Hasher, HeroEntity, PickupEntity, SimContext, UnitEntity } from '../core/contracts';
import { distSq, ticks } from '../core/math';
import { TICK_RATE } from '../data/core';
import { PICKUPS, SALVE } from '../data/world';
import { isFledgling } from './fledglings';
import { flatDistSq, spawnPickup, targetOf, worldCause } from './neutral';

const SECONDS_PER_MINUTE = 60;

export interface Salves {
  update(): void;
  hash(h: Hasher): void;
}

export function createSalves(ctx: SimContext): Salves {
  const live: PickupEntity[] = [];

  ctx.bus.on('entity.died', (ev) => {
    if (ev.victimKind !== 'unit' || ev.victimType !== 'mender' || ev.victimTeam === 'neutral') return;
    live.push(spawnPickup(ctx, 'salve', { ...ev.pos, y: ev.pos.y + SALVE.radius }, SALVE.radius,
      { variant: ev.victimTeam, expiresAt: ctx.clock.tick + ticks(SALVE.lifeS) }));
  });

  const mend = (taker: HeroEntity, cause: EffectCause): void => {
    const flat = SALVE.base + (SALVE.perMinute * ctx.clock.tick) / TICK_RATE / SECONDS_PER_MINUTE;
    const near = (e: HeroEntity | UnitEntity): boolean =>
      e.team === taker.team && !e.health.dead && distSq(e.pos, taker.pos) <= SALVE.radiusM ** 2;
    const heroes = ctx.store.list('hero').filter(near);
    const share = 1 / Math.max(1, heroes.length);
    const heal = (e: HeroEntity | UnitEntity, mult: number): void => {
      const amount = ((e.stats.final.maxHealth - e.health.hp) * SALVE.missing + flat) * share * mult;
      ctx.effects.apply({ kind: 'heal', amount, overS: SALVE.overS }, targetOf(e), cause);
    };
    for (const a of heroes) heal(a, 1);
    for (const u of ctx.store.list('unit')) if (isFledgling(u) && near(u)) heal(u, SALVE.unitMult);
  };

  return {
    update() {
      if (live.length === 0) return;
      const now = ctx.clock.tick;
      const heroes = ctx.store.list('hero');
      let k = 0;
      for (const p of live) {
        if (p.removed) continue;
        if (p.pickup.expiresAt !== null && now >= p.pickup.expiresAt) {
          ctx.store.despawn(p.id);
          continue;
        }
        const taker = heroes.find((h) => {
          const dy = p.pos.y - h.pos.y;
          return !h.health.dead && h.team !== p.pickup.variant && dy >= -PICKUPS.below && dy <= PICKUPS.above &&
            flatDistSq(h.pos, p.pos) <= SALVE.reachM ** 2;
        });
        if (!taker) {
          live[k++] = p;
          continue;
        }
        ctx.store.despawn(p.id);
        mend(taker, worldCause(null, 'neutral', p.pos, 'objective'));
      }
      live.length = k;
    },
    hash(h) {
      h.value(live.map((p) => p.id));
    },
  };
}
