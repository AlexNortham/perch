/**
 * Minimap and big map (GDD §12.5): one canvas painter, north-up with east at the left so Dawn's base is at the
 * bottom. Enemies follow the map-visibility bits (mapSeenBy), last-seen enemy heroes fade as ghosts, pings pulse.
 */
import { ViewFlag } from '../../sim/core/contracts';
import type { LaneId, MapData, PickupType, PlayerTeam, SimView, Vec3 } from '../../sim/core/contracts';
import { makeLine, pointOnLine, segmentCount } from '../../sim/core/updrafts';
import type { Line } from '../../sim/core/updrafts';
import { TICK_RATE } from '../../sim/data/core';
import { UPDRAFT_CLAIM } from '../../sim/data/world';
import { loadMap } from '../../sim/world/map';
import type { AppActions } from '../app/contracts';
import { ALLY_TEAL, ENEMY_RED, LANE_COLOURS, NEUTRAL_COLOUR, TEAM_COLOURS } from '../app/palette';
import { BIG_MAP_MIN_PX, CAMP_TIER_STYLE, hex, MAP_ASPECT, MAP_LAYER_STYLE, MAP_STYLE, PING_CSS, PING_S, TEAM_CSS } from './constants';
import { layerFloors, minimapLayer } from './minimap-layers';
import { layerAt } from '../../sim/world/map/layers';
import { el } from './dom';
import { drawGlyph, drawRuin, MINION_COLOUR, drawStructure, pickupGlyph, shopGlyph, structureKind } from './mapglyphs';
import { createGhosts, laneName, mapPoint, mapVisible, mapWorld, startLane } from './model';
import type { PingMark } from './world';

/** The zone under the minimap: the lane the local bird is on, else the map's own name. */
export function zoneName(view: SimView): string {
  const me = view.entities.find((e) => e.id === view.localHero);
  const map = mapOf(view.map);
  if (!me) return map.name;
  let best: { id: LaneId; d: number } | null = null;
  for (const lane of map.lanes) {
    for (let i = 1; i < lane.path.length; i++) {
      const a = lane.path[i - 1];
      const b = lane.path[i];
      if (!a || !b) continue;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((me.pos.x - a.x) * abx + (me.pos.z - a.z) * abz) / Math.max(NEAR_ZERO, abx * abx + abz * abz)));
      const d = Math.hypot(me.pos.x - (a.x + abx * t), me.pos.z - (a.z + abz * t)) - lane.halfWidth;
      if (!best || d < best.d) best = { id: lane.id, d };
    }
  }
  return best && best.d <= ZONE_LANE_MARGIN_M ? laneName(best.id) : map.name;
}
const ZONE_LANE_MARGIN_M = 12;
const NEAR_ZERO = 1e-6;

/** How much of a respawn wait is left, 1 just after the spot emptied down to 0 when it returns; `total` is the longest wait seen. */
export const timerFraction = (remainingTicks: number, totalTicks: number): number =>
  totalTicks <= 0 ? 0 : Math.max(0, Math.min(1, remainingTicks / totalTicks));

/** Entities worth a mark on the map: Nests are neutral clutter and stay off it (gap audit 2 #9). */
export const mapMarks = (entities: SimView['entities']): SimView['entities'] => entities.filter((e) => !(e.kind === 'structure' && e.structure?.type === 'nest'));

/** Tower anchors with no live structure at their spot: destroyed, so the map keeps a broken icon there. */
export function ruinedAnchors(anchors: MapData['structures'], entities: SimView['entities']): MapData['structures'] {
  const live = entities.filter((e) => e.kind === 'structure' && e.hp > 0);
  return anchors.filter((a) => !live.some((e) => e.type === a.type && e.team === a.team && Math.abs(e.pos.x - a.pos.x) < RUIN_MATCH_M && Math.abs(e.pos.z - a.pos.z) < RUIN_MATCH_M));
}
const RUIN_MATCH_M = 2;

