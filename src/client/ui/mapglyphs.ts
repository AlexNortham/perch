/* eslint-disable @typescript-eslint/no-magic-numbers -- glyph geometry is drawing data */
/**
 * PERCH's own map glyphs (D-EP-002): one small drawing per kind of thing on the minimap and full map, and the legend
 * that names them. Pickups and shops each get their own shape and colour, and none looks like a Thicket camp mark
 * (camps are tier shapes with pips, see CAMP_TIER_STYLE).
 */
import type { PickupType } from '../../sim/core/contracts';
import type { ShopAnchor } from '../../sim/core/contracts/map';
import { TEAM_COLOURS } from '../app/palette';
import { CAMP_TIER_STYLE, hex } from './constants';
import { el } from './dom';

export type GlyphId = 'berry' | 'rune' | 'keepsake' | 'egg' | 'ember' | 'roost' | 'stall' | 'den' | 'station' | 'camp1' | 'camp2' | 'camp3' | 'hawk' | 'heron' | 'warden' | 'shrine' | 'patron' | 'ruin' | 'ward' | 'minion';

/** The legend, in reading order. */
export const LEGEND: readonly { readonly id: GlyphId; readonly label: string }[] = [
  { id: 'hawk', label: 'Sentinel Hawk' },
  { id: 'heron', label: 'Stilt Heron' },
  { id: 'warden', label: 'Nest Warden' },
  { id: 'shrine', label: 'Roost Shrine' },
  { id: 'patron', label: 'Patron' },
  { id: 'ruin', label: 'Destroyed' },
  { id: 'ward', label: 'Warded (cannot be hurt)' },
  { id: 'minion', label: 'Fledgling (either flock)' },
  { id: 'camp1', label: 'Camp, tier 1' },
  { id: 'camp2', label: 'Camp, tier 2' },
  { id: 'camp3', label: 'Camp, tier 3' },
  { id: 'berry', label: 'Berry bush' },
  { id: 'rune', label: 'Feather rune' },
  { id: 'keepsake', label: 'Keepsake' },
  { id: 'egg', label: 'Egg' },
  { id: 'ember', label: 'Ember' },
  { id: 'roost', label: 'Home Roost' },
  { id: 'stall', label: 'Magpie stall' },
  { id: 'den', label: 'Magpie Den' },
  { id: 'station', label: 'Updraft station' },
];

/** Which glyph a pickup gets; pods, Seed sprigs and crumbs are noise on a map and get none. */
export const pickupGlyph = (type: PickupType): GlyphId | null =>
  type === 'berry' ? 'berry' : type === 'rune' ? 'rune' : type === 'keepsake' ? 'keepsake' : type === 'egg' ? 'egg' : type === 'ember' ? 'ember' : null;

export const shopGlyph = (s: Pick<ShopAnchor, 'kind' | 'neutral'>): GlyphId => (s.neutral === true ? 'den' : s.kind === 'roost' ? 'roost' : 'stall');

const TAU = Math.PI * 2;

export type StructureKind = 'hawk' | 'heron' | 'warden' | 'shrine' | 'patron';
export const structureKind = (t: string): StructureKind | null => (t === 'hawk' || t === 'heron' || t === 'warden' || t === 'shrine' || t === 'patron' ? t : null);

/** One silhouette per structure tier: Hawk triangle, Heron tall diamond, Warden shield, Shrine disc, Patron crown star. */
function structurePath(ctx: CanvasRenderingContext2D, kind: StructureKind, x: number, y: number, r: number): void {
  const pts: [number, number][] =
    kind === 'hawk'
      ? [[0, -1.1], [1.05, 0.8], [-1.05, 0.8]]
      : kind === 'heron'
        ? [[0, -1.25], [0.75, 0], [0, 1.25], [-0.75, 0]]
        : kind === 'warden'
          ? [[-1, -0.9], [1, -0.9], [1, 0.2], [0, 1.1], [-1, 0.2]]
          : kind === 'patron'
            ? Array.from({ length: 12 }, (_, i): [number, number] => [Math.sin((i * TAU) / 12) * (i % 2 === 0 ? 1.15 : 0.7), -Math.cos((i * TAU) / 12) * (i % 2 === 0 ? 1.15 : 0.7)])
            : [];
  ctx.beginPath();
  if (pts.length === 0) ctx.arc(x, y, r * 0.95, 0, TAU);
  else pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(x + px * r, y + py * r) : ctx.lineTo(x + px * r, y + py * r)));
  ctx.closePath();
}

