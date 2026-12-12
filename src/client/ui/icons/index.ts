/* eslint-disable @typescript-eslint/no-magic-numbers -- pictogram geometry is drawing data */
/**
 * PERCH's own pictograms (D-EP-002, gap audit 2 #7, N11): small generated SVG icons for every item and ability.
 * A glyph says what the thing is (an item's category, an ability's targeting), a hue and a corner mark taken from a
 * hash of its id tell one from another. No external art; the output is a plain string for `innerHTML`.
 */
import type { AbilityDef, ItemDef } from '../../../sim/core/contracts';

const SIZE = 32;
const HUES = 72;
const HUE_STEP = 5;
const MARKS = 4;
const CORNERS = 4;
const STRIPES = 3;
const FNV_PRIME = 16_777_619;
const FNV_BASIS = 2_166_136_261;

/** Small stable hash of an id (FNV-1a), for the icon's variants. */
export function iconHash(id: string): number {
  let h = FNV_BASIS;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), FNV_PRIME) >>> 0;
  return h;
}

const GLYPHS = {
  /** A claw: three curved strokes. */
  talon: '<path d="M9 24 Q10 12 18 7 M14 25 Q15 14 22 10 M19 26 Q20 17 26 14" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>',
  /** A feather: a leaf shape with a quill. */
  plumage: '<path d="M8 25 Q8 9 24 7 Q24 21 8 25 Z" fill="#fff"/><path d="M8 25 L22 10" stroke="#222" stroke-width="1.4"/>',
  /** A note with a sound arc. */
  song: '<circle cx="13" cy="22" r="3.4" fill="#fff"/><path d="M16.4 22 V8 L24 10" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  /** Self cast: a ring around a dot. */
  self: '<circle cx="16" cy="16" r="7" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="16" cy="16" r="2.2" fill="#fff"/>',
  /** Direction: an arrow. */
  direction: '<path d="M6 16 H23 M17 9 L25 16 L17 23" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  /** Point: crosshair on the ground. */
  point: '<circle cx="16" cy="16" r="7" fill="none" stroke="#fff" stroke-width="2"/><path d="M16 5 V11 M16 21 V27 M5 16 H11 M21 16 H27" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  /** Unit: a bird silhouette-ish target with a pip over it. */
  unit: '<path d="M7 22 Q16 6 25 22 Z" fill="#fff"/><circle cx="16" cy="8" r="2.6" fill="#fff"/>',
} as const;

export type GlyphName = keyof typeof GLYPHS;

const markShape = (n: number, x: number, y: number): string => {
  switch (n % MARKS) {
    case 0:
      return `<circle cx="${x}" cy="${y}" r="2.6" fill="#ffe27a"/>`;
    case 1:
      return `<path d="M${x} ${y - 3} L${x + 3} ${y} L${x} ${y + 3} L${x - 3} ${y} Z" fill="#ffe27a"/>`;
    case 2:
      return `<path d="M${x - 3} ${y + 2.5} L${x} ${y - 3} L${x + 3} ${y + 2.5} Z" fill="#ffe27a"/>`;
    default:
      return `<rect x="${x - 3}" y="${y - 1.2}" width="6" height="2.4" fill="#ffe27a"/>`;
  }
};

/** Builds one icon: a hue-tinted tile, the glyph, a corner mark and 1 to 3 stripes along the bottom. */
function build(glyph: GlyphName, id: string, hueBase: number): string {
  const h = iconHash(id);
  const hue = (hueBase + (h % HUES) * HUE_STEP) % 360;
  const corner = Math.floor(h / HUES) % CORNERS;
  const mark = Math.floor(h / (HUES * CORNERS)) % MARKS;
  const stripes = (Math.floor(h / (HUES * CORNERS * MARKS)) % STRIPES) + 1;
  const mx = corner % 2 === 0 ? 5 : SIZE - 5;
  const my = corner < 2 ? 5 : SIZE - 11;
  const bars = Array.from({ length: stripes }, (_, i) => `<rect x="${6 + i * 7}" y="${SIZE - 5}" width="5" height="2" rx="1" fill="#fff" opacity=".85"/>`).join('');
  return `<svg class="pu-icon" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}" aria-hidden="true"><rect width="${SIZE}" height="${SIZE}" rx="6" fill="hsl(${hue} 55% 34%)"/>${GLYPHS[glyph]}${markShape(mark, mx, my)}${bars}</svg>`;
}

const CATEGORY_HUE = { talon: 20, plumage: 130, song: 265 } as const;

/** An item's pictogram: its category's glyph on a tile of its own colour. */
export const itemIcon = (def: Pick<ItemDef, 'id' | 'category'>): string => build(def.category, `item:${def.id}`, CATEGORY_HUE[def.category]);

const TARGET_HUE = { self: 195, direction: 45, point: 95, unit: 330 } as const;

/** An ability's pictogram: its targeting's glyph on a tile of its own colour. */
export const abilityIcon = (def: Pick<AbilityDef, 'id' | 'targeting'>): string => build(def.targeting, `ability:${def.id}`, TARGET_HUE[def.targeting]);
