/** Monument pictures (Phase 19, W11): oceania. */
import type { MonumentArt } from './card.ts';
import {
  B,
  L,
  R,
  T,
  clouds,
  darken,
  f,
  folk,
  glow,
  ground,
  grove,
  lighten,
  mist,
  mix,
  peaks,
  poly,
  ridge,
  rnd,
  shadow,
  sky,
  strokes,
  sunDisc,
  thicket,
  waters,
  way,
  type Art,
  type Pt,
} from './kit.ts';

/** A view from above a corner: x to the right, y up, z towards the viewer, turned by `turn`. */
type View = (x: number, y: number, z: number) => Pt;
const view = (ox: number, oy: number, s: number, turn: number, tilt: number): View => {
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  return (x, y, z) => [ox + s * (x * c + z * n), oy + s * ((z * c - x * n) * tilt - y)];
};

const jitter = (a: Art, p: Pt, k: number): Pt => [p[0] + rnd(a, -k, k), p[1] + rnd(a, -k, k)];

/** Fitted stones filling a four-cornered face, given foot left, foot right, top right, top left. */
function stones(
  a: Art,
  q: readonly [Pt, Pt, Pt, Pt],
  rows: number,
  cols: number,
  col: string,
  o: { vary?: number; line?: number; wobble?: number } = {},
): string {
  const at = (u: number, v: number): Pt => {
    const l = [q[0][0] + (q[3][0] - q[0][0]) * v, q[0][1] + (q[3][1] - q[0][1]) * v];
    const r = [q[1][0] + (q[2][0] - q[1][0]) * v, q[1][1] + (q[2][1] - q[1][1]) * v];
    return [l[0]! + (r[0]! - l[0]!) * u, l[1]! + (r[1]! - l[1]!) * u];
  };
  const vary = o.vary ?? 0.2;
  let out = poly(a, q, darken(col, 0.4), { line: 0.5 });
  for (let i = 0; i < rows; i++) {
    let u = 0;
    while (u < 0.999) {
      const next = u + rnd(a, 0.62, 1.4) / cols;
      const e = next > 1 - 0.5 / cols ? 1 : next;
      const [v0, v1] = [i / rows, (i + 1) / rows];
      const m = 0.04 / rows;
      const g = 0.05 / cols;
      const w = o.wobble ?? 0.4;
      out += poly(
        a,
        [
          jitter(a, at(u + g, v0 + m), w),
          jitter(a, at(e - g, v0 + m), w),
          jitter(a, at(e - g, v1 - m), w),
          jitter(a, at(u + g, v1 - m), w),
        ],
        a.r() > 0.5 ? lighten(col, rnd(a, 0, vary)) : darken(col, rnd(a, 0, vary)),
        { line: o.line ?? 0.35 },
      );
      u = e;
    }
  }
  return out;
}

/** A long thatched roof with rounded ends on low posts; (x, y) is the middle of its foot. */
function thatched(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { ridge?: number; wall?: number; sag?: number; col?: string } = {},
): string {
  const [rw, wall, sag] = [(o.ridge ?? 0.6) * w, o.wall ?? h * 0.24, o.sag ?? 0];
  const col = o.col ?? '#b18a4c';
  const [t, e] = [y - h, y - wall];
  let out = `<rect x="${f(x - w * 0.42)}" y="${f(e - 1)}" width="${f(w * 0.84)}" height="${f(wall + 1)}" fill="#3a2616"/>`;
  const posts: [number, number, number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const px = x - w * 0.42 + (w * 0.84 * i) / 6;
    posts.push([px, y, px, e]);
  }
  out += strokes(a, posts, '#a07848', Math.max(0.8, w * 0.022), 1);
  out += a.p.shape(
    `M${f(x - w / 2)} ${f(e + 1)}Q${f(x - rw / 2 - (w - rw) * 0.16)} ${f(e - (e - t) * 0.6)} ${f(x - rw / 2)} ${f(t)}Q${f(x)} ${f(t + sag)} ${f(x + rw / 2)} ${f(t)}Q${f(x + rw / 2 + (w - rw) * 0.16)} ${f(e - (e - t) * 0.6)} ${f(x + w / 2)} ${f(e + 1)}Q${f(x)} ${f(e + h * 0.1)} ${f(x - w / 2)} ${f(e + 1)}Z`,
    col,
  );
  const straw: [number, number, number, number][] = [];
  const n = Math.max(6, Math.round(w / 3.4));
  for (let i = 1; i < n; i++) {
    const k = i / n - 0.5;
    straw.push([x + k * rw, t + 1.5 + sag * (0.5 - 2 * k * k), x + k * w * 0.96, e + h * 0.05]);
  }
  return out + strokes(a, straw, darken(col, 0.45), 0.45, 0.7);
}

