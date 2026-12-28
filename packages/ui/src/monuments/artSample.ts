/** The first six monument pictures (the style sample of Phase 19). */
import type { MonumentArt } from './card.ts';
import {
  B,
  L,
  R,
  arcade,
  archPath,
  block,
  clouds,
  courses,
  cupola,
  darken,
  drum,
  eaves,
  f,
  folk,
  gableFront,
  gableRoof,
  glow,
  ground,
  grove,
  lighten,
  merlons,
  mist,
  moon,
  peaks,
  poly,
  reflect,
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
  columns,
  type Art,
  type Pt,
} from './kit.ts';

/** Pisa: the leaning bell tower, with the cathedral's marble apse and the baptistery behind. */
const leaningTower: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const marble = '#ece4d2';
    const back =
      sky(a, ['#5f8fc0', '#a9c9dc', '#f3e3bf'], 176) +
      sunDisc(a, 92, 96, 9) +
      clouds(a, 60, 4, '#fdf6e6', 0.8) +
      ridge(a, 172, '#9db3b4', 16, 5) +
      ridge(a, 178, '#87a183', 9, 7) +
      ground(a, 180, '#7fa04c') +
      way(a, 210, 184, 14, 178, 60, '#d9c79c');
    // The baptistery, far left.
    let far = drum(a, 74, 188, 30, 26, marble) + arcade(a, 74, 186, 52, 15, 7, { fill: '#8c8576' });
    far +=
      drum(a, 74, 160, 25, 12, marble, { k: 0.2 }) +
      arcade(a, 74, 160, 44, 9, 9, { fill: '#8c8576' });
    far += cupola(a, 74, 148, 23, 26, '#b8694a', 'half', { ribs: 5, finial: '#8a6a30' });
    // The cathedral: long nave, striped, with the oval dome.
    far +=
      block(a, 168, 190, 104, 36, 0, marble) + courses(a, 116, 220, 190, 36, 8, '#8f9aa0', 0.8);
    far += arcade(a, 168, 190, 100, 20, 10, { fill: '#9c9484', rim: '#b9ae98' });
    far += gableRoof(a, 168, 154, 108, 12, 6, '#8d9296', 'side');
    far +=
      block(a, 172, 144, 86, 14, 0, marble) +
      arcade(a, 172, 143, 82, 9, 12, { fill: '#857d6d' }) +
      gableRoof(a, 172, 130, 90, 10, 5, '#8d9296', 'side');
    far +=
      drum(a, 196, 124, 15, 9, marble, { k: 0.2 }) +
      cupola(a, 196, 115, 14.5, 19, '#8f9ea0', 'tall', { ribs: 4 });
    // The tower: eight storeys, leaning to the right.
    let t =
      drum(a, 0, 0, 25, 27, marble, { k: 0.2 }) +
      arcade(a, 0, -2, 45, 21, 7, { fill: '#b8ad98', rim: '#8c826e' });
    t += `<path d="${archPath(-3, 0, 7, 13)}" fill="#4a3426"/>`;
    for (let i = 0; i < 6; i++) {
      const y = -27 - i * 17.4;
      t += drum(a, 0, y, 20.5, 17.4, '#cbbfa8', { k: 0.2 });
      t += arcade(a, 0, y - 0.6, 47, 12.6, 11, { fill: '#6d5f50', gap: 0.28, rim: '#f7f0e0' });
      t += columns(a, -23.2, 23.2, y, 9.4, 12, 1.3, '#f4ecdc', false);
      t += drum(a, 0, y - 13.4, 24.6, 3.4, marble, { k: 0.2 });
    }
    t +=
      drum(a, 0, -131.4, 17.5, 21, marble, { k: 0.2 }) +
      arcade(a, 0, -132, 30, 15, 5, { fill: '#4b3d33', rim: '#f7f0e0' });
    t += drum(a, 0, -151.4, 18.8, 2.6, '#f2ead9', { k: 0.2 });
    t +=
      a.p.line('M0 -156v-13', '#6a5030', 0.9) +
      a.p.shape('M0 -169l12 3l-12 4z', '#a8352b', { line: 0.4 });
    const main =
      shadow(a, 300, 209, 46, 78) + `<g transform="translate(296 210) rotate(5.4)">${t}</g>`;
    const front =
      grove(a, [
        [26, 204, 46, 'cypress'],
        [38, 208, 38, 'cypress'],
        [388, 206, 40, 'round'],
        [366, 200, 30, 'round'],
      ]) +
      folk(a, [
        [150, 222, 25, 0, { pose: 'raise' }],
        [164, 226, 26, 1],
        [212, 216, 22, 3, { flip: true }],
        [246, 228, 27, 4, { pose: 'staff' }],
        [352, 224, 24, 2, { pose: 'raise', flip: true }],
        [118, 212, 20, 5],
      ]);
    return { back: back + far, main, front, box: [264, 44, 336, 212] };
  },
};

