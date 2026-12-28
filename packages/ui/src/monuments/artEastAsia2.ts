/** Monument pictures (Phase 19, W11): east asia, the second half. */
import {
  eaveRing,
  flock,
  front,
  gableEnd,
  longRoof,
  mast,
  reflectDown,
  statue,
  storey,
  willow,
} from './artEastAsia1.ts';
import type { MonumentArt } from './card.ts';
import {
  B,
  INK,
  L,
  R,
  T,
  archPath,
  block,
  clouds,
  columns,
  courses,
  darken,
  eaves,
  f,
  folk,
  glow,
  ground,
  grove,
  lighten,
  merlons,
  mist,
  mix,
  moon,
  peaks,
  poly,
  ridge,
  rnd,
  shadow,
  sky,
  stars,
  steps,
  strokes,
  sunDisc,
  thicket,
  waters,
  way,
  type Art,
  type Pt,
} from './kit.ts';

const TILE = '#59646a';

/** A small junk with a battened sail; s is its length. */
function junk(a: Art, x: number, y: number, s: number, sail: string, flip = false): string {
  const k = flip ? -1 : 1;
  const X = (v: number) => f(x + v * s * k);
  const Y = (v: number) => f(y - v * s);
  const cloth = `M${X(-0.16)} ${Y(0.2)}L${X(-0.2)} ${Y(0.86)}Q${X(0.12)} ${Y(1.02)} ${X(0.3)} ${Y(0.8)}Q${X(0.34)} ${Y(0.5)} ${X(0.26)} ${Y(0.24)}Z`;
  return (
    a.p.line(`M${X(-0.04)} ${Y(0.1)}V${Y(1.02)}`, '#4a3322', 0.9) +
    a.p.shape(cloth, sail, { line: 0.45 }) +
    a.p.line(
      [0.36, 0.52, 0.68, 0.82].map((v) => `M${X(-0.18)} ${Y(v)}L${X(0.3)} ${Y(v)}`).join(''),
      darken(sail, 0.4),
      0.5,
      0.8,
    ) +
    a.p.shape(
      `M${X(-0.56)} ${Y(0.26)}L${X(-0.4)} ${Y(-0.02)}H${X(0.36)}L${X(0.56)} ${Y(0.2)}Q${X(0)} ${Y(0.02)} ${X(-0.56)} ${Y(0.26)}Z`,
      '#6a4a30',
      { line: 0.45 },
    ) +
    a.p.line(`M${X(-0.5)} ${Y(-0.06)}H${X(0.5)}`, '#ffffff', 0.7, 0.5)
  );
}

/** A tree in blossom: a forked trunk under loose clouds of flowers. */
function blossom(a: Art, x: number, y: number, h: number, col: string): string {
  const w = darken('#6a4a3a', 0.1);
  let out = a.p.line(
    `M${f(x)} ${f(y)}q${f(-h * 0.04)} ${f(-h * 0.2)} ${f(h * 0.02)} ${f(-h * 0.4)}l${f(-h * 0.22)} ${f(-h * 0.24)}M${f(x)} ${f(y - h * 0.34)}l${f(h * 0.24)} ${f(-h * 0.26)}M${f(x + h * 0.02)} ${f(y - h * 0.4)}V${f(y - h * 0.8)}`,
    w,
    Math.max(1, h * 0.05),
  );
  for (const [u, v, q, t] of [
    [-0.26, 0.6, 0.17, -0.12],
    [0.28, 0.58, 0.17, -0.14],
    [0, 0.6, 0.18, -0.06],
    [-0.18, 0.76, 0.18, 0.1],
    [0.18, 0.76, 0.18, 0.02],
    [0, 0.9, 0.17, 0.24],
    [-0.06, 0.74, 0.12, 0.34],
  ] as const) {
    let d = '';
    for (let i = 0; i <= 9; i++) {
      const g = (i / 9) * Math.PI * 2;
      const k = q * h;
      const [px, py] = [x + u * h + Math.cos(g) * k * 1.2, y - v * h + Math.sin(g) * k * 0.86];
      d += i ? `A${f(k * 0.42)} ${f(k * 0.42)} 0 0 1 ${f(px)} ${f(py)}` : `M${f(px)} ${f(py)}`;
    }
    out += a.p.shape(`${d}Z`, t < 0 ? darken(col, -t) : lighten(col, t), { line: 0.3 });
  }
  return out;
}

/** Quanzhou: the long bridge of granite beams at low tide, oyster gatherers on the flats. */
const luoyangBridge: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back =
      sky(a, ['#8f9fb4', '#d9bfae', '#f6d9b4'], 112) +
      sunDisc(a, 318, 88, 8, '#ffe2b0') +
      clouds(a, 48, 4, '#f3d6c4', 0.6, 40);
    back +=
      ridge(a, 108, '#a9aeb4', 18, 4) +
      ridge(a, 113, '#8c9a94', 9, 7) +
      waters(a, 112, B, '#9aa7a4');
    // Flats of wet mud between the channels.
    const mud = '#a08c70';
    for (const [x, y, w, h] of [
      [120, 128, 92, 4],
      [300, 132, 70, 4],
      [66, 152, 60, 7],
      [250, 160, 88, 8],
      [350, 186, 74, 12],
      [168, 214, 150, 20],
    ] as const)
      back += `<path d="M${x - w} ${y}q${f(w * 0.5)} ${-h} ${w} ${f(-h * 0.8)}q${f(w * 0.7)} ${f(-h * 0.2)} ${w} ${f(h * 0.7)}q${f(-w * 0.4)} ${h} ${-w} ${f(h * 0.9)}q${f(-w * 0.8)} ${f(h * 0.3)} ${-w} ${f(-h * 0.8)}z" fill="${mix(mud, '#c8b49a', a.r() * 0.6)}"/>`;
    const stone = '#cbc1b0';
    // Everything runs to one far point: s is the share of full size at each pier.
    const at = (z: number): readonly [number, number, number] => {
      const s = 1 / (1 + 4.6 * z);
      return [418 - 392 * s, 111, s];
    };
    let m = '';
    const n = 17;
    const deck = 47;
    const water = 102;
    for (let i = n; i >= 0; i--) {
      const [x, y, s] = at(i / n);
      const w = 25 * s;
      const [wl, dk] = [y + water * s, y + (deck + 7) * s];
      if (i < n) {
        // Shade beneath the beams, then the beams themselves.
        const [x2, , s2] = at((i + 1) / n);
        m += poly(
          a,
          [
            [x + 4 * s, dk],
            [x2, y + (deck + 7) * s2],
            [x2 + 12 * s2, y + (water - 12) * s2],
            [x + 20 * s, y + (water - 12) * s],
          ],
          '#5d5a58',
          { line: false, op: 0.55 },
        );
      }
      // A pier shaped like a boat, its bow towards us.
      const bow: Pt = [x - 4 * s, wl + 9 * s];
      const top: Pt = [x - 4 * s, dk + 9 * s];
      m += poly(
        a,
        [[x - w * 0.62, dk], top, bow, [x - w * 0.62, wl - 3 * s]],
        lighten(stone, 0.12),
        { line: 0.4 },
      );
      m += poly(
        a,
        [top, [x + w * 0.52, dk], [x + w * 0.52, wl - 3 * s], bow],
        darken(stone, 0.26),
        { line: 0.4 },
      );
      m += poly(a, [[x - w * 0.62, dk], [x + w * 0.52, dk], top], lighten(stone, 0.3), {
        line: 0.35,
      });
      if (s > 0.24) {
        const seg: [number, number, number, number][] = [];
        for (let k = 1; k < 5; k++) {
          const u = (k / 5) * (wl - dk);
          seg.push(
            [x - w * 0.62, dk + u, bow[0], top[1] + u],
            [bow[0], top[1] + u, x + w * 0.52, dk + u],
          );
        }
        m += strokes(a, seg, '#5f5647', 0.45, 0.7);
      }
      // Oyster crust at the waterline.
      m += a.p.line(
        `M${f(x - w * 0.62)} ${f(wl - 7 * s)}L${f(bow[0])} ${f(bow[1] - 4 * s)}L${f(x + w * 0.52)} ${f(wl - 7 * s)}`,
        '#6f6a5c',
        7 * s,
        0.6,
      );
    }
    const line = (h: number, off = 0): string =>
      Array.from({ length: 21 }, (_, i) => {
        const [x, y, s] = at(i / 20);
        return `${i ? 'L' : 'M'}${f(x + off * s)} ${f(y + h * s)}`;
      }).join('');
    const back2 = (h: number, off = 0): string =>
      Array.from({ length: 21 }, (_, i) => {
        const [x, y, s] = at(1 - i / 20);
        return `L${f(x + off * s)} ${f(y + h * s)}`;
      }).join('');
    m += a.p.shape(`${line(deck)}${back2(deck - 9, 42)}Z`, lighten(stone, 0.34), { line: 0.4 });
    m += a.p.shape(`${line(deck)}${back2(deck + 9)}Z`, stone, { line: 0.5 });
    m += a.p.line(line(deck + 4.4), darken(stone, 0.4), 0.5, 0.7);
    // Rails, far side first; posts topped with small lions.
    const rail = (off: number, h0: number): string => {
      let d = '';
      let caps = '';
      for (let i = 0; i <= 34; i++) {
        const [x, y, s] = at(i / 34);
        d += `M${f(x + off * s)} ${f(y + h0 * s)}v${f(-15 * s)}`;
        if (s > 0.22)
          caps += `<circle cx="${f(x + off * s)}" cy="${f(y + (h0 - 16.5) * s)}" r="${f(2.6 * s)}" fill="${lighten(stone, 0.2)}" stroke="${INK}" stroke-width="0.3"/>`;
      }
      return (
        a.p.line(line(h0 - 10, off), darken(stone, 0.45), 2) +
        a.p.line(line(h0 - 10, off), lighten(stone, 0.22), 1.2) +
        a.p.line(d, darken(stone, 0.45), 2) +
        a.p.line(d, lighten(stone, 0.16), 1.2) +
        caps
      );
    };
    m += rail(42, deck - 9);
    // Townsfolk crossing between the rails.
    const walkers = folk(
      a,
      [0.06, 0.13, 0.2, 0.34, 0.52].map((z, i) => {
        const [x, y, s] = at(z);
        return [
          x + 20 * s,
          y + (deck - 4) * s,
          30 * s,
          i,
          {
            pose: (['carry', 'staff', 'stand', 'carry', 'stand'] as const)[i]!,
            head: i % 2 ? 'conical' : 'cap',
          },
        ] as const;
      }),
    );
    m += rail(0, deck);
    // Stone pagodas and guardians on the bows of the piers.
    for (const i of [13, 9, 6, 3]) {
      const [x, y, s] = at(i / n);
      let py = y + (deck + 9) * s;
      const px = x - 5 * s;
      m += block(a, px, py, 13 * s, 6 * s, 0, stone);
      py -= 6 * s;
      for (let k = 0; k < 4; k++) {
        m += block(a, px, py, (9 - k) * s, 8 * s, 0, lighten(stone, 0.15), { line: 0.35 });
        m += poly(
          a,
          [
            [px - (9 - k * 1.2) * s, py - 7.4 * s],
            [px + (9 - k * 1.2) * s, py - 7.4 * s],
            [px + 3 * s, py - 10.6 * s],
            [px - 3 * s, py - 10.6 * s],
          ],
          darken(stone, 0.12),
          { line: 0.35 },
        );
        py -= 10 * s;
      }
      m += a.p.line(`M${f(px)} ${f(py)}v${f(-8 * s)}`, darken(stone, 0.2), 2.4 * s);
    }
    // The pavilion where the bridge meets the far bank.
    m += front(a, 344, 121, 15, 7, 3) + longRoof(a, 344, 115, 24, 8, TILE, { curl: 2 });
    const fr =
      grove(a, [
        [366, 124, 20, 'round'],
        [380, 125, 24, 'round'],
        [398, 126, 22, 'round'],
        [328, 122, 12, 'round'],
      ]) +
      junk(a, 226, 141, 22, '#d9b27a') +
      junk(a, 176, 131, 14, '#e6cfa0', true) +
      junk(a, 356, 170, 32, '#c9945a', true) +
      // Rows of stones where the oysters grow.
      Array.from({ length: 30 }, (_, i) =>
        a.p.shape(
          `M${f(196 + (i % 10) * 17 + (i > 9 ? 6 : 0) + (i > 19 ? 6 : 0))} ${f(206 + Math.floor(i / 10) * 10)}l2 -5h3l2 5z`,
          '#776c5c',
          { line: 0.35 },
        ),
      ).join('') +
      folk(a, [
        [214, 216, 25, 1, { head: 'conical', pose: 'tool' }],
        [262, 226, 29, 3, { head: 'conical', pose: 'carry', flip: true }],
        [318, 214, 25, 5, { head: 'conical', pose: 'tool', flip: true }],
        [350, 228, 28, 6, { head: 'wrap', pose: 'carry' }],
      ]) +
      flock(
        a,
        [
          [96, 60, 4],
          [112, 54, 4.6],
          [128, 64, 3.6],
          [270, 46, 3],
        ],
        '#5b5b62',
      );
    return {
      back,
      main: m,
      front: fr,
      life: walkers,
      box: [22, 96, 352, 216],
      tear: [70, 100, 240, 190],
    };
  },
};

