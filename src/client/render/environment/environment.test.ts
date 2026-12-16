import { BatchedMesh, PerspectiveCamera, Sphere } from 'three';
import type { BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../../../sim/core/contracts';
import { ARENA } from '../../../sim/world/map';
import { runSliced } from '../../app/stages';
import { buildEnvironment, buildEnvironmentSteps, generate } from './index';
import { Mesher } from './mesher';
import { BAND_REACH, LOD_HYSTERESIS, TRIM_BAND, TRIM_FAR_BAND, bandShown } from './constants';
import { layerOf } from '../materials';

describe('environment mesher', () => {
  it('writes the material library contract: tiles uv, matLayer, colour, indexed triangles', () => {
    const g = new Mesher();
    g.paint({ mat: 'brick' }).box(0, 1, 0, 2, 2, 0.5, 0.05);
    const geo = g.build();
    expect(geo).not.toBeNull();
    if (!geo) return;
    // A chamfered box: 6 faces, 12 edge strips and 8 corners.
    expect(g.triangles).toBe(6 * 2 + 12 * 2 + 8);
    expect(geo.getAttribute('matLayer').getX(0)).toBe(layerOf('brick'));
    for (const name of ['position', 'normal', 'uv', 'color']) expect(geo.getAttribute(name)).toBeDefined();
    expect(geo.index?.count).toBe(g.triangles * 3);
  });

  it('drops small chamfers when asked (LOD1 paints the edge, §4.3)', () => {
    const g = new Mesher();
    g.minBevel = 0.025;
    g.paint({ mat: 'timber' }).box(0, 0, 0, 1, 1, 1, 0.015);
    expect(g.triangles).toBe(12);
  });

  it('gives band 2 a cheaper far form that takes over exactly where the full one stops (D-LEVEL-031)', () => {
    const g = new Mesher();
    g.lod = { near: new Mesher(), far: new Mesher() };
    g.paint({ mat: 'brick' }).box(0, 0, 0, 3, 0.1, 0.1, 0.02);
    g.lathe([[0.2, 0], [0.2, 2]], 12);
    expect(g.triangles).toBe(0);
    // Full: a chamfered box (6 faces, 12 strips, 8 corners) and a 12-sided lathe. Far: no chamfers, no end caps, 6 sides.
    expect(g.lod.near.triangles).toBe(6 * 2 + 12 * 2 + 8 + 12 * 2);
    expect(g.lod.far.triangles).toBe(4 * 2 + 6 * 2);
    const reach = BAND_REACH.medium;
    // Whichever is drawn now, next frame exactly one of the two is (each entry's hysteresis follows its own state).
    const h = (shown: boolean): number => (shown ? 1 + LOD_HYSTERESIS : 1 - LOD_HYSTERESIS);
    for (const d of [10, 31, 34, 36, 38, 60]) {
      for (const near of [false, true]) expect(bandShown(TRIM_BAND, d, reach, h(near)), `${d} m`).not.toBe(bandShown(TRIM_FAR_BAND, d, reach, h(!near)));
    }
  });

  it('builds a map without a dressing descriptor', () => {
    const w = generate(ARENA);
    expect(w.buckets.size).toBeGreaterThan(0);
    expect(w.covered.size).toBeGreaterThan(0);
  });

  it("rings a Pinewood trunk with a nest platform only over the map's solid deck, and skins that deck", () => {
    const lane = { id: 'pinewood' as const, halfWidth: 8, path: [{ x: 0, y: 0, z: -40 }, { x: 0, y: 0, z: 40 }] };
    const trunk = { shape: 'cylinder' as const, material: 'trunk' as const, solid: true, centre: { x: 10, y: 9, z: 0 }, radius: 0.7, height: 18 };
    const deck = { shape: 'cylinder' as const, material: 'wood' as const, solid: true, centre: { x: 10, y: 4.16, z: 0 }, radius: 1.7, height: 0.08 };
    const triangles = (prims: MapData['prims']): number => {
      const w = generate({ ...ARENA, lanes: [lane], prims });
      return [...w.buckets.values()].reduce((n, b) => n + b.mesher.triangles, 0);
    };
    const w = generate({ ...ARENA, lanes: [lane], prims: [trunk, deck] });
    expect(w.covered.has(1)).toBe(true);
    // Without the deck there is no ring (no planks, brackets, rail or nest), only the bough.
    expect(triangles([trunk])).toBeLessThan(triangles([trunk, deck]));
  });

  it('builds the same layer in slices (no worker in Node: baked inline) as at once', async () => {
    const now = buildEnvironment(ARENA, 'low');
    const { blockoutMap, steps } = buildEnvironmentSteps(ARENA, 'low');
    const later = await runSliced(steps);
    expect((await blockoutMap).prims.length).toBe(now.blockoutMap.prims.length);
    expect(later.stats).toEqual(now.stats);
    expect(later.blockoutMap.prims.length).toBe(now.blockoutMap.prims.length);
    now.dispose();
    later.dispose();
  });

  it('releases the batch data once uploaded, keeps culling bounds, and rebuilds on a restored context', async () => {
    const env = buildEnvironment(ARENA, 'low');
    const batches = (): BatchedMesh[] => env.root.children.filter((o): o is BatchedMesh => o instanceof BatchedMesh);
    const canvas = new EventTarget();
    for (const m of batches()) {
      const g = m.geometry;
      // What WebGL does on upload, and the first frame (which also starts watching the canvas).
      for (const a of [...Object.values(g.attributes), g.index]) (a as BufferAttribute).onUploadCallback();
      m.onBeforeRender({ domElement: canvas } as never, null as never, new PerspectiveCamera(), g, m.material as never, null as never);
      expect(g.getAttribute('position').array.length).toBe(0);
      expect(g.index?.array.BYTES_PER_ELEMENT).toBeGreaterThan(0);
      for (let i = 0; i < m.instanceCount; i++) expect(m.getBoundingSphereAt(i, new Sphere())?.radius).toBeGreaterThan(0);
    }
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(batches().every((m) => m.geometry.getAttribute('position').array.length > 0)).toBe(true);
    env.dispose();
  });
});
