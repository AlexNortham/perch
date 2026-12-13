/**
 * World health bars (the reference's overhead bars, in PERCH's own look): compact flock-coloured bars over fledglings,
 * neutral ones over Thicket creatures, a larger one over the Roc, and over every other hero a bar with its shield, a
 * level badge and its name in the friend-or-foe colour. Drawn after the scene as one screen-space instanced layer:
 * every quad samples one atlas (a white cell for the bars, digits, the birds' names), so the layer is one draw call.
 * Only what the local flock can see (fog of war), never the local bird (the HUD shows it), nothing behind the camera
 * or off screen, fading out with distance.
 */
import { CanvasTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3 } from 'three';
import type { Camera, WebGLRenderer } from 'three';
import { ViewFlag } from '../../sim/core/contracts';
import type { EntityView, PlayerTeam } from '../../sim/core/contracts';
import { canSee } from '../../sim/core/vision';
import { HEROES } from '../../sim/heroes/registry';
import type { Frame } from '../app/contracts';
import { interpolate } from '../app/loop';
import { ALLY_TEAL, ENEMY_RED, NEUTRAL_COLOUR, TEAM_COLOURS } from '../app/palette';
import { BARS } from './constants';

export type BarKind = 'unit' | 'creature' | 'roc' | 'hero';

/** One bar this frame. Health and shield are shares of the bar; x, y are screen px from the top left. */
export interface Bar {
  kind: BarKind;
  x: number;
  y: number;
  hp: number;
  shield: number;
  colour: number;
  alpha: number;
  /** Heroes only (0 and '' otherwise). */
  level: number;
  name: string;
  nameColour: number;
}

const FLEDGLINGS: ReadonlySet<string> = new Set(['scrapper', 'slinger', 'mender']);

/** What sort of bar an entity gets, or null for none (structures have their HUD bars; summons and pickups none). */
export function barKind(e: EntityView): BarKind | null {
  if (e.kind === 'hero') return 'hero';
  if (e.kind !== 'unit') return null;
  if (e.type === 'roc') return 'roc';
  if (e.team === 'neutral') return 'creature';
  return FLEDGLINGS.has(e.type) ? 'unit' : null;
}

const view = new Vector3();
const blank = (): Bar => ({ kind: 'unit', x: 0, y: 0, hp: 0, shield: 0, colour: 0, alpha: 0, level: 0, name: '', nameColour: 0 });

/**
 * The bars to draw this frame, written into `out` (grown as needed, reused across frames); returns how many. The
 * camera must be up to date (matrixWorldInverse, projectionMatrix).
 */
export function planBars(frame: Frame, camera: Camera, width: number, height: number, out: Bar[], reveal = false): number {
  const v = frame.curr;
  const localId = v.localHero;
  const local: PlayerTeam = v.heroes.find((h) => h.id === localId)?.team ?? 'dawn';
  let n = 0;
  for (const e of v.entities) {
    const kind = barKind(e);
    if (!kind || e.id === localId || (e.flags & ViewFlag.Dead) !== 0 || !(e.hp > 0) || !(e.maxHp > 0)) continue;
    if (!reveal && e.team !== local && !canSee(local, e)) continue;
    const s = BARS[kind];
    const p = interpolate(frame, e).pos;
    const lift = 'perRadius' in s ? e.radius * s.perRadius : s.lift;
    view.set(p.x, p.y + lift, p.z).applyMatrix4(camera.matrixWorldInverse);
    const d = view.length();
    // In front of the camera, and not faded out.
    if (view.z >= 0 || d >= s.fadeTo) continue;
    view.applyMatrix4(camera.projectionMatrix);
    if (Math.abs(view.x) > BARS.margin || Math.abs(view.y) > BARS.margin) continue;
    const bar = out[n] ?? blank();
    out[n++] = bar;
    const total = Math.max(e.maxHp, e.hp + e.shield);
    bar.kind = kind;
    bar.x = ((view.x + 1) / 2) * width;
    bar.y = ((1 - view.y) / 2) * height;
    bar.hp = e.hp / total;
    bar.shield = e.shield / total;
    bar.alpha = 1 - Math.min(1, Math.max(0, (d - s.fadeFrom) / (s.fadeTo - s.fadeFrom)));
    bar.colour = e.team === 'neutral' ? NEUTRAL_COLOUR : TEAM_COLOURS[e.team].primary;
    bar.level = 0;
    bar.name = '';
    bar.nameColour = 0;
    if (kind === 'hero') {
      bar.level = v.heroes.find((h) => h.id === e.id)?.level ?? 0;
      bar.name = e.type in HEROES ? HEROES[e.type as keyof typeof HEROES].def.name : '';
      bar.nameColour = e.team === local ? ALLY_TEAL : ENEMY_RED;
    }
  }
  return n;
}

