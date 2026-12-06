/**
 * Never-known land and sea drawn as an old chart (owner request, 6 December 2026): aged parchment
 * behind a smooth inked edge with faint offset lines, and drawn sea creatures, ships, compass
 * roses and "Terra incognita" scattered over it. Shared by the 3D and 2D maps.
 *
 * - `knownField`: what the realm knows, one byte per tile, softened so that the edge, drawn where
 *   the field crosses one half, runs in smooth curves instead of tile steps.
 * - `beastGrid`: one drawing at most per cell of a coarse grid, only where the whole drawing would
 *   lie on never-known ground. Which drawing, where in the cell and which way it faces follow from
 *   the cell alone, so drawings stay put until their ground is discovered (then they go).
 * - `beastAtlas`: the drawings, painted once into one sheet (red: ink, green: paper fill).
 * - `UNCHARTED_GLSL`: the shader code that paints the parchment, the edge and the drawings.
 *
 * Pictures only: nothing here touches the game state.
 */

/** A cell of the drawing grid, in tiles (one drawing at most per cell). */
export const BEAST_CELL_W = 60;
export const BEAST_CELL_H = 36;
/** A drawing's size, in tiles (2 : 1, like the atlas cells). */
export const BEAST_W = 40;
export const BEAST_H = 20;
/** The atlas: 4 × 2 cells of 512 × 256 pixels. */
const ATLAS_CELL_W = 512;
const ATLAS_CELL_H = 256;
const ATLAS_COLS = 4;
const ATLAS_ROWS = 2;

/** The parchment and ink, as 0–255 sRGB (the minimap uses the parchment). */
export const PARCHMENT_RGB: readonly [number, number, number] = [222, 204, 160];

/**
 * What the realm knows, softened: 255 known, 0 never known, in between near the edge. Three box
 * passes of radius 2 tiles (wrapping east–west) give curves a few tiles across. A lone known or
 * unknown tile, or a strip one tile wide, melts into its surroundings: no specks.
 */
export function knownField(fog: Uint8Array, cols: number, rows: number): Uint8Array {
  const n = cols * rows;
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = fog[i] === 2 ? 0 : 1;
  const b = new Float32Array(n);
  const r = 2;
  const span = 2 * r + 1;
  for (let pass = 0; pass < 3; pass++) {
    for (let row = 0; row < rows; row++) {
      const o = row * cols;
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[o + ((k + cols) % cols)]!;
      for (let col = 0; col < cols; col++) {
        b[o + col] = s / span;
        s += a[o + ((col + r + 1) % cols)]! - a[o + ((col - r + cols) % cols)]!;
      }
    }
    for (let col = 0; col < cols; col++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += b[Math.min(rows - 1, Math.max(0, k)) * cols + col]!;
      for (let row = 0; row < rows; row++) {
        a[row * cols + col] = s / span;
        s +=
          b[Math.min(rows - 1, row + r + 1) * cols + col]! - b[Math.max(0, row - r) * cols + col]!;
      }
    }
  }
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.round(255 * a[i]!);
  return out;
}

