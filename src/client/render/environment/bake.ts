/**
 * The environment's geometry, baked to plain typed arrays (no GL objects), so it can run in a Web Worker
 * (bake.worker.ts) while the page stays responsive, or inline in tests and tools. index.ts turns a Baked into batches.
 */
import { DataUtils } from 'three';
import type { BufferAttribute } from 'three';
import type { MapData } from '../../../sim/core/contracts';
import { INTERIOR_BAND, LEAF_BAND, LEAF_FAR_BAND, TRIM_BAND, TRIM_FAR_BAND } from './constants';
import type { Band } from './constants';
import { PASSES, World } from './world';
import type { Pass } from './world';
import { dressBuildings } from './data/buildings';
import { dressProps } from './data/props';
import { dressGround, dressNature } from './data/nature';
import { dressObjectives } from './data/objectives';
import { dressInteriors } from './data/interiors';
import { dressWalls } from './data/walls';
import { dressLife } from './data/life';
import { bridgeDecks, dressLanes } from './data/lanes';
import { dressPinewood } from './data/pinewood';

const EMPTY_DRESSING = { buildings: [], props: [] } as const;

/**
 * Build every generator's geometry for the map (pure: no GL, runs in unit tests). `stage`, if given, runs after each
 * generator with its name, so a tool can tell which generator drew what (the collision audit). `covered` runs once
 * `world.covered` is final: the generators that cover prims run first, so the worker can post it and the blockout can
 * start while interiors and ground cover (which only draw) are still generating (load time).
 */
export function generate(map: MapData, stage: (name: string, world: World) => void = () => undefined, covered: (world: World) => void = () => undefined): World {
  // The dressing descriptor (MapData.dressing, D-ARCH-028); a map without one gets bare generators.
  const world = new World(map, map.dressing ?? EMPTY_DRESSING);
  const steps: readonly [string, () => void][] = [
    ['buildings', () => dressBuildings(world)],
    ['props', () => dressProps(world)],
    ['nature', () => dressNature(world)],
    ['objectives', () => dressObjectives(world)],
    ['walls', () => dressWalls(world)],
    ['lanes', () => dressLanes(world)],
    ['pinewood', () => dressPinewood(world, bridgeDecks(world))],
    // Nothing from here on covers a prim or registers a perch before life reads them.
    ['interiors', () => dressInteriors(world)],
    ['ground', () => dressGround(world)],
    ['life', () => dressLife(world)],
  ];
  for (const [name, run] of steps) {
    if (name === 'interiors') covered(world);
    run();
    stage(name, world);
  }
  return world;
}

/** One cell and band of one pass, packed: positions relative to the entry's world bounds (`centre`, `extent`). */
export interface BakedEntry {
  readonly band: Band;
  /** The room whose interior this is (index into map.rooms), or −1. */
  readonly room: number;
  /** World bounds: min x, y, z, max x, y, z. */
  readonly box: readonly number[];
  readonly centre: readonly number[];
  readonly extent: number;
  readonly position: Int16Array;
  readonly normal: Int8Array;
  readonly uv: Uint16Array;
  readonly color: Uint8Array;
  readonly matLayer: Uint8Array;
  readonly index: Uint32Array;
}

export interface Baked {
  readonly passes: readonly { readonly pass: Pass; readonly entries: readonly BakedEntry[] }[];
  /** Prim indices the layer re-skins (the blockout leaves them out). */
  readonly covered: readonly number[];
  readonly triangles: readonly [number, number, number];
}

const INT16 = 32767;
const XYZ = 3;
/** An entry never packs to a smaller size than this (m). */
const MIN_EXTENT = 0.01;

export function bake(map: MapData): Baked {
  return packWorld(generate(map));
}

/** A generated world's buckets as packed typed arrays (the slower half of a bake, after `covered` is known). */
export function packWorld(world: World): Baked {
  const triangles: [number, number, number] = [0, 0, 0];
  const passes = PASSES.map((pass) => {
    const entries: BakedEntry[] = [];
    for (const b of world.buckets.values()) {
      if (b.pass !== pass) continue;
      // Bands 5 and 7 are bands 4 and 6's far stand-ins, never drawn with them: not counted.
      if (b.band !== LEAF_FAR_BAND && b.band !== TRIM_FAR_BAND) triangles[b.band === INTERIOR_BAND ? 0 : b.band === LEAF_BAND || b.band === TRIM_BAND ? 2 : b.band] += b.mesher.triangles;
      const g = b.mesher.build();
      if (!g?.index) continue;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      const attr = (name: string): BufferAttribute => g.getAttribute(name) as BufferAttribute;
      entries.push({
        band: b.band,
        room: b.room,
        box: [min.x, min.y, min.z, max.x, max.y, max.z],
        ...pack(attr('position').array as Float32Array, attr('uv').array as Float32Array, [min.x, min.y, min.z], [max.x, max.y, max.z]),
        normal: attr('normal').array as Int8Array,
        color: attr('color').array as Uint8Array,
        matLayer: attr('matLayer').array as Uint8Array,
        index: g.index.array as Uint32Array,
      });
    }
    return { pass, entries };
  });
  return { passes, covered: [...world.covered], triangles };
}

/** Every buffer of a Baked, for a worker's zero-copy transfer. */
export function transfers(b: Baked): ArrayBuffer[] {
  return b.passes.flatMap((p) => p.entries.flatMap((e) => [e.position, e.normal, e.uv, e.color, e.matLayer, e.index].map((a) => a.buffer as ArrayBuffer)));
}

/**
 * Geometry memory (W7): each cell entry stores positions as Int16 normalised to its own bounds (the entry's batch
 * matrix scales them back; ≤ 6 mm steps on the longest entry) and uv as half floats, rebased by whole tiles per entry
 * so they stay small and exact (textures repeat by the tile). With Int8 normals and byte colour and layer: 17 bytes a
 * vertex, from 27.
 */
function pack(src: Float32Array, uvSrc: Float32Array, min: readonly number[], max: readonly number[]): { centre: number[]; extent: number; position: Int16Array; uv: Uint16Array } {
  const centre = [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2);
  const extent = Math.max(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!, MIN_EXTENT) / 2;
  const position = new Int16Array(src.length);
  for (let i = 0; i < src.length; i++) position[i] = Math.round(((src[i]! - centre[i % XYZ]!) / extent) * INT16);
  const n = uvSrc.length / 2;
  let du = 0;
  let dv = 0;
  for (let i = 0; i < n; i++) {
    du += uvSrc[i * 2]!;
    dv += uvSrc[i * 2 + 1]!;
  }
  du = Math.round(du / Math.max(1, n));
  dv = Math.round(dv / Math.max(1, n));
  const uv = new Uint16Array(uvSrc.length);
  for (let i = 0; i < n; i++) {
    uv[i * 2] = DataUtils.toHalfFloat(uvSrc[i * 2]! - du);
    uv[i * 2 + 1] = DataUtils.toHalfFloat(uvSrc[i * 2 + 1]! - dv);
  }
  return { centre, extent, position, uv };
}
