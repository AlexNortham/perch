import { describe, expect, it } from 'vitest';
import type { MapData, Vec3 } from '../core/contracts';
import { NAV } from '../data/ai';
import { buildMap } from '../world/map/build';
import { at, block, part, ramp, v, vine, type MapSpec } from '../world/map/data/kit';
import { NAV as GRAPH, REACH } from '../world/map/data/traversal';
import { columnClear, indexPrims, surfacesAt } from '../world/map/geometry';
import { layerAt } from '../world/map/layers';
import { loadRework, loadRing } from '../world/map';
import { navFor } from './nav';

describe('nav nearest', () => {
  it('scores a close node in the next cell above a high one in the point\'s own cell', () => {
    // The rework's Dawn mid Heron at (0, 0, −120.6): its 8 m cell holds only an Updraft station node 12 m up, the lane
    // node 0.6 m away sits in the next cell.
    const station = { x: 0, y: 12, z: -126.6 };
    const lane = { x: 0, y: 0, z: -120 };
    const map = { nav: { nodes: [station, lane], links: [] }, structures: [] } as unknown as MapData;
    expect(navFor(map).nearest({ x: 0, y: 0, z: -120.6 })).toBe(1);
  });

  it('refuses a route only where no link chain the costs allow reaches the goal', () => {
    // 0 ⇄ 1 on the ground, a drop 1 → 2 with no way back, and a pocket 3 whose only way out is a jump to 0.
    const nodes = [v(0, 0, 0), v(4, 0, 0), v(8, -3, 0), v(-4, 2, 0)];
    const links = [[0, 1, 'walk'], [1, 0, 'walk'], [1, 2, 'drop'], [3, 0, 'jump']].map(([from, to, kind]) => ({ from, to, kind }));
    const nav = navFor({ nav: { nodes, links }, structures: [] } as unknown as MapData);
    const noJump = { ...NAV.cost, jump: Infinity };
    expect(nav.route(0, 2, NAV.cost)?.nodes).toEqual([0, 1, 2]);
    expect(nav.route(3, 2, NAV.cost)?.nodes).toEqual([3, 0, 1, 2]);
    expect(nav.route(2, 0, NAV.cost)).toBeNull();
    expect(nav.route(0, 3, NAV.cost)).toBeNull();
    expect(nav.route(3, 2, noJump)).toBeNull();
    expect(nav.route(0, 2, noJump)?.nodes).toEqual([0, 1, 2]);
    expect(nav.route(0, 2, NAV.cost, new Set([nav.link(1, 2)]))).toBeNull();
  });

  it('never picks a node through the slab over one on the point\'s own floor (D-AI-020)', () => {
    // 3.5 m up scored 10.5, beating a node 12 m away on the same floor.
    const above = { x: 0, y: 3.5, z: 0 };
    const same = { x: 12, y: 0, z: 0 };
    const map = { nav: { nodes: [above, same], links: [] }, structures: [] } as unknown as MapData;
    expect(navFor(map).nearest({ x: 0, y: 0, z: 0 })).toBe(1);
  });
});

// D-AI-020: a small stacked map. The under floor at −5 runs under the whole street slab at 0; an upper slab at +5 sits
// over the street's west half. A 30 m stair (ramp, longer than a link: nodes up it) joins under and street, a rope (vine) and a launch vent climb from the
// street to the upper slab, and a teleporter pair joins the under floor to the street.
const PAD_UNDER = v(-25, -5, -25);
const PAD_STREET = v(25, 0, 25);
const VENT = { pad: v(20, 0, 20), radius: 1.5, land: v(-10, 5, 5), apexY: 9 };
const hints: Vec3[] = [];
for (let x = -27; x <= 27; x += 6) for (let z = -27; z <= 27; z += 6) hints.push(v(x, 6, z));
const SPEC: MapSpec = {
  id: 'main',
  name: 'stacked test',
  navWhole: true,
  bounds: { min: v(-30, -10, -30), max: v(30, 20, 30) },
  killY: -10,
  half: {
    ...part({}),
    lanes: [],
    spawns: [at(25, 0, -15)],
    shops: [],
    structures: [],
  },
  centre: {
    ...part({
      prims: [
        block(-30, 30, -30, 30, -6, -5, 'stone'),
        // The street slab, with a hole over the stair.
        block(-30, 10, -30, 30, -0.5, 0, 'road'),
        block(14, 30, -30, 30, -0.5, 0, 'road'),
        block(10, 14, 5, 30, -0.5, 0, 'road'),
        block(10, 14, -30, -28, -0.5, 0, 'road'),
        ramp(10, 14, -25, 5, -5, 0, 'n', 'stone'),
        block(-20, 0, -10, 10, 4.5, 5, 'wood'),
      ],
      climbs: [vine(0, 0, 5, -1, 0, 0)],
      nav: hints,
      springs: [VENT],
    }),
    runeSpots: [],
    eggPerches: [],
    teleporters: [{ pos: PAD_UNDER, radius: 2, pair: 1 }, { pos: PAD_STREET, radius: 2, pair: 0 }],
    hollow: null,
  },
};
const stacked: MapData = {
  ...buildMap(SPEC),
  layerVolumes: [{ layer: 'under', min: v(-30, -6, -30), max: v(30, -2, 30) }],
};

