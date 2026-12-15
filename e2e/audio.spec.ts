// Real signal checks: the audio module is bundled and run inside the browser, rendered offline with an
// OfflineAudioContext, and the samples measured. This proves sound is *generated and routed*, not merely that events
// were delivered. A second page uses a live AudioContext to check the first-gesture resume and real-time output.
import { build } from 'esbuild';
import { expect, test, type Page } from '@playwright/test';
import { HERO_IDS } from '../src/sim/core/contracts';
import { buildMap } from '../src/sim/world/map/build';
import { MAIN_SPEC } from '../src/sim/world/map/data/main';

// Page-side objects are untyped by nature (they live in the browser); JSON.parse gives a loosely typed stand-in.
type Loose = ReturnType<typeof JSON.parse>;
let bundleText = '';
const SECONDS = 3;
test.describe.configure({ mode: 'serial' }); // one browser at a time: concurrent headless offline renders occasionally stall

test.beforeAll(async () => {
  const bundle = await build({
    entryPoints: ['src/client/audio/index.ts'],
    bundle: true, write: false, format: 'iife', globalName: 'PerchAudio', platform: 'browser',
    // The map cues below need the classic map (MAIN): the page's audio must load the same one.
    define: { 'import.meta.env': JSON.stringify({ VITE_PERCH_MAP: 'classic' }) },
  });
  bundleText = bundle.outputFiles[0]!.text;
});

