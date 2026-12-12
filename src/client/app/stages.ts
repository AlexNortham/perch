/**
 * Staged start-up (D-ARCH-031). Owner: client/app. The page reaches `'menu'` once its first screen (the menu, or the
 * HUD of a `?scene=` match) is up and answering input; then the deferred work queue runs; `'world'` follows once the
 * queue is empty and the full scene has drawn. `window.__perch.stage` reports the stage and `__perch.ready` is true
 * from `'world'`, so the screenshot harness and the e2e suites see what they always did, and a spec that only needs
 * the menu can wait on `'menu'`.
 */

/** Load stages, in the order they come; they only move forward. */
export type LoadStage = 'boot' | 'menu' | 'world';

interface Job {
  readonly label: string;
  readonly run: () => void | Promise<void>;
}

const jobs: Job[] = [];
let started = false;
let running: Promise<void> | null = null;

/** Main-thread time a sliced job may take before it gives the page a turn (frames, input): well under 100 ms. */
export const SLICE_MS = 40;

const channel = typeof MessageChannel === 'undefined' ? null : new MessageChannel();
const waiting: (() => void)[] = [];
if (channel) channel.port1.onmessage = (): void => waiting.shift()?.();

/**
 * Gives the browser a turn (paint, input) and resumes in a new task: a message-channel task where there is one (a
 * zero-delay timer is clamped to 4 ms after a few in a row), a timer otherwise.
 */
export function yieldToPage(): Promise<void> {
  return new Promise((resolve) => {
    if (!channel) {
      setTimeout(resolve, 0);
      return;
    }
    waiting.push(resolve);
    channel.port2.postMessage(0);
  });
}

/**
 * Runs a generator in slices of at most `budgetMs` of main-thread time, giving the page a turn between slices, and
 * resolves with its return value. The generator yields often (each yield is a point where it may pause); a yielded
 * promise is awaited (a Web Worker's answer, an async shader compile) before the next step. Use it for any deferred job
 * that would otherwise block the page for more than SLICE_MS (D-ARCH-031, D-RENDER-019):
 *
 *   deferWork('scenery', () => runSliced(buildScenerySteps(map)));
 */
export async function runSliced<T>(steps: Generator<unknown, T, void>, budgetMs: number = SLICE_MS): Promise<T> {
  let start = performance.now();
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
    if (r.value instanceof Promise) {
      await r.value;
      start = performance.now();
    } else if (performance.now() - start > budgetMs) {
      await yieldToPage();
      start = performance.now();
    }
  }
}

/** Runs a stepped build to completion at once (tests, tools, a later rebuild that may block); yielded promises are not awaited. */
export function runNow<T>(steps: Generator<unknown, T, void>): T {
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
  }
}

const drain = (): Promise<void> =>
  (running ??= (async () => {
    try {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        await yieldToPage();
        const start = performance.now();
        await job.run();
        performance.measure(`perch:job:${job.label}`, { start });
      }
    } finally {
      running = null;
    }
  })());

/**
 * Queue work that can wait until the first screen is up: scenery generation, model and portrait bakes, Web Worker
 * jobs. Any client module may call it, at any time. Jobs run in the order queued, one per browser task, each awaited,
 * so a job may hand its work to a Web Worker and resolve when the worker answers (inline the worker, Vite's
 * `?worker&inline`, so `build:single` still runs from file://). A job queued after the queue has started runs at the
 * next free moment. Each job's time is recorded as a `perch:job:<label>` performance measure.
 */
export function deferWork(label: string, run: () => void | Promise<void>): void {
  jobs.push({ label, run });
  if (started) void drain().catch(reportLate);
}

/** The app starts the queue once at 'menu'; resolves when it is empty and rejects with the first job that throws. */
export function runDeferred(): Promise<void> {
  started = true;
  return drain();
}

/** A job queued after 'world' that throws has no one awaiting it: say so instead of failing silently. */
function reportLate(err: unknown): void {
  console.error('PERCH deferred work failed:', err);
}
