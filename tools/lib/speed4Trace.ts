/**
 * Speed search 4: reads a recording made by Chromium's profiler (Playwright's startTracing) and
 * splits each wait, marked by tools/lib/speed4Probe.js, into plain-named kinds of work, for the
 * page and for the game worker. Needs the readable build of tools/speed4-vite-prof.config.ts.
 */
import { SourceMap } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Ev {
  name: string;
  cat?: string;
  ph: string;
  ts: number;
  dur?: number;
  pid: number;
  tid: number;
  id?: string;
  args?: Record<string, unknown>;
}
interface Frame {
  fn: string;
  file: string;
}
interface Node {
  frame: Frame;
  parent: number | null;
}
interface Seg {
  a: number;
  b: number;
  kind: string;
  node: number | null;
}
export interface WaitSplit {
  name: string;
  /** Until the change is on the screen, ms. */
  ms: number;
  /** Until every answer has arrived and the page is quiet, ms. */
  settledMs: number | null;
  /** What the wait was waiting for, ms by kind (the worker first, then the page). */
  waitedFor: Record<string, number>;
  /** The same for the time from the first picture to quiet. */
  after: Record<string, number>;
  page: Record<string, number>;
  worker: Record<string, number>;
  /** Share of the wait with a named cause, percent. */
  explainedPct: number;
  workerTree: string[];
  pageTop: [string, number][];
  workerTop: [string, number][];
}

const NATIVE: [RegExp, string][] = [
  [/^(Layout|UpdateLayoutTree|RecalcStyle|InvalidateLayout|ScheduleStyleRecalculation)$/, 'layout'],
  [
    /^(PrePaint|Paint|Layerize|Commit|UpdateLayer|CompositeLayers|HitTest|UpdateLayerTree|PaintImage|Decode Image|Decode LazyPixelRef|IntersectionObserverController::computeIntersections)$/,
    'painting',
  ],
  [/^(MinorGC|MajorGC|V8\.GC|BlinkGC|CppGC)/, 'clearing memory'],
  [
    /^(ParseHTML|EvaluateScript|v8\.compile|v8\.compileModule|v8\.evaluateModule|V8\.CompileCode)/,
    'reading code',
  ],
];