const VERTEX = /* glsl */ `
attribute vec4 aUv;
attribute vec4 aTint;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vUv = mix(aUv.xy, aUv.zw, uv);
  vTint = aTint;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vec4 t = texture2D(map, vUv);
  gl_FragColor = vec4(vTint.rgb * t.rgb, vTint.a * t.a);
}
`;

/** A cell of the atlas: uv rect (u0, v0, u1, v1) and its size in atlas px. */
interface Cell { readonly uv: readonly [number, number, number, number]; readonly w: number; readonly h: number }

/** The atlas: a white cell, the digits and every bird's name, white with a dark outline (tinted per quad). */
function makeAtlas(): { texture: CanvasTexture; white: Cell; digits: Cell[]; names: Map<string, Cell> } {
  const A = BARS.atlas;
  const canvas = document.createElement('canvas');
  canvas.width = A.width;
  canvas.height = A.height;
  const g = canvas.getContext('2d');
  const cell = (x: number, y: number, w: number, h: number): Cell => ({ uv: [x / A.width, 1 - (y + h) / A.height, (x + w) / A.width, 1 - y / A.height], w, h });
  const white = cell(1, 1, A.white - 2, A.white - 2);
  const digits: Cell[] = [];
  const names = new Map<string, Cell>();
  if (g) {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, A.white, A.white);
    g.font = `800 ${A.font}px system-ui, sans-serif`;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = A.outline;
    g.strokeStyle = 'rgba(8,10,20,0.9)';
    const write = (text: string, x: number, y: number): void => {
      g.strokeText(text, x, y + A.cellH / 2);
      g.fillText(text, x, y + A.cellH / 2);
    };
    let x = A.white + A.pad;
    for (let d = 0; d < DIGITS; d++) {
      write(String(d), x + A.outline / 2, 0);
      digits.push(cell(x, 0, A.cellW, A.cellH));
      x += A.cellW;
    }
    let y = A.cellH;
    x = 0;
    for (const def of Object.values(HEROES).map((h) => h.def)) {
      const w = Math.ceil(g.measureText(def.name).width) + A.outline * 2;
      if (x + w > A.width) {
        x = 0;
        y += A.cellH;
      }
      write(def.name, x + A.outline, y);
      names.set(def.name, cell(x, y, w, A.cellH));
      x += w + A.pad;
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return { texture, white, digits, names };
}

const SRGB_MAX = 255;
const DIGITS = 10;
/** x, y, z, w per instance: the uv rect and the tint. */
const VEC4 = 4;
const WHITE = 0xffffff;
const BYTE_BITS = 8;
const LOW_BYTE = 0xff;

/** The overlay layer: plans the bars each frame and draws them in one instanced draw call over the finished frame. */
export class HealthBars {
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(0, 1, 1, 0, -1, 1);
  private readonly mesh: InstancedMesh;
  private readonly uv: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;
  private readonly atlas = makeAtlas();
  private readonly bars: Bar[] = [];
  private readonly m = new Matrix4();
  private k = 0;

  constructor() {
    const geometry = new PlaneGeometry(1, 1).translate(1 / 2, 1 / 2, 0);
    this.uv = new InstancedBufferAttribute(new Float32Array(BARS.capacity * VEC4), VEC4);
    this.tint = new InstancedBufferAttribute(new Float32Array(BARS.capacity * VEC4), VEC4);
    geometry.setAttribute('aUv', this.uv);
    geometry.setAttribute('aTint', this.tint);
    const material = new ShaderMaterial({ uniforms: { map: { value: this.atlas.texture } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false });
    this.mesh = new InstancedMesh(geometry, material, BARS.capacity);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.scene.add(this.mesh);
  }

  /** One quad: bottom-left (x, y) in px with y up, a cell of the atlas, an sRGB colour and an opacity. */
  private quad(x: number, y: number, w: number, h: number, cell: Cell, hex: number, a: number): void {
    if (this.k >= BARS.capacity || w <= 0 || a <= 0) return;
    const i = this.k++;
    this.m.makeScale(w, h, 1).setPosition(x, y, 0);
    this.mesh.setMatrixAt(i, this.m);
    this.uv.setXYZW(i, ...cell.uv);
    const c = [(hex >> (BYTE_BITS * 2)) & LOW_BYTE, (hex >> BYTE_BITS) & LOW_BYTE, hex & LOW_BYTE].map((v) => v / SRGB_MAX);
    this.tint.setXYZW(i, c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, a);
  }

  /** `reveal` (dev captures only) ignores the fog of war. */
  render(gl: WebGLRenderer, frame: Frame, camera: Camera, width: number, height: number, reveal = false): void {
    const n = planBars(frame, camera, width, height, this.bars, reveal);
    const s = height / BARS.lines;
    const { white, digits, names } = this.atlas;
    this.k = 0;
    for (let i = 0; i < n; i++) {
      const b = this.bars[i];
      if (!b) continue;
      const size = BARS[b.kind];
      const w = Math.round(size.w * s);
      const h = Math.max(2, Math.round(size.h * s));
      const x = Math.round(b.x - w / 2);
      const y = Math.round(height - b.y);
      const edge = BARS.border;
      // Backing, the empty bar, health, then shield.
      this.quad(x - edge, y - edge, w + edge * 2, h + edge * 2, white, 0, b.alpha * BARS.backing);
      this.quad(x, y, w, h, white, WHITE, b.alpha * BARS.empty);
      this.quad(x, y, Math.round(w * b.hp), h, white, b.colour, b.alpha);
      this.quad(x + Math.round(w * b.hp), y, Math.round(w * Math.min(b.shield, 1 - b.hp)), h, white, BARS.shield, b.alpha);
      if (b.kind !== 'hero') continue;
      // Level badge at the bar's left, name above it.
      const bh = Math.round(BARS.badge * s);
      const bx = x - edge - bh - Math.round(BARS.gap * s);
      const by = y + h / 2 - bh / 2;
      this.quad(bx, by, bh, bh, white, 0, b.alpha * BARS.backing);
      const text = String(b.level);
      const dw = Math.round((bh * BARS.atlas.cellW) / BARS.atlas.cellH);
      text.split('').forEach((ch, j) => {
        const cell = digits[Number(ch)];
        if (cell) this.quad(bx + bh / 2 - (dw * text.length) / 2 + j * dw, by, dw, bh, cell, WHITE, b.alpha);
      });
      const name = names.get(b.name);
      if (name) {
        const nh = Math.round(BARS.name * s * (BARS.atlas.cellH / BARS.atlas.font));
        const nw = Math.round((name.w * nh) / name.h);
        this.quad(Math.round(b.x - nw / 2), y + h + edge + Math.round(BARS.gap * s), nw, nh, name, b.nameColour, b.alpha);
      }
    }
    this.mesh.count = this.k;
    if (this.k === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.uv.needsUpdate = true;
    this.tint.needsUpdate = true;
    this.camera.right = width;
    this.camera.top = height;
    this.camera.updateProjectionMatrix();
    const auto = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.scene, this.camera);
    gl.autoClear = auto;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    this.atlas.texture.dispose();
    this.mesh.dispose();
  }
}

