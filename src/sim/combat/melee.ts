/**
 * Melee and parry (GDD §5.7, §5.8). One button: released before heavyHoldS is a light swing (hits lightHitS after
 * the release); held to heavyHoldS commits a heavy swing (lunge, hit heavyWindupS after the press). A swing is a
 * sphere cast of radiusM along the look direction from the camera pivot, reachM long; the nearest hitbox is struck.
 */
import { COMBAT, STUN } from '../data/combat';
import { Button, Layer } from '../core/contracts';
import type { DashEffect, DisplaceEffect, EntityId, SimContext, Vec3 } from '../core/contracts';
import { lookDir, pivotHeight } from '../core/aim';
import { copy, ticks } from '../core/math';
import { isDamageable } from './damage';
import type { Damage } from './damage';
import type { Guns } from './guns';
import type { CastFilter, Hit, Hitboxes } from './hitboxes';
import type { Statuses } from './statuses';
import { Melee } from './types';
import type { HeroState } from './types';
import * as dmath from '../core/dmath';

const M = COMBAT.melee;
const P = COMBAT.parry;
const LUNGE: DashEffect = { kind: 'dash', distance: M.heavyLungeM, durationS: M.heavyWindupS - M.heavyHoldS, dir: 'aim' };
const KNOCKBACK: DisplaceEffect = { kind: 'displace', mode: 'push', distance: M.heavyKnockbackM };

export interface MeleeSystem {
  /** Combat phase, per living hero: parry window, melee input and swings. */
  tick(s: HeroState): void;
}