/** A carved ancestor of Rapa Nui, seen from the front, with inlaid eyes; some wear a red crown. */
function moai(a: Art, x: number, y: number, h: number, crown: boolean, tone: string): string {
  const X = (u: number) => f(x + u * h);
  const Y = (v: number) => f(y - v * h);
  const dark = darken(tone, 0.5);
  let out = a.p.shape(
    `M${X(-0.15)} ${Y(0)}L${X(-0.165)} ${Y(0.2)}Q${X(-0.2)} ${Y(0.4)} ${X(-0.11)} ${Y(0.45)}H${X(0.11)}Q${X(0.2)} ${Y(0.4)} ${X(0.165)} ${Y(0.2)}L${X(0.15)} ${Y(0)}Z`,
    tone,
  );
  // Arms along the sides, long hands meeting low on the belly.
  out += a.p.line(
    `M${X(-0.115)} ${Y(0.36)}Q${X(-0.135)} ${Y(0.2)} ${X(-0.115)} ${Y(0.085)}L${X(-0.02)} ${Y(0.05)}M${X(0.115)} ${Y(0.36)}Q${X(0.135)} ${Y(0.2)} ${X(0.115)} ${Y(0.085)}L${X(0.02)} ${Y(0.05)}M${X(-0.09)} ${Y(0.31)}Q${X(-0.04)} ${Y(0.27)} ${X(-0.01)} ${Y(0.31)}M${X(0.09)} ${Y(0.31)}Q${X(0.04)} ${Y(0.27)} ${X(0.01)} ${Y(0.31)}`,
    dark,
    0.8,
    0.75,
  );
  out += `<path d="M${X(0.05)} ${Y(0)}Q${X(0.09)} ${Y(0.24)} ${X(0.05)} ${Y(0.45)}H${X(0.11)}Q${X(0.2)} ${Y(0.4)} ${X(0.165)} ${Y(0.2)}L${X(0.15)} ${Y(0)}Z" fill="#1d140d" opacity="0.3"/>`;
  // Long ears, then the head.
  for (const s of [-1, 1])
    out += a.p.shape(
      `M${X(s * 0.115)} ${Y(0.86)}L${X(s * 0.15)} ${Y(0.83)}L${X(s * 0.146)} ${Y(0.6)}L${X(s * 0.118)} ${Y(0.57)}Z`,
      darken(tone, s > 0 ? 0.28 : 0.04),
      { line: 0.45 },
    );
  out += a.p.shape(
    `M${X(-0.09)} ${Y(0.44)}L${X(-0.125)} ${Y(0.53)}L${X(-0.116)} ${Y(0.88)}Q${X(-0.1)} ${Y(0.985)} ${X(0)} ${Y(1)}Q${X(0.1)} ${Y(0.985)} ${X(0.116)} ${Y(0.88)}L${X(0.125)} ${Y(0.53)}L${X(0.09)} ${Y(0.44)}Z`,
    lighten(tone, 0.08),
  );
  out += `<path d="M${X(0.045)} ${Y(0.44)}L${X(0.06)} ${Y(0.7)}L${X(0.055)} ${Y(0.99)}Q${X(0.1)} ${Y(0.975)} ${X(0.116)} ${Y(0.88)}L${X(0.125)} ${Y(0.53)}L${X(0.09)} ${Y(0.44)}Z" fill="#1d140d" opacity="0.32"/>`;
  // The shadow under the jaw and the brow; deep eyes with white coral.
  out += `<path d="M${X(-0.1)} ${Y(0.455)}L${X(-0.12)} ${Y(0.52)}Q${X(0)} ${Y(0.485)} ${X(0.12)} ${Y(0.52)}L${X(0.1)} ${Y(0.455)}Z" fill="#1d140d" opacity="0.5"/>`;
  out += `<path d="M${X(-0.112)} ${Y(0.835)}L${X(-0.02)} ${Y(0.82)}L${X(-0.035)} ${Y(0.745)}L${X(-0.105)} ${Y(0.755)}ZM${X(0.112)} ${Y(0.835)}L${X(0.02)} ${Y(0.82)}L${X(0.035)} ${Y(0.745)}L${X(0.105)} ${Y(0.755)}Z" fill="#241a12" opacity="0.78"/>`;
  for (const s of [-1, 1])
    out += `<ellipse cx="${X(s * 0.068)}" cy="${Y(0.785)}" rx="${f(h * 0.028)}" ry="${f(h * 0.015)}" fill="#f4eede"/><circle cx="${X(s * 0.066)}" cy="${Y(0.786)}" r="${f(h * 0.011)}" fill="#7a2f20"/>`;
  out += a.p.shape(
    `M${X(-0.118)} ${Y(0.86)}Q${X(0)} ${Y(0.885)} ${X(0.118)} ${Y(0.86)}L${X(0.112)} ${Y(0.825)}Q${X(0)} ${Y(0.845)} ${X(-0.112)} ${Y(0.825)}Z`,
    lighten(tone, 0.2),
    { line: 0.35 },
  );
  out += a.p.shape(
    `M${X(-0.018)} ${Y(0.84)}L${X(0.018)} ${Y(0.84)}L${X(0.05)} ${Y(0.67)}Q${X(0)} ${Y(0.645)} ${X(-0.05)} ${Y(0.67)}Z`,
    lighten(tone, 0.24),
    { line: 0.45 },
  );
  out += a.p.shape(
    `M${X(-0.068)} ${Y(0.6)}Q${X(0)} ${Y(0.635)} ${X(0.068)} ${Y(0.6)}Q${X(0)} ${Y(0.565)} ${X(-0.068)} ${Y(0.6)}Z`,
    lighten(tone, 0.12),
    { line: 0.45 },
  );
  out += a.p.line(`M${X(-0.066)} ${Y(0.6)}H${X(0.066)}`, dark, 0.7);
  if (crown) {
    const c = '#a9503a';
    out += a.p.shape(
      `M${X(-0.13)} ${Y(0.98)}L${X(-0.142)} ${Y(1.1)}Q${X(0)} ${Y(1.135)} ${X(0.142)} ${Y(1.1)}L${X(0.13)} ${Y(0.98)}Q${X(0)} ${Y(0.95)} ${X(-0.13)} ${Y(0.98)}Z`,
      c,
    );
    out += a.p.shape(
      `M${X(-0.055)} ${Y(1.11)}L${X(-0.05)} ${Y(1.16)}Q${X(0)} ${Y(1.175)} ${X(0.05)} ${Y(1.16)}L${X(0.055)} ${Y(1.11)}Z`,
      lighten(c, 0.08),
    );
    out += `<path d="M${X(0.05)} ${Y(0.96)}L${X(0.06)} ${Y(1.12)}L${X(0.142)} ${Y(1.1)}L${X(0.13)} ${Y(0.98)}Z" fill="#1d0a05" opacity="0.32"/>`;
  }
  return out;
}

