/**
 * Visuals that follow entities, redrawn from the view every frame (nothing is stored per entity beyond a pod's and a
 * projectile's first sighting): ability and gun projectiles, seed pods, areas, summon placeholders, status markers,
 * barriers, tethers, hit flashes and the movement effects that last while a flag is up (slide sparks, Updraft wind).
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { EntityId, EntityView, PlayerTeam, Vec3 } from '../../sim/core/contracts';
import { ViewFlag } from '../../sim/core/contracts';
import type { Frame } from '../app/contracts';
import { entityById } from '../app/loop';
import { ALLY_TEAL, ENEMY_RED, NEUTRAL_COLOUR, TEAM_COLOURS } from '../app/palette';
import {
  AREA, BARRIER, CARRY_EVERY, CHEST, DASH_TRAIL_EVERY, SLIDE_DUST_EVERY, MELEE, HEAD, HIT_FLASH, HIT_FLASH_CAPACITY, MARKER, MARKER_BITS, MAX_TETHERS, PROJECTILE, POD, SLIDE_SPARK_EVERY, SUMMON, TETHER,
  TRACER, WIND_EVERY,
  AREA_DRAW, HALF_TURN_DEG, HIT_FLASH_DRAW, MARKER_DRAW, MELEE_DRAW, POD_DRAW, PROJECTILE_DRAW, SLIDE_SPARK, SUMMON_DRAW,
  TETHER_DRAW,
} from './constants';
import { chestHeight } from './mapping';
import { drawnByVfx } from '../app/drawn';
import { faceZ, identity, rgb } from './fx';
import type { Draw, Transients } from './fx';
import type { Model } from './abilities';
import { AREA_EMIT_EVERY, AREA_EMIT_MAX_RADIUS, MODEL_PULSE_HZ } from './data/emitters';
import { kitOfAbility, signatureOf, summonerOf } from './signatures';

const TAU = Math.PI * 2;
const DEG = Math.PI / HALF_TURN_DEG;
const UP = { x: 0, y: 1, z: 0 };
const WHITE = 0xffffff;
const Y_UP = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);
const ORIGIN: readonly [number, number, number] = [0, 0, 0];
/** Model pieces: a ring or band stood up to face forward (+y onto +z), and a half turn about y. */
const FACE_FORWARD = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
const FLIP = new Quaternion().setFromAxisAngle(Y_UP, Math.PI);
/** Enemy projectiles with a model keep a faint red shell (friend or foe) at this strength. */
const ENEMY_SHELL = 0.5;

export interface Source {
  /** The entity in the current view or the self-test's synthetic ones. */
  entity(id: EntityId): EntityView | undefined;
  readonly entities: readonly EntityView[];
  /** Hero status bits (MARKER_BITS) by entity id. */
  readonly statusBits: ReadonlyMap<EntityId, number>;
  /** Heroes holding a barrier (HeroView.barrier > 0). */
  readonly barriers: ReadonlySet<EntityId>;
  readonly localTeam: PlayerTeam;
  /** Self-test overrides: a frozen clock for pod ages, pod birth times, and slowed hit flashes. */
  readonly now: number | null;
  readonly podBorn: ReadonlyMap<EntityId, number> | null;
  readonly timeScale: number;
}

interface Flash {
  id: EntityId;
  age: number;
  live: boolean;
}

export class Bound {
  private readonly q = new Quaternion();
  private readonly mq = new Quaternion();
  private readonly spinQ = new Quaternion();
  private readonly basis = new Matrix4();
  private readonly fwd = new Vector3();
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private areaEmit = false;
  private readonly colour = { r: 0, g: 0, b: 0 };
  private readonly podSeen = new Map<EntityId, number>();
  /** Where each projectile was first drawn: its trail never reaches back past it (toward the shooter's camera). */
  private readonly shotFrom = new Map<EntityId, Vec3>();
  private readonly tethers: { source: EntityId; target: EntityId }[] = [];
  private readonly flashes: Flash[] = [];
  private flashNext = 0;
  private clock = 0;
  /** Seconds since each per-frame movement effect last spawned. */
  private readonly since = { slide: 0, wind: 0, dust: 0, trail: 0, carry: 0, area: 0 };
  /** Birds carrying momentum (W11 carryStart/carryEnd): speed lines stream past them. */
  private readonly carrying = new Set<EntityId>();
  // Interpolated position of the entity being drawn.
  private x = 0;
  private y = 0;
  private z = 0;

