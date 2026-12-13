// Camera replay (hotfix): plays Play and Practice with a synthetic but realistic mouse (sweeps, flicks, micro-corrections,
// stillness at 60, 125 and 240 Hz and several DPI/sensitivity pairs) through every phase, records every frame, and logs each
// frame where the view does not reflect the mouse. The log goes to out/camera-replay/. See e2e/camera-replay.analysis.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { ViewFlag } from '../src/sim/core/contracts';
import { DEFAULT_BINDINGS } from '../src/client/app/bindings';
import { analyse, summarise, type Reseat, type ReplayFrame } from './camera-replay.analysis';
import { hero, lockPointer, open, pickHero, READY_TIMEOUT_MS, VIEWPORT } from './game';

test.use({ viewport: VIEWPORT });
test.setTimeout(READY_TIMEOUT_MS * 6);

const OUT = 'out/camera-replay';
const DEG_PER_COUNT = 0.06;
/** PERCH_REPLAY_LONG=1 holds every phase longer for a real investigation; the default keeps the suite short. */
const PHASE_MS = process.env['PERCH_REPLAY_LONG'] ? 6000 : 2500;

interface Profile { name: string; rateHz: number; sensitivity: number; countsPerDeg: number; throttle: number; seed: number }
const PROFILES: Profile[] = [
  { name: 'dpi800-sens1-125hz', rateHz: 125, sensitivity: 1, countsPerDeg: 1 / DEG_PER_COUNT, throttle: 1, seed: 11 },
  { name: 'dpi3200-sens0.25-240hz-throttled', rateHz: 240, sensitivity: 0.25, countsPerDeg: 1 / (DEG_PER_COUNT * 0.25), throttle: 4, seed: 22 },
  { name: 'dpi16000-sens0.1-60hz', rateHz: 60, sensitivity: 0.1, countsPerDeg: 1 / (DEG_PER_COUNT * 0.1), throttle: 1, seed: 33 },
];

/** Starts the synthetic mouse and the per-frame recorder inside the page. */
async function install(page: Page, p: Profile): Promise<void> {
  await page.evaluate((o) => {
    let s = o.seed >>> 0;
    const rnd = (): number => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    const R = { frames: [] as unknown[], phase: 'init', sx: 0, sy: 0, stop: false };
    (window as unknown as { __rep: typeof R }).__rep = R;
    type Seg = { dur: number; v: (t: number) => [number, number] };
    const mk = (): Seg => {
      const r = rnd();
      const sign = rnd() < 0.5 ? -1 : 1;
      if (r < 0.3) { // smooth sweep, 40-200 deg/s
        const dur = 0.6 + rnd() * 1.2, a = 40 + rnd() * 160, ap = (rnd() - 0.5) * 30;
        return { dur, v: (t) => [sign * a * Math.sin((Math.PI * t) / dur), ap * Math.sin((Math.PI * t) / dur)] };
      }
      if (r < 0.5) { // fast flick, 40-200 degrees in 60-140 ms
        const dur = 0.06 + rnd() * 0.08, deg = 40 + rnd() * 160, dp = (rnd() - 0.5) * 20;
        return { dur, v: (t) => [sign * ((deg * Math.PI) / (2 * dur)) * Math.sin((Math.PI * t) / dur), ((dp * Math.PI) / (2 * dur)) * Math.sin((Math.PI * t) / dur)] };
      }
      if (r < 0.8) { // micro-corrections: small steps every 60 ms
        const dur = 0.5 + rnd() * 0.5, steps = Array.from({ length: 12 }, () => [(rnd() - 0.5) * 10, (rnd() - 0.5) * 6] as [number, number]);
        return { dur, v: (t) => steps[Math.min(11, Math.floor(t / 0.06))] as [number, number] };
      }
      return { dur: 0.3 + rnd() * 0.7, v: () => [0, 0] }; // stillness
    };
    // Real (trusted) mouse events, such as the ones a Playwright click makes, are input too: count them as the mouse did.
    document.addEventListener('mousemove', (e) => {
      if (e.isTrusted && document.pointerLockElement) { R.sx += e.movementX; R.sy += e.movementY; }
    }, true);
    let seg = mk(), segT = 0, last = performance.now(), cx = 0, cy = 0;
    const tick = (): void => {
      if (R.stop) return;
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      segT += dt;
      if (segT >= seg.dur) { seg = mk(); segT = 0; }
      const [vy, vp] = seg.v(segT);
      cx += vy * dt * o.countsPerDeg;
      cy += vp * dt * o.countsPerDeg;
      const x = Math.trunc(cx), y = Math.trunc(cy);
      cx -= x; cy -= y;
      if (x || y) {
        if (document.pointerLockElement) { R.sx += x; R.sy += y; }
        document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y }));
      }
      setTimeout(tick, 1000 / o.rateHz);
    };
    tick();
    const rec = (): void => {
      if (R.stop) return;
      const c = window.__perch?.camera;
      if (c && (R.frames.length === 0 || (R.frames.at(-1) as { f: number }).f !== c.frame)) {
        const p = c.pose;
        const d = p ? { x: p.target.x - p.position.x, y: p.target.y - p.position.y, z: p.target.z - p.position.z } : null;
        R.frames.push({
          t: performance.now(), f: c.frame, scr: c.screen, ph: R.phase, ly: c.look.yaw, lp: c.look.pitch,
          py: d ? Math.atan2(d.x, d.z) : null, pp: d ? Math.atan2(d.y, Math.hypot(d.x, d.z)) : null, fov: p ? p.fovDeg : null,
          sx: R.sx, sy: R.sy, lk: document.pointerLockElement !== null, rs: c.reseats.length, ds: c.drops?.settle ?? 0,
          fl: window.__perch?.hero?.flags ?? 0,
        });
      }
      requestAnimationFrame(rec);
    };
    requestAnimationFrame(rec);
  }, { seed: p.seed, rateHz: p.rateHz, countsPerDeg: p.countsPerDeg });
}

