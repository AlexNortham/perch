/**
 * Walking back round what walled a unit off (D-CTRL-010): a fledgling to its lane, a camp creature home. Physics
 * refuses a unit's step into a solid, so one held at a wall on its way (a Hawk between it and its file, the cliff under
 * a ramp it chased a hero down, a building between a toad and its camp) takes a walking route on the nav graph: no
 * jumps, mantles, vines, chimneys, cables, drops or teleporter pads.
 */
import type { CharacterMove, SimContext, Tick, Vec3 } from '../core/contracts';
import { Layer, LAYERS_SOLID } from '../core/contracts';
import { ticks } from '../core/math';
import * as dmath from '../core/dmath';
import { navFor } from '../ai/nav';
import { NAV } from '../data/ai';

/** Sliding along a wall at under this share of its step, a unit is held there. */
const WALL_HOLD = 0.25;
/**
 * No route more often than this, from the first of this many nearby nodes in plain sight, and a node it is pressed
 * against a tower or wall within this of counts as reached (the graph runs through small towers' anchors, nav.ts).
 */
const ROUTE_S = 1;
const ROUTE_FROM = 4;
const PRESS_M = 3;
const EPS = 1e-6;

/** A unit's route: nav nodes and the next one, and no new route before routeAt. */
export interface Walk {
  via: readonly number[] | null;
  at: number;
  routeAt: Tick;
}

export const newWalk = (): Walk => ({ via: null, at: 0, routeAt: 0 });

/** Did physics stop this step from (x, z) at a wall, or let it slide along under WALL_HOLD of the `want`ed length? */
export const heldAtWall = (r: CharacterMove, x: number, z: number, want: number): boolean =>
  r.wall !== null && dmath.hypot(r.pos.x - x, r.pos.z - z) < WALL_HOLD * want;

export interface Walkback {
  /** Held at a wall on its way to `goal`: a route there, from a node it can see from `eyeY` up, once per ROUTE_S. */
  route(w: Walk, pos: Vec3, eyeY: number, goal: Vec3): void;
  /** The node to walk to, past one it has reached; null when the route is done. */
  next(w: Walk, pos: Vec3): Vec3 | null;
  /** Held on the route: past the node if pressed against it, else off the route. */
  held(w: Walk, pos: Vec3): void;
  /** The next node's index, or −1 (for hashes). */
  node(w: Walk): number;
}

export function createWalkback(ctx: SimContext): Walkback {
  const nav = navFor(ctx.map);
  const walking = {
    ...NAV.cost, jump: Infinity, dashJump: Infinity, mantle: Infinity, vine: Infinity, chimney: Infinity, updraft: Infinity, drop: Infinity,
  };
  const pads = new Set(ctx.map.nav.links.filter((l) => l.teleporter !== undefined).map((l) => nav.link(l.from, l.to)));
  const every = ticks(ROUTE_S);
  return {
    route(w, pos, eyeY, goal) {
      const now = ctx.clock.tick;
      if (now < w.routeAt) return;
      w.routeAt = now + every;
      const to = nav.nearest(goal);
      const eye = { x: pos.x, y: pos.y + eyeY, z: pos.z };
      for (const from of nav.near(pos, ROUTE_FROM)) {
        const n = nav.node(from);
        const dx = n.x - eye.x;
        const dy = n.y + eyeY - eye.y;
        const dz = n.z - eye.z;
        const d = dmath.hypot(dx, dy, dz);
        if (d > EPS && ctx.physics.raycast(eye, { x: dx / d, y: dy / d, z: dz / d }, d, LAYERS_SOLID | Layer.Movement)) continue;
        const r = to < 0 ? null : nav.route(from, to, walking, pads);
        if (r) {
          w.via = r.nodes;
          w.at = 0;
        }
        return;
      }
    },
    next(w, pos) {
      if (!w.via) return null;
      const n = nav.node(w.via[w.at] as number);
      if (dmath.hypot(n.x - pos.x, n.z - pos.z) > NAV.arriveM || Math.abs(n.y - pos.y) > NAV.arriveDy) return n;
      if (++w.at < w.via.length) return nav.node(w.via[w.at] as number);
      w.via = null;
      return null;
    },
    held(w, pos) {
      if (!w.via) return;
      const n = nav.node(w.via[w.at] as number);
      if (w.at < w.via.length - 1 && dmath.hypot(n.x - pos.x, n.z - pos.z) <= PRESS_M) w.at++;
      else w.via = null;
    },
    node: (w) => (w.via ? (w.via[w.at] ?? -1) : -1),
  };
}
