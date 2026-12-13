/**
 * Helpers the Stage 4 objectives share (GDD §§7.8–7.15): world causes, effect targets, pickups, the hero a hit is
 * credited to, match minutes, and box volumes (rooms, footprints, sight prims) in the map's yaw convention.
 */
import type {
  BoxVolume, CharacterMove, EffectCause, EffectTarget, EffectVia, Entity, EntityId, HeroEntity, PickupEntity, PickupInfo,
  PickupType, SimContext, StatusDef, Team, Vec3,
} from '../core/contracts';
import { TICK_RATE } from '../data/core';
import { GROUND } from '../data/movement';
import * as dmath from '../core/dmath';

const SECONDS_PER_MINUTE = 60;
export const MINUTE_TICKS = SECONDS_PER_MINUTE * TICK_RATE;
/** Feet may sit this far below a box floor and still count as inside it. */
const FLOOR_SLACK = 0.05;
const UP: Vec3 = { x: 0, y: 0, z: 1 };

/** Match minutes now (fractional). */
export const minutes = (ctx: SimContext): number => ctx.clock.tick / TICK_RATE / SECONDS_PER_MINUTE;

export function worldCause(source: EntityId | null, team: Team, origin: Vec3, via: EffectVia): EffectCause {
  return { source, team, via, ability: null, item: null, values: null, songPower: 0, proc: false, origin: { ...origin } };
}

export const targetOf = (e: Entity): EffectTarget => ({ entity: e.id, point: { ...e.pos }, dir: UP });

/** The hero credited for an entity's hits: a hero itself, or a summon's owner. */
export function creditedHero(ctx: SimContext, id: EntityId | null): HeroEntity | undefined {
  let e = id === null ? undefined : ctx.store.get(id);
  if (e?.kind === 'unit' && e.unit.owner !== null) e = ctx.store.get(e.unit.owner);
  return e?.kind === 'hero' ? e : undefined;
}

export function spawnPickup(
  ctx: SimContext,
  type: PickupType,
  pos: Vec3,
  radius: number,
  extra: Partial<Pick<PickupInfo, 'variant' | 'value' | 'expiresAt' | 'melee' | 'claimableAt'>> = {},
): PickupEntity {
  return ctx.store.spawn({
    kind: 'pickup',
    team: 'neutral',
    pos: { ...pos },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    radius,
    pickup: { type, variant: extra.variant ?? '', value: extra.value ?? 0, expiresAt: extra.expiresAt ?? null, carrier: null,
      ...(extra.melee && { melee: extra.melee }), ...(extra.claimableAt !== undefined && { claimableAt: extra.claimableAt }) },
  });
}

/** Apply a status from the world (cleansing any status with the same id first, so a new one replaces the old). */
export function giveStatus(ctx: SimContext, h: HeroEntity, status: StatusDef, cause: EffectCause, durationS?: number): void {
  const target = targetOf(h);
  ctx.effects.apply({ kind: 'cleanse', remove: [status.id] }, target, cause);
  ctx.effects.apply({ kind: 'applyStatus', status, ...(durationS !== undefined && { durationS }) }, target, cause);
}

/** A box volume's frame: local x = dx·cos − dz·sin, local z = dx·sin + dz·cos (map/geometry.ts convention). */
export interface BoxFrame {
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly cos: number;
  readonly sin: number;
  readonly hx: number;
  readonly hy: number;
  readonly hz: number;
}

export const frameOf = (v: BoxVolume): BoxFrame => ({
  cx: v.centre.x, cy: v.centre.y, cz: v.centre.z, cos: dmath.cos(v.yaw), sin: dmath.sin(v.yaw),
  hx: v.size.x / 2, hy: v.size.y / 2, hz: v.size.z / 2,
});

/** Feet at `p` inside the box, `inset` metres clear of its sides, from its floor to its ceiling. */
export function inBox(f: BoxFrame, p: Vec3, inset: number): boolean {
  const dx = p.x - f.cx;
  const dz = p.z - f.cz;
  const lx = dx * f.cos - dz * f.sin;
  const lz = dx * f.sin + dz * f.cos;
  const dy = p.y - f.cy;
  return Math.abs(lx) <= f.hx - inset && Math.abs(lz) <= f.hz - inset && dy >= -f.hy - FLOOR_SLACK && dy <= f.hy;
}

