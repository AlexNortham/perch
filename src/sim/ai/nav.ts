/**
 * Bot navigation on MapData.nav (GDD §6.7): nearest-node lookup and A* over the links a difficulty may take. The
 * index is built once per map (maps are cached, so every match on 'main' shares it) and holds no match state.
 */
import type { MapData, MapLayer, NavLink, NavLinkKind, Vec3 } from '../core/contracts';
import * as dmath from '../core/dmath';
import { NAV } from '../data/ai';
import { STRUCTURE_BODY, STRUCTURE_RADIUS, TELEPORT } from '../data/world';
import { layerAt } from '../world/map/layers';

export interface Route {
  /** Node indices from start to goal, both included. */
  readonly nodes: readonly number[];
  /** kinds[i]: the link taken to reach nodes[i] (kinds[0] is 'walk'). */
  readonly kinds: readonly NavLinkKind[];
}

export interface Nav {
  readonly size: number;
  node(i: number): Vec3;
  /** The node's floor layer (D-AI-020). */
  layer(i: number): MapLayer;
  /** The best node to start from or aim for near p (−1 on a map without a graph). */
  nearest(p: Vec3): number;
  /**
   * Up to k nodes near p, best first (height counts NAV.heightWeight times more than horizontal distance, and a node
   * on another floor, beyond NAV.floorDy, NAV.otherFloorM more).
   */
  near(p: Vec3, k: number): number[];
  /**
   * Cheapest route under `cost` (per link kind; Infinity = never), avoiding the `blocked` link indices, or null when
   * there is none.
   */
  route(from: number, to: number, cost: Readonly<Record<NavLinkKind, number>>, blocked?: ReadonlySet<number>): Route | null;
  /** The index of the link a → b, or −1. */
  link(a: number, b: number): number;
  /** Is link k a teleporter pad's (D-AI-020)? The bot stands on the pad through the channel. */
  teleport(k: number): boolean;
}

const KINDS: readonly NavLinkKind[] = ['walk', 'jump', 'dashJump', 'mantle', 'chimney', 'vine', 'updraft', 'drop'];
const cache = new WeakMap<MapData, Nav>();

export function navFor(map: MapData): Nav {
  let nav = cache.get(map);
  if (!nav) {
    nav = buildNav(map);
    cache.set(map, nav);
  }
  return nav;
}

const cellKey = (cx: number, cz: number): number => cx * NAV.keyStride + cz;

/** The node exactly at (x, y, z) within half a metre, or −1. */
function nodeAt(nodes: readonly Vec3[], p: Vec3): number {
  return nodes.findIndex((q) => dmath.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < NAV.arriveM / 2);
}

/** data/ai NAV.extraLinks, both ways, for both halves, where both ends are nodes of this map. */
function extraLinks(nodes: readonly Vec3[]): NavLink[] {
  const out: NavLink[] = [];
  for (const [a, b] of NAV.extraLinks) {
    for (const side of [1, -1]) {
      const from = nodeAt(nodes, { x: a.x, y: a.y, z: a.z * side });
      const to = nodeAt(nodes, { x: b.x, y: b.y, z: b.z * side });
      if (from < 0 || to < 0) continue;
      out.push({ from, to, kind: 'walk' }, { from: to, to: from, kind: 'walk' });
    }
  }
  return out;
}