/** ʻAnakena: seven ancestors on their platform above the white beach, looking inland. */
const ahuNauNau: MonumentArt = {
  setting: 'polynesia',
  draw: (a) => {
    let back =
      sky(a, ['#4179ad', '#8fc2d6', '#f7e3b4'], 146) +
      sunDisc(a, 352, 92, 10, '#ffe6a0') +
      clouds(a, 58, 4, '#fffaf0', 0.85, 34) +
      clouds(a, 122, 5, '#f8ecd2', 0.6, 10);
    back += waters(a, 142, 184, '#2f8fae', 352);
    // The headlands of the bay, and surf along the sand.
    back +=
      a.p.shape(`M${L} 150Q40 124 78 138Q104 146 116 158H${L}Z`, '#7d8a52', { line: 0.4 }) +
      a.p.shape(`M${R} 150Q388 134 356 146Q330 154 322 160H${R}Z`, '#8a9058', { line: 0.4 });
    back += a.p.line(
      `M${L} 172Q90 164 170 171T330 169T${R} 173M${L} 178Q110 171 220 177T${R} 178`,
      '#ffffff',
      2,
      0.8,
    );
    back += a.p.shape(`M${L} 176Q140 172 260 178T${R} 176V${B}H${L}Z`, '#ecdcb2', { line: false });
    back += a.p.shape(`M${L} 204Q120 194 240 200T${R} 198V${B}H${L}Z`, '#a8a95c', { line: false });
    let grass = '';
    for (let i = 0; i < 60; i++) {
      const [x, y] = [rnd(a, L, R), rnd(a, 212, B)];
      grass += `M${f(x)} ${f(y)}l1 -4m1 4l1.6 -3`;
    }
    back += a.p.line(grass, '#6d7436', 0.6, 0.7);
    // The platform: fitted basalt, lower wings, a paved ramp of beach stones before it.
    const basalt = '#6f6a64';
    let m = shadow(a, 216, 214, 300, 60, 0.18);
    m += stones(a, [[40, 203], [84, 203], [84, 192], [52, 194]], 2, 5, basalt); // prettier-ignore
    m += stones(a, [[336, 203], [380, 203], [368, 194], [336, 192]], 2, 5, basalt); // prettier-ignore
    m += poly(
      a,
      [
        [72, 184],
        [348, 184],
        [340, 176],
        [80, 176],
      ],
      '#a79e8e',
    );
    m += stones(a, [[70, 203], [350, 203], [348, 184], [72, 184]], 3, 20, basalt, { wobble: 0.6 }); // prettier-ignore
    const heights = [86, 92, 96, 93, 88, 80, 74];
    const crowned = [false, true, true, true, true, false, false];
    const tones = ['#948a78', '#8c8272', '#988d79', '#8a8174', '#93897a', '#8d8371', '#978c7c'];
    for (let i = 0; i < 7; i++) {
      const x = 92 + i * 39.5;
      m += stones(a, [[x - 16, 184], [x + 16, 184], [x + 14, 179], [x - 14, 179]], 1, 2, '#857d72'); // prettier-ignore
      m += moai(a, x, 180.5, heights[i]!, crowned[i]!, tones[i]!);
    }
    m += poly(
      a,
      [
        [66, 203],
        [354, 203],
        [366, 217],
        [54, 217],
      ],
      '#8f8a78',
    );
    for (let i = 0; i < 4; i++) {
      const y = 205.4 + i * 3.2;
      const n = 46 - i * 4;
      const [x0, x1] = [64 - i * 2.8, 356 + i * 2.8];
      for (let k = 0; k < n; k++)
        m += `<ellipse cx="${f(x0 + ((k + 0.5) / n) * (x1 - x0))}" cy="${f(y)}" rx="${f(2.5 + i * 0.3)}" ry="${f(1.1 + i * 0.14)}" fill="${lighten(basalt, rnd(a, 0.1, 0.45))}" stroke="#2a201a" stroke-width="0.3"/>`;
    }
    const cape = { cloth: '#d8b46a', trim: '#efe6d2' };
    const front =
      grove(a, [
        [30, 206, 82, 'palm'],
        [50, 210, 60, 'palm'],
        [388, 208, 76, 'palm'],
        [372, 214, 52, 'palm'],
      ]) +
      thatched(a, 74, 233, 62, 15, { ridge: 0.42, wall: 3.5, col: '#a98a55' }) +
      folk(a, [
        [148, 226, 22, 0, { ...cape, pose: 'staff' }],
        [164, 229, 22, 1, { cloth: '#efe6d2', trim: '#a8352b' }],
        [178, 232, 21, 2, { pose: 'offer' }],
        [262, 228, 21, 3, { pose: 'raise', flip: true }],
        [276, 232, 22, 0, { flip: true, cloth: '#efe6d2', trim: '#c4a05a' }],
        [318, 230, 20, 2, { pose: 'sit', flip: true }],
        [334, 232, 20, 1, { pose: 'sit', flip: true }],
      ]);
    return { back, main: m, front, box: [70, 74, 350, 204], tear: [110, 74, 340, 196] };
  },
};

