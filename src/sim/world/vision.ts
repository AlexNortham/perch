/**
 * The shared visibility service (GDD §11.1, §5.9; D-ARCH-009): writes every entity's `seenBy` in the world phase.
 *
 * A flock always sees its own entities. It sees an enemy or neutral one within 20 m of one of its fledglings, 30 m of
 * one of its structures, or in the line of sight of one of its living heroes out to VISION.hero (150 m), or while it is
 * revealed; a hero's sight puts it on the minimap only within VISION.heroMap (65 m), as in the reference (D-ARCH-040).
 * An invisible one is seen only within 8 m of an eye or inside a true-sight holder's radius. Revealing it adds a map icon.
 *
 * Heroes are evaluated every tick; other entities every VISION.staggerTicks ticks (by id), so their bits lag by at
 * most 0.1 s, and neutral creatures every VISION.neutralStaggerTicks (0.25 s, the ARCHITECTURE §11 limit). Line-of-sight
 * raycasts run only when no cheaper eye sees the entity.
 *
 * Stage 4 (GDD §§6.8, 7.15): a hero within 3 m of a Lookout puts what it sees on the minimap to 100 m; ivy curtains
 * (`blocks: 'sight'` prims) block a hero's line of sight both ways unless the viewer is within 3 m of the curtain; a hero
 * hidden in a Hide is seen by enemies only while exposed (2 s after hostility), revealed, under true sight, or with an
 * enemy hero in the same Hide.
 * Structures, neutral world objects (Nests, Feeders, pickups) and sleeping creatures are always visible, like the map
 * itself; awake creatures and the Roc follow the ordinary rule.
 */
import { LAYERS_SOLID, SeenBy } from '../core/contracts';
import type { Entity, EntityId, AreaEntity, HeroEntity, PlayerTeam, SimContext } from '../core/contracts';
import { INTERACTABLES, VISION } from '../data/world';
import type { Hides } from './hides';
import { frameOf } from './neutral';
import type { BoxFrame } from './neutral';
import * as dmath from '../core/dmath';

const TEAMS = ['dawn', 'dusk'] as const;
const HERO2 = VISION.hero * VISION.hero;
const HERO_MAP2 = VISION.heroMap * VISION.heroMap;
/** What a flock's eyes make of an entity: unseen, seen in the world only (a hero beyond heroMap), or on the map too. */
const UNSEEN = 0;
const WORLD_ONLY = 1;
const ON_MAP = 2;
type Sight = typeof UNSEEN | typeof WORLD_ONLY | typeof ON_MAP;
const LOOKOUT2 = INTERACTABLES.lookout.sight ** 2;
const NEAR_LOOKOUT2 = INTERACTABLES.lookout.radiusM ** 2;
const IVY_NEAR2 = INTERACTABLES.ivy.ignoreWithinM ** 2;
const INVISIBLE2 = VISION.invisible * VISION.invisible;
const EPS = 1e-6;

/** An ivy curtain: its box frame and bounding radius. */
interface Curtain extends BoxFrame {
  readonly r: number;
}

/** The segment's parameter range inside the slabs tested so far. */
const span = { t0: 0, t1: 1 };

/** Narrow `span` to the part of p + t·d (t in [0, 1]) with |coordinate| ≤ h; false once it is empty. */
function slab(p: number, d: number, h: number): boolean {
  if (Math.abs(d) < EPS) return p >= -h && p <= h;
  let ta = (-h - p) / d;
  let tb = (h - p) / d;
  if (ta > tb) {
    const s = ta;
    ta = tb;
    tb = s;
  }
  span.t0 = Math.max(span.t0, ta);
  span.t1 = Math.min(span.t1, tb);
  return span.t0 <= span.t1;
}

/** Does the segment from (ax, ay, az) to (bx, by, bz) cross the box? Slab test in the box's frame. */
function crosses(c: Curtain, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  const ox = ax - c.cx;
  const oz = az - c.cz;
  const dx = bx - ax;
  const dz = bz - az;
  span.t0 = 0;
  span.t1 = 1;
  return slab(ox * c.cos - oz * c.sin, dx * c.cos - dz * c.sin, c.hx) && slab(ay - c.cy, by - ay, c.hy) &&
    slab(ox * c.sin + oz * c.cos, dx * c.sin + dz * c.cos, c.hz);
}