/** Giza: the Great Pyramid still in its white casing, at sunrise beyond the Nile's green edge. */
const greatPyramid: MonumentArt = {
  setting: 'egypt',
  draw: (a) => {
    const pyr = (
      x: number,
      y: number,
      w: number,
      h: number,
      col: string,
      joints: number,
    ): string => {
      const e = x + w * 0.13;
      let out = poly(
        a,
        [
          [x - w / 2, y],
          [e, y + w * 0.035],
          [x, y - h],
        ],
        col,
        { line: 0.5 },
      );
      out += poly(
        a,
        [
          [e, y + w * 0.035],
          [x + w / 2, y - w * 0.012],
          [x, y - h],
        ],
        darken(col, 0.42),
        { line: 0.5 },
      );
      const l: [number, number, number, number][] = [];
      const m: [number, number, number, number][] = [];
      for (let i = 1; i < joints; i++) {
        const t = i / joints;
        l.push([
          x - (w / 2) * (1 - t),
          y - h * t,
          x + (e - x) * (1 - t),
          y + w * 0.035 * (1 - t) - h * t,
        ]);
        m.push([
          x + (e - x) * (1 - t),
          y + w * 0.035 * (1 - t) - h * t,
          x + (w / 2) * (1 - t),
          y - w * 0.012 * (1 - t) - h * t,
        ]);
      }
      return out + strokes(a, l, darken(col, 0.4), 0.4, 0.34) + strokes(a, m, '#2c1d10', 0.4, 0.3);
    };
    const back =
      sky(a, ['#35568c', '#8f9ec0', '#f0b98a', '#fbe3ac'], 184) +
      sunDisc(a, 58, 150, 13, '#ffdf94') +
      clouds(a, 74, 4, '#fbd9b8', 0.6, 40) +
      ridge(a, 182, '#d9b07c', 9, 4) +
      pyr(364, 186, 92, 58, '#e3c48f', 14) +
      pyr(74, 186, 58, 36, '#dcb981', 10) +
      ground(a, 184, '#dcb476', 'sand');
    let main = shadow(a, 222, 192, 200, 120, 0.2) + pyr(214, 190, 268, 150, '#f6ecd0', 40);
    // The bright cap and the glint of polished stone.
    main += poly(
      a,
      [
        [214, 40],
        [206.5, 48.5],
        [216, 49.6],
        [221.5, 48],
      ],
      '#f3cf6a',
      { line: 0.4 },
    );
    const life = glow(a, 208, 50, 46, '#fff2c0', 0.55);
    main += `<path d="M213 44L128 184l26 3z" fill="#fffdf0" opacity="0.34"/>`;
    // Low tombs at its foot.
    for (const [x, w] of [
      [96, 22],
      [126, 18],
      [318, 24],
      [346, 18],
    ] as const)
      main += block(a, x, 199, w, 7, 6, '#e2c391');
    const front =
      waters(a, 219, 240, '#3f7f92', 60) +
      thicket(a, L, 128, 220, 11, '#4f7a3a') +
      thicket(a, 330, R, 221, 12, '#4f7a3a') +
      grove(a, [
        [34, 222, 62, 'palm'],
        [54, 224, 48, 'palm'],
        [376, 224, 66, 'palm'],
        [396, 222, 50, 'palm'],
        [350, 224, 42, 'palm'],
      ]) +
      folk(a, [
        [190, 212, 17, 0],
        [201, 213, 18, 1],
        [212, 212, 17, 2],
        [262, 214, 19, 3, { pose: 'staff', flip: true }],
      ]) +
      camelTrain(a, 232, 213);
    return {
      back,
      main,
      front,
      life,
      ramp: true,
      box: [80, 40, 350, 196],
      tear: [150, 40, 300, 150],
    };
  },
};

/** Two loaded camels. */
function camelTrain(a: Art, x: number, y: number): string {
  let out = '';
  for (const [dx, col] of [
    [0, '#b98a54'],
    [44, '#a87846'],
  ] as const) {
    const X = x + dx + 8;
    out += a.p.shape(
      `M${f(X)} ${f(y)}l1 -9q-2 -5 3 -6q4 -7 8 -1q5 -1 8 1l4 -6q0 -4 3 -4l4 1.4l-1 2.2l-3 0l-3 8q-1 4 -4 4l1 9.4h-1.6l-2 -9h-9l-1.4 9h-1.6l0 -9l-2.4 9z`,
      col,
      { line: 0.45 },
    );
    out += a.p.shape(`M${f(X + 4)} ${f(y - 14)}h8l1 5h-10z`, '#a8352b', { line: 0.4 });
  }
  return out;
}