  constructor(
    private readonly draw: Draw,
    private readonly fx: Transients,
  ) {
    for (let i = 0; i < HIT_FLASH_CAPACITY; i++) this.flashes.push({ id: -1, age: 0, live: false });
  }

  /** Forget everything remembered between frames (new session). */
  reset(): void {
    this.podSeen.clear();
    this.shotFrom.clear();
    this.carrying.clear();
    this.tethers.length = 0;
    for (const f of this.flashes) f.live = false;
  }

  tether(source: EntityId, target: EntityId, on: boolean): void {
    const i = this.tethers.findIndex((t) => t.source === source && t.target === target);
    if (!on) {
      if (i >= 0) this.tethers.splice(i, 1);
    } else if (i < 0 && this.tethers.length < MAX_TETHERS) this.tethers.push({ source, target });
  }

  carry(id: EntityId, on: boolean): void {
    if (on) this.carrying.add(id);
    else this.carrying.delete(id);
  }

  /** True once every `every` seconds for the named per-frame effect. */
  private due(name: keyof Bound['since'], every: number, dt: number): boolean {
    this.since[name] += dt;
    if (this.since[name] < every) return false;
    this.since[name] = 0;
    return true;
  }

  hitFlash(id: EntityId): void {
    const f = this.flashes.find((x) => x.live && x.id === id) ?? this.flashes[this.flashNext++ % HIT_FLASH_CAPACITY];
    if (!f) return;
    f.id = id;
    f.age = 0;
    f.live = true;
  }

  private at(frame: Frame, e: EntityView): void {
    const before = entityById(frame.prev, e.id) ?? e;
    const a = frame.alpha;
    this.x = before.pos.x + (e.pos.x - before.pos.x) * a;
    this.y = before.pos.y + (e.pos.y - before.pos.y) * a;
    this.z = before.pos.z + (e.pos.z - before.pos.z) * a;
  }

  /** Push one instance in a hex colour scaled by `k`. */
  private put(shape: keyof Draw['layers'], q: Quaternion, x: number, y: number, z: number, sx: number, sy: number, sz: number, hex: number, k: number): void {
    const c = this.colour;
    rgb(hex, c);
    this.draw.layers[shape].push(q, x, y, z, sx, sy, sz, c.r * k, c.g * k, c.b * k);
  }

  private sphere(x: number, y: number, z: number, r: number, hex: number, k: number): void {
    this.put('sphere', identity(), x, y, z, r, r, r, hex, k);
  }

  private ring(x: number, y: number, z: number, r: number, hex: number, k: number): void {
    this.put('ring', identity(), x, y, z, r, r, r, hex, k);
  }