/** Uji: the Phoenix Hall at evening, doubled in its pond. */
const phoenixHall: MonumentArt = {
  setting: 'japan',
  draw: (a) => {
    const Y = 146;
    let back =
      sky(a, ['#e08a52', '#f4b56a', '#fbe0a0'], Y) +
      sunDisc(a, 210, 104, 20, '#fff0b8') +
      clouds(a, 40, 4, '#fbd9a0', 0.6, 30);
    back +=
      ridge(a, 116, '#c08a62', 22, 4) +
      ridge(a, 130, '#927a52', 14, 6) +
      thicket(a, L, R, 142, 16, '#66733f') +
      waters(a, Y + 4, B, '#c98f58');
    const [red, wall, tile] = ['#b5402a', '#f4ead2', '#5c5f63'];
    let m = a.p.shape(`M30 ${Y + 5}Q210 ${Y - 9} 390 ${Y + 5}V${Y + 8}H30Z`, '#e2d2a8', {
      line: 0.4,
    });
    // Galleries on tall posts, open below, with a turret where they turn forward.
    for (const s of [-1, 1]) {
      const X = (v: number) => 210 + s * v;
      const [x0, x1] = [Math.min(X(44), X(150)), Math.max(X(44), X(150))];
      m += `<rect x="${f(x0)}" y="${Y - 27}" width="${f(x1 - x0)}" height="26" fill="#6b4a38" opacity="0.5"/>`;
      m +=
        strokes(
          a,
          [
            [x0, Y - 14, x1, Y - 14],
            [x0, Y - 24, x1, Y - 24],
          ],
          red,
          1.6,
          1,
        ) + block(a, X(97), Y - 17, 106, 7, 0, wall);
      m +=
        columns(a, x0, x1, Y - 1, 28, 9, 2.4, red, false) +
        eaves(a, X(97), Y - 27, 118, 11, tile, { curl: 1.4, ridge: 0.94, ends: false });
      // The forward arm, seen on its gable.
      m += `<rect x="${f(X(150) - 13)}" y="${Y - 30}" width="26" height="31" fill="#53382c" opacity="0.6"/>`;
      m +=
        columns(a, X(150) - 12, X(150) + 12, Y + 3, 33, 3, 3, red, false) +
        strokes(
          a,
          [
            [X(150) - 14, Y - 13, X(150) + 14, Y - 13],
            [X(150) - 14, Y - 27, X(150) + 14, Y - 27],
          ],
          red,
          1.8,
          1,
        );
      m += gableEnd(a, X(150), Y - 28, 40, 18, tile, { wall });
      // Turret over the corner.
      m += front(a, X(116), Y - 37, 17, 10, 3, { wall, post: red, panel: '#8a5a3c', door: false });
      m +=
        eaves(a, X(116), Y - 46, 32, 13, tile, { curl: 3.4, ridge: 0.06, ends: false }) +
        a.p.line(`M${f(X(116))} ${Y - 58}v-7`, '#d9a93c', 1.8);
    }
    // The central hall.
    m += block(a, 210, Y + 4, 92, 6, 0, '#cfc3a8') + steps(a, 210, Y + 5, 20, 7, 4, '#ddd2b8', 0.9);
    m += front(a, 210, Y - 2, 62, 27, 5, { wall, post: red, panel: '#6d3626', beam: '#3f6f62' });
    m +=
      columns(a, 172, 248, Y - 2, 22, 6, 3, red, false) +
      strokes(a, [[170, Y - 21, 250, Y - 21]], red, 2, 1);
    // The gilded figure within, glimpsed through the open middle.
    m +=
      glow(a, 210, Y - 14, 12, '#ffd27a', 0.8) +
      statue(a, 210, Y - 4, 15, '#e2b04a', { hair: '#8a6a30' });
    m += eaves(a, 210, Y - 23, 104, 11, tile, { curl: 3.6, ridge: 0.62 });
    m += eaves(a, 210, Y - 30, 42, 8, tile, { curl: 1.4, ridge: 0.86, ends: false });
    m += front(a, 210, Y - 36, 58, 9, 5, {
      wall,
      post: red,
      panel: '#efe0bd',
      beam: red,
      door: false,
    });
    m += longRoof(a, 210, Y - 43, 112, 33, tile, { curl: 6.5, ridge: 0.52, ends: 'none' });
    // Two phoenixes facing each other on the ridge.
    for (const s of [-1, 1])
      m += a.p.shape(
        `M${f(210 + s * 25)} ${Y - 76}l${s * 1.4} -6q${s * -4.6} -2 ${s * -5} -8q${s * -2.6} -0.4 ${s * -3.4} 1.2q0.2 -3.6 ${s * 3.4} -3.8q${s * 2.6} 0.2 ${s * 3} 4q${s * 5} 0 ${s * 6.6} -7.6q${s * 3.6} 5.4 ${s * 0.6} 9.4q${s * 5.4} -1.6 ${s * 7} -7q${s * 2.6} 9 ${s * -8.4} 12.6l${s * -2.6} 5.2z`,
        '#e8b43c',
        { line: 0.45 },
      );
    const hall = m;
    const life =
      reflectDown(hall, Y + 7, 0.42) +
      a.p.line(
        `M60 ${Y + 20}h50M150 ${Y + 26}h70M262 ${Y + 18}h60M120 ${Y + 44}h44M226 ${Y + 52}h70M176 ${Y + 74}h40`,
        '#ffe2a8',
        0.9,
        0.7,
      );
    // Wisteria hanging from above, reeds and a quiet pair on the bank.
    let fr = '';
    for (let i = 0; i < 15; i++) {
      const x = i < 8 ? 14 + i * 9 : 344 + (i - 8) * 10;
      const len = 26 + a.r() * 34 - (i < 8 ? i * 2 : (14 - i) * 2);
      for (let k = 0; k < 9; k++)
        fr += `<circle cx="${f(x + rnd(a, -2.4, 2.4) * (1 - k / 11))}" cy="${f(T + 6 + (k / 9) * len)}" r="${f(3.6 - k * 0.3)}" fill="${['#a48ac8', '#c3abdc', '#8468ae'][k % 3]}"/>`;
    }
    fr += thicket(a, L, 92, T + 8, 9, '#6d7f42') + thicket(a, 334, R, T + 8, 9, '#6d7f42');
    fr +=
      a.p.shape(`M${L} 214Q70 204 116 ${B}H${L}Z`, '#6a7040', { line: 0.4 }) +
      grove(a, [[30, 226, 62, 'pine']]) +
      folk(a, [
        [74, 230, 27, 2, { head: 'eboshi' }],
        [92, 233, 25, 5, { head: 'hair' }],
      ]);
    return { back, main: m, front: fr, life, box: [36, 54, 384, 152], tear: [158, 58, 266, 152] };
  },
};

/** Nanjing: the white glazed tower by night, a lamp on every corner of its nine storeys. */
const porcelainTower: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const X = 210;
    const hz = 222;
    let back =
      sky(a, ['#0f1c3e', '#1f3a68', '#4a628c'], 214) +
      stars(a, 70, 150) +
      glow(a, X, 120, 120, '#c8d8ff', 0.4);
    back += ridge(a, 192, '#24365a', 26, 3) + ground(a, 206, '#3d4a55', 'stone');
    // Dark roofs of the city with a few windows alight.
    for (let i = 0; i < 22; i++) {
      const x = 18 + (i % 11) * 39 + rnd(a, -6, 6);
      const y = 196 + Math.floor(i / 11) * 11;
      if (Math.abs(x - X) < 40) continue;
      back +=
        block(a, x, y, 24, 8, 0, '#39465e') +
        `<rect x="${f(x - 6)}" y="${f(y - 5)}" width="4" height="4" fill="#f4c26a"/>` +
        eaves(a, x, y - 7, 34, 8, '#202b40', { curl: 1.4, ridge: 0.7, ends: false });
    }
    const [white, green, amber] = ['#e9eef2', '#4f9a7c', '#d09a3c'];
    let m =
      storey(a, X, 226, 56, 8, '#b9c3cc', { hz }) +
      storey(a, X, 218, 48, 6, '#d6dde2', { hz }) +
      steps(a, X, 228, 22, 15, 7, '#e2e8ec', 0.86);
    let y = 212;
    const lamps: Pt[] = [];
    for (let i = 0; i < 9; i++) {
      const w = 27 - i * 1.75;
      const h = i ? 14.4 - i * 0.55 : 18.6;
      m += storey(a, X, y, w, h, white, { hz });
      // Green corner shafts, a yellow band, arched openings on every other face.
      m += strokes(
        a,
        [-0.98, -0.414, 0.414, 0.98].map((u) => [X + u * w, y, X + u * w, y - h] as const),
        green,
        1.5,
        1,
      );
      m += strokes(a, [[X - w * 0.94, y - h * 0.9, X + w * 0.94, y - h * 0.9]], amber, 1.3, 1);
      const doors = i % 2 ? [-0.7, 0.7] : [0];
      for (const u of doors) {
        const dw = u ? w * 0.22 : w * 0.34;
        m += `<path d="${archPath(X + u * w, y, dw * 1.5, h * 0.8)}" fill="${green}"/><path d="${archPath(X + u * w, y, dw, h * 0.68)}" fill="#ffd98a" stroke="${amber}" stroke-width="0.5"/>`;
      }
      for (const u of i % 2 ? [0] : [-0.7, 0.7])
        m += `<rect x="${f(X + u * w - w * 0.11)}" y="${f(y - h * 0.62)}" width="${f(w * 0.22)}" height="${f(h * 0.34)}" fill="#c3ccd4" stroke="${amber}" stroke-width="0.4"/>`;
      y -= h;
      m += eaveRing(a, X, y + 1.6, w + 7.4, w - 1.4, 4.6, green, {
        hz,
        curl: 2.2,
        under: amber,
        tiles: 2.6,
      });
      for (const u of [-1, -0.414, 0.414, 1])
        lamps.push([X + u * (w + 7.4), y + 3.4 + (Math.abs(u) > 0.9 ? (hz - y) * 0.04 : 0)]);
      y -= 2.6;
      if (i < 8)
        m += strokes(a, [[X - w * 0.92, y - 0.6, X + w * 0.92, y - 0.6]], '#f8fbff', 1.6, 1);
    }
    m += eaveRing(a, X, y + 2.4, 20, 2.4, 13, green, { hz, curl: 2.8, hip: amber });
    y -= 10;
    // The finial: an open bowl, nine rings and a golden knob, held by chains.
    m += a.p.line(
      `M${X} ${f(y - 13)}L${X - 17} ${f(y + 10)}M${X} ${f(y - 13)}L${X + 17} ${f(y + 10)}`,
      '#d8b04a',
      0.6,
      0.9,
    );
    m +=
      mast(a, X, y + 1, 21, '#e8b83c', 6) +
      `<ellipse cx="${X}" cy="${f(y - 21)}" rx="3" ry="3.8" fill="#ffe08a" stroke="${INK}" stroke-width="0.4"/>`;
    let life = '';
    for (const [x, yy] of lamps)
      life +=
        glow(a, x, yy, 7, '#ffce6a', 0.75) +
        `<circle cx="${f(x)}" cy="${f(yy)}" r="1.5" fill="#fff2c0"/>`;
    // The temple gate, wall and a crowd with lanterns.
    let fr = '';
    for (const s of [-1, 1])
      fr +=
        block(a, X + s * 122, 226, 150, 12, 0, '#7c3a34') +
        eaves(a, X + s * 122, 215, 156, 5, green, { curl: 0.4, ridge: 0.99, ends: false });
    fr += grove(a, [
      [62, 224, 48, 'round', '#2f4a44'],
      [104, 224, 32, 'round', '#345048'],
      [330, 224, 44, 'round', '#2f4a44'],
      [374, 225, 54, 'round', '#2b4440'],
    ]);
    fr += folk(a, [
      [150, 234, 24, 0, { pose: 'lantern' }],
      [128, 235, 23, 1],
      [104, 234, 22, 2, { pose: 'lantern' }],
      [264, 235, 24, 3, { pose: 'lantern', flip: true }],
      [286, 234, 22, 4, { flip: true }],
      [318, 235, 24, 5, { pose: 'lantern', flip: true }],
      [70, 235, 22, 6],
    ]);
    for (const x of [150, 104, 264, 318]) fr += glow(a, x, 224, 15, '#ffb85a', 0.5);
    return { back, main: m, front: fr, life, box: [152, 22, 268, 226], tear: [180, 26, 234, 216] };
  },
};

