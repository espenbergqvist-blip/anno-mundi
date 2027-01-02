/**
 * Speed pass 5: the 3D map itself on a stand-in page (testing/page.ts): what it holds and gives back,
 * the keys that move it, and what goes on when nothing touches it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import v8 from 'node:v8';
import vm from 'node:vm';
import type * as T from 'three';
import type { ArmyMarker, MapClick, MapHover, MapViewOptions, Marker } from '@anno/render';
import * as page from './testing/page.ts';

const scenes = vi.hoisted(() => [] as unknown[]);
vi.mock('./townWorker.ts?worker&url', () => ({ default: 'townWorker.js' }));
vi.mock('three', async (original) => {
  const three = await original<typeof T>();
  class Scene extends three.Scene {
    constructor() {
      super();
      scenes.push(this);
    }
  }
  return { ...three, Scene };
});
const { createMapView3D, isWebGL2Available } = await import('./mapView3d.ts');

vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => {
  scenes.length = 0;
  page.newPage(vi.stubGlobal);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const options = (x: Partial<MapViewOptions> = {}): MapViewOptions => ({
  map: page.smallWorld(),
  start: { col: 30, row: 24, ppt: 30 },
  ...x,
});
let host: page.Element;
async function open(x: Partial<MapViewOptions> = {}): Promise<page.TestedMap> {
  host = page.newHost();
  const view = await createMapView3D(host as unknown as HTMLElement, options(x));
  await page.settle();
  return view as page.TestedMap;
}

describe('what a 3D map holds', () => {
  const held = () => ({
    workers: page.workers.filter((w) => !w.ended).length,
    chips: page.chips.filter((c) => !c.lost).length,
  });

  it('is given back when the map is given up while it is being built', async () => {
    // (Every step seems to last long, so every pause is taken, and asks whether to go on.)
    let clock = 0;
    vi.stubGlobal('performance', { now: () => (clock += 20) });
    const stopped = () => page.workers.length > 0;
    await expect(open({ stopped })).rejects.toThrow('no longer wanted');
    expect(page.workers.length).toBe(1);
    expect(held()).toEqual({ workers: 0, chips: 0 });
  });

  it('is given back when the building fails', async () => {
    const { createElement } = document;
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      if (tag === 'div') throw new Error('no room for the names');
      return createElement(tag);
    }) as typeof createElement);
    await expect(open()).rejects.toThrow('no room for the names');
    expect(page.workers.length).toBe(1);
    expect(held()).toEqual({ workers: 0, chips: 0 });
  });

  it('is given back when the finished map is put away', async () => {
    const small = new page.Canvas('canvas');
    const map = await open();
    map.attachMinimap(small as unknown as HTMLCanvasElement);
    await page.goOn(1);
    expect(held()).toEqual({ workers: 1, chips: 1 });
    expect(small.listeners('pointerdown')).toBe(1);
    map.destroy();
    expect(held()).toEqual({ workers: 0, chips: 0 });
    // (The small map stays on the page, and would hold on to all of the large one.)
    expect(small.listeners('pointerdown')).toBe(0);
    for (const kind of ['keydown', 'keyup', 'blur']) expect(page.win.listeners(kind)).toBe(0);
    expect(host.children).toEqual([]);
  });

  it('is forgotten then, although the shapes that all maps share know its place on the chip', async () => {
    v8.setFlagsFromString('--expose_gc');
    const collect = vm.runInNewContext('gc') as () => void;
    // (What it puts off by some seconds would hold it as long.)
    const later = setTimeout;
    vi.stubGlobal('setTimeout', (f: () => void, ms = 0) => (ms > 1000 ? 0 : later(f, ms)));
    const left: WeakRef<object>[] = [];
    const openAndPutAway = async () => {
      const map = await open();
      const tiles = [28, 29, 30].map((col) => ({ col, row: 22 }));
      map.setPathPreview({ tiles, reachable: 2, attack: false });
      await page.goOn(1);
      for (const s of scenes.splice(0)) left.push(new WeakRef(s as object));
      map.destroy();
    };
    await openAndPutAway();
    await openAndPutAway();
    // (A browser holds neither a worker that has ended nor a canvas taken off the page.)
    page.newPage(vi.stubGlobal);
    const held = () => left.filter((s) => s.deref()).length;
    for (let i = 0; i < 20 && held(); i++) {
      await page.settle();
      collect();
    }
    expect([left.length, held()]).toEqual([4, 0]);
  });

  it('but the file of the towns is kept for the next map, which the website may no longer have', async () => {
    const site = vi.fn(async () => ({ ok: true, text: async () => 'annoTownBuilder={}' }));
    const first = await open();
    vi.stubGlobal('fetch', site);
    page.workers[0]!.onmessage!({ data: { ready: true } });
    await page.settle();
    expect(site.mock.calls.length).toBe(1);
    first.destroy();
    (await open()).destroy();
    expect(page.workers.map((w) => w.from.split(':')[0])).toEqual(['townWorker.js', 'blob']);
  });

  it('is nothing after the question whether there can be one', () => {
    expect(isWebGL2Available()).toBe(true);
    expect(held()).toEqual({ workers: 0, chips: 0 });
  });

  it('goes to the small map it was given last, whose clicks move it', async () => {
    const [first, second] = [new page.Canvas('canvas'), new page.Canvas('canvas')];
    const map = await open();
    for (const c of [first, first, second])
      map.attachMinimap(c as unknown as HTMLCanvasElement | null);
    expect([first, second].map((c) => c.listeners('pointerdown'))).toEqual([0, 1]);
    second.fire('pointerdown', { clientX: 640, clientY: 400 });
    expect(map.getCamera()).toMatchObject({ cx: 48, cy: 32 });
    map.attachMinimap(null);
    expect(second.listeners('pointerdown')).toBe(0);
    map.destroy();
  });
});

describe('the page around a lightly drawn map', () => {
  it('is told to stand still, and let go again with the map', async () => {
    const view = await open({ light: true });
    expect(page.marks.has('data-no-chip')).toBe(true);
    view.destroy();
    expect(page.marks.has('data-no-chip')).toBe(false);
  });
});

describe('a graphics chip that the browser takes away', () => {
  afterEach(() => vi.useRealTimers());
  async function losing() {
    const told: boolean[] = [];
    const map = await open({ onLost: (lost) => told.push(lost) });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const canvas = page.canvasOf(host);
    canvas.fire('webglcontextlost');
    return { told, map, canvas };
  }

  it('and gives back at once is nothing to speak of', async () => {
    const { told, map, canvas } = await losing();
    vi.advanceTimersByTime(3000);
    canvas.fire('webglcontextrestored');
    vi.advanceTimersByTime(60_000);
    expect(told).toEqual([]);
    map.destroy();
  });

  it('is told of when it does not come back, and when it then does', async () => {
    const { told, map, canvas } = await losing();
    vi.advanceTimersByTime(4000);
    expect(told).toEqual([true]);
    canvas.fire('webglcontextrestored');
    expect(told).toEqual([true, false]);
    map.destroy();
  });

  it('is waited for as long as nobody looks at the page', async () => {
    const { told, map } = await losing();
    Object.assign(document, { hidden: true });
    vi.advanceTimersByTime(60_000);
    expect(told).toEqual([]);
    Object.assign(document, { hidden: false });
    vi.advanceTimersByTime(4000);
    expect(told).toEqual([true]);
    map.destroy();
  });

  it('is not spoken of any more once the map is put away', async () => {
    const { told, map } = await losing();
    map.destroy();
    vi.advanceTimersByTime(60_000);
    expect(told).toEqual([]);
  });
});

describe('the keys of the 3D map', () => {
  type Key = Partial<Record<'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'preventDefault', unknown>>;
  const press = (key: string, code: string, x: Key = {}) =>
    page.win.fire('keydown', { key, code, ...x });
  const letGo = (key: string, code: string, x: Key = {}) =>
    page.win.fire('keyup', { key, code, ...x });
  /** Which way the names on the map are turned tells of its turning; the camera's place of the rest. */
  const place = (map: page.TestedMap) => {
    const { cx, cy } = map.getCamera();
    const { x, y } = map.screenPositionOfTile(34, 20);
    return [cx, cy, x, y].map((v) => v.toFixed(3)).join();
  };
  /** Whether the map goes on moving by itself. */
  async function runs(map: page.TestedMap): Promise<boolean> {
    page.refresh();
    const before = place(map);
    await page.goOn(0.2);
    return place(map) !== before;
  }

  it('stop it when they are let go, in whatever order', async () => {
    const map = await open();
    await page.goOn(0.5);
    // Option (or AltGr) and 8 are "[" on many keyboards; without it the key says 8.
    press('[', 'Digit8', { altKey: true });
    expect(await runs(map)).toBe(true);
    letGo('Alt', 'AltLeft');
    letGo('8', 'Digit8');
    expect(await runs(map)).toBe(false);
    // On Windows AltGr counts as Ctrl and Alt.
    press(']', 'Digit9', { altKey: true, ctrlKey: true });
    expect(await runs(map)).toBe(true);
    letGo('9', 'Digit9');
    expect(await runs(map)).toBe(false);
    // Another modifier pressed on the way changes the sign as well.
    press('w', 'KeyW');
    letGo('∑', 'KeyW', { altKey: true });
    expect(await runs(map)).toBe(false);
    map.destroy();
  });

  it('are none of its own with Command or Ctrl', async () => {
    const map = await open();
    await page.goOn(0.5);
    const before = place(map);
    // (On a Mac the browser says nothing of a letter let go while Command is down.)
    press('a', 'KeyA', { metaKey: true });
    press('s', 'KeyS', { ctrlKey: true });
    press('+', 'Equal', { metaKey: true });
    page.refresh();
    expect(place(map)).toBe(before);
    expect(await runs(map)).toBe(false);
    // One that was down before is let go with Command.
    press('d', 'KeyD');
    expect(await runs(map)).toBe(true);
    press('Meta', 'MetaLeft', { metaKey: true });
    letGo('Meta', 'MetaLeft');
    expect(await runs(map)).toBe(false);
    map.destroy();
  });

  it('do not lead out of the game with Command, as an arrow does on other pages', async () => {
    const map = await open();
    const preventDefault = vi.fn();
    press('ArrowLeft', 'ArrowLeft', { metaKey: true, preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(await runs(map)).toBe(false);
    // (All other shortcuts are the browser's.)
    press('r', 'KeyR', { metaKey: true, preventDefault });
    press('+', 'Equal', { metaKey: true, preventDefault });
    press('a', 'KeyA', { ctrlKey: true, preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    map.destroy();
  });

  it('go on while another key for the same is down, and end with the focus', async () => {
    const map = await open();
    await page.goOn(0.5);
    press('d', 'KeyD');
    press('ArrowRight', 'ArrowRight');
    letGo('d', 'KeyD');
    expect(await runs(map)).toBe(true);
    page.win.fire('blur');
    expect(await runs(map)).toBe(false);
    map.destroy();
  });
});

describe('the towns of the 3D map', () => {
  /** Whether the signs are drawn that stand for towns far away (their rims have a colour of their own). */
  function asSigns(): boolean {
    let found = false;
    (scenes[0] as T.Scene).traverseVisible((o) => {
      const { count, material } = o as T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
      if (count && material.color?.getHex() === 0x1c140c) found = true;
    });
    return found;
  }

  it('are signs near by too while nobody can build them', async () => {
    const map = await open();
    const look = { tier: 3, castle: false, capital: false } as NonNullable<Marker['look']>;
    map.setMarkers([{ id: 'a', col: 30, row: 24, label: 'A', color: '#a33', major: true, look }]);
    await page.goOn(0.5);
    expect(asSigns()).toBe(false);
    // (The file of their builder does not come, neither for the worker nor for the page.)
    page.workers[0]!.onerror!({ message: '' });
    // (That it does not come is heard after a while of real time, longer on a busy computer.)
    const later = async () => {
      await page.goOn(0.1);
      return asSigns();
    };
    await expect.poll(later, { timeout: 30_000 }).toBe(true);
    map.destroy();
  });
});

describe('a 3D map that nothing touches', () => {
  /** How much dust and how many marks in snow are painted now: a fresh one counts as one. */
  function painted(): number {
    let sum = 0;
    (scenes[0] as T.Scene).traverse((o) => {
      const g = (o as T.Points).geometry as T.BufferGeometry | undefined;
      const born = g?.getAttribute('born');
      if (!g || !born) return;
      const at = ((o as T.Points).material as T.ShaderMaterial).uniforms['uTime']!.value as number;
      for (let i = 0; i < born.count; i++) {
        const life = (at - born.getX(i)) / (g.getAttribute('kind').getX(i) > 0.5 ? 7 : 1.8);
        if (life >= 0 && life <= 1) sum += 1 - life;
      }
    });
    return sum;
  }

  it('lets the dust settle and the marks in the snow fade after the last march', async () => {
    for (const snow of [false, true]) {
      scenes.length = 0;
      const map = await open();
      map.setSnow({ north: snow ? 6 : -1, south: 0 });
      map.centerOn(31, 23, 60);
      await page.goOn(6);
      const army: ArmyMarker = { id: 'a', col: 28, row: 22, color: '#a33', units: 5, spent: false };
      map.setArmies([army]);
      await page.goOn(0.5);
      const trail = [28, 29, 30, 31, 32].map((col) => ({ col, row: 22 }));
      map.setArmies([{ ...army, col: 32, trail }]);
      while (map.debugMarches()) await page.goOn(0.25);
      const whenOver = painted();
      expect(whenOver).toBeGreaterThan(5);
      await page.goOn(1.2);
      if (snow) {
        // It thins out little by little, and not at the full pace of a map that is being moved.
        expect(painted()).toBeGreaterThan(0);
        map.resetStats();
        await page.goOn(3);
        expect(map.getStats().frames).toBeLessThan(3 * 31);
        expect(painted()).toBeLessThan(whenOver);
        await page.goOn(3);
      } else await page.goOn(1);
      expect(painted()).toBe(0);
      map.destroy();
    }
  });

  it('keeps no foam on the sea when a fleet under way is told to stand', async () => {
    const map = await open();
    const foam = () => {
      let ships = 0;
      (scenes[0] as T.Scene).traverse((o) => {
        const { geometry, count } = o as Partial<T.InstancedMesh>;
        if (geometry?.getAttribute('aStrength')) ships += count!;
      });
      return ships;
    };
    const fleet = { id: 'f', col: 22, row: 24, color: '#a33', units: 5, spent: true, fleet: true };
    map.setArmies([fleet]);
    await page.goOn(0.5);
    const trail = [22, 23, 24, 25, 26].map((col) => ({ col, row: 24 }));
    map.setArmies([{ ...fleet, col: 26, trail }]);
    await page.goOn(0.5);
    expect([map.debugMarches(), foam()]).toEqual([1, 1]);
    // (The player ends the turn while it sails, and it is out of sight in the next one.)
    map.setArmies([]);
    await page.goOn(0.5);
    expect([map.debugMarches(), foam()]).toEqual([0, 0]);
    map.destroy();
  });

  it('is never seen empty longer than a refresh when its window gets another size', async () => {
    // (On a screen of 30 a second the map leaves out pictures now and then, to hear its pace.)
    vi.unstubAllGlobals();
    page.newPage(vi.stubGlobal, 2);
    const map = await open();
    const { chip } = page.canvasOf(host);
    let longest = 0;
    for (let i = 0; i < 1500; i++) {
      host.clientWidth = 1280 - (i % 9) * 10;
      page.refresh(1000 / 30); // (this picture is there before the page is laid out anew)
      const before = chip!.drawn;
      let empty = 0;
      for (page.refresh(1000 / 30); chip!.drawn === before; page.refresh(1000 / 30)) empty++;
      longest = Math.max(longest, empty);
      for (let k = 0; k < 1 + (i % 5); k++) page.refresh(1000 / 30);
      if (i % 30 === 0) await page.settle();
    }
    expect(longest).toBe(0);
    map.destroy();
  });
});

describe('walks on the 3D map', () => {
  const army: ArmyMarker = { id: 'a', col: 28, row: 22, color: '#a33', units: 5, spent: false };
  const other = { ...army, id: 'b', col: 34, row: 26 };
  const east = [28, 29, 30, 31, 32].map((col) => ({ col, row: 22 }));
  const placeOf = (map: page.TestedMap, id = 'a') => {
    const { x, z } = map.debugArmies().find((a) => a.id === id)!;
    return { x, z };
  };
  /** Follows an army until nobody walks any more: it never leaps. */
  async function follow(map: page.TestedMap, id = 'a') {
    const seen = [placeOf(map, id)];
    while (map.debugMarches()) {
      await page.goOn(0.05);
      const at = map.debugArmies().find((a) => a.id === id);
      if (!at) break;
      const was = seen.at(-1)!;
      expect(Math.hypot(at.x - was.x, at.z - was.z)).toBeLessThan(0.4);
      seen.push({ x: at.x, z: at.z });
    }
    return seen;
  }

  it('go on when another order is given, or the next turn begins', async () => {
    const map = await open();
    map.setArmies([army, other]);
    await page.goOn(0.5);
    map.setArmies([{ ...army, col: 32, trail: east }, other]);
    await page.goOn(0.5);
    const before = placeOf(map);
    expect(before.x).toBeGreaterThan(28.6);
    expect(before.x).toBeLessThan(31);
    // Somebody else is given an order; then the army itself is another (it has lost a unit).
    for (const now of [
      { ...army, col: 32 },
      { ...army, col: 32, units: 4, spent: true },
    ]) {
      map.setArmies([now, { ...other, spent: true }]);
      expect(map.debugMarches()).toBe(1);
      expect(placeOf(map)).toEqual(before);
    }
    expect((await follow(map)).at(-1)).toEqual({ x: 32.5, z: 22.5 });
    // Told once more, it stands.
    map.setArmies([{ ...army, col: 32 }]);
    expect(map.debugMarches()).toBe(0);
    expect(placeOf(map)).toEqual({ x: 32.5, z: 22.5 });
    map.destroy();
  });

  it('go on from where the army is when it is ordered on, by way of what was left', async () => {
    const map = await open();
    map.setArmies([army]);
    await page.goOn(0.5);
    map.setArmies([{ ...army, col: 32, trail: east }]);
    await page.goOn(0.5);
    const south = [22, 23, 24, 25].map((row) => ({ col: 32, row }));
    map.setArmies([{ ...army, col: 32, row: 25, trail: south }]);
    const way = await follow(map);
    expect(way.at(-1)).toEqual({ x: 32.5, z: 25.5 });
    // (The corner is not cut.)
    for (const p of way) expect(Math.min(Math.abs(p.z - 22.5), Math.abs(p.x - 32.5))).toBe(0);
    map.destroy();
  });

  it('into a town or another army are seen to their end, but not in another game', async () => {
    for (const newGame of [false, true]) {
      const map = await open();
      map.setArmies([army, other]);
      await page.goOn(0.5);
      map.setArmies([other, { ...army, col: 32, trail: east, ghost: true }]);
      await page.goOn(0.5);
      const before = placeOf(map);
      if (newGame) map.forgetWalks!();
      map.setArmies([{ ...other, spent: true }]);
      expect(map.debugMarches()).toBe(newGame ? 0 : 1);
      if (!newGame) {
        expect(placeOf(map)).toEqual(before);
        expect((await follow(map)).at(-1)!.x).toBeGreaterThan(31.5);
      }
      expect(map.debugArmies().map((a) => a.id)).toEqual(['b']);
      map.destroy();
    }
  });

  it('out of a great town begin at its walls, on the side of the way', async () => {
    const look = { tier: 6, castle: false, capital: true } as NonNullable<Marker['look']>;
    const town = { col: 30, row: 24, label: 'T', color: '#a33', major: true, look };
    for (const [dc, dr] of [
      [-1, 0],
      [1, 0],
      [-1, -1],
      [0, 1],
    ] as const) {
      const map = await open();
      map.setMarkers([{ id: 't', ...town }]);
      const guard = { ...army, id: 'g', col: 30, row: 24 };
      map.setArmies([guard]);
      await page.goOn(0.5);
      const stands = placeOf(map, 'g');
      const trail = [0, 1, 2, 3, 4].map((k) => ({ col: 30 + k * dc, row: 24 + k * dr }));
      const band = { ...army, ...trail.at(-1)!, trail, setOut: true };
      map.setArmies([guard, band]);
      const way = await follow(map);
      // It comes nearer to its goal with every step, along the arrow.
      const [ux, uz] = [dc / Math.hypot(dc, dr), dr / Math.hypot(dc, dr)];
      const far = way.map((p) => (p.x - 30.5) * ux + (p.z - 24.5) * uz);
      expect(far[0]).toBeCloseTo(1.1, 1);
      expect(far).toEqual([...far].sort((a, b) => a - b));
      for (const p of way)
        expect(Math.abs((p.x - 30.5) * uz - (p.z - 24.5) * ux)).toBeLessThan(0.01);
      expect(way.at(-1)).toEqual({ x: 30.5 + 4 * dc, z: 24.5 + 4 * dr });
      expect(placeOf(map, 'g')).toEqual(stands);
      map.destroy();
    }
  });
});

describe('whatever is ordered while armies walk', () => {
  /** The same numbers every time. */
  const dice = (seed: number) => {
    let x = seed;
    return (n: number) => {
      x = (Math.imul(x, 1103515245) + 12345) >>> 0;
      return Math.floor((x / 2 ** 32) * n);
    };
  };

  it('in the end each stands where a map just opened shows it, and nobody else is there', async () => {
    const map = await open();
    const { cols } = page.smallWorld();
    const look = { tier: 6, castle: false, capital: true } as NonNullable<Marker['look']>;
    const town = { row: 24, label: 'T', color: '#a33', major: true, look };
    map.setMarkers([
      { id: 's', col: 30, ...town },
      { id: 't', col: 2, ...town, look: { ...look, tier: 2 } },
    ]);
    const roll = dice(7);
    for (let game = 0; game < 6; game++) {
      const armies = new Map<string, ArmyMarker>();
      let made = 0;
      const place = () => ({ col: (cols + roll(40) - 5) % cols, row: 18 + roll(12) });
      const recruit = (at = place()) => {
        const id = `a${made++}`;
        const a = { id, ...at, color: '#a33', units: 1 + roll(9), spent: false };
        armies.set(id, roll(4) ? a : { ...a, fleet: true });
        return id;
      };
      for (let i = 0; i < 5; i++) recruit(roll(3) ? undefined : { col: 30, row: 24 });
      const wander = (from: { col: number; row: number }) => {
        const trail = [{ col: from.col, row: from.row }];
        for (let i = 1 + roll(7); i > 0; i--) {
          const { col, row } = trail.at(-1)!;
          trail.push({ col: (col + cols + roll(3) - 1) % cols, row: row + roll(3) - 1 });
        }
        return trail;
      };
      map.forgetWalks!();
      map.setArmies([...armies.values()]);
      await page.goOn(0.1);
      for (let step = 0; step < 14; step++) {
        const trails = new Map<string, ArmyMarker['trail']>();
        const ghosts: ArmyMarker[] = [];
        const some = [...armies.values()][roll(armies.size)];
        const walk = (a: ArmyMarker) => {
          const trail = wander(a);
          armies.set(a.id, { ...a, ...trail.at(-1)! });
          trails.set(a.id, trail);
        };
        const what = roll(8);
        if (what === 0) for (const a of [...armies.values()]) walk(a);
        else if (what === 1 && some) armies.set(some.id, { ...some, units: some.units + 1 });
        else if (what === 2 && some) armies.delete(some.id);
        else if (what === 3 && some) {
          const trail = wander(some);
          armies.delete(some.id);
          ghosts.push({ ...some, ...trail.at(-1)!, trail, ghost: true });
        } else if (what === 4) {
          const id = recruit({ col: 30, row: 24 });
          walk({ ...armies.get(id)!, fleet: false });
          const out = { ...armies.get(id)!, trail: trails.get(id)!, setOut: true };
          if (roll(2)) {
            armies.delete(id);
            ghosts.push({ ...out, ghost: true });
          } else armies.set(id, { ...armies.get(id)!, setOut: true });
        } else if (what === 5 && some) armies.set(some.id, { ...some, ...place() });
        else if (some) walk(some);
        const list = [
          ...[...armies.values()].map((a) => ({
            ...a,
            ...(trails.has(a.id) ? { trail: trails.get(a.id)! } : {}),
          })),
          ...ghosts,
        ];
        map.setArmies(list);
        // (Now and then the game tells the same once more, in other colours.)
        if (!roll(4)) map.setArmies(list.map((a) => ({ ...a, color: '#3a3' })));
        for (const [id, a] of armies) armies.set(id, { ...a, setOut: undefined });
        await page.goOn(roll(4) * 0.4);
      }
      await page.goOn(5);
      const places = () =>
        map
          .debugArmies()
          .map(({ id, x, z }) => `${id} ${(((x % cols) + cols) % cols).toFixed(3)} ${z.toFixed(3)}`)
          .sort();
      const walked = places();
      expect(map.debugMarches()).toBe(0);
      map.setArmies([]);
      expect(places()).toEqual([]);
      map.forgetWalks!();
      map.setArmies([...armies.values()]);
      expect(walked).toEqual(places());
    }
    map.destroy();
  });
});

describe('the pointer over the 3D map', () => {
  it('is told what a click there would be', async () => {
    let hover: MapHover | null = null;
    let click: MapClick | null = null;
    const map = await open({ onHover: (h) => (hover = h), onClick: (c) => (click = c) });
    const look = { tier: 6, castle: false, capital: true } as NonNullable<Marker['look']>;
    const town = { col: 30, row: 24, label: 'T', color: '#a33', major: true, look };
    map.setMarkers([{ id: 't', ...town }]);
    const army = { id: 'a', col: 30, row: 24, color: '#a33', units: 5, spent: false };
    map.setArmies([army, { ...army, id: 'b', col: 33 }]);
    map.setAgents([{ id: 'c', col: 27, row: 22, color: '#a33', kind: 'spy', spent: false }]);
    await page.goOn(0.5);
    const canvas = page.canvasOf(host);
    const kinds = new Set<string>();
    let apart = 0;
    for (let clientX = 300; clientX < 1000; clientX += 23)
      for (let clientY = 150; clientY < 650; clientY += 19) {
        const at = { clientX, clientY, pointerId: 1, pointerType: 'mouse' };
        canvas.fire('pointermove', at);
        for (let i = 0; i < 3; i++) page.refresh();
        canvas.fire('pointerdown', { ...at, button: 2 });
        canvas.fire('pointerup', { ...at, button: 2 });
        const [h, c] = [hover as MapHover | null, click as MapClick | null];
        expect(h?.click).toEqual(c);
        kinds.add(c!.kind + (c!.town ? ' among houses' : ''));
        if (h!.col !== c!.col || h!.row !== c!.row) apart++;
      }
    expect([...kinds].sort()).toEqual(['agent', 'army', 'settlement', 'tile', 'tile among houses']);
    // (The army in the town stands beside it: a click on it means the town's square.)
    expect(apart).toBeGreaterThan(5);
    // The pointer rests on an army, and the army goes: a click there means the ground from now on.
    let over: { clientX: number; clientY: number } | null = null;
    for (let clientX = 300; clientX < 1000 && !over; clientX += 11)
      for (let clientY = 150; clientY < 650 && !over; clientY += 11) {
        canvas.fire('pointermove', { clientX, clientY, pointerId: 1, pointerType: 'mouse' });
        page.refresh();
        if ((hover as MapHover | null)?.click.id === 'b') over = { clientX, clientY };
      }
    expect(over).not.toBeNull();
    map.setArmies([army]);
    page.refresh();
    expect((hover as MapHover | null)?.click.id).not.toBe('b');
    map.destroy();
  });
});