  frame(frame: Frame, src: Source): void {
    const dt = frame.dt;
    this.clock += dt;
    const slide = this.due('slide', SLIDE_SPARK_EVERY, dt);
    const wind = this.due('wind', WIND_EVERY, dt);
    const dust = this.due('dust', SLIDE_DUST_EVERY, dt);
    const trail = this.due('trail', DASH_TRAIL_EVERY, dt);
    const lines = this.due('carry', CARRY_EVERY, dt);
    this.areaEmit = this.due('area', AREA_EMIT_EVERY, dt);

    for (const e of src.entities) {
      if (drawnByVfx(e)) {
        this.at(frame, e);
        switch (e.kind) {
          case 'projectile':
            this.projectile(e, src.localTeam);
            break;
          case 'pickup':
            this.pod(e, src.now ?? frame.curr.seconds, src, src.localTeam);
            break;
          case 'area':
            this.area(e, src.localTeam);
            break;
          default:
            this.summon(e, src.localTeam);
        }
      }
      if (e.kind === 'hero' || e.kind === 'unit') {
        if ((e.flags & ViewFlag.Dead) !== 0) continue;
        this.at(frame, e);
        this.markers(e, src.statusBits.get(e.id) ?? 0);
        if (src.barriers.has(e.id)) this.barrier(e);
        if (e.meleePose) this.melee(e);
        if (e.kind === 'hero') {
          if (slide && (e.flags & ViewFlag.Sliding) !== 0) this.fx.burst('slideSpark', { x: this.x - e.vel.x * SLIDE_SPARK.trail, y: this.y + SLIDE_SPARK.lift, z: this.z - e.vel.z * SLIDE_SPARK.trail }, UP, WHITE);
          if (wind && (e.flags & ViewFlag.OnUpdraft) !== 0 && e.id !== frame.curr.localHero) this.fx.burst('wind', { x: this.x, y: this.y, z: this.z }, UP, WHITE);
          if (dust && (e.flags & ViewFlag.Sliding) !== 0) this.fx.burst('slideDust', { x: this.x, y: this.y + SLIDE_SPARK.lift, z: this.z }, UP, WHITE);
          // Others' birds only: the local bird's dash has its burst and FOV kick, its speed lines are in screen space.
          if (e.id !== frame.curr.localHero) this.moving(e, trail, lines);
        }
      }
    }
    prune(this.podSeen, src.entities);
    prune(this.shotFrom, src.entities);
    this.tetherLinks(frame, src);
    this.hitFlashes(frame, src, dt * src.timeScale);
  }

  /**
   * Projectiles. A gun's bullet reads like a hitscan tracer (D-DIR-018): a round head with a bright streak and a faint
   * trail behind it. An ability's projectile glows in its bird's kit colours (enemy ones keep a red shell); fledgling
   * and structure shots stay in the team colour. No trail reaches back past where the projectile was first drawn.
   */
  private projectile(e: EntityView, local: PlayerTeam): void {
    const enemy = e.team !== local;
    let from = this.shotFrom.get(e.id);
    if (!from) {
      from = { x: this.x, y: this.y, z: this.z };
      this.shotFrom.set(e.id, from);
    }
    const flown = Math.hypot(this.x - from.x, this.y - from.y, this.z - from.z);
    const speed = Math.hypot(e.vel.x, e.vel.y, e.vel.z);
    const model = signatureOf(e.projectile?.ability ?? '')?.projectile;
    if (model) {
      // The ability's own model (its spec), facing its flight.
      const glow = kitOfAbility(e.projectile?.ability)?.glow ?? teamColour(e);
      if (speed >= 1) this.model(model, this.x, this.y, this.z, e.vel.x / speed, e.vel.y / speed, e.vel.z / speed, 1);
      else this.model(model, this.x, this.y, this.z, Math.sin(e.yaw), 0, Math.cos(e.yaw), 1);
      const r = Math.max(PROJECTILE.minRadius, e.radius) * PROJECTILE.scale;
      if (enemy) this.sphere(this.x, this.y, this.z, r * PROJECTILE.glowScale, ENEMY_RED, PROJECTILE_DRAW.glowAlpha * ENEMY_SHELL);
      if (model.trail && speed >= 1) this.trail(e, speed, 0, Math.min(speed * PROJECTILE.trailPerSpeed, PROJECTILE.trailMax, flown), r * PROJECTILE_DRAW.trailThickness, glow, PROJECTILE_DRAW.trailAlpha);
      return;
    }
    const kit = kitOfAbility(e.projectile?.ability);
    if (!kit && (e.projectile?.source ?? 'weapon') === 'weapon') {
      const hex = enemy ? TRACER.enemy : TRACER.ally;
      const head = Math.max(TRACER.width * TRACER.headScale, e.radius);
      this.sphere(this.x, this.y, this.z, head, hex, TRACER.coreGain);
      if (speed < 1) return;
      const core = Math.min(TRACER.coreLength, flown);
      this.trail(e, speed, 0, core, TRACER.width, hex, TRACER.coreGain);
      this.trail(e, speed, core, Math.min(TRACER.coreLength + TRACER.trailLength, flown), TRACER.width, hex, TRACER.trailDim);
      return;
    }
    const r = Math.max(PROJECTILE.minRadius, e.radius) * PROJECTILE.scale;
    const glow = kit?.glow ?? (enemy ? ENEMY_RED : teamColour(e));
    this.sphere(this.x, this.y, this.z, r, kit?.core ?? (enemy ? PROJECTILE.coreEnemy : PROJECTILE.coreAlly), 1);
    if (e.radius >= PROJECTILE.glowFrom) this.sphere(this.x, this.y, this.z, r * PROJECTILE.glowScale, enemy ? ENEMY_RED : glow, PROJECTILE_DRAW.glowAlpha);
    if (speed < 1) return;
    const len = Math.min(speed * PROJECTILE.trailPerSpeed, PROJECTILE.trailMax, flown);
    this.trail(e, speed, 0, len, r * PROJECTILE_DRAW.trailThickness, glow, PROJECTILE_DRAW.trailAlpha);
  }

