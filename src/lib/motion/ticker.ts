/**
 * One frame loop for the whole page. It stops by itself when nobody needs it,
 * and the browser pauses it when the tab is hidden.
 */
export type Frame = (ms: number) => boolean | void;

const frames = new Set<Frame>();
let request = 0;
let last = 0;

function loop(now: number) {
  // A slow frame or a hidden tab must not make things jump, so one step is never longer than 50 ms.
  // The first frame can carry a time from just before `onFrame` was called, and time must not run backwards.
  const ms = Math.max(0, Math.min(50, now - last));
  last = now;
  for (const frame of [...frames]) if (frame(ms) === false) frames.delete(frame);
  request = frames.size ? requestAnimationFrame(loop) : 0;
}

/** Calls `frame` on every frame until it returns false or the returned function is called. */
export function onFrame(frame: Frame): () => void {
  frames.add(frame);
  if (!request) {
    last = performance.now();
    request = requestAnimationFrame(loop);
  }
  return () => void frames.delete(frame);
}

/** Runs `step` with 0 to 1 over `ms`. Resolves to false when it was stopped before the end. */
export function run(ms: number, step: (t: number) => void, signal?: AbortSignal, speed: () => number = () => 1): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve(false);
    let done = 0;
    onFrame((passed) => {
      if (signal?.aborted) {
        resolve(false);
        return false;
      }
      done += (passed * speed()) / Math.max(1, ms);
      step(Math.min(1, done));
      if (done < 1) return true;
      resolve(true);
      return false;
    });
  });
}

export const pause = (ms: number, signal?: AbortSignal) => run(ms, () => {}, signal);

/** The way a hand moves from one place to another: slow, fast, slow, without a jolt. */
export const reach = (t: number) => t * t * t * (10 + t * (6 * t - 15));
/** Leaves the paper while it is still moving. */
export const flick = (t: number) => t * t * (2.1 - 1.1 * t);
export const settle = (t: number) => 1 - Math.pow(1 - t, 3);

export const prefersCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