/** Damage flash for a tower: restarts when health drops, then fades over `ticks`. Returns the flash end tick and its strength. */
export function towerFlash(prevHp: number | undefined, hp: number, until: number, tick: number, ticks: number): { until: number; alpha: number } {
  const end = prevHp !== undefined && hp < prevHp ? tick + ticks : until;
  return { until: end, alpha: Math.max(0, Math.min(1, (end - tick) / ticks)) };
}

/** Each flock's runs of a cable's stretches (D-SYS-018) as arc ranges, for the map to draw how far each lane is pushed. */
export function ownedRuns(owners: readonly (PlayerTeam | null)[], length: number): { team: PlayerTeam; from: number; to: number }[] {
  const runs: { team: PlayerTeam; from: number; to: number }[] = [];
  for (let k = 0; k < owners.length;) {
    const team = owners[k] ?? null;
    let j = k;
    while (j + 1 < owners.length && owners[j + 1] === team) j++;
    if (team) runs.push({ team, from: k * UPDRAFT_CLAIM.segmentM, to: Math.min(length, (j + 1) * UPDRAFT_CLAIM.segmentM) });
    k = j + 1;
  }
  return runs;
}

/** Where a flock's run of stretches ends at another's or no one's (not at the cable's ends): the lane's fronts, once each. */
export function ownedFronts(runs: readonly { from: number; to: number }[], length: number): number[] {
  const out: number[] = [];
  for (const r of runs) {
    if (r.from > 0 && !out.includes(r.from)) out.push(r.from);
    if (r.to < length && !out.includes(r.to)) out.push(r.to);
  }
  return out;
}

interface MapXY {
  readonly x: number;
  readonly y: number;
}

/**
 * What a map draws for one cable's ownership (D-SYS-018): each flock's runs as map-space polylines in its colour, and
 * the fronts where they end. `project` maps world to map pixels (mapPoint).
 */
export function cableMarks(owners: readonly (PlayerTeam | null)[], line: Line, project: (p: Vec3) => MapXY): { runs: { css: string; pts: MapXY[] }[]; fronts: (MapXY & { readonly across: MapXY })[] } {
  const p = { x: 0, y: 0, z: 0 };
  const t = { x: 0, y: 0, z: 0 };
  const at = (s: number): MapXY => {
    pointOnLine(line, s, p, t);
    return project(p);
  };
  const runs = ownedRuns(owners, line.length);
  return {
    runs: runs.map((r) => ({
      css: TEAM_CSS[r.team],
      pts: [at(r.from), ...line.points.filter((_, j) => (line.cum[j] ?? 0) > r.from && (line.cum[j] ?? 0) < r.to).map(project), at(r.to)],
    })),
    fronts: ownedFronts(runs, line.length).map((s) => {
      // The unit direction across the lane on the map, for the front's bar.
      const a = at(s - 1);
      const b = at(s + 1);
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { ...at(s), across: { x: -(b.y - a.y) / l, y: (b.x - a.x) / l } };
    }),
  };
}

/** A camp is up when its respawn tick is unset or passed (`campAt`: next spawn tick, null while up). */
export const campUp = (at: number | null | undefined, tick: number): boolean => at === null || at === undefined || at <= tick;

export interface MapView {
  readonly canvas: HTMLCanvasElement;
  draw(view: SimView, pings: readonly PingMark[]): void;
  reset(): void;
}

const maps = new Map<string, MapData>();
const mapOf = (id: SimView['map']): MapData => {
  let m = maps.get(id);
  if (!m) maps.set(id, (m = loadMap(id)));
  return m;
};
const cables = new Map<string, Line[]>();
const cablesOf = (m: MapData): Line[] => {
  let c = cables.get(m.id);
  if (!c) cables.set(m.id, (c = m.updrafts.map((u) => makeLine(u.points))));
  return c;
};

