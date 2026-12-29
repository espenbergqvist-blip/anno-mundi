/*
 * Speed search 4: runs in the page before the game does (Playwright addInitScript). It only
 * watches: how long each picture's work takes, what is sent to the graphics chip, what is written
 * to the browser's storage, and how long a wait lasts from the click to the picture that shows it.
 */
/* global window, performance, PerformanceObserver, MessageChannel, setTimeout, WebGL2RenderingContext, IDBObjectStore */
(() => {
  const S = (window.__s4 = {
    count: false,
    frames: [],
    gl: { draws: 0, tris: 0, programs: 0, uniforms: 0, uploads: 0, uploadBytes: 0, textures: 0 },
    glFrames: [],
    bufferBytes: 0,
    imageWidth: 0,
    textureBytes: 0,
    gpu: [],
    idb: [],
    long: [],
    slow: [],
  });

  // ---- the work done for each picture ----
  const raf = window.requestAnimationFrame.bind(window);
  let frameAt = -1;
  let work = 0;
  const zero = () => {
    for (const k of Object.keys(S.gl)) S.gl[k] = 0;
  };
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      if (t !== frameAt) {
        if (frameAt >= 0) {
          S.frames.push([frameAt, work]);
          if (S.count) S.glFrames.push({ ...S.gl });
        }
        zero();
        frameAt = t;
        work = 0;
      }
      // Set by the experiment "is a turn quicker while the map stands still?": the map's own
      // drawing (called `frame` in the readable build) waits, everything else goes on.
      if (S.pauseMap && cb.name === 'frame') {
        window.requestAnimationFrame(cb);
        return;
      }
      const a = performance.now();
      try {
        cb(t);
      } finally {
        work += performance.now() - a;
      }
    });
  S.reset = () => {
    S.frames.length = S.glFrames.length = S.gpu.length = S.long.length = S.slow.length = 0;
    S.req.length = S.commits.length = S.idb.length = 0;
  };

  // ---- the graphics chip ----
  const p = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  if (p) {
    const wrap = (name, before) => {
      const f = p[name];
      p[name] = function (...a) {
        if (S.count) before.apply(this, a);
        return f.apply(this, a);
      };
    };
    const tri = (mode, n) => (mode === 4 ? n / 3 : mode === 5 || mode === 6 ? n - 2 : 0);
    wrap('drawElements', (m, n) => ((S.gl.draws += 1), (S.gl.tris += tri(m, n))));
    wrap('drawArrays', (m, f, n) => ((S.gl.draws += 1), (S.gl.tris += tri(m, n))));
    wrap(
      'drawElementsInstanced',
      (m, n, t, o, i) => ((S.gl.draws += 1), (S.gl.tris += tri(m, n) * i)),
    );
    wrap('drawArraysInstanced', (m, f, n, i) => ((S.gl.draws += 1), (S.gl.tris += tri(m, n) * i)));
    wrap('useProgram', () => (S.gl.programs += 1));
    for (const u of Object.getOwnPropertyNames(p).filter((x) => /^uniform[1-4M]/.test(x)))
      wrap(u, () => (S.gl.uniforms += 1));
    wrap('bindTexture', () => (S.gl.textures += 1));
    const size = (d) => (typeof d === 'number' ? d : d ? d.byteLength || 0 : 0);
    // The map's image before it is laid onto the screen: its width tells how sharply it is drawn.
    const rs = p.renderbufferStorageMultisample;
    p.renderbufferStorageMultisample = function (t, n, f, w, h) {
      if (w * h > 200000) S.imageWidth = w;
      return rs.call(this, t, n, f, w, h);
    };
    const bd = p.bufferData;
    p.bufferData = function (t, d, ...r) {
      S.bufferBytes += size(d);
      if (S.count) {
        S.gl.uploads += 1;
        S.gl.uploadBytes += size(d);
      }
      return bd.call(this, t, d, ...r);
    };
    wrap('bufferSubData', (t, o, d) => ((S.gl.uploads += 1), (S.gl.uploadBytes += size(d))));
  }

  // ---- the browser's storage ----
  for (const m of ['put', 'get', 'getAll', 'delete']) {
    const f = IDBObjectStore.prototype[m];
    IDBObjectStore.prototype[m] = function (...a) {
      const t0 = performance.now();
      const r = f.apply(this, a);
      const row = { op: m, at: t0, sync: performance.now() - t0, ms: null };
      const v = a[0];
      if (m === 'put' && v && v.bytes) row.bytes = v.bytes.length;
      r.addEventListener('success', () => (row.ms = performance.now() - t0));
      S.idb.push(row);
      return r;
    };
  }

  // ---- what the page asks the game worker, how long each answer takes, and its unpacking ----
  S.req = [];
  S.lastAnswer = 0;
  const open = new Map();
  const sizeOf = (v) => {
    if (v == null) return 0;
    if (ArrayBuffer.isView(v)) return v.byteLength;
    try {
      return JSON.stringify(v).length;
    } catch {
      return -1;
    }
  };
  const W = window.Worker;
  window.Worker = class extends W {
    constructor(...a) {
      super(...a);
      this.addEventListener('message', (ev) => {
        const got = performance.now();
        const d = ev.data; // the answer is unpacked here
        const after = performance.now();
        const r = d && open.get(d.id);
        if (!r) return;
        open.delete(d.id);
        r.got = got;
        r.unpack = after - got;
        if (S.count) r.size = sizeOf(d.value);
        S.lastAnswer = after;
      });
    }
    postMessage(m, ...r) {
      if (m && m.id && m.type) {
        const row = {
          name: (m.path || []).join('.') || m.type,
          at: performance.now(),
          got: null,
          unpack: 0,
        };
        open.set(m.id, row);
        S.req.push(row);
      }
      return super.postMessage(m, ...r);
    }
  };
  S.waiting = () => open.size;

  // ---- how often React draws the page again, and how many parts of it ----
  S.commits = [];
  const drawn = (f, out) => {
    for (let c = f.child; c; c = c.sibling) {
      const old = c.alternate;
      if ((c.tag === 0 || c.tag === 1 || c.tag === 11 || c.tag === 15) && (!old || c.flags & 1))
        out.n++;
      if (!old || old.child !== c.child) drawn(c, out);
    }
  };
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(),
    supportsFiber: true,
    inject: () => 1,
    checkDCE() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    onCommitFiberRoot(id, root) {
      const row = [performance.now(), 0];
      if (S.count) {
        const out = { n: 0 };
        drawn(root.current, out);
        row[1] = out.n;
      }
      S.commits.push(row);
    },
  };

  // ---- stalls and slow answers ----
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        S.long.push([Math.round(e.startTime), Math.round(e.duration)]);
    }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        S.slow.push([
          e.name,
          Math.round(e.startTime),
          Math.round(e.duration),
          Math.round(e.processingEnd - e.processingStart),
        ]);
    }).observe({ type: 'event', durationThreshold: 16 });
  } catch {
    /* another engine */
  }

  // ---- one wait: from the click (or key) to the first picture after `done` holds ----
  let armed = null;
  const begin = () => {
    if (!armed || armed.t0) return;
    const w = armed;
    w.t0 = S.t0 = performance.now();
    S.name = w.name;
    performance.mark(`s4a:${w.name}`);
    const look = () => {
      let ok;
      try {
        ok = w.done();
      } catch {
        ok = false;
      }
      const now = performance.now();
      if (ok) {
        // The change is on the page; the wait ends once this picture has been drawn.
        armed = null;
        const ch = new MessageChannel();
        ch.port1.onmessage = () => {
          performance.mark(`s4b:${w.name}`);
          ch.port1.close();
          w.resolve(performance.now() - w.t0);
        };
        ch.port2.postMessage(0);
      } else if (now - w.t0 > w.limit) {
        armed = null;
        w.resolve(null);
      } else raf(look);
    };
    raf(look);
  };
  for (const e of ['pointerdown', 'keydown'])
    window.addEventListener(e, () => armed && armed.on === e && begin(), true);
  window.addEventListener('pointerup', () => armed && armed.on === 'pointerup' && begin(), true);
  window.addEventListener('contextmenu', () => armed && armed.on === 'pointerup' && begin(), true);
  /** Arms a wait that starts with the next `on` event; `S.result` gives its length. */
  S.arm = (name, done, on, limit) => {
    S.result = new Promise((resolve) => {
      armed = { name, done: new Function(`return (${done})`), on, limit, resolve, t0: 0 };
    });
  };
  /** Starts a wait now by running `start` (page code) and gives its length. */
  S.run = (name, start, done, limit) => {
    S.arm(name, done, 'none', limit);
    const r = S.result;
    begin();
    new Function(start)();
    return r;
  };
  /**
   * Waits until the page has every answer it asked for and nothing long has run for `quiet` ms.
   * Gives the time from the start of the last wait to the end of that work.
   */
  S.settled = (quiet, limit) =>
    new Promise((resolve) => {
      const t0 = performance.now();
      let last = Math.max(S.t0 || t0, S.lastAnswer);
      let prev = t0;
      const step = () => {
        const now = performance.now();
        if (now - prev > 40 || open.size) last = now;
        if (S.commits.length) last = Math.max(last, S.commits[S.commits.length - 1][0]);
        prev = now;
        if (now - last > quiet || now - t0 > limit) {
          performance.mark(`s4c:${S.name}`, { startTime: last });
          resolve(last - S.t0);
        } else setTimeout(step, 8);
      };
      step();
    });
})();