  /** A streak behind a projectile from `a` to `b` metres back along its flight. */
  private trail(e: EntityView, speed: number, a: number, b: number, width: number, hex: number, k: number): void {
    if (b - a < TETHER_DRAW.minLength) return;
    const dx = -e.vel.x / speed;
    const dy = -e.vel.y / speed;
    const dz = -e.vel.z / speed;
    const mid = (a + b) / 2;
    this.put('box', faceZ(this.q, dx, dy, dz), this.x + dx * mid, this.y + dy * mid, this.z + dz * mid, width, width, b - a, hex, k);
  }

  /** A barrier (Mud Seal, Poise, Huddle…): two thin pulsing bands about the bird while it holds. */
  private barrier(e: EntityView): void {
    const r = Math.max(BARRIER.minRadius, e.radius * BARRIER.radiusScale);
    const k = BARRIER.alpha * (1 + BARRIER.pulseDepth * Math.sin(this.clock * BARRIER.pulseHz * TAU));
    this.put('band', identity(), this.x, this.y + BARRIER.chest, this.z, r, BARRIER.bandHeight, r, BARRIER.colour, k);
    this.put('band', identity(), this.x, this.y + BARRIER.shoulders, this.z, r, BARRIER.bandHeight, r, BARRIER.colour, k);
  }

  /**
   * Draw a spec model (abilities.ts) at (x, y, z) facing (fx, fy, fz): each piece in the model's frame (x right, y
   * up, z forward), spun about the model's z (its offset orbits too: a swarm), swelled by its pulse, brightness × k.
   */
  private model(m: Model, x: number, y: number, z: number, fx: number, fy: number, fz: number, k: number): void {
    const { fwd, right, up } = this;
    fwd.set(fx, fy, fz).normalize();
    right.crossVectors(Y_UP, fwd);
    if (right.lengthSq() < TETHER_DRAW.minLength) right.set(1, 0, 0);
    right.normalize();
    up.crossVectors(fwd, right);
    this.q.setFromRotationMatrix(this.basis.makeBasis(right, up, fwd));
    for (const p of m.pieces) {
      const [ox, oy, az] = p.at ?? ORIGIN;
      const turn = (p.spin ?? 0) * this.clock;
      const ax = ox * Math.cos(turn) - oy * Math.sin(turn);
      const ay = ox * Math.sin(turn) + oy * Math.cos(turn);
      const q = this.mq.copy(this.q);
      if (p.spin) q.multiply(this.spinQ.setFromAxisAngle(Z_AXIS, turn));
      if (p.flip) q.multiply(FLIP);
      if (p.face === 'forward') q.multiply(FACE_FORWARD);
      const swell = p.pulse ? 1 + p.pulse * Math.sin(this.clock * MODEL_PULSE_HZ * TAU) : 1;
      const [sx, sy, sz] = p.size;
      this.put(p.shape, q, x + right.x * ax + up.x * ay + fwd.x * az, y + right.y * ax + up.y * ay + fwd.y * az, z + right.z * ax + up.z * ay + fwd.z * az, sx * swell, sy * swell, sz * swell, p.colour, (p.gain ?? 1) * k);
    }
  }