/** A small integer hash (pictures only; the game's dice are elsewhere). */
function hash(x: number, y: number, salt: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The kinds of drawing, by atlas cell. */
export const BEAST_KINDS = [
  'serpent',
  'whale',
  'kraken',
  'dragon',
  'fish',
  'ship',
  'rose',
  'label',
] as const;

function kindFor(u: number): number {
  // Mostly creatures; now and then a ship, a compass rose or "Terra incognita".
  if (u < 0.06) return 6;
  if (u < 0.14) return 7;
  if (u < 0.24) return 5;
  return Math.floor(((u - 0.24) / 0.76) * 5);
}

/**
 * One RGBA texel per grid cell: R = kind + 1 (0: none), G = 255 when it faces the other way,
 * B and A = where in the cell its centre lies (0–255 across the cell).
 */
export function beastGrid(
  fog: Uint8Array,
  cols: number,
  rows: number,
): { data: Uint8Array; gx: number; gy: number } {
  const gx = Math.ceil(cols / BEAST_CELL_W);
  const gy = Math.ceil(rows / BEAST_CELL_H);
  const data = new Uint8Array(gx * gy * 4);
  const margin = 2;
  const centres: { x: number; y: number }[] = [];
  for (let cy = 0; cy < gy; cy++)
    for (let cx = 0; cx < gx; cx++) {
      if (hash(cx, cy, 1) > 0.55) continue;
      // The centre anywhere in the cell (a drawing may reach into the next cells, never past them).
      const jx = Math.round(hash(cx, cy, 2) * 255) / 255;
      const jy = Math.round(hash(cx, cy, 3) * 255) / 255;
      const midX = cx * BEAST_CELL_W + jx * BEAST_CELL_W;
      const midY = cy * BEAST_CELL_H + jy * BEAST_CELL_H;
      const left = Math.floor(midX - BEAST_W / 2);
      const top = Math.floor(midY - BEAST_H / 2);
      const wrapDx = (a: number, b: number) => {
        const d = Math.abs(a - b) % cols;
        return Math.min(d, cols - d);
      };
      if (
        centres.some((c) => wrapDx(c.x, midX) < BEAST_W + 4 && Math.abs(c.y - midY) < BEAST_H + 4)
      )
        continue;
      if (top - margin < 0 || top + BEAST_H + margin > rows) continue;
      let clear = true;
      for (let row = top - margin; clear && row < top + BEAST_H + margin; row++)
        for (let col = left - margin; col < left + BEAST_W + margin; col++)
          if (fog[row * cols + ((col + cols) % cols)] !== 2) {
            clear = false;
            break;
          }
      if (!clear) continue;
      centres.push({ x: midX, y: midY });
      const o = (cy * gx + cx) * 4;
      data[o] = kindFor(hash(cx, cy, 4)) + 1;
      data[o + 1] = hash(cx, cy, 5) < 0.5 ? 255 : 0;
      data[o + 2] = Math.round(jx * 255);
      data[o + 3] = Math.round(jy * 255);
    }
  return { data, gx, gy };
}

// ---- The drawings (original; drawn for this game) ----

type G = CanvasRenderingContext2D;
const INK = 'rgb(255,0,0)';
const FILL = 'rgb(0,255,0)';
const HATCH = 'rgba(255,0,0,0.55)';

/** A body drawn as an outlined tube with banding, like an engraving. */
function tube(g: G, d: string, w: number): void {
  const p = new Path2D(d);
  g.strokeStyle = INK;
  g.lineWidth = w + 4.5;
  g.stroke(p);
  g.strokeStyle = FILL;
  g.lineWidth = w;
  g.stroke(p);
  g.strokeStyle = HATCH;
  g.lineWidth = w - 0.5;
  g.setLineDash([1.4, 4.2]);
  g.stroke(p);
  g.setLineDash([]);
}

function shape(g: G, d: string, lw = 2): Path2D {
  const p = new Path2D(d);
  g.fillStyle = FILL;
  g.fill(p);
  g.strokeStyle = INK;
  g.lineWidth = lw;
  g.stroke(p);
  return p;
}

function waves(g: G, from: number, to: number, y: number): void {
  g.strokeStyle = INK;
  g.beginPath();
  for (let x = from; x < to; x += 14) {
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 7, y - 7, x + 14, y);
  }
  g.lineWidth = 1.5;
  g.stroke();
  g.beginPath();
  for (let x = from + 14; x < to - 14; x += 18) {
    g.moveTo(x, y + 8);
    g.quadraticCurveTo(x + 9, y + 3, x + 18, y + 8);
  }
  g.lineWidth = 1;
  g.stroke();
}

function eye(g: G, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = INK;
  g.fill();
}

