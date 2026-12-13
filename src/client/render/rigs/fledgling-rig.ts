/**
 * Instanced units (style guide §11.3, §11.4; D-ART-016): fledglings per (type, team) and Thicket creatures per family.
 * Each kind is one InstancedMesh per level of detail, its instances packed (a despawn moves the last instance into the
 * freed slot), so no hidden instance is ever drawn or counted. An entity's model is a bare proxy Object3D (the entity
 * layer sets its position and yaw); each frame it picks a level from its distance to the camera (with 10 % hysteresis)
 * and writes the proxy's transform, a cheap whole-body animation and its glow into that level's instance.
 */
import { Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Camera, Material } from 'three';
import { ViewFlag } from '../../../sim/core/contracts';
import type { EntityView } from '../../../sim/core/contracts';
import { FLEDGLING } from '../models/constants';

const euler = new Euler(0, 0, 0, 'YXZ');
const quat = new Quaternion();
const pos = new Vector3();
const size = new Vector3();
const matrix = new Matrix4();
const moved = new Matrix4();
const HYSTERESIS = 0.1;

/** The main camera's position as of the last render (levels of detail are picked from it). */
const eye = new Vector3();
let eyeSeen = false;
const watch = (camera: Camera): void => {
  if (!(camera as { isPerspectiveCamera?: boolean }).isPerspectiveCamera) return;
  eye.setFromMatrixPosition(camera.matrixWorld);
  eyeSeen = true;
};

/** One instanced kind at its levels of detail (geometry per level, finest first; `from` the distance each starts at). */
export class InstancedKind {
  readonly meshes: InstancedMesh[];
  private readonly owners: InstanceProxy[][];
  private readonly glows: InstancedBufferAttribute[];

  /**
   * `cull`: beyond this distance an instance is not drawn at all (Nests and small pickups, style guide §11.4).
   * `source`: where the real levels come from when `levels` are stand-ins (the kit's sliced loader, D-ART-016); asked
   * each frame an instance is placed until it answers.
   */
  constructor(levels: readonly BufferGeometry[], material: Material, readonly nominal: number, readonly from: readonly number[], readonly capacity: number = FLEDGLING.capacity, readonly cull = Infinity, private source?: () => readonly BufferGeometry[] | null) {
    this.glows = levels.map((g) => {
      const a = new InstancedBufferAttribute(new Float32Array(capacity), 1);
      g.setAttribute('instanceGlow', a);
      return a;
    });
    this.meshes = levels.map((g, i) => {
      const m = new InstancedMesh(g, material, capacity);
      m.count = 0;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.name = `instanced-${i}`;
      m.onBeforeRender = (_r, _s, camera) => watch(camera);
      return m;
    });
    this.owners = levels.map(() => []);
  }

  /** Swap in the real geometry for each level, keeping the instances and their glow. */
  fill(levels: readonly BufferGeometry[]): void {
    levels.forEach((g, i) => {
      const mesh = this.meshes[i];
      const glow = this.glows[i];
      if (!mesh || !glow) return;
      g.setAttribute('instanceGlow', glow);
      mesh.geometry = g;
    });
  }

  /** Instances in use, over every level. */
  get used(): number {
    return this.owners.reduce((n, o) => n + o.length, 0);
  }

  /** The level for a point, keeping the proxy's current level inside the hysteresis band. */
  levelAt(p: InstanceProxy, at: Vector3): number {
    if (!eyeSeen) return 0;
    const d = eye.distanceTo(at);
    if (d > this.cull * (p.level < 0 ? 1 - HYSTERESIS : 1 + HYSTERESIS)) return -1;
    let level = 0;
    for (let i = 1; i < this.from.length; i++) {
      const edge = (this.from[i] ?? Infinity) * (p.level >= i ? 1 - HYSTERESIS : 1 + HYSTERESIS);
      if (d >= edge) level = i;
    }
    return level;
  }

  /** Write a proxy's matrix and glow at a level, moving it from its old level if it changed. */
  write(p: InstanceProxy, level: number, m: Matrix4, glow: number): void {
    if (this.source) {
      const real = this.source();
      if (real) {
        this.fill(real);
        this.source = undefined;
      }
    }
    if (level < 0) {
      this.drop(p);
      return;
    }
    if (p.level !== level) {
      this.drop(p);
      const own = this.owners[level];
      const mesh = this.meshes[level];
      if (!own || !mesh || own.length >= this.capacity) return;
      p.level = level;
      p.slot = own.length;
      own.push(p);
      mesh.count = own.length;
    }
    const mesh = this.meshes[p.level];
    const g = this.glows[p.level];
    if (!mesh || !g) return;
    mesh.setMatrixAt(p.slot, m);
    mesh.instanceMatrix.needsUpdate = true;
    g.setX(p.slot, glow);
    g.needsUpdate = true;
  }

  /** Free a proxy's instance: the last instance of its level moves into the slot. */
  drop(p: InstanceProxy): void {
    const own = this.owners[p.level];
    const mesh = this.meshes[p.level];
    const g = this.glows[p.level];
    if (!own || !mesh || !g) return;
    const last = own.pop();
    if (last && last !== p) {
      own[p.slot] = last;
      mesh.getMatrixAt(own.length, moved);
      mesh.setMatrixAt(p.slot, moved);
      g.setX(p.slot, g.getX(own.length));
      last.slot = p.slot;
      mesh.instanceMatrix.needsUpdate = true;
      g.needsUpdate = true;
    }
    mesh.count = own.length;
    p.level = -1;
    p.slot = -1;
  }
}

