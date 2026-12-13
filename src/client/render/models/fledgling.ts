/* eslint-disable @typescript-eslint/no-magic-numbers -- authored proportions: the numbers are the sculpture */
/**
 * Fledglings (GDD §7.1, style guide §8.8; D-ART-016): round chicks on the implicit-body pipeline, instanced per type
 * and team at two levels of detail (≤ 700 triangles to 30 m, ≤ 250 beyond).
 * - A down shell with a scalloped rim and head fluff (the chick body), down tufts, big glossy eyes with catchlights,
 *   a two-part bill, and little feet planted on the ground.
 * - Scrapper (0.9 m): the head down in the flock colour, stubby wing-fists bound in flock-coloured wraps.
 * - Slinger (0.8 m): a knitted cap in the flock colour with a pompom, a sling of leather and cord in its wing, and a
 *   pebble satchel on a strap.
 * - Mender (0.85 m, D-SYS-019; a placeholder until the creature artist's model): a tall crest of three leaves, a
 *   flock-coloured sash and a pale salve satchel with a leaf on its flap.
 */
import { CylinderGeometry, Matrix4, SphereGeometry, TorusGeometry } from 'three';
import type { Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { TeamColours } from '../palette';
import { FLEDGLING } from './constants';
import { CARD, TILE } from './feathers';
import { mix, Sculpt, shade } from './sculpt';
import type { Finish, V3 } from './sculpt';
import { Field } from './sdf';
import { paintSkin } from './skin';
import { WORLD_BODIES } from './world-bodies';
import { StaticMesh } from './world-mesh';
import { worldSkin } from './world-skins';

export type FledglingType = 'scrapper' | 'slinger' | 'mender';
export const FLEDGLING_TYPES: readonly FledglingType[] = ['scrapper', 'slinger', 'mender'];
/** Distances each level starts at (style guide §11.3). */
export const FLEDGLING_LOD = [0, 30] as const;

const DOWN: Finish = { tile: TILE.wood, size: 0.035, gloss: 0.05 };
/** Pale cream down, so the flock colour stands out against it. */
const CHICK_DOWN = 0xf3e2b0;

/** The chick's levels of detail, finest first, in the model frame (feet at 0, facing +z). */
export function fledglingLevels(type: FledglingType, team: TeamColours): BufferGeometry[] {
  return [0, 1].map((lod) => chick(type, team, lod as 0 | 1));
}

/** A chick's eye: a glossy dark bead with a bright catchlight (cheaper than the birds' eye at this size). */
function bead(k: Sculpt, at: V3, r: number, lod: 0 | 1): void {
  k.mesh(new SphereGeometry(r, lod === 0 ? 7 : 4, lod === 0 ? 5 : 3), { at, scale: [1, 1.1, 0.8], paint: (p) => (p.z > r * 0.55 ? 0x0a0604 : 0x2a1a10), finish: { gloss: 1 } });
  if (lod === 0) k.mesh(new SphereGeometry(r * 0.26, 4, 2), { at: [at[0] + r * 0.2, at[1] + r * 0.4, at[2] + r * 0.72], paint: 0xffffff, finish: { glow: 0.85, gloss: 1 } });
}

function chick(type: FledglingType, team: TeamColours, lod: 0 | 1): BufferGeometry {
  const k = new Sculpt();
  const slinger = type === 'slinger';
  const mender = type === 'mender';
  const down = CHICK_DOWN;
  const regions = new Field(WORLD_BODIES.chick()).regions;
  // The Scrapper's flock-coloured down runs from the crown over the shoulders as a hood (the 40 m read).
  const hood = (p: Vector3): number => (slinger || mender ? down : mix(down, team.primary, Math.min(1, Math.max(0, (p.y - 0.5) / 0.1)) * (p.z < 0.2 ? 1 : 0.4)));
  const style = {
    down: { paint: hood, finish: DOWN },
    belly: { paint: mix(down, 0xfff6dc, 0.45), finish: DOWN },
    cap: { paint: slinger || mender ? down : team.primary, finish: DOWN },
    face: { paint: 0xfff0cc, finish: { ...DOWN, size: 0.025 } },
    wing: { paint: FLEDGLING.wing, finish: DOWN },
  };
  for (const s of [1, -1] as const) {
    bead(k, [s * 0.1, 0.69, 0.31], 0.062, lod);
    // A leg and a webless foot planted on the ground.
    if (lod === 0) {
      k.mesh(new CylinderGeometry(0.025, 0.03, 0.12, 4), { at: [s * 0.11, 0.07, 0.07], paint: FLEDGLING.foot, finish: { gloss: 0.3 } });
      k.mesh(new SphereGeometry(0.06, 5, 2, 0, Math.PI * 2, 0, Math.PI / 2), { at: [s * 0.11, 0.0, 0.11], scale: [1, 0.35, 1.3], paint: FLEDGLING.foot, finish: { gloss: 0.3 } });
    }
    // Wing-fists bound in a flock-coloured wrap.
    if (!slinger && !mender) k.mesh(new TorusGeometry(0.07, 0.026, 3, lod === 0 ? 8 : 5), { at: [s * 0.4, 0.37, 0.05], rot: [0.25, 0, s * 0.3 + Math.PI / 2], paint: team.primary, finish: { gloss: 0.15 } });
  }
  // The bill: upper and lower mandibles, a tip-to-base gradient.
  k.mesh(new CylinderGeometry(0, 0.05, 0.11, 4).rotateX(Math.PI / 2), { at: [0, 0.615, 0.385], scale: [1.2, 0.7, 1], paint: (p) => mix(FLEDGLING.bill, shade(FLEDGLING.bill, 1.15), p.z * 8 + 0.4), finish: { gloss: 0.6 } });
  if (lod === 0) k.mesh(new CylinderGeometry(0, 0.038, 0.08, 4).rotateX(Math.PI / 2), { at: [0, 0.585, 0.37], scale: [1.1, 0.5, 1], paint: shade(FLEDGLING.bill, 0.85), finish: { gloss: 0.5 } });
  if (lod === 0 && !slinger && !mender) {
    // Down tufts on the crown, in the flock colour.
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 0.5;
      k.card({ at: [Math.sin(a) * 0.05, 0.9, 0.1], dir: [Math.sin(a) * 0.6, 1, -0.3], face: [0, 0.2, 1], len: 0.11, wid: 0.065, cell: CARD.down, root: team.primary, tip: mix(team.primary, 0xffffff, 0.25), curl: -0.3, segs: 2 });
    }
  }
  if (slinger) {
    // A knitted cap: a bowl of ribbed wool in the flock colour, a rolled brim and a pompom.
    const cap = new SphereGeometry(0.235, lod === 0 ? 8 : 5, lod === 0 ? 3 : 2, 0, Math.PI * 2, 0, Math.PI * 0.52);
    k.mesh(cap, { at: [0, 0.76, 0.1], rot: [-0.25, 0, 0], paint: (p) => (Math.floor(p.y * 40) % 2 === 0 ? team.primary : shade(team.primary, 0.82)), finish: { tile: TILE.weave, size: 0.05 } });
    if (lod === 0) {
      k.mesh(new TorusGeometry(0.225, 0.035, 3, 8), { at: [0, 0.77, 0.11], rot: [Math.PI / 2 - 0.25, 0, 0], paint: team.dark, finish: { tile: TILE.weave, size: 0.04 } });
      k.mesh(new SphereGeometry(0.06, 4, 3), { at: [0, 1.0, 0.04], paint: team.light, finish: { tile: TILE.weave, size: 0.03 } });
      // The sling: a leather cup holding a pebble, its cords running up to the wing.
      k.mesh(new SphereGeometry(0.07, 6, 2, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), { at: [0.47, 0.18, 0.2], paint: 0x6b4428, finish: { tile: TILE.leather, size: 0.06 } });
      k.mesh(new SphereGeometry(0.045, 4, 3), { at: [0.47, 0.2, 0.2], paint: 0x8a8478, finish: { gloss: 0.2 } });
      for (const dz of [-0.05, 0.05]) {
        const a: V3 = [0.42, 0.36, 0.05];
        const b: V3 = [0.47 + (dz > 0 ? 0.04 : -0.04), 0.2, 0.2 + dz];
        k.loft([{ c: a, w: 0.008, up: 0.008 }, { c: b, w: 0.008, up: 0.008 }], { seg: 3, paint: 0xc9ae7c });
      }
      // A strap across the body to a pebble pouch on the hip (a flattened leather bag).
      k.loft([{ c: [0.3, 0.62, 0.18], w: 0.03, up: 0.008 }, { c: [0, 0.45, 0.38], w: 0.03, up: 0.008 }, { c: [-0.3, 0.3, 0.2], w: 0.03, up: 0.008 }], { seg: 4, sq: 4, paint: team.primary, finish: { tile: TILE.leather, size: 0.05 } });
      k.mesh(new SphereGeometry(0.09, 4, 2), { at: [-0.33, 0.27, 0.12], scale: [0.7, 1, 1], paint: 0x7a5236, finish: { tile: TILE.leather, size: 0.06 } });
    }
  }
  if (mender) {
    // A tall crest of three leaves: the silhouette that tells a Mender from the others at range.
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 0.45;
      k.card({ at: [Math.sin(a) * 0.06, 0.88, 0.06], dir: [Math.sin(a) * 0.5, 1, -0.15], face: [0, 0.2, 1], len: i === 1 ? 0.3 : 0.22, wid: 0.11, cell: CARD.contour, root: FLEDGLING.leaf, tip: FLEDGLING.leafTip, curl: -0.2, segs: lod === 0 ? 3 : 2 });
    }
    // A sash in the flock colour across the body to a pale salve satchel on the hip.
    k.loft([{ c: [0.3, 0.62, 0.18], w: 0.045, up: 0.01 }, { c: [0, 0.45, 0.39], w: 0.045, up: 0.01 }, { c: [-0.3, 0.3, 0.2], w: 0.045, up: 0.01 }], { seg: lod === 0 ? 4 : 2, sq: 4, paint: team.primary, finish: { tile: TILE.weave, size: 0.05 } });
    k.mesh(new SphereGeometry(0.12, lod === 0 ? 6 : 4, lod === 0 ? 3 : 2), { at: [-0.34, 0.28, 0.12], scale: [0.7, 1, 1], paint: FLEDGLING.satchel, finish: { tile: TILE.leather, size: 0.06 } });
    if (lod === 0) k.card({ at: [-0.42, 0.24, 0.12], dir: [0, 1, 0.2], face: [-1, 0, 0], len: 0.12, wid: 0.07, cell: CARD.contour, root: FLEDGLING.leaf, tip: FLEDGLING.leafTip, segs: 2 });
  }
  const sm = new StaticMesh();
  const level = worldSkin('chick')[lod];
  if (level) sm.skin(paintSkin(level, regions, style));
  sm.sculpt(k);
  const g = sm.build();
  const scale = slinger ? FLEDGLING.slingerScale : mender ? FLEDGLING.menderScale : 1;
  if (scale !== 1) g.applyMatrix4(new Matrix4().makeScale(scale, scale, scale));
  return g;
}