/** Hangzhou: the stout river pagoda on its hill as the tidal wave runs up the Qiantang. */
const sixHarmonies: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back =
      sky(a, ['#5f7c86', '#a3b8b0', '#e8e2bc'], 160) +
      clouds(a, 40, 6, '#eef0e4', 0.75, 40) +
      clouds(a, 74, 5, '#7b8f94', 0.45, 30);
    back +=
      glow(a, 90, 120, 80, '#fff2c0', 0.7) +
      ridge(a, 146, '#8ea39c', 14, 5) +
      waters(a, 148, B, '#7f978c');
    // The tidal wave: a white wall of water across the river.
    back += a.p.shape(
      `M${L} 176Q60 162 120 168T236 164L262 176Q190 186 120 184T${L} 190Z`,
      '#5f7f78',
      { line: 0.4 },
    );
    let foam = '';
    for (let i = 0; i < 56; i++)
      foam += `<circle cx="${f(L + i * 4.4)}" cy="${f(170 + 4 * Math.sin(i * 0.5) + rnd(a, -3, 3))}" r="${f(rnd(a, 2, 4.6))}" fill="${i % 3 ? '#ffffff' : '#dfe9e2'}"/>`;
    back +=
      foam +
      a.p.line(
        `M16 200q30 -8 60 0t60 0t60 0M30 214q26 -7 52 0t52 0t52 0M20 228q30 -7 60 0t60 0`,
        '#f2f6ee',
        1.4,
        0.8,
      );
    // The wooded hill.
    back += a.p.shape(
      `M186 ${B}Q206 196 244 186Q280 178 330 180Q382 184 ${R} 168V${B}Z`,
      '#6d8352',
      { line: 0.5 },
    );
    back += thicket(a, 352, R, 184, 26, '#587046') + thicket(a, 208, 250, 194, 16, '#64804c');
    const X = 296;
    const hz = 190;
    const [wood, deep, tile] = ['#a4573a', '#5c2c20', '#525c62'];
    let m =
      shadow(a, X, 200, 110, 50, 0.25) +
      storey(a, X, 200, 55, 9, '#c2b69c', { hz }) +
      courses(a, X - 22, X + 22, 200, 9, 2, '#c2b69c');
    let y = 191;
    for (let i = 0; i < 7; i++) {
      const w = 41 - i * 3.7;
      const h = 15 - i * 0.7;
      m += storey(a, X, y, w, h, wood, { hz });
      let win = '';
      for (const u of [-0.82, -0.58, -0.27, 0, 0.27, 0.58, 0.82])
        win += archPath(X + u * w, y - 1, w * (Math.abs(u) > 0.5 ? 0.13 : 0.19), h * 0.66, 'flat');
      m += `<path d="${win}" fill="#ecd3a0" stroke="${deep}" stroke-width="0.8"/>`;
      m += strokes(
        a,
        [-1, -0.414, -0.14, 0.14, 0.414, 1].map((u) => [X + u * w, y, X + u * w, y - h] as const),
        deep,
        1.6,
        0.95,
      );
      y -= h;
      m += eaveRing(a, X, y + 4.6, w + 19 - i * 0.7, w - 3.4, 9.4, tile, {
        hz,
        curl: 5.4,
        under: deep,
        tiles: 3,
      });
      // A wind bell at each corner, blown to one side.
      for (const u of [-1, -0.414, 0.414, 1])
        m += a.p.line(
          `M${f(X + u * (w + 19 - i * 0.7))} ${f(y + 1 + (Math.abs(u) > 0.9 ? (hz - y) * 0.04 : 1.6))}l2 3.2`,
          '#c9a23c',
          1.3,
        );
      y -= 4.4;
    }
    m += eaveRing(a, X, y + 4.4, 33, 2.6, 19, tile, { hz, curl: 5.6, hip: lighten(tile, 0.3) });
    m += mast(a, X, y - 12, 15, '#7c8a80', 3);
    m = `<g transform="translate(${f(X * 0.04)} ${f(200 * 0.04)}) scale(0.96)">${m}</g>`;
    // Trees bent by the wind, people on the embankment, boats riding the swell.
    let fr = '';
    for (const [x, yy, h] of [
      [232, 214, 38],
      [366, 216, 46],
      [398, 212, 40],
    ] as const) {
      fr += a.p.line(`M${x} ${yy}q2 ${f(-h * 0.4)} ${f(h * 0.16)} ${f(-h * 0.62)}`, '#54402c', 2.6);
      for (const [dx, dy, r] of [
        [0.1, 0.62, 0.2],
        [0.3, 0.72, 0.22],
        [0.5, 0.66, 0.17],
        [0.26, 0.9, 0.17],
        [0.66, 0.74, 0.1],
      ] as const)
        fr += a.p.shape(
          `M${f(x + (dx - r) * h)} ${f(yy - dy * h)}q${f(r * h * 0.4)} ${f(-r * h)} ${f(r * h * 1.3)} ${f(-r * h * 0.6)}q${f(r * h)} ${f(r * h * 0.2)} ${f(r * h * 0.9)} ${f(r * h * 0.7)}q${f(-r * h)} ${f(r * h * 0.9)} ${f(-r * h * 2.2)} ${f(-r * h * 0.1)}z`,
          dx > 0.4 ? '#7b9554' : '#5f7a45',
          { line: 0.4 },
        );
    }
    fr +=
      way(a, 262, 206, 6, 236, 20, '#cbb888') + strokes(a, [[200, 232, R, 222]], '#e8dcbc', 2, 0.7);
    fr += folk(a, [
      [300, 226, 23, 0, { pose: 'raise', flip: true }],
      [316, 227, 22, 1, { flip: true }],
      [276, 230, 24, 2, { flip: true, pose: 'staff' }],
      [340, 225, 21, 4, { flip: true }],
    ]);
    fr +=
      junk(a, 62, 160, 26, '#c98a4e') +
      junk(a, 148, 212, 40, '#dcb67c', true) +
      flock(a, [
        [60, 92, 5],
        [82, 84, 5],
        [108, 96, 4],
        [150, 72, 4],
      ]);
    return { back, main: m, front: fr, box: [242, 24, 350, 200], tear: [232, 24, 336, 226] };
  },
};

/** Thăng Long: from above the five-arched gate towards the throne hall and its dragon stair. */
const thangLong: MonumentArt = {
  setting: 'vietnam',
  draw: (a) => {
    let back =
      sky(a, ['#7fb0ac', '#cfe0c2', '#f6ecc4'], 78) +
      glow(a, 330, 36, 80, '#fff6cc', 0.9) +
      clouds(a, 36, 4, '#ffffff', 0.7, 24);
    back +=
      ridge(a, 60, '#a8c2b0', 10, 6) +
      waters(a, 62, 80, '#c0a07a') +
      thicket(a, L, R, 82, 9, '#6f9858');
    back += `<rect x="${L}" y="80" width="${R - L}" height="${B - 80}" fill="#86a257"/>`;
    const [clay, brick, red] = ['#c0623a', '#b5714e', '#8e2f24'];
    // Lotus ponds left and right of the walls.
    for (const s of [-1, 1]) {
      const x = 210 + s * 180;
      back += `<ellipse cx="${x}" cy="150" rx="30" ry="24" fill="#7fae9e" stroke="${INK}" stroke-width="0.4"/>`;
      for (let i = 0; i < 9; i++)
        back += `<ellipse cx="${f(x + rnd(a, -20, 20))}" cy="${f(150 + rnd(a, -15, 15))}" rx="4" ry="1.8" fill="#4f8a50"/>`;
      for (let i = 0; i < 4; i++)
        back += `<circle cx="${f(x + rnd(a, -18, 18))}" cy="${f(148 + rnd(a, -12, 12))}" r="1.8" fill="#e88aa8"/>`;
    }
    /** A broad low roof of clay tiles, corners in a single blade, leaf-shaped crests on the ridge. */
    const roof = (x: number, y: number, w: number, h: number, leaves: number): string => {
      let o = eaves(a, x, y, w, h, clay, {
        curl: h * 0.3,
        ridge: 0.6,
        ends: false,
        trim: '#e6a06a',
      });
      for (let i = 0; i < leaves; i++) {
        const lx = x + ((i / (leaves - 1)) * 2 - 1) * w * 0.25;
        o += a.p.shape(`M${f(lx - 2.6)} ${f(y - h)}q-1 -4 2.6 -7.4q3.6 3.4 2.6 7.4z`, '#e2a070', {
          line: 0.4,
        });
      }
      for (const s of [-1, 1]) {
        // Dragon heads at the ridge ends and blades at the corners.
        o += a.p.shape(
          `M${f(x + s * w * 0.3)} ${f(y - h + 1.6)}q${s * 1} -7 ${s * -4} -9.6q${s * 7} -1 ${s * 7.6} 5q0.6 3 ${s * -0.6} 5z`,
          '#e2a070',
          { line: 0.4 },
        );
        o += a.p.line(
          `M${f(x + s * w * 0.47)} ${f(y - h * 0.32)}q${f(s * w * 0.035)} -1 ${f(s * w * 0.045)} ${f(-h * 0.3)}`,
          '#e6a06a',
          2,
        );
      }
      return o;
    };
    let m = '';
    // Court of brick paving, rear wall, rear palace.
    back += poly(
      a,
      [
        [92, 88],
        [328, 88],
        [366, 196],
        [54, 196],
      ],
      '#dcb48c',
      { line: 0.4 },
    );
    back += strokes(
      a,
      Array.from({ length: 11 }, (_, i) => [92 + i * 23.6, 88, 54 + i * 31.2, 196] as const),
      '#b98a64',
      0.5,
      0.6,
    );
    back += strokes(
      a,
      [100, 114, 130, 148, 168].map(
        (y) => [92 - (y - 88) * 0.35, y, 328 + (y - 88) * 0.35, y] as const,
      ),
      '#b98a64',
      0.5,
      0.6,
    );
    m +=
      block(a, 210, 90, 236, 9, 0, brick) +
      front(a, 210, 90, 104, 9, 9, { post: red, wall: '#c98a5c', panel: '#7a3a28' }) +
      roof(210, 83, 126, 14, 3);
    // Side walls running towards us, and the long side halls.
    for (const s of [-1, 1]) {
      const X = (v: number) => 210 + s * v;
      m += poly(
        a,
        [
          [X(118), 80],
          [X(118), 89],
          [X(158), 196],
          [X(158), 178],
        ],
        s < 0 ? lighten(brick, 0.1) : darken(brick, 0.14),
        { line: 0.5 },
      );
      m += a.p.line(`M${X(118)} 80L${X(158)} 178`, clay, 3);
      // The hall's long roof in perspective.
      m += poly(
        a,
        [
          [X(100), 106],
          [X(118), 166],
          [X(118), 178],
          [X(100), 116],
        ],
        '#7a3a28',
        { line: 0.4 },
      );
      m += strokes(
        a,
        [0, 0.2, 0.42, 0.68, 1].map(
          (t) => [X(100 + 18 * t), 106 + 60 * t, X(100 + 18 * t), 117 + 61 * t] as const,
        ),
        red,
        2,
        1,
      );
      m += poly(
        a,
        [
          [X(95), 108],
          [X(108), 90],
          [X(130), 142],
          [X(113), 172],
        ],
        s < 0 ? darken(clay, 0.1) : lighten(clay, 0.1),
        { line: 0.5 },
      );
      m += poly(
        a,
        [
          [X(113), 172],
          [X(130), 142],
          [X(143), 169],
        ],
        darken(clay, 0.22),
        { line: 0.5 },
      );
      m +=
        poly(
          a,
          [
            [X(116), 172],
            [X(138), 169],
            [X(137), 180],
            [X(118), 184],
          ],
          '#7a3a28',
          { line: 0.4 },
        ) +
        strokes(
          a,
          [0, 0.5, 1].map(
            (t) => [X(117 + 20 * t), 173 - 3 * t, X(118 + 19 * t), 184 - 4 * t] as const,
          ),
          red,
          2,
          1,
        );
      m += strokes(
        a,
        [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84].map(
          (t) => [X(95 + 18 * t), 108 + 64 * t, X(108 + 22 * t), 90 + 52 * t] as const,
        ),
        darken(clay, 0.4),
        0.5,
        0.7,
      );
      m += a.p.line(`M${X(108)} 90L${X(130)} 142`, '#e6a06a', 1.6);
    }
    // The throne hall on its platform.
    m +=
      block(a, 210, 148, 166, 13, 0, brick) +
      courses(a, 128, 292, 148, 13, 3, brick) +
      block(a, 210, 136, 170, 2.6, 0, '#e6d2ae');
    m += front(a, 210, 134, 142, 18, 9, {
      post: red,
      wall: '#d29a66',
      panel: '#6e2f22',
      beam: '#c88a3c',
      pw: 3,
    });
    m +=
      roof(210, 119, 184, 13, 2) +
      front(a, 210, 108, 112, 6, 9, {
        post: red,
        wall: '#d29a66',
        panel: '#8a4630',
        beam: '#c88a3c',
        door: false,
      }) +
      roof(210, 104, 142, 24, 5);
    // The stair in three lanes between four stone dragons.
    m += steps(a, 210, 160, 74, 25, 9, '#e4dac4', 0.8);
    for (const u of [-1, -0.34, 0.34, 1]) {
      const [x0, x1] = [210 + u * 29.6, 210 + u * 37];
      const at = (t: number): Pt => [x0 + (x1 - x0) * t + Math.sin(t * 13) * 1.1, 135 + 25 * t];
      let d = '';
      for (let i = 0; i <= 14; i++) d += `${i ? 'L' : 'M'}${f(at(i / 14)[0])} ${f(at(i / 14)[1])}`;
      m += a.p.line(d, '#5f5a50', 5) + a.p.line(d, '#a9b0a2', 3.8);
      m +=
        a.p.shape(
          `M${f(x1 - 3.4)} 163q-1 -8 3.4 -9.4q4.4 1.4 3.4 9.4q-3.4 2.4 -6.8 0zM${f(x1 - 2)} 154.4l-2 -5M${f(x1 + 2)} 154.4l2 -5`,
          '#bcc3b4',
          { line: 0.55 },
        ) +
        `<circle cx="${f(x1 - 1.4)}" cy="157" r="0.7" fill="${INK}"/><circle cx="${f(x1 + 1.4)}" cy="157" r="0.7" fill="${INK}"/>`;
    }
    // The great gate: five arches in brick beneath a timber pavilion.
    m +=
      block(a, 210, 224, 340, 22, 0, darken(brick, 0.06)) +
      courses(a, 40, 380, 224, 22, 4, brick) +
      merlons(a, 40, 380, 202, 5, brick);
    m +=
      poly(
        a,
        [
          [118, 226],
          [302, 226],
          [297, 188],
          [123, 188],
        ],
        lighten(brick, 0.08),
      ) +
      courses(a, 122, 298, 226, 38, 8, brick, 0.4) +
      block(a, 210, 189, 178, 3, 0, '#e2b88e');
    for (const [dx, w, h] of [
      [0, 23, 28],
      [-33, 17, 22],
      [33, 17, 22],
      [-64, 14, 18],
      [64, 14, 18],
    ] as const)
      m += `<path d="${archPath(210 + dx, 226, w + 6, h + 3.4)}" fill="#e2b88e" stroke="${INK}" stroke-width="0.4"/><path d="${archPath(210 + dx, 226, w, h)}" fill="#3b2219"/>`;
    m +=
      merlons(a, 123, 297, 186, 4.4, brick) +
      front(a, 210, 186, 66, 11, 5, {
        post: red,
        wall: '#d29a66',
        panel: '#6e2f22',
        beam: '#c88a3c',
      }) +
      roof(210, 178, 92, 18, 3);
    for (const s of [-1, 1])
      m +=
        front(a, 210 + s * 66, 186, 22, 8, 3, {
          post: red,
          wall: '#d29a66',
          panel: '#6e2f22',
          door: false,
        }) + roof(210 + s * 66, 179, 36, 11, 2);
    let fr = grove(a, [
      [28, 206, 66, 'palm'],
      [54, 192, 48, 'palm'],
      [396, 208, 70, 'palm'],
      [368, 190, 46, 'palm'],
    ]);
    fr +=
      way(a, 210, 226, 11, 210, 17, '#e0b890') +
      folk(a, [
        [186, 236, 19, 0, { pose: 'carry' }],
        [236, 236, 19, 1, { head: 'conical', flip: true }],
        [152, 235, 18, 2, { head: 'conical' }],
        [274, 235, 18, 3, { pose: 'spear' }],
      ]);
    const life = folk(a, [
      [112, 184, 13, 5],
      [121, 178, 12, 6, { flip: true }],
      [306, 183, 13, 7, { pose: 'carry' }],
      [297, 176, 12, 8, { flip: true }],
    ]);
    return { back, main: m, front: fr, life, box: [54, 72, 366, 226], tear: [130, 78, 300, 220] };
  },
};