  /** A dash trail while dashing and speed lines while carrying momentum, along the bird's travel. */
  private moving(e: EntityView, trail: boolean, lines: boolean): void {
    const dashing = trail && (e.flags & ViewFlag.Dashing) !== 0;
    const carrying = lines && this.carrying.has(e.id);
    if (!dashing && !carrying) return;
    const speed = Math.hypot(e.vel.x, e.vel.y, e.vel.z);
    if (speed < 1) return;
    const at = { x: this.x, y: this.y + CHEST.hero, z: this.z };
    const dir = { x: e.vel.x / speed, y: e.vel.y / speed, z: e.vel.z / speed };
    if (dashing) this.fx.burst('dashTrail', at, dir, WHITE);
    if (carrying) this.fx.burst('carry', at, dir, WHITE);
  }

  /** A seed pod rises, hangs ripe (pulsing), then withers; gold for the side that can secure it, grey-blue to deny. */
  private pod(e: EntityView, now: number, src: Source, local: PlayerTeam): void {
    let born = this.podSeen.get(e.id);
    if (born === undefined) {
      born = src.podBorn?.get(e.id) ?? now;
      this.podSeen.set(e.id, born);
    }
    const age = now - born;
    const ripeEnd = POD.riseS + POD.ripeS;
    const securable = e.team !== local;
    const hex = securable ? POD.secure : POD.deny;
    let scale = 1;
    let k = 1;
    if (age < POD.riseS) k = POD.risingDim;
    else if (age < ripeEnd) scale = 1 + POD.pulseDepth * Math.sin((age - POD.riseS) * POD.pulseHz * TAU);
    else {
      const w = Math.min(1, (age - ripeEnd) / POD.witherS);
      scale = 1 - POD_DRAW.witherShrink * w;
      k = 1 - POD_DRAW.witherShrink * w;
    }
    const r = POD.radius * scale;
    this.sphere(this.x, this.y, this.z, r, hex, k);
    this.sphere(this.x, this.y, this.z, r * POD.halo, hex, POD_DRAW.haloAlpha * k);
  }

  /**
   * Areas: exact dimensions when the sim publishes them (AreaInfo.dimensions), else sizes derived from the radius. A
   * ground footprint at most 25 % strong and a thin bright rim, both in the friend-or-foe colour (§10.7, G17).
   */
  private area(e: EntityView, local: PlayerTeam): void {
    const enemy = e.team !== local;
    const col = enemy ? ENEMY_RED : ALLY_TEAL;
    const rimK = enemy ? AREA.rim : AREA.rim * AREA.rimAllyDim;
    const pulsed = AREA.fill * (1 + AREA.pulseDepth * Math.sin(this.clock * AREA.pulseHz * TAU));
    const fill = (size: number): number => (size > AREA.fillMaxRadius ? 0 : pulsed);
    const r = e.radius;
    const { x, z } = this;
    const ground = this.y + AREA.ringLift;
    const sy = Math.sin(e.yaw);
    const cy = Math.cos(e.yaw);
    const d = e.area?.dimensions;
    // The ability's own life inside it (its spec), at random points over the footprint; never in street-sized auras.
    const emits = this.areaEmit && r <= AREA_EMIT_MAX_RADIUS ? signatureOf(e.area?.ability ?? '')?.area : undefined;
    for (const s of emits ?? []) {
      const a = this.fx.rand() * TAU;
      // A ring area lives on its ring; any other over its footprint.
      const at = e.type === 'ring' ? r : Math.sqrt(this.fx.rand()) * r;
      this.fx.parts(s.parts, { x: x + Math.cos(a) * at, y: ground, z: z + Math.sin(a) * at }, UP, WHITE);
    }
    switch (e.type) {
      case 'sphere':
      case 'cylinder': {
        const rr = d?.kind === 'sphere' || d?.kind === 'cylinder' ? d.radius : r;
        if (fill(rr) > 0) this.disc(x, ground, z, rr, col, fill(rr));
        this.band(x, ground, z, rr, col, rimK);
        break;
      }
      case 'cone': {
        const len = d?.kind === 'cone' ? d.length : r;
        const half = d?.kind === 'cone' ? Math.acos(d.cosHalf) : AREA.coneHalfAngleDeg * DEG;
        const base = len * Math.tan(half);
        // The cone laid flat on the ground, and its two straight edges.
        if (fill(len) > 0) this.put('cone', faceZ(this.q, sy, 0, cy), x, ground, z, base, AREA.fillHeight, len, col, fill(len));
        for (const side of [-1, 1]) {
          const a = e.yaw + side * half;
          this.edge(x, ground, z, x + Math.sin(a) * len, z + Math.cos(a) * len, col, rimK);
        }
        break;
      }
      case 'ring': {
        const outer = d?.kind === 'ring' ? d.outer : r;
        const inner = d?.kind === 'ring' ? d.inner : r * AREA_DRAW.innerScale;
        this.band(x, ground, z, outer, col, rimK);
        this.band(x, ground, z, inner, col, rimK);
        break;
      }
      default: {
        // box
        const w = d?.kind === 'box' ? d.halfX * 2 : r * AREA.boxWidthPerRadius;
        const l = d?.kind === 'box' ? d.halfZ * 2 : r * AREA.boxLengthPerRadius;
        if (fill(Math.max(w, l) / 2) > 0) this.put('box', faceZ(this.q, sy, 0, cy), x, ground, z, w, AREA.fillHeight, l, col, fill(Math.max(w, l) / 2));
        // The four edges: corners at ±w/2 across (cy, −sy) and ±l/2 along (sy, cy).
        const corner = (u: number, v: number): [number, number] => [x + (u * w * cy) / 2 + (v * l * sy) / 2, z - (u * w * sy) / 2 + (v * l * cy) / 2];
        const c = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
        for (let i = 0; i < c.length; i++) {
          const [ax, az] = c[i] ?? [x, z];
          const [bx, bz] = c[(i + 1) % c.length] ?? [x, z];
          this.edge(ax, ground, az, bx, bz, col, rimK);
        }
      }
    }
  }

