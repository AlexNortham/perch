import { BatchedMesh, PerspectiveCamera, Sphere } from 'three';
import type { BufferAttribute, Material } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MapData } from '../../../sim/core/contracts';
import { ARENA, loadMap } from '../../../sim/world/map';
import { indexPrims, inFootprint, primTop, surfacesAt } from '../../../sim/world/map/geometry';
import { runSliced } from '../../app/stages';
import { buildEnvironment, buildEnvironmentSteps, FADE_KEEP_NY, generate } from './index';
import { Mesher } from './mesher';
import { BAND_REACH, LOD_HYSTERESIS, TRIM_BAND, TRIM_FAR_BAND, bandShown } from './constants';
import { layerOf, MATERIAL_IDS, RECIPES } from '../materials';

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

  it('shades down-facing faces level, so the hemisphere lights a ceiling like a wall, and still winds them to face down (D-ENV-007)', () => {
    const g = new Mesher();
    g.paint({ mat: 'plaster' }).box(0, 1, 0, 2, 2, 2);
    const geo = g.build()!;
    const p = geo.getAttribute('position');
    const n = geo.getAttribute('normal');
    const idx = geo.index!;
    let down = 0;
    for (let t = 0; t < idx.count; t += 3) {
      const [a, b, c] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
      const ny = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
      if (ny >= 0) continue;
      down++;
      // The bottom face is seen from below (counter-clockwise from −y) but no stored normal points down.
      for (const v of [a, b, c]) expect(n.getY(v)).toBeGreaterThan(-0.01);
    }
    expect(down).toBe(2);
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

  it('never fades a face a bird could stand on: every batch keeps walkable tops seen from above (D-ENV-007)', () => {
    const env = buildEnvironment(ARENA, 'low');
    const batches = env.root.children.filter((o): o is BatchedMesh => o instanceof BatchedMesh);
    expect(batches.length).toBeGreaterThan(0);
    for (const m of batches) {
      const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <alphatest_fragment>' };
      (m.material as Material).onBeforeCompile(shader as never, null as never);
      // The discard sits behind a test of the triangle's own world normal: up-facing within the walkable slope, below the camera.
      const keep = /bool standing = abs\( fn\.y \) > ([\d.]+) && fd\.y < 0\.0;[\s\S]*if \( ! standing &&[\s\S]*discard/.exec(shader.fragmentShader);
      expect(keep, m.name).not.toBeNull();
      expect(Number(keep?.[1]), m.name).toBeCloseTo(FADE_KEEP_NY, 4);
    }
    env.dispose();
  });
});

describe('environment over the default map (D-LEVEL-035)', () => {
  const map = loadMap('main');
  /** Up-facing triangles of the opaque passes on a GRID m grid: xz corners, mean height, band, darkest-vertex value. */
  type Up = { readonly xz: readonly number[]; readonly y: number; readonly band: number; readonly value: number };
  const GRID = 2;
  const grid = new Map<string, Up[]>();
  let world: ReturnType<typeof generate>;
  let cardVerts = 0;
  beforeAll(() => {
    world = generate(map);
    for (const b of world.buckets.values()) {
      if (b.pass === 'cutout') continue;
      const g = b.mesher.build();
      if (!g?.index) continue;
      const p = g.getAttribute('position').array;
      const col = g.getAttribute('color');
      const layer = g.getAttribute('matLayer');
      for (let i = 0; i < layer.count; i++) if (RECIPES[MATERIAL_IDS[layer.getX(i)]!].card) cardVerts++;
      const idx = g.index.array;
      for (let t = 0; t < idx.length; t += 3) {
        const [i, j, k] = [idx[t]! * 3, idx[t + 1]! * 3, idx[t + 2]! * 3];
        const [ux, uy, uz, vx, vy, vz] = [p[j]! - p[i]!, p[j + 1]! - p[i + 1]!, p[j + 2]! - p[i + 2]!, p[k]! - p[i]!, p[k + 1]! - p[i + 1]!, p[k + 2]! - p[i + 2]!];
        const ny = uz * vx - ux * vz;
        // Front faces seen from above only (counter-clockwise from +y), floors not slopes.
        if (ny <= UP_FACING * Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)) continue;
        const value = Math.min(...[idx[t]!, idx[t + 1]!, idx[t + 2]!].map((v) => Math.max(col.getX(v), col.getY(v), col.getZ(v))));
        const up: Up = { xz: [p[i]!, p[i + 2]!, p[j]!, p[j + 2]!, p[k]!, p[k + 2]!], y: (p[i + 1]! + p[j + 1]! + p[k + 1]!) / 3, band: b.band, value };
        const xs = [up.xz[0]!, up.xz[2]!, up.xz[4]!];
        const zs = [up.xz[1]!, up.xz[3]!, up.xz[5]!];
        for (let x = Math.floor(Math.min(...xs) / GRID); x <= Math.floor(Math.max(...xs) / GRID); x++) {
          for (let z = Math.floor(Math.min(...zs) / GRID); z <= Math.floor(Math.max(...zs) / GRID); z++) {
            const key = `${x},${z}`;
            const list = grid.get(key);
            if (list) list.push(up);
            else grid.set(key, [up]);
          }
        }
      }
    }
  }, 120_000);
  const over = (u: Up, x: number, z: number): boolean => {
    const s = (a: number, b: number): number => (u.xz[b]! - u.xz[a]!) * (z - u.xz[a + 1]!) - (u.xz[b + 1]! - u.xz[a + 1]!) * (x - u.xz[a]!);
    const [d1, d2, d3] = [s(0, 2), s(2, 4), s(4, 0)];
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };

  it('leaves every standing spot solid, lit ground from near and far: nothing dark laid over it, no claimed top left undrawn', () => {
    const index = indexPrims(map.prims);
    const dark: string[] = [];
    const bare: string[] = [];
    for (const n of map.nav.nodes) {
      const top = surfacesAt(index, n.x, n.z).reduce((a, b) => (Math.abs(b - n.y) < Math.abs(a - n.y) ? b : a), Infinity);
      if (Math.abs(top - n.y) > STAND.snap) continue;
      const at = `${n.x.toFixed(1)},${n.y.toFixed(1)},${n.z.toFixed(1)}`;
      const ground = (grid.get(`${Math.floor(n.x / GRID)},${Math.floor(n.z / GRID)}`) ?? []).filter((u) => u.y > top - STAND.below && u.y < top + STAND.above && over(u, n.x, n.z));
      // A near-black sheet over the floor reads as a hole at night (the town wall's shade over the ring's ground).
      if (ground.some((u) => u.value < STAND.minValue)) dark.push(at);
      // The blockout leaves out what the layer covers, so a covered top must come from bands drawn at every distance.
      const owners = map.prims.flatMap((q, i) => (q.solid && !q.blocks && q.shape !== 'ramp' && Math.abs(primTop(q) - top) < STAND.same && inFootprint(q, n.x, n.z) ? [i] : []));
      const covered = owners.length > 0 && owners.every((i) => world.covered.has(i));
      const near = ground.some((u) => u.band === 2 || u.band === TRIM_BAND);
      const far = ground.some((u) => u.band === 2 || u.band === TRIM_FAR_BAND);
      if (covered && !(near && far)) bare.push(`${at} near ${near} far ${far}`);
    }
    expect(dark, 'standing spots under a dark sheet').toEqual([]);
    expect(bare, 'covered standing spots with no top at some distance').toEqual([]);
  });

  it('hangs a ceiling, drawn at every distance, over each spawn hall: its open front shows no black void (D-ENV-007)', () => {
    const halls = map.spawns.flatMap((s) => {
      const r = (map.rooms ?? []).find(({ volume: v }) => Math.abs(s.pos.x - v.centre.x) < v.size.x / 2 && Math.abs(s.pos.z - v.centre.z) < v.size.z / 2 && Math.abs(s.pos.y + 1 - v.centre.y) < v.size.y / 2);
      return r ? [{ x: s.pos.x, z: s.pos.z, y: r.volume.centre.y + r.volume.size.y / 2 }] : [];
    });
    expect(halls.length).toBeGreaterThan(0);
    for (const h of halls) {
      const hit = [...world.buckets.values()].some((b) => {
        if (b.band !== 2 || b.pass === 'cutout') return false;
        const g = b.mesher.build();
        if (!g?.index) return false;
        const p = g.getAttribute('position');
        const idx = g.index;
        for (let t = 0; t < idx.count; t += 3) {
          const [i, j, k] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
          if ([i, j, k].some((v) => Math.abs(p.getY(v) - h.y) > 0.05)) continue;
          const u: Up = { xz: [p.getX(i), p.getZ(i), p.getX(j), p.getZ(j), p.getX(k), p.getZ(k)], y: h.y, band: 2, value: 1 };
          const ny = (u.xz[3]! - u.xz[1]!) * (u.xz[4]! - u.xz[0]!) - (u.xz[2]! - u.xz[0]!) * (u.xz[5]! - u.xz[1]!);
          if (ny < 0 && over(u, h.x, h.z)) return true;
        }
        return false;
      });
      expect(hit, `a ceiling over the spawn at ${h.x}, ${h.z}`).toBe(true);
    }
  });

  it('puts no clear-texelled card material on opaque geometry (it would draw its clear texels as squares)', () => {
    expect(cardVerts).toBe(0);
  });
});

/** A standing spot: the nav node's top within `snap` m; its ground is up-facing layer geometry from `below` under it
 * to `above` over it (PROUD.max and a little); no vertex of it darker than `minValue`; owner tops within `same`. */
const STAND = { snap: 0.6, below: 0.05, above: 0.3, minValue: 0.1, same: 0.01 } as const;
const UP_FACING = 0.7;