/** Dali: three white towers before the snowy Cangshan, on a brilliant day. */
const threePagodas: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const Y = 188;
    let back = sky(a, ['#2f7cc4', '#7fbbe2', '#d6edf2'], 140);
    back +=
      peaks(
        a,
        142,
        '#7f97b0',
        [
          [40, 74, 70],
          [120, 92, 80],
          [214, 80, 74],
          [300, 100, 84],
          [384, 82, 70],
        ],
        true,
      ) + clouds(a, 112, 5, '#ffffff', 0.85, 14);
    back +=
      ridge(a, 134, '#6d8f74', 14, 6) +
      ridge(a, 160, '#5f8558', 12, 7) +
      thicket(a, L, R, 172, 13, '#4f7a48') +
      ground(a, 172, '#8fae5c');
    back += `<path d="M96 ${Y + 14}Q210 ${Y + 4} 324 ${Y + 14}Q350 ${Y + 26} 330 ${B}H90Q70 ${Y + 26} 96 ${Y + 14}Z" fill="#e4dcc4" stroke="${INK}" stroke-width="0.5"/><path d="M104 ${Y + 17}Q210 ${Y + 8} 316 ${Y + 17}Q340 ${Y + 28} 320 ${B}H100Q80 ${Y + 28} 104 ${Y + 17}Z" fill="#6fa8cc"/>`;
    const [white, shade] = ['#f4efe2', '#b9b3a4'];
    let m = '';
    for (const s of [-1, 1]) {
      const x = 210 + s * 84;
      m += shadow(a, x, Y, 26, 30, 0.2) + storey(a, x, Y, 21, 6, '#d6ccb6', { hz: Y });
      let y = Y - 6;
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        const w = 12.4 * (1 - 0.5 * u * u) + 1.1 * Math.sin(u * Math.PI);
        const h = i ? 8.4 - i * 0.24 : 14;
        m += storey(a, x, y, w, h, white, { hz: Y, line: 0.35 });
        if (i % 2) m += `<path d="${archPath(x, y - 1.6, w * 0.34, h * 0.6)}" fill="#8d7f70"/>`;
        else
          m += `<rect x="${f(x - w * 0.2)}" y="${f(y - h * 0.72)}" width="${f(w * 0.4)}" height="${f(h * 0.44)}" fill="#ddd2bc" stroke="${shade}" stroke-width="0.5"/>`;
        y -= h;
        m += storey(a, x, y + 1, w + 3, 1.7, i % 2 ? shade : lighten(white, 0.4), {
          hz: Y,
          wt: w + 1.4,
          line: 0.35,
        });
        y -= 0.6;
      }
      m +=
        eaveRing(a, x, y + 1, 8.6, 1.4, 7, '#8d8c84', { hz: Y, curl: 1 }) +
        mast(a, x, y - 5, 13, '#c9a03c', 3);
    }
    // The great square tower: a tall foot and sixteen close eaves.
    const X = 210;
    m +=
      shadow(a, X, Y + 6, 72, 40, 0.22) +
      block(a, X, Y + 8, 84, 8, 0, '#cfc4ae') +
      block(a, X, Y + 1, 64, 7, 0, '#ded4be') +
      steps(a, X, Y + 9, 16, 16, 7, '#efe6d2', 0.86);
    const sq = { corners: [-1, 0.62, 1], hz: Y } as const;
    let y = Y - 6;
    for (let i = 0; i < 16; i++) {
      const u = i / 15;
      const w = 21 * (1 - 0.42 * u * u * u) + 2.4 * Math.sin(u * Math.PI);
      const h = i ? 6.1 - i * 0.12 : 32;
      m += storey(a, X, y, w, h, white, { ...sq, line: 0.4 });
      if (!i)
        m += `<path d="${archPath(X - 4, y, 9, 17)}" fill="#4a3528" stroke="${shade}" stroke-width="1"/><rect x="${X - 13}" y="${f(y - 27)}" width="18" height="5.4" fill="#3f5f78" stroke="${INK}" stroke-width="0.4"/>`;
      else
        m += `<path d="${archPath(X - 4, y - 0.6, 3.2, h * 0.76)}" fill="#6d5a4a"/><path d="${archPath(X - 4 - w * 0.5, y - 0.6, 2.2, h * 0.66)}${archPath(X - 4 + w * 0.5, y - 0.6, 2.2, h * 0.66)}" fill="#d0bfa6"/>`;
      y -= h;
      m += storey(a, X, y + 1.3, w + 4, 2, '#e2d9c4', { ...sq, wt: w + 1.6, line: 0.4 });
      m += a.p.line(`M${f(X - w - 3.6)} ${f(y + 2.4)}H${f(X + w + 3)}`, '#8f8674', 0.7, 0.6);
      y -= 0.5;
    }
    m +=
      eaveRing(a, X, y + 1, 18, 2.4, 9.4, '#8d8c84', { ...sq, curl: 2 }) +
      mast(a, X, y - 7, 17, '#a9803c', 5);
    m = `<g transform="translate(${f(210 * 0.03)} ${f(196 * 0.03)}) scale(0.97)">${m}</g>`;
    const pool = a.p.id('pool');
    a.p.defs.push(
      `<clipPath id="${pool}"><path d="M104 ${Y + 17}Q210 ${Y + 8} 316 ${Y + 17}Q340 ${Y + 28} 320 ${B}H100Q80 ${Y + 28} 104 ${Y + 17}Z"/></clipPath>`,
    );
    const life =
      `<g clip-path="url(#${pool})">${reflectDown(m, Y + 14, 0.5)}</g>` +
      a.p.line(
        `M130 ${Y + 28}h36M196 ${Y + 36}h40M256 ${Y + 27}h34M150 ${Y + 44}h26M262 ${Y + 43}h34`,
        '#ffffff',
        0.9,
        0.6,
      );
    const fr =
      grove(a, [
        [30, 214, 56, 'cypress'],
        [52, 206, 44, 'cypress'],
        [390, 214, 58, 'cypress'],
        [368, 206, 44, 'cypress'],
      ]) +
      blossom(a, 72, 228, 34, '#e89aac') +
      blossom(a, 350, 228, 36, '#eeaab6') +
      blossom(a, 26, 234, 34, '#e08a9e') +
      folk(a, [
        [54, 230, 24, 1, { head: 'wrap' }],
        [82, 234, 23, 3, { head: 'wrap', pose: 'carry' }],
        [374, 232, 24, 4, { flip: true, pose: 'staff' }],
      ]);
    return { back, main: m, front: fr, life, box: [104, 20, 316, 196], tear: [178, 30, 240, 200] };
  },
};

/** A small deer, standing or grazing: s its height at the shoulder. */
function deer(a: Art, x: number, y: number, s: number, flip = false, graze = false): string {
  const k = flip ? -1 : 1;
  const P = (u: number, v: number) => `${f(x + u * s * k)} ${f(y - v * s)}`;
  const coat = '#a8683a';
  let out = a.p.line(
    `M${P(-0.42, 0.55)}L${P(-0.46, 0)}M${P(-0.3, 0.5)}L${P(-0.3, 0)}M${P(0.3, 0.5)}L${P(0.28, 0)}M${P(0.4, 0.55)}L${P(0.42, 0)}`,
    '#5e3a22',
    s * 0.09,
  );
  out += a.p.shape(
    `M${P(-0.55, 0.78)}Q${P(-0.6, 0.45)} ${P(-0.3, 0.45)}Q${P(0.1, 0.36)} ${P(0.42, 0.48)}Q${P(0.6, 0.7)} ${P(0.4, 0.95)}Q${P(0, 0.86)} ${P(-0.3, 0.98)}Q${P(-0.5, 0.98)} ${P(-0.55, 0.78)}Z`,
    coat,
    { line: 0.4 },
  );
  out += graze
    ? a.p.shape(
        `M${P(0.34, 0.9)}Q${P(0.7, 0.6)} ${P(0.78, 0.2)}L${P(0.98, 0.06)}L${P(0.86, 0)}L${P(0.64, 0.16)}Q${P(0.5, 0.4)} ${P(0.38, 0.56)}Z`,
        coat,
        { line: 0.4 },
      )
    : a.p.shape(
        `M${P(0.28, 0.86)}Q${P(0.46, 1.1)} ${P(0.5, 1.4)}L${P(0.42, 1.56)}L${P(0.58, 1.5)}L${P(0.84, 1.32)}L${P(0.8, 1.22)}L${P(0.64, 1.24)}Q${P(0.66, 0.9)} ${P(0.46, 0.66)}Z`,
        coat,
        { line: 0.4 },
      );
  return (
    out +
    `<g fill="#f4e6cc">${[
      [-0.3, 0.8],
      [-0.12, 0.76],
      [0.06, 0.74],
      [-0.2, 0.66],
      [0, 0.62],
    ]
      .map(
        ([u, v]) => `<circle cx="${f(x + u! * s * k)}" cy="${f(y - v! * s)}" r="${f(s * 0.035)}"/>`,
      )
      .join('')}</g>`
  );
}