/** Squared distance from a point to the box. */
function boxDist2(c: Curtain, x: number, y: number, z: number): number {
  const ox = x - c.cx;
  const oz = z - c.cz;
  const lx = Math.max(0, Math.abs(ox * c.cos - oz * c.sin) - c.hx);
  const ly = Math.max(0, Math.abs(y - c.cy) - c.hy);
  const lz = Math.max(0, Math.abs(ox * c.sin + oz * c.cos) - c.hz);
  return lx * lx + ly * ly + lz * lz;
}

/** A hero's eye height: its head centre. */
const eyeHeight = (ctx: SimContext, h: HeroEntity): number => ctx.heroes[h.hero.heroId].def.body.head.centre.up;

/** Height above `pos` that sight and attacks aim at: the middle of the body. */
export function aimHeight(ctx: SimContext, e: Entity): number {
  switch (e.kind) {
    case 'hero':
      return eyeHeight(ctx, e) / 2;
    case 'unit':
      return e.unit.height / 2;
    case 'structure':
      return e.structure.body.height / 2;
    default:
      return 0;
  }
}

/** One flock's eyes this tick, in flat arrays reused every tick. */
interface Eyes {
  /** Fledglings and structures: position and squared sight radius. */
  n: number;
  readonly x: number[];
  readonly y: number[];
  readonly z: number[];
  readonly r2: number[];
  /** Those eyes' indices by grid cell (EYE_CELL), and the cells filled this tick. */
  readonly cells: Map<number, number[]>;
  readonly used: number[][];
  /** Living heroes: eye point (head) and id. */
  hn: number;
  readonly hx: number[];
  readonly hy: number[];
  readonly hz: number[];
  readonly feetY: number[];
  /** Squared sight radius (VISION.hero), and the squared radius within which what it sees goes on the minimap. */
  readonly hr2: number[];
  readonly mr2: number[];
  /** True-sight holders. */
  tn: number;
  readonly tx: number[];
  readonly ty: number[];
  readonly tz: number[];
  readonly tr2: number[];
}

const eyes = (): Eyes => ({ n: 0, x: [], y: [], z: [], r2: [], cells: new Map(), used: [], hn: 0, hx: [], hy: [], hz: [], mr2: [],
  feetY: [], hr2: [], tn: 0, tx: [], ty: [], tz: [], tr2: [] });

/**
 * Fledgling and structure eyes sit on a grid of this cell, at least the widest eye radius, so an entity is tested only
 * against the eyes in the 3 × 3 cells around it: the same answer, without scanning every fledgling of a flock for each
 * entity (that scan grew with the wave sizes and was most of the objectives budget, D-ARCH-037).
 */
const EYE_CELL = Math.max(VISION.fledgling, VISION.structure);
/** Cell coordinates are clamped so the packed key stays a small integer (as in core/spatial.ts). */
const EYE_CELL_LIMIT = 0x3fff;
const EYE_KEY_STRIDE = 0x8000;
const eyeCell = (v: number): number => Math.max(-EYE_CELL_LIMIT, Math.min(EYE_CELL_LIMIT, Math.floor(v / EYE_CELL)));
const eyeKey = (cx: number, cz: number): number => (cx + EYE_CELL_LIMIT) * EYE_KEY_STRIDE + (cz + EYE_CELL_LIMIT);