/** Tongatapu: the great trilithon of coral limestone after a passing shower. */
const haamonga: MonumentArt = {
  setting: 'polynesia',
  draw: (a) => {
    let back =
      sky(a, ['#6f9bb4', '#b9d4d6', '#eef0d2'], 156) +
      clouds(a, 40, 5, '#8fa3ae', 0.55, 24) +
      clouds(a, 74, 4, '#fdfbf0', 0.8, 26);
    // The rainbow over the palms.
    ['#c65a4a', '#e09a4a', '#ecd872', '#7fb46a', '#5a93c0', '#8a6fae'].forEach((c, i) => {
      const r = 176 - i * 3.6;
      back += a.p.line(
        `M${f(226 - r)} 196A${f(r)} ${f(r * 0.94)} 0 0 1 ${f(226 + r)} 196`,
        c,
        3.8,
        0.34,
      );
    });
    back +=
      ridge(a, 158, '#8db08c', 6, 6) +
      thicket(a, L, R, 162, 18, '#4d7f46') +
      grove(a, [
        [30, 166, 66, 'palm'],
        [60, 164, 50, 'palm'],
        [84, 166, 60, 'palm'],
        [330, 166, 58, 'palm'],
        [356, 164, 70, 'palm'],
        [392, 166, 60, 'palm'],
      ]) +
      thatched(a, 54, 182, 52, 26, { ridge: 0.42 }) +
      thatched(a, 362, 184, 60, 28, { ridge: 0.42 }) +
      ground(a, 170, '#6fa04a');
    // The way of the chiefs runs through the gate.
    back += way(a, 212, 172, 9, 196, 50, '#e6dcc0');
    const coral = '#c9bfa6';
    const P = view(206, 208, 25.5, -0.42, 0.27);
    const h = 5;
    let m = `<path d="M124 206L300 216L384 226L190 222Z" fill="#1c1a06" opacity="0.26"/>`;
    const upright = (x: number): string => {
      const [t, t1, d, d1] = [0.85, 0.72, 2.1, 1.75];
      const side = darken(coral, 0.3);
      let o = poly(
        a,
        [
          P(x + t, 0, d),
          P(x + t, 0, -d),
          P(x + t1, h, -d1),
          P(x + t1, h, -0.45),
          P(x + t1, h - 0.8, -0.45),
          P(x + t1, h - 0.8, 0.45),
          P(x + t1, h, 0.45),
          P(x + t1, h, d1),
        ],
        side,
        { line: 0.7 },
      );
      o += poly(a, [P(x - t, 0, d), P(x + t, 0, d), P(x + t1, h, d1), P(x - t1, h, d1)], coral, {
        line: 0.7,
      });
      o += poly(
        a,
        [P(x - t1, h, d1), P(x + t1, h, d1), P(x + t1, h, 0.45), P(x - t1, h, 0.45)],
        lighten(coral, 0.3),
        { line: 0.6 },
      );
      o += poly(
        a,
        [P(x - t1, h, -0.45), P(x + t1, h, -0.45), P(x + t1, h, -d1), P(x - t1, h, -d1)],
        lighten(coral, 0.3),
        { line: 0.6 },
      );
      // Weathering: pits, layers of the reef, moss at the foot.
      for (let i = 0; i < 26; i++) {
        const [u, v] = [rnd(a, -0.85, 0.85), rnd(a, 0.05, 0.95)];
        const p = P(x + u * (t - 0.13 * v), h * v, d - 0.35 * v);
        o += `<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="${f(rnd(a, 0.5, 1.7))}" ry="${f(rnd(a, 0.4, 1))}" fill="#6d634e" opacity="0.55"/>`;
        const q = P(x + t - 0.13 * v, h * v, rnd(a, -0.9, 0.9) * (d - 0.35 * v));
        if (v < 0.82)
          o += `<ellipse cx="${f(q[0])}" cy="${f(q[1])}" rx="${f(rnd(a, 0.5, 1.9))}" ry="${f(rnd(a, 0.4, 1.1))}" fill="#453b2c" opacity="0.55"/>`;
      }
      const bands: [number, number, number, number][] = [0.22, 0.47, 0.7].map((v) => {
        const [p, q] = [P(x + t - 0.13 * v, h * v, d - 0.35 * v), P(x + t - 0.13 * v, h * v, -d + 0.35 * v)]; // prettier-ignore
        return [p[0], p[1], q[0], q[1]];
      });
      o += strokes(a, bands, '#3f3526', 0.7, 0.45);
      for (let i = 0; i < 7; i++) {
        const p = P(x - t + (i / 6) * 2 * t, 0.12, d);
        o += `<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="4" ry="${f(rnd(a, 1.6, 4))}" fill="#6f8f45" opacity="0.7"/>`;
      }
      return o;
    };
    m += upright(-2.05) + upright(2.05);
    // The lintel lies in notches cut into both uprights; their front horns stand before it.
    const [z, y0, y1] = [0.42, h - 0.8, h + 0.28];
    m += poly(a, [P(3.05, y0, z), P(3.05, y0, -z), P(3.05, y1, -z), P(3.05, y1, z)], darken(coral, 0.36), { line: 0.7 }); // prettier-ignore
    m += poly(a, [P(-3.05, y0, z), P(3.05, y0, z), P(3.05, y1, z), P(-3.05, y1, z)], '#d6ccb2', {
      line: 0.7,
    });
    m += poly(a, [P(-3.05, y1, z), P(3.05, y1, z), P(3.05, y1, -z), P(-3.05, y1, -z)], '#ece4cd', {
      line: 0.7,
    });
    const crack = [-2, -0.7, 0.6, 1.9].map((x) => {
      const [p, q] = [P(x, y1, z), P(x + 0.2, y0, z)];
      return [p[0], p[1], q[0], q[1]] as const;
    });
    m += strokes(a, crack, '#6d634e', 0.6, 0.6);
    for (const x of [-2.05, 2.05]) {
      const [t1, d1] = [0.72, 1.75];
      const k = 0.86;
      m += poly(a, [P(x + t1, y0, 0.45), P(x + t1 + 0.02, y0, d1 + 0.05), P(x + t1, h, d1), P(x + t1, h, 0.45)], darken(coral, 0.3), { line: 0.7 }); // prettier-ignore
      m += poly(a, [P(x - t1 * k, y0, d1 + 0.06), P(x + t1, y0, d1 + 0.06), P(x + t1, h, d1), P(x - t1, h, d1)], coral, { line: false }); // prettier-ignore
      m += poly(a, [P(x - t1, h, d1), P(x + t1, h, d1), P(x + t1, h, 0.45), P(x - t1, h, 0.45)], lighten(coral, 0.34), { line: 0.7 }); // prettier-ignore
    }
    const mat = { cloth: '#efe6d2', trim: '#a8352b' };
    const front =
      folk(a, [
        [196, 219, 27, 0, { cloth: '#c4a05a', trim: '#a8352b', pose: 'staff' }],
        [212, 225, 28, 1, mat],
        [180, 227, 27, 2, { pose: 'offer' }],
        [66, 220, 22, 3, { pose: 'carry' }],
        [82, 224, 22, 1],
        [346, 222, 22, 0, { flip: true, pose: 'raise' }],
        [362, 226, 22, 2, { flip: true }],
      ]) +
      thicket(a, L, 48, 238, 11, '#4d7f3a') +
      thicket(a, 372, R, 238, 12, '#4d7f3a');
    return { back, main: m, front, box: [114, 58, 306, 216], tear: [170, 58, 306, 200] };
  },
};