const phase = (page: Page, name: string) => page.evaluate((n) => { (window as unknown as { __rep: { phase: string } }).__rep.phase = n; }, name);
async function relock(page: Page): Promise<void> {
  if (!(await page.evaluate('document.pointerLockElement !== null'))) await lockPointer(page);
}

async function finish(page: Page, name: string, p: Profile): Promise<void> {
  const got = await page.evaluate(() => {
    const w = window as unknown as { __rep: { frames: unknown[]; stop: boolean } };
    w.__rep.stop = true;
    return { frames: w.__rep.frames, reseats: window.__perch!.camera.reseats };
  });
  const k = (DEG_PER_COUNT * p.sensitivity * Math.PI) / 180;
  const a = analyse(got.frames as ReplayFrame[], got.reseats as Reseat[], k);
  const summary = summarise(a.anomalies);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ profile: p, frames: a.frames, medianFrameMs: a.hitchMs, summary, reseats: got.reseats, anomalies: a.anomalies }, null, 1));
  console.log(`${name}: ${a.frames} frames`, JSON.stringify(Object.fromEntries(Object.entries(summary).map(([c, v]) => [c, v.count]))));
  // The death camera (phases death and dead) orbits and tilts by design; everything else must follow the mouse.
  const bad = a.anomalies.filter((x) => /^(unexplained|camera direction)/.test(x.cause) && !/^(death|dead)$/.test(x.phase));
  // Deliberate: the first event after a lock is dropped when it is a browser re-centre jump (at most one per lock).
  const settle = a.anomalies.filter((x) => /settle/.test(x.cause)).length;
  if (name.startsWith('play-lane')) expect(got.reseats.some((r) => r.why === 'respawn'), `${name}: the respawn reseat happened`).toBe(true);
  expect(settle, `${name}: settle drops`).toBeLessThanOrEqual(10);
  expect(bad.slice(0, 5), `${name}: the camera must reflect the mouse`).toEqual([]);
}

async function throttle(page: Page, rate: number): Promise<void> {
  if (rate === 1) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
}

async function settings(page: Page, sensitivity: number): Promise<void> {
  await page.addInitScript((sens) => localStorage.setItem('perch.settings.v3', JSON.stringify({ sensitivity: sens })), sensitivity);
}

const K = DEFAULT_BINDINGS;
async function movement(page: Page): Promise<void> {
  await phase(page, 'laning');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(PHASE_MS);
  await phase(page, 'dash');
  for (let i = 0; i < 3; i++) { await page.keyboard.press(K.dash); await page.waitForTimeout(500); }
  await phase(page, 'jump-mantle');
  for (let i = 0; i < 4; i++) { await page.keyboard.press(K.jump); await page.waitForTimeout(400); }
  await phase(page, 'slide-crouch');
  await page.keyboard.down(K.dash); await page.keyboard.down('ControlLeft'); await page.waitForTimeout(700);
  await page.keyboard.up('ControlLeft'); await page.keyboard.up(K.dash);
  await phase(page, 'fire');
  await page.mouse.down(); await page.waitForTimeout(PHASE_MS); await page.mouse.up();
  await phase(page, 'abilities');
  for (const key of [K.ability1, K.ability2, K.ability3, K.ability4, K.melee, K.parry]) { await page.keyboard.press(key); await page.waitForTimeout(450); }
  await phase(page, 'aim');
  await page.mouse.down({ button: 'right' }); await page.waitForTimeout(PHASE_MS); await page.mouse.up({ button: 'right' });
  await page.keyboard.up('KeyW');
}

