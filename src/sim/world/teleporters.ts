/**
 * Teleporter pads (D-LEVEL-019): a living hero who stands on a pad for its channelS (default TELEPORT.channelS) arrives on its pair. Leaving
 * the pad, or dying, cancels the channel; a hero who arrives must step off before the pair will take them back.
 */
import type { EntityId, Hasher, SimContext } from '../core/contracts';
import { ticks } from '../core/math';
import { TELEPORT } from '../data/world';
import { flatDistSq, worldCause } from './neutral';

const UP = { x: 0, y: 1, z: 0 } as const;
/** The channel's start tick; null once the hero has arrived and not yet stepped off. */
type Channel = { readonly pad: number; readonly since: number | null };

export function createTeleporters(ctx: SimContext) {
  const pads = ctx.map.teleporters ?? [];
  const on = new Map<EntityId, Channel>();
  const channel = pads.map((p) => ticks(p.channelS ?? TELEPORT.channelS));
  return {
    update() {
      if (pads.length === 0) return;
      const now = ctx.clock.tick;
      for (const h of ctx.store.list('hero')) {
        const pad = h.health.dead ? -1 : pads.findIndex((p) =>
          flatDistSq(h.pos, p.pos) <= p.radius * p.radius && Math.abs(h.pos.y - p.pos.y) <= TELEPORT.padHeight);
        const c = on.get(h.id);
        if (pad < 0) on.delete(h.id);
        else if (!c || c.pad !== pad) on.set(h.id, { pad, since: now });
        else if (c.since !== null && now - c.since >= channel[pad]!) {
          const to = pads[pads[pad]!.pair]!;
          ctx.effects.apply({ kind: 'teleport', to: 'point', face: 'keep' }, { entity: h.id, point: { ...to.pos }, dir: UP },
            worldCause(h.id, h.team, pads[pad]!.pos, 'objective'));
          on.set(h.id, { pad: pads[pad]!.pair, since: null });
        }
      }
    },
    hash(h: Hasher) {
      if (pads.length > 0) h.value(on);
    },
  };
}
