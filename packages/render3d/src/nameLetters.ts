/**
 * The letters of the names on the map (mapNames.ts in @anno/render), once each, as a sheet of
 * distances to their outlines: so they stay sharp at every size and can have a soft halo, and all
 * names are drawn in one go. Made in the browser from the game's own typefaces.
 */
import * as THREE from 'three';
import type { NameStyle } from '@anno/render';

/** The size the letters are drawn at in the sheet (px per em). */
const EM = 60;
/** How far from the outline the distances go (px); also the margin round each letter. */
const REACH = 11;
/** The sheet's cells: from so far above the baseline to so far below it (ems). */
const ABOVE = 1.12;
const BELOW = 0.42;
const SHEET_W = 2048;

export interface Letter {
  /** Its place in the sheet (0–1), with the margin. */
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  /** Half its width, and its top and bottom from the middle of a capital, in ems, with the margin. */
  half: number;
  top: number;
  bottom: number;
}

export interface Letters {
  texture: THREE.DataTexture;
  of(ch: string, style: NameStyle): Letter | undefined;
}

export interface NameFonts {
  display: string;
  book: string;
}

/** The typefaces of the page (Settings: a readable font may stand in for both). */
export function pageFonts(): NameFonts {
  const css = getComputedStyle(document.documentElement);
  return {
    display: css.getPropertyValue('--display').trim() || 'Georgia, serif',
    book: css.getPropertyValue('--book').trim() || 'Georgia, serif',
  };
}

const fontOf = (style: NameStyle, f: NameFonts, px: number) =>
  style === 'realm'
    ? `700 ${px}px ${f.display}`
    : `${style === 'water' ? 'italic 500' : '600'} ${px}px ${f.book}`;

/** Waits for the typefaces (a browser fetches them only when something is written in them). */
export async function fontsReady(f: NameFonts): Promise<void> {
  await Promise.all(
    (['realm', 'water', 'land'] as const).map((s) =>
      document.fonts.load(fontOf(s, f, 20), 'Aé').catch(() => []),
    ),
  );
}

let pen: CanvasRenderingContext2D | null = null;
function penFor(w: number, h: number): CanvasRenderingContext2D {
  pen ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  if (pen.canvas.width < w || pen.canvas.height < h) {
    pen.canvas.width = Math.max(pen.canvas.width, w);
    pen.canvas.height = Math.max(pen.canvas.height, h);
  }
  return pen;
}

/**
 * A letter and the marks to be set on it: the display face has no "ẹ" or "ồ", but it has "e" and
 * "ô"; the marks then come from the book face, so the word keeps one kind of letter.
 */
export function letterAndMarks(ch: string): [string, string] {
  const parts = [...ch.normalize('NFD')];
  const marks: string[] = [];
  const whole = () => parts.join('').normalize('NFC');
  while (parts.length > 1 && ([...whole()].length > 1 || /[\u1e00-\u1eff]/.test(whole())))
    marks.unshift(parts.pop()!);
  return [whole(), marks.join('')];
}

/** The width of each letter in ems. */
export function advances(f: NameFonts): (ch: string, style: NameStyle) => number {
  const known = new Map<string, number>();
  return (ch, style) => {
    const key = `${style}${ch}`;
    let w = known.get(key);
    if (w === undefined) {
      const c = penFor(1, 1);
      c.font = fontOf(style, f, 100);
      w = c.measureText(style === 'realm' ? letterAndMarks(ch)[0] : ch).width / 100;
      known.set(key, w);
    }
    return w;
  };
}

/** Squared distance to the nearest zero of a row (Felzenszwalb and Huttenlocher). */
function nearest(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = 0;
    do {
      const r = v[k]!;
      s = (f[q]! - f[r]! + q * q - r * r) / (2 * (q - r));
    } while (s <= z[k]! && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1]! < q) k++;
    const r = v[k]!;
    out[q] = f[r]! + (q - r) * (q - r);
  }
}
const FAR = 1e10;
/** Squared distances over a whole picture, in place. */
function distances(g: Float64Array, w: number, h: number): void {
  const n = Math.max(w, h);
  const [f, d, v, z] = [
    new Float64Array(n),
    new Float64Array(n),
    new Int32Array(n),
    new Float64Array(n + 1),
  ];
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x]!;
    nearest(f, h, d, v, z);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y]!;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x]!;
    nearest(f, w, d, v, z);
    for (let x = 0; x < w; x++) g[y * w + x] = d[x]!;
  }
}

