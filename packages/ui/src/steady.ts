import {
  createContext,
  createElement,
  memo,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ComponentType,
  type FunctionComponent,
} from 'react';

/**
 * Speed pass 5 (December 2026): parts of the page that are drawn again only when what they show
 * has changed. The page holds about a hundred pieces of state; each change of one of them used to
 * draw the top bar, the list of towns, the open window and the turn summary again.
 */

type Props = Readonly<Record<string, unknown>>;
type Call = (...args: unknown[]) => unknown;

/** Handlers are told by their names, as everywhere in the interface: `onSave`, `onPick`, … */
const HANDLER = /^on[A-Z]/;

/**
 * What a part is drawn from: everything it shows as it is, and for each handler a stand-in that
 * stays the same for good and calls the handler of the latest drawing. So a handler made anew does
 * not draw the part again, and a click never acts on old values. (Any other function counts as
 * something shown: it may be called while drawing.)
 */
export function steadyProps(
  props: Props,
  latest: { readonly current: Props },
  calls: Map<string, Call>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props)) {
    if (typeof value !== 'function' || !HANDLER.test(name)) {
      out[name] = value;
      continue;
    }
    let call = calls.get(name);
    if (!call) {
      call = (...args) => {
        const now = latest.current[name];
        return typeof now === 'function' ? (now as Call)(...args) : undefined;
      };
      calls.set(name, call);
    }
    out[name] = call;
  }
  return out;
}

/**
 * What parts read behind their props' back: the year and the rulers behind coats of arms and faces,
 * the player's keys in the hints. The page hands down a new value whenever one of them may have
 * changed, and then every part is drawn again.
 */
export const DrawnFrom = createContext<unknown>(null);

/** The same part, drawn again only when something it shows is another value than before. */
export function steady<P extends object>(Part: FunctionComponent<P>): FunctionComponent<P> {
  const Quiet = memo(Part) as unknown as ComponentType<Record<string, unknown>>;
  function Steady(props: P) {
    const latest = useRef(props as Props);
    const calls = useRef<Map<string, Call> | null>(null);
    calls.current ??= new Map();
    const drawnFrom = useContext(DrawnFrom);
    useLayoutEffect(() => {
      latest.current = props as Props;
    });
    return createElement(Quiet, {
      ...steadyProps(props as Props, latest, calls.current),
      drawnFrom,
    });
  }
  Steady.displayName = `Steady(${Part.displayName ?? Part.name})`;
  return Steady;
}

/**
 * Whether two answers of the worker (plain data) say the same. Asked before an answer is taken:
 * after each order every list comes anew, and mostly nothing in it has changed.
 */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const names = Object.keys(x);
  if (names.length !== Object.keys(y).length) return false;
  // (Anything but plain lists and records, such as a Map, counts as changed.)
  if (!Array.isArray(a) && Object.getPrototypeOf(a) !== Object.prototype) return false;
  return names.every((name) => Object.hasOwn(y, name) && sameData(x[name], y[name]));
}

/** A value that single parts of the page watch by themselves, without the page being drawn again. */
export interface Watched<T> {
  get(): T;
  set(value: T): void;
  watch(told: () => void): () => void;
}

export function watched<T>(first: T): Watched<T> {
  let value = first;
  const watchers = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const told of [...watchers]) told();
    },
    watch(told) {
      watchers.add(told);
      return () => watchers.delete(told);
    },
  };
}

export function useWatched<T>(w: Watched<T>): T {
  return useSyncExternalStore(w.watch, w.get);
}