describe('stacked floors (D-AI-020)', () => {
  const nav = navFor(stacked);
  const nodes = stacked.nav.nodes;
  const ys = (x: number, z: number) => nodes.filter((n) => n.x === x && n.z === z).map((n) => n.y).sort((a, b) => b - a);
  const nodeAt = (p: Vec3) => nav.nearest(p);
  const cost = { ...NAV.cost, dashJump: Infinity };

  it('seeds a node on every floor under a waypoint, tagged with its layer', () => {
    expect(ys(-9, -3)).toEqual([5, 0, -5]);
    expect(ys(21, -3)).toEqual([0, -5]);
    const tags = (x: number, z: number) => nodes.map((n, i) => [n, i] as const).filter(([n]) => n.x === x && n.z === z).map(([, i]) => nav.layer(i));
    expect(tags(-9, -3)).toEqual(['street', 'street', 'under']);
  });

  it('picks a node on the point\'s own floor, wherever it stands', () => {
    for (const n of nodes) {
      const q = nav.node(nav.nearest(v(n.x + 0.7, n.y, n.z + 0.7)));
      expect(Math.abs(q.y - n.y), `${n.x},${n.y},${n.z}`).toBeLessThanOrEqual(NAV.floorDy);
    }
  });

  it('takes the stair between under and street, by the nodes up the long ramp', () => {
    for (const [from, to] of [[v(21, -5, -21), v(21, 0, 21)], [v(21, 0, 21), v(21, -5, -21)]] as const) {
      const r = nav.route(nodeAt(from), nodeAt(to), cost);
      expect(r).not.toBeNull();
      const onRamp = r!.nodes.map((i) => nav.node(i)).filter((p) => p.x > 10 && p.x < 14 && p.y > -5 && p.y < 0);
      expect(onRamp.length).toBeGreaterThan(1);
      expect(r!.nodes.slice(1).some((n, k) => nav.teleport(nav.link(r!.nodes[k]!, n)))).toBe(false);
    }
  });

  it('climbs the rope to the upper floor, at a finite cost, and drops back one way', () => {
    const r = nav.route(nodeAt(v(3, 0, -3)), nodeAt(v(-3, 5, -3)), cost);
    expect(r?.kinds).toContain('vine');
    const drops = stacked.nav.links.filter((l) => l.kind === 'drop' && nodes[l.from]!.y === 5 && nodes[l.to]!.y === 0);
    expect(drops.length).toBeGreaterThan(0);
    for (const l of drops) expect(stacked.nav.links.some((b) => b.from === l.to && b.to === l.from && b.kind !== 'vine')).toBe(false);
  });

  it('launches one way from the vent to its fixed landing', () => {
    const pad = nodeAt(VENT.pad);
    const land = nodeAt(VENT.land);
    expect(nav.node(land).y).toBe(5);
    expect(stacked.nav.links.filter((l) => l.spring === 0).map((l) => [l.from, l.to])).toEqual([[pad, land]]);
  });

  it('crosses the teleporter pair both ways, costed by the channel', () => {
    const a = nodeAt(PAD_UNDER);
    const b = nodeAt(PAD_STREET);
    expect(nav.node(a).y).toBe(-5);
    for (const [from, to] of [[a, b], [b, a]] as const) {
      const r = nav.route(from, to, cost);
      expect(r?.nodes).toEqual([from, to]);
      expect(nav.teleport(nav.link(from, to))).toBe(true);
    }
  });
});