/** Draws the sheet for these letters, in steps (about a quarter of a millisecond each). */
export function* lettersSteps(
  wanted: Readonly<Record<NameStyle, readonly string[]>>,
  f: NameFonts,
): Generator<void, Letters, void> {
  const adv = advances(f);
  const cellH = Math.ceil((ABOVE + BELOW) * EM) + 2 * REACH;
  // Places in the sheet first, then the letters themselves.
  const cells: { ch: string; style: NameStyle; x: number; y: number; w: number }[] = [];
  let [x, y] = [0, 0];
  for (const style of ['realm', 'water', 'land'] as const)
    for (const ch of [...new Set(wanted[style])].sort()) {
      // (Slanted and swash letters reach beyond their own width.)
      const w = Math.ceil((adv(ch, style) + 0.34) * EM) + 2 * REACH;
      if (x + w > SHEET_W) {
        x = 0;
        y += cellH;
      }
      cells.push({ ch, style, x, y, w });
      x += w;
    }
  let sheetH = 256;
  while (sheetH < y + cellH) sheetH *= 2;
  const data = new Uint8Array(SHEET_W * sheetH);
  const map = new Map<string, Letter>();
  const base = REACH + ABOVE * EM;
  for (const c of cells) {
    const ctx = penFor(c.w, cellH);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.w, cellH);
    ctx.fillStyle = '#000';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = fontOf(c.style, f, EM);
    const [letter, marks] = c.style === 'realm' ? letterAndMarks(c.ch) : [c.ch, ''];
    const wide = adv(c.ch, c.style) * EM;
    ctx.fillText(letter, (c.w - wide) / 2, base);
    // (Over "ô" a second mark goes higher; one below stands under the line.)
    for (const m of marks) {
      ctx.font = `700 ${EM}px Alegreya, Georgia, serif`;
      const under = m === '\u0323';
      const up = under ? 0 : letter.normalize('NFD').length > 1 ? 0.38 : 0.24;
      ctx.textAlign = 'center';
      ctx.fillText(`\u00a0${m}`, c.w / 2 + 0.05 * EM, base - up * EM);
    }
    const alpha = ctx.getImageData(0, 0, c.w, cellH).data;
    const n = c.w * cellH;
    const outer = new Float64Array(n);
    const inner = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = alpha[i * 4 + 3]! / 255;
      outer[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
      inner[i] = a <= 0 ? 0 : a >= 1 ? FAR : Math.max(0, a - 0.5) ** 2;
    }
    distances(outer, c.w, cellH);
    distances(inner, c.w, cellH);
    for (let py = 0; py < cellH; py++)
      for (let px = 0; px < c.w; px++) {
        const i = py * c.w + px;
        const d = Math.sqrt(inner[i]!) - Math.sqrt(outer[i]!);
        data[(c.y + py) * SHEET_W + c.x + px] = Math.max(
          0,
          Math.min(255, Math.round(127.5 + (d / REACH) * 127.5)),
        );
      }
    map.set(`${c.style}${c.ch}`, {
      u0: c.x / SHEET_W,
      u1: (c.x + c.w) / SHEET_W,
      v0: c.y / sheetH,
      v1: (c.y + cellH) / sheetH,
      half: c.w / 2 / EM,
      top: base / EM - 0.35,
      bottom: (cellH - base) / EM + 0.35,
    });
    yield;
  }
  const texture = new THREE.DataTexture(data, SHEET_W, sheetH, THREE.RedFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { texture, of: (ch, style) => map.get(`${style}${ch}`) };
}
