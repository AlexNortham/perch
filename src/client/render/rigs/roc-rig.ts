/**
 * The Roc and the Phoenix Embers (GDD §7.12; D-ART-016). Owner: Technical Artist (ART-W).
 * - The Roc: three levels of detail (0, 50 and 110 m), each a body, a head on a neck pivot and two wings on shoulder
 *   pivots (four draw calls; there is one Roc). Asleep it crouches with its head tucked back onto its shoulder and its
 *   embers smoulder; awake it stands and looks round; attacking it lunges and beats its wings (spread); enraged its
 *   flames burn bright and flicker. Poses ease, so waking takes about a second.
 * - An Ember: a flame feather round a glowing core that bobs, turns and flickers where it lies.
 */
import { Group, LOD, Mesh } from 'three';
import type { BufferGeometry } from 'three';
import { ViewFlag } from '../../../sim/core/contracts';
import type { EntityView } from '../../../sim/core/contracts';
import { ROC_LOD, ROC_PIVOT, ROC_SCALE } from '../models/creatures';
import { glowMaterial, placeholderGeometry } from '../models/world-mesh';
import type { GlowMaterial } from '../models/world-mesh';

export const ROC_POSE = {
  tuckYaw: 2.5, tuckPitch: 0.6, crouch: 0.55, ease: 2.5, breathe: 0.7, breatheAmp: 0.015, lungePitch: 0.16, lungeRate: 2.6,
  flapRate: 3.2, flapAmp: 0.45, look: 0.3, lookRate: 0.35, hysteresis: 0.1,
  glowAsleep: 0.3, glowAwake: 0.85, glowEnraged: 1.3, flicker: 0.2, flickerRate: 11, smoulder: 0.3, smoulderRate: 1.3,
  /** Wings spread past this much of the way open, and beat at this share of the flap while only enraged. */
  spreadAt: 0.5, idleFlap: 0.25,
  /** A mantled wing rises and settles with the Roc's breath. */
  mantleSway: 0.04,
} as const;

/** One level of the Roc: body, head (pivot at the neck's base) and wings (pivot at the shoulder). */
export interface RocLevel {
  readonly body: BufferGeometry;
  readonly head: BufferGeometry;
  /** [side 0 left, 1 right][folded 0, mantled 1, spread 2]. */
  readonly wings: readonly (readonly [BufferGeometry, BufferGeometry, BufferGeometry])[];
}
/** A level of the Roc, or null while it is still being built (the kit's sliced loader, D-ART-016). */
export type RocSource = (level: number) => RocLevel | null;

export class RocRig extends Group {
  private readonly inner = new Group();
  private readonly heads: Group[] = [];
  private readonly bodies: Mesh[] = [];
  private readonly headMeshes: Mesh[] = [];
  private readonly levels: (RocLevel | null)[] = [null, null, null];
  private readonly wings: { pivot: Group; mesh: Mesh; side: number; level: number }[] = [];
  private readonly glow: GlowMaterial = glowMaterial('material');
  private sleep = 1;
  private spread = 0;