/** `size` returns the current pixel size, so the big map can follow the window. */
export function createMapView(parent: HTMLElement, cls: string, size: () => { width: number; height: number }, actions: AppActions): MapView {
  const canvas = el(cls, 'canvas', parent);
  const ghosts = createGhosts();
  const ctx = canvas.getContext('2d');
  let lastView: SimView | null = null;
  const waits = new Map<string, number>();
  const towers = new Map<number, { hp: number; until: number }>();

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (!lastView) return;
    const r = canvas.getBoundingClientRect();
    const b = mapOf(lastView.map).bounds;
    const pos = mapWorld(((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height, b, canvas.width, canvas.height);
    actions.submit({ ping: { kind: 'goHere', pos, target: null } });
  });

  return {
    canvas,
    reset: () => {
      ghosts.reset();
      waits.clear();
      towers.clear();
    },
    draw(view, pings) {
      lastView = view;
      if (!ctx) return;
      const { width, height } = size();
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const me = view.heroes.find((h) => h.id === view.localHero);
      const team: PlayerTeam = me?.team ?? 'dawn';
      const map = mapOf(view.map);
      const b = map.bounds;
      const k = width / MAP_ASPECT.width;
      const P = (p: { x: number; y: number; z: number }) => mapPoint(p, b, width, height);
      // Which of the three views to draw (D-UI-050): the layer the local bird stands in.
      const layer = minimapLayer(map, view.entities.find((e) => e.id === view.localHero)?.pos);
      ctx.clearRect(0, 0, width, height);
      // The ground as an ellipse inside the frame: the maps are round or lens-shaped, not square (D-LEVEL-017).
      ctx.fillStyle = MAP_STYLE.street;
      ctx.beginPath();
      ctx.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Building footprints as dark blocks over the lighter streets.
      ctx.fillStyle = MAP_STYLE.block;
      for (const bd of map.buildings ?? []) {
        const f = bd.footprint;
        const q = P(f.centre);
        const sx = (f.size.x / (b.max.x - b.min.x)) * width;
        const sz = (f.size.z / (b.max.z - b.min.z)) * height;
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(-f.yaw);
        ctx.fillRect(-sx / 2, -sz / 2, sx, sz);
        ctx.restore();
      }
      ctx.lineCap = 'round';
      // The local bird's assigned lane glows white under its colour for the match's first seconds (D-ARCH-035).
      const glow = startLane(view);
      for (const lane of map.lanes) {
        const width0 = Math.max(2, lane.halfWidth * 2 * (width / (b.max.x - b.min.x)));
        const stroke = (style: string, alpha: number, w: number): void => {
          ctx.strokeStyle = style;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = w;
          ctx.beginPath();
          lane.path.forEach((p, i) => {
            const q = P(p);
            if (i === 0) ctx.moveTo(q.x, q.y);
            else ctx.lineTo(q.x, q.y);
          });
          ctx.stroke();
        };
        if (lane.id === glow) stroke('#ffffff', MAP_STYLE.laneGlowAlpha, width0 + MAP_STYLE.laneGlow * k);
        stroke(hex(LANE_COLOURS[lane.id]), lane.id === glow ? 1 : MAP_STYLE.laneAlpha, width0);
      }
      ctx.globalAlpha = 1;
      // Who owns each lane's cable (D-SYS-018): each flock's stretches down the lane in its colour over a dark edge, and a
      // white marker at each front, so how far each lane is pushed reads at a glance, as on the reference's map.
      const lines = cablesOf(map);
      ctx.lineCap = 'butt';
      view.objectives.updrafts?.forEach((owners, i) => {
        const line = lines[i];
        const lane = map.lanes.find((l) => l.id === map.updrafts[i]?.lane);
        if (!line || !lane || owners.length !== segmentCount(line.length)) return;
        const w = Math.max(MAP_STYLE.cableMin * k, lane.halfWidth * 2 * (width / (b.max.x - b.min.x)) * MAP_STYLE.cableShare);
        const marks = cableMarks(owners, line, P);
        for (const run of marks.runs) {
          ctx.beginPath();
          run.pts.forEach((q, j) => (j === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
          ctx.strokeStyle = MAP_STYLE.cableEdge;
          ctx.lineWidth = w + MAP_STYLE.cableEdgeWidth * k * 2;
          ctx.stroke();
          ctx.strokeStyle = run.css;
          ctx.lineWidth = w;
          ctx.stroke();
        }
        // Each front: a white bar across the lane over a dark edge.
        const half = w / 2 + MAP_STYLE.cableEdgeWidth * k * 2;
        for (const q of marks.fronts) {
          ctx.beginPath();
          ctx.moveTo(q.x - q.across.x * half, q.y - q.across.y * half);
          ctx.lineTo(q.x + q.across.x * half, q.y + q.across.y * half);
          ctx.strokeStyle = MAP_STYLE.cableEdge;
          ctx.lineWidth = (MAP_STYLE.frontWidth + MAP_STYLE.cableEdgeWidth * 2) * k;
          ctx.stroke();
          ctx.strokeStyle = MAP_STYLE.front;
          ctx.lineWidth = MAP_STYLE.frontWidth * k;
          ctx.stroke();
        }
      });
      if (layer !== 'street') {
        // Underground view: veil the surface to a grey ghost, then draw this layer's floors over it.
        ctx.globalAlpha = 1 - MAP_LAYER_STYLE.surfaceAlpha;
        ctx.fillStyle = MAP_LAYER_STYLE.backdrop[layer];
        ctx.beginPath();
        ctx.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = MAP_LAYER_STYLE.floor[layer];
        for (const f of layerFloors(map, layer)) {
          const q = P(f.centre);
          if (f.shape === 'cylinder') {
            ctx.beginPath();
            ctx.arc(q.x, q.y, (f.radius / (b.max.x - b.min.x)) * width, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(-f.yaw);
          const sx = (f.size.x / (b.max.x - b.min.x)) * width;
          const sz = (f.size.z / (b.max.z - b.min.z)) * height;
          ctx.fillRect(-sx / 2, -sz / 2, sx, sz);
          ctx.restore();
        }
      }
      ctx.lineCap = 'round';
      const dot = (p: { x: number; y: number; z: number }, r: number, fill: string, ring?: string, alpha = 1): void => {
        const q = P(p);
        ctx.globalAlpha = alpha * (layerAt(map, p) === layer ? 1 : MAP_LAYER_STYLE.otherLayerAlpha);
        ctx.beginPath();
        ctx.arc(q.x, q.y, r * k, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        if (ring) {
          ctx.lineWidth = MAP_STYLE.ring * k;
          ctx.strokeStyle = ring;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };
      const teamCss = (t: string): string => (t === 'dawn' || t === 'dusk' ? hex(TEAM_COLOURS[t].primary) : hex(NEUTRAL_COLOUR));
      // Shops (own flock's Roost and stalls, the neutral Den) and Updraft stations, under the units.
      for (const shop of map.shops) {
        if (shop.neutral !== true && shop.team !== team) continue;
        const q = P(shop.pos);
        drawGlyph(ctx, shopGlyph(shop), q.x, q.y, MAP_STYLE.glyph * k * (shop.kind === 'roost' ? MAP_STYLE.roost : 1));
      }
      for (const ud of map.updrafts)
        for (const st of ud.stations) {
          const q = P(st);
          drawGlyph(ctx, 'station', q.x, q.y, MAP_STYLE.glyph * k);
        }
      for (const a of ruinedAnchors(map.structures, view.entities)) {
        const kind = structureKind(a.type);
        const q = P(a.pos);
        if (kind) drawRuin(ctx, kind, q.x, q.y, (kind === 'patron' ? MAP_STYLE.patronR : MAP_STYLE.towerR) * k);
      }
      // Lane fledglings of both flocks, always shown (D-UI-009): big flock-colour pips with a dark rim, one batched path per flock (cheap with hundreds).
      for (const side of ['dawn', 'dusk'] as const) {
        ctx.beginPath();
        for (const e of view.entities) {
          if (e.kind !== 'unit' || e.team !== side || e.type === 'roc') continue;
          const q = P(e.pos);
          ctx.moveTo(q.x + MAP_STYLE.minion * k, q.y);
          ctx.arc(q.x, q.y, MAP_STYLE.minion * k, 0, Math.PI * 2);
        }
        // Rim first, fill over it: only a wave's outline gets a rim, so an overlapping cluster reads as one bright blob.
        ctx.lineWidth = MAP_STYLE.minionRim * k * 2;
        ctx.strokeStyle = '#05070a';
        ctx.stroke();
        ctx.fillStyle = MINION_COLOUR[side];
        ctx.fill();
      }
      for (const e of mapMarks(view.entities)) {
        if (!mapVisible(e, team) && e.kind !== 'structure') continue;
        const ring = e.team === team ? hex(ALLY_TEAL) : e.team === 'neutral' ? undefined : hex(ENEMY_RED);
        switch (e.kind) {
          case 'structure': {
            const kind = structureKind(e.type);
            if (!kind || e.hp <= 0) break;
            const q = P(e.pos);
            const prev = towers.get(e.id);
            const f = towerFlash(prev?.hp, e.hp, prev?.until ?? 0, view.tick, MAP_STYLE.towerFlashTicks);
            towers.set(e.id, { hp: e.hp, until: f.until });
            drawStructure(ctx, kind, q.x, q.y, (kind === 'patron' ? MAP_STYLE.patronR : MAP_STYLE.towerR) * k, {
              colour: teamCss(e.team),
              frac: e.maxHp > 0 ? e.hp / e.maxHp : 1,
              flash: f.alpha,
              ward: e.structure?.broodWard === true,
            });
            break;
          }
          case 'hero':
            if ((e.flags & ViewFlag.Dead) === 0) dot(e.pos, e.id === view.localHero ? MAP_STYLE.me : MAP_STYLE.hero, teamCss(e.team), ring);
            break;
          case 'unit':
            if (e.team === 'neutral' || e.type === 'roc') dot(e.pos, e.type === 'roc' ? MAP_STYLE.roc : MAP_STYLE.unit, teamCss(e.team));
            break;
          case 'pickup':
            {
              const g = pickupGlyph(e.type as PickupType);
              if (g) {
                const q = P(e.pos);
                drawGlyph(ctx, g, q.x, q.y, MAP_STYLE.glyph * k);
              }
            }
            break;
          default:
            break;
        }
      }
      // Rune and Thicket camps: a small marker with a ring that empties as the spot's respawn nears (no numbers).
      const timer = (key: string, pos: { x: number; y: number; z: number }, at: number | null | undefined, colour: string): void => {
        const q = P(pos);
        const r = MAP_STYLE.camp * k;
        const left = at === null || at === undefined ? 0 : at - view.tick;
        if (left > 0) waits.set(key, Math.max(waits.get(key) ?? 0, left));
        ctx.fillStyle = colour;
        ctx.globalAlpha = left > 0 ? MAP_STYLE.campWaitAlpha : 1;
        ctx.fillRect(q.x - r / 2, q.y - r / 2, r, r);
        ctx.globalAlpha = 1;
        if (left <= 0) return;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = MAP_STYLE.ring * k;
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, -Math.PI / 2, -Math.PI / 2 + timerFraction(left, waits.get(key) ?? 0) * Math.PI * 2);
        ctx.stroke();
      };
      map.runeSpots.forEach((spot, i) => timer(`r${i}`, spot.pos, view.objectives.runeAt?.[i], MAP_STYLE.runeColour));
      // Thicket camps: tier by shape, size, colour and pips; up = solid, cleared = hollow with a ring timer.
      map.thickets.forEach((camp, i) => {
        const st = CAMP_TIER_STYLE[camp.tier];
        const at = view.objectives.campAt?.[i];
        const left = campUp(at, view.tick) ? 0 : (at ?? 0) - view.tick;
        const key = `c${i}`;
        if (left > 0) waits.set(key, Math.max(waits.get(key) ?? 0, left));
        const q = P(camp.pos);
        const r = st.r * k;
        ctx.beginPath();
        if (st.shape === 'circle') ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        else if (st.shape === 'diamond') {
          ctx.moveTo(q.x, q.y - r * MAP_STYLE.diamond);
          ctx.lineTo(q.x + r * MAP_STYLE.diamond, q.y);
          ctx.lineTo(q.x, q.y + r * MAP_STYLE.diamond);
          ctx.lineTo(q.x - r * MAP_STYLE.diamond, q.y);
          ctx.closePath();
        } else ctx.rect(q.x - r, q.y - r, r * 2, r * 2);
        ctx.fillStyle = '#0b0e13';
        ctx.fill();
        if (left > 0) {
          ctx.strokeStyle = st.colour;
          ctx.globalAlpha = MAP_STYLE.campWaitAlpha + MAP_STYLE.campWaitAlpha;
          ctx.lineWidth = MAP_STYLE.ring * k;
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#fff';
          ctx.beginPath();
          ctx.arc(q.x, q.y, r * MAP_STYLE.campRing, -Math.PI / 2, -Math.PI / 2 + timerFraction(left, waits.get(key) ?? 0) * Math.PI * 2);
          ctx.stroke();
          if (width >= BIG_MAP_MIN_PX) {
            ctx.font = `bold ${MAP_STYLE.timerFont * k}px system-ui`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fff';
            ctx.fillText(String(Math.ceil(left / TICK_RATE)), q.x, q.y + r * MAP_STYLE.campRing + MAP_STYLE.timerFont * k);
          }
        } else {
          ctx.fillStyle = st.colour;
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = MAP_STYLE.ring * k * MAP_STYLE.campOutline;
          ctx.stroke();
          ctx.fillStyle = '#0b0e13';
          for (let n = 0; n < st.pips; n++) {
            ctx.beginPath();
            ctx.arc(q.x + (n - (st.pips - 1) / 2) * r * MAP_STYLE.pipGap, q.y, r * MAP_STYLE.pip, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
      for (const g of ghosts.update(view, team)) dot(g.pos, MAP_STYLE.ghost, hex(ENEMY_RED), '#000', g.alpha * MAP_STYLE.ghostAlpha);
      // Camera cone: the local hero's facing (yaw 0 faces +z, north).
      const meEnt = view.entities.find((e) => e.id === view.localHero);
      if (meEnt) {
        const q = P(meEnt.pos);
        const reach = MAP_STYLE.coneReach * k;
        const half = Math.PI / MAP_STYLE.coneHalfDivisor;
        // Forward is (sin yaw, cos yaw) in (x, z); on the map x is mirrored and z is up.
        const a = Math.atan2(-Math.cos(meEnt.yaw), -Math.sin(meEnt.yaw));
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.arc(q.x, q.y, reach, a - half, a + half);
        ctx.closePath();
        ctx.fill();
      }
      for (const p of pings) {
        const age = (view.seconds - p.at) / PING_S;
        if (age < 0 || age > 1) continue;
        const q = P(p.pos);
        ctx.strokeStyle = PING_CSS[p.kind];
        ctx.lineWidth = 2 * k;
        ctx.globalAlpha = 1 - age;
        ctx.beginPath();
        ctx.arc(q.x, q.y, (MAP_STYLE.pingBase + ((age * MAP_STYLE.pingWave) % MAP_STYLE.pingWrap) * MAP_STYLE.pingGrow) * k, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    },
  };
}