/** Lelu: a canal between the high basalt walls of the ruler's town, in soft island rain. */
const lelu: MonumentArt = {
  setting: 'polynesia',
  draw: (a) => {
    const [vx, vy, k] = [206, 122, 92];
    const P = (x: number, y: number, z: number): Pt => [vx + (x * k) / z, vy + ((1 - y) * k) / z];
    let back =
      sky(a, ['#7d949c', '#a9bcb8', '#d6dcc6'], 118) +
      clouds(a, 40, 5, '#6f858d', 0.5, 26) +
      peaks(a, 118, '#6f8f86', [
        [96, 54, 96],
        [206, 72, 104],
        [312, 48, 90],
        [384, 34, 60],
      ]) +
      mist(a, 74, 26, '#e4ebe2', 0.8) +
      ridge(a, 116, '#567a5c', 12, 7) +
      mist(a, 104, 18, '#e4ebe2', 0.5);
    // Paving on both banks, and the canal between.
    back += poly(a, [P(-3, 0, 0.6), P(-1.4, 0, 9), P(1.6, 0, 9), P(3, 0, 0.6)], '#a59a80', {
      line: false,
    });
    back += waters(a, 126, B, '#4d8583');
    back += poly(a, [P(-1.5, 0, 0.6), P(-0.62, 0, 0.6), P(-0.62, 0, 3.4), P(-1.5, 0, 3.4)], '#b3a88c'); // prettier-ignore
    back += poly(a, [P(1.5, 0, 0.6), P(0.72, 0, 0.6), P(0.72, 0, 3.4), P(1.5, 0, 3.4)], '#a89d82');
    const kerb = '#6f7478';
    back += stones(a, [P(-0.62, -0.13, 0.62), P(-0.62, -0.13, 3.4), P(-0.62, 0, 3.4), P(-0.62, 0, 0.62)], 1, 18, kerb); // prettier-ignore
    back += stones(a, [P(0.72, -0.13, 3.4), P(0.72, -0.13, 0.62), P(0.72, 0, 0.62), P(0.72, 0, 3.4)], 1, 18, kerb); // prettier-ignore
    const stone = '#646c70';
    /** A wall along the canal, stone by stone; the lower courses are great boulders. */
    const flank = (x: number, z0: number, z1: number, h: number, dark: number): string => {
      const col = darken(stone, dark);
      const at = (z: number, y: number) => P(x, y, z);
      let out = poly(a, [at(z0, 0), at(z1, 0), at(z1, h), at(z0, h)], darken(col, 0.5));
      const rows = 9;
      let y = 0;
      for (let i = 0; i < rows; i++) {
        const hh = (h / rows) * (i < 3 ? 1.45 : 0.775);
        let z = z0;
        while (z < z1 - 0.01) {
          const step = (i < 3 ? 0.13 : 0.24) * z * rnd(a, 0.7, 1.4);
          const e = z + step > z1 - 0.05 ? z1 : z + step;
          const c = a.r() > 0.5 ? lighten(col, rnd(a, 0, 0.26)) : darken(col, rnd(a, 0, 0.2));
          const g = 0.008 * z;
          out += poly(
            a,
            [at(z + g, y + 0.012), at(e - g, y + 0.012), at(e - g, y + hh - 0.01), at(z + g, y + hh - 0.01)].map((p) => jitter(a, p, 0.7 / z)), // prettier-ignore
            mix(c, '#56744a', a.r() < 0.16 ? 0.35 : 0.04),
            { line: 0.4 },
          );
          z = e;
        }
        y += hh;
      }
      // Loose crowns along the top.
      for (let z = z0; z < z1; z += 0.12 * z) {
        const p = at(z, h);
        const r = rnd(a, 3, 5.4) / z;
        out += a.p.shape(
          `M${f(p[0] - r * 1.6)} ${f(p[1] + 1)}l${f(r * 0.7)} ${f(-r)}h${f(r * 1.7)}l${f(r * 0.8)} ${f(r)}Z`,
          lighten(col, rnd(a, 0, 0.24)),
          { line: 0.4 },
        );
      }
      return out;
    };
    const gate = (x: number, z0: number, z1: number, h: number): string =>
      poly(a, [P(x, 0, z0), P(x, 0, z1), P(x, h, z1), P(x, h, z0)], '#1a1f20') +
      poly(a, [P(x, h, z0 - 0.06), P(x, h, z1 + 0.09), P(x, h + 0.12, z1 + 0.09), P(x, h + 0.12, z0 - 0.06)], '#8d9698'); // prettier-ignore
    const roof = (x: number, z: number, y: number, w: number, h: number): string => {
      const p = P(x, y, z);
      return thatched(a, p[0], p[1], (w * k) / z, (h * k) / z, {
        ridge: 0.66,
        wall: (h * k * 0.2) / z,
        sag: (h * k * 0.1) / z,
        col: '#a4844e',
      });
    };
    // Compounds beyond, then the ruler's own at the end of the canal, then the near walls.
    let m = roof(-2.6, 3.7, 1.2, 2.5, 1.9) + roof(2.8, 3.8, 1.2, 2.6, 1.8);
    m += grove(a, [
      [136, 128, 58, 'palm'],
      [284, 126, 62, 'palm'],
    ]);
    m += roof(0.25, 4.1, 1.1, 3.3, 2.7);
    m += stones(a, [P(-1.5, 0, 3.4), P(1.5, 0, 3.4), P(1.5, 1.9, 3.4), P(-1.5, 1.9, 3.4)], 7, 9, stone, { wobble: 0.5 }); // prettier-ignore
    const door = [P(-0.05, 0, 3.4), P(0.5, 0, 3.4), P(0.5, 0.95, 3.4), P(-0.05, 0.95, 3.4)];
    m += poly(a, door, '#1a1f20') + glow(a, 212, 142, 16, '#ffc06a', 0.6);
    m += roof(-2.55, 2.3, 1.5, 2.1, 1.5) + roof(2.5, 2.2, 1.5, 2.1, 1.5);
    m += flank(-1.5, 0.66, 3.4, 2.05, 0) + flank(1.5, 0.64, 3.4, 2, 0.22);
    m += gate(-1.5, 1.3, 1.62, 1.1) + gate(1.5, 1.5, 1.95, 1.1);
    let front = folk(a, [
      [120, 176, 26, 0, { pose: 'carry' }],
      [108, 184, 28, 1, { cloth: '#efe6d2', trim: '#a8352b' }],
      [292, 178, 26, 2, { pose: 'staff', flip: true }],
      [186, 206, 24, 3, { pose: 'sit' }],
      [230, 206, 24, 0, { pose: 'sit' }],
    ]);
    // An outrigger canoe bringing the island's gifts: breadfruit, taro and mats.
    for (const [x, c] of [
      [203, '#7f9a4a'],
      [211, '#93a852'],
      [207, '#a8b45e'],
    ] as const)
      front += `<circle cx="${x}" cy="${x === 207 ? 197 : 201}" r="4.4" fill="${c}" stroke="#2a201a" stroke-width="0.5"/>`;
    front +=
      `<ellipse cx="208" cy="213" rx="58" ry="3.4" fill="#12302f" opacity="0.4"/>` +
      a.p.line('M182 205l-5 13M236 205l-5 13M156 219h92', '#8a5f36', 1.7) +
      a.p.shape('M146 196Q160 206 208 206Q256 206 272 195Q262 213 208 213Q154 213 146 196Z', '#6e4326'); // prettier-ignore
    let rain = '';
    for (let i = 0; i < 150; i++) {
      const [x, y] = [rnd(a, L, R + 14), rnd(a, T, B - 10)];
      rain += `M${f(x)} ${f(y)}l-2.4 ${f(rnd(a, 6, 12))}`;
    }
    let rings = '';
    for (let i = 0; i < 26; i++) {
      const y = rnd(a, 160, 236);
      const w = (y - 122) * 0.5;
      rings += `<ellipse cx="${f(rnd(a, 206 - w, 212 + w))}" cy="${f(y)}" rx="${f((y - 122) * 0.045)}" ry="${f((y - 122) * 0.014)}" fill="none" stroke="#e6f0ea" stroke-width="0.5" opacity="0.8"/>`;
    }
    front += rings + a.p.line(rain, '#e8f0ee', 0.55, 0.42);
    return { back, main: m, front, box: [40, 40, 372, 208], tear: [206, 30, 372, 170] };
  },
};