function drawSerpent(g: G): void {
  for (const t of [
    'M -98 -48 C -92 -20, -80 -2, -70 6',
    'M -50 6 C -45 -40, -14 -40, -8 6',
    'M 12 6 C 16 -30, 42 -30, 46 6',
    'M 64 6 C 68 -18, 86 -24, 94 -10 C 100 2, 90 12, 82 2',
  ])
    tube(g, t, 12.5);
  for (const [fx, fy, a] of [
    [-38, -33, -0.5],
    [-29, -36, 0],
    [-20, -33, 0.5],
    [22, -26, -0.4],
    [29, -28, 0],
    [36, -26, 0.4],
  ] as const) {
    g.save();
    g.translate(fx, fy);
    g.rotate(a);
    shape(g, 'M -3.5 2 L 0 -10 L 3.5 2 Z', 1.6);
    g.restore();
  }
  shape(
    g,
    'M -92 -44 C -98 -64, -120 -68, -134 -60 L -150 -57 L -134 -51 L -147 -42 C -130 -36, -108 -34, -94 -38 Z',
  );
  g.beginPath();
  for (let tx = -146; tx < -134; tx += 3) {
    g.moveTo(tx, -55.5);
    g.lineTo(tx + 1.5, -52.5);
  }
  g.lineWidth = 1;
  g.stroke();
  eye(g, -117, -56, 2.2);
  shape(g, 'M -108 -62 Q -100 -82, -88 -86 Q -96 -76, -100 -60 Z', 1.6);
  waves(g, -130, 120, 10);
}

function drawWhale(g: G): void {
  shape(
    g,
    'M -58 2 C -74 -6, -84 -24, -80 -44 L -92 -58 C -84 -56, -76 -52, -72 -46 C -66 -56, -58 -60, -50 -60 L -62 -44 C -62 -26, -52 -12, -44 -6 Z',
  );
  const body = shape(
    g,
    'M -60 8 C -66 -22, -40 -44, 0 -44 C 36 -44, 62 -30, 74 -8 C 78 0, 76 6, 70 8 Z',
  );
  g.save();
  g.clip(body);
  g.beginPath();
  for (let y = -14; y < 10; y += 3.2) {
    g.moveTo(-70, y);
    g.lineTo(80, y - 4);
  }
  g.lineWidth = 0.9;
  g.strokeStyle = HATCH;
  g.stroke();
  g.restore();
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(74, -8);
  g.lineTo(40, -6);
  g.lineWidth = 1.6;
  g.stroke();
  g.beginPath();
  for (let tx = 44; tx < 72; tx += 4) {
    g.moveTo(tx, -7);
    g.lineTo(tx + 2, -2);
  }
  g.lineWidth = 1.1;
  g.stroke();
  eye(g, 46, -20, 2.4);
  shape(g, 'M -4 -43 Q 2 -58, 16 -62 Q 10 -52, 12 -42 Z', 1.6);
  g.beginPath();
  g.moveTo(20, -46);
  g.quadraticCurveTo(16, -70, 2, -84);
  g.moveTo(22, -46);
  g.quadraticCurveTo(26, -72, 40, -86);
  g.moveTo(21, -46);
  g.lineTo(21, -88);
  g.lineWidth = 1.3;
  g.stroke();
  for (const [dx, dy] of [
    [-2, -90],
    [6, -94],
    [21, -96],
    [34, -93],
    [44, -89],
  ] as const)
    eye(g, dx, dy, 1.6);
  waves(g, -100, 100, 12);
}

function drawKraken(g: G): void {
  for (const t of [
    'M -34 6 C -46 -24, -78 -34, -76 -58 C -74 -72, -58 -70, -62 -58',
    'M -56 6 C -66 -10, -96 -10, -104 -28 C -108 -40, -96 -44, -94 -34',
    'M 34 6 C 46 -24, 78 -34, 76 -58 C 74 -72, 58 -70, 62 -58',
    'M 56 6 C 66 -10, 96 -10, 104 -28 C 108 -40, 96 -44, 94 -34',
  ])
    tube(g, t, 8);
  const head = shape(g, 'M -24 6 C -28 -40, -16 -74, 0 -76 C 16 -74, 28 -40, 24 6 Z');
  g.save();
  g.clip(head);
  g.beginPath();
  for (let x = -30; x < 30; x += 4) {
    g.moveTo(x, -80);
    g.lineTo(x + 6, 10);
  }
  g.lineWidth = 0.8;
  g.strokeStyle = HATCH;
  g.stroke();
  g.restore();
  for (const x of [-9, 9]) {
    shape(g, `M ${x - 5} -28 Q ${x} -36, ${x + 5} -28 Q ${x} -22, ${x - 5} -28 Z`, 1.4);
    eye(g, x, -28.5, 1.8);
  }
  waves(g, -120, 120, 10);
}