function buildNav(map: MapData): Nav {
  const nodes = map.nav.nodes;
  const links = nodes.length > 0 ? [...map.nav.links, ...extraLinks(nodes)] : map.nav.links;
  const n = nodes.length;
  // Compressed adjacency: links of node i are first[i] .. first[i + 1] − 1.
  const first = new Int32Array(n + 1);
  for (const l of links) first[l.from + 1]! += 1;
  for (let i = 0; i < n; i++) first[i + 1]! += first[i]!;
  const fill = first.slice(0, n);
  const to = new Int32Array(links.length);
  const len = new Float64Array(links.length);
  const kind = new Uint8Array(links.length);
  const pad = new Uint8Array(links.length);
  // The graph is built from prims; towers are entities with colliders the graph doesn't know. Every link across a big
  // one (the Patron on its dais) is left out; the graph threads lanes through the small ones' anchors, so bots keep
  // those links and steer round the towers on the way (brain.ts).
  const blocks = map.structures.filter((s) => STRUCTURE_RADIUS[s.type] >= NAV.bigStructureM).map((s) => ({ x: s.pos.x, z: s.pos.z,
    r: STRUCTURE_RADIUS[s.type] + NAV.structureClearM, lo: s.pos.y - NAV.arriveDy, hi: s.pos.y + STRUCTURE_BODY[s.type].height }));
  const through = (a: Vec3, b: Vec3): boolean => blocks.some((s) => {
    if (Math.max(a.y, b.y) < s.lo || Math.min(a.y, b.y) > s.hi) return false;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((s.x - a.x) * dx + (s.z - a.z) * dz) / l2)) : 0;
    return dmath.hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) < s.r;
  });
  for (const l of links) {
    const k = fill[l.from]!++;
    const a = nodes[l.from]!;
    const b = nodes[l.to]!;
    to[k] = l.to;
    len[k] = through(a, b) ? Infinity
      : l.teleporter !== undefined ? (map.teleporters?.[l.teleporter]?.channelS ?? TELEPORT.channelS) * NAV.channelMps : dmath.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    pad[k] = l.teleporter !== undefined ? 1 : 0;
    kind[k] = KINDS.indexOf(l.kind);
  }
  const cells = new Map<number, number[]>();
  const cellOf = (v: number): number => Math.floor(v / NAV.cellM);
  nodes.forEach((p, i) => {
    const key = cellKey(cellOf(p.x), cellOf(p.z));
    const list = cells.get(key);
    if (list) list.push(i);
    else cells.set(key, [i]);
  });

  // A* scratch, reused by every search (the sim is single-threaded).
  const g = new Float64Array(n);
  const came = new Int32Array(n);
  const cameKind = new Uint8Array(n);
  const seen = new Uint32Array(n);
  const done = new Uint32Array(n);
  let generation = 0;
  const heapNode: number[] = [];
  const heapF: number[] = [];
  const push = (node: number, f: number): void => {
    let i = heapNode.length;
    heapNode.push(node);
    heapF.push(f);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heapF[parent]! <= f) break;
      heapNode[i] = heapNode[parent]!;
      heapF[i] = heapF[parent]!;
      i = parent;
    }
    heapNode[i] = node;
    heapF[i] = f;
  };
  const pop = (): number => {
    const top = heapNode[0]!;
    const lastNode = heapNode.pop()!;
    const lastF = heapF.pop()!;
    const size = heapNode.length;
    if (size > 0) {
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        if (l >= size) break;
        const r = l + 1;
        const c = r < size && heapF[r]! < heapF[l]! ? r : l;
        if (heapF[c]! >= lastF) break;
        heapNode[i] = heapNode[c]!;
        heapF[i] = heapF[c]!;
        i = c;
      }
      heapNode[i] = lastNode;
      heapF[i] = lastF;
    }
    return top;
  };

  function near(p: Vec3, k: number): number[] {
    if (n === 0) return [];
    const cx = cellOf(p.x);
    const cz = cellOf(p.z);
    const found: { id: number; d: number }[] = [];
    const score = (id: number): number => {
      const q = nodes[id]!;
      const dy = Math.abs(q.y - p.y);
      return dmath.hypot(q.x - p.x, q.z - p.z) + dy * NAV.heightWeight + (dy > NAV.floorDy ? NAV.otherFloorM : 0);
    };
    for (let ring = 0; ring <= NAV.searchRings; ring++) {
      // A node in this ring is at least (ring − 1) cells away, and a score is never less than the flat distance: stop
      // once k nodes score within that (a closer node in the next cell would otherwise lose to a high one in this).
      if (found.length >= k && found.sort((a, b) => a.d - b.d)[k - 1]!.d <= (ring - 1) * NAV.cellM) break;
      for (let i = -ring; i <= ring; i++) {
        for (let j = -ring; j <= ring; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
          for (const id of cells.get(cellKey(cx + i, cz + j)) ?? []) found.push({ id, d: score(id) });
        }
      }
    }
    // Far from every node (fallen, flung): search them all.
    if (found.length === 0) nodes.forEach((_, id) => found.push({ id, d: score(id) }));
    found.sort((a, b) => a.d - b.d || a.id - b.id);
    return found.slice(0, k).map((f) => f.id);
  }

  /**
   * Reachability per cost profile, so a route to a node the start can never reach is refused at once instead of
   * searching everything it can (a bot after a target on a roof). Links count as A* counts them (a step that isn't
   * Infinity); blocked links only take links away, so "unreachable" holds with any of them. Per profile: the strongly
   * connected components (Tarjan), and per start component the nodes it reaches, built on first use.
   */
  const reachability = new Map<string, { comp: Int32Array; from: Map<number, Uint8Array> }>();
  function reachable(a: number, b: number, costs: readonly number[]): boolean {
    const key = costs.join();
    let r = reachability.get(key);
    const usable = (k: number): boolean => len[k]! * costs[kind[k]!]! !== Infinity;
    if (!r) {
      const comp = new Int32Array(n).fill(-1);
      const index = new Int32Array(n).fill(-1);
      const low = new Int32Array(n);
      const edge = new Int32Array(n);
      const onStack = new Uint8Array(n);
      const stack: number[] = [];
      const call: number[] = [];
      let counter = 0;
      let count = 0;
      const open = (v: number): void => {
        index[v] = low[v] = counter++;
        edge[v] = first[v]!;
        stack.push(v);
        onStack[v] = 1;
        call.push(v);
      };
      for (let s = 0; s < n; s++) {
        if (index[s]! >= 0) continue;
        open(s);
        while (call.length > 0) {
          const v = call[call.length - 1]!;
          if (edge[v]! < first[v + 1]!) {
            const k = edge[v]!++;
            if (!usable(k)) continue;
            const w = to[k]!;
            if (index[w]! < 0) open(w);
            else if (onStack[w]) low[v] = Math.min(low[v]!, index[w]!);
            continue;
          }
          call.pop();
          const parent = call[call.length - 1];
          if (parent !== undefined) low[parent] = Math.min(low[parent]!, low[v]!);
          if (low[v] !== index[v]) continue;
          for (let w = -1; w !== v;) {
            w = stack.pop()!;
            onStack[w] = 0;
            comp[w] = count;
          }
          count++;
        }
      }
      r = { comp, from: new Map() };
      reachability.set(key, r);
    }
    if (r.comp[a] === r.comp[b]) return true;
    let set = r.from.get(r.comp[a]!);
    if (!set) {
      set = new Uint8Array(n);
      set[a] = 1;
      const open = [a];
      while (open.length > 0) {
        const v = open.pop()!;
        for (let k = first[v]!; k < first[v + 1]!; k++) {
          const w = to[k]!;
          if (!set[w] && usable(k)) {
            set[w] = 1;
            open.push(w);
          }
        }
      }
      r.from.set(r.comp[a]!, set);
    }
    return set[b] === 1;
  }

  function route(from: number, goal: number, cost: Readonly<Record<NavLinkKind, number>>, blocked?: ReadonlySet<number>): Route | null {
    if (from < 0 || goal < 0 || from >= n || goal >= n) return null;
    const costs = KINDS.map((k) => cost[k]);
    if (!reachable(from, goal, costs)) return null;
    generation++;
    heapNode.length = 0;
    heapF.length = 0;
    const target = nodes[goal]!;
    const h = (i: number): number => {
      const q = nodes[i]!;
      return dmath.hypot(target.x - q.x, target.y - q.y, target.z - q.z);
    };
    g[from] = 0;
    came[from] = -1;
    cameKind[from] = 0;
    seen[from] = generation;
    push(from, h(from));
    while (heapNode.length > 0) {
      const cur = pop();
      if (done[cur] === generation) continue;
      done[cur] = generation;
      if (cur === goal) break;
      for (let k = first[cur]!; k < first[cur + 1]!; k++) {
        const step = len[k]! * costs[kind[k]!]!;
        if (step === Infinity || blocked?.has(k)) continue;
        const next = to[k]!;
        if (done[next] === generation) continue;
        const tentative = g[cur]! + step;
        if (seen[next] === generation && tentative >= g[next]!) continue;
        seen[next] = generation;
        g[next] = tentative;
        came[next] = cur;
        cameKind[next] = kind[k]!;
        push(next, tentative + h(next));
      }
    }
    if (done[goal] !== generation) return null;
    const out: number[] = [];
    const kinds: NavLinkKind[] = [];
    for (let i = goal; i >= 0; i = came[i]!) {
      out.push(i);
      kinds.push(KINDS[cameKind[i]!]!);
    }
    out.reverse();
    kinds.reverse();
    kinds[0] = 'walk';
    return { nodes: out, kinds };
  }

  const layers = nodes.map((p) => layerAt(map, p));
  return {
    size: n,
    node: (i) => nodes[i]!,
    layer: (i) => layers[i]!,
    nearest: (p) => near(p, 1)[0] ?? -1,
    near,
    route,
    link(a, b) {
      for (let k = first[a]!; k < first[a + 1]!; k++) if (to[k] === b) return k;
      return -1;
    },
    teleport: (k) => pad[k] === 1,
  };
}