/** A dark tint of a #rrggbb colour (never black): the empty part of a drained tower keeps its flock's hue. */
export const darkTint = (css: string): string => {
  const n = parseInt(css.slice(1), 16);
  const ch = (shift: number): number => Math.round(((n >> shift) & 0xff) * 0.3 + 14);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

/** Lane fledgling pip colours: bright amber (Dawn) and violet (Dusk), whatever the flock's own hue. */
export const MINION_COLOUR = { dawn: '#ffb81f', dusk: '#b46cff' } as const;

export interface StructureStyle {
  readonly colour: string;
  /** Health left, 0 to 1: the colour fill drains from the top down. */
  readonly frac: number;
  /** White flash over the icon, 0 to 1 (just took damage). */
  readonly flash?: number;
  /** Ward: cannot be hurt right now. */
  readonly ward?: boolean;
}

/** A tower on the map: dark body, flock-colour fill that drains with health, thick dark outline, optional flash and Ward ring. */
export function drawStructure(ctx: CanvasRenderingContext2D, kind: StructureKind, x: number, y: number, r: number, st: StructureStyle): void {
  structurePath(ctx, kind, x, y, r);
  ctx.fillStyle = darkTint(st.colour);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = st.colour;
  const top = y + r * 1.3 - Math.max(0, Math.min(1, st.frac)) * r * 2.6;
  ctx.fillRect(x - r * 1.4, top, r * 2.8, r * 2.8);
  if ((st.flash ?? 0) > 0) {
    ctx.globalAlpha = st.flash ?? 0;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
  }
  ctx.restore();
  structurePath(ctx, kind, x, y, r);
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, r * 0.3);
  ctx.strokeStyle = '#05070a';
  ctx.stroke();
  // The flock-colour rim on top of the dark one: identity stays clear however drained the tower is.
  ctx.lineWidth = Math.max(1, r * 0.17);
  ctx.strokeStyle = st.colour;
  ctx.stroke();
  if (kind === 'shrine') {
    ctx.fillStyle = '#05070a';
    ctx.fillRect(x - r * 0.12, y - r * 0.5, r * 0.24, r);
    ctx.fillRect(x - r * 0.5, y - r * 0.12, r, r * 0.24);
  }
  if (st.ward === true) {
    ctx.beginPath();
    ctx.arc(x, y, r * 1.45, 0, TAU);
    ctx.lineWidth = Math.max(1.5, r * 0.22);
    ctx.strokeStyle = '#7fe3ff';
    ctx.stroke();
  }
}

/** A destroyed tower: its silhouette greyed and cracked by a red X, left on the map. */
export function drawRuin(ctx: CanvasRenderingContext2D, kind: StructureKind, x: number, y: number, r: number): void {
  structurePath(ctx, kind, x, y, r);
  ctx.fillStyle = '#4a4f57';
  ctx.globalAlpha = 0.75;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, r * 0.25);
  ctx.strokeStyle = '#1a1d22';
  ctx.stroke();
  const d = r * 0.8;
  ctx.beginPath();
  ctx.moveTo(x - d, y - d);
  ctx.lineTo(x + d, y + d);
  ctx.moveTo(x + d, y - d);
  ctx.lineTo(x - d, y + d);
  ctx.lineCap = 'butt';
  ctx.lineWidth = Math.max(2.5, r * 0.5);
  ctx.strokeStyle = '#05070a';
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, r * 0.3);
  ctx.strokeStyle = '#ff4d4d';
  ctx.stroke();
  ctx.lineCap = 'round';
}

/** A lane fledgling pip in a flock colour with a dark rim; the caller batches a flock's pips into one path. */
export const MINION_LEGEND_R = 0.5;