  /** A flat filled disc on the ground. */
  private disc(x: number, y: number, z: number, r: number, hex: number, k: number): void {
    this.put('cylinder', identity(), x, y, z, r, AREA.fillHeight, r, hex, k);
  }

  /** A thin upright rim band of radius r standing on the ground. */
  private band(x: number, y: number, z: number, r: number, hex: number, k: number): void {
    this.put('band', identity(), x, y + AREA.rimHeight / 2, z, r, AREA.rimHeight, r, hex, k);
  }

  /** A thin rim strip along the ground from (ax, az) to (bx, bz). */
  private edge(ax: number, y: number, az: number, bx: number, bz: number, hex: number, k: number): void {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < TETHER_DRAW.minLength) return;
    this.put('box', faceZ(this.q, dx / len, 0, dz / len), (ax + bx) / 2, y + AREA.rimHeight / 2, (az + bz) / 2, AREA.rimWidth, AREA.rimHeight, len, hex, k);
  }

  /** Trap, turret and wall placeholders until the Technical Artist models them. */
  private summon(e: EntityView, local: PlayerTeam): void {
    const col = teamColour(e);
    const model = summonerOf(e.type)?.summon;
    if (model) {
      // The ability's own construct (its spec), over a thin friend-or-foe ring so its side still reads.
      this.model(model, this.x, this.y, this.z, Math.sin(e.yaw), 0, Math.cos(e.yaw), 1);
      if (e.type !== 'wall') {
        this.band(this.x, this.y + AREA.ringLift, this.z, Math.max(e.radius * SUMMON.trap.radiusScale, MARKER_DRAW.footMin), e.team === local ? ALLY_TEAL : ENEMY_RED, AREA.rim * AREA.rimAllyDim);
        return;
      }
    }
    switch (e.type) {
      case 'trap':
        this.put('cylinder', identity(), this.x, this.y + SUMMON.trap.height / 2, this.z, e.radius * SUMMON.trap.radiusScale, SUMMON.trap.height, e.radius * SUMMON.trap.radiusScale, col, SUMMON.trap.colourDim);
        this.sphere(this.x, this.y + SUMMON.trap.height, this.z, e.radius * SUMMON_DRAW.trapCore, WHITE, SUMMON_DRAW.trapAlpha);
        break;
      case 'turret':
        this.put('cylinder', identity(), this.x, this.y + SUMMON.turret.height / 2, this.z, e.radius * SUMMON.turret.radiusScale, SUMMON.turret.height, e.radius * SUMMON.turret.radiusScale, col, SUMMON.fill);
        this.sphere(this.x, this.y + SUMMON.turret.height, this.z, e.radius, col, SUMMON_DRAW.turretAlpha);
        break;
      default: {
        // A wall: a faint pane with a bright top and sides in the friend-or-foe colour.
        const rim = e.team === local ? ALLY_TEAL : ENEMY_RED;
        const { width, height, depth } = SUMMON.wall;
        const ax = (Math.cos(e.yaw) * width) / 2;
        const az = (-Math.sin(e.yaw) * width) / 2;
        this.put('box', faceZ(this.q, Math.sin(e.yaw), 0, Math.cos(e.yaw)), this.x, this.y + height / 2, this.z, width, height, depth * SUMMON_DRAW.wallPane, rim, SUMMON_DRAW.wallFill);
        this.edge(this.x - ax, this.y + height, this.z - az, this.x + ax, this.z + az, rim, AREA.rim);
        for (const s of [-1, 1]) this.put('box', identity(), this.x + ax * s, this.y + height / 2, this.z + az * s, AREA.rimWidth, height, AREA.rimWidth, rim, AREA.rim);
      }
    }
  }

  /** Melee pose from state: charge gathers, light and heavy lunge forward, parry holds a guard ring. */
  private melee(e: EntityView): void {
    const fx = Math.sin(e.yaw);
    const fz = Math.cos(e.yaw);
    const y = this.y + MELEE.height;
    switch (e.meleePose) {
      case 'charging': {
        const p = 1 + MELEE_DRAW.chargeSwell * Math.sin(this.clock * MELEE.chargeHz * TAU);
        this.sphere(this.x + fx * MELEE.reach * MELEE_DRAW.chargeAt, y, this.z + fz * MELEE.reach * MELEE_DRAW.chargeAt, MELEE.chargeRadius * p, MELEE.charge, 1);
        break;
      }
      case 'light':
      case 'heavy': {
        const heavy = e.meleePose === 'heavy';
        const len = heavy ? MELEE.heavyLunge : MELEE.lightLunge;
        this.put('box', faceZ(this.q, fx, 0, fz), this.x + (fx * len) / 2, y, this.z + (fz * len) / 2, heavy ? MELEE_DRAW.heavyWidth : MELEE_DRAW.lightWidth, MELEE_DRAW.thickness, len, heavy ? MELEE.heavy : MELEE.light, MELEE_DRAW.alpha);
        break;
      }
      default:
        this.ring(this.x + fx * MELEE.reach * MELEE_DRAW.guardAt, y, this.z + fz * MELEE.reach * MELEE_DRAW.guardAt, MELEE.guardRadius, MELEE.parry, 1);
    }
  }

  /** Stun orbits above the head; silence is a violet pulse over it; root, slow and grounded ring the feet. */
  private markers(e: EntityView, bits: number): void {
    const b = bits | ((e.flags & ViewFlag.Stunned) !== 0 ? MARKER_BITS.stun : 0) | ((e.flags & ViewFlag.Silenced) !== 0 ? MARKER_BITS.silence : 0);
    if (b === 0) return;
    const head = this.y + HEAD[e.kind === 'hero' ? 'hero' : 'unit'];
    const orbit = this.clock * MARKER.orbitHz * TAU;
    if ((b & MARKER_BITS.stun) !== 0) {
      for (let i = 0; i < MARKER_DRAW.stunDots; i++) {
        const a = orbit + (i * TAU) / MARKER_DRAW.stunDots;
        this.sphere(this.x + Math.cos(a) * MARKER.orbitRadius, head, this.z + Math.sin(a) * MARKER.orbitRadius, MARKER.dot, MARKER.stun, 1);
      }
    }
    if ((b & MARKER_BITS.disarm) !== 0) this.sphere(this.x + Math.cos(-orbit) * MARKER.orbitRadius, head - MARKER_DRAW.disarmDrop, this.z + Math.sin(-orbit) * MARKER.orbitRadius, MARKER.dot * MARKER_DRAW.disarmScale, MARKER.disarm, 1);
    if ((b & MARKER_BITS.silence) !== 0) {
      const p = 1 + MARKER_DRAW.silenceSwell * Math.sin(orbit * 2);
      this.sphere(this.x, head + MARKER_DRAW.silenceLift, this.z, MARKER.dot * MARKER_DRAW.silenceDot * p, MARKER.silence, 1);
      this.ring(this.x, head + MARKER_DRAW.silenceLift, this.z, MARKER.orbitRadius * MARKER_DRAW.silenceRing * p, MARKER.silence, MARKER_DRAW.silenceRingAlpha);
    }
    const foot = Math.max(e.radius * MARKER.ringScale, MARKER_DRAW.footMin);
    if ((b & MARKER_BITS.root) !== 0) this.ring(this.x, this.y + MARKER.ringLift, this.z, foot, MARKER.root, 1);
    if ((b & MARKER_BITS.slow) !== 0) this.ring(this.x, this.y + MARKER.ringLift * 2, this.z, foot * MARKER_DRAW.slowScale, MARKER.slow, MARKER_DRAW.ringAlpha);
    if ((b & MARKER_BITS.grounded) !== 0) this.ring(this.x, this.y + MARKER.ringLift * MARKER_DRAW.groundedSteps, this.z, foot * MARKER_DRAW.groundedScale, MARKER.grounded, MARKER_DRAW.ringAlpha);
  }

  private tetherLinks(frame: Frame, src: Source): void {
    for (let i = this.tethers.length - 1; i >= 0; i--) {
      const t = this.tethers[i];
      const a = t ? src.entity(t.source) : undefined;
      const b = t ? src.entity(t.target) : undefined;
      if (!t || !a || !b || (a.flags & ViewFlag.Dead) !== 0 || (b.flags & ViewFlag.Dead) !== 0) {
        this.tethers.splice(i, 1);
        continue;
      }
      this.at(frame, a);
      const fx = this.x;
      const fy = this.y + chestHeight(a);
      const fz = this.z;
      this.at(frame, b);
      const tx = this.x;
      const ty = this.y + chestHeight(b);
      const tz = this.z;
      const dx = tx - fx;
      const dy = ty - fy;
      const dz = tz - fz;
      const len = Math.hypot(dx, dy, dz);
      if (len < TETHER_DRAW.minLength) continue;
      const w = TETHER.width * (1 + TETHER.pulseDepth * Math.sin(this.clock * TETHER.pulseHz * TAU));
      this.put('box', faceZ(this.q, dx / len, dy / len, dz / len), (fx + tx) / 2, (fy + ty) / 2, (fz + tz) / 2, w, w, len, a.team === b.team ? TETHER.ally : TETHER.enemy, TETHER_DRAW.alpha);
    }
  }

  private hitFlashes(frame: Frame, src: Source, dt: number): void {
    for (const f of this.flashes) {
      if (!f.live) continue;
      f.age += dt;
      const e = src.entity(f.id);
      if (f.age >= HIT_FLASH.life || !e) {
        f.live = false;
        continue;
      }
      this.at(frame, e);
      // Capped (§10.7): a struck structure flashes a small spark, never a white bubble its own size.
      this.sphere(this.x, this.y + Math.max(HIT_FLASH.lift, e.radius * HIT_FLASH_DRAW.radiusScale), this.z, Math.min(HIT_FLASH.maxRadius, Math.max(HIT_FLASH.minRadius, e.radius * HIT_FLASH.scale)), HIT_FLASH.colour, HIT_FLASH_DRAW.alpha * (1 - f.age / HIT_FLASH.life));
    }
  }
}

/** Forget ids no longer in the view. */
function prune(seen: Map<EntityId, unknown>, entities: readonly EntityView[]): void {
  if (seen.size === 0) return;
  for (const id of seen.keys()) {
    let alive = false;
    for (const e of entities) {
      if (e.id === id) {
        alive = true;
        break;
      }
    }
    if (!alive) seen.delete(id);
  }
}

function teamColour(e: EntityView): number {
  return e.team === 'neutral' ? NEUTRAL_COLOUR : TEAM_COLOURS[e.team].primary;
}