/** Hāna: the great terraced platform of lava stone above the windward sea. */
const piilanihale: MonumentArt = {
  setting: 'polynesia',
  draw: (a) => {
    let back =
      sky(a, ['#2f78b8', '#86bfdf', '#e8f2e6'], 100) +
      clouds(a, 44, 4, '#ffffff', 0.92, 30) +
      clouds(a, 84, 6, '#ffffff', 0.75, 10) +
      waters(a, 98, 160, '#1f6fa6');
    back += a.p.line(
      `M${L} 124Q60 118 104 126M30 134Q84 128 128 138M${L} 146Q50 138 98 148`,
      '#ffffff',
      1.8,
      0.85,
    );
    // The green slopes of Haleakalā to the right, black shore to the left.
    back += a.p.shape(`M${R} 60Q360 72 318 96Q256 118 190 160V170H${R}Z`, '#6f9a68', { line: 0.4 });
    back += a.p.shape(`M${R} 88Q368 98 330 116Q292 132 214 164V180H${R}Z`, '#5b8a4c', {
      line: 0.4,
    });
    back += a.p.shape(`M${L} 152Q44 144 82 150T170 146V200H${L}Z`, '#3f423e', { line: 0.4 });
    back += ground(a, 156, '#5f9442');
    back +=
      thicket(a, L, 110, 170, 13, '#3f7434') +
      thicket(a, 288, R, 166, 18, '#3f7434') +
      grove(a, [
        [38, 170, 48, 'palm'],
        [62, 172, 38, 'palm'],
        [370, 160, 46, 'palm'],
      ]);
    const lava = '#4c4a4b';
    const P = view(206, 168, 31, -0.42, 0.4);
    const [n, h] = [5, 2];
    let m = `<path d="M64 196L250 232L396 190L330 172Z" fill="#0f1606" opacity="0.25"/>`;
    // Five great steps hold up the platform.
    for (let i = 0; i < n; i++) {
      const [w, d] = [4 - i * 0.17, 3 - i * 0.2];
      const [w1, d1] = [w - 0.06, d - 0.06];
      const [y0, y1] = [(h * i) / n, (h * (i + 1)) / n];
      m += stones(a, [P(w, y0, d), P(w, y0, -3), P(w1, y1, -3), P(w1, y1, d1)], 2, 17, darken(lava, 0.24), { vary: 0.22, line: 0.25, wobble: 0.7 }); // prettier-ignore
      m += stones(a, [P(-w, y0, d), P(w, y0, d), P(w1, y1, d1), P(-w1, y1, d1)], 2, 34, lighten(lava, 0.1), { vary: 0.26, line: 0.25, wobble: 0.7 }); // prettier-ignore
      m += poly(a, [P(-w1, y1, d1), P(w1, y1, d1), P(w1, y1, -3), P(-w1, y1, -3)], '#8a867e');
    }
    const t = h;
    // The paved top: low walls, courts, thatched houses and the tall tower wrapped in white cloth.
    for (let i = 0; i < 60; i++) {
      const p = P(rnd(a, -3, 3), t, rnd(a, -2.8, 1.9));
      m += `<ellipse cx="${f(p[0])}" cy="${f(p[1])}" rx="${f(rnd(a, 1, 2.4))}" ry="0.8" fill="${a.r() > 0.5 ? '#6f6b66' : '#a5a096'}"/>`;
    }
    const low = (x0: number, z0: number, x1: number, z1: number): string =>
      stones(
        a,
        [P(x0, t, z0), P(x1, t, z1), P(x1, t + 0.24, z1), P(x0, t + 0.24, z0)],
        1,
        14,
        lava,
      );
    m += low(-3.1, -2.8, 3.1, -2.8);
    const house = (x: number, z: number, w: number, hh: number) => {
      const p = P(x, t, z);
      return thatched(a, p[0], p[1], w, hh, { ridge: 0.7, col: '#b9924f' });
    };
    m += house(-1.4, -1.5, 62, 34);
    const tower = P(1.1, t, -1.5);
    const [tx, ty] = tower;
    m += poly(a, [[tx + 9, ty], [tx + 15, ty - 4], [tx + 10, ty - 47], [tx + 6, ty - 45]], '#b9b09a'); // prettier-ignore
    m += poly(
      a,
      [
        [tx - 9, ty],
        [tx + 9, ty],
        [tx + 6, ty - 45],
        [tx - 6, ty - 45],
      ],
      '#f1ead8',
    );
    m += strokes(
      a,
      [0.18, 0.36, 0.54, 0.72, 0.9].map((v) => [tx - 9 + 3 * v, ty - 45 * v, tx + 9 - 3 * v, ty - 45 * v] as const), // prettier-ignore
      '#a08a62',
      1,
      0.8,
    );
    m += low(3.1, -2.8, 3.1, 1.9) + house(2.2, 0.3, 40, 22);
    m += house(-2.3, 0.9, 40, 22) + low(-3.1, 1.95, -0.5, 1.95) + low(0.5, 1.95, 3.1, 1.95);
    // The stair of the front, worn into the steps.
    for (let i = 0; i < 10; i++) {
      const [y, z] = [(h * i) / 10, 3.02 - (i / 10) * 1];
      m += poly(a, [P(-0.42, y, z + 0.07), P(0.42, y, z + 0.07), P(0.42, y + h / 10, z + 0.05), P(-0.42, y + h / 10, z + 0.05)], i % 2 ? '#8d887f' : '#a09a8f', { line: 0.35 }); // prettier-ignore
    }
    const kapa = { cloth: '#efe6d2', trim: '#c4a05a' };
    const top = (x: number, z: number) => P(x, t, z);
    const life = folk(a, [
      [...top(0.1, 0.9), 15, 0, { ...kapa, pose: 'raise' }],
      [...top(0.7, 0.4), 15, 1, { cloth: '#a8352b', trim: '#e0b54a' }],
      [...top(-0.5, 0.2), 15, 2, kapa],
    ]);
    const front =
      folk(a, [
        [176, 226, 23, 0, { pose: 'carry' }],
        [160, 230, 23, 1, { pose: 'offer' }],
        [143, 232, 23, 2, { cloth: '#efe6d2', trim: '#a8352b', pose: 'carry' }],
        [126, 235, 23, 3],
        [226, 232, 23, 1, { cloth: '#a8352b', trim: '#e0b54a', pose: 'staff', flip: true }],
      ]) +
      hala(a, 52, 236, 58) +
      hala(a, 374, 232, 66) +
      thicket(a, L, 36, 240, 14, '#3a6e30') +
      thicket(a, 320, R, 242, 13, '#3a6e30');
    return {
      back,
      main: m,
      front,
      life,
      ramp: true,
      box: [70, 58, 352, 212],
      tear: [170, 74, 352, 190],
    };
  },
};