/** Nara: the immense hall of Tōdai-ji in cherry blossom, deer on the grass. */
const todaiji: MonumentArt = {
  setting: 'japan',
  draw: (a) => {
    let back =
      sky(a, ['#8fbfe0', '#cfe2ec', '#fbeee4'], 150) +
      clouds(a, 40, 3, '#ffffff', 0.8, 20) +
      ridge(a, 116, '#9fb6a0', 26, 3) +
      ridge(a, 134, '#84a077', 16, 5);
    for (let i = 0; i < 3; i++)
      back += thicket(a, L, R, 146 + i * 9, 12, ['#f0c4d0', '#86a464', '#eab0c2'][i]!);
    back += ground(a, 166, '#9cb866') + way(a, 210, 178, 34, 210, 58, '#ecdfc0');
    const [red, wall, tile] = ['#b0402c', '#f3ead6', '#4d565e'];
    // The two seven-storey pagodas behind.
    let m = '';
    for (const s of [-1, 1]) {
      const x = 210 + s * 168;
      m += block(a, x, 168, 46, 5, 0, '#cfc6b2');
      let y = 163;
      for (let i = 0; i < 7; i++) {
        const w = 24 - i * 1.7;
        const h = i ? 7.4 - i * 0.2 : 10;
        m += front(a, x, y, w, h, 3, { post: red, wall, beam: red, panel: '#8a5a40' });
        y -= h;
        m += eaves(a, x, y + 2, w + 21 - i * 0.6, 6.4, tile, {
          curl: 2.4,
          ridge: (w - 1) / (w + 21),
          ends: false,
        });
        y -= 3.4;
      }
      m +=
        eaves(a, x, y + 4, 33, 10, tile, { curl: 2.6, ridge: 0.08, ends: false }) +
        mast(a, x, y - 5, 27, '#d3a540', 7);
    }
    // The cloister to either side.
    m +=
      front(a, 210, 170, 306, 11, 34, {
        post: red,
        wall,
        panel: '#dcd2b4',
        beam: red,
        door: false,
      }) + eaves(a, 210, 160, 316, 8, tile, { curl: 1, ridge: 0.98, ends: false });
    // The hall: eleven bays, two roofs, gilded tails on the ridge.
    m +=
      block(a, 210, 182, 262, 11, 0, '#d2c9b6') +
      courses(a, 80, 340, 182, 11, 2, '#d2c9b6') +
      steps(a, 210, 183, 44, 13, 6, '#e6decb', 0.9);
    m += front(a, 210, 171, 236, 33, 11, {
      post: red,
      wall,
      panel: '#7f3b2a',
      beam: '#3f7463',
      pw: 4.6,
    });
    m +=
      strokes(a, [[92, 149, 328, 149]], red, 2, 1) +
      strokes(
        a,
        Array.from(
          { length: 11 },
          (_, i) => [92 + i * 21.45 + 10.7, 171, 92 + i * 21.45 + 10.7, 147] as const,
        ),
        '#4e2218',
        0.8,
        0.8,
      );
    m +=
      `<path d="${archPath(210, 171, 17, 25, 'flat')}" fill="#23130f"/>` +
      glow(a, 210, 160, 13, '#ffc96a', 0.85);
    m += eaves(a, 210, 142, 292, 25, tile, { curl: 8, ridge: 0.74 });
    m += front(a, 210, 120, 204, 14, 9, {
      post: red,
      wall,
      panel: '#efe4ca',
      beam: red,
      door: false,
      pw: 4,
    });
    m += eaves(a, 210, 108, 256, 52, tile, { curl: 9, ridge: 0.5 });
    m += block(a, 210, 58, 132, 4.4, 0, lighten(tile, 0.12));
    for (const s of [-1, 1])
      m += a.p.shape(
        `M${f(210 + s * 62)} 56q${s * 8} -1 ${s * 7} -9q${s * -1} -7 ${s * -7} -8q${s * 2.6} 4 ${s * -0.6} 8q${s * -3.6} 4 ${s * 0.6} 9z`,
        '#e6b53e',
        { line: 0.5 },
      );
    // The bronze lantern before the hall.
    let fr =
      a.p.line('M210 206v-15', '#5f7566', 4.6) +
      a.p.shape('M200 192h20l-2.4 -12h-15.2z', '#7d9484', { line: 0.5 }) +
      `<rect x="205" y="182" width="10" height="8" fill="#ffd98a" stroke="#5f7566" stroke-width="1"/>` +
      a.p.shape('M196 180.6q14 -2 14 -10q0 8 14 10z', '#6a8272', { line: 0.5 }) +
      `<circle cx="210" cy="169" r="2" fill="#7d9484" stroke="${INK}" stroke-width="0.4"/>` +
      block(a, 210, 209, 18, 4, 0, '#b7b0a0');
    fr +=
      blossom(a, 34, 222, 78, '#f3b8cb') +
      blossom(a, 386, 224, 82, '#f5c2d2') +
      blossom(a, 72, 236, 44, '#eda4bc') +
      blossom(a, 346, 236, 40, '#eda4bc');
    for (let i = 0; i < 46; i++)
      fr += `<ellipse cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, 60, B))}" rx="1.3" ry="0.8" fill="#fbd9e2"/>`;
    fr +=
      deer(a, 128, 214, 14) +
      deer(a, 148, 226, 16, false, true) +
      deer(a, 292, 218, 15, true) +
      deer(a, 104, 230, 14, false, true);
    fr += folk(a, [
      [176, 208, 22, 0, { head: 'hair' }],
      [244, 212, 23, 2, { head: 'eboshi', flip: true }],
      [262, 226, 26, 4, { pose: 'offer', flip: true }],
      [190, 230, 27, 5, { head: 'conical', pose: 'staff' }],
    ]);
    return { back, main: m, front: fr, box: [64, 36, 356, 184], tear: [120, 40, 350, 170] };
  },
};

/** Urasoe: coral walls along the high ridge and the royal tombs in the cliff beneath, at noon. */
const urasoe: MonumentArt = {
  setting: 'japan',
  draw: (a) => {
    let back = sky(a, ['#2f8fd0', '#86cbe8', '#e2f4ee'], 128);
    // Tall summer clouds over the reef.
    for (const [x, y, s] of [
      [64, 104, 1],
      [334, 98, 1.3],
    ] as const)
      for (const [dx, dy, r] of [
        [-26, 0, 12],
        [-10, -10, 16],
        [10, -20, 18],
        [26, -4, 14],
        [40, 2, 9],
        [4, -2, 15],
      ] as const)
        back += `<circle cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" r="${f(r * s)}" fill="${dy < -8 ? '#ffffff' : '#eef6f6'}" opacity="0.95"/>`;
    back +=
      waters(a, 108, B, '#2f9fb0') +
      `<path d="M${L} 122Q90 118 160 124T330 121T${R} 124V127Q300 126 200 128T${L} 126Z" fill="#f6fbf4" opacity="0.8"/>`;
    const [coral, rock, tile, wood] = ['#d8d2c0', '#b3a68e', '#7a7672', '#8f6440'];
    const green = '#5f8f48';
    back +=
      a.p.shape(`M${L} 196Q60 170 90 150Q200 122 330 134Q380 140 ${R} 160V${B}H${L}Z`, green, {
        line: 0.5,
      }) +
      thicket(a, L, 70, 188, 16, '#4c7f42') +
      thicket(a, 356, R, 158, 14, '#548746');
    // The cliff of raised coral rock.
    const lip: Pt[] = [
      [58, 150],
      [92, 142],
      [140, 146],
      [190, 142],
      [240, 146],
      [296, 142],
      [346, 146],
      [378, 154],
    ];
    back += a.p.shape(
      `M${lip.map(([x, y]) => `${x} ${y}`).join('L')}L384 200Q300 214 210 208Q120 214 50 204Z`,
      rock,
      { line: 0.6 },
    );
    let d = '';
    for (let i = 0; i < 34; i++) {
      const x = 62 + i * 9.6 + rnd(a, -3, 3);
      d += `M${f(x)} ${f(148 + rnd(a, 0, 8))}q${f(rnd(a, -4, 4))} ${f(rnd(a, 14, 22))} ${f(rnd(a, -2, 3))} ${f(rnd(a, 26, 44))}`;
    }
    back += a.p.line(d, darken(rock, 0.4), 0.8, 0.6);
    for (let i = 0; i < 12; i++)
      back += a.p.shape(
        `M${f(66 + i * 26 + rnd(a, -6, 6))} ${f(152 + rnd(a, 0, 34))}q6 -6 13 -1q-2 7 -7 6q-5 0 -6 -5z`,
        i % 2 ? lighten(rock, 0.2) : darken(rock, 0.18),
        { line: false, op: 0.8 },
      );
    let m = '';
    // Halls on the summit, behind the walls: low hipped roofs of grey tile.
    const hall = (x: number, y: number, w: number, bays: number) =>
      front(a, x, y, w, 13, bays, {
        post: '#5f4028',
        wall: wood,
        panel: '#4a3020',
        beam: '#6f4c30',
      }) +
      eaves(a, x, y - 11, w + 18, 17, tile, {
        curl: 1.2,
        ridge: 0.46,
        ends: false,
        trim: '#b5b0a8',
      });
    m += hall(114, 122, 40, 3) + hall(302, 122, 46, 3) + hall(204, 118, 88, 7);
    // The curving wall in fitted stone, its corners raised like horns.
    const wall = (pts: readonly (readonly [number, number, number])[], c: string): string => {
      let o = '';
      for (let i = 0; i + 1 < pts.length; i++) {
        const [[x0, y0, h0], [x1, y1, h1]] = [pts[i]!, pts[i + 1]!];
        const lit = i % 2 ? darken(c, 0.12) : lighten(c, 0.1);
        o += a.p.shape(
          `M${x0} ${y0}Q${f((x0 + x1) / 2)} ${f((y0 + y1) / 2 + 3)} ${x1} ${y1}V${f(y1 - h1)}Q${f((x0 + x1) / 2)} ${f((y0 + y1) / 2 + 4 - (h0 + h1) / 2)} ${x0} ${f(y0 - h0)}Z`,
          lit,
          { line: 0.5 },
        );
        let s = '';
        const n = Math.round((x1 - x0) / 7);
        for (let r = 1; r < 5; r++)
          for (let k = 0; k < n; k++) {
            const t = (k + (r % 2) * 0.5) / n;
            const bow = 12 * t * (1 - t);
            const yb = y0 + (y1 - y0) * t + bow * 0.5;
            const h = h0 + (h1 - h0) * t - bow * 0.16;
            s += `M${f(x0 + (x1 - x0) * t)} ${f(yb - (h * r) / 5)}l6 ${f((y1 - y0) / n)}v${f(-h / 5)}`;
          }
        o += a.p.line(s, darken(c, 0.42), 0.45, 0.6);
      }
      return o;
    };
    m += wall(
      [
        [60, 152, 22],
        [108, 146, 26],
        [168, 148, 22],
        [222, 144, 25],
      ],
      coral,
    );
    m += wall(
      [
        [252, 145, 25],
        [300, 146, 22],
        [340, 148, 26],
        [378, 156, 20],
      ],
      coral,
    );
    // The gate: one arch cut from great blocks between the walls.
    m +=
      a.p.shape('M220 146L223 116Q237 110 251 116L254 147Z', lighten(coral, 0.16), { line: 0.55 }) +
      `<path d="${archPath(237, 147, 14, 20)}" fill="#3b2c22" stroke="${darken(coral, 0.35)}" stroke-width="0.8"/>`;
    // The steep path, and the tombs: a walled court and two doorways in the white-plastered rock.
    m +=
      a.p.line('M237 148Q262 164 292 172T330 196', '#efe4c6', 5) +
      a.p.line('M237 148Q262 164 292 172T330 196', '#a8977a', 0.6);
    m += a.p.shape('M96 206L100 166Q150 156 206 164L212 206Z', '#ece6d6', { line: 0.55 });
    for (const x of [130, 180])
      m += `<path d="${archPath(x, 202, 24, 31)}" fill="#cfc6b0" stroke="${INK}" stroke-width="0.5"/><path d="${archPath(x, 202, 14, 21)}" fill="#33261e"/>`;
    m += strokes(
      a,
      [
        [100, 174, 207, 172],
        [98, 184, 112, 184],
        [146, 183, 164, 183],
        [198, 182, 209, 182],
      ],
      '#a59b84',
      0.6,
      0.8,
    );
    m +=
      wall(
        [
          [74, 216, 14],
          [122, 224, 15],
          [150, 225, 14],
        ],
        lighten(coral, 0.06),
      ) +
      wall(
        [
          [170, 225, 14],
          [212, 221, 15],
          [240, 211, 13],
        ],
        lighten(coral, 0.06),
      );
    // Fence of stakes on the slope, palms, gardeners, a boat on the lagoon.
    let fr = '';
    for (let i = 0; i < 13; i++)
      fr += a.p.shape(`M${f(262 + i * 7)} ${f(214 - i * 1.6)}v-12l1.7 -3l1.7 3v12z`, '#a57c50', {
        line: 0.4,
      });
    fr +=
      a.p.line('M260 206L348 186', '#7a5836', 1.4) +
      grove(a, [
        [34, 224, 78, 'palm'],
        [382, 222, 74, 'palm'],
        [360, 232, 48, 'palm'],
        [56, 236, 42, 'palm'],
      ]) +
      thicket(a, L, 60, 236, 11, '#4f8a44') +
      thicket(a, 300, R, 238, 12, '#4f8a44');
    fr += folk(a, [
      [160, 232, 22, 0, { head: 'topknot', pose: 'staff', cloth: '#d9b23c' }],
      [142, 235, 22, 1, { head: 'topknot', cloth: '#5f7fa8' }],
      [272, 230, 22, 3, { head: 'wrap', pose: 'carry', cloth: '#a8683c' }],
      [292, 188, 15, 4, { head: 'topknot', cloth: '#7a5a90' }],
    ]);
    fr += flock(
      a,
      [
        [180, 48, 4.6],
        [198, 42, 4],
        [218, 52, 4],
      ],
      '#4a6070',
    );
    return { back, main: m, front: fr, box: [54, 92, 382, 222], tear: [150, 94, 376, 200] };
  },
};