/** Lalibela: Beta Giyorgis, the cross cut down into the red rock, seen from the edge of its pit. */
const lalibela: MonumentArt = {
  setting: 'nubia',
  draw: (a) => {
    const rock = '#b8674a';
    let back = sky(a, ['#6f9cc6', '#cfdcd8', '#f2dcb4'], 78);
    back += clouds(a, 34, 4, '#fff7e8', 0.8, 20);
    back += peaks(a, 82, '#8fa0a4', [
      [70, 38, 70],
      [176, 26, 80],
      [300, 42, 84],
      [392, 28, 60],
    ]);
    back += ridge(a, 80, '#7f9a68', 10, 6) + ground(a, 86, '#c4835a', 'stone');
    back += thicket(a, L, 74, 92, 9, '#5f7f43') + thicket(a, 336, R, 93, 10, '#5f7f43');
    // The pit: near rim open to the viewer, its inner walls and floor.
    const rim: Pt[] = [
      [92, 112],
      [330, 108],
      [396, 214],
      [34, 220],
    ];
    const floor: Pt[] = [
      [126, 186],
      [304, 183],
      [330, 226],
      [98, 230],
    ];
    back += poly(a, rim, darken(rock, 0.5), { line: 0.8 });
    back +=
      poly(a, [rim[0]!, rim[1]!, floor[1]!, floor[0]!], darken(rock, 0.2)) +
      poly(a, [rim[0]!, floor[0]!, floor[3]!, rim[3]!], darken(rock, 0.44)) +
      poly(a, [rim[1]!, rim[2]!, floor[2]!, floor[1]!], lighten(rock, 0.06));
    const cuts: [number, number, number, number][] = [];
    for (let i = 0; i < 9; i++) {
      const t = (i + 1) / 10;
      cuts.push([92 + 34 * t, 112 + 74 * t, 330 - 26 * t, 108 + 75 * t]);
      cuts.push([330 + (396 - 330) * t, 108 + 106 * t, 304 + 26 * t, 183 + 43 * t]);
    }
    back += strokes(a, cuts, darken(rock, 0.5), 0.45, 0.5);
    back += poly(a, floor, '#c98d66');
    for (const [x, y] of [
      [108, 168],
      [366, 178],
    ] as const)
      back += `<path d="${archPath(x, y, 7, 10)}" fill="#2c150d"/>`;
    // The church: an equal-armed cross, three storeys, seen a little from above.
    const [cx, cy] = [212, 128];
    const h = 66;
    const P = (u: number, v: number): Pt => [cx + u * 46 + v * -20, cy + u * 5 + v * 19];
    const k = 0.4;
    const plan: [number, number][] = [
      [-k, -1],
      [k, -1],
      [k, -k],
      [1, -k],
      [1, k],
      [k, k],
      [k, 1],
      [-k, 1],
      [-k, k],
      [-1, k],
      [-1, -k],
      [-k, -k],
    ];
    const down = (p: Pt, d: number): Pt => [p[0], p[1] + d];
    let main = `<path d="M110 214L330 206L322 222L120 228Z" fill="#1c0d06" opacity="0.3"/>`;
    // Steps of the plinth.
    for (const [g, hh] of [
      [1.24, h + 5],
      [1.12, h],
    ] as const) {
      const ring = plan.map(([u, v]) => P(u * g, v * g));
      const faces: [number, number][] = [
        [5, 6],
        [6, 7],
        [3, 4],
        [4, 5],
        [8, 9],
        [9, 10],
        [7, 8],
      ];
      for (const [i, j] of faces)
        main += poly(
          a,
          [
            down(ring[i]!, hh - 3),
            down(ring[j]!, hh - 3),
            down(ring[j]!, hh + 3),
            down(ring[i]!, hh + 3),
          ],
          lighten(rock, 0.05),
          { line: 0.4 },
        );
      main += poly(
        a,
        ring.map((p) => down(p, hh - 3)),
        lighten(rock, 0.2),
        { line: 0.4 },
      );
    }
    const ring = plan.map(([u, v]) => P(u, v));
    const wall = (i: number, j: number, col: string, wins: number) => {
      const [p, q] = [ring[i]!, ring[j]!];
      let out = poly(a, [p, q, down(q, h), down(p, h)], col, { line: 0.55 });
      const bands: [number, number, number, number][] = [0.33, 0.36, 0.66, 0.69].map((t) => [
        p[0],
        p[1] + h * t,
        q[0],
        q[1] + h * t,
      ]);
      out += strokes(a, bands, darken(col, 0.5), 0.7, 0.8);
      for (let w = 0; w < wins; w++) {
        const t = (w + 0.5) / wins;
        const x = p[0] + (q[0] - p[0]) * t;
        const y = p[1] + (q[1] - p[1]) * t;
        const ww = Math.min(6.4, (Math.abs(q[0] - p[0]) / wins) * 0.42);
        if (ww < 2) continue;
        out += `<path d="${archPath(x, y + h * 0.27, ww, h * 0.17, 'ogee')}${archPath(x, y + h * 0.6, ww, h * 0.15, 'flat')}" fill="#2a120b"/>`;
        out += a.p.line(
          archPath(x, y + h * 0.27, ww + 2.4, h * 0.2, 'ogee'),
          lighten(col, 0.32),
          0.6,
        );
      }
      return out;
    };
    const [front, side] = [lighten(rock, 0.17), darken(rock, 0.34)];
    main +=
      wall(9, 10, side, 0) +
      wall(11, 10, side, 0) +
      wall(8, 9, front, 2) +
      wall(4, 5, front, 2) +
      wall(3, 4, side, 1) +
      wall(5, 6, side, 1) +
      wall(7, 8, side, 1) +
      wall(6, 7, front, 2);
    main += poly(a, ring, lighten(rock, 0.38), { line: 0.8 });
    for (const g of [0.82, 0.62, 0.42])
      main += poly(
        a,
        plan.map(([u, v]) => P(u * g, v * g)),
        g === 0.62 ? '#d98f6c' : '#eab592',
        { line: 0.7 },
      );
    const door = down(P(0, 1), h);
    main +=
      `<path d="${archPath(door[0], door[1] + 1, 9, 17, 'flat')}" fill="#1f0d07"/>` +
      steps(a, door[0], door[1] + 11, 20, 10, 5, '#d29a76', 0.6);
    const white = '#f3ecdc';
    const front2 =
      folk(a, [
        [148, 215, 21, 0, { cloth: white, trim: white, head: 'wrap', pose: 'staff' }],
        [160, 220, 22, 1, { cloth: white, trim: white, head: 'veil', pose: 'bow' }],
        [268, 214, 21, 2, { cloth: white, trim: white, head: 'wrap', pose: 'book', flip: true }],
        [
          282,
          219,
          22,
          3,
          { cloth: '#e8d9a4', trim: '#a8352b', head: 'wrap', pose: 'staff', flip: true },
        ],
        [66, 100, 15, 0, { cloth: white, trim: white, head: 'wrap' }],
        [76, 102, 15, 1, { cloth: white, trim: white, head: 'veil' }],
        [346, 101, 15, 2, { cloth: white, trim: white, head: 'wrap', pose: 'raise' }],
      ]) +
      grove(a, [
        [26, 118, 40, 'cypress'],
        [396, 116, 44, 'cypress'],
        [380, 112, 30, 'cypress'],
      ]) +
      mist(a, 86, 16, '#fff3dc', 0.35);
    return { back, main, front: front2, box: [146, 104, 282, 216] };
  },
};