// D-AI-020: drops need a way down. A whole street slab at 0 roofs a chamber floored at −5 with no way in; a wall too
// tall to mantle stands on the street over it (the street top under the wall is no floor, and the chamber floor under
// it was the highest surface in reach: a drop through the slab), and a launch vent leads out of the chamber, one way.
const SEALED: MapSpec = {
  ...SPEC,
  centre: {
    ...part({
      prims: [
        block(-20, 20, -20, 20, -6, -5, 'stone'),
        block(-30, 30, -30, 30, -0.5, 0, 'road'),
        block(-2, 2, -10, 10, 0, 6, 'stone'),
      ],
      nav: hints,
      springs: [{ pad: v(-10, -5, 10), radius: 1.5, land: v(-15, 0, 15), apexY: 3 }],
    }),
    runeSpots: [],
    eggPerches: [],
    hollow: null,
  },
};

describe('drops need a way down (D-AI-020)', () => {
  it('drops nowhere through a slab, so a space under it with only a way out keeps no node', () => {
    const map = buildMap(SEALED);
    expect(map.nav.nodes.filter((n) => n.y < 0)).toEqual([]);
    const nav = navFor(map);
    const r = nav.route(nav.nearest(v(-9, 0, 0)), nav.nearest(v(9, 0, 0)), { ...NAV.cost, dashJump: Infinity });
    expect(r, 'round the wall').not.toBeNull();
  });

  it('on the ring: no node in the sealed deep lines, and every updraft lets off down an open column', () => {
    const map = loadRing();
    const { nodes, links } = map.nav;
    expect(nodes.filter((p) => layerAt(map, p) === 'deep')).toEqual([]);
    const index = indexPrims(map.prims);
    // A station is in the air: no surface where it is.
    const air = (p: Vec3) => !surfacesAt(index, p.x, p.z).some((y) => Math.abs(y - p.y) < 0.01);
    const lets = links.filter((l) => l.kind === 'drop' && air(nodes[l.from]!));
    expect(lets.length).toBeGreaterThan(0);
    const blind = lets.filter((l) => {
      const f = nodes[l.from]!;
      return !columnClear(index, f.x, f.z, nodes[l.to]!.y + REACH.step, f.y);
    });
    expect(blind.map((l) => [nodes[l.from], nodes[l.to]])).toEqual([]);
  });
});

describe('every camp, shop, pad and objective has a node at its own height (13.2)', () => {
  for (const [name, load] of [['rework', loadRework], ['ring', loadRing], ['stacked', () => stacked]] as const) {
    it(name, () => {
      const map = load();
      const nav = navFor(map);
      const spots: [string, Vec3][] = [
        ...map.thickets.map((t, i) => [`camp ${i}`, t.pos] as [string, Vec3]),
        ...map.shops.map((s, i) => [`shop ${i}`, s.pos] as [string, Vec3]),
        ...(map.teleporters ?? []).map((t, i) => [`teleporter ${i}`, t.pos] as [string, Vec3]),
        ...(map.springs ?? []).map((s, i) => [`vent ${i}`, s.pad] as [string, Vec3]),
        ...map.structures.map((s, i) => [`${s.type} ${i}`, s.pos] as [string, Vec3]),
        ...map.runeSpots.map((r, i) => [`rune ${i}`, r.pos] as [string, Vec3]),
        ...map.eggPerches.map((e, i) => [`egg perch ${i}`, e.pos] as [string, Vec3]),
      ];
      const off = spots.filter(([, p]) => {
        const q = nav.node(nav.nearest(p));
        // Within 2 m of its height (13.2), and no further across than a merged node can be.
        return Math.abs(q.y - p.y) > 2 || Math.hypot(q.x - p.x, q.z - p.z) > GRAPH.mergeDist;
      }).map(([n]) => n);
      expect(off).toEqual([]);
    });
  }
});