/** A screw pine: prop roots, forked limbs and tufts of long drooping leaves. */
function hala(a: Art, x: number, y: number, h: number): string {
  let out = a.p.line(
    `M${f(x - h * 0.16)} ${f(y)}L${f(x)} ${f(y - h * 0.36)}M${f(x + h * 0.15)} ${f(y)}L${f(x)} ${f(y - h * 0.36)}M${f(x - h * 0.05)} ${f(y)}L${f(x)} ${f(y - h * 0.4)}L${f(x - h * 0.2)} ${f(y - h * 0.68)}M${f(x)} ${f(y - h * 0.4)}L${f(x + h * 0.2)} ${f(y - h * 0.62)}M${f(x)} ${f(y - h * 0.4)}L${f(x + h * 0.04)} ${f(y - h * 0.86)}`,
    '#7d6844',
    h * 0.045,
  );
  for (const [dx, dy, k] of [
    [-0.2, 0.68, 0.9],
    [0.2, 0.62, 0.86],
    [0.04, 0.86, 1],
  ] as const) {
    const [cx, cy] = [x + dx * h, y - dy * h];
    for (let i = 0; i < 9; i++) {
      const an = Math.PI * (-0.12 + (1.24 * i) / 8);
      const l = h * 0.24 * k;
      const [ex, ey] = [cx + Math.cos(an) * l, cy - Math.sin(an) * l * 0.7 + h * 0.07];
      out += a.p.shape(
        `M${f(cx)} ${f(cy)}Q${f(cx + Math.cos(an) * l * 0.7)} ${f(cy - Math.sin(an) * l - h * 0.03)} ${f(ex)} ${f(ey)}Q${f(cx + Math.cos(an) * l * 0.45)} ${f(cy - Math.sin(an) * l * 0.6)} ${f(cx)} ${f(cy + 1.4)}Z`,
        i % 2 ? '#4f8038' : '#649646',
        { line: 0.35 },
      );
    }
  }
  return out;
}