/** Angkor Wat at dawn, its five lotus towers doubled in the moat. */
const angkorWat: MonumentArt = {
  setting: 'khmer',
  draw: (a) => {
    const hz = 172;
    const back =
      sky(a, ['#3b3a6b', '#a4567a', '#ee9560', '#fbd68c'], hz) +
      sunDisc(a, 262, 150, 12, '#ffe09a') +
      clouds(a, 62, 5, '#f2a184', 0.55, 40) +
      ridge(a, hz - 2, '#6d5a68', 6, 8) +
      thicket(a, L, R, hz, 14, '#3f5a3c') +
      ground(a, hz - 1, '#6f8a45');
    const stone = '#b79e78';
    const bud = (x: number, y: number, r: number, h: number): string => {
      // A lotus bud of nine crowned tiers.
      let out = '';
      const n = 9;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const w = r * Math.sqrt(1 - t ** 2.1);
        const w2 = r * Math.sqrt(Math.max(0.01, 1 - ((i + 1) / n) ** 2.1));
        const [y0, y1] = [y - h * t, y - (h * (i + 1)) / n];
        out += poly(
          a,
          [
            [x - w, y0],
            [x + w, y0],
            [x + w2 * 0.96, y1],
            [x - w2 * 0.96, y1],
          ],
          mixStone(t),
          { line: 0.4 },
        );
        let teeth = '';
        const m = Math.max(3, 7 - Math.floor(i / 2));
        for (let j = 0; j < m; j++)
          teeth += `M${f(x - w + (2 * w * (j + 0.12)) / m)} ${f(y0 - h * 0.02)}l${f((w * 0.76) / m)} ${f(-h * 0.085)}l${f((w * 0.76) / m)} ${f(h * 0.085)}z`;
        out += a.p.shape(teeth, lighten(stone, 0.2 - t * 0.1), { line: 0.3 });
      }
      out += `<path d="M${f(x + r * 0.2)} ${f(y)}L${f(x + r)} ${f(y)}Q${f(x + r * 0.96)} ${f(y - h * 0.62)} ${f(x + 0.6)} ${f(y - h)}Q${f(x + r * 0.5)} ${f(y - h * 0.5)} ${f(x + r * 0.2)} ${f(y)}Z" fill="#2b1a1c" opacity="0.36"/>`;
      return out + a.p.line(`M${f(x)} ${f(y - h)}v-7`, '#d9b45c', 1.1);
    };
    const mixStone = (t: number) => (t < 0.5 ? stone : lighten(stone, 0.08));
    const gallery = (y: number, w: number, h: number, n: number, roof = 6): string =>
      block(a, 210, y, w, h, 0, darken(stone, 0.06)) +
      `<rect x="${f(210 - w / 2 + 2)}" y="${f(y - h + 2)}" width="${f(w - 4)}" height="${f(h - 3)}" fill="#3a2a26"/>` +
      columns(
        a,
        210 - w / 2 + 3,
        210 + w / 2 - 3,
        y - 1,
        h - 3,
        n,
        2,
        lighten(stone, 0.12),
        false,
      ) +
      a.p.shape(
        `M${f(210 - w / 2 - 3)} ${f(y - h)}Q${f(210 - w / 2)} ${f(y - h - roof)} ${f(210 - w / 2 + 6)} ${f(y - h - roof)}H${f(210 + w / 2 - 6)}Q${f(210 + w / 2)} ${f(y - h - roof)} ${f(210 + w / 2 + 3)} ${f(y - h)}Z`,
        '#94806a',
      ) +
      strokes(
        a,
        [[210 - w / 2, y - h - roof * 0.5, 210 + w / 2, y - h - roof * 0.5]],
        '#4b3a30',
        0.5,
      );
    const gate = (x: number, y: number, s: number) =>
      block(a, x, y, 16 * s, 15 * s, 0, stone) +
      `<path d="${archPath(x, y, 5 * s, 11 * s, 'flat')}" fill="#22120f"/>` +
      poly(
        a,
        [
          [x - 9 * s, y - 15 * s],
          [x + 9 * s, y - 15 * s],
          [x + 5 * s, y - 20 * s],
          [x, y - 26 * s],
          [x - 5 * s, y - 20 * s],
        ],
        lighten(stone, 0.1),
      );
    let temple = bud(166, 118, 12, 48) + bud(254, 118, 12, 48);
    temple += steps(a, 210, 142, 134, 26, 9, stone, 0.84) + gallery(117, 104, 11, 27, 5);
    temple +=
      bud(210, 108, 18, 76) + gate(210, 119, 0.9) + bud(150, 122, 13, 52) + bud(270, 122, 13, 52);
    temple += steps(a, 210, 143, 16, 26, 11, lighten(stone, 0.18), 0.7);
    temple +=
      gallery(153, 214, 12, 52) +
      block(a, 210, 157, 222, 4, 0, '#8a6a52') +
      gate(210, 156, 1) +
      gate(108, 156, 0.7) +
      gate(312, 156, 0.7);
    temple +=
      gallery(169, 316, 11, 74, 5) +
      gate(210, 171, 1.15) +
      gate(62, 170, 0.75) +
      gate(358, 170, 0.75) +
      block(a, 210, 173, 330, 4, 0, '#8a6a52');
    const moat = waters(a, 178, B, '#8a5a6a');
    const main = moat + reflect(temple, 176, 0.4) + mist(a, 182, 14, '#ffd9a8', 0.4) + temple;
    // The causeway runs towards the viewer.
    let front =
      poly(
        a,
        [
          [204, 174],
          [216, 174],
          [258, B],
          [162, B],
        ],
        '#c3a47c',
      ) +
      strokes(
        a,
        [
          [204, 174, 162, B],
          [216, 174, 258, B],
        ],
        '#5a4030',
        1.4,
        0.9,
      );
    for (let i = 1; i < 7; i++) {
      const t = (i / 7) ** 1.5;
      front += strokes(
        a,
        [[204 - 42 * t, 174 + 65 * t, 216 + 42 * t, 174 + 65 * t]],
        '#6a4f3a',
        0.6,
        0.6,
      );
    }
    front += naga(a, 158, 232, -1) + naga(a, 262, 232, 1);
    front +=
      lotus(a, 60, 214) +
      lotus(a, 96, 226) +
      lotus(a, 330, 218) +
      lotus(a, 368, 230) +
      lotus(a, 304, 232);
    front += folk(a, [
      [205, 208, 17, 0, { cloth: '#dc8a2c', trim: '#dc8a2c', head: 'hair', pose: 'bow' }],
      [214, 210, 17, 1, { cloth: '#dc8a2c', trim: '#dc8a2c', head: 'hair' }],
      [196, 226, 23, 2, { cloth: '#dc8a2c', trim: '#dc8a2c', head: 'hair', pose: 'offer' }],
      [222, 229, 24, 3, { pose: 'offer', flip: true }],
    ]);
    front += grove(a, [
      [28, 184, 70, 'palm'],
      [46, 182, 54, 'palm'],
      [392, 184, 74, 'palm'],
      [374, 182, 50, 'palm'],
    ]);
    return { back: back + moat, main, front, box: [44, 32, 376, 174], tear: [204, 44, 306, 158] };
  },
};