function drawDragon(g: G): void {
  shape(
    g,
    'M -22 -8 C -36 -52, -6 -84, 26 -80 C 16 -70, 18 -62, 10 -56 C 18 -52, 20 -44, 12 -38 C 18 -32, 14 -22, 4 -10 Z',
  );
  g.beginPath();
  g.moveTo(-20, -10);
  g.lineTo(24, -79);
  g.moveTo(-14, -10);
  g.lineTo(10, -56);
  g.moveTo(-8, -10);
  g.lineTo(12, -38);
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.stroke();
  tube(g, 'M -82 -26 C -56 -12, -34 12, 0 2 C 30 -8, 50 -22, 72 -6 C 86 4, 98 0, 106 -12', 11);
  shape(g, 'M 104 -16 L 118 -20 L 110 -6 Z', 1.6);
  for (const lx of [-30, 24]) {
    g.beginPath();
    g.moveTo(lx, 4);
    g.lineTo(lx - 4, 18);
    g.lineTo(lx - 10, 20);
    g.moveTo(lx - 4, 18);
    g.lineTo(lx + 1, 22);
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
  }
  shape(
    g,
    'M -78 -22 C -84 -40, -104 -44, -118 -36 L -132 -34 L -118 -28 L -130 -20 C -114 -14, -94 -14, -80 -18 Z',
  );
  eye(g, -102, -33, 2);
  shape(g, 'M -96 -40 Q -90 -58, -78 -60 Q -86 -50, -88 -38 Z', 1.4);
  g.beginPath();
  g.moveTo(-132, -26);
  g.quadraticCurveTo(-140, -24, -144, -30);
  g.quadraticCurveTo(-148, -36, -154, -32);
  g.lineWidth = 1.2;
  g.stroke();
}

function drawFish(g: G): void {
  const body = shape(
    g,
    'M -84 0 C -60 -36, 20 -38, 58 -10 L 96 -32 C 88 -10, 88 10, 96 32 L 58 10 C 20 38, -60 36, -84 0 Z',
  );
  g.save();
  g.clip(body);
  g.strokeStyle = HATCH;
  g.lineWidth = 1;
  for (let x = -60; x < 60; x += 9)
    for (let y = -30; y < 34; y += 9) {
      g.beginPath();
      g.arc(x + ((y / 9) % 2 ? 4.5 : 0), y, 5, 0.3 * Math.PI, 0.7 * Math.PI);
      g.stroke();
    }
  g.restore();
  for (let k = 0; k < 7; k++)
    shape(g, `M ${-40 + k * 12} -28 L ${-34 + k * 12} -46 L ${-28 + k * 12} -27 Z`, 1.4);
  shape(g, 'M -84 0 L -62 -8 L -66 0 L -62 8 Z', 1.6);
  g.beginPath();
  for (let tx = -80; tx < -64; tx += 4) {
    g.moveTo(tx, -4);
    g.lineTo(tx + 2, 0);
  }
  g.strokeStyle = INK;
  g.lineWidth = 1;
  g.stroke();
  eye(g, -50, -10, 3);
  waves(g, -110, 110, 34);
}

function drawShip(g: G): void {
  shape(g, 'M -70 -4 C -60 18, 60 18, 74 -6 L 50 -2 L -48 -2 Z');
  g.beginPath();
  g.moveTo(0, -2);
  g.lineTo(0, -92);
  g.strokeStyle = INK;
  g.lineWidth = 2.4;
  g.stroke();
  const sail = shape(
    g,
    'M -34 -82 C -26 -60, -26 -30, -34 -14 L 34 -14 C 26 -30, 26 -60, 34 -82 Z',
  );
  g.save();
  g.clip(sail);
  g.beginPath();
  g.moveTo(0, -82);
  g.lineTo(0, -14);
  g.moveTo(-34, -48);
  g.lineTo(34, -48);
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.stroke();
  g.restore();
  shape(g, 'M 0 -92 L 22 -88 L 0 -84 Z', 1.4);
  waves(g, -100, 100, 14);
}

