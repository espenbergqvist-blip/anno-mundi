/**
 * Test helpers only (never imported by the game): a stand-in for the page, its clock and a graphics
 * chip, on which the real 3D map runs in Node (speed pass 5). The chip paints nothing, but counts.
 */
import type { MapInput, MapView } from '@anno/render';

type Heard = (e: Record<string, unknown>) => void;

/** What the map has marked the page's outermost element with. */
export const marks = new Set<string>();

/** An element of the page, as far as the map uses one. */
export class Element {
  style: Record<string, unknown> = {};
  children: Element[] = [];
  parent: Element | null = null;
  textContent = '';
  tabIndex = 0;
  clientWidth = 1280;
  clientHeight = 800;
  private readonly heard = new Map<string, Set<Heard>>();

  constructor(readonly tagName: string) {}
  setAttribute(): void {}
  addEventListener(kind: string, f: Heard, how: { signal?: AbortSignal } = {}): void {
    this.heard.set(kind, (this.heard.get(kind) ?? new Set()).add(f));
    how.signal?.addEventListener('abort', () => this.removeEventListener(kind, f));
  }
  removeEventListener(kind: string, f: Heard): void {
    this.heard.get(kind)?.delete(f);
  }
  /** How many are listening for this. */
  listeners(kind: string): number {
    return this.heard.get(kind)?.size ?? 0;
  }
  fire(kind: string, e: Record<string, unknown> = {}): void {
    for (const f of [...(this.heard.get(kind) ?? [])])
      f({ type: kind, target: this, preventDefault() {}, ...e });
  }
  append(...all: Element[]): void {
    for (const c of all) {
      c.remove();
      c.parent = this;
      this.children.push(c);
    }
  }
  appendChild(c: Element): void {
    this.append(c);
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  getBoundingClientRect() {
    const { clientWidth: width, clientHeight: height } = this;
    return { left: 0, top: 0, right: width, bottom: height, width, height };
  }
  focus(): void {}
  setPointerCapture(): void {}
}

/** What a canvas is painted with: every tool is there and does nothing. */
const pen = (): unknown =>
  new Proxy({} as Record<string, unknown>, {
    get: (own, k: string) => {
      const picture = (w = 1, h = 1) => ({
        data: new Uint8ClampedArray(w * h * 4),
        width: w,
        height: h,
      });
      if (k in own) return own[k];
      if (k === 'getImageData')
        return (_x: number, _y: number, w: number, h: number) => picture(w, h);
      if (k === 'createImageData') return picture;
      if (k === 'measureText') return () => ({ width: 10 });
      if (k.endsWith('Gradient')) return () => ({ addColorStop() {} });
      return () => undefined;
    },
  });

/** A place on the graphics chip, as a canvas has one. */
export interface Chip {
  /** Drawing calls onto the canvas itself. */
  drawn: number;
  /** It was given back, or taken away. */
  lost: boolean;
}

function webgl(canvas: Canvas, chip: Chip, given: Record<string, unknown>): unknown {
  const names: string[] = [];
  /** The number that stands for a name such as MAX_SAMPLES. */
  const numberOf = (name: string): number => {
    const at = names.indexOf(name);
    return 100_000 + (at < 0 ? names.push(name) - 1 : at);
  };
  const nameOf = (n: number): string => names[n - 100_000] ?? '';
  let into: unknown = null;
  let made = 0;
  const draw = () => {
    if (!into && !chip.lost) chip.drawn++;
  };
  const known: Record<string, unknown> = {
    canvas,
    drawingBufferWidth: 1280,
    drawingBufferHeight: 800,
    getContextAttributes: () => given,
    getExtension: (name: string) =>
      name === 'WEBGL_lose_context' ? { loseContext: () => (chip.lost = true) } : null,
    getSupportedExtensions: () => [],
    getParameter: (n: number) => {
      const name = nameOf(n);
      if (name === 'VERSION') return 'WebGL 2.0 (stand-in)';
      if (name === 'SHADING_LANGUAGE_VERSION') return 'WebGL GLSL ES 3.00';
      if (name === 'SCISSOR_BOX' || name === 'VIEWPORT') return [0, 0, 1280, 800];
      return name.includes('UNITS') ? 32 : 16384;
    },
    getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }),
    getShaderParameter: () => true,
    getProgramParameter: (_: unknown, n: number) => (nameOf(n).startsWith('ACTIVE') ? 0 : true),
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    checkFramebufferStatus: () => numberOf('FRAMEBUFFER_COMPLETE'),
    getError: () => 0,
    isContextLost: () => chip.lost,
    bindFramebuffer: (n: number, f: unknown) => {
      if (nameOf(n) !== 'READ_FRAMEBUFFER') into = f;
    },
    drawElements: draw,
    drawArrays: draw,
    drawElementsInstanced: draw,
    drawArraysInstanced: draw,
    blitFramebuffer: draw,
  };
  return new Proxy(known, {
    get(own, k: string) {
      if (k in own) return own[k];
      if (/^[A-Z][A-Z0-9_]*$/.test(k)) return numberOf(k);
      return k.startsWith('create') ? () => ({ id: ++made }) : () => undefined;
    },
  });
}

export class Canvas extends Element {
  width = 300;
  height = 150;
  chip: Chip | null = null;
  private tools: unknown;

  getContext(kind: string, given: Record<string, unknown> = {}): unknown {
    if (kind === '2d') return (this.tools ??= pen());
    if (kind !== 'webgl2') return null;
    if (!this.chip) {
      this.chip = { drawn: 0, lost: false };
      chips.push(this.chip);
      this.tools = webgl(this, this.chip, given);
    }
    return this.tools;
  }
  toDataURL(): string {
    return 'data:,';
  }
}