/** Western Xia: the tiered mausoleum at dawn on the gravel plain beneath the Helan mountains. */
const westernXia: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back =
      sky(a, ['#5b5f96', '#c88a9c', '#f7c08c', '#fbe2b0'], 140) +
      glow(a, 26, 132, 120, '#ffdf9a', 0.8);
    back +=
      peaks(a, 140, '#6f79a4', [
        [60, 40, 58],
        [130, 58, 62],
        [206, 46, 56],
        [276, 66, 64],
        [350, 54, 60],
        [408, 44, 46],
      ]) +
      ridge(a, 142, '#8f7f92', 6, 9) +
      ground(a, 140, '#c8a47a', 'sand');
    const [earth, brick, eave] = ['#cfa274', '#c07c56', '#55796e'];
    // Other mounds far off on the plain.
    for (const [x, y, s] of [
      [36, 152, 1],
      [78, 147, 0.6],
      [364, 150, 0.9],
      [396, 158, 1.2],
      [330, 146, 0.5],
    ] as const)
      back +=
        a.p.shape(
          `M${f(x - 13 * s)} ${y}Q${f(x - 7 * s)} ${f(y - 20 * s)} ${x} ${f(y - 22 * s)}Q${f(x + 7 * s)} ${f(y - 20 * s)} ${f(x + 13 * s)} ${y}Z`,
          '#b48a6c',
          { line: 0.4 },
        ) +
        poly(
          a,
          [
            [x + 2 * s, y - 21 * s],
            [x + 13 * s, y],
            [x + 40 * s, y + 3],
            [x + 6 * s, y],
          ],
          '#5a4a78',
          { line: false, op: 0.35 },
        );
    const X = 176;
    const hz = 172;
    // The long violet shadow of the great mound.
    let m = `<path d="M${X} 168L${X + 50} 168L${R} 184V192L${X + 20} 176Z" fill="#4a3f70" opacity="0.4"/>`;
    m +=
      block(a, 210, 158, 246, 9, 0, earth) +
      eaves(a, 210, 150, 250, 4, eave, { curl: 0.3, ridge: 0.99, ends: false });
    m += storey(a, X, 172, 58, 5, '#dcc8a4', { hz });
    let y = 167;
    for (let i = 0; i < 7; i++) {
      const w = 51 - i * 6.1;
      const h = 14.6 - i * 0.7;
      const c = i % 2 ? earth : brick;
      m += storey(a, X, y, w, h, c, { hz, wt: w * 0.93 });
      m += strokes(
        a,
        [-0.98, -0.41, 0.41, 0.98].map((u) => [X + u * w, y, X + u * w * 0.94, y - h] as const),
        '#8e3a2c',
        1.7,
        0.95,
      );
      m += courses(a, X - w * 0.38, X + w * 0.38, y, h, 4, c, 0.45);
      if (i < 6) m += `<path d="${archPath(X, y, 6.4 - i * 0.5, h * 0.62)}" fill="#5a3224"/>`;
      y -= h;
      m += eaveRing(a, X, y + 2.6, w + 4.6, w * 0.82, 5.4, eave, {
        hz,
        curl: 2,
        under: '#6f4230',
        tiles: 3,
      });
      y -= 1.6;
    }
    m +=
      eaveRing(a, X, y + 1.8, 15, 2, 11, eave, { hz, curl: 2.4, hip: lighten(eave, 0.3) }) +
      `<circle cx="${X}" cy="${f(y - 11)}" r="3" fill="#e0b04a" stroke="${INK}" stroke-width="0.4"/>`;
    // Offering hall, side wall and corner turrets, gate.
    m +=
      block(a, 196, 181, 78, 4, 0, '#dcc8a4') +
      front(a, 196, 177, 66, 13, 5, { panel: '#7a3a28', wall: '#e6cfa4' }) +
      longRoof(a, 196, 166, 88, 18, eave, { curl: 4 });
    for (const [x0, x1, y1] of [
      [60, 164, 198],
      [256, 360, 198],
    ] as const)
      m +=
        block(a, (x0 + x1) / 2, y1, x1 - x0, 12, 0, earth) +
        courses(a, x0, x1, y1, 12, 3, earth) +
        eaves(a, (x0 + x1) / 2, y1 - 11, x1 - x0 + 6, 5, eave, {
          curl: 0.4,
          ridge: 0.98,
          ends: false,
        });
    for (const x of [60, 360])
      m +=
        storey(a, x, 201, 11, 19, earth, { hz, wt: 9 }) +
        eaveRing(a, x, 184, 14, 2, 10, eave, { hz, curl: 1.6 });
    m +=
      block(a, 210, 200, 96, 13, 0, brick) +
      courses(a, 162, 258, 200, 13, 4, brick) +
      `<path d="${archPath(210, 200, 14, 11)}${archPath(184, 200, 10, 9)}${archPath(236, 200, 10, 9)}" fill="#3f241a"/>`;
    m +=
      front(a, 210, 187, 68, 9, 5, { panel: '#7a3a28', wall: '#e6cfa4' }) +
      longRoof(a, 210, 179, 92, 14, eave, { curl: 3.6 });
    // Twin towers of beaten earth before the gate.
    for (const x of [102, 318])
      m +=
        poly(
          a,
          [
            [x - 16, 224],
            [x + 16, 224],
            [x + 11, 188],
            [x - 11, 188],
          ],
          earth,
        ) +
        poly(
          a,
          [
            [x + 5, 224],
            [x + 16, 224],
            [x + 11, 188],
            [x + 4, 188],
          ],
          darken(earth, 0.28),
          { line: false },
        ) +
        courses(a, x - 13, x + 13, 224, 36, 7, earth) +
        front(a, x, 188, 18, 9, 3, { panel: '#7a3a28', wall: '#e6cfa4' }) +
        eaves(a, x, 180, 31, 11, eave, { curl: 2.8, ridge: 0.4 });
    // Riders and camels passing.
    const camel = (x: number, yy: number, s: number): string => {
      const c = '#9a6a42';
      return (
        a.p.line(
          `M${f(x - s * 0.36)} ${f(yy - s * 0.4)}V${yy}M${f(x - s * 0.24)} ${f(yy - s * 0.4)}V${yy}M${f(x + s * 0.24)} ${f(yy - s * 0.4)}V${yy}M${f(x + s * 0.34)} ${f(yy - s * 0.4)}V${yy}`,
          darken(c, 0.4),
          s * 0.08,
        ) +
        a.p.shape(
          `M${f(x - s * 0.5)} ${f(yy - s * 0.5)}Q${f(x - s * 0.46)} ${f(yy - s * 0.76)} ${f(x - s * 0.28)} ${f(yy - s * 0.74)}Q${f(x - s * 0.18)} ${f(yy - s * 1.02)} ${f(x - s * 0.06)} ${f(yy - s * 0.74)}Q${f(x + s * 0.06)} ${f(yy - s * 0.72)} ${f(x + s * 0.12)} ${f(yy - s * 0.76)}Q${f(x + s * 0.22)} ${f(yy - s * 1.02)} ${f(x + s * 0.34)} ${f(yy - s * 0.7)}Q${f(x + s * 0.5)} ${f(yy - s * 0.5)} ${f(x + s * 0.6)} ${f(yy - s * 0.96)}L${f(x + s * 0.84)} ${f(yy - s * 0.96)}L${f(x + s * 0.82)} ${f(yy - s * 0.84)}L${f(x + s * 0.7)} ${f(yy - s * 0.8)}Q${f(x + s * 0.62)} ${f(yy - s * 0.36)} ${f(x + s * 0.34)} ${f(yy - s * 0.36)}H${f(x - s * 0.4)}Z`,
          c,
          { line: 0.45 },
        ) +
        a.p.shape(
          `M${f(x - s * 0.14)} ${f(yy - s * 0.76)}h${f(s * 0.28)}l${f(s * 0.04)} ${f(s * 0.3)}h${f(-s * 0.36)}z`,
          '#a83c34',
          { line: 0.4 },
        )
      );
    };
    const fr =
      camel(196, 232, 24) +
      camel(232, 233, 25) +
      folk(a, [
        [168, 233, 24, 1, { head: 'fur', pose: 'staff' }],
        [262, 234, 24, 3, { head: 'fur' }],
        [138, 230, 21, 4, { head: 'hood' }],
        [288, 218, 17, 5, { head: 'fur', pose: 'spear', flip: true }],
        [132, 218, 17, 6, { head: 'fur', pose: 'spear' }],
      ]) +
      flock(a, [
        [300, 60, 5],
        [320, 54, 4],
        [336, 64, 4],
      ]);
    return { back, main: m, front: fr, box: [62, 44, 360, 222], tear: [126, 46, 222, 184] };
  },
};