function kindOfFile(file: string, fn: string, worker: boolean): string {
  if (/node_modules\/(three|postprocessing|@types\/three)/.test(file)) return 'map drawing';
  if (/packages\/render3d\//.test(file)) return 'map drawing';
  if (/packages\/render\/|node_modules\/(pixi\.js|@pixi|pixi)/.test(file)) return '2D map drawing';
  if (/node_modules\/(react|react-dom|scheduler)\//.test(file)) return 'React';
  if (/node_modules\/zod\//.test(file)) return 'checking data';
  if (/node_modules\/comlink\//.test(file)) return 'copying';
  if (/node_modules\/fflate\//.test(file)) return 'packing';
  if (/node_modules\/idb\//.test(file)) return 'storage';
  if (/packages\/ai\//.test(file)) return 'computer realms';
  if (/packages\/sim\//.test(file)) return 'rules';
  if (/packages\/audio\//.test(file)) return 'sound';
  if (/packages\/ui\//.test(file)) return worker ? 'answers' : 'windows';
  if (/packages\/app\//.test(file)) return worker ? 'answers' : 'page logic';
  if (/^data\/|\.json$/.test(file)) return 'reading data';
  if (/speed4Probe/.test(file)) return 'stopwatch';
  return fn ? 'other code' : 'browser';
}

export function readTrace(
  file: string | Buffer,
  dist: string,
  first: 'worker' | 'page' = 'worker',
) {
  const raw = JSON.parse(
    typeof file === 'string' ? readFileSync(file, 'utf8') : file.toString(),
  ) as { traceEvents: Ev[] } | Ev[];
  const events = Array.isArray(raw) ? raw : raw.traceEvents;
  const maps = new Map<string, SourceMap | null>();
  const mapFor = (url: string) => {
    const name = url.split('/').pop()!.split('?')[0]!;
    if (!maps.has(name)) {
      const p = join(dist, 'assets', `${name}.map`);
      maps.set(name, existsSync(p) ? new SourceMap(JSON.parse(readFileSync(p, 'utf8'))) : null);
    }
    return maps.get(name)!;
  };
  const known = new Map<string, Frame>();
  const frameOf = (cf: {
    functionName: string;
    url?: string;
    lineNumber?: number;
    columnNumber?: number;
  }): Frame => {
    const key = `${cf.url ?? ''}|${cf.lineNumber ?? -1}|${cf.columnNumber ?? -1}|${cf.functionName}`;
    const had = known.get(key);
    if (had) return had;
    let f: Frame = { fn: cf.functionName, file: '' };
    if (cf.url && /^https?:/.test(cf.url)) {
      const m = mapFor(cf.url);
      const e = m?.findEntry(cf.lineNumber ?? 0, cf.columnNumber ?? 0) as
        { originalSource?: string } | undefined;
      const src = e?.originalSource ?? cf.url.split('/').pop()!;
      const at = Math.max(src.lastIndexOf('/packages/'), src.lastIndexOf('/node_modules/'));
      f = {
        fn: cf.functionName,
        file: (at >= 0 ? src.slice(at + 1) : src).replace(/^.*\/data\//, 'data/'),
      };
    } else if (!cf.url && /pointerdown|__s4/.test(cf.functionName)) f.file = 'speed4Probe';
    known.set(key, f);
    return f;
  };

  // ---- the profiles, one per thread ----
  const threads = new Map<
    string,
    {
      pid: number;
      tid: number;
      start: number;
      nodes: Map<number, Node>;
      samples: number[];
      deltas: number[];
    }
  >();
  for (const e of events)
    if (e.name === 'Profile' && e.id !== undefined) {
      const start = (e.args?.['data'] as { startTime: number }).startTime;
      threads.set(`${e.pid}|${e.id}`, {
        pid: e.pid,
        tid: e.tid,
        start,
        nodes: new Map(),
        samples: [],
        deltas: [],
      });
    }
  const chunks = events.filter((e) => e.name === 'ProfileChunk').sort((a, b) => a.ts - b.ts);
  for (const e of chunks) {
    const t = threads.get(`${e.pid}|${e.id}`);
    if (!t) continue;
    const d = e.args?.['data'] as {
      cpuProfile?: {
        nodes?: { id: number; parent?: number; callFrame: Parameters<typeof frameOf>[0] }[];
        samples?: number[];
      };
      timeDeltas?: number[];
    };
    for (const n of d.cpuProfile?.nodes ?? [])
      t.nodes.set(n.id, { frame: frameOf(n.callFrame), parent: n.parent ?? null });
    t.samples.push(...(d.cpuProfile?.samples ?? []));
    t.deltas.push(...(d.timeDeltas ?? []));
  }
  const workerTids = new Set(
    events
      .filter((e) => e.name === 'thread_name' && /DedicatedWorker/.test(String(e.args?.['name'])))
      .map((e) => `${e.pid}|${e.tid}`),
  );

  // ---- the marks ----
  const marks = events.filter(
    (e) => /^s4[abc]:/.test(e.name) && /blink\.user_timing/.test(e.cat ?? ''),
  );
  const pageKey = marks.length ? `${marks[0]!.pid}|${marks[0]!.tid}` : '';

  const native = new Map<string, { a: number; b: number; kind: string }[]>();
  const running = new Map<string, { a: number; b: number }[]>();
  for (const e of events) {
    if (e.ph !== 'X' || !e.dur) continue;
    const k = `${e.pid}|${e.tid}`;
    if (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') {
      if (!running.has(k)) running.set(k, []);
      running.get(k)!.push({ a: e.ts, b: e.ts + e.dur });
      continue;
    }
    const hit = NATIVE.find(([re]) => re.test(e.name));
    if (!hit) continue;
    if (!native.has(k)) native.set(k, []);
    native.get(k)!.push({ a: e.ts, b: e.ts + e.dur, kind: hit[1] });
  }
  for (const l of [...native.values(), ...running.values()]) l.sort((x, y) => x.a - y.a);
  const inside = <T extends { a: number; b: number }>(l: T[] | undefined, t: number): T | null => {
    if (!l) return null;
    let lo = 0;
    let hi = l.length - 1;
    let best = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (l[m]!.a <= t) {
        best = m;
        lo = m + 1;
      } else hi = m - 1;
    }
    for (let i = best; i >= 0 && i > best - 40; i--) if (l[i]!.b >= t) return l[i]!;
    return null;
  };

  /** One thread's time as pieces, each with its kind of work. */
  const pieces = (want: 'page' | 'worker') => {
    const out: { segs: Seg[]; nodes: Map<number, Node> }[] = [];
    for (const t of threads.values()) {
      const k = `${t.pid}|${t.tid}`;
      const isWorker = workerTids.has(k);
      if (want === 'worker' ? !isWorker || !pageKey.startsWith(`${t.pid}|`) : k !== pageKey)
        continue;
      const segs: Seg[] = [];
      let at = t.start;
      for (let i = 0; i < t.samples.length; i++) {
        at += t.deltas[i] ?? 0;
        const next = i + 1 < t.deltas.length ? at + t.deltas[i + 1]! : at + 200;
        const id = t.samples[i]!;
        const n = t.nodes.get(id);
        const fn = n?.frame.fn ?? '';
        let kind: string;
        if (fn === '(idle)') kind = 'idle';
        else if (fn === '(garbage collector)') kind = 'clearing memory';
        else if (fn === '(program)' || fn === '(root)') {
          const nat = inside(native.get(k), at);
          kind = nat ? nat.kind : inside(running.get(k), at) ? 'browser' : 'idle';
        } else {
          kind = '';
          for (let m: number | null = id; m !== null;) {
            const x: Node | undefined = t.nodes.get(m);
            if (!x) break;
            if (!x.frame.file && /^(postMessage|get data)$/.test(x.frame.fn)) {
              kind = 'copying';
              break;
            }
            if (x.frame.file) {
              kind = kindOfFile(x.frame.file, x.frame.fn, isWorker);
              break;
            }
            m = x.parent;
          }
          if (!kind) kind = inside(native.get(k), at)?.kind ?? 'browser';
        }
        segs.push({ a: at, b: Math.max(at, next), kind, node: id });
      }
      out.push({ segs, nodes: t.nodes });
    }
    return out[0] ?? { segs: [], nodes: new Map<number, Node>() };
  };
  const page = pieces('page');
  const worker = pieces('worker');

  const clip = (segs: Seg[], a: number, b: number) => {
    const out: Seg[] = [];
    let lo = 0;
    let hi = segs.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (segs[m]!.b < a) lo = m + 1;
      else hi = m;
    }
    for (let i = lo; i < segs.length && segs[i]!.a < b; i++) {
      const s = segs[i]!;
      const x = Math.max(a, s.a);
      const y = Math.min(b, s.b);
      if (y > x) out.push({ ...s, a: x, b: y });
    }
    return out;
  };
  const sum = (segs: Seg[]) => {
    const out: Record<string, number> = {};
    for (const s of segs) out[s.kind] = (out[s.kind] ?? 0) + (s.b - s.a) / 1000;
    return tidy(out);
  };
  const tidy = (o: Record<string, number>) =>
    Object.fromEntries(
      Object.entries(o)
        .map(([k, v]) => [k, Math.round(v * 10) / 10] as [string, number])
        .filter(([, v]) => v >= 0.1)
        .sort((x, y) => y[1] - x[1]),
    );
  /** What the wait was waiting for: at each moment the first thread's work, else the other's. */
  const waitedFor = (a: number, b: number) => {
    const w = clip(worker.segs, a, b).filter((s) => s.kind !== 'idle');
    const p = clip(page.segs, a, b).filter((s) => s.kind !== 'idle');
    const [one, two, n1, n2] =
      first === 'worker' ? [w, p, 'worker: ', 'page: '] : [p, w, 'page: ', 'worker: '];
    const out: Record<string, number> = {};
    let covered = 0;
    const add = (k: string, us: number) => (out[k] = (out[k] ?? 0) + us / 1000);
    for (const s of one) {
      add(n1 + s.kind, s.b - s.a);
      covered += s.b - s.a;
    }
    let i = 0;
    for (const s of two) {
      let x = s.a;
      while (i < one.length && one[i]!.b <= x) i++;
      for (let j = i; j < one.length && one[j]!.a < s.b; j++) {
        if (one[j]!.a > x) {
          add(n2 + s.kind, one[j]!.a - x);
          covered += one[j]!.a - x;
        }
        x = Math.max(x, one[j]!.b);
      }
      if (x < s.b) {
        add(n2 + s.kind, s.b - x);
        covered += s.b - x;
      }
    }
    if (b - a > covered) add('nothing running', b - a - covered);
    return tidy(out);
  };
  const label = (f: Frame) =>
    `${f.fn || '(unnamed)'} [${f.file.replace(/^packages\//, '').replace(/^node_modules\//, '~')}]`;
  const inclusive = (
    t: { segs: Seg[]; nodes: Map<number, Node> },
    a: number,
    b: number,
    n: number,
  ) => {
    const out = new Map<string, number>();
    for (const s of clip(t.segs, a, b)) {
      const seen = new Set<string>();
      for (let m: number | null = s.node; m !== null;) {
        const x: Node | undefined = t.nodes.get(m);
        if (!x) break;
        if (x.frame.file) {
          const l = label(x.frame);
          if (!seen.has(l)) {
            seen.add(l);
            out.set(l, (out.get(l) ?? 0) + (s.b - s.a) / 1000);
          }
        }
        m = x.parent;
      }
    }
    return [...out]
      .map(([k, v]) => [k, Math.round(v * 10) / 10] as [string, number])
      .sort((x, y) => y[1] - x[1])
      .slice(0, n);
  };
  /** The worker's calls from the outside in, with every branch above `min` percent of the wait. */
  const tree = (
    t: { segs: Seg[]; nodes: Map<number, Node> },
    a: number,
    b: number,
    min: number,
  ) => {
    interface T {
      us: number;
      kids: Map<string, T>;
    }
    const root: T = { us: 0, kids: new Map() };
    for (const s of clip(t.segs, a, b)) {
      if (s.kind === 'idle') continue;
      const path: string[] = [];
      for (let m: number | null = s.node; m !== null;) {
        const x: Node | undefined = t.nodes.get(m);
        if (!x) break;
        if (x.frame.file && !/comlink|speed4Probe/.test(x.frame.file)) path.push(label(x.frame));
        else if (x.frame.fn === '(garbage collector)') path.push('(clearing memory)');
        else if (/^(postMessage|get data)$/.test(x.frame.fn)) path.push('(copying)');
        m = x.parent;
      }
      let at = root;
      at.us += s.b - s.a;
      for (const p of path.reverse().slice(0, 7)) {
        let k = at.kids.get(p);
        if (!k) at.kids.set(p, (k = { us: 0, kids: new Map() }));
        k.us += s.b - s.a;
        at = k;
      }
    }
    const out: string[] = [];
    const walk = (x: T, depth: number) => {
      for (const [k, v] of [...x.kids].sort((p, q) => q[1].us - p[1].us)) {
        if (v.us < ((b - a) * min) / 100) continue;
        out.push(`${'  '.repeat(depth)}${(v.us / 1000).toFixed(1)} ms  ${k}`);
        walk(v, depth + 1);
      }
    };
    walk(root, 0);
    return out;
  };

  const waits: WaitSplit[] = [];
  for (const m of marks.filter((e) => e.name.startsWith('s4a:'))) {
    const name = m.name.slice(4);
    const end = marks.find((e) => e.name === `s4b:${name}` && e.ts >= m.ts);
    if (!end) continue;
    const quiet = marks.find((e) => e.name === `s4c:${name}` && e.ts >= m.ts);
    const wf = waitedFor(m.ts, end.ts);
    const ms = (end.ts - m.ts) / 1000;
    const c = quiet && quiet.ts > end.ts ? quiet.ts : null;
    waits.push({
      name,
      ms: Math.round(ms * 10) / 10,
      settledMs: quiet ? Math.round((quiet.ts - m.ts) / 100) / 10 : null,
      waitedFor: wf,
      after: c ? waitedFor(end.ts, c) : {},
      page: sum(clip(page.segs, m.ts, end.ts)),
      worker: sum(clip(worker.segs, m.ts, end.ts)),
      explainedPct: Math.round(100 - ((wf['nothing running'] ?? 0) * 100) / Math.max(0.1, ms)),
      workerTree: tree(worker, m.ts, c ?? end.ts, 2),
      pageTop: inclusive(page, m.ts, c ?? end.ts, 45),
      workerTop: inclusive(worker, m.ts, c ?? end.ts, 45),
    });
  }
  return { waits, events, page, worker, clip, sum, inclusive, tree, waitedFor };
}
