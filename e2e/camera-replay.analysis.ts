import { ViewFlag } from '../src/sim/core/contracts';

/** Per-frame audit of what the camera did against the mouse input sent (used by camera-replay.spec.ts). */
export interface ReplayFrame {
  t: number; // performance.now() ms
  f: number; // app frame counter
  scr: string; // app screen
  ph: string; // phase label set by the scenario
  ly: number; lp: number; // input.look yaw, pitch (rad)
  py: number | null; pp: number | null; // camera view direction yaw, pitch (rad)
  fov: number | null;
  sx: number; sy: number; // cumulative mouse counts sent while the pointer was locked
  lk: boolean;
  rs: number; // reseats so far
  ds: number; // post-lock settle drops so far
  fl: number; // hero flags
}
export interface Reseat { frame: number; why: string; yaw: number; pitch: number }
export interface Anomaly {
  cause: string; frame: number; tMs: number; phase: string; screen: string;
  dCountsX: number; dCountsY: number; expYawDeg: number; actYawDeg: number; expPitchDeg: number; actPitchDeg: number; detail: string;
}

const DEG = 180 / Math.PI;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const EPS = 1e-6;
const PITCH_EDGE = 79.9 / DEG;

/** `k` is radians per mouse count (0.06 degrees x sensitivity). */
export function analyse(frames: readonly ReplayFrame[], reseats: readonly Reseat[], k: number): { anomalies: Anomaly[]; frames: number; hitchMs: number } {
  const out: Anomaly[] = [];
  const dts = frames.slice(1).map((fr, i) => fr.t - (frames[i] as ReplayFrame).t).sort((a, b) => a - b);
  const medianDt = dts[dts.length >> 1] ?? 16.7;
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1] as ReplayFrame;
    const b = frames[i] as ReplayFrame;
    const dx = b.sx - a.sx;
    const dy = b.sy - a.sy;
    const expYaw = -dx * k;
    const expPitch = -dy * k;
    const dYaw = wrap(b.ly - a.ly);
    const dPitch = b.lp - a.lp;
    const rec = (cause: string, detail: string): void => {
      out.push({ cause, frame: b.f, tMs: Math.round(b.t), phase: b.ph, screen: b.scr, dCountsX: dx, dCountsY: dy,
        expYawDeg: +(expYaw * DEG).toFixed(3), actYawDeg: +(dYaw * DEG).toFixed(3), expPitchDeg: +(expPitch * DEG).toFixed(3), actPitchDeg: +(dPitch * DEG).toFixed(3), detail });
    };
    const reseatsNow = reseats.filter((r) => r.frame > a.f && r.frame <= b.f);
    const clamped = Math.abs(b.lp) >= PITCH_EDGE || Math.abs(a.lp) >= PITCH_EDGE;
    const mismatch = Math.abs(wrap(dYaw - expYaw)) > EPS || (!clamped && Math.abs(dPitch - expPitch) > EPS);
    if (b.ds > a.ds) rec('dropped: post-lock settle rule', `${b.ds - a.ds} event(s) dropped`);
    if (reseatsNow.length) rec(`reseat: ${[...new Set(reseatsNow.map((r) => r.why))].join('+')}`, `look set to yaw ${(reseatsNow.at(-1)!.yaw * DEG).toFixed(1)}`);
    else if (mismatch && a.lk !== b.lk) rec('lock transition (input is off while a menu holds the cursor; events in flight are lost by design)', 'harness exempt');
    else if (mismatch && b.ds === a.ds) {
      rec(b.ph === 'aim' ? 'scaled: aim sensitivity (expected)' : 'unexplained: look differs from mouse input', `ratio ${expYaw ? (dYaw / expYaw).toFixed(3) : 'n/a (no input)'}; locked ${a.lk}->${b.lk}, hero flags ${b.fl}, reseats so far ${b.rs}, frame gap ${(b.t - a.t).toFixed(0)} ms`);
    }
    if (b.py !== null && b.pp !== null && !(b.fl & ViewFlag.Dead)) { // the death camera orbits and tilts by design
      const cy = Math.abs(wrap(b.py - b.ly));
      const cp = Math.abs(b.pp - b.lp);
      if (cy > 1e-3 || cp > 1e-3) rec('camera direction differs from input.look', `yaw off ${(cy * DEG).toFixed(2)} deg, pitch off ${(cp * DEG).toFixed(2)} deg, hero flags ${b.fl}`);
    }
    if (b.t - a.t > Math.max(3 * medianDt, 50)) rec('frame hitch', `${(b.t - a.t).toFixed(0)} ms (median ${medianDt.toFixed(1)} ms)`);
  }
  return { anomalies: out, frames: frames.length, hitchMs: medianDt };
}

export function summarise(anomalies: readonly Anomaly[]): Record<string, { count: number; byPhase: Record<string, number> }> {
  const s: Record<string, { count: number; byPhase: Record<string, number> }> = {};
  for (const a of anomalies) {
    const e = (s[a.cause.split(':')[0] === 'reseat' ? a.cause : a.cause] ??= { count: 0, byPhase: {} });
    e.count++;
    e.byPhase[a.phase] = (e.byPhase[a.phase] ?? 0) + 1;
  }
  return s;
}