function drawRose(g: G): void {
  const r = 70;
  g.strokeStyle = INK;
  g.lineWidth = 1.4;
  for (const k of [0.62, 0.56]) {
    g.beginPath();
    g.arc(0, -6, r * k, 0, Math.PI * 2);
    g.stroke();
  }
  for (let k = 0; k < 8; k++) {
    const big = k % 2 === 0;
    const L = big ? r : r * 0.6;
    const w = big ? r * 0.16 : r * 0.11;
    g.save();
    g.translate(0, -6);
    g.rotate((k * Math.PI) / 4);
    g.beginPath();
    g.moveTo(0, -L);
    g.lineTo(w, 0);
    g.lineTo(0, 0);
    g.closePath();
    g.fillStyle = INK;
    g.fill();
    g.beginPath();
    g.moveTo(0, -L);
    g.lineTo(-w, 0);
    g.lineTo(0, 0);
    g.closePath();
    g.fillStyle = FILL;
    g.fill();
    g.stroke();
    g.restore();
  }
}

function drawLabel(g: G): void {
  g.font = 'italic 34px Georgia, "Times New Roman", serif';
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Terra incognita', 0, -4);
}

const DRAWINGS: Record<(typeof BEAST_KINDS)[number], (g: G) => void> = {
  serpent: drawSerpent,
  whale: drawWhale,
  kraken: drawKraken,
  dragon: drawDragon,
  fish: drawFish,
  ship: drawShip,
  rose: drawRose,
  label: drawLabel,
};

/** The sheet of drawings: 4 × 2 cells, red = ink, green = paper fill, alpha = coverage. */
export function beastAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ATLAS_CELL_W * ATLAS_COLS;
  c.height = ATLAS_CELL_H * ATLAS_ROWS;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  BEAST_KINDS.forEach((kind, i) => {
    g.save();
    g.translate(
      (i % ATLAS_COLS) * ATLAS_CELL_W + ATLAS_CELL_W / 2,
      Math.floor(i / ATLAS_COLS) * ATLAS_CELL_H + ATLAS_CELL_H * 0.62,
    );
    g.scale(1.75, 1.75);
    DRAWINGS[kind](g);
    g.restore();
  });
  return c;
}

/**
 * GLSL (ES 3.0) for the shaders. Needs, declared before it: `uniform float uCols, uRows;` and
 * `float vnoise(vec2 p)` (smooth noise, about 0–1, one unit per tile at scale 1). Declares and
 * uses `uKnown` (the softened field, linear, wrapping east–west), `uBeastGrid` (nearest) and
 * `uBeastAtlas`. `uncharted(col, t, cover)` returns the colour at map point t (in tiles, x already
 * wrapped into 0–cols) with the parchment, edge and drawings laid over `col`; `cover` is how much
 * of it is parchment or ink (the 3D sea uses it as opacity). `unchartedLayer(t)` is the same layer
 * on its own, premultiplied (the 2D map draws it over the map).
 */
