/**
 * What `tools/soldier-shots.ts` adds to the page of a built game, from outside, so that it works the
 * same on every build, old and new, however the figures are made:
 *
 * - a clock that can be stopped and moved on by hand (`performance.now` and the time each picture is
 *   given), so that a march is the same still for still;
 * - the scene and the renderer, which three.js hands to its developer tools, for counting triangles,
 *   drawing calls and memory;
 * - the ground seen from below: only what lies within a hair of it is drawn, so that each foot on the
 *   ground is a patch that must not move while it is there. How far it does move is foot sliding.
 *
 * `install` runs inside the page, before the game.
 */
import type { Browser, Page } from '@playwright/test';
import type * as THREE from 'three';

/** One foot on the ground, followed from still to still. */
export interface Track {
  /** Seconds on the ground, and how far it slid meanwhile (tiles). */
  sec: number;
  slid: number;
  /** How far the army went in that time (tiles). */
  gone: number;
  /** Largest size of the patch, in picture points. */
  area: number;
}
export interface Counts {
  /** Triangles and drawing calls of one picture, shadows and all. */
  triangles: number;
  calls: number;
  /** The same without the picture of shadows. */
  trianglesPlain: number;
  callsPlain: number;
  /** Shapes and pictures on the graphics chip, and their size in bytes. */
  shapes: number;
  textures: number;
  shapeBytes: number;
  textureBytes: number;
}
export interface Hooks {
  /** Stops the clock at this millisecond (never back: then it stays where it is). */
  hold(ms: number): number;
  /** Moves the stopped clock on, and draws. */
  advance(ms: number): Promise<void>;
  release(): void;
  /** Milliseconds the page worked on each picture since the last call, and for real. */
  work(): number[];
  counts(): Promise<Counts>;
  /** Hides flags, plates and emblems (for the naming test). */
  signs(on: boolean): void;
  /** Turns every army to face this way (degrees to the left of east), to be seen from the front. */
  turn(degrees: number): void;
  /**
   * The patches on the ground in `steps` stills of `stepMs`, followed. `nailed`: the figures are
   * kept where they are while the measuring goes on with the march, to prove that it finds nothing.
   */
  feet(id: string, steps: number, stepMs: number, scale: number, nailed: boolean): Promise<Feet>;
}
export interface Feet {
  tracks: Track[];
  /** How far the patches moved over how far the army moved, all stills together (1: statues). */
  slide: number;
  speed: number;
  /** Mean share of the army's look from below that touches the ground, in picture points. */
  area: number;
  /** Lowest and highest place of the army during the walk. */
  ground: [number, number];
  /** The first stills as pictures (data URLs), to see what was measured. */
  pictures: string[];
}
type HookWindow = { __sol: Hooks };
export const hooks = (page: Page) => ({
  hold: (ms: number) => page.evaluate((t) => (window as unknown as HookWindow).__sol.hold(t), ms),
  advance: (ms: number) =>
    page.evaluate((t) => (window as unknown as HookWindow).__sol.advance(t), ms),
  release: () => page.evaluate(() => (window as unknown as HookWindow).__sol.release()),
  work: () => page.evaluate(() => (window as unknown as HookWindow).__sol.work()),
  counts: () => page.evaluate(() => (window as unknown as HookWindow).__sol.counts()),
  signs: (on: boolean) =>
    page.evaluate((o) => (window as unknown as HookWindow).__sol.signs(o), on),
  turn: (d: number) => page.evaluate((a) => (window as unknown as HookWindow).__sol.turn(a), d),
  feet: (id: string, steps: number, stepMs: number, scale: number, nailed: boolean) =>
    page.evaluate(
      ([i, n, t, s, k]) => (window as unknown as HookWindow).__sol.feet(i, n, t, s, k),
      [id, steps, stepMs, scale, nailed] as const,
    ),
});

/** Every page of this browser gets the hooks. */
export function hookInto(browser: Browser, calm: boolean): void {
  const open = browser.newPage.bind(browser);
  browser.newPage = async (o) => {
    const page = await open({ ...o, ...(calm ? { reducedMotion: 'reduce' as const } : {}) });
    // (The tool's translator marks functions with this helper, which a page does not have.)
    await page.addInitScript('globalThis.__name = (f) => f');
    await page.addInitScript(install);
    return page;
  };
}

