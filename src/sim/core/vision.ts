import { SeenBy } from './contracts';
import type { PlayerTeam } from './contracts';

/**
 * The shared visibility service's read side: can `team` see this entity (or its EntityView) this tick? sim/world
 * writes `seenBy` every tick in the world phase from the GDD §11.1 vision rule and the reveal, invisibility and true
 * sight statuses; bots, structure and fledgling targeting, the minimap and outlines all read it through this.
 */
export function canSee(team: PlayerTeam, entity: { readonly seenBy: number }): boolean {
  return (entity.seenBy & SeenBy[team]) !== 0;
}

/** World and map-only reveals put an icon on the minimap; a hero's long, world-only sight does not (D-ARCH-040). */
export function canSeeOnMap(
  team: PlayerTeam,
  entity: { readonly seenBy: number; readonly mapSeenBy?: number; readonly worldOnlySeenBy?: number },
): boolean {
  return ((entity.mapSeenBy ?? (entity.seenBy & ~(entity.worldOnlySeenBy ?? 0))) & SeenBy[team]) !== 0;
}