/** The many-headed serpent that ends a Khmer balustrade. */
function naga(a: Art, x: number, y: number, dir: 1 | -1): string {
  const c = '#b2946c';
  let out = a.p.shape(
    `M${f(x - 5)} ${f(y + 8)}V${f(y - 6)}Q${f(x)} ${f(y - 12)} ${f(x + 5)} ${f(y - 6)}V${f(y + 8)}Z`,
    c,
  );
  let fan = `M${f(x - 5)} ${f(y - 5)}`;
  for (let i = 0; i < 5; i++) {
    const an = Math.PI * (1 - i / 4);
    fan += `Q${f(x + Math.cos(an + 0.2) * 15)} ${f(y - 9 - Math.sin(an + 0.2) * 15)} ${f(x + Math.cos(an) * 10)} ${f(y - 9 - Math.sin(an) * 14)}`;
  }
  out += a.p.shape(`${fan}L${f(x + 5)} ${f(y - 5)}Z`, lighten(c, 0.1));
  void dir;
  return out + `<circle cx="${f(x)}" cy="${f(y - 13)}" r="2.4" fill="#6a5038"/>`;
}

function lotus(a: Art, x: number, y: number): string {
  return (
    `<ellipse cx="${x - 7}" cy="${y + 2}" rx="8" ry="2.4" fill="#4f7a4a"/><ellipse cx="${x + 8}" cy="${y + 3}" rx="7" ry="2.1" fill="#446b40"/>` +
    a.p.shape(
      `M${x} ${y + 1}q-6 -2 -6 -6q3 0 4 2q-1 -5 2 -8q3 3 2 8q1 -2 4 -2q0 4 -6 6z`,
      '#e79ab0',
      { line: 0.4 },
    )
  );
}