export function createVision(ctx: SimContext, hides: Hides | null = null): { update(): void } {
  const byTeam: Record<PlayerTeam, Eyes> = { dawn: eyes(), dusk: eyes() };
  const from = { x: 0, y: 0, z: 0 };
  const dir = { x: 0, y: 0, z: 0 };
  const lookouts = (ctx.map.interactables ?? []).filter((a) => a.kind === 'lookout').map((a) => a.pos);
  const curtains: Curtain[] = ctx.map.prims.flatMap((p) => p.blocks === 'sight' && p.shape !== 'cylinder' && p.solid
    ? [{ ...frameOf(p), r: dmath.hypot(p.size.x, p.size.y, p.size.z) / 2 }] : []);
  const enemies: HeroEntity[] = [];

  /** An ivy curtain between the eye and the point, unless the eye is within 3 m of it. */
  const ivy = (x: number, y: number, z: number, px: number, py: number, pz: number, d: number): boolean => {
    const mx = (x + px) / 2;
    const my = (y + py) / 2;
    const mz = (z + pz) / 2;
    for (const c of curtains) {
      const reach = d / 2 + c.r;
      if (dist2(c.cx, c.cy, c.cz, mx, my, mz) > reach * reach || boxDist2(c, x, y, z) <= IVY_NEAR2) continue;
      if (crosses(c, x, y, z, px, py, pz)) return true;
    }
    return false;
  };

  const prox = (team: PlayerTeam, x: number, y: number, z: number, r: number): void => {
    const E = byTeam[team];
    const i = E.n++;
    E.x[i] = x;
    E.y[i] = y;
    E.z[i] = z;
    E.r2[i] = r * r;
    const k = eyeKey(eyeCell(x), eyeCell(z));
    let list = E.cells.get(k);
    if (!list) E.cells.set(k, (list = []));
    if (list.length === 0) E.used.push(list);
    list.push(i);
  };

  const gather = (): void => {
    for (const t of TEAMS) {
      const E = byTeam[t];
      E.n = 0;
      E.hn = 0;
      E.tn = 0;
      for (const list of E.used) list.length = 0;
      E.used.length = 0;
    }
    for (const h of ctx.store.list('hero')) {
      if (h.health.dead) continue;
      const E = byTeam[h.team];
      const i = E.hn++;
      E.hx[i] = h.pos.x;
      E.hy[i] = h.pos.y + eyeHeight(ctx, h);
      E.hz[i] = h.pos.z;
      E.feetY[i] = h.pos.y;
      E.hr2[i] = HERO2;
      E.mr2[i] = HERO_MAP2;
      // At a Lookout what the hero sees goes on the minimap out to the Lookout's sight.
      for (const l of lookouts) if (dist2(l.x, l.y, l.z, h.pos.x, h.pos.y, h.pos.z) <= NEAR_LOOKOUT2) E.mr2[i] = Math.max(HERO_MAP2, LOOKOUT2);
      if (h.stats.conditions.has('trueSight')) {
        const k = E.tn++;
        E.tx[k] = h.pos.x;
        E.ty[k] = h.pos.y;
        E.tz[k] = h.pos.z;
        E.tr2[k] = (h.stats.final.trueSightRadius || VISION.trueSight) ** 2;
      }
    }
    for (const u of ctx.store.list('unit')) {
      if (u.team !== 'neutral' && (u.unit.type === 'scrapper' || u.unit.type === 'slinger' || u.unit.type === 'mender')) {
        prox(u.team, u.pos.x, u.pos.y, u.pos.z, VISION.fledgling);
      }
    }
    for (const s of ctx.store.list('structure')) {
      if (s.team !== 'neutral') prox(s.team, s.pos.x, s.pos.y, s.pos.z, VISION.structure);
    }
  };

  /** Nothing solid between the eye and the point (the target's own collider aside). */
  const clear = (x: number, y: number, z: number, px: number, py: number, pz: number, target: EntityId): boolean => {
    const dx = px - x;
    const dy = py - y;
    const dz = pz - z;
    const d = dmath.hypot(dx, dy, dz);
    if (d < EPS) return true;
    from.x = x;
    from.y = y;
    from.z = z;
    dir.x = dx / d;
    dir.y = dy / d;
    dir.z = dz / d;
    return ctx.physics.raycast(from, dir, d, LAYERS_SOLID, target) === null && (curtains.length === 0 || !ivy(x, y, z, px, py, pz, d));
  };

  // Fog Bank has a resolved radius (sphere or upright cylinder). Compare each eye to the same volume as its subject.
  const fogs: AreaEntity[] = [];
  const aroundTarget: AreaEntity[] = [];
  const inFog = (a: AreaEntity, x: number, y: number, z: number): boolean => {
    const d = a.area.dimensions;
    if (d?.kind === 'sphere') return dist2(x, y, z, a.pos.x, a.pos.y, a.pos.z) <= d.radius ** 2;
    return d?.kind === 'cylinder' && Math.abs(y - a.pos.y) <= d.half &&
      (x - a.pos.x) ** 2 + (z - a.pos.z) ** 2 <= d.radius ** 2;
  };
  const outsideFog = (x: number, y: number, z: number): boolean =>
    aroundTarget.some((fog) => !inFog(fog, x, y, z));

  const sees = (E: Eyes, e: Entity, invisible: boolean, revealed: boolean, far: boolean): Sight => {
    if (invisible || aroundTarget.length > 0) return seesConcealed(E, e, invisible, revealed) ? ON_MAP : UNSEEN;
    if (revealed) return ON_MAP;
    const { x, y, z } = e.pos;
    // Only the 3 × 3 eye cells around the entity can hold an eye within reach (EYE_CELL ≥ every eye's radius).
    const cx = eyeCell(x);
    const cz = eyeCell(z);
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gz = cz - 1; gz <= cz + 1; gz++) {
        const list = E.cells.get(eyeKey(gx, gz));
        if (!list) continue;
        for (const i of list) if (dist2(E.x[i], E.y[i], E.z[i], x, y, z) <= E.r2[i]!) return ON_MAP;
      }
    }
    // Heroes in minimap range first, so a near eye puts the entity on the map before a far one settles for the world.
    const py = y + aimHeight(ctx, e);
    for (let i = 0; i < E.hn; i++) {
      const hx = E.hx[i]!, hy = E.hy[i]!, hz = E.hz[i]!;
      if (dist2(hx, hy, hz, x, py, z) <= E.mr2[i]! && clear(hx, hy, hz, x, py, z, e.id)) return ON_MAP;
    }
    for (let i = 0; far && i < E.hn; i++) {
      const hx = E.hx[i]!, hy = E.hy[i]!, hz = E.hz[i]!;
      const d2 = dist2(hx, hy, hz, x, py, z);
      if (d2 > E.mr2[i]! && d2 <= E.hr2[i]! && clear(hx, hy, hz, x, py, z, e.id)) return WORLD_ONLY;
    }
    return UNSEEN;
  };

  /** An invisible entity, or one with eyes in a Fog Bank: short sights only, all of them on the map too. */
  const seesConcealed = (E: Eyes, e: Entity, invisible: boolean, revealed: boolean): boolean => {
    const { x, y, z } = e.pos;
    for (let i = 0; i < E.tn; i++) {
      if (dist2(E.tx[i], E.ty[i], E.tz[i], x, y, z) <= E.tr2[i]!) return true;
    }
    for (let i = 0; i < E.n; i++) {
      const hidden = invisible || (aroundTarget.length > 0 && outsideFog(E.x[i]!, E.y[i]!, E.z[i]!));
      if (dist2(E.x[i], E.y[i], E.z[i], x, y, z) <= (hidden ? INVISIBLE2 : E.r2[i]!)) return true;
    }
    const py = y + aimHeight(ctx, e);
    for (let i = 0; i < E.hn; i++) {
      const hx = E.hx[i] as number;
      const hy = E.hy[i] as number;
      const hz = E.hz[i] as number;
      const hidden = invisible || (aroundTarget.length > 0 && outsideFog(hx, E.feetY[i]!, hz));
      if (hidden) {
        if (dist2(hx, hy, hz, x, y, z) <= INVISIBLE2) return true;
      } else if (revealed || (dist2(hx, hy, hz, x, py, z) <= E.hr2[i]! && clear(hx, hy, hz, x, py, z, e.id))) return true;
    }
    return false;
  };

  const targetTeam = (id: EntityId | null): PlayerTeam | null => {
    const h = id === null ? undefined : ctx.store.getKind(id, 'hero');
    return h && !h.health.dead ? h.team : null;
  };

  /** A hero hidden in Hide `room`: seen only under true sight or by an enemy hero standing in the same Hide. */
  const seesHidden = (E: Eyes, team: PlayerTeam, e: HeroEntity, room: number): boolean => {
    for (let i = 0; i < E.tn; i++) {
      if (dist2(E.tx[i], E.ty[i], E.tz[i], e.pos.x, e.pos.y, e.pos.z) <= E.tr2[i]!) return true;
    }
    for (const h of enemies) if (h.team === team && hides!.presentIn(h) === room) return true;
    return false;
  };

  return {
    update() {
      gather();
      fogs.length = 0;
      for (const a of ctx.store.list('area')) if (a.area.concealsAlliesOutside) fogs.push(a);
      const tick = ctx.clock.tick;
      enemies.length = 0;
      for (const h of ctx.store.list('hero')) if (!h.health.dead) enemies.push(h);
      for (const e of ctx.store.all()) {
        if (e.kind !== 'hero' && (e.id + tick) % (e.team === 'neutral' ? VISION.neutralStaggerTicks : VISION.staggerTicks) !== 0) continue;
        // Neutral world objects, sleeping creatures and every structure are always visible, like the map itself (towers
        // stand in plain sight in the reference, D-ARCH-040).
        if (e.kind === 'structure' || (e.team === 'neutral' && (e.kind !== 'unit' || e.unit.asleep))) {
          e.seenBy = SeenBy.all;
          continue;
        }
        const cond = 'stats' in e ? e.stats.conditions : null;
        aroundTarget.length = 0;
        if (e.kind === 'hero' || e.kind === 'unit') for (const a of fogs) {
          if (a.team === e.team && inFog(a, e.pos.x, e.pos.y, e.pos.z)) aroundTarget.push(a);
        }
        const revealed = cond?.has('revealed') ?? false;
        const invisible = cond?.has('invisible') ?? false;
        let bits = e.team === 'neutral' ? 0 : SeenBy[e.team];
        const room = e.kind === 'hero' && hides && !revealed && !hides.exposed(e.id) ? hides.hiddenIn(e.id) : -1;
        // A creature attacking a hero sees it from within reach (thickets; the Roc in its open Hollow): that flock sees it.
        const biting = e.kind === 'unit' && e.team === 'neutral' && e.unit.attacking && !invisible ? targetTeam(e.unit.target) : null;
        // Long-range (world-only) line of sight: units at every check, heroes every VISION.staggerTicks; projectiles and areas
        // get the minimap-range sight only.
        const far = e.kind === 'unit' || (e.kind === 'hero' && (e.id + tick) % VISION.staggerTicks === 0);
        let worldOnly = 0;
        for (const t of TEAMS) {
          if (t === e.team) continue;
          const sight = t === biting ? ON_MAP : room >= 0 ? (seesHidden(byTeam[t], t, e as HeroEntity, room) ? ON_MAP : UNSEEN)
            : sees(byTeam[t], e, invisible, revealed, far);
          if (sight !== UNSEEN) bits |= SeenBy[t];
          // Between a hero's far checks, its last world-only sight holds (at most 0.1 s, ARCHITECTURE §11).
          if (sight === WORLD_ONLY || (sight === UNSEEN && !far && ((e.worldOnlySeenBy ?? 0) & SeenBy[t]) !== 0)) {
            bits |= SeenBy[t];
            worldOnly |= SeenBy[t];
          }
        }
        e.seenBy = bits;
        if (worldOnly || e.worldOnlySeenBy) e.worldOnlySeenBy = worldOnly;
        if (revealed || e.mapOnlySeenBy) e.mapOnlySeenBy = revealed ? SeenBy.all & ~bits : 0;
      }
    },
  };
}

function dist2(ax: number | undefined, ay: number | undefined, az: number | undefined, bx: number, by: number, bz: number): number {
  const dx = (ax as number) - bx;
  const dy = (ay as number) - by;
  const dz = (az as number) - bz;
  return dx * dx + dy * dy + dz * dz;
}