/** Chang'an: the square brick tower at the break of a clear morning, wild geese passing. */
const wildGoose: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back =
      sky(a, ['#4f6fa8', '#9db4d4', '#e2d3dc', '#f7e0c8'], 190) +
      clouds(a, 128, 4, '#f0dce4', 0.6, 20) +
      ridge(a, 176, '#8f9cba', 20, 4) +
      ridge(a, 186, '#7f8ca0', 8, 8) +
      ground(a, 188, '#8f9a78');
    // The wards of the city: straight streets and grey roofs in the haze.
    for (let i = 0; i < 26; i++) {
      const x = 16 + (i % 13) * 32 + (i > 12 ? 14 : 0);
      const y = 190 + Math.floor(i / 13) * 8;
      back +=
        block(a, x, y, 20, 5, 0, '#a99a8c') +
        eaves(a, x, y - 4, 27, 5, '#7a8496', { curl: 0.8, ridge: 0.74, ends: false });
    }
    back += mist(a, 190, 22, '#e6dfe6', 0.6);
    const X = 214;
    const hz = 214;
    const brick = '#d6ab7e';
    const at = { corners: [-1, 0.24, 1], hz } as const;
    let m =
      shadow(a, X, 220, 120, 76, 0.2) +
      storey(a, X, 222, 78, 9, '#b9b0a4', at) +
      storey(a, X, 214, 73, 4, '#cfc6b8', at) +
      steps(a, X - 28, 224, 24, 14, 6, '#ded6c8', 0.88);
    let y = 210;
    for (let i = 0; i < 7; i++) {
      const w = 55 - i * 6;
      const h = 24 - i * 1.7;
      m += storey(a, X, y, w, h, brick, { ...at, wt: w * 0.975 });
      // Pilasters and beams in low relief on both faces.
      const n = i < 2 ? 9 : i < 4 ? 7 : 5;
      const [l, c, r] = [X - w, X + 0.24 * w, X + w];
      const seg: (readonly [number, number, number, number])[] = [];
      for (let k = 1; k < n; k++)
        seg.push(
          [l + ((c - l) * k) / n, y - 0.4, l + ((c - l) * k) / n, y - h * 0.86],
          [c + ((r - c) * k) / n, y - 0.4, c + ((r - c) * k) / n, y - h * 0.86],
        );
      m +=
        strokes(a, seg, '#8f6440', 1, 0.55) +
        strokes(
          a,
          [
            [l + 1, y - h * 0.86, c, y - h * 0.86],
            [c, y - h * 0.86, r - 1, y - h * 0.86],
          ],
          '#8f6440',
          1.2,
          0.7,
        );
      m += courses(a, l + 1, r - 1, y, h, 5, brick, 0.25);
      const [m1, m2] = [(l + c) / 2, (c + r) / 2];
      m += `<path d="${archPath(m1, y - (i ? 1.6 : 0), w * 0.22, h * 0.6)}" fill="#e6c79c" stroke="#8f6440" stroke-width="0.6"/><path d="${archPath(m1, y - (i ? 1.6 : 0), w * 0.15, h * 0.52)}${archPath(m2, y - (i ? 1.6 : 0), w * 0.1, h * 0.5)}" fill="#3f2a20"/>`;
      y -= h;
      // Courses of brick stepping out, then in, for each short eave.
      for (const [k, e] of [1.2, 2.8, 4.4, 5.6, 4, 2.2].entries())
        m += storey(
          a,
          X,
          y + 1.4 - k * 1.05,
          w + e - 1,
          1.15,
          k < 4 ? lighten(brick, k % 2 ? 0.2 : 0.04) : '#9a8c7c',
          { ...at, line: 0.3 },
        );
      y -= 4.6;
    }
    m +=
      eaveRing(a, X, y + 2, 19, 2, 11, '#8a7f74', { ...at, curl: 0.6 }) +
      a.p.shape(`M${X - 4} ${f(y - 8)}q-3 -4 1 -7q-1 -3 3 -7q4 4 3 7q4 3 1 7z`, '#6f8a78', {
        line: 0.45,
      });
    m = `<g transform="translate(${f(X * 0.02)} ${f(222 * 0.02)}) scale(0.98)">${m}</g>`;
    // Two temple halls at the sides and bare-headed monks sweeping the court.
    let fr = '';
    for (const [x, w] of [
      [62, 74],
      [366, 78],
    ] as const)
      fr +=
        block(a, x, 230, w + 8, 5, 0, '#b9b0a4') +
        front(a, x, 225, w, 16, 5) +
        longRoof(a, x, 211, w + 26, 21, TILE, { curl: 4.6 });
    fr +=
      grove(a, [
        [116, 230, 42, 'pine'],
        [318, 230, 38, 'pine'],
      ]) +
      folk(a, [
        [158, 236, 22, 0, { head: 'hair', cloth: '#c98a3c', pose: 'tool' }],
        [264, 236, 22, 1, { head: 'hair', cloth: '#c98a3c' }],
        [282, 235, 21, 2, { head: 'conical', pose: 'staff', flip: true }],
      ]);
    // Wild geese in their long line.
    for (let i = 0; i < 11; i++) {
      const k = i - 4;
      const [x, yy] = [82 + k * 10, 52 + Math.abs(k) * 6];
      fr +=
        a.p.line(`M${f(x - 6)} ${f(yy - 2.4)}q3 -2.4 6 1q3 -4.4 7 -3`, '#3c4358', 1.5) +
        a.p.line(`M${f(x - 3)} ${f(yy)}h7.4`, '#3c4358', 1.1);
    }
    return { back, main: m, front: fr, box: [140, 26, 290, 222], tear: [174, 30, 254, 222] };
  },
};

/** A red-crowned crane on the wing: s its half span. */
function crane(a: Art, x: number, y: number, s: number, flip = false): string {
  const k = flip ? -1 : 1;
  const P = (u: number, v: number) => `${f(x + u * s * k)} ${f(y - v * s)}`;
  return (
    a.p.line(`M${P(-0.3, 0)}L${P(-0.95, -0.12)}`, '#3a3a3e', s * 0.05) +
    a.p.shape(
      `M${P(0.05, 0.05)}Q${P(-0.2, 0.75)} ${P(-0.72, 1)}L${P(-0.6, 0.66)}L${P(-0.66, 0.44)}Q${P(-0.4, 0.2)} ${P(-0.28, 0)}Z`,
      '#ffffff',
      { line: 0.4 },
    ) +
    a.p.shape(
      `M${P(-0.72, 1)}L${P(-0.6, 0.66)}L${P(-0.66, 0.44)}L${P(-0.36, 0.5)}Q${P(-0.46, 0.8)} ${P(-0.72, 1)}Z`,
      '#33343a',
      { line: false },
    ) +
    a.p.shape(
      `M${P(-0.34, 0.02)}Q${P(0, 0.2)} ${P(0.32, 0.1)}Q${P(0.6, 0.12)} ${P(0.86, 0.2)}L${P(0.86, 0.12)}Q${P(0.5, -0.02)} ${P(0.26, -0.06)}Q${P(0, -0.16)} ${P(-0.34, 0.02)}Z`,
      '#ffffff',
      { line: 0.4 },
    ) +
    a.p.shape(
      `M${P(0.12, 0.08)}Q${P(0.1, 0.8)} ${P(0.46, 1.04)}L${P(0.44, 0.7)}L${P(0.56, 0.5)}Q${P(0.36, 0.3)} ${P(0.3, 0.06)}Z`,
      '#fbfbf6',
      { line: 0.4 },
    ) +
    a.p.line(`M${P(0.5, 0.06)}L${P(0.84, 0.15)}`, '#33343a', s * 0.06) +
    a.p.line(`M${P(0.86, 0.17)}L${P(1.08, 0.12)}`, '#8a7a4a', s * 0.05) +
    `<circle cx="${f(x + 0.86 * s * k)}" cy="${f(y - 0.19 * s)}" r="${f(s * 0.055)}" fill="#c8372c"/>`
  );
}

/** Ezhou: Yellow Crane Tower on its crag, many-winged, high above the Yangzi. */
const yellowCrane: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back = sky(a, ['#7fb4cc', '#c8e0dc', '#fdf6dc'], 176);
    for (const [x, y, s] of [
      [70, 70, 1.2],
      [160, 104, 1],
      [330, 46, 1.1],
    ] as const)
      for (const [dx, dy, r] of [
        [-40, 4, 10],
        [-22, -2, 14],
        [0, -8, 18],
        [22, -2, 15],
        [42, 5, 10],
      ] as const)
        back += `<ellipse cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" rx="${f(r * s * 1.4)}" ry="${f(r * s * 0.8)}" fill="#ffffff" opacity="0.8"/>`;
    back += ridge(a, 172, '#9fb9b0', 12, 6) + waters(a, 174, B, '#b89a6a');
    // The crag with the city wall running off along it.
    back += a.p.shape(
      `M172 ${B}Q178 212 194 202Q198 186 220 180Q240 170 270 170H${R}V${B}Z`,
      '#8f8468',
      { line: 0.6 },
    );
    for (let i = 0; i < 14; i++)
      back += a.p.line(
        `M${f(196 + i * 15)} ${f(200 + rnd(a, 0, 16))}q${f(rnd(a, -6, 6))} 8 ${f(rnd(a, -4, 8))} 18`,
        '#5d5440',
        0.9,
        0.6,
      );
    back += thicket(a, 184, 232, 204, 13, '#6d8a4e') + thicket(a, 380, R, 186, 18, '#61814a');
    const [red, tile, brick] = ['#b23c28', '#5f7f74', '#a59a86'];
    const X = 292;
    let m =
      block(a, X, 190, 190, 20, 0, brick) +
      courses(a, 198, 386, 190, 20, 4, brick) +
      merlons(a, 198, 386, 170, 5, brick);
    m +=
      poly(
        a,
        [
          [222, 190],
          [362, 190],
          [354, 158],
          [230, 158],
        ],
        lighten(brick, 0.1),
      ) +
      courses(a, 226, 358, 190, 32, 7, brick) +
      block(a, X, 159, 130, 4, 0, '#ddd6c4');
    let rail = '';
    for (let i = 0; i <= 18; i++) rail += `M${f(230 + i * 6.9)} 155v-7`;
    m +=
      a.p.line(`${rail}M230 149H354`, '#f4eee0', 1.4) +
      steps(a, X, 190, 28, 35, 13, '#ddd6c4', 0.8);
    const wall = (y: number, w: number, h: number, n: number) =>
      front(a, X, y, w, h, n, { post: red, panel: '#84402c', wall: '#f0e2c4', beam: '#3f8a82' });
    /** A wide eave with sharply lifted corners, its porch gables turned three ways. */
    const wing = (y: number, w: number, h: number, g: number): string => {
      let o = eaves(a, X, y, w, h, tile, {
        curl: h * 0.72,
        ridge: 0.6,
        trim: '#b9cdb4',
        ends: false,
      });
      for (const s of [-1, 1]) {
        // Side porches seen edge-on: a small roof standing out beyond the wall.
        const x = X + s * w * 0.36;
        o +=
          block(a, x, y + 5, g * 0.52, 9, 0, '#84402c') +
          columns(a, x - g * 0.26, x + g * 0.26, y + 6, 10, 3, 2, red, false) +
          eaves(a, x + s * 3, y - 2, g * 1.1, h * 0.8, tile, {
            curl: h * 0.5,
            ridge: 0.42,
            trim: '#b9cdb4',
          });
      }
      return (
        o +
        block(a, X, y + 4, g * 0.8, 7, 0, '#f0e2c4') +
        gableEnd(a, X, y - 1, g * 1.5, g * 0.72, tile, {
          curl: 5,
          wall: '#f3e6c6',
          trim: '#d9c06a',
        })
      );
    };
    const balcony = (y: number, w: number): string => {
      let d = '';
      for (let i = 0; i <= 14; i++) d += `M${f(X + ((i / 14) * 2 - 1) * w * 0.5)} ${y}v-6`;
      return (
        block(a, X, y + 1.6, w + 3, 2.4, 0, '#8a5636') +
        a.p.line(`${d}M${f(X - w / 2)} ${y - 6}H${f(X + w / 2)}`, red, 1.1)
      );
    };
    m +=
      columns(a, X - 46, X + 46, 155, 24, 9, 3.2, red, false) +
      wall(155, 80, 26, 9) +
      wing(133, 128, 15, 30);
    m += wall(118, 62, 19, 7) + balcony(118, 74) + wing(101, 104, 13, 25);
    m += wall(88, 46, 15, 5) + balcony(88, 57);
    // The crossing roofs of the top.
    m +=
      longRoof(a, X, 75, 92, 28, tile, { curl: 9.5, ridge: 0.56, trim: '#b9cdb4' }) +
      gableEnd(a, X, 73, 50, 32, tile, { curl: 7, wall: '#f3e6c6', trim: '#d9c06a' });
    m += a.p.shape(`M${X - 3} 41q-3 -4 3 -11q6 7 3 11z`, '#e6b53e', { line: 0.45 });
    // Cranes, sails, a fisherman; pines below the terrace.
    let fr =
      crane(a, 104, 92, 27) + crane(a, 158, 56, 21) + crane(a, 52, 44, 17) + crane(a, 188, 118, 15);
    fr +=
      junk(a, 92, 192, 34, '#ead7a8') +
      junk(a, 38, 182, 18, '#d9b27a') +
      junk(a, 142, 218, 46, '#c9854a');
    fr += grove(a, [
      [214, 214, 40, 'pine'],
      [372, 208, 44, 'pine'],
      [396, 220, 50, 'pine'],
      [240, 224, 30, 'round'],
    ]);
    const life = folk(a, [
      [262, 156, 13, 0, { pose: 'raise', flip: true }],
      [276, 156, 12, 1, { flip: true }],
      [318, 156, 13, 3],
      [288, 184, 13, 5, { pose: 'staff' }],
    ]);
    return { back, main: m, front: fr, life, box: [206, 32, 380, 190], tear: [244, 34, 350, 188] };
  },
};