/** Beijing: the Hall of Supreme Harmony on its three marble terraces, in fresh snow-bright light. */
const forbiddenCity: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const [gold, red, marble] = ['#e2a52c', '#a5281f', '#f1ece0'];
    let back = sky(a, ['#3f78ae', '#9cc4d8', '#f4e8cc'], 128);
    back +=
      clouds(a, 46, 5, '#ffffff', 0.85, 34) +
      ridge(a, 128, '#8ea6b0', 18, 6) +
      ridge(a, 134, '#7c9689', 8, 8);
    // Roofs beyond roofs.
    for (let i = 0; i < 9; i++)
      back += eaves(a, 28 + i * 46, 142 - (i % 2) * 5, 40, 8, darken(gold, 0.12), { curl: 2.4 });
    back +=
      block(a, 210, 158, 420, 14, 0, '#b4372b') +
      eaves(a, 210, 145, 420, 5, gold, { curl: 0, ridge: 1, ends: false });
    back += ground(a, 156, '#c9bda6', 'none');
    const flags: [number, number, number, number][] = [];
    for (let i = 0; i < 9; i++) flags.push([L, 176 + i ** 1.6 * 2.1, R, 176 + i ** 1.6 * 2.1]);
    for (let i = -9; i <= 9; i++) flags.push([210 + i * 24, 172, 210 + i * 52, B]);
    back += strokes(a, flags, '#8f826c', 0.5, 0.5);
    // Side pavilions.
    const pavilion = (x: number, s: number): string => {
      let o = block(a, x, 170, 40 * s, 14, 0, '#c8bfae') + block(a, x, 157, 34 * s, 15, 0, red);
      o +=
        columns(a, x - 16 * s, x + 16 * s, 157, 14, 6, 2, '#c23a2c', false) +
        eaves(a, x, 143, 48 * s, 9, gold) +
        block(a, x, 135, 24 * s, 7, 0, red);
      return o + eaves(a, x, 128, 36 * s, 11, gold);
    };
    back += pavilion(52, 1) + pavilion(368, 1);
    let m = '';
    // Three marble terraces with balusters.
    [
      [196, 270],
      [184, 240],
      [172, 210],
    ].forEach(([y, w], i) => {
      m +=
        block(a, 210, y!, w!, 12, 0, marble) +
        strokes(a, [[210 - w! / 2, y! - 4, 210 + w! / 2, y! - 4]], '#a99f8c', 0.6, 0.8);
      let rail = '';
      const n = Math.round(w! / 6);
      for (let j = 0; j <= n; j++) rail += `M${f(210 - w! / 2 + (w! * j) / n)} ${f(y! - 12)}v-5`;
      m +=
        a.p.line(rail, '#8d8472', 1.6) +
        a.p.line(rail, '#fffaf0', 0.9) +
        a.p.line(`M${f(210 - w! / 2)} ${f(y! - 15)}H${f(210 + w! / 2)}`, '#e4dccb', 0.9);
      void i;
    });
    for (const dx of [-44, 0, 44])
      m += steps(a, 210 + dx, 197, dx ? 20 : 34, 37, 15, dx ? marble : '#fbf7ec', 0.9);
    m +=
      poly(
        a,
        [
          [205, 197],
          [215, 197],
          [214.4, 160],
          [205.6, 160],
        ],
        '#ddd3bd',
        { line: 0.4 },
      ) +
      strokes(
        a,
        [
          [207, 194, 213, 188],
          [213, 184, 207, 178],
          [207, 174, 213, 168],
        ],
        '#a39780',
        0.8,
        0.9,
      );
    // The hall: eleven bays, two roofs.
    m += block(a, 210, 160, 176, 30, 0, darken(red, 0.24));
    m += `<g>${Array.from({ length: 11 }, (_, i) => {
      const x = 210 - 80 + i * 16;
      return `<rect x="${f(x - 5.6)}" y="137" width="11.2" height="22" fill="${i === 5 ? '#3b1410' : '#7c2a1c'}" stroke="#d9a441" stroke-width="0.6"/><path d="M${f(x - 5.6)} 143h11.2M${f(x)} 137v22" stroke="#d9a441" stroke-width="0.5"/>`;
    }).join('')}</g>`;
    m += columns(a, 122, 298, 160, 26, 12, 3.4, '#c8392b', false);
    const bracket = (y: number, w: number) =>
      `<rect x="${f(210 - w / 2)}" y="${y - 5}" width="${w}" height="5" fill="#2f6f86"/>` +
      a.p.line(
        Array.from(
          { length: Math.round(w / 5) },
          (_, i) => `M${f(210 - w / 2 + 2.5 + i * 5)} ${y}v-4`,
        ).join(''),
        '#e6c050',
        1.4,
      );
    m +=
      bracket(134, 178) + eaves(a, 210, 131, 212, 17, gold, { curl: 6, ridge: 0.78, ends: false });
    m +=
      block(a, 210, 115, 158, 9, 0, red) +
      bracket(111, 156) +
      eaves(a, 210, 107, 190, 34, gold, { curl: 7, ridge: 0.6, trim: '#f3cf62' });
    m += `<rect x="201" y="108.5" width="18" height="8" fill="#24407a" stroke="#e6c050" stroke-width="1"/>`;
    // Bronze cauldrons and incense.
    let front = '';
    for (const x of [112, 308]) {
      front += drum(a, x, 214, 6, 7, '#8a6a34', { rxTop: 7.4 });
      front += `<path d="M${x} 205q-5 -9 1 -16q5 -8 -1 -17" stroke="#efe8dc" stroke-width="2.4" fill="none" opacity="0.6" stroke-linecap="round"/>`;
    }
    const robe = ['#a8352b', '#2f4f9a', '#3f6b3a'];
    const court: Parameters<typeof folk>[1][number][] = [];
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1])
        court.push([
          210 + s * (34 + i * 15),
          222 + (i % 2) * 5,
          22,
          i,
          { cloth: robe[i % 3]!, trim: '#e2b84a', head: 'black_cap', pose: 'bow', flip: s > 0 },
        ]);
    front += folk(a, [
      ...court,
      [210, 219, 20, 0, { cloth: '#e2a52c', trim: '#a8352b', head: 'black_cap' }],
    ]);
    return { back, main: m, front, box: [75, 70, 345, 197] };
  },
};

