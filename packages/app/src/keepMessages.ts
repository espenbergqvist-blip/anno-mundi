/**
 * Speed pass 5: the worker's first script answers at once, but the worker proper needs the game's
 * data first (workerEntry.ts). What the page asks meanwhile is kept here and handed on afterwards,
 * in the order it came, each message as a task of its own, exactly as if it had just arrived. What
 * arrives while they are handed on waits for its turn behind them.
 */

/** Held so that no browser can tidy it away before its message has come (one at a time). */
let underWay: MessageChannel | null = null;

/** Lets everything else that is waiting run first. */
const nextTask = () =>
  new Promise<void>((resolve) => {
    const c = new MessageChannel();
    underWay = c;
    c.port1.onmessage = () => {
      underWay?.port1.close();
      underWay = null;
      resolve();
    };
    c.port2.postMessage(0);
  });

/** To be called before anything else listens to `scope`. Returns what hands the messages on. */
export function keepMessages(scope: EventTarget): () => Promise<void> {
  const kept: MessageEvent[] = [];
  const handedOn = new WeakSet<Event>();
  const keep = (e: Event) => {
    if (handedOn.has(e)) return;
    e.stopImmediatePropagation();
    kept.push(e as MessageEvent);
  };
  scope.addEventListener('message', keep);
  return async () => {
    for (let e = kept.shift(); e; e = kept.shift()) {
      const again = new MessageEvent('message', {
        data: e.data as unknown,
        origin: e.origin,
        ports: [...e.ports],
      });
      handedOn.add(again);
      scope.dispatchEvent(again);
      await nextTask();
    }
    scope.removeEventListener('message', keep);
  };
}