/** A worker that was started: from which address, and what it is to be told of. */
export interface TownsWorker {
  from: string;
  ended: boolean;
  onmessage?: (e: { data: unknown }) => void;
  onerror?: (e: { message: string }) => void;
}
/** The towns' workers and the places on the graphics chip that were asked for on this page. */
export let workers: TownsWorker[] = [];
export let chips: Chip[] = [];

/** Whoever watches the size of an element is told after the picture, as in a browser. */
let watched: { of: Element; size: string; tell: () => void }[] = [];
let due: { id: number; draw: (now: number) => void }[] = [];
let clock = 0;
let asked = 0;

/** The window of the stand-in page: keys and the loss of the focus are heard here. */
export let win: Element & Record<string, unknown>;

/** Lays out an empty page. `put` sets a global for as long as the test runs (vi.stubGlobal). */
export function newPage(put: (name: string, value: unknown) => void, dpr = 1): void {
  workers = [];
  chips = [];
  watched = [];
  due = [];
  clock = 1000;
  const make = (tag: string) => (tag === 'canvas' ? new Canvas(tag) : new Element(tag));
  win = Object.assign(new Element('window') as Element & Record<string, unknown>, {
    devicePixelRatio: dpr,
    matchMedia: () => ({ matches: false }),
  });
  put('window', win);
  marks.clear();
  put('document', {
    hidden: false,
    documentElement: {
      toggleAttribute: (name: string, on: boolean) => (on ? marks.add(name) : marks.delete(name)),
      removeAttribute: (name: string) => marks.delete(name),
    },
    createElement: make,
    createElementNS: (_: string, tag: string) => make(tag),
    createTextNode: () => new Element('#text'),
  });
  put('getComputedStyle', () => ({ position: 'absolute' }));
  put('performance', { now: () => clock });
  put('requestAnimationFrame', (draw: (now: number) => void) => {
    due.push({ id: ++asked, draw });
    return asked;
  });
  put('cancelAnimationFrame', (id: number) => {
    due = due.filter((d) => d.id !== id);
  });
  put(
    'ResizeObserver',
    class {
      constructor(private readonly tell: () => void) {}
      observe(of: Element): void {
        watched.push({ of, size: '', tell: this.tell });
      }
      disconnect(): void {
        watched = watched.filter((w) => w.tell !== this.tell);
      }
    },
  );
  put(
    'Worker',
    class {
      ended = false;
      constructor(readonly from: string) {
        workers.push(this);
      }
      postMessage(): void {}
      terminate(): void {
        this.ended = true;
      }
    },
  );
  // (No photographs: the map is drawn without them.)
  put('fetch', () => Promise.resolve({ ok: false, status: 404 }));
  put(
    'Path2D',
    class {
      constructor() {
        return pen() as object;
      }
    },
  );
  put('Image', class extends Element {});
}

/** The clock of the page (ms). */
export const now = (): number => clock;

/** One refresh of the screen, so many ms after the last. */
export function refresh(ms = 1000 / 60): void {
  clock += ms;
  const drawing = due;
  due = [];
  for (const { draw } of drawing) draw(clock);
  for (const w of watched) {
    const size = `${w.of.clientWidth}x${w.of.clientHeight}`;
    if (w.size !== size) {
      w.size = size;
      w.tell();
    }
  }
}

/** Lets what waits outside the page's own clock run: promises, messages, timers. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) await new Promise((go) => setTimeout(go, 4));
}

/** So many seconds go by on the page. */
export async function goOn(sec: number, hz = 60): Promise<void> {
  for (let i = 0; i < sec * hz; i++) {
    refresh(1000 / hz);
    if (i % 30 === 0) await settle();
  }
}

/** A small round world: sea, plains, deserts, hills, mountains and two rivers. */
export function smallWorld(): MapInput {
  const [cols, rows] = [96, 64];
  const n = cols * rows;
  const terrain = new Uint8Array(n);
  const flags = new Uint8Array(n);
  const relief = new Uint8Array(n * 4);
  const snowTier = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    const v = Math.sin((c * 6 * Math.PI) / cols) * 0.6 + Math.sin(r * 0.31 + c * 0.09) * 0.7;
    terrain[i] = v < -0.75 ? 0 : v < -0.45 ? 1 : v < 0.2 ? 2 : v < 0.45 ? 3 : v < 0.85 ? 4 : 5;
    if (terrain[i]! >= 2 && (r === 14 || r === 37)) flags[i] = 2;
    snowTier[i] = Math.min(6, Math.floor(r / 8));
  }
  relief.fill(140);
  return {
    cols,
    rows,
    terrain,
    flags,
    relief,
    reliefPerTile: 2,
    mountains: new Uint8Array(512 * 512).map((_, i) => (Math.imul(i, 2654435761) >>> 24) % 200),
    distLand: new Uint8Array(n),
    terrainKeys: ['deep_ocean', 'coastal_water', 'plains', 'desert', 'hills', 'high_mountains'],
    openOceanTens: 10,
    flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
    snowTier,
    noSnow: 255,
    equatorRow: 200,
    region: new Uint16Array(n),
    sites: [],
  } as unknown as MapInput;
}

/** What the tests ask of a map beyond what every map can do. */
export type TestedMap = MapView &
  Record<'debugMarches' | 'debugPuffs', () => number> & {
    debugArmies(): { id: string; x: number; z: number }[];
  };

/** The place of the map on the page. */
export const newHost = (): Element => new Element('div');
export const canvasOf = (host: Element): Canvas =>
  host.children.find((c) => c instanceof Canvas) as Canvas;
