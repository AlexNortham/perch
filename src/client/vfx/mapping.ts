/**
 * Sim events → effect requests. Pure (no Three): it reads the world through `Lookup` and asks for effects through
 * `FxSink`, so the mapping is unit-tested without a GPU.
 */
import type { EntityId, EntityView, HeroId, MovementEvent, PlayerTeam, SimEvent, Team, Vec3, WeaponDef } from '../../sim/core/contracts';
import { ENEMY_RED, NEUTRAL_COLOUR, TEAM_COLOURS } from '../app/palette';
import { CHEST, GUN, GUN_CLASS, LAND_FX, LOCAL_MUZZLE_SCALE, MAPPING_DRAW, RANGED_DISTANCE, RANGED_TYPES, TRACER } from './constants';
import type { BurstKind, GunClass, Part } from './constants';
import { kitOf, signatureOf } from './signatures';
import type { Spawn } from './signatures';

export interface Lookup {
  /** The entity in the current view (events are facts of the step that produced it). */
  entity(id: EntityId): EntityView | undefined;
  /** Whether this shooter's gun is an instant ray (its tracer is drawn from the event) or fires projectiles. */
  hitscan(shooter: EntityId): boolean;
  /**
   * The shooter's gun class (muzzle flash, tracer size); 'rifle' for anything that is not a bird. Optional, like
   * FxSink's parts and beam, so lookups and sinks written before gap audit 3 (tests/preview-aim) still fit.
   */
  gun?(shooter: EntityId): GunClass;
  /** The local hero's flock (Dawn when there is none). */
  readonly localTeam: PlayerTeam;
  /** The local hero, whose own ride effects are drawn in screen space by the renderer (G16). */
  readonly localHero?: EntityId | null;
  /** The ability of `owner`'s projectile that was nearest `pos` before this step (an impact's own ability). */
  projectileAbility?(owner: EntityId, pos: Vec3): string | null;
}

export interface FxSink {
  /** `axis` is the burst's direction or surface normal (null: up); `tint` replaces the colour of `tint` parts. */
  burst(kind: BurstKind, pos: Vec3, axis: Vec3 | null, tint: number, scale?: number): void;
  /** A data-driven burst: ability signatures and kit impacts. */
  parts?(parts: readonly Part[], pos: Vec3, axis: Vec3 | null, tint: number): void;
  /** `length` is the bright streak's (TRACER.coreLength when absent). */
  tracer(from: Vec3, to: Vec3, colour: number, width: number, length?: number): void;
  beam?(from: Vec3, to: Vec3, colour: number, width: number, life: number): void;
  hitFlash(target: EntityId): void;
  tether(source: EntityId, target: EntityId, on: boolean): void;
  /** A bird started or stopped carrying momentum (speed lines), W11. */
  carry?(hero: EntityId, on: boolean): void;
}

const UP: Vec3 = { x: 0, y: 1, z: 0 };
const DOWN: Vec3 = { x: 0, y: -1, z: 0 };
const WHITE = 0xffffff;

/** Team colour for tints: the flock's light colour; neutral is grey. */
export function teamTint(team: Team): number {
  return team === 'neutral' ? NEUTRAL_COLOUR : TEAM_COLOURS[team].light;
}

export function chestHeight(e: EntityView): number {
  return CHEST[e.kind === 'hero' ? 'hero' : e.kind === 'structure' ? 'structure' : 'unit'];
}

export function chestOf(e: EntityView): Vec3 {
  return { x: e.pos.x, y: e.pos.y + chestHeight(e), z: e.pos.z };
}

function normalised(dx: number, dy: number, dz: number): Vec3 {
  const len = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / len, y: dy / len, z: dz / len };
}

const isPlain = (via: string | undefined): boolean => via === undefined || via === 'weapon';

/** A gun's class from its data (GUN_CLASS): pellets first, then fire rate. */
export function gunClass(w: WeaponDef): GunClass {
  if (w.pellets >= GUN_CLASS.shotgunPellets) return 'shotgun';
  if (w.fireRate >= GUN_CLASS.autoRate) return 'auto';
  if (w.fireRate <= GUN_CLASS.marksmanRate) return 'marksman';
  return 'rifle';
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Movement techniques (W11, D-PHYS-003): each action its own effect, along the event's direction (the facing when it
 * has none). Air moves draw pale streaks and rings, ground and wall moves dust and chips; landings scale with fall
 * speed. The local bird's own dash streaks are left out: they trail toward the camera and read as slabs (G16); its
 * dashes keep the FOV kick, the dust at its feet and the screen-space speed lines (render/ride.ts).
 */