/** Yueyang: the lake tower on the city wall as the moon rises over Dongting. */
const yueyang: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back =
      sky(a, ['#3f6f86', '#8fb4b0', '#ecd9b0'], 150) + stars(a, 14, 60) + moon(a, 352, 60, 17);
    back +=
      clouds(a, 112, 4, '#dfe6d8', 0.5, 16) +
      a.p.shape('M286 151Q312 134 342 140Q366 130 398 151Z', '#6f8f8e', { line: false }) +
      waters(a, 149, B, '#7fa6a4');
    // The moon's path on the water.
    back += a.p.line(
      'M344 156h18M338 164h28M346 172h16M334 181h34M342 190h24M330 200h40M340 210h28M326 220h46',
      '#fdf6d8',
      1.8,
      0.75,
    );
    const [red, wall, brick, tile] = ['#8a3f2a', '#eee0c0', '#8f8a80', '#4c5860'];
    const X = 160;
    // The sheer wall and its bastion, seen from the lake.
    let m =
      poly(
        a,
        [
          [L, 206],
          [300, 206],
          [292, 160],
          [L, 160],
        ],
        darken(brick, 0.12),
      ) +
      courses(a, L, 294, 206, 46, 9, brick, 0.5) +
      merlons(a, L, 292, 160, 6, darken(brick, 0.12));
    m +=
      poly(
        a,
        [
          [72, 212],
          [248, 212],
          [240, 148],
          [80, 148],
        ],
        brick,
      ) +
      poly(
        a,
        [
          [248, 212],
          [262, 206],
          [252, 146],
          [240, 148],
        ],
        darken(brick, 0.34),
      );
    for (let r = 0; r < 11; r++) {
      let d = '';
      for (let k = 0; k < 14; k++)
        d += `M${f(76 + k * 12.4 + (r % 2 ? 6 : 0))} ${f(212 - r * 5.8)}v-5.8`;
      m += a.p.line(d, darken(brick, 0.45), 0.5, 0.5);
    }
    m +=
      courses(a, 74, 246, 212, 64, 10, brick, 0.6) +
      merlons(a, 80, 240, 148, 6.4, lighten(brick, 0.1));
    m += `<path d="${archPath(X, 212, 24, 32)}" fill="#a8a294" stroke="${INK}" stroke-width="0.5"/><path d="${archPath(X, 212, 17, 27)}" fill="#1f2a2e"/>`;
    // The tower: two storeys within open galleries, one deep roof crossed by a front gable.
    m += block(a, X, 146, 136, 4, 0, '#cfc6b0');
    m +=
      front(a, X, 142, 104, 27, 5, { post: red, wall, panel: '#5f3626', beam: red }) +
      glow(a, X, 130, 40, '#ffc66a', 0.45);
    m +=
      columns(a, X - 60, X + 60, 142, 25, 6, 3.6, red, false) +
      strokes(a, [[X - 62, 120, X + 62, 120]], red, 2.4, 1);
    m += eaves(a, X, 120, 156, 17, tile, { curl: 9, ridge: 0.68 });
    let rail = '';
    for (let i = 0; i <= 20; i++) rail += `M${f(X - 54 + i * 5.4)} 103v-7.4`;
    m +=
      front(a, X, 102, 86, 22, 5, { post: red, wall, panel: '#f3cf86', beam: red, door: false }) +
      strokes(
        a,
        Array.from(
          { length: 5 },
          (_, i) => [X - 34.4 + i * 17.2, 102, X - 34.4 + i * 17.2, 86] as const,
        ),
        '#5f3626',
        1,
        0.9,
      );
    m +=
      columns(a, X - 51, X + 51, 102, 22, 6, 3, red, false) +
      block(a, X, 104.4, 112, 2.6, 0, '#7a4a30') +
      a.p.line(`${rail}M${X - 54} 95.6H${X + 54}`, '#a4573a', 1.2);
    m += longRoof(a, X, 82, 144, 40, tile, { curl: 11, ridge: 0.54 });
    m +=
      front(a, X, 77, 30, 8, 3, { post: red, wall, panel: '#f3cf86', beam: red, door: false }) +
      gableEnd(a, X, 71, 56, 25, tile, { curl: 6, wall, trim: '#93a0a2' });
    // Side pavilions on the wall.
    m +=
      columns(a, 28, 52, 158, 15, 3, 2.6, red, false) +
      eaves(a, 40, 145, 42, 15, tile, { curl: 5, ridge: 0.2 });
    m +=
      columns(a, 262, 284, 158, 14, 3, 2.6, red, false) +
      eaves(a, 273, 146, 38, 14, tile, { curl: 5, ridge: 0.2 });
    // Boats coming home, a quay, reeds and yellowing willows.
    let fr =
      a.p.shape(`M${L} 216Q90 208 176 212Q246 212 270 224Q180 ${B} ${L} ${B}Z`, '#8d8a66', {
        line: 0.4,
      }) + steps(a, X, 220, 34, 9, 4, '#cfc6b0', 0.8);
    fr += willow(a, 48, 228, 56, '#b0a24a') + willow(a, 240, 226, 40, '#a89c4c');
    fr +=
      junk(a, 306, 178, 26, '#e6cfa0') +
      junk(a, 384, 166, 15, '#d9b98a', true) +
      junk(a, 338, 224, 50, '#c78a52', true) +
      junk(a, 276, 160, 10, '#f0dcb4');
    fr +=
      folk(a, [
        [118, 230, 25, 0, { pose: 'carry' }],
        [196, 230, 25, 2, { flip: true, pose: 'lantern' }],
        [140, 233, 25, 4, { head: 'black_cap' }],
      ]) +
      flock(
        a,
        [
          [262, 86, 5],
          [276, 80, 5],
          [290, 74, 5],
          [304, 80, 4],
          [318, 87, 4],
        ],
        '#33505a',
      );
    const life = folk(a, [
      [132, 102, 13, 5, { pose: 'raise' }],
      [190, 102, 13, 6],
    ]);
    return { back, main: m, front: fr, life, box: [80, 38, 252, 212], tear: [110, 42, 244, 150] };
  },
};

/** Yungang: giants of tan rock in their caves, and timber halls built against the cliff. */
const yungang: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back =
      sky(a, ['#c9a878', '#ecd09a', '#f8e6ba'], 80) +
      sunDisc(a, 40, 40, 10, '#fff0c0') +
      mist(a, 54, 40, '#e8c890', 0.6) +
      ridge(a, 62, '#cfae7c', 14, 4);
    back += ground(a, 190, '#cdb07c', 'sand');
    const [rock, deep, st] = ['#cf9f66', '#4e3220', '#dcb57e'];
    back += a.p.shape(
      `M${L} 70Q40 60 84 62Q140 52 196 58Q250 50 306 56Q360 50 ${R} 60V200Q300 208 200 202Q100 208 ${L} 200Z`,
      rock,
      { line: 0.6 },
    );
    // Level beds in the sandstone, and the worn grass above.
    for (let i = 0; i < 9; i++) {
      const y = 74 + i * 14;
      back += a.p.line(
        `M${L} ${f(y + rnd(a, -2, 2))}Q110 ${f(y - 5 + rnd(a, -2, 3))} 210 ${f(y + rnd(a, -2, 2))}T${R} ${f(y + rnd(a, -3, 3))}`,
        i % 2 ? darken(rock, 0.32) : lighten(rock, 0.3),
        i % 2 ? 1 : 1.6,
        0.5,
      );
    }
    back += a.p.line(
      `M${L} 70Q40 60 84 62Q140 52 196 58Q250 50 306 56Q360 50 ${R} 60`,
      '#a49a58',
      4,
    );
    let m = '';
    // Niches in their hundreds, each with its small figure.
    const free = (x: number, y: number) =>
      Math.abs(x - 122) > 47 &&
      !(x > 206 && x < 356) &&
      !(x < 66 && y > 92) &&
      !(x > 358 && y > 96);
    for (let i = 0; i < 90; i++) {
      const [x, y] = [
        18 + (i % 30) * 13.2 + rnd(a, -2, 2),
        84 + Math.floor(i / 30) * 17 + rnd(a, -3, 3),
      ];
      if (!free(x, y)) continue;
      m += `<path d="${archPath(x, y, 7.4, 11)}" fill="${deep}" stroke="${lighten(rock, 0.3)}" stroke-width="0.8"/><circle cx="${f(x)}" cy="${f(y - 6)}" r="1.2" fill="${st}"/><path d="M${f(x - 2.4)} ${f(y)}q0 -5 2.4 -5t2.4 5z" fill="${st}"/>`;
    }
    // The great open cave: a seated giant with a standing companion.
    m += a.p.shape('M76 202Q70 120 92 88Q122 62 152 88Q174 120 168 202Z', darken(rock, 0.42), {
      line: 0.7,
    });
    m += `<ellipse cx="122" cy="112" rx="34" ry="36" fill="${darken(rock, 0.2)}" stroke="${darken(rock, 0.5)}" stroke-width="0.8"/><ellipse cx="122" cy="112" rx="28" ry="30" fill="none" stroke="${lighten(rock, 0.1)}" stroke-width="1.2" stroke-dasharray="5 2.4"/>`;
    m += statue(a, 122, 199, 102, st, { hair: '#a87a4c' });
    for (const s of [-1, 1]) {
      const x = 122 + s * 42;
      m +=
        a.p.shape(
          `M${x - 7} 202Q${x - 8} 178 ${x - 6} 168Q${x} 163 ${x + 6} 168Q${x + 8} 178 ${x + 7} 202Z`,
          lighten(st, 0.06),
          { line: 0.5 },
        ) +
        `<ellipse cx="${x}" cy="159" rx="4.4" ry="5.6" fill="${lighten(st, 0.12)}" stroke="${INK}" stroke-width="0.45"/><circle cx="${x}" cy="152.6" r="2.4" fill="#a87a4c"/>` +
        a.p.line(
          `M${x - 3} 172q3 8 6 0M${x - 4} 182q4 6 8 0M${x - 4} 191q4 5 8 0`,
          darken(st, 0.4),
          0.5,
          0.8,
        );
    }
    // Two caves with door below and window above, a giant seen in each.
    for (const x of [40, 384]) {
      m +=
        `<path d="${archPath(x, 202, 50, 98)}" fill="${lighten(rock, 0.14)}" stroke="${INK}" stroke-width="0.5"/><path d="${archPath(x, 202, 43, 92)}" fill="${deep}"/>` +
        statue(a, x, 200, 49, darken(st, 0.12), { hair: '#7d5836' });
      m += a.p.line(`M${x - 17} 202h34`, lighten(rock, 0.2), 3);
    }
    // Timber fronts of four and three storeys against the rock.
    const frontage = (x: number, y0: number, w: number, n: number): string => {
      let o =
        block(a, x, y0, w + 16, 6, 0, '#c9bba0') + steps(a, x, y0 + 1, 16, 7, 4, '#ddd0b4', 0.9);
      let y = y0 - 6;
      for (let i = 0; i < n; i++) {
        const ww = w - i * 5;
        const h = 19 - i * 1.2;
        o += front(a, x, y, ww, h, 5, {
          panel: '#7f3e2a',
          wall: '#e6c890',
          beam: '#3f7a68',
          pw: 2.8,
        });
        y -= h;
        if (i < n - 1) {
          o +=
            eaves(a, x, y + 3, ww + 20, 9, TILE, {
              curl: 3.4,
              ridge: (ww - 2) / (ww + 20),
              ends: false,
            }) + strokes(a, [[x - ww / 2 + 1, y - 7, x + ww / 2 - 1, y - 7]], '#a83a28', 1.4, 1);
          y -= 6;
        } else o += longRoof(a, x, y + 3, ww + 26, 25, TILE, { curl: 6 });
      }
      return o;
    };
    m += frontage(320, 203, 58, 3) + frontage(246, 205, 66, 4);
    // The small river, thin poplars, pilgrims and a cart track in the dust.
    let fr =
      `<path d="M${L} 216Q90 208 180 217T330 215T${R} 219V230Q330 226 250 229T${L} 228Z" fill="#8fa89c" stroke="${INK}" stroke-width="0.35"/>` +
      a.p.line(`M30 220h30M110 222h40M220 222h36M300 221h40`, '#f6efd4', 0.9, 0.8);
    for (const [x, y, h] of [
      [74, 214, 60],
      [178, 214, 52],
      [354, 214, 58],
      [400, 216, 50],
    ] as const) {
      fr += a.p.line(`M${x} ${y}V${y - h * 0.9}`, '#7a603c', 1.8);
      for (let k = 0; k < 9; k++)
        fr += `<ellipse cx="${f(x + rnd(a, -4, 4))}" cy="${f(y - h * (0.36 + k * 0.075))}" rx="${f(5.4 - k * 0.4)}" ry="4.6" fill="${['#b5a848', '#cdb850', '#98944a'][k % 3]}"/>`;
    }
    fr +=
      folk(a, [
        [118, 214, 21, 0, { head: 'hair', cloth: '#a8653a' }],
        [134, 213, 20, 1, { pose: 'offer', flip: true }],
        [218, 214, 21, 2, { head: 'fur', pose: 'staff' }],
        [282, 213, 20, 3, { flip: true }],
        [150, 236, 25, 4, { head: 'conical', pose: 'carry' }],
        [262, 237, 25, 5, { head: 'fur', flip: true }],
      ]) + glow(a, 60, 210, 70, '#f6dca4', 0.4);
    return { back, main: m, front: fr, box: [20, 60, 400, 204], tear: [196, 70, 372, 190] };
  },
};

export const EAST_ASIA2_ART: Readonly<Record<string, MonumentArt>> = {
  luoyang_bridge: luoyangBridge,
  phoenix_hall: phoenixHall,
  porcelain_tower: porcelainTower,
  six_harmonies_pagoda: sixHarmonies,
  thang_long_citadel: thangLong,
  three_pagodas: threePagodas,
  todaiji,
  urasoe_castle: urasoe,
  western_xia_tombs: westernXia,
  wild_goose_pagoda: wildGoose,
  yellow_crane_tower: yellowCrane,
  yueyang_tower: yueyang,
  yungang_grottoes: yungang,
};
