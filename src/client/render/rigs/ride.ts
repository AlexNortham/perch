/* eslint-disable @typescript-eslint/no-magic-numbers -- the hook's authored geometry: the numbers are the model */
/**
 * The ride hang (gap 13, D-ART-015): on an Updraft the bird hangs under the cable from a pulley, by a strap to a hook
 * on its back, legs dangling, as the reference reads. The sim keeps a rider's feet on the ride line, and its hitboxes,
 * muzzle and camera follow them, so nothing moves the bird: the cable is drawn RIDE.cableAbove over the line instead
 * (blockout.ts and the environment's Updraft masts), and each rig hangs its strap from there.
 */
import { BufferAttribute, BoxGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, TorusGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const RIDE = {
  /** How far the drawn cable runs over the sim's ride line (a rider's feet): over the head of all but the tallest birds. */
  cableAbove: 2.3,
  /** The pulley wheel's radius (it runs on top of the cable) and the strap's half-width. */
  wheel: 0.075,
  strap: 0.016,
  /** Where the strap meets the back: above the wing pivot by this share of the height, behind it by this share of the radius. */
  harnessUp: 0.02,
  harnessBack: 0.8,
  /** A pendulum swing about the pulley while riding: amplitude (rad) and rate (rad/s). */
  swing: 0.06,
  swingRate: 2.4,
  /** Shown above this ride weight. */
  showAt: 0.02,
} as const;

const COLOURS = { strap: 0x5a3a22, iron: 0x3a3836, brass: 0xc9973f } as const;

let material: MeshStandardMaterial | null = null;

function painted(g: BufferGeometry, hex: number): BufferGeometry {
  const n = g.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  const r = ((hex >> 16) & 0xff) / 255;
  const gr = ((hex >> 8) & 0xff) / 255;
  const b = (hex & 0xff) / 255;
  for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3);
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g.index ? g.toNonIndexed() : g;
}

/**
 * The hook rig for one bird, in its own frame: the brass hook at the origin (on the bird's back), the leather strap up
 * +y to the iron hanger, and the pulley wheel at y = `length` turning in the y–z plane (the cable runs along z over its
 * top). One mesh, one draw call, drawn only while riding.
 */
export function rideHook(length: number): Mesh {
  const L = Math.max(0.2, length);
  const hook = new TorusGeometry(0.035, 0.008, 4, 10, Math.PI * 1.5).rotateY(Math.PI / 2).translate(0, 0.03, 0);
  const strap = new CylinderGeometry(RIDE.strap, RIDE.strap, L - 0.16, 6).translate(0, 0.06 + (L - 0.16) / 2, 0);
  const hanger = new BoxGeometry(0.07, 0.12, 0.022).translate(0, L - 0.05, 0);
  const wheel = new TorusGeometry(RIDE.wheel, 0.016, 5, 14).rotateY(Math.PI / 2).translate(0, L, 0);
  const axle = new CylinderGeometry(0.012, 0.012, 0.09, 6).rotateZ(Math.PI / 2).translate(0, L, 0);
  const geo = mergeGeometries([painted(hook, COLOURS.brass), painted(strap, COLOURS.strap), painted(hanger, COLOURS.iron), painted(wheel, COLOURS.brass), painted(axle, COLOURS.iron)]);
  if (!geo) throw new Error('ride hook: merge failed');
  material ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 });
  const mesh = new Mesh(geo, material);
  mesh.name = 'rideHook';
  mesh.userData['length'] = L;
  mesh.visible = false;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