export function createMelee(
  ctx: SimContext,
  hb: Hitboxes,
  damage: Damage,
  statuses: Statuses,
  guns: Guns,
  heroes: ReadonlyMap<EntityId, HeroState>,
): MeleeSystem {
  const f: CastFilter = {
    team: null,
    allies: false,
    ignore: -1,
    heroes: true,
    units: true,
    structures: true,
    pods: true,
    ember: false,
    melee: null,
  };

  /** Light damage: the meleeDamage stat (base plus growth), with the GDD default when hero data gives no base. */
  const lightDamage = (s: HeroState): number =>
    s.hero.stats.final.meleeDamage + (s.hero.stats.base.meleeDamage === undefined ? M.lightDamage : 0);

  const parrying = (s: HeroState, now: number): boolean =>
    s.parryClose >= 0 && now >= s.parryOpen && now < s.parryClose && !s.hero.stats.conditions.has('stunned');

  /** Aim the shared filter and return the sweep's origin (the camera pivot) and direction for `s`. */
  const aim = (s: HeroState, heavy: boolean): { origin: Vec3; dir: Vec3 } => {
    const h = s.hero;
    const crouch = h.motor.crouching || h.motor.sliding;
    f.team = h.team;
    f.ignore = h.id;
    f.ember = heavy;
    f.melee = heavy ? 'heavy' : 'light';
    return { origin: { x: h.pos.x, y: h.pos.y + pivotHeight(s.def.body, crouch), z: h.pos.z }, dir: lookDir(h.yaw, h.pitch) };
  };

  /**
   * GDD §5.7 "lunges up to 3.5 m": the lunge stops with the first thing the sweep would strike still a sweep radius
   * ahead. Pickups have no collider, so a full lunge carried a hero 1 m from a rune, Ember or Egg past it before the
   * hit landed (0.6 s after the press), and the swing whiffed.
   */
  const lungeDistance = (s: HeroState): number => {
    const { origin, dir } = aim(s, true);
    const max = M.heavyLungeM + M.reachM;
    const cover = ctx.physics.raycast(origin, dir, max, Layer.World);
    const first = hb.cast(origin, dir, cover?.distance ?? max, M.radiusM, f)[0];
    return first ? Math.min(M.heavyLungeM, Math.max(0, first.t - M.radiusM)) : M.heavyLungeM;
  };

  const startSwing = (s: HeroState, heavy: boolean): void => {
    const now = ctx.clock.tick;
    const h = s.hero;
    if (heavy) {
      s.melee = Melee.Heavy;
      h.weapon.meleePose = 'heavy';
      s.meleeAt = s.meleeAt + ticks(M.heavyWindupS);
      s.meleeEnd = s.meleeAt + ticks(M.heavyRecoveryS);
      s.meleeCause.origin = copy(h.pos);
      const distance = lungeDistance(s);
      ctx.effects.apply(distance < M.heavyLungeM ? { ...LUNGE, distance } : LUNGE, { entity: h.id, point: copy(h.pos), dir: lookDir(h.yaw, h.pitch) },
        s.meleeCause);
    } else {
      s.melee = Melee.Light;
      h.weapon.meleePose = 'light';
      s.meleeAt = now + ticks(M.lightHitS);
      s.meleeEnd = now + ticks(M.lightTotalS);
    }
    statuses.endOnAttack(h);
  };

  const swing = (s: HeroState, heavy: boolean): void => {
    const h = s.hero;
    const now = ctx.clock.tick;
    const { origin, dir } = aim(s, heavy);
    const cover = ctx.physics.raycast(origin, dir, M.reachM, Layer.World);
    // A pickup (pod, Egg, rune, Ember) is reported and takes nothing; the swing goes on to what stands behind it.
    let pickup: EntityId | null = null;
    let first: Hit | undefined;
    for (const hit of hb.cast(origin, dir, cover?.distance ?? M.reachM, M.radiusM, f)) {
      if (ctx.store.get(hit.id)?.kind !== 'pickup') {
        first = hit;
        break;
      }
      pickup ??= hit.id;
    }
    const target = first ? ctx.store.get(first.id) : undefined;
    s.meleeCause.origin = copy(h.pos);
    if (pickup !== null) ctx.bus.emit({ type: 'melee', attacker: h.id, heavy, target: pickup, parried: false });
    if (!first || !target) {
      if (pickup === null) ctx.bus.emit({ type: 'melee', attacker: h.id, heavy, target: null, parried: false });
      return;
    }
    const ps = target.kind === 'hero' ? heroes.get(target.id) : undefined;
    if (ps && parrying(ps, now)) {
      const toAttacker = (h.pos.x - target.pos.x) * dmath.sin(target.yaw) + (h.pos.z - target.pos.z) * dmath.cos(target.yaw);
      if (toAttacker >= 0) {
        // Parried from the front: no damage, the attacker is stunned, the parry is ready again (GDD §5.8).
        ps.parryOpen = -1;
        ps.parryClose = -1;
        ps.parryReady = now;
        delete ps.hero.weapon.meleePose;
        delete h.weapon.meleePose;
        ps.meleeCause.origin = copy(target.pos);
        statuses.apply(h, STUN, ps.meleeCause, P.stunS, 1, 1);
        ctx.bus.emit({ type: 'melee', attacker: h.id, heavy, target: target.id, parried: true });
        ctx.bus.emit({ type: 'parry', hero: target.id, outcome: 'success', attacker: h.id });
        return;
      }
    }
    ctx.bus.emit({ type: 'melee', attacker: h.id, heavy, target: target.id, parried: false });
    if (!isDamageable(target)) return;
    const light = lightDamage(s);
    const point = { x: origin.x + dir.x * first.t, y: origin.y + dir.y * first.t, z: origin.z + dir.z * first.t };
    damage.request(target.id, s.meleeCause, 'talon', heavy ? light * M.heavyMult + M.heavyFlat : light, point).heavy = heavy;
    if (heavy) ctx.effects.apply(KNOCKBACK, { entity: target.id, point: copy(target.pos), dir }, s.meleeCause);
  };

  return {
    tick(s) {
      const h = s.hero;
      const now = ctx.clock.tick;
      const c = h.stats.conditions;
      const cmd = h.command;
      const stunned = c.has('stunned');
      const riding = h.motor.updraft !== null;
      if (s.parryClose >= 0 && !stunned && (now >= s.parryClose || riding)) {
        // Whiff: nothing parried in the window, or the parry dropped by latching onto an Updraft, which costs the same
        // as a miss (no free reset by latching and getting off). A stun still drops a parry with no cooldown.
        s.lockout = s.parryClose + ticks(P.whiffLockoutS);
        s.parryReady = s.parryClose + ticks(P.cooldownS);
        s.parryOpen = -1;
        s.parryClose = -1;
        delete h.weapon.meleePose;
        ctx.bus.emit({ type: 'parry', hero: h.id, outcome: 'whiff', attacker: null });
      }
      // Stunned, or on an Updraft from the latch on (D-SYS-032): no melee or parry, and one under way is dropped.
      if (stunned || riding) {
        s.melee = Melee.Idle;
        s.parryOpen = -1;
        s.parryClose = -1;
        delete h.weapon.meleePose;
        return;
      }
      const idle = s.melee === Melee.Idle;
      if (
        (cmd.pressed & Button.Parry) !== 0 &&
        idle &&
        s.parryClose < 0 &&
        now >= s.parryReady &&
        now >= s.lockout &&
        !c.has('eggCarrier') &&
        !h.motor.mantling
      ) {
        h.weapon.meleePose = 'parry';
        damage.inCombat(h);
        s.parryOpen = now + ticks(P.delayS);
        s.parryClose = s.parryOpen + ticks(P.windowS);
        guns.cancelReload(s);
        ctx.bus.emit({ type: 'parry', hero: h.id, outcome: 'start', attacker: null });
        return;
      }
      if (idle) {
        if ((cmd.pressed & Button.Melee) === 0 || now < s.lockout || s.parryClose >= 0 || h.motor.mantling) return;
        h.weapon.meleePose = 'charging';
        damage.inCombat(h);
        s.melee = Melee.Charging;
        s.meleeAt = now;
        guns.cancelReload(s);
      }
      if (s.melee === Melee.Charging) {
        if ((cmd.held & Button.Melee) === 0) startSwing(s, false);
        else if (now - s.meleeAt >= ticks(M.heavyHoldS)) startSwing(s, true);
        return;
      }
      if (s.meleeAt >= 0 && now >= s.meleeAt) {
        s.meleeAt = -1;
        swing(s, s.melee === Melee.Heavy);
      }
      if (now >= s.meleeEnd) {
        s.melee = Melee.Idle;
        delete h.weapon.meleePose;
      }
    },
  };
}