function install(): void {
  // ---- the clock ----
  const realNow = performance.now.bind(performance);
  const realFrame = window.requestAnimationFrame.bind(window);
  let held: number | null = null;
  let ahead = 0;
  performance.now = () => held ?? realNow() + ahead;
  let costs: number[] = [];
  let costAt = -1;
  window.requestAnimationFrame = (f) =>
    realFrame((t) => {
      const from = realNow();
      try {
        f(held ?? t + ahead);
      } finally {
        // (All that is asked for in one refresh of the screen counts as one picture.)
        const ms = realNow() - from;
        if (t === costAt) costs[costs.length - 1]! += ms;
        else costs.push(ms);
        costAt = t;
      }
    });
  /** Two refreshes of the screen: the picture asked for has been drawn. */
  const drawn = () =>
    new Promise<void>((done) => {
      realFrame(() => realFrame(() => realFrame(() => done())));
    });

  // ---- the scene ----
  const scenes: THREE.Scene[] = [];
  const renderers: THREE.WebGLRenderer[] = [];
  const tools = new EventTarget();
  tools.addEventListener('observe', (e) => {
    const o = (e as CustomEvent<unknown>).detail as Partial<THREE.Scene & THREE.WebGLRenderer>;
    if (o.isScene) scenes.push(o as THREE.Scene);
    else if (o.domElement) renderers.push(o as THREE.WebGLRenderer);
  });
  (window as unknown as { __THREE_DEVTOOLS__: EventTarget }).__THREE_DEVTOOLS__ = tools;
  interface View {
    debugGfx(o: Record<string, unknown>): void;
    debugArmies(): { id: string; x: number; z: number }[];
  }
  const view = () => (window as unknown as { __anno: { view: View } }).__anno.view;
  const sunOf = (s: THREE.Scene) =>
    s.children.find((c) => (c as THREE.DirectionalLight).isDirectionalLight) as
      THREE.DirectionalLight | undefined;
  /** The map itself (effects have scenes of their own). */
  const world = (): { scene: THREE.Scene; renderer: THREE.WebGLRenderer } => {
    const scene = scenes.filter(sunOf).sort((a, b) => b.children.length - a.children.length)[0];
    const renderer = renderers.find((r) => r.domElement.getAttribute('aria-label') === 'World map');
    if (!scene || !renderer) throw new Error('the scene of the map was not found');
    return { scene, renderer };
  };
  type Drawn = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
  const eachMesh = (o: THREE.Object3D, f: (m: Drawn) => void) =>
    o.traverse((k) => {
      if ((k as Drawn).geometry) f(k as Drawn);
    });
  /** The group of the scene in which the army's own group lies. */
  const armyOf = (id: string): THREE.Object3D => {
    const at = view()
      .debugArmies()
      .find((a) => a.id === id);
    if (!at) throw new Error(`no army ${id}`);
    for (const root of world().scene.children)
      for (const o of root.children)
        if (
          Math.abs(o.position.z - at.z) < 1e-4 &&
          Math.abs(o.scale.x - 1) > 0.5 &&
          Math.abs(((((o.position.x - at.x) % 1440) + 2160) % 1440) - 720) < 1e-3
        )
          return o;
    throw new Error(`the figures of army ${id} were not found in the scene`);
  };

  // ---- counting ----
  let sum = { triangles: 0, calls: 0 };
  let armed = false;
  const arm = () => {
    if (armed) return;
    armed = true;
    const { renderer } = world();
    const render = renderer.render.bind(renderer);
    renderer.render = (s, c) => {
      render(s, c);
      sum.triangles += renderer.info.render.triangles;
      sum.calls += renderer.info.render.calls;
    };
  };
  /** One refresh of the screen has come and gone, with the page's own turn in it. */
  const refreshed = () =>
    new Promise<void>((done) => {
      realFrame(() => setTimeout(done, 0));
    });
  /** What one picture takes, exactly: counted from the end of one refresh to the end of the next. */
  const picture = async (gfx: Record<string, unknown>) => {
    view().debugGfx(gfx);
    await drawn();
    await refreshed();
    view().debugGfx(gfx);
    sum = { triangles: 0, calls: 0 };
    await refreshed();
    return { ...sum };
  };
  const counts = async (): Promise<Counts> => {
    arm();
    const { scene, renderer } = world();
    const shown = await picture({});
    const sun = sunOf(scene)!;
    const had = sun.castShadow;
    const plain = had ? await picture({ shadows: false }) : shown;
    if (had) view().debugGfx({ shadows: true });
    const buffers = new Set<object>();
    const textures = new Set<THREE.Texture>();
    let shapeBytes = 0;
    const add = (
      a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null | undefined,
    ) => {
      if (!a) return;
      // (Some shapes let go of their numbers once the graphics chip has them.)
      const array = (a as THREE.InterleavedBufferAttribute).data?.array ?? a.array ?? null;
      const key: object = array ?? a;
      if (buffers.has(key)) return;
      buffers.add(key);
      shapeBytes += array ? array.byteLength : a.count * a.itemSize * 4;
    };
    eachMesh(scene, (m) => {
      for (const a of Object.values(m.geometry.attributes)) add(a);
      add(m.geometry.index);
      const many = m as unknown as THREE.InstancedMesh;
      if (many.isInstancedMesh) {
        add(many.instanceMatrix);
        add(many.instanceColor);
      }
      for (const mat of Array.isArray(m.material) ? m.material : [m.material])
        for (const v of [
          ...Object.values(mat),
          ...Object.values((mat as THREE.ShaderMaterial).uniforms ?? {}).map((u) => u?.value),
        ])
          if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
    });
    let textureBytes = 0;
    for (const t of textures) {
      const i = t.image as { width?: number; height?: number; depth?: number } | undefined;
      // (Four bytes a point, and a third more for the smaller copies.)
      textureBytes +=
        (i?.width ?? 0) * (i?.height ?? 0) * (i?.depth ?? 1) * 4 * (t.generateMipmaps ? 4 / 3 : 1);
    }
    return {
      ...shown,
      trianglesPlain: plain.triangles,
      callsPlain: plain.calls,
      shapes: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      shapeBytes,
      textureBytes: Math.round(textureBytes),
    };
  };

  // ---- feet ----
  interface Patch {
    points: number[];
    area: number;
  }
  const N = 1024;
  /** Patches smaller than this are butts of spears and the like. */
  const LEAST = 60;
  const patches = (mask: Uint8Array): Patch[] => {
    const seen = new Uint8Array(mask.length);
    const out: Patch[] = [];
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || seen[i]) continue;
      const points = [i];
      seen[i] = 1;
      for (let k = 0; k < points.length; k++) {
        const p = points[k]!;
        const x = p % N;
        for (const q of [x ? p - 1 : -1, x < N - 1 ? p + 1 : -1, p - N, p + N])
          if (q >= 0 && q < mask.length && mask[q] && !seen[q]) {
            seen[q] = 1;
            points.push(q);
          }
      }
      if (points.length >= LEAST) out.push({ points, area: points.length });
    }
    return out;
  };
  const feet = async (
    id: string,
    steps: number,
    stepMs: number,
    scale: number,
    nailed: boolean,
  ): Promise<Feet> => {
    const { scene, renderer } = world();
    const army = armyOf(id);
    const root = army.parent!;
    const sun = sunOf(scene)!;
    if (!sun.shadow.map) throw new Error('no shadow map to take the pattern of a target from');
    type Target = THREE.WebGLRenderTarget;
    const target = new (sun.shadow.map.constructor as new (w: number, h: number) => Target)(N, N);
    const eye = sun.shadow.camera.clone();
    /** Width of the picture from below (tiles), and of one point of it. */
    const wide = 0.5 * scale;
    const point = wide / N;
    Object.assign(eye, { left: -wide / 2, right: wide / 2, top: wide / 2, bottom: -wide / 2 });
    Object.assign(eye, { near: 0.5, far: 1 + 0.0016 * scale, zoom: 1, parent: null });
    eye.updateProjectionMatrix();
    const bytes = new Uint8Array(N * N * 4);
    const nail = nailed ? army.position.clone() : null;
    /** What touches the ground round the army now. */
    const look = (): { mask: Uint8Array; x: number; z: number; y: number } => {
      // (Moved by whole points only, so that what lies still on the ground does not shimmer.)
      const px = Math.round(army.position.x / point);
      const pz = Math.round(army.position.z / point);
      eye.position.set(px * point, army.position.y - 1, pz * point);
      // Looking straight up, north at the top of the picture.
      eye.up.set(0, 0, -1);
      eye.lookAt(px * point, army.position.y + 1, pz * point);
      eye.updateMatrixWorld(true);
      if (nail) eye.position.y = nail.y - 1;
      eye.updateMatrixWorld(true);
      const was = scene.children.map((c) => c.visible);
      for (const c of scene.children) c.visible = c === root || (c as THREE.Light).isLight === true;
      const through: THREE.Object3D[] = [];
      // (Shadows, tracks and dust on the ground are not feet.)
      root.traverse((m) => {
        const mat = (m as Drawn).material as THREE.Material | undefined;
        // (People are drawn among the transparent things, but nothing shows through them: crowd.ts.)
        const people = m.parent?.userData['crowd'] !== undefined;
        if (m.visible && !people && (mat?.transparent === true || m.userData['notFeet'] === true)) {
          m.visible = false;
          through.push(m);
        }
      });
      const { background, fog } = scene;
      scene.background = scene.fog = null;
      const before = renderer.getRenderTarget();
      const alpha = renderer.getClearAlpha();
      const auto = renderer.autoClear;
      renderer.autoClear = true;
      renderer.setClearAlpha(0);
      renderer.setRenderTarget(target);
      renderer.clear();
      const there = army.position.clone();
      if (nail) army.position.copy(nail);
      renderer.render(scene, eye);
      army.position.copy(there);
      renderer.readRenderTargetPixels(target, 0, 0, N, N, bytes);
      renderer.setRenderTarget(before);
      renderer.setClearAlpha(alpha);
      renderer.autoClear = auto;
      Object.assign(scene, { background, fog });
      scene.children.forEach((c, i) => (c.visible = was[i]!));
      for (const m of through) m.visible = true;
      const mask = new Uint8Array(N * N);
      for (let i = 0; i < mask.length; i++) mask[i] = bytes[i * 4 + 3]! > 100 ? 1 : 0;
      return { mask, x: px, z: pz, y: army.position.y };
    };
    const show = (mask: Uint8Array): string => {
      const c = document.createElement('canvas');
      c.width = c.height = N / 2;
      const ctx = c.getContext('2d')!;
      const im = ctx.createImageData(N / 2, N / 2);
      for (let i = 0; i < (N / 2) ** 2; i++) {
        const x = (i % (N / 2)) * 2;
        const y = Math.floor(i / (N / 2)) * 2;
        im.data.set(
          [255, 255, 255, 255].map((v) => (mask[(N - 1 - y) * N + x] ? v : v / 8)),
          i * 4,
        );
        im.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(im, 0, 0);
      return c.toDataURL('image/png');
    };
    interface Open extends Track {
      patch: number;
    }
    const done: Track[] = [];
    let now = look();
    let its = patches(now.mask);
    let open: Open[] = its.map((p, i) => ({ sec: 0, slid: 0, gone: 0, area: p.area, patch: i }));
    const pictures = [show(now.mask)];
    let moved = 0;
    let might = 0;
    let far = 0;
    let area = 0;
    const ground: [number, number] = [now.y, now.y];
    for (let k = 0; k < steps; k++) {
      await hook.advance(stepMs);
      const next = look();
      if (k < 7) pictures.push(show(next.mask));
      ground[0] = Math.min(ground[0], next.y);
      ground[1] = Math.max(ground[1], next.y);
      const theirs = patches(next.mask);
      const ownerOf = new Int32Array(N * N).fill(-1);
      theirs.forEach((p, i) => p.points.forEach((q) => (ownerOf[q] = i)));
      // From a point of this picture to the same place in the next. (Seen from below, with north at
      // the top, points go west and rows go north.)
      const [dx, dy] = [next.x - now.x, next.z - now.z];
      const step = Math.hypot(next.x - now.x, next.z - now.z);
      const reach = Math.ceil(step * 1.6) + 3;
      const [ux, uy] = step ? [-dx / step, -dy / step] : [1, 0];
      far += step;
      const goesTo = its.map((p) => {
        // The smallest shift along the way at which as much of the patch as possible is met again.
        let best = { shift: 0, met: -1 };
        const order = Array.from({ length: reach * 2 + 1 }, (_, i) =>
          i % 2 ? (i + 1) / 2 : -i / 2,
        );
        for (const s of order) {
          const sx = Math.round(ux * s) + dx;
          const sy = Math.round(uy * s) + dy;
          let met = 0;
          for (const q of p.points) {
            const x = (q % N) + sx;
            const y = Math.floor(q / N) + sy;
            if (x >= 0 && x < N && y >= 0 && y < N && next.mask[y * N + x]) met++;
          }
          if (met > best.met + p.area * 0.03) best = { shift: s, met };
        }
        if (best.met < p.area * 0.4) return null;
        // Which patch it is now.
        const votes = new Map<number, number>();
        const sx = Math.round(ux * best.shift) + dx;
        const sy = Math.round(uy * best.shift) + dy;
        for (const q of p.points) {
          const x = (q % N) + sx;
          const y = Math.floor(q / N) + sy;
          const o = x >= 0 && x < N && y >= 0 && y < N ? ownerOf[y * N + x]! : -1;
          if (o >= 0) votes.set(o, (votes.get(o) ?? 0) + 1);
        }
        const to = [...votes].sort((a, b) => b[1] - a[1])[0];
        return to ? { to: to[0], shift: best.shift } : null;
      });
      goesTo.forEach((g, i) => {
        area += its[i]!.area / steps;
        if (!g) return;
        moved += its[i]!.area * Math.abs(g.shift);
        might += its[i]!.area * step;
      });
      const going: Open[] = [];
      const taken = new Set<number>();
      for (const t of open) {
        const g = goesTo[t.patch];
        if (!g || taken.has(g.to)) {
          done.push(t);
          continue;
        }
        taken.add(g.to);
        going.push({
          sec: t.sec + stepMs / 1000,
          slid: t.slid + Math.abs(g.shift) * point,
          gone: t.gone + step * point,
          area: Math.max(t.area, theirs[g.to]!.area),
          patch: g.to,
        });
      }
      theirs.forEach((p, i) => {
        if (!taken.has(i)) going.push({ sec: 0, slid: 0, gone: 0, area: p.area, patch: i });
      });
      open = going;
      now = next;
      its = theirs;
    }
    target.dispose();
    return {
      tracks: [...done, ...open].map(({ sec, slid, gone, area }) => ({ sec, slid, gone, area })),
      slide: might ? moved / might : 0,
      speed: (far * point) / ((steps * stepMs) / 1000),
      area,
      ground,
      pictures,
    };
  };

  const hook: Hooks = {
    hold(ms) {
      held = Math.max(ms, performance.now());
      return held;
    },
    async advance(ms) {
      if (held === null) throw new Error('the clock is running');
      held += ms;
      view().debugGfx({});
      await drawn();
    },
    release() {
      if (held === null) return;
      ahead = held - realNow();
      held = null;
    },
    work() {
      const out = costs;
      costs = [];
      costAt = -1;
      return out;
    },
    counts,
    signs(on) {
      for (const root of world().scene.children)
        for (const o of root.children) {
          // (Since January 2027 the signs of all armies are together in `ArmyField`'s group.)
          for (const k of o.children) if (k.userData['sign'] === true) k.visible = on;
          const flag = o.userData['flag'] as THREE.Object3D | undefined;
          if (!flag) continue;
          flag.visible = on;
          o.traverse((k) => {
            if ((k as THREE.Sprite).isSprite || k.userData['sign'] === true) k.visible = on;
          });
        }
    },
    turn(degrees) {
      for (const root of world().scene.children)
        for (const o of root.children)
          if (
            Math.abs(o.scale.x - 1) > 0.5 &&
            (o.userData['flag'] || o.userData['standard'] || o.userData['build'])
          )
            o.rotation.y = (degrees * Math.PI) / 180;
    },
    feet,
  };
  (window as unknown as HookWindow).__sol = hook;
}