/** An entity's model: a proxy whose instance lives in its kind's meshes. */
export class InstanceProxy extends Object3D {
  level = -1;
  slot = -1;

  constructor(readonly kind: InstancedKind) {
    super();
    this.addEventListener('removed', () => kind.drop(this));
  }

  /** Place this proxy's instance: its transform composed with a local offset, tilt and scale, and its glow. */
  protected show(lift: number, pitch: number, roll: number, s: number, squash: number, glow: number): void {
    if (!this.parent) return;
    const kind = this.kind;
    if (!kind.meshes[0]?.parent) this.parent.add(...kind.meshes);
    euler.set(pitch, this.rotation.y, roll);
    quat.setFromEuler(euler);
    pos.set(this.position.x, this.position.y + lift, this.position.z);
    matrix.compose(pos, quat, size.set(s, s * squash, s));
    kind.write(this, kind.levelAt(this, pos), matrix, glow);
  }
}

/** A fledgling: waddles and bobs while marching, lunges while attacking, rolls over and shrinks when dead. */
export class FledglingProxy extends InstanceProxy {
  /** `t` is a smooth clock (sim seconds blended by alpha); the proxy's own position and yaw are already set. */
  animate(e: EntityView, t: number): void {
    const k = this.kind;
    const s = e.radius > 0 ? Math.min(FLEDGLING.maxScale, Math.max(FLEDGLING.minScale, e.radius / k.nominal)) : 1;
    const phase = t * FLEDGLING.bobRate + e.id * FLEDGLING.phasePerId;
    const dead = (e.flags & ViewFlag.Dead) !== 0;
    const riding = (e.flags & ViewFlag.OnUpdraft) !== 0;
    const moving = !riding && Math.hypot(e.vel.x, e.vel.z) > FLEDGLING.moveSpeed;
    const attacking = (e.flags & ViewFlag.Attacking) !== 0;
    let bob = 0;
    let roll = 0;
    let lean = 0;
    let squash = 1 + Math.sin(t * FLEDGLING.idleRate + e.id) * FLEDGLING.idleSquash;
    if (moving) {
      bob = Math.abs(Math.sin(phase)) * FLEDGLING.bobHeight;
      roll = Math.sin(phase) * FLEDGLING.waddle;
    }
    if (attacking) lean = Math.max(0, Math.sin(t * FLEDGLING.lungeRate + e.id)) * FLEDGLING.lungePitch;
    if (riding) {
      roll = Math.sin(t * FLEDGLING.rideSwingRate + e.id) * FLEDGLING.rideSwing;
      lean = FLEDGLING.rideTilt;
    }
    if (dead) {
      roll = FLEDGLING.deadRoll;
      squash = FLEDGLING.deathScale;
    }
    this.show((bob + (dead ? -FLEDGLING.deadSink : 0)) * s, lean, roll, s, squash, 0);
  }
}

/** Thicket creature motion (GDD §7.8): breathing at rest, a scurry while moving, a lunge on each bite, a flop when dead. */
export const CREATURE_MOTION = { breathe: 2.2, breatheAmp: 0.025, stride: 14, bob: 0.06, sway: 0.08, lunge: 7, lungePitch: 0.35, deadRoll: 1.5, deadSquash: 0.9, glowRise: 4, phasePerId: 1.3 } as const;

/** A Thicket creature; its family's tell glows while it fights (attacking). */
export class CreatureProxy extends InstanceProxy {
  private glow = 0;

  animate(e: EntityView, t: number, dt: number): void {
    const m = CREATURE_MOTION;
    const s = 1;
    const phase = t * m.stride + e.id * m.phasePerId;
    const dead = (e.flags & ViewFlag.Dead) !== 0;
    const moving = Math.hypot(e.vel.x, e.vel.z) > FLEDGLING.moveSpeed;
    const attacking = (e.flags & ViewFlag.Attacking) !== 0;
    this.glow += ((attacking ? 1 : 0) - this.glow) * Math.min(1, dt * m.glowRise);
    let lift = 0;
    let pitch = 0;
    let roll = 0;
    let squash = 1 + Math.sin(t * m.breathe + e.id) * m.breatheAmp;
    if (moving) {
      lift = Math.abs(Math.sin(phase)) * m.bob * e.radius;
      roll = Math.sin(phase) * m.sway;
    }
    if (attacking) pitch = Math.max(0, Math.sin(t * m.lunge + e.id)) * m.lungePitch;
    if (dead) {
      roll = m.deadRoll;
      squash = m.deadSquash;
    }
    this.show(lift, pitch, roll, s, squash, dead ? 0 : this.glow);
  }
}

/** How a prop or pickup moves: still (Nests, Feeders) or bobbing and turning (pickups), and whether it glows. */
export interface PropMotion {
  readonly bob: number;
  readonly spin: number;
  /** Glow while ViewFlag.Lit is set (a Bell Feeder's chime lamp), or always (runes, keepsakes). */
  readonly glow: 'lit' | 'always' | 'none';
}

/** A Nest, Feeder or pickup: its instance at its entity's transform, bobbing and turning if it is a pickup. */
export class PropProxy extends InstanceProxy {
  constructor(kind: InstancedKind, private readonly motion: PropMotion) {
    super(kind);
  }

  animate(e: EntityView, t: number): void {
    const m = this.motion;
    if (m.spin !== 0) this.rotation.y = t * m.spin + e.id;
    const glow = m.glow === 'always' ? 1 : m.glow === 'lit' && (e.flags & ViewFlag.Lit) !== 0 ? 1 : 0;
    this.show(Math.sin(t * 2 + e.id) * m.bob, 0, 0, 1, 1, glow);
  }
}
