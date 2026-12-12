/**
 * The Roc and the Phoenix Embers (GDD §7.12; D-ART-015). Owner: Technical Artist (ART-W).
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
import { glowMaterial } from '../models/world-mesh';
import type { GlowMaterial } from '../models/world-mesh';

export const ROC_POSE = {
  tuckYaw: 2.5, tuckPitch: 0.6, crouch: 0.55, ease: 2.5, breathe: 0.7, breatheAmp: 0.015, lungePitch: 0.16, lungeRate: 2.6,
  flapRate: 3.2, flapAmp: 0.45, look: 0.3, lookRate: 0.35, hysteresis: 0.1,
  glowAsleep: 0.15, glowAwake: 0.6, glowEnraged: 1.1, flicker: 0.2, flickerRate: 11, smoulder: 0.3, smoulderRate: 1.3,
  /** Wings spread past this much of the way open, and beat at this share of the flap while only enraged. */
  spreadAt: 0.5, idleFlap: 0.25,
} as const;

/** The Roc's pieces per level of detail: body, head (pivot at the neck's base) and wings (pivot at the shoulder). */
export interface RocParts {
  readonly body: readonly BufferGeometry[];
  readonly head: readonly BufferGeometry[];
  /** [level][side 0 left, 1 right][folded 0, spread 1]. */
  readonly wings: readonly (readonly (readonly [BufferGeometry, BufferGeometry])[])[];
}

export class RocRig extends Group {
  private readonly inner = new Group();
  private readonly heads: Group[] = [];
  private readonly wings: { pivot: Group; mesh: Mesh; side: number; level: number }[] = [];
  private readonly glow: GlowMaterial = glowMaterial('material');
  private sleep = 1;
  private spread = 0;

  constructor(private readonly parts: RocParts) {
    super();
    const lod = new LOD();
    ROC_LOD.forEach((d, i) => {
      const level = new Group();
      const body = new Mesh(parts.body[i], this.glow.material);
      level.add(body);
      const neck = new Group();
      neck.rotation.order = 'YXZ';
      neck.position.set(ROC_PIVOT.neck[0] * ROC_SCALE, ROC_PIVOT.neck[1] * ROC_SCALE, ROC_PIVOT.neck[2] * ROC_SCALE);
      neck.add(new Mesh(parts.head[i], this.glow.material));
      level.add(neck);
      this.heads.push(neck);
      [1, -1].forEach((side, s) => {
        const pivot = new Group();
        pivot.position.set(side * ROC_PIVOT.shoulder[0] * ROC_SCALE, ROC_PIVOT.shoulder[1] * ROC_SCALE, ROC_PIVOT.shoulder[2] * ROC_SCALE);
        const mesh = new Mesh(parts.wings[i]?.[s]?.[0], this.glow.material);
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
    for (const w of this.wings) {
      const spread = this.spread > p.spreadAt ? 1 : 0;
      const g = this.parts.wings[w.level]?.[w.side > 0 ? 0 : 1]?.[spread];
      if (g && w.mesh.geometry !== g) w.mesh.geometry = g;
      w.pivot.rotation.z = spread ? w.side * Math.sin(t * p.flapRate) * p.flapAmp * (attacking ? 1 : p.idleFlap) : 0;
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

  constructor(geometry: BufferGeometry) {
    super();
    this.mesh = new Mesh(geometry, this.glow.material);
    this.add(this.mesh);
  }

  animate(e: EntityView, t: number): void {
    const m = EMBER_MOTION;
    this.mesh.position.y = Math.sin(t * m.bobRate + e.id) * m.bob;
    this.mesh.rotation.y = t * m.spin;
    this.glow.glow.value = 1 + m.flicker * Math.sin(t * m.flickerRate + e.id);
  }
}