  constructor(private readonly parts: RocSource) {
    super();
    const lod = new LOD();
    ROC_LOD.forEach((d, i) => {
      const level = new Group();
      const body = new Mesh(placeholderGeometry(), this.glow.material);
      level.add(body);
      this.bodies.push(body);
      const neck = new Group();
      neck.rotation.order = 'YXZ';
      neck.position.set(ROC_PIVOT.neck[0] * ROC_SCALE, ROC_PIVOT.neck[1] * ROC_SCALE, ROC_PIVOT.neck[2] * ROC_SCALE);
      const head = new Mesh(placeholderGeometry(), this.glow.material);
      neck.add(head);
      this.headMeshes.push(head);
      level.add(neck);
      this.heads.push(neck);
      [1, -1].forEach((side) => {
        const pivot = new Group();
        pivot.position.set(side * ROC_PIVOT.shoulder[0] * ROC_SCALE, ROC_PIVOT.shoulder[1] * ROC_SCALE, ROC_PIVOT.shoulder[2] * ROC_SCALE);
        const mesh = new Mesh(placeholderGeometry(), this.glow.material);
        pivot.add(mesh);
        level.add(pivot);
        this.wings.push({ pivot, mesh, side, level: i });
      });
      level.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
      });
      lod.addLevel(level, d, ROC_POSE.hysteresis);
    });
    this.inner.add(lod);
    this.add(this.inner);
    this.take();
  }

  /** Put in each level's body and head once it is built. */
  private take(): void {
    this.levels.forEach((have, i) => {
      if (have) return;
      const l = this.parts(i);
      if (!l) return;
      this.levels[i] = l;
      const body = this.bodies[i];
      const head = this.headMeshes[i];
      if (body) body.geometry = l.body;
      if (head) head.geometry = l.head;
    });
  }

  animate(e: EntityView, dt: number, t: number): void {
    const p = ROC_POSE;
    const asleep = (e.flags & ViewFlag.Asleep) !== 0;
    const enraged = (e.flags & ViewFlag.Enraged) !== 0;
    const attacking = (e.flags & ViewFlag.Attacking) !== 0;
    const k = Math.min(1, dt * p.ease);
    this.sleep += ((asleep ? 1 : 0) - this.sleep) * k;
    this.spread += ((attacking || enraged ? 1 : 0) - this.spread) * k;
    const awake = 1 - this.sleep;
    for (const h of this.heads) {
      h.rotation.y = this.sleep * p.tuckYaw + awake * Math.sin(t * p.lookRate) * p.look;
      h.rotation.x = this.sleep * p.tuckPitch;
    }
    const breathe = 1 + Math.sin(t * p.breathe) * p.breatheAmp;
    this.inner.scale.set(breathe, 1 / breathe, breathe);
    this.inner.position.y = -this.sleep * p.crouch;
    this.inner.rotation.x = attacking ? Math.max(0, Math.sin(t * p.lungeRate * Math.PI)) * p.lungePitch : 0;
    if (this.levels.some((l) => !l)) this.take();
    // Folded while it sleeps, mantled (raised, half open) while it stands guard, spread and beating while it fights.
    const pose = this.sleep > p.spreadAt ? 0 : this.spread > p.spreadAt ? 2 : 1;
    for (const w of this.wings) {
      const g = this.levels[w.level]?.wings[w.side > 0 ? 0 : 1]?.[pose];
      if (g && w.mesh.geometry !== g) w.mesh.geometry = g;
      const beat = pose === 2 ? p.flapAmp * (attacking ? 1 : p.idleFlap) : pose === 1 ? p.mantleSway : 0;
      w.pivot.rotation.z = w.side * Math.sin(t * (pose === 2 ? p.flapRate : p.breathe)) * beat;
    }
    const flame = asleep ? p.glowAsleep * (1 + p.smoulder * Math.sin(t * p.smoulderRate)) : enraged ? p.glowEnraged + p.flicker * Math.sin(t * p.flickerRate) : p.glowAwake;
    this.glow.glow.value = flame;
  }
}

export const EMBER_MOTION = { bob: 0.12, bobRate: 2, spin: 0.8, flicker: 0.25, flickerRate: 9 } as const;

/** A Phoenix Ember where it lies: bobbing, turning and flickering. */
export class EmberRig extends Group {
  private readonly glow: GlowMaterial = glowMaterial('material');
  private readonly mesh: Mesh;

  constructor(private readonly geometry: () => BufferGeometry | null) {
    super();
    this.mesh = new Mesh(geometry() ?? placeholderGeometry(), this.glow.material);
    this.add(this.mesh);
  }

  animate(e: EntityView, t: number): void {
    const m = EMBER_MOTION;
    if (this.mesh.geometry.getAttribute('position').count === 0) {
      const g = this.geometry();
      if (g) this.mesh.geometry = g;
    }
    this.mesh.position.y = Math.sin(t * m.bobRate + e.id) * m.bob;
    this.mesh.rotation.y = t * m.spin;
    this.glow.glow.value = 1 + m.flicker * Math.sin(t * m.flickerRate + e.id);
  }
}
