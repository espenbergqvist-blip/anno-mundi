/**
 * Speed pass 5: breathing spaces for long work on the page. The 3D map is built in steps with
 * pauses between them, in which the browser paints and answers clicks.
 *
 * The pauses are messages, not timers or animation frames: in a tab that nobody looks at,
 * animation frames stand still and timers are held back to one a second, but messages go on.
 */

/** The pauses under way, held so that no browser can tidy one away before its message has come. */
const underWay = new Set<MessageChannel>();

/** Lets all that is waiting run first: clicks, keys, a picture that is due. */
export function pause(): Promise<void> {
  return new Promise((go) => {
    const c = new MessageChannel();
    underWay.add(c);
    c.port1.onmessage = () => {
      underWay.delete(c);
      c.port1.close();
      go();
    };
    c.port2.postMessage(0);
  });
}

/** A browser that is too busy to paint is not waited for longer than this (ms). */
const PAINT_LIMIT_MS = 200;

/** Goes on once the page has been painted as it is now; a hidden page is not painted at all. */
export async function painted(): Promise<void> {
  if (!document.hidden)
    await new Promise<void>((go) => {
      // (The tab may be hidden before the picture comes.)
      const limit = setTimeout(go, PAINT_LIMIT_MS);
      requestAnimationFrame(() => {
        clearTimeout(limit);
        go();
      });
    });
  // An animation frame comes just before the painting, a message after it.
  await pause();
}

/** The page is held for about this long at a time (ms): a click never waits long. */
const HELD_MS = 16;

/**
 * For work on the page that is cut into steps. `breathe` is called between two steps and pauses
 * when the page has been held for a while; `inSteps` does so for work written as a generator that
 * yields between its steps. `stopped` is asked after each pause: true ends the work (with an error).
 */
export function pacer(stopped: () => boolean = () => false): {
  breathe: () => Promise<void>;
  inSteps: <T>(work: Generator<void, T>) => Promise<T>;
} {
  let since = performance.now();
  const breathe = async () => {
    if (performance.now() - since < HELD_MS) return;
    await pause();
    if (stopped()) throw new Error('the work is no longer wanted');
    since = performance.now();
  };
  const inSteps = async <T>(work: Generator<void, T>): Promise<T> => {
    for (;;) {
      const step = work.next();
      if (step.done) return step.value;
      await breathe();
    }
  };
  return { breathe, inSteps };
}

/** The same work in one piece. */
export function atOnce<T>(work: Generator<void, T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
