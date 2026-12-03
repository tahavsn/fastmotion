/**
 * Holds the renderer until async work (an image decode, a font, data) has finished.
 *
 *   const done = delayRender("hero image");
 *   img.decode().then(done);
 *
 * The renderer waits for every pending handle before it captures a frame, and fails with
 * the label if a handle stays open longer than the timeout.
 */
const pending = new Map<number, string>();
let nextId = 1;
let listeners: Array<() => void> = [];

/** Hold the renderer until async work finishes: `const done = delayRender("logo"); img.decode().then(done)`. loadFont already does this. */
export function delayRender(label = "unnamed"): () => void {
  const id = nextId++;
  pending.set(id, label);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    pending.delete(id);
    if (pending.size === 0) {
      const ls = listeners;
      listeners = [];
      ls.forEach((l) => l());
    }
  };
}

export function pendingLabels(): string[] {
  return [...pending.values()];
}

export function waitForPending(timeoutMs: number): Promise<void> {
  if (pending.size === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`delayRender timed out after ${timeoutMs}ms waiting for: ${pendingLabels().join(", ")}`));
    }, timeoutMs);
    listeners.push(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}