/** Nan Madol: walls of basalt logs rising from the lagoon, by moonrise. */
const nanMadol: MonumentArt = {
  setting: 'polynesia',
  draw: (a) => {
    const stone = '#5f666e';
    let back = sky(a, ['#1d2a55', '#4c5f92', '#c98a8a', '#f2c08a'], 140);
    back += stars(a, 46, 70) + moon(a, 330, 52, 13) + clouds(a, 104, 4, '#e3a596', 0.5, 20);
    back +=
      peaks(a, 142, '#4e6a6c', [
        [88, 62, 96],
        [170, 40, 70],
        [24, 34, 50],
      ]) + ridge(a, 142, '#3f6353', 10, 5);
    back += thicket(a, L, R, 144, 11, '#2f5540') + waters(a, 142, B, '#2f8088', 330);
    // One wall of crossed basalt columns: long stones along it, ends of the stones across it.
    const logWall = (
      x0: number,
      x1: number,
      y: number,
      h: number,
      rise: number,
      seed = 0,
    ): string => {
      let out = poly(
        a,
        [
          [x0, y],
          [x1, y],
          [x1 + 1, y - h - rise],
          [x1 - (x1 - x0) * 0.16, y - h],
          [x0 + (x1 - x0) * 0.16, y - h],
          [x0 - 1, y - h - rise],
        ],
        darken(stone, 0.45),
      );
      const rows = Math.max(4, Math.round(h / 4.6));
      const hh = h / rows;
      const extra = Math.round(rise / hh);
      for (let i = 0; i < rows + extra; i++) {
        const yy = y - i * hh;
        const spans: [number, number][] =
          i < rows
            ? [[x0, x1]]
            : [
                [x0 - 1, x0 + (x1 - x0) * (0.17 - 0.045 * (i - rows))],
                [x1 - (x1 - x0) * (0.17 - 0.045 * (i - rows)), x1 + 1],
              ];
        for (const [s, e] of spans) {
          if (i % 2 === 0) {
            const n = Math.max(1, Math.round((e - s) / 34));
            let x = s;
            for (let j = 0; j < n; j++) {
              const w = j === n - 1 ? e - x : ((e - s) / n) * rnd(a, 0.86, 1.14);
              out += a.p.shape(
                `M${f(x + 0.6)} ${f(yy)}l-0.6 ${f(-hh * 0.5)}l0.8 ${f(-hh * 0.46)}H${f(x + w - 0.8)}l0.8 ${f(hh * 0.46)}l-0.7 ${f(hh * 0.5)}Z`,
                lighten(stone, rnd(a, 0, 0.26)),
                { line: 0.4 },
              );
              x += w;
            }
          } else {
            const n = Math.max(2, Math.round((e - s) / (hh * 1.25)));
            let ends = '';
            for (let j = 0; j < n; j++) {
              const cx = s + ((e - s) * (j + 0.5)) / n;
              const r = hh * 0.52;
              ends += `M${f(cx - r)} ${f(yy - hh * 0.5)}l${f(r * 0.5)} ${f(-r * 0.86)}h${f(r)}l${f(r * 0.5)} ${f(r * 0.86)}l${f(-r * 0.5)} ${f(r * 0.86)}h${f(-r)}z`;
            }
            out += a.p.shape(ends, (i + seed) % 4 === 1 ? '#7c828a' : '#6d747d', { line: 0.4 });
          }
        }
      }
      return out;
    };
    const islet = (x: number, y: number, w: number, h: number): string =>
      `<ellipse cx="${x}" cy="${y + 1.5}" rx="${w / 2 + 8}" ry="4" fill="#e6d8b0" opacity="0.5"/>` +
      logWall(x - w / 2, x + w / 2, y, h, 0);
    const house = (x: number, y: number, s: number): string =>
      columns(a, x - 11 * s, x + 11 * s, y, 7 * s, 4, 1.6 * s, '#8a5f36', false) +
      a.p.shape(
        `M${f(x - 18 * s)} ${f(y - 6 * s)}L${f(x - 13 * s)} ${f(y - 22 * s)}Q${f(x)} ${f(y - 18 * s)} ${f(x + 13 * s)} ${f(y - 22 * s)}L${f(x + 18 * s)} ${f(y - 6 * s)}Q${f(x)} ${f(y - 3 * s)} ${f(x - 18 * s)} ${f(y - 6 * s)}Z`,
        '#b18a4c',
      ) +
      strokes(
        a,
        Array.from(
          { length: 9 },
          (_, i) => [x + (i - 4) * 3 * s, y - 19 * s, x + (i - 4) * 4 * s, y - 5 * s] as const,
        ),
        '#6a4a24',
        0.4,
        0.7,
      );
    back +=
      islet(66, 168, 78, 9) +
      house(56, 160, 0.8) +
      grove(a, [
        [88, 160, 42, 'palm'],
        [32, 161, 34, 'palm'],
      ]);
    back += islet(376, 166, 70, 8) + house(372, 158, 0.75) + grove(a, [[394, 158, 40, 'palm']]);
    // The royal tomb: outer walls with upswept corners, the inner wall behind.
    let m = `<ellipse cx="216" cy="203" rx="132" ry="7" fill="#e6d8b0" opacity="0.45"/>`;
    m += logWall(160, 272, 172, 40, 12, 1);
    m += islet(216, 204, 236, 14);
    m += logWall(106, 190, 190, 46, 18) + logWall(242, 326, 190, 46, 18, 2);
    m +=
      poly(
        a,
        [
          [190, 190],
          [242, 190],
          [238, 184],
          [194, 184],
        ],
        '#c9b68a',
      ) +
      logWall(200, 232, 184, 20, 0, 1) +
      `<path d="${archPath(216, 184, 13, 13, 'flat')}" fill="#14181f"/>`;
    m +=
      a.p.shape('M206 170.6l1 -3.4h18l1 3.4z', '#8b929b') + glow(a, 216, 178, 20, '#ffb45a', 0.75);
    m += steps(a, 216, 205, 40, 15, 5, '#8b929b', 0.86);
    // Canoes in the canal and torches.
    const canoe = (x: number, y: number, s: number, flip = 1): string =>
      `<ellipse cx="${x}" cy="${y + 2}" rx="${26 * s}" ry="2.4" fill="#0f2a34" opacity="0.45"/>` +
      a.p.line(
        `M${f(x - 12 * s)} ${f(y - 2)}l${f(-3 * flip)} ${f(7 * s)}M${f(x + 10 * s)} ${f(y - 2)}l${f(-3 * flip)} ${f(7 * s)}M${f(x - 19 * s)} ${f(y + 6 * s)}h${f(32 * s)}`,
        '#8a5f36',
        1.4,
      ) +
      a.p.shape(
        `M${f(x - 28 * s)} ${f(y - 7 * s)}Q${f(x - 20 * s)} ${f(y)} ${f(x)} ${f(y)}Q${f(x + 20 * s)} ${f(y)} ${f(x + 28 * s)} ${f(y - 7 * s)}Q${f(x + 22 * s)} ${f(y + 4 * s)} ${f(x)} ${f(y + 4 * s)}Q${f(x - 22 * s)} ${f(y + 4 * s)} ${f(x - 28 * s)} ${f(y - 7 * s)}Z`,
        '#6e4326',
      );
    const torch = (x: number, y: number): string =>
      a.p.line(`M${x} ${y}v-13`, '#5a3a20', 1.2) +
      glow(a, x, y - 15, 15, '#ffb45a', 0.9) +
      a.p.shape(`M${x - 1.8} ${y - 13}q-1.4 -4 1.8 -7q3.2 3 1.8 7z`, '#ffcf6a', { line: 0.3 });
    const life =
      torch(192, 189) +
      torch(240, 189) +
      folk(a, [
        [205, 191, 16, 0, { pose: 'staff' }],
        [227, 191, 16, 1, { flip: true, pose: 'offer' }],
      ]);
    const front =
      folk(a, [
        [96, 222, 20, 2, { pose: 'sit' }],
        [112, 222, 20, 3, { pose: 'sit' }],
      ]) +
      canoe(104, 222, 1.05) +
      folk(a, [
        [312, 226, 22, 1, { pose: 'sit', flip: true }],
        [330, 226, 22, 0, { pose: 'sit', flip: true }],
      ]) +
      canoe(320, 226, 1.15, -1) +
      grove(a, [
        [352, 192, 74, 'palm'],
        [338, 194, 52, 'palm'],
        [84, 194, 60, 'palm'],
      ]);
    return { back, main: m, front, life, box: [100, 112, 332, 206] };
  },
};

export const SAMPLE_ART: Readonly<Record<string, MonumentArt>> = {
  leaning_tower: leaningTower,
  great_pyramid: greatPyramid,
  lalibela,
  angkor_wat: angkorWat,
  forbidden_city: forbiddenCity,
  nan_madol: nanMadol,
};
void gableFront;
void merlons;