function movement(e: MovementEvent, h: EntityView, local: boolean, sink: FxSink): void {
  const feet = h.pos;
  const chest = chestOf(h);
  const yaw = e.yaw ?? h.yaw;
  const dir = e.dir ?? { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  const back = { x: -dir.x, y: 0, z: -dir.z };
  switch (e.action) {
    case 'dash':
      if (!local) sink.burst('dash', chest, dir, WHITE);
      sink.burst('dashKick', feet, back, WHITE);
      break;
    case 'dashJump':
      if (!local) sink.burst('dash', chest, dir, WHITE);
      sink.burst('jump', feet, UP, WHITE);
      break;
    case 'airDash': {
      const s = e.speed ?? 1;
      if (!local) sink.burst('airDash', chest, normalised(dir.x * s, e.vy ?? 0, dir.z * s), WHITE);
      break;
    }
    case 'instantAirDash':
      if (!local) sink.burst('airDash', chest, dir, WHITE);
      sink.burst('dashKick', feet, back, WHITE);
      break;
    case 'dashEnd':
      sink.burst('dashEnd', chest, dir, WHITE);
      break;
    case 'dashCancel':
      sink.burst('dashKick', feet, back, WHITE, LAND_FX.min);
      break;
    case 'shortHop':
      sink.burst('bunnyHop', feet, dir, WHITE);
      break;
    case 'edgeBoost':
    case 'mantleBoost':
      sink.burst('boost', feet, normalised(dir.x * (e.speed ?? 1), e.vy ?? 1, dir.z * (e.speed ?? 1)), WHITE);
      break;
    case 'cornerBoost':
      sink.burst('boost', feet, UP, WHITE);
      sink.burst('wallJump', { x: chest.x - dir.x * h.radius, y: chest.y, z: chest.z - dir.z * h.radius }, dir, WHITE, LAND_FX.min);
      break;
    case 'downDash':
      if (!local) sink.burst('downDash', chest, DOWN, WHITE);
      break;
    case 'jump':
    case 'mantle':
      sink.burst('jump', feet, UP, WHITE);
      break;
    case 'airJump':
      sink.burst('airJump', feet, DOWN, WHITE);
      break;
    case 'bunnyHop':
      sink.burst('bunnyHop', feet, dir, WHITE);
      break;
    case 'slideHop':
      sink.burst('slideHop', feet, normalised(dir.x, 1, dir.z), WHITE);
      break;
    case 'wallJump':
      // The wall is behind the push: the puff sits on it and blows out along the push.
      sink.burst('wallJump', { x: chest.x - dir.x * h.radius, y: chest.y, z: chest.z - dir.z * h.radius }, dir, WHITE);
      break;
    case 'land':
      sink.burst('dust', feet, UP, WHITE, clamp((e.fallSpeed ?? LAND_FX.ref) / LAND_FX.ref, LAND_FX.min, LAND_FX.max));
      break;
    case 'hardLand':
      sink.burst('hardLand', feet, UP, WHITE, clamp((e.fallSpeed ?? LAND_FX.hardRef) / LAND_FX.hardRef, 1, LAND_FX.hardMax));
      break;
    case 'slide':
    case 'mantleGlide':
      sink.burst('slideStart', feet, back, WHITE);
      sink.burst('slideSpark', feet, back, WHITE);
      break;
    case 'slideEnd':
      sink.burst('slideEnd', feet, UP, WHITE);
      break;
    case 'carryStart':
    case 'carryEnd':
      sink.carry?.(e.hero, e.action === 'carryStart');
      break;
    case 'updraftOn':
      if (!local) sink.burst('updraftOn', feet, UP, WHITE);
      break;
    case 'updraftBoost':
      if (!local) sink.burst('updraftBoost', feet, UP, WHITE);
      break;
    case 'updraftKnock':
      sink.burst('wallSlam', chest, UP, WHITE);
      break;
    case 'climbOn':
      sink.burst('climbOn', { x: chest.x + dir.x * h.radius, y: chest.y, z: chest.z + dir.z * h.radius }, back, WHITE);
      break;
    case 'teleport':
      sink.burst('teleport', chest, UP, WHITE);
      break;
    case 'wallSlam':
      sink.burst('wallSlam', chest, UP, WHITE);
      break;
    default:
      break;
  }
}

/** A cast closer than this to the caster's feet (a self cast) aims along the caster's facing. */
const SELF_REACH = 0.5;

/** Spawn a signature's pieces about the caster and the event's point. */
function spawn(list: readonly Spawn[], caster: EntityView, point: Vec3, sink: FxSink): void {
  const chest = chestOf(caster);
  const self = Math.hypot(point.x - caster.pos.x, point.z - caster.pos.z) < SELF_REACH;
  const aim = self ? { x: Math.sin(caster.yaw), y: 0, z: Math.cos(caster.yaw) } : normalised(point.x - chest.x, point.y - chest.y, point.z - chest.z);
  const target = { x: point.x, y: point.y + CHEST.hero, z: point.z };
  const back = { x: -aim.x, y: -aim.y, z: -aim.z };
  for (const s of list) {
    const pos = s.at === 'caster' ? chest : s.at === 'feet' ? caster.pos : s.at === 'point' ? point : target;
    sink.parts?.(s.parts, pos, s.axis === 'up' ? UP : s.axis === 'down' ? DOWN : s.axis === 'back' ? back : aim, WHITE);
  }
}

export function mapEvents(events: readonly SimEvent[], lk: Lookup, sink: FxSink): void {
  for (const e of events) {
    switch (e.type) {
      case 'weapon.fired': {
        const gun = GUN[lk.gun?.(e.shooter) ?? 'rifle'];
        sink.burst(gun.muzzle, e.muzzle, e.dir, WHITE, e.shooter === lk.localHero ? LOCAL_MUZZLE_SCALE : 1);
        if (!lk.hitscan(e.shooter)) break; // Projectile guns: the bullet itself is drawn from the view.
        // weapon.traces carries every pellet's true endpoint, misses included; the impact scan is the fallback.
        if (events.some((t) => t.type === 'weapon.traces' && t.shooter === e.shooter)) break;
        const shooter = lk.entity(e.shooter);
        const colour = shooter && shooter.team !== lk.localTeam ? TRACER.enemy : TRACER.ally;
        const width = TRACER.width * gun.width;
        const length = TRACER.coreLength * gun.length;
        let hits = 0;
        for (const i of events) {
          if (i.type !== 'projectile.impact' || i.owner !== e.shooter || !isPlain(i.via)) continue;
          if (i.target !== null && lk.entity(i.target)?.kind === 'pickup') continue; // bullets pass through pods
          sink.tracer(e.muzzle, i.pos, colour, width, length);
          hits++;
        }
        if (hits === 0) {
          const far = { x: e.muzzle.x + e.dir.x * TRACER.missLength, y: e.muzzle.y + e.dir.y * TRACER.missLength, z: e.muzzle.z + e.dir.z * TRACER.missLength };
          sink.tracer(e.muzzle, far, colour, width, length);
        }
        break;
      }
      case 'weapon.traces': {
        const shooter = lk.entity(e.shooter);
        const colour = shooter && shooter.team !== lk.localTeam ? TRACER.enemy : TRACER.ally;
        const gun = GUN[lk.gun?.(e.shooter) ?? 'rifle'];
        for (const end of e.ends) sink.tracer(e.muzzle, end, colour, TRACER.width * gun.width, TRACER.coreLength * gun.length);
        break;
      }
      case 'structure.attack': {
        const s = lk.entity(e.structure);
        const tint = s ? teamTint(s.team) : WHITE;
        if (e.attack === 'stomp' || e.attack === 'pulse' || e.attack === 'screech' || e.attack === 'rain' || e.attack === 'gale' || e.attack === 'transition') {
          sink.burst('structureBlast', e.point, UP, tint);
        } else {
          sink.tracer(e.origin, e.point, tint, e.attack === 'beam' ? TRACER.structureWidth * MAPPING_DRAW.beamWidthScale : TRACER.structureWidth);
        }
        break;
      }
      case 'structure.state': {
        const s = lk.entity(e.structure);
        if (s && (e.state === 'phase2' || e.state === 'wardDown')) sink.burst('structureBlast', chestOf(s), UP, teamTint(s.team));
        break;
      }
      case 'patron.depleted': {
        const s = lk.entity(e.structure);
        if (s) sink.burst('structureBlast', chestOf(s), UP, WHITE);
        break;
      }
      case 'projectile.impact': {
        const target = e.target === null ? undefined : lk.entity(e.target);
        if (target?.kind === 'pickup') break; // pod.resolved draws the pod's end
        if (e.beakShot) sink.burst('beakFlash', e.pos, e.normal, WHITE);
        // An ability's projectile lands in its own impact (its spec's, else its bird's kit).
        const owner = e.owner === null || e.via !== 'ability' ? undefined : lk.entity(e.owner);
        const id = owner && e.owner !== null ? lk.projectileAbility?.(e.owner, e.pos) : null;
        const impactOf = (id ? signatureOf(id)?.impact : undefined) ?? (owner?.kind === 'hero' ? kitOf(owner.type as HeroId)?.impact : undefined);
        if (impactOf) {
          for (const p of impactOf) {
            const axis = p.axis === 'up' ? UP : p.axis === 'down' ? DOWN : e.normal;
            sink.parts?.(p.parts, p.at === 'target' ? { x: e.pos.x, y: e.pos.y + CHEST.unit, z: e.pos.z } : e.pos, axis, WHITE);
          }
          break;
        }
        sink.burst(!target ? 'impactWorld' : target.kind === 'structure' ? 'impactStructure' : 'impactBody', e.pos, e.normal, WHITE);
        break;
      }
      case 'damage.applied': {
        if (e.via !== 'status') sink.hitFlash(e.target);
        if (e.via !== 'unit' && e.via !== 'structure') break;
        const src = e.source === null ? undefined : lk.entity(e.source);
        if (!src) break;
        const from = chestOf(src);
        const dist = Math.hypot(e.pos.x - src.pos.x, e.pos.z - src.pos.z);
        if (src.kind === 'structure' || RANGED_TYPES.includes(src.type) || dist > RANGED_DISTANCE) {
          sink.tracer(from, e.pos, teamTint(src.team), src.kind === 'structure' ? TRACER.structureWidth : TRACER.unitWidth);
        } else {
          sink.burst('swipe', e.pos, normalised(e.pos.x - src.pos.x, 0, e.pos.z - src.pos.z), teamTint(src.team));
        }
        break;
      }
      case 'melee': {
        const a = lk.entity(e.attacker);
        if (!a) break;
        const at = chestOf(a);
        const reach = { x: at.x + Math.sin(a.yaw) * MAPPING_DRAW.reachForward, y: at.y, z: at.z + Math.cos(a.yaw) * MAPPING_DRAW.reachForward };
        if (e.target === null) sink.burst('whiff', reach, { x: Math.sin(a.yaw), y: 0, z: Math.cos(a.yaw) }, teamTint(a.team));
        else sink.burst(e.heavy ? 'swipeHeavy' : 'swipe', reach, { x: Math.sin(a.yaw), y: 0, z: Math.cos(a.yaw) }, teamTint(a.team));
        break;
      }
      case 'parry': {
        const h = lk.entity(e.hero);
        if (h) sink.burst(e.outcome === 'success' ? 'parry' : e.outcome === 'start' ? 'parryStart' : 'parryWhiff', chestOf(h), UP, WHITE);
        break;
      }
      case 'entity.died': {
        if (e.victimKind !== 'projectile') sink.burst('death', { x: e.pos.x, y: e.pos.y + MAPPING_DRAW.deathLift, z: e.pos.z }, UP, WHITE);
        break;
      }
      case 'pod.resolved':
        sink.burst(e.outcome === 'secured' ? 'podSecured' : 'podDenied', e.pos, UP, WHITE);
        break;
      case 'movement': {
        const h = lk.entity(e.hero);
        if (h) movement(e, h, e.hero === lk.localHero, sink);
        break;
      }
      case 'tether':
        sink.tether(e.source, e.target, e.stage === 'start');
        break;
      case 'ability': {
        const caster = lk.entity(e.caster);
        const sig = signatureOf(e.ability);
        if (sig && caster) {
          // Each ability's own signature (gap audit 3 #4): a wind-up at 'start', its form's read when it lands.
          if (e.stage === 'start') spawn(sig.start, caster, e.point, sink);
          else if (e.stage === 'land') {
            spawn(sig.land, caster, e.point, sink);
            if (sig.beam > 0) sink.beam?.(chestOf(caster), { x: e.point.x, y: e.point.y + CHEST.hero, z: e.point.z }, sig.beamColour, sig.beam, sig.beamLife);
          } else spawn(sig.end, caster, e.point, sink);
          break;
        }
        const tint = caster ? teamTint(caster.team) : WHITE;
        if (e.stage === 'start' && caster) sink.burst('castFlash', chestOf(caster), UP, tint);
        else if (e.stage === 'land') sink.burst('abilityLand', e.point, UP, caster && caster.team !== lk.localTeam ? ENEMY_RED : tint);
        break;
      }
      default:
        break;
    }
  }
}