/** Ōpoa: the marae on its point in the lagoon at sunset, canoes coming in from other islands. */
const taputapuatea: MonumentArt = {
  setting: 'polynesia',
  draw: (a) => {
    let back =
      sky(a, ['#3a3566', '#b0506a', '#f08a4c', '#ffd884'], 146) +
      sunDisc(a, 130, 134, 12, '#ffd27a') +
      clouds(a, 50, 5, '#e98a72', 0.55, 40) +
      clouds(a, 100, 4, '#ffc58a', 0.6, 14) +
      peaks(a, 146, '#6a4a68', [
        [330, 62, 92],
        [396, 44, 60],
        [262, 30, 62],
      ]) +
      waters(a, 144, 200, '#a3606a', 130);
    // The reef, and canoes under crab-claw sails.
    back += a.p.line(`M${L} 152Q100 148 190 152T${R} 151`, '#ffe9cf', 1.4, 0.75);
    const canoe = (x: number, y: number, s: number): string =>
      a.p.shape(
        `M${f(x - 1 * s)} ${f(y - 2 * s)}Q${f(x - 13 * s)} ${f(y - 20 * s)} ${f(x - 7 * s)} ${f(y - 38 * s)}Q${f(x - 2 * s)} ${f(y - 22 * s)} ${f(x + 13 * s)} ${f(y - 34 * s)}Q${f(x + 11 * s)} ${f(y - 14 * s)} ${f(x - 1 * s)} ${f(y - 2 * s)}Z`,
        '#b9713f',
        { line: 0.6 },
      ) +
      a.p.shape(
        `M${f(x - 22 * s)} ${f(y - 6 * s)}Q${f(x - 12 * s)} ${f(y)} ${f(x)} ${f(y)}Q${f(x + 12 * s)} ${f(y)} ${f(x + 21 * s)} ${f(y - 5 * s)}Q${f(x + 13 * s)} ${f(y + 4 * s)} ${f(x)} ${f(y + 4 * s)}Q${f(x - 14 * s)} ${f(y + 4 * s)} ${f(x - 22 * s)} ${f(y - 6 * s)}Z`,
        '#42251f',
      ) +
      a.p.line(
        `M${f(x - 18 * s)} ${f(y + 5.5 * s)}H${f(x + 19 * s)}M${f(x - 8 * s)} ${f(y)}v${f(5 * s)}M${f(x + 9 * s)} ${f(y)}v${f(5 * s)}`,
        '#42251f',
        1.1,
      );
    back += canoe(56, 162, 0.8) + canoe(92, 156, 0.5) + canoe(364, 160, 0.62);
    back += a.p.shape(`M${L} 196Q90 180 210 180T${R} 178V${B}H${L}Z`, '#8a7a4a', { line: false });
    // The paved court, running towards the viewer.
    const court: Pt[] = [
      [84, 194],
      [336, 194],
      [398, B],
      [22, B],
    ];
    back += poly(a, court, '#8d7a68');
    for (let i = 0; i < 230; i++) {
      const t = a.r() ** 0.8;
      const y = 196 + t * 42;
      const [x0, x1] = [84 - 60 * t, 336 + 60 * t];
      const w = 2.2 + t * 4;
      back += `<ellipse cx="${f(rnd(a, x0 + 4, x1 - 4))}" cy="${f(y)}" rx="${f(w)}" ry="${f(w * 0.36)}" fill="${lighten('#6a5a54', rnd(a, 0, 0.42))}" stroke="#33231f" stroke-width="0.3"/>`;
    }
    // The ahu: a long platform faced with tall slabs of coral.
    const coral = '#d9bfa4';
    let m = `<path d="M86 197H338L352 204H72Z" fill="#1d0f14" opacity="0.4"/>`;
    m += poly(a, [[90, 160], [330, 160], [322, 151], [98, 151]], '#8f7a70'); // prettier-ignore
    for (let i = 0; i < 90; i++)
      m += `<ellipse cx="${f(rnd(a, 100, 322))}" cy="${f(rnd(a, 152, 160))}" rx="${f(rnd(a, 2, 4.4))}" ry="1.8" fill="${lighten('#5f5250', rnd(a, 0, 0.4))}" stroke="#33231f" stroke-width="0.3"/>`;
    // Carved boards that stand on the platform.
    for (let i = 0; i < 11; i++) {
      const x = 112 + i * 19.6;
      const h = [30, 36, 42, 34, 46, 52, 46, 34, 42, 36, 30][i]!;
      const w = 4;
      m += a.p.shape(
        `M${f(x - w)} 157V${f(157 - h * 0.66)}L${f(x - w * 0.4)} ${f(157 - h * 0.72)}L${f(x - w)} ${f(157 - h * 0.86)}L${f(x)} ${f(157 - h)}L${f(x + w)} ${f(157 - h * 0.86)}L${f(x + w * 0.4)} ${f(157 - h * 0.72)}L${f(x + w)} ${f(157 - h * 0.66)}V157Z`,
        i % 2 ? '#7a4a30' : '#8a5638',
      );
      let holes = '';
      for (let j = 0; j < 3; j++) {
        const y = 157 - h * (0.16 + j * 0.17);
        holes += `M${f(x)} ${f(y - 2.4)}l2 2.4l-2 2.4l-2 -2.4z`;
      }
      m += `<path d="${holes}" fill="#f2a45c"/>`;
    }
    let x = 86;
    let i = 0;
    while (x < 330) {
      const w = Math.min(rnd(a, 13, 24), 336 - x);
      const h = rnd(a, 34, 45);
      const lean = rnd(a, -1, 1);
      m += a.p.shape(
        `M${f(x + 0.7)} 198L${f(x + 0.9 + lean)} ${f(198 - h + 3)}Q${f(x + w * 0.3 + lean)} ${f(198 - h - 2)} ${f(x + w * 0.62 + lean)} ${f(198 - h + rnd(a, -1, 2))}L${f(x + w - 0.8 + lean)} ${f(198 - h + 5)}L${f(x + w - 0.6)} 198Z`,
        i % 3 === 1 ? lighten(coral, 0.1) : i % 3 ? darken(coral, 0.08) : coral,
        { line: 0.6 },
      );
      for (let j = 0; j < 7; j++)
        m += `<ellipse cx="${f(x + rnd(a, 2.5, w - 2.5))}" cy="${f(198 - rnd(a, 3, h - 6))}" rx="${f(rnd(a, 0.5, 1.6))}" ry="0.7" fill="#7f6456" opacity="0.6"/>`;
      x += w;
      i++;
    }
    // Upright stones of the court: seats and the tall white stone of the chiefs.
    const upright = (px: number, y: number, w: number, h: number, c: string): string =>
      `<path d="M${px - w} ${y}h${2 * w}l${w} 3h${-3 * w}z" fill="#1d0f14" opacity="0.4"/>` +
      a.p.shape(
        `M${f(px - w)} ${y}L${f(px - w * 0.86)} ${f(y - h * 0.8)}Q${f(px - w * 0.3)} ${f(y - h * 1.04)} ${f(px + w * 0.4)} ${f(y - h * 0.97)}L${f(px + w * 0.9)} ${f(y - h * 0.8)}L${f(px + w)} ${y}Z`,
        c,
      );
    let front =
      upright(300, 218, 6.5, 50, '#efe0cc') +
      upright(120, 212, 4.4, 19, '#7a6a66') +
      upright(154, 211, 4.2, 17, '#857470') +
      upright(262, 211, 4.2, 18, '#7a6a66');
    front +=
      thatched(a, 52, 204, 66, 36, { ridge: 0.44, col: '#9a6f42' }) +
      thatched(a, 372, 202, 66, 38, { ridge: 0.44, col: '#9a6f42' }) +
      grove(a, [
        [24, 196, 82, 'palm', '#39543a'],
        [398, 198, 88, 'palm'],
        [350, 186, 60, 'palm'],
      ]);
    const priest = { cloth: '#f1e2c6', trim: '#d9a03a' };
    front += folk(a, [
      [206, 220, 26, 0, { cloth: '#b03a2a', trim: '#e6b84a', head: 'feather', pose: 'raise' }],
      [186, 226, 25, 1, { ...priest, pose: 'offer' }],
      [228, 226, 25, 2, { ...priest, pose: 'staff', flip: true }],
      [96, 229, 24, 3, { pose: 'sit' }],
      [120, 232, 24, 1, { pose: 'sit', ...priest }],
      [144, 234, 24, 0, { pose: 'sit' }],
      [268, 234, 24, 2, { pose: 'sit', flip: true }],
      [328, 231, 24, 1, { pose: 'sit', flip: true, ...priest }],
    ]);
    let life = '';
    for (const px of [84, 338])
      life +=
        a.p.line(`M${px} 210v-22`, '#3f2618', 1.6) +
        glow(a, px, 184, 20, '#ffb45a', 0.9) +
        a.p.shape(`M${px - 2.6} 188q-2 -6 2.6 -10q4.4 4 2.6 10z`, '#ffd06a', { line: 0.3 });
    return { back, main: m, front, life, box: [84, 104, 338, 200], tear: [44, 104, 325, 259] };
  },
};

export const OCEANIA_ART: Readonly<Record<string, MonumentArt>> = {
  ahu_nau_nau: ahuNauNau,
  haamonga,
  lelu,
  piilanihale,
  taputapuatea,
};