/** Move `p` (x, z) to the nearest point at least `inset` inside the box's sides. */
export function clampToBox(f: BoxFrame, p: Vec3, inset: number): void {
  const dx = p.x - f.cx;
  const dz = p.z - f.cz;
  const ex = Math.max(0, f.hx - inset);
  const ez = Math.max(0, f.hz - inset);
  const lx = Math.min(ex, Math.max(-ex, dx * f.cos - dz * f.sin));
  const lz = Math.min(ez, Math.max(-ez, dx * f.sin + dz * f.cos));
  p.x = f.cx + lx * f.cos + lz * f.sin;
  p.z = f.cz - lx * f.sin + lz * f.cos;
}

export const flatDistSq = (a: Vec3, b: Vec3): number => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/**
 * Units ignore walls (D-CTRL-002), so nothing else stops one walking off a bridge, a bank or a yard's edge into a drop
 * below `floor` (its lane's or camp's ground, less a step), where it may never step back up: a fledgling in the
 * Riverbank bed under the bridge, a creature in the river gorge. (A unit already below `floor` keeps within a step of
 * the ground it stands on.) A unit about to step off slides along the edge instead, a full step along whichever axis
 * keeps it on its ground (the axis it slid along last tick, else the step's larger one, first), or, if neither does,
 * stays put. Falling, or dropping toward `floor` from a deck above it, is unaffected. True when it changed the move `r`
 * (Hotfix 3.5, 3.6). Shared by fledglings and Thicket creatures.
 */
export function holdAtLedge(ctx: SimContext, e: Entity, r: CharacterMove, floor: number): boolean {
  if (r.grounded || (r.pos.x === e.pos.x && r.pos.z === e.pos.z)) return false;
  const top = e.pos.y + GROUND.stepUp;
  const here = ctx.physics.groundHeight(e.pos.x, e.pos.z, top);
  if (here === null || e.pos.y - here > GROUND.snapDown) return false;
  // Already below its floor (in the bed, or on a stair down), it still never steps off more than a step below where it
  // stands: walked off a cellar stair's side, a toad fell through the ground into the cellar (D-ARCH-041, w5).
  const limit = here >= floor ? floor : here - GROUND.stepUp;
  const there = ctx.physics.groundHeight(r.pos.x, r.pos.z, top);
  if (there !== null && there >= limit) return false;
  const dx = r.pos.x - e.pos.x;
  const dz = r.pos.z - e.pos.z;
  const l = dmath.hypot(dx, dz);
  const onto = (x: number, z: number): boolean => {
    const g = ctx.physics.groundHeight(x, z, top);
    if (g === null || g < limit || e.pos.y - g > GROUND.snapDown) return false;
    r.pos.x = x;
    r.pos.y = g;
    r.pos.z = z;
    return true;
  };
  // Following an edge it keeps the way it slid last tick (velocity along that axis only). Re-aimed at the target each
  // tick, it turned back at the target's line and jittered there for good (Riverbank bridge, Hotfix 3.6).
  const onX = e.vel.z === 0 && e.vel.x !== 0;
  const onZ = e.vel.x === 0 && e.vel.z !== 0;
  const sx = onX ? Math.sign(e.vel.x) : Math.sign(dx);
  const sz = onZ ? Math.sign(e.vel.z) : Math.sign(dz);
  const alongX = (): boolean => sx !== 0 && onto(e.pos.x + sx * l, e.pos.z);
  const alongZ = (): boolean => sz !== 0 && onto(e.pos.x, e.pos.z + sz * l);
  if (!(onX || (!onZ && Math.abs(dx) >= Math.abs(dz)) ? alongX() || alongZ() : alongZ() || alongX())) {
    r.pos.x = e.pos.x;
    r.pos.y = here;
    r.pos.z = e.pos.z;
  }
  r.grounded = true;
  return true;
}