export function unchartedGlsl(linear: boolean): string {
  const c = (rgb: readonly number[]) =>
    `vec3(${rgb.map((v) => (linear ? Math.pow(v, 2.2) : v).toFixed(4)).join(', ')})`;
  return /* glsl */ `
uniform sampler2D uKnown, uBeastGrid, uBeastAtlas;
const vec3 kPaper = ${c(PARCHMENT_RGB.map((v) => v / 255))};
const vec3 kInk = ${c([0.29, 0.19, 0.11])};
const vec3 kWash = ${c([0.45, 0.32, 0.2])};
const vec2 kCell = vec2(${BEAST_CELL_W.toFixed(1)}, ${BEAST_CELL_H.toFixed(1)});
const vec2 kBeast = vec2(${BEAST_W.toFixed(1)}, ${BEAST_H.toFixed(1)});
// The drawing whose grid cell is \`cell\`, at map point t: (ink, paper fill).
vec2 unchartedBeast(vec2 t, vec2 cell) {
  vec2 g = vec2(textureSize(uBeastGrid, 0));
  if (cell.y < 0.0 || cell.y >= g.y) return vec2(0.0);
  cell.x = mod(cell.x, g.x);
  vec4 b = texture(uBeastGrid, (cell + 0.5) / g);
  if (b.r <= 0.0) return vec2(0.0);
  float kind = floor(b.r * 255.0 + 0.5) - 1.0;
  vec2 q = t - (cell + vec2(b.b, b.a)) * kCell;
  q.x = mod(q.x + uCols * 0.5, uCols) - uCols * 0.5;
  q /= kBeast;
  if (b.g > 0.5) q.x = -q.x;
  if (abs(q.x) >= 0.5 || abs(q.y) >= 0.5) return vec2(0.0);
  vec2 at = vec2(mod(kind, 4.0), floor(kind / 4.0));
  vec4 s = texture(uBeastAtlas, (at + q + 0.5) / vec2(4.0, 2.0));
  return vec2(s.r, s.g) * s.a;
}
float unchartedLine(float f, float level, float widthPx, float fw) {
  float d = abs(f - level) / fw;
  return 1.0 - smoothstep(widthPx * 0.5 - 0.6, widthPx * 0.5 + 0.6, d);
}
vec4 unchartedOver(vec4 o, vec3 c, float a) {
  return vec4(o.rgb * (1.0 - a) + c * a, o.a * (1.0 - a) + a);
}
// The chart layer at map point t, premultiplied: rgb = its colour times its cover, a = its cover.
vec4 unchartedLayer(vec2 t) {
  vec2 res = vec2(uCols, uRows);
  float f = texture(uKnown, t / res).r
    + (vnoise(t * 0.07 + 13.0) - 0.5) * 0.24
    + (vnoise(t * 0.31 + 5.0) - 0.5) * 0.06;
  float fw = max(fwidth(f), 1e-4);
  if (f > 0.9) return vec4(0.0);
  float a = 1.0 - smoothstep(0.5 - fw, 0.5 + fw, f);
  // Aged paper: broad stains and a fine, even grain.
  float stain = vnoise(t * 0.045 + 31.0) * 0.65 + vnoise(t * 0.17) * 0.35;
  float grain = vnoise(t * 2.3 + 71.0) * 0.6 + vnoise(t * 5.1) * 0.4;
  vec3 paper = kPaper * (1.0 - 0.16 * stain - 0.035 * grain);
  // The drawings of this grid cell and of the three next to it on this side (they may reach over).
  vec2 inCell = t / kCell;
  vec2 cell = floor(inCell);
  vec2 side = sign(fract(inCell) - 0.5);
  vec2 s = unchartedBeast(t, cell);
  s = max(s, unchartedBeast(t, cell + vec2(side.x, 0.0)));
  s = max(s, unchartedBeast(t, cell + vec2(0.0, side.y)));
  s = max(s, unchartedBeast(t, cell + side));
  paper = mix(paper, kPaper, s.y);
  paper = mix(paper, kInk, s.x * 0.92);
  // Faint offset lines along the edge, on the paper side, as old charts draw along a coast.
  float ink = 0.0;
  ink = max(ink, 0.42 * unchartedLine(f, 0.42, 1.0, fw));
  ink = max(ink, 0.32 * unchartedLine(f, 0.34, 1.0, fw));
  ink = max(ink, 0.22 * unchartedLine(f, 0.26, 1.0, fw));
  ink = max(ink, 0.14 * unchartedLine(f, 0.18, 1.0, fw));
  paper = mix(paper, kInk, ink);
  // Known ground just inside the edge takes a little of the ink's tone; then the paper; then the
  // inked edge itself.
  vec4 o = unchartedOver(vec4(0.0), kWash, 0.16 * (1.0 - smoothstep(0.5, 0.85, f)) * (1.0 - a));
  o = unchartedOver(o, paper, a);
  return unchartedOver(o, kInk, 0.88 * unchartedLine(f, 0.5, 1.7, fw));
}
vec3 uncharted(vec3 col, vec2 t, out float cover) {
  vec4 o = unchartedLayer(t);
  cover = o.a;
  return col * (1.0 - o.a) + o.rgb;
}
`;
}