/** Kill the bird, ride the death camera, and wait for the respawn (the look is reseated to the spawn facing). */
async function death(page: Page): Promise<void> {
  await phase(page, 'death');
  await page.evaluate(() => window.__perch!.kill());
  await page.waitForFunction(`(window.__perch.hero?.flags ?? 0) & ${ViewFlag.Dead}`, null, { timeout: 5000 });
  await phase(page, 'dead');
  await page.waitForFunction(`!((window.__perch.hero?.flags ?? 0) & ${ViewFlag.Dead})`, null, { timeout: 180_000 });
  await phase(page, 'respawned');
  await page.waitForTimeout(PHASE_MS);
}

async function menus(page: Page): Promise<void> {
  await phase(page, 'shop');
  await page.keyboard.press(K.shop); await page.waitForTimeout(1200); await page.keyboard.press(K.shop);
  await page.waitForTimeout(400); await relock(page);
  await phase(page, 'after-shop');
  await page.waitForTimeout(PHASE_MS / 2);
  await phase(page, 'upgrade-hold');
  await page.keyboard.down(K.upgradeModifier); await page.waitForTimeout(1000); await page.keyboard.up(K.upgradeModifier);
  await page.waitForTimeout(PHASE_MS / 2);
  await phase(page, 'big-map');
  await page.keyboard.down(K.bigMap); await page.waitForTimeout(1000); await page.keyboard.up(K.bigMap);
  await page.waitForTimeout(PHASE_MS / 2);
  await phase(page, 'pause-resume');
  await page.keyboard.press('Escape'); await page.waitForTimeout(800);
  const resume = page.getByRole('button', { name: 'Resume' });
  if (await resume.isVisible()) await resume.click();
  await page.waitForTimeout(400); await relock(page);
  await phase(page, 'after-resume');
  await page.waitForTimeout(PHASE_MS / 2);
  await phase(page, 'focus-loss');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForTimeout(PHASE_MS / 2);
}

for (const [i, p] of PROFILES.entries()) {
  test(`camera replay · Play from the pre-match through the zipline start and laning · ${p.name}`, async ({ page }) => {
    await settings(page, p.sensitivity);
    await open(page);
    await throttle(page, p.throttle);
    await pickHero(page, 'Play', 'Shrike');
    await lockPointer(page);
    await install(page, p);
    await phase(page, 'pre-match');
    // The real clock: wait for the launch (the clock reaches 0:00), then the ride and the dismount.
    await page.waitForFunction('window.__perch.state.seconds >= 0', null, { timeout: 90_000 });
    await phase(page, 'zipline-launch-ride');
    await page.waitForTimeout(PHASE_MS * 3);
    await movement(page);
    await menus(page);
    await finish(page, `play-start-${p.name}`, p);
  });

  test(`camera replay · Play at 4:00 with fights, death and respawn · ${p.name}`, async ({ page }) => {
    await settings(page, p.sensitivity);
    await open(page, '/?t=240');
    await pickHero(page, 'Play', i === 1 ? 'Kingfisher' : 'Shrike');
    await throttle(page, p.throttle); // after the fast-forward, which a throttled CPU would not finish in time
    await lockPointer(page);
    await install(page, p);
    await movement(page);
    await menus(page);
    await phase(page, 'wait-for-fight');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(PHASE_MS * 2);
    await page.mouse.down(); await page.waitForTimeout(PHASE_MS); await page.mouse.up();
    await page.keyboard.up('KeyW');
    await death(page);
    await finish(page, `play-lane-${p.name}`, p);
    expect((await hero(page)).tick).toBeGreaterThan(0);
  });
}

test('camera replay · Practice Hub: Swap bird, abilities and dashes', async ({ page }) => {
  const p = PROFILES[0] as Profile;
  await settings(page, p.sensitivity);
  await open(page);
  await pickHero(page, 'Practice Hub', 'Lyrebird');
  await lockPointer(page);
  await install(page, p);
  await movement(page);
  await phase(page, 'swap-bird');
  await page.keyboard.down(K.upgradeModifier);
  try { await page.getByRole('button', { name: /^Swap bird$/i }).click(); } finally { await page.keyboard.up(K.upgradeModifier); }
  await page.getByRole('button', { name: /^Kingfisher\b/ }).click();
  await page.waitForTimeout(1500);
  await relock(page);
  await phase(page, 'after-swap');
  await page.waitForTimeout(PHASE_MS);
  await finish(page, 'practice', p);
});