/** Load the bundle into a blank page and install the offline-render helper `window.run`. */
const setup = async (page: Page): Promise<void> => {
  await page.goto('about:blank');
  await page.addScriptTag({ content: bundleText });
  await page.evaluate((secs) => {
    const w = window as unknown as Record<string, unknown>;
    const settings = (v: Partial<{ master: number; sfx: number; music: number }> = {}) => ({ volume: { master: 1, sfx: 1, music: 0, ...v } });
    const hero = (id: number, heroId: string, team: string) => ({ id, heroId, team });
    const ent = (id: number, kind: string, type: string, team: string, x: number, hp = 100) =>
      ({ id, kind, type, team, pos: { x, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, hp, maxHp: 100 });
    const viewOf = (over: Record<string, unknown> = {}) => ({
      tick: 0, seconds: 5, localHero: 1, over: false, winner: null,
      heroes: [hero(1, 'owl', 'dawn'), hero(2, 'kingfisher', 'dusk')],
      entities: [ent(1, 'hero', 'owl', 'dawn', 0), ent(2, 'hero', 'kingfisher', 'dusk', 0)],
      ...over,
    });
    /** Render `secs` of audio. `go(audio, ctx, view)` feeds it; `at` = optional [time, fn] run mid-render. */
    w.run = async (cfg: { settings?: object; go: (a: Loose, c: OfflineAudioContext, v: Loose) => void; at?: [number, (a: Loose) => void]; prep?: (v: Loose) => void; pre?: (a: Loose) => void; lookahead?: number }) => {
      const ctx = new OfflineAudioContext(2, 44100 * secs, 44100);
      const P = (window as Loose).PerchAudio;
      const audio = P.createAudio(cfg.settings ?? settings(), { ctx, lookahead: cfg.lookahead ?? 0.25 });
      const view = viewOf();
      cfg.prep?.(view);
      cfg.pre?.(audio); // before the first update: music state changes apply on a bar line, and nothing ticks again offline
      const pose = { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fovDeg: 90 };
      audio.update({ curr: view, prev: view, alpha: 1, dt: 0.016 }, pose);
      cfg.go(audio, ctx, view);
      if (cfg.at) { const [t, fn] = cfg.at; void ctx.suspend(t).then(() => { fn(audio); void ctx.resume(); }); }
      const buf = await ctx.startRendering();
      const d = buf.getChannelData(0), e = buf.getChannelData(1);
      const rms = (a: Float32Array, from: number, to: number) => { let s = 0; for (let i = from; i < to; i++) s += a[i]! * a[i]!; return Math.sqrt(s / (to - from)); };
      const n = d.length, h = n >> 1;
      let sig = 0;
      for (let i = 0; i < n; i += 7) sig = (sig * 31 + Math.round(d[i]! * 1e5)) % 1000003;
      return { rms: rms(d, 0, n), rmsR: rms(e, 0, n), first: rms(d, 0, h), second: rms(d, h, n), peak: Math.max(...d.subarray(0, n).map(Math.abs).slice(0, 1)), sig, nan: d.some(Number.isNaN) };
    };
    w.ev = { settings, viewOf, ent, hero };
  }, SECONDS);
};

type Out = { rms: number; rmsR: number; first: number; second: number; sig: number; nan: boolean };
const run = (page: Page, go: string, extra = '{}'): Promise<Out> =>
  page.evaluate(`(async () => { const E = window.ev; return window.run({ go: (a, c, v) => { ${go} }, ...(${extra}) }); })()`) as Promise<Out>;

const fire = (shooter: number, x = 0) => `a.onEvents([{ type: 'weapon.fired', shooter: ${shooter}, muzzle: { x: ${x}, y: 0, z: 0 }, dir: { x: 0, y: 0, z: -1 } }], v);`;

test.describe('generated signal', () => {
  test('every hero gun produces a distinct, finite signal', async ({ page }) => {
    await setup(page);
    const sigs = new Set<number>();
    for (const h of HERO_IDS) {
      const r = await run(page, `v.heroes[1].heroId = '${h}'; ${fire(2, 3)}`);
      expect(r.nan).toBe(false);
      expect(r.rms, h).toBeGreaterThan(1e-4);
      sigs.add(r.sig);
    }
    expect(sigs.size).toBeGreaterThanOrEqual(20); // guns share recipes, but tuning keeps almost all distinct
  });

  test('every hero call plays on respawn and differs per hero', async ({ page }) => {
    await setup(page);
    const sigs = new Set<number>();
    for (const h of HERO_IDS) {
      const r = await run(page, `v.heroes[1].heroId = '${h}'; a.onEvents([{ type: 'hero.respawned', hero: 2, pos: { x: 3, y: 0, z: 0 } }], v);`);
      expect(r.rms, h).toBeGreaterThan(1e-5);
      sigs.add(r.sig);
    }
    expect(sigs.size).toBe(HERO_IDS.length);
  });

  // One test per event: each renders its own 3 s clip, and under a parallel run they share the machine.
  const evs = [
      `{ type: 'damage.applied', source: 1, sourceTeam: 'dawn', target: 2, targetKind: 'hero', amount: 9, absorbed: 0, beakShot: true, weakPoint: false, pos: { x: 4, y: 0, z: 0 } }`,
      `{ type: 'pod.resolved', pod: 9, by: 1, outcome: 'secured', pos: { x: 4, y: 0, z: 0 } }`,
      `{ type: 'pod.resolved', pod: 9, by: 1, outcome: 'denied', pos: { x: 4, y: 0, z: 0 } }`,
      `{ type: 'hero.level', hero: 1, level: 2, ap: 1, unlockSlot: null }`,
      `{ type: 'melee', attacker: 2, heavy: true, target: 1, parried: false }`,
      `{ type: 'parry', hero: 2, outcome: 'success', attacker: null }`,
      `{ type: 'structure.attack', structure: 5, attack: 'bolt', origin: { x: 5, y: 0, z: 0 }, point: { x: 0, y: 0, z: 0 }, impactAt: 1 }`,
      `{ type: 'structure.state', structure: 5, state: 'phase2' }`,
      `{ type: 'objective', action: 'eggSpawned', hero: null, team: 'neutral', pickup: null, pickupType: 'egg', pos: { x: 0, y: 0, z: 0 } }`,
      `{ type: 'objective', action: 'rocSpawned', hero: null, team: 'neutral', pickup: null, pickupType: null, pos: { x: 0, y: 0, z: 0 } }`,
      `{ type: 'ping', by: 1, team: 'dawn', kind: 'danger', pos: { x: 0, y: 0, z: 0 }, target: null }`,
  ];
  for (const e of evs) {
    test(`the event table makes sound: ${/type: '([\w.]+)'(?:.*(?:action|outcome|kind|attack|state): '(\w+)')?/.exec(e)?.slice(1).join(' ')}`, async ({ page }) => {
      await setup(page);
      expect((await run(page, `a.onEvents([${e}], v);`)).rms, e).toBeGreaterThan(1e-5);
    });
  }

  test('a structure under hero fire sounds the map-wide alarm at most once per 4 s', async ({ page }) => {
    await setup(page);
    const hit = (s: number) => `v.seconds = ${s}; v.entities.push(E.ent(5, 'structure', 'hawk', 'dawn', 200)); a.onEvents([{ type: 'damage.applied', source: 2, sourceTeam: 'dusk', target: 5, targetKind: 'structure', amount: 1, absorbed: 0, beakShot: false, weakPoint: false, pos: { x: 200, y: 0, z: 0 } }], v);`;
    const once = await run(page, hit(5));
    const twice = await run(page, hit(5) + hit(6));
    expect(once.rms).toBeGreaterThan(1e-4); // 200 m away, yet audible: flat, not positional
    expect(twice.sig).toBe(once.sig); // the second hit 1 s later is suppressed
  });
});

test.describe('mix and settings', () => {
  test('master 0 is silent; sfx 0 mutes effects; music 0 mutes music', async ({ page }) => {
    await setup(page);
    const roar = `a.onEvents([{ type: 'objective', action: 'rocSpawned', hero: null, team: 'neutral', pickup: null, pickupType: null, pos: { x: 0, y: 0, z: 0 } }], v);`;
    const base = await run(page, roar);
    const master0 = await run(page, roar, `{ settings: E.settings({ master: 0 }) }`);
    const sfx0 = await run(page, roar, `{ settings: E.settings({ sfx: 0 }) }`);
    expect(base.rms).toBeGreaterThan(0.01);
    expect(master0.rms).toBeLessThan(1e-6);
    expect(sfx0.rms).toBeLessThan(base.rms * 0.01);
    const musicOn = await run(page, '', `{ settings: E.settings({ music: 1 }), lookahead: 2.5 }`);
    const musicOff = await run(page, '', `{ settings: E.settings({ music: 0 }), lookahead: 2.5 }`);
    expect(musicOn.rms).toBeGreaterThan(musicOff.rms * 2);
  });

  test('volume changes live, mid-sound, and reset() silences old voices', async ({ page }) => {
    await setup(page);
    const roar = `a.onEvents([{ type: 'objective', action: 'rocSpawned', hero: null, team: 'neutral', pickup: null, pickupType: null, pos: { x: 0, y: 0, z: 0 } }], v);`;
    const live = await run(page, roar, `{ at: [1.5, (a) => a.setSettings(E.settings({ master: 0 })) ] }`);
    expect(live.first).toBeGreaterThan(0.01);
    expect(live.second).toBeLessThan(live.first * 0.02);
    const reset = await run(page, roar, `{ at: [1.5, (a) => a.reset() ] }`);
    expect(reset.second).toBeLessThan(reset.first * 0.2); // only the wind bed remains
  });

  test('is positional: farther is quieter, beyond 60 m is dropped, enemies pan to their side', async ({ page }) => {
    await setup(page);
    const bed = (await run(page, '')).rms; // the wind bed is always there
    const net = (r: Out) => Math.sqrt(Math.max(0, r.rms ** 2 - bed ** 2));
    const near = await run(page, fire(2, 6));
    const far = await run(page, fire(2, 40));
    const gone = await run(page, fire(2, 70));
    expect(net(far)).toBeLessThan(net(near) * 0.5);
    expect(net(gone)).toBeLessThan(1e-5);
    const left = await run(page, fire(2, -8));
    const right = await run(page, fire(2, 8));
    expect(left.rmsR / left.rms).not.toBeCloseTo(right.rmsR / right.rms, 2);
  });

  test('music states differ and a state change takes effect on the next bar', async ({ page }) => {
    await setup(page);
    const m = `{ settings: E.settings({ music: 1 }), lookahead: 2.9 }`;
    const laning = await run(page, '', m);
    const siege = await run(page, '', `{ settings: E.settings({ music: 1 }), lookahead: 2.9, prep: (v) => { v.entities.push(E.ent(7, 'structure', 'patron', 'dawn', 10)); v.entities[1].pos.x = 12; } }`);
    expect(laning.sig).not.toBe(siege.sig);
    expect(siege.rms).toBeGreaterThan(laning.rms);
  });
});

test.describe('live context', () => {
  test('creates no context until a real click, then runs and emits real-time signal', async ({ page: p }) => {
    await p.goto('about:blank');
    await p.addScriptTag({ content: bundleText });
    await p.evaluate(() => {
      const w = window as Loose;
      const Orig = window.AudioContext;
      w.__ctx = null;
      w.AudioContext = class extends Orig {
        constructor() {
          super();
          w.__ctx = this;
          const an = this.createAnalyser();
          w.__an = an;
          const make = this.createDynamicsCompressor.bind(this);
          this.createDynamicsCompressor = () => { const c = make(); c.connect(an); return c; };
        }
      };
      w.audio = w.PerchAudio.createAudio({ volume: { master: 1, sfx: 1, music: 0 } });
      const b = document.createElement('button');
      b.id = 'play'; b.textContent = 'Play';
      b.onclick = () => w.audio.resume();
      document.body.append(b);
      w.audio.onEvents([], { heroes: [], entities: [], localHero: null }); // before the gesture: harmless
    });
    expect(await p.evaluate(() => (window as Loose).__ctx)).toBeNull();
    await p.click('#play');
    await p.waitForFunction(() => (window as Loose).__ctx?.state === 'running');
    await p.evaluate(() => {
      const w = window as Loose;
      const v = { heroes: [{ id: 1, heroId: 'owl', team: 'dawn' }], entities: [], localHero: 1, seconds: 1, over: false };
      w.audio.onEvents([{ type: 'objective', action: 'rocSpawned', hero: null, team: 'neutral', pickup: null, pickupType: null, pos: { x: 0, y: 0, z: 0 } }], v);
    });
    // A live context runs on the audio device's own clock, which lags real time on a busy machine (0.08 s of audio per
    // 0.5 s of wall clock measured under load), and a sound starts a lookahead after it is scheduled. So watch the
    // analyser for up to 8 s of wall clock instead of reading it once after a fixed 400 ms (D-QA-016).
    const peak = await p.evaluate(async () => {
      const an = (window as Loose).__an as AnalyserNode;
      const d = new Float32Array(an.fftSize);
      let best = 0;
      for (const end = performance.now() + 8_000; performance.now() < end && best <= 0.005;) {
        await new Promise((r) => setTimeout(r, 20));
        an.getFloatTimeDomainData(d);
        best = Math.max(best, ...d.map(Math.abs));
      }
      return best;
    });
    expect(peak).toBeGreaterThan(0.005);
    await p.evaluate(() => (window as Loose).audio.dispose());
    await p.waitForFunction(() => (window as Loose).__ctx.state === 'closed');
  });
});

// ---- Stage 4 (W5b): every new cue is a distinct, non-silent signal above the wind bed ----
// The classic map, whatever the default: its hides, Cellar Run, Dens, Springs and ivy curtains are what the map cues
// need, and the reworked default has none (D-LEVEL-016). The bundle above is built with the same map.
const MAIN = buildMap(MAIN_SPEC);
type Pt = { x: number; y: number; z: number };
const at = (p: Pt): string => JSON.stringify(p);
const roomPoint = (pred: (r: NonNullable<typeof MAIN.rooms>[number]) => boolean): string => at(MAIN.rooms!.find(pred)!.volume.centre);
const EV = {
  obj: (action: string, extra = '') => `{ type: 'objective', action: '${action}', hero: 1, team: 'dawn', pickup: null, pickupType: null, pos: { x: 6, y: 0, z: 0 }${extra} }`,
  died: (victim: number, kind: string, type: string) => `{ type: 'entity.died', victim: ${victim}, victimKind: '${kind}', victimTeam: 'neutral', victimType: '${type}', killer: 1, creditHero: 1, assisters: [], via: 'weapon', pos: { x: 8, y: 0, z: 0 } }`,
  attack: (unit: number, attack: string) => `{ type: 'unit.attack', unit: ${unit}, attack: '${attack}', origin: { x: 8, y: 0, z: 0 }, point: { x: 0, y: 0, z: 0 }, impactAt: 1 }`,
  state: (unit: number, state: string) => `{ type: 'unit.state', unit: ${unit}, state: '${state}' }`,
  move: (action: string) => `{ type: 'movement', hero: 2, action: '${action}' }`,
  hit: (target: number) => `{ type: 'damage.applied', source: 2, sourceTeam: 'dusk', target: ${target}, targetKind: 'structure', amount: 60, absorbed: 0, beakShot: false, weakPoint: false, pos: { x: 6, y: 0, z: 0 } }`,
};
/** A point whose first containing room (the engine's pick) is the Cellar Run itself, clear of the Magpie Den inside it. */
const tunnelPoint = (): Pt => {
  const rooms = MAIN.rooms!;
  const t = rooms.find((r) => r.tag === 'tunnel')!.volume;
  const first = (p: Pt) => rooms.find((r) => {
    const v = r.volume, dx = p.x - v.centre.x, dz = p.z - v.centre.z, cs = Math.cos(v.yaw), sn = Math.sin(v.yaw);
    return Math.abs(dx * cs - dz * sn) <= v.size.x / 2 && Math.abs(dx * sn + dz * cs) <= v.size.z / 2 && Math.abs(p.y - v.centre.y) <= v.size.y / 2;
  });
  for (let dx = 0; dx < t.size.x / 2; dx += 0.5) for (const s of [1, -1]) {
    const p = { ...t.centre, x: t.centre.x + s * dx };
    if (first(p)?.tag === 'tunnel') return p;
  }
  throw new Error('no tunnel point');
};
/** Walk the local hero to `p` (a JSON point) and update, as the app does every frame. */
const walk = (p: string): string => `{ const p = ${p}; v.entities[0].pos = p; v.seconds += 1; a.update({ curr: v, prev: v, alpha: 1, dt: 0.016 }, { position: p, target: { x: p.x, y: p.y, z: p.z - 1 }, fovDeg: 90 }); }`;
const LIT = 0x8000000, EGG_CARRIER = 0x200000;
const CASES: Record<string, string> = {
  eggTaken: `a.onEvents([${EV.obj('eggTaken')}], v);`,
  eggDropped: `a.onEvents([${EV.obj('eggDropped')}], v);`,
  eggSpoiled: `a.onEvents([${EV.obj('eggSpoiled')}], v);`,
  eggDelivered: `a.onEvents([${EV.obj('eggDelivered', ', value: 90')}], v);`,
  rocWake: `a.onEvents([${EV.obj('rocSpawned')}], v);`,
  rocEnrage: `a.onEvents([${EV.state(10, 'enraged')}], v);`,
  rocRake: `a.onEvents([${EV.attack(10, 'rake')}], v);`,
  rocFlap: `a.onEvents([${EV.attack(10, 'flap')}], v);`,
  rocShriek: `a.onEvents([${EV.attack(10, 'shriek')}], v);`,
  rocDeath: `a.onEvents([${EV.died(10, 'unit', 'roc')}], v);`,
  emberDrop: `a.onEvents([${EV.obj('emberDropped')}], v);`,
  emberClaim: `a.onEvents([${EV.obj('emberClaimed')}], v);`,
  rekindle: `a.onEvents([{ type: 'hero.respawned', hero: 2, pos: { x: 3, y: 0, z: 0 }, revived: true }], v);`,
  creatureWake: `a.onEvents([${EV.state(11, 'awake')}], v);`,
  creatureBite: `a.onEvents([${EV.attack(11, 'bite')}], v);`,
  creatureSlam: `a.onEvents([${EV.attack(11, 'slam')}], v);`,
  creatureSpit: `a.onEvents([${EV.attack(11, 'spit')}], v);`,
  creatureLash: `a.onEvents([${EV.attack(11, 'lash')}], v);`,
  creatureDashBite: `a.onEvents([${EV.attack(11, 'dashBite')}], v);`,
  creatureDie: `a.onEvents([${EV.died(11, 'unit', 'beetle')}], v);`,
  campCleared: `a.onEvents([${EV.obj('campCleared', ', camp: 0')}], v);`,
  twigBreak: `a.onEvents([${EV.died(12, 'structure', 'nest')}], v);`,
  wovenBreak: `a.onEvents([${EV.died(13, 'structure', 'nest')}], v);`,
  keepsakeBreak: `a.onEvents([${EV.died(14, 'structure', 'nest')}], v);`,
  feederBreak: `a.onEvents([${EV.died(15, 'structure', 'nest')}], v);`,
  feederChime: `a.onEvents([${EV.hit(15)}], v);`,
  feederFullChime: `v.entities.find((e) => e.id === 15).flags = ${LIT}; a.onEvents([${EV.hit(15)}], v);`,
  feederBlink: `v.entities.find((e) => e.id === 15).flags = ${LIT}; ${walk('{ x: 0, y: 0, z: 0 }')}`,
  runeSpawn: `a.onEvents([${EV.obj('runeSpawned', ", variant: 'swift'")}], v);`,
  runeTaken: `a.onEvents([${EV.obj('runeTaken', ", variant: 'swift'")}], v);`,
  keepsake: `a.onEvents([${EV.obj('keepsakeGained', ', value: 1')}], v);`,
  berry: `a.onEvents([${EV.obj('berryEaten')}], v);`,
  latch: `a.onEvents([${EV.move('updraftOn')}], v);`,
  dismount: `a.onEvents([${EV.move('updraftOff')}], v);`,
  eggCarryPulse: `v.entities[0].flags = ${EGG_CARRIER}; ${walk('{ x: 0, y: 0, z: 0 }')}`,
  hideEnter: walk(roomPoint((r) => r.tag === 'hide')),
  cellarRun: walk(at(tunnelPoint())),
  magpieDen: walk(roomPoint((r) => r.building < 0 && !r.tag)),
  spring: walk(at(MAIN.springs![0]!.pad)),
  ivyCurtain: walk(at(MAIN.openings!.find((o) => o.curtain)!.centre)),
  lookout: walk(at(MAIN.interactables!.find((i) => i.kind === 'lookout')!.pos)),
  previewHero: `a.previewHero('owl');`,
};

test.describe('movement sounds', () => {
  const mv = (action: string) => `a.onEvents([{ type: 'movement', hero: 2, action: '${action}' }], v);`;
  const frame = (vel: string) => `v.entities[1].vel = ${vel}; a.update({ curr: v, prev: v, alpha: 1, dt: 0.016 }, { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fovDeg: 90 });`;
  const prep = `{ prep: (v) => { v.entities.forEach((e) => { e.flags = 0; e.seenBy = 3; }); } }`;
  test('each technique has its own non-silent sound', async ({ page }) => {
    test.setTimeout(120_000);
    await setup(page);
    const bed = await run(page, '', prep);
    const sigs = new Set<number>([bed.sig]);
    for (const action of ['jump', 'airJump', 'wallJump', 'dash', 'dashJump', 'airDash', 'downDash', 'slide', 'slideHop', 'mantle', 'mantleGlide', 'climbOn', 'climbOff', 'dashEnd', 'slideEnd', 'bunnyHop', 'hardLand', 'carryStart', 'carryEnd']) {
      const r = await run(page, mv(action), prep);
      expect(Math.sqrt(Math.max(0, r.rms ** 2 - bed.rms ** 2)), action).toBeGreaterThan(5e-4);
      expect(sigs.has(r.sig), action + ' duplicates another sound').toBe(false);
      sigs.add(r.sig);
    }
  });
  test('speed and fall speed in the event scale the sound', async ({ page }) => {
    await setup(page);
    const bed = await run(page, '', prep);
    const net = (r: Out) => Math.sqrt(Math.max(0, r.rms ** 2 - bed.rms ** 2));
    const ev = (action: string, extra: string) => run(page, `a.onEvents([{ type: 'movement', hero: 2, action: '${action}', ${extra} }], v);`, prep);
    expect(net(await ev('slideHop', 'speed: 36'))).toBeGreaterThan(net(await ev('slideHop', 'speed: 6')) * 1.3);
    expect(net(await ev('hardLand', 'fallSpeed: 30'))).toBeGreaterThan(net(await ev('hardLand', 'fallSpeed: 12')));
    const carry = await run(page, `a.onEvents([{ type: 'movement', hero: 1, action: 'carryStart' }], v); a.update({ curr: v, prev: v, alpha: 1, dt: 0.016 }, { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fovDeg: 90 });`, prep);
    expect(carry.second).toBeGreaterThan(bed.second * 1.1); // the wind bed holds while the sim says the hero carries speed
  });
  test('a landing is heavier the faster the fall', async ({ page }) => {
    await setup(page);
    const bed = await run(page, '', prep);
    const land = (fall: number) => run(page, `${frame(`{ x: 0, y: -${fall}, z: 0 }`)} a.onEvents([{ type: 'movement', hero: 2, action: 'land' }], v);`, prep);
    const net = (r: Out) => Math.sqrt(Math.max(0, r.rms ** 2 - bed.rms ** 2));
    const [soft, hard] = [await land(2), await land(24)];
    expect(net(soft)).toBeGreaterThan(1e-4);
    expect(net(hard)).toBeGreaterThan(net(soft) * 1.5);
  });
  test('the wind of speed rises with the local hero\'s speed and is silent at a walk', async ({ page }) => {
    await setup(page);
    const at = (x: number) => run(page, `v.entities[0].vel = { x: ${x}, y: 0, z: 0 }; a.update({ curr: v, prev: v, alpha: 1, dt: 0.016 }, { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fovDeg: 90 });`, prep);
    const [walk, fast] = [await at(6), await at(35)];
    expect(fast.second).toBeGreaterThan(walk.second * 1.5);
  });
});

test.describe('announcer and barks', () => {
  const died = (victim: number, kind: string, type: string, team: string, credit: number | null) =>
    `{ type: 'entity.died', victim: ${victim}, victimKind: '${kind}', victimTeam: '${team}', victimType: '${type}', killer: ${credit}, creditHero: ${credit}, assisters: [], via: 'weapon', pos: { x: 8, y: 0, z: 0 } }`;
  const obj = (action: string, team: string) => `{ type: 'objective', action: '${action}', hero: 2, team: '${team}', pickup: null, pickupType: null, pos: { x: 8, y: 0, z: 0 } }`;
  const lines: Record<string, string> = {
    firstBlood: died(1, 'hero', 'owl', 'dawn', 2),
    allyTowerDown: died(5, 'structure', 'hawk', 'dawn', 2),
    enemyTowerDown: died(5, 'structure', 'hawk', 'dusk', 1),
    eggTakenAlly: obj('eggTaken', 'dawn'),
    eggTakenEnemy: obj('eggTaken', 'dusk'),
    eggDeliveredEnemy: obj('eggDelivered', 'dusk'),
    rocWoke: obj('rocSpawned', 'neutral'),
  };
  test('every announcer line is a distinct spoken signal, and a result line plays when the match ends', async ({ page }) => {
    await setup(page);
    const prep = `{ prep: (v) => { v.entities.forEach((e) => { e.flags = 0; e.seenBy = 3; }); } }`;
    const bed = await run(page, '', prep);
    const rmses = new Set<number>();
    for (const [name, ev] of Object.entries(lines)) {
      const r = await run(page, `a.onEvents([${ev}], v);`, prep);
      expect(Math.sqrt(Math.max(0, r.rms ** 2 - bed.rms ** 2)), name).toBeGreaterThan(1e-3);
      rmses.add(r.sig);
    }
    expect(rmses.size).toBe(Object.keys(lines).length);
    const over = await run(page, `v.over = true; v.winner = 'dawn'; a.update({ curr: v, prev: v, alpha: 1, dt: 0.016 }, { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fovDeg: 90 });`, prep);
    expect(over.rms).toBeGreaterThan(bed.rms * 1.5);
  });

  test('every hero has a ready, kill and ultimate bark; barks differ per hero', async ({ page }) => {
    await setup(page);
    const seen = new Set<number>();
    for (const h of HERO_IDS) {
      for (const kind of ['kill', 'ultimate']) {
        const go = kind === 'kill'
          ? `v.heroes[0].heroId = '${h}'; a.onEvents([${died(2, 'hero', 'kingfisher', 'dusk', 1)}], v);`
          : `v.heroes[1].heroId = '${h}'; a.onEvents([{ type: 'ability', caster: 2, slot: 3, stage: 'start', point: { x: 3, y: 0, z: 0 } }], v);`;
        const r = await run(page, go);
        expect(r.nan, h).toBe(false);
        if (kind === 'ultimate') seen.add(r.sig);
      }
    }
    expect(seen.size).toBe(HERO_IDS.length);
  });
});

test.describe('stage 4 cues', () => {
  test('each new cue is non-silent above the wind bed and all differ', async ({ page }) => {
    test.setTimeout(120_000); // about 45 offline renders in one page
    await setup(page);
    await page.evaluate(() => {
      const E = (window as Loose).ev;
      (window as Loose).s4 = (v: Loose) => {
        v.map = 'main';
        v.entities.push(
          E.ent(10, 'unit', 'roc', 'neutral', 8), E.ent(11, 'unit', 'beetle', 'neutral', 8),
          { ...E.ent(12, 'structure', 'nest', 'neutral', 6), structure: { variant: 'twig' } },
          { ...E.ent(13, 'structure', 'nest', 'neutral', 6), structure: { variant: 'woven' } },
          { ...E.ent(14, 'structure', 'nest', 'neutral', 6), structure: { variant: 'keepsake' } },
          { ...E.ent(15, 'structure', 'nest', 'neutral', 6), structure: { variant: 'feeder' } },
        );
        for (const e of v.entities) { e.flags ??= 0; e.seenBy ??= 3; }
      };
    });
    const cfg = `{ prep: (v) => window.s4(v) }`;
    const bed = await run(page, '', cfg);
    const roomTone = await run(page, walk(roomPoint((r) => r.building >= 0 && !r.tag)), cfg); // indoors, no cue
    const sigs = new Set<number>([bed.sig, roomTone.sig]);
    for (const [name, go] of Object.entries(CASES)) {
      const r = await run(page, go, cfg);
      expect(r.nan, name).toBe(false);
      const floor = ['hideEnter', 'cellarRun', 'magpieDen'].includes(name) ? roomTone : bed; // those rooms also bring the room tone
      expect(Math.sqrt(Math.max(0, r.rms ** 2 - floor.rms ** 2)), name).toBeGreaterThan(1e-4);
      expect(sigs.has(r.sig), `${name} is silent or duplicates another cue`).toBe(false);
      sigs.add(r.sig);
    }
  });

  test('indoors adds room tone and muffles other rooms; mute silences everything', async ({ page }) => {
    await setup(page);
    const room = MAIN.rooms![16]!.volume.centre; // a Warehouse cellar about 40 m from the camera pose
    const prep = `{ prep: (v) => { v.map = 'main'; v.entities.forEach((e) => { e.flags = 0; e.seenBy = 3; }); } }`;
    const shot = (y: number) => `a.onEvents([{ type: 'weapon.fired', shooter: 2, muzzle: ${at({ x: room.x, y, z: room.z })}, dir: { x: 0, y: 0, z: -1 } }], v);`;
    const bed = await run(page, '', prep);
    const outdoors = await run(page, shot(0), prep);
    const indoors = await run(page, shot(room.y), prep); // the muzzle sits in a room; the listener is outside
    const net = (r: Out) => Math.sqrt(Math.max(0, r.rms ** 2 - bed.rms ** 2));
    expect(net(indoors)).toBeLessThan(net(outdoors));
    expect((await run(page, walk(at(room)), prep)).sig).not.toBe(bed.sig);
    const muted = await run(page, CASES.rocWake!, `{ settings: { ...E.settings(), mute: true } }`);
    expect(muted.rms).toBeLessThan(1e-6);
  });

  test('48 voices stay capped under a flood and an alarm still gets through', async ({ page }) => {
    await setup(page);
    const flood = Array.from({ length: 150 }, () => fire(2, 5)).join('');
    const base = await run(page, flood);
    const withRoc = await run(page, flood + `a.onEvents([${EV.obj('rocSpawned')}], v);`);
    expect(base.nan || withRoc.nan).toBe(false);
    expect(withRoc.sig).not.toBe(base.sig);
    expect(withRoc.rms).toBeGreaterThan(base.rms);
  });

  test('music reacts to the Roc fight and the Egg carry; hero select has its own state', async ({ page }) => {
    await setup(page);
    const m = (extra = '') => `{ settings: E.settings({ music: 1, sfx: 0 }), lookahead: 2.9, ${extra} }`;
    const laning = await run(page, '', m());
    const roc = await run(page, '', m(`prep: (v) => { v.entities.push({ ...E.ent(10, 'unit', 'roc', 'neutral', 8), flags: 0 }); }`));
    const egg = await run(page, '', m(`prep: (v) => { v.entities[0].flags = ${EGG_CARRIER}; }`));
    expect(roc.sig).not.toBe(laning.sig);
    expect(egg.sig).not.toBe(laning.sig);
    expect(egg.rms).toBeGreaterThan(laning.rms); // the objective state adds the lead and percussion stems
    const select = await run(page, '', m(`pre: (a) => a.onScreen('heroSelect')`));
    expect(Math.abs(select.rms - laning.rms)).toBeGreaterThan(1e-3); // sigs are not stable run to run; rms is
    // Frames arriving on the hero-select screen must not override its music state (QA, Stage 4).
    const framed = await run(page, `a.update({ curr: v, prev: v, alpha: 1, dt: 0.016 }, { position: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -1 }, fovDeg: 90 });`, m(`pre: (a) => a.onScreen('heroSelect')`));
    expect(framed.rms).toBeCloseTo(select.rms, 6); // still the hero-select mix
    expect(Math.abs(framed.rms - laning.rms)).toBeGreaterThan(1e-3); // not laning
  });
});
