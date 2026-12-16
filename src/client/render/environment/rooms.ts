/**
 * Which rooms the camera can see into (D-LEVEL-031): a room's furnishings (band 3) draw only while it can.
 * Conservative, with no occluders and no frustum, so nothing that could show is hidden:
 * - every room of a building the camera is in (or within IN_PAD of);
 * - a room with a door, window or arch whose outdoor side faces the camera;
 * - a room under a roof hatch the camera is above (or over a grate it is below);
 * - and, one step on from any of those, the rooms that share an opening with it or are a storey above or below it in
 *   the same building (stairs and hatches).
 * Everything else sits behind its building's walls.
 */
import type { MapData, Vec3 } from '../../../sim/core/contracts';

/** How far round a room the camera still counts as in it (m): a camera in a doorway sees the whole building. */
const IN_PAD = 1;
/** Camera movement (m) below which the last answer stands. */
const STILL = 0.05;

export interface RoomSight {
  /** May room `i` (index into map.rooms) be seen from the camera of the last update? */
  seen(i: number): boolean;
  update(cam: Vec3): void;
}

export function roomSight(map: MapData): RoomSight {
  const rooms = map.rooms ?? [];
  const n = rooms.length;
  // Outdoor wall openings: a point and the outward normal; floor and roof openings: a height and which way is out.
  const walls: { room: number; x: number; z: number; nx: number; nz: number }[] = [];
  const flats: { room: number; y: number; up: boolean }[] = [];
  const next: number[][] = rooms.map(() => []);
  for (const o of map.openings ?? []) {
    const [a, b] = o.rooms;
    const flat = o.kind === 'hatch' || o.kind === 'skylight' || o.kind === 'grate';
    if (a >= 0 && b >= 0) {
      next[a]?.push(b);
      next[b]?.push(a);
      continue;
    }
    const room = a >= 0 ? a : b;
    const r = rooms[room];
    if (!r) continue;
    if (flat) flats.push({ room, y: o.centre.y, up: r.volume.centre.y < o.centre.y });
    // The normal faces rooms[1]; outdoors is that side when rooms[1] is −1.
    else walls.push({ room, x: o.centre.x, z: o.centre.z, nx: Math.sin(o.yaw) * (b < 0 ? 1 : -1), nz: Math.cos(o.yaw) * (b < 0 ? 1 : -1) });
  }
  // Storeys above and below in the same building, and the rest of the building for a camera inside it.
  const building: number[][] = [];
  rooms.forEach((r, i) => {
    if (r.building < 0) return;
    (building[r.building] ??= []).push(i);
  });
  rooms.forEach((r, i) => {
    if (r.building < 0) return;
    for (const j of building[r.building] ?? []) if (Math.abs(rooms[j]!.storey - r.storey) === 1) next[i]!.push(j);
  });
  const direct = new Uint8Array(n);
  const shown = new Uint8Array(n);
  let last: Vec3 | null = null;
  return {
    seen: (i) => shown[i] === 1,
    update(cam) {
      if (last && Math.abs(cam.x - last.x) < STILL && Math.abs(cam.y - last.y) < STILL && Math.abs(cam.z - last.z) < STILL) return;
      last = { x: cam.x, y: cam.y, z: cam.z };
      direct.fill(0);
      rooms.forEach((r, i) => {
        if (r.building < 0 || direct[i]) return;
        const v = r.volume;
        const c = Math.cos(v.yaw);
        const s = Math.sin(v.yaw);
        const dx = cam.x - v.centre.x;
        const dz = cam.z - v.centre.z;
        if (Math.abs(dx * c - dz * s) < v.size.x / 2 + IN_PAD && Math.abs(dx * s + dz * c) < v.size.z / 2 + IN_PAD && Math.abs(cam.y - v.centre.y) < v.size.y / 2 + IN_PAD) {
          for (const j of building[r.building] ?? []) direct[j] = 1;
        }
      });
      for (const w of walls) if ((cam.x - w.x) * w.nx + (cam.z - w.z) * w.nz > 0) direct[w.room] = 1;
      for (const f of flats) if (f.up ? cam.y > f.y : cam.y < f.y) direct[f.room] = 1;
      shown.set(direct);
      for (let i = 0; i < n; i++) if (direct[i]) for (const j of next[i]!) shown[j] = 1;
    },
  };
}