/** Draws glyph `id` centred on x, y, about `r` px from the centre to the edge. */
export function drawGlyph(ctx: CanvasRenderingContext2D, id: GlyphId, x: number, y: number, r: number): void {
  const sk = structureKind(id);
  if (sk) return drawStructure(ctx, sk, x, y, r, { colour: hex(TEAM_COLOURS.dawn.primary), frac: id === 'patron' ? 1 : 0.7 });
  if (id === 'ruin') return drawRuin(ctx, 'hawk', x, y, r);
  if (id === 'ward') return drawStructure(ctx, 'warden', x, y, r * 0.7, { colour: hex(TEAM_COLOURS.dawn.primary), frac: 1, ward: true });
  if (id === 'minion') {
    ctx.beginPath();
    ctx.arc(x, y, r * MINION_LEGEND_R * 2, 0, TAU);
    ctx.fillStyle = MINION_COLOUR.dawn;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.15);
    ctx.strokeStyle = '#05070a';
    ctx.stroke();
    return;
  }
  const edge = '#0b0e13';
  ctx.lineWidth = Math.max(1, r * 0.22);
  ctx.strokeStyle = edge;
  ctx.beginPath();
  switch (id) {
    case 'berry': {
      ctx.arc(x, y + r * 0.1, r * 0.8, 0, TAU);
      ctx.fillStyle = '#e0364f';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + r * 0.2, y - r * 0.8, r * 0.38, 0, TAU);
      ctx.fillStyle = '#5ccf55';
      ctx.fill();
      break;
    }
    case 'rune': {
      // A violet feather: a leaf shape with a quill line.
      ctx.moveTo(x - r, y + r);
      ctx.quadraticCurveTo(x - r, y - r, x + r, y - r);
      ctx.quadraticCurveTo(x + r, y + r, x - r, y + r);
      ctx.fillStyle = '#b48cff';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - r * 0.9, y + r * 0.9);
      ctx.lineTo(x + r * 0.6, y - r * 0.6);
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      break;
    }
    case 'keepsake': {
      // A gold four-point star.
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const rr = i % 2 === 0 ? r * 1.1 : r * 0.4;
        if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffd24a';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'egg': {
      ctx.ellipse(x, y, r * 0.7, r * 0.95, 0, 0, TAU);
      ctx.fillStyle = '#fff4cf';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'ember': {
      ctx.moveTo(x, y - r * 1.1);
      ctx.quadraticCurveTo(x + r * 1.1, y + r * 0.2, x, y + r);
      ctx.quadraticCurveTo(x - r * 1.1, y + r * 0.2, x, y - r * 1.1);
      ctx.fillStyle = '#ff8a3d';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'roost': {
      // A house: square with a roof.
      ctx.moveTo(x - r, y + r);
      ctx.lineTo(x - r, y - r * 0.2);
      ctx.lineTo(x, y - r * 1.1);
      ctx.lineTo(x + r, y - r * 0.2);
      ctx.lineTo(x + r, y + r);
      ctx.closePath();
      ctx.fillStyle = '#f2f2f2';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'stall': {
      // A coin bag: a gold disc with a tied neck.
      ctx.arc(x, y + r * 0.15, r * 0.85, 0, TAU);
      ctx.fillStyle = '#e3b341';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = edge;
      ctx.fillRect(x - r * 0.3, y - r * 0.95, r * 0.6, r * 0.35);
      break;
    }
    case 'den': {
      // The Den: a magenta hexagon with a gold core.
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        if (i === 0) ctx.moveTo(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1);
        else ctx.lineTo(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1);
      }
      ctx.closePath();
      ctx.fillStyle = '#d04fd0';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.4, 0, TAU);
      ctx.fillStyle = '#ffd24a';
      ctx.fill();
      break;
    }
    case 'station': {
      // An upward double chevron in cyan over the dark edge, so it reads on a flock-coloured cable (D-SYS-018).
      const w = Math.max(1.5, r * 0.4);
      ctx.moveTo(x - r * 0.8, y + r * 0.2);
      ctx.lineTo(x, y - r * 0.6);
      ctx.lineTo(x + r * 0.8, y + r * 0.2);
      ctx.moveTo(x - r * 0.8, y + r);
      ctx.lineTo(x, y + r * 0.2);
      ctx.lineTo(x + r * 0.8, y + r);
      ctx.lineWidth = w + Math.max(1, r * 0.22) * 2;
      ctx.stroke();
      ctx.strokeStyle = '#4fd8ff';
      ctx.lineWidth = w;
      ctx.stroke();
      break;
    }
    case 'camp1':
    case 'camp2':
    case 'camp3': {
      const st = CAMP_TIER_STYLE[id === 'camp1' ? 1 : id === 'camp2' ? 2 : 3];
      const cr = (r * st.r) / CAMP_TIER_STYLE[3].r;
      if (st.shape === 'circle') ctx.arc(x, y, cr, 0, TAU);
      else if (st.shape === 'diamond') {
        ctx.moveTo(x, y - cr * 1.2);
        ctx.lineTo(x + cr * 1.2, y);
        ctx.lineTo(x, y + cr * 1.2);
        ctx.lineTo(x - cr * 1.2, y);
        ctx.closePath();
      } else ctx.rect(x - cr, y - cr, cr * 2, cr * 2);
      ctx.fillStyle = st.colour;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.fillStyle = edge;
      for (let n = 0; n < st.pips; n++) {
        ctx.beginPath();
        ctx.arc(x + (n - (st.pips - 1) / 2) * cr * 0.55, y, cr * 0.22, 0, TAU);
        ctx.fill();
      }
      break;
    }
  }
}

const LEGEND_PX = 26;

/** The full map's key: each glyph drawn small next to its name. */
export function mapLegend(): HTMLElement {
  const box = el('pu-maplegend', 'div');
  box.setAttribute('aria-label', 'Map key');
  for (const item of LEGEND) {
    const row = el('row', 'div', box);
    const c = el('', 'canvas', row);
    c.width = LEGEND_PX;
    c.height = LEGEND_PX;
    const ctx = c.getContext('2d');
    if (ctx) drawGlyph(ctx, item.id, LEGEND_PX / 2, LEGEND_PX / 2, LEGEND_PX * 0.36);
    el('', 'span', row, item.label);
  }
  return box;
}
