import { InstancedMesh, Mesh, PerspectiveCamera } from 'three';
import type { Box3, BufferGeometry, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import type { BlockoutPrim, MapData } from '../../sim/core/contracts';
import { loadMap } from '../../sim/world/map';
import { buildBlockout } from './blockout';
import { COARSE } from './constants';
import { FIXTURE_MAP } from './fixture';
import { getMaterialLibrary, layerOf } from './materials';
import type { MaterialId } from './materials';

const lib = getMaterialLibrary('low');
const meshes = (root: Object3D): Mesh[] => {
  const out: Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh) out.push(o);
  });
  return out;
};
const layers = (g: BufferGeometry): Set<number> => new Set(Array.from(g.getAttribute('matLayer')?.array ?? []));
const uses = (root: Object3D, id: MaterialId): boolean => meshes(root).some((m) => !(m instanceof InstancedMesh) && layers(m.geometry).has(layerOf(id)));
const map = (prims: BlockoutPrim[]): MapData => ({ ...loadMap('arena'), prims });
/** The full map builds in about 1.5 s alone; give it room under a parallel test run. */
const FULL_MAP_MS = 30_000;

describe('map layer', () => {
  for (const m of [loadMap('arena'), loadMap('main'), FIXTURE_MAP]) {
    it(`builds ${m.name} merged per 64 m cell, painted, AO-baked and free of NaNs`, () => {
      const b = buildBlockout(m, lib);
      const all = meshes(b.root);
      const cells = new Set(all.filter((x) => x.name.startsWith('map:')).map((x) => x.name.split(':')[1]));
      // At most opaque, trims, cards and the shadow proxy per cell, plus the shimmer, the floor and the forest.
      expect(all.length).toBeLessThanOrEqual(cells.size * 4 + 5);
      // Painted meshes cast nothing; plain proxies cast, seen only by the sun's shadow camera (layer 1).
      const proxies = all.filter((x) => x.name.endsWith(':shadow:far'));
      if (m.prims.length > 0) expect(proxies.length).toBeGreaterThan(0);
      for (const x of proxies) expect([x.castShadow, x.layers.mask]).toEqual([true, 2]);
      for (const x of all.filter((x) => x.name.endsWith(':opaque:far'))) expect(x.castShadow).toBe(false);
      for (const x of all.filter((x) => !(x instanceof InstancedMesh) && x.name.startsWith('map:') && !x.name.endsWith(':shadow:far'))) {
        for (const name of ['position', 'normal', 'uv', 'color']) {
          expect(Array.from(x.geometry.getAttribute(name).array).every(Number.isFinite), `${x.name}.${name}`).toBe(true);
        }
        for (const l of layers(x.geometry)) expect(l >= 0 && l < 64, `${x.name} layer ${l}`).toBe(true);
        expect(x.material === lib.opaque || x.material === lib.cutout, x.name).toBe(true);
      }
      const colours = all.filter((x) => x.name.endsWith(':opaque:far')).flatMap((x) => {
        const c = x.geometry.getAttribute('color');
        return Array.from({ length: c.count }, (_, i) => c.getX(i));
      });
      expect(colours.reduce((a, c) => Math.min(a, c), 1), 'baked AO darkens somewhere').toBeLessThan(0.8);
      b.dispose();
    }, FULL_MAP_MS);
  }

  it('paints the fixture with its features: paved lanes, rope cables, Vines with leaves, stalls, chimney shimmer', () => {
    const b = buildBlockout(FIXTURE_MAP, lib);
    for (const id of ['flagstone', 'rope', 'timberDark', 'canvas', 'leafCard', 'bark'] as const) expect(uses(b.root, id), id).toBe(true);
    expect(meshes(b.root).some((m) => m.name === 'chimneys')).toBe(true);
    b.dispose();
  });

  it('paves a lane only where there is ground under it (none drawn over a gap)', () => {
    const lane = { id: 'riverbank' as const, halfWidth: 4, path: [{ x: -30, y: 0, z: 20 }, { x: 30, y: 0, z: 20 }] };
    // The kerb setts (cobble) are drawn only by lane paving in a Riverbank district.
    const paved = (prims: BlockoutPrim[]): boolean => {
      const b = buildBlockout({ ...map(prims), lanes: [lane], spawns: [] }, lib);
      const out = uses(b.root, 'cobble');
      b.dispose();
      return out;
    };
    const ground = loadMap('arena').prims;
    expect(paved([...ground])).toBe(true);
    // Sink the ground 5 m: the lane's path now crosses a gap.
    expect(paved(ground.map((p) => ({ ...p, centre: { ...p.centre, y: p.centre.y - 5 } })))).toBe(false);
  });

  it('turns roof ramps by yaw: the slope rises toward (sin yaw, cos yaw)', () => {
    const ramp = (yaw: number): BlockoutPrim => ({ shape: 'ramp', centre: { x: 0, y: 1, z: 0 }, size: { x: 2, y: 2, z: 4 }, yaw, material: 'roof', solid: true });
    const top = (yaw: number): { x: number; z: number } => {
      const g = meshes(buildBlockout(map([ramp(yaw)]), lib).root).find((x) => x.name.endsWith(':opaque:far'))!.geometry;
      const pos = g.getAttribute('position');
      const xs: number[] = [];
      const zs: number[] = [];
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < 1.99 || Math.abs(pos.getX(i)) > 3 || Math.abs(pos.getZ(i)) > 3) continue;
        xs.push(pos.getX(i));
        zs.push(pos.getZ(i));
      }
      const mid = (v: number[]): number => (Math.min(...v) + Math.max(...v)) / 2;
      return { x: mid(xs), z: mid(zs) };
    };
    expect(top(0).z).toBeCloseTo(2);
    expect(top(0).x).toBeCloseTo(0);
    expect(top(Math.PI / 2).x).toBeCloseTo(2);
    expect(top(Math.PI / 2).z).toBeCloseTo(0);
  });

  it('builds stone ramps at stair pitch as steps whose risers the collision slope cuts through', () => {
    const stair: BlockoutPrim = { shape: 'ramp', centre: { x: 0, y: 1, z: 0 }, size: { x: 2, y: 2, z: 4 }, yaw: 0, material: 'stone', solid: true };
    const g = meshes(buildBlockout(map([stair]), lib).root).find((x) => x.name.endsWith(':opaque:far'))!.geometry;
    const pos = g.getAttribute('position');
    let worst = 0;
    for (let i = 0; i < pos.count; i++) {
      const [y, z] = [pos.getY(i), pos.getZ(i)];
      if (Math.abs(pos.getX(i)) > 1.01 || Math.abs(z) > 2.01) continue;
      // Tread tops (normal up) must stay within half a riser of the slope y = (z + 2) / 2.
      if (g.getAttribute('normal').getY(i) > 0.99 && y > 0.01) worst = Math.max(worst, Math.abs(y - (z + 2) / 2));
    }
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(0.2 + 1e-6);
  });

  it('shows trims only within their distance band (Medium), and builds Low without trims or bevels', () => {
    expect(meshes(buildBlockout(FIXTURE_MAP, lib).root).some((x) => x.name.endsWith(':opaque:mid'))).toBe(false);
    const b = buildBlockout(loadMap('main'), getMaterialLibrary('medium'));
    const cam = new PerspectiveCamera(70, 1, 0.1, 1000);
    cam.position.set(0, 400, 0);
    cam.updateMatrixWorld();
    b.update(cam, 0);
    const trims = meshes(b.root).filter((x) => x.name.endsWith(':opaque:mid'));
    expect(trims.length).toBeGreaterThan(0);
    expect(trims.every((x) => !x.visible)).toBe(true);
    b.dispose();
  }, FULL_MAP_MS);

  it('draws each 64 m cell once: in full within COARSE.reach of the eye, plain beyond, at a fraction of the triangles (D-LEVEL-030)', () => {
    const b = buildBlockout(loadMap('main'), lib);
    const all = meshes(b.root);
    const coarse = all.filter((x) => x.name.startsWith('coarse:'));
    const detail = all.filter((x) => x.name.startsWith('map:') && !x.name.endsWith(':shadow:far'));
    const tris = (list: Mesh[], copies = 1): number => list.reduce((s, x) => s + (x.geometry.index ? x.geometry.index.count : x.geometry.getAttribute('position').count) / 3 / copies, 0);
    expect(coarse.length).toBeGreaterThan(0);
    // A far mesh holds its block's cells twice (ring runs as one range).
    expect(tris(coarse, 2)).toBeLessThan(tris(detail) / 2);
    expect(coarse.every((x) => !x.castShadow)).toBe(true);
    // The cells a far mesh's draw range covers this frame.
    const covered = (m: Mesh): string[] => {
      if (!m.visible) return [];
      const starts = m.userData['starts'] as number[];
      const total = starts[4] ?? 0;
      const { start, count } = m.geometry.drawRange;
      return (m.userData['cells'] as string[]).filter((_, i) => {
        const [s0 = 0, s1 = 0] = [starts[i], starts[i + 1]];
        return s1 > s0 && [0, total].some((o) => start <= s0 + o && s1 + o <= start + count);
      });
    };
    const cam = new PerspectiveCamera(70, 1, 0.1, 1000);
    cam.position.set(20, 10, -150);
    cam.updateMatrixWorld();
    b.update(cam, 0);
    const plain = new Set(coarse.flatMap(covered));
    // Distance is to each cell's square (heights from its pieces).
    const boxes = b.root.getObjectByName('coarse')?.userData['boxes'] as Map<string, Box3>;
    const dist = (x: Mesh): number => boxes.get(x.userData['cell'] as string)?.distanceToPoint(cam.position) ?? -1;
    const near = detail.filter((x) => x.name.endsWith(':far') && dist(x) >= 0 && dist(x) < COARSE.reach * 0.8);
    const far = detail.filter((x) => x.name.endsWith(':far') && dist(x) > COARSE.reach * 1.2);
    expect(near.length).toBeGreaterThan(0);
    expect(near.every((x) => x.visible && !plain.has(x.userData['cell'] as string))).toBe(true);
    expect(far.length).toBeGreaterThan(0);
    expect(far.every((x) => !x.visible && plain.has(x.userData['cell'] as string))).toBe(true);
    // No cell is drawn twice: a cell drawn plain has no visible detail.
    expect(detail.filter((x) => x.visible && plain.has(x.userData['cell'] as string))).toEqual([]);
    b.dispose();
  }, FULL_MAP_MS);
});
