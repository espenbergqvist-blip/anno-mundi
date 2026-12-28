/** Monument models (Phase 19, W10): Europe, second half (Milan to the White Tower). */
import * as THREE from 'three';
import { box, cone, cyl, dome, gable, ONION, part, type RGB } from '../geometry.ts';
import { C, S, TRUNK, WATER, mesh, named, put, treeOf, type Parts } from './kit.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
type V3 = [number, number, number];
const GLASS: RGB = [66, 68, 88];

/** A building set out in metres, `u` model units to the metre. */
function site(u: number) {
  const out: Parts = [];
  const add = (g: THREE.BufferGeometry, c: RGB, x: number, y: number, z: number, ry = 0) =>
    out.push(part(g, c, [x * u, y * u, z * u], ry));
  /** Walls from x0 to x1, y0 to y1, z0 to z1. */
  const block = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    c: RGB,
  ): void => {
    add(box((x1 - x0) * u, (y1 - y0) * u, (z1 - z0) * u), c, (x0 + x1) / 2, y0, (z0 + z1) / 2);
  };
  /** Ridge roofs along x, or along z towards the front. */
  const roofX = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, c: RGB) =>
    add(gable((x1 - x0) * u, (z1 - z0) * u, h * u), c, (x0 + x1) / 2, y, (z0 + z1) / 2);
  const roofZ = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, c: RGB) =>
    add(
      gable((z1 - z0) * u, (x1 - x0) * u, h * u),
      c,
      (x0 + x1) / 2,
      y,
      (z0 + z1) / 2,
      Math.PI / 2,
    );
  /** A lean-to roof beside a wall: low edge at x0, high edge at x1. */
  const lean = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, c: RGB) => {
    const p = (x: number, yy: number, z: number): V3 => [x * u, yy * u, z * u];
    const [a, b, d, e] = [p(x0, y, z0), p(x0, y, z1), p(x1, y + h, z1), p(x1, y + h, z0)];
    const [f, g] = [p(x1, y, z1), p(x1, y, z0)];
    out.push(
      part(
        mesh(x0 < x1 ? [a, b, d, a, d, e, b, f, d, a, e, g] : [a, d, b, a, e, d, b, d, f, a, g, e]),
        c,
      ),
    );
  };
  const drum = (x: number, z: number, r: number, y0: number, y1: number, c: RGB, n = 12, r1 = r) =>
    add(cyl(r1 * u, r * u, (y1 - y0) * u, n), c, x, y0, z, n === 8 ? Math.PI / 8 : 0);
  const spire = (x: number, z: number, r: number, y: number, h: number, c: RGB, n = 8) =>
    add(cone(r * u, h * u, n), c, x, y, z, n === 4 ? Math.PI / 4 : Math.PI / n);
  const cap = (x: number, z: number, r: number, y: number, c: RGB, k = 1, n = 14) =>
    out.push(part(dome(r * u, n), c, [x * u, y * u, z * u], 0, [1, k, 1]));
  /** A slender pinnacle: a square shaft under a pointed top. */
  const pin = (x: number, y: number, z: number, h: number, c: RGB, w = h * 0.2) => {
    add(box(w * u, h * 0.45 * u, w * u), c, x, y, z);
    add(cone(w * 0.72 * u, h * 0.55 * u, 4), c, x, y + h * 0.45, z, Math.PI / 4);
  };
  /** Openings on walls: `sx`/`sz` tell which way the wall faces. */
  const win = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    sx: number,
    sz: number,
    o: { c?: RGB; round?: boolean } = {},
  ) => {
    const c = o.c ?? C.shade;
    const t = 0.0011;
    const at: V3 = [x * u + sx * 0.0003, y * u, z * u + sz * 0.0003];
    out.push(part(box(sx ? t : w * u, h * u, sx ? w * u : t), c, at));
    // The head of the opening: pointed, or a half circle.
    const g = o.round
      ? cyl(w * 0.5 * u, w * 0.5 * u, t, 10)
      : new THREE.CylinderGeometry(w * 0.707 * u, w * 0.707 * u, t, 4).translate(0, t / 2, 0);
    if (!o.round) g.rotateY(Math.PI / 4).rotateY(Math.PI / 4);
    out.push(
      part(
        g,
        c,
        [at[0] - (sx ? t / 2 : 0), at[1] + h * u, at[2] - (sz ? t / 2 : 0)],
        0,
        o.round ? [1, 1, 1] : sx ? [1.5, 1, 0.72] : [0.72, 1, 1.5],
        sz ? Math.PI / 2 : 0,
        sx ? -Math.PI / 2 : 0,
      ),
    );
  };
  /** A round window with its stone rim and spokes on a wall. */
  const rose = (
    x: number,
    y: number,
    z: number,
    r: number,
    sx: number,
    sz: number,
    c: RGB,
    rim: RGB,
  ) => {
    const flat = (q: number, t: number, col: RGB) =>
      out.push(
        part(
          cyl(q * u, q * u, t, 18),
          col,
          [x * u - sx * 0.0002, y * u, z * u - sz * 0.0002],
          0,
          [1, 1, 1],
          sz ? (Math.PI / 2) * sz : 0,
          sx ? (-Math.PI / 2) * sx : 0,
        ),
      );
    flat(r * 1.14, 0.0011, rim);
    flat(r, 0.0016, c);
    flat(r * 0.24, 0.0021, rim);
    for (let i = 0; i < 4; i++)
      out.push(
        part(
          new THREE.BoxGeometry(sx ? 0.0009 : r * 1.9 * u, r * 0.09 * u, sx ? r * 1.9 * u : 0.0009),
          rim,
          [x * u + sx * 0.0016, y * u, z * u + sz * 0.0016],
          0,
          [1, 1, 1],
          sx ? (i * Math.PI) / 4 : 0,
          sz ? (i * Math.PI) / 4 : 0,
        ),
      );
  };
  /** A buttress pier at x1 with its flying arch from the wall at x0. */
  const flyer = (x0: number, y0: number, x1: number, y1: number, z: number, c: RGB, top = 7) => {
    const [dx, dy] = [(x1 - x0) * u, (y1 - y0) * u];
    const len = Math.hypot(dx, dy);
    out.push(
      part(
        new THREE.BoxGeometry(len, 1.7 * u, 1.3 * u),
        c,
        [(x0 * u + x1 * u) / 2, ((y0 + y1) / 2) * u, z * u],
        0,
        [1, 1, 1],
        0,
        Math.atan2(dy, dx),
      ),
    );
    add(box(3.2 * u, (y1 + 0.6) * u, 2 * u), c, x1, 0, z);
    pin(x1, y1 + 0.4, z, top, c, 1.9);
  };
  return { u, out, add, block, roofX, roofZ, lean, drum, spire, cap, pin, win, rose, flyer };
}

/** Milan: five aisles of pale marble rising in steps, forests of pinnacles, the great choir windows. */
function milanCathedral(): Parts {
  const m: RGB = named([240, 226, 214], S.plaster);
  const m2: RGB = named([222, 204, 192], S.plaster);
  const s = site(0.00142);
  const { block, pin, win, flyer } = s;
  block(-38, 38, 0, 1, -80, 84, C.court);
  // Nave (its front still a plain wall of brick), stepped aisles, transept, choir.
  block(-29, 29, 1, 24, -34, 74, m);
  block(-18, 18, 24, 32, -34, 74, m);
  block(-9, 9, 32, 42, -58, 74, m);
  block(-9.6, 9.6, 42, 43, -58, 74.4, m2);
  block(-29.4, 29.4, 24, 25, -34, 74.4, m2);
  block(-18.4, 18.4, 32, 33, -34, 74.4, m2);
  block(-29, 29, 1, 24, 73.6, 75, C.brick);
  block(-18, 18, 24, 32, 73.6, 75, C.brick);
  block(-9, 9, 32, 40, 73.6, 75, C.brick);
  for (const x of [-22, -12, 0, 12, 22]) win(x, 1, 75, x ? 5 : 7, x ? 9 : 13, 0, 1, { c: C.wood });
  block(-44, 44, 1, 34, -36, -14, m);
  block(-44.6, 44.6, 34, 35, -36.4, -13.6, m2);
  block(-25, 25, 1, 24, -60, -34, m);
  block(-25.4, 25.4, 24, 25, -60, -34, m2);
  for (const q of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = -6 + i * 11;
      block(q * 29 - 1, q * 29 + 1, 1, 26, z - 1, z + 1, m2);
      pin(q * 29, 25, z, 14, m);
      pin(q * 18, 32, z, 11, m);
      pin(q * 9, 42, z, 9, m);
      if (i < 7) win(q * 29, 5, z + 5.5, 4, 12, q, 0, { c: GLASS });
      if (i % 2) flyer(q * 9, 39, q * 18.4, 33, z, m, 6);
    }
    for (const z of [-36, -25, -14]) pin(q * 44, 34, z, 16, m);
    for (const x of [18, 27, 35.6]) {
      pin(q * x, 34, -14, 14, m);
      pin(q * x, 34, -36, 14, m);
      win(q * (x + 4.2), 6, -14, 3.6, 18, 0, 1, { c: GLASS });
    }
    for (const z of [-30.5, -19.5]) win(q * 44, 6, z, 5, 20, q, 0, { c: GLASS });
    block(q > 0 ? 14 : -32, q > 0 ? 32 : -14, 1, 24, -66, -46, m);
    for (const x of [15, 23.5, 32]) pin(q * x, 24, -66, 13, m);
    pin(q * 32, 24, -46, 13, m);
    win(q * 32, 5, -56, 5, 13, q, 0, { c: GLASS });
    win(q * 24, 5, -66, 5, 13, 0, -1, { c: GLASS });
  }
  // The three-sided apse with its giant windows.
  s.drum(0, -62, 18, 1, 40, m, 8);
  s.drum(0, -62, 18.8, 40, 42, m2, 8);
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) / 8) * TAU;
    if (Math.cos(t) < 0.4) pin(Math.sin(t) * 18.4, 40, -62 + Math.cos(t) * 18.4, 17, m);
  }
  for (const i of [-1, 0, 1]) {
    const t = Math.PI + (i * Math.PI) / 4;
    const g: Parts = [
      part(box(9 * s.u, 27 * s.u, 0.0014), GLASS, [0, 5 * s.u, 16.8 * s.u]),
      part(
        new THREE.CylinderGeometry(4.5 * s.u, 4.5 * s.u, 0.0014, 14),
        GLASS,
        [0, 32 * s.u, 16.8 * s.u],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
      part(
        new THREE.CylinderGeometry(2.8 * s.u, 2.8 * s.u, 0.0022, 12),
        m,
        [0, 32 * s.u, 16.8 * s.u],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    ];
    for (const x of [-2.2, 0, 2.2])
      g.push(part(box(0.8 * s.u, 27 * s.u, 0.0022), m, [x * s.u, 5 * s.u, 16.8 * s.u]));
    s.out.push(...put(g, 0, 0, -62 * s.u, t));
  }
  // The low lantern over the crossing.
  s.drum(0, -25, 11, 40, 55, m, 8);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU;
    s.out.push(
      part(
        box(3 * s.u, 8 * s.u, 0.001),
        GLASS,
        [Math.sin(t) * 10.2 * s.u, 44 * s.u, (-25 + Math.cos(t) * 10.2) * s.u],
        t,
      ),
    );
    const q = t + Math.PI / 8;
    pin(Math.sin(q) * 11.4, 52, -25 + Math.cos(q) * 11.4, 12, m);
  }
  s.drum(0, -25, 11.8, 55, 56, m2, 8);
  s.spire(0, -25, 11.4, 56, 8, C.pale);
  // Its finished side, the choir, looks to the front.
  return put(s.out, 0, 0, 0, Math.PI);
}

/** Nidaros: a long church of grey soapstone, spire over the crossing, octagon over the shrine. */
function nidarosCathedral(): Parts {
  const st: RGB = named([134, 146, 146], S.stone);
  const lt: RGB = named([164, 174, 170], S.stone);
  const roof: RGB = named([98, 116, 116], S.slate);
  const cop: RGB = C.copper;
  const s = site(0.00172);
  const { block, pin, win, roofZ, roofX, lean, spire } = s;
  block(-26, 26, 0, 0.8, -58, 58, C.court);
  const body = (z0: number, z1: number, n: number) => {
    block(-6, 6, 0, 21, z0, z1, st);
    roofZ(-7, 7, z0 - 0.2, z1 + 0.2, 21, 9, roof);
    for (const q of [-1, 1]) {
      block(q > 0 ? 6 : -14, q > 0 ? 14 : -6, 0, 11, z0, z1, st);
      lean(q * 14.6, q * 6, z0, z1, 11, 5, roof);
      for (let i = 0; i <= n; i++) {
        const z = z0 + ((z1 - z0) * i) / n;
        block(q * 14.8 - 1, q * 14.8 + 1, 0, 11, z - 0.9, z + 0.9, lt);
        pin(q * 14.8, 11, z, 7, lt, 1.6);
        if (i === n) continue;
        const zm = z + (z1 - z0) / n / 2;
        win(q * 14, 3, zm, 2.4, 4.4, q, 0);
        win(q * 6, 16.4, zm, 1.8, 2.6, q, 0);
      }
    }
  };
  body(0, 48, 7);
  body(-34, -13, 3);
  // Transept, crossing tower and the tall spire.
  block(-25, 25, 0, 21, -14, 0, st);
  roofX(-25.4, 25.4, -14.8, 0.8, 21, 9, roof);
  for (const q of [-1, 1]) {
    win(q * 25, 0, -7, 5, 6, q, 0, { c: C.wood });
    for (const z of [-10.4, -7, -3.6]) win(q * 25, 12, z, 1.7, 5, q, 0);
    s.rose(q * 25, 23.6, -7, 2.2, q, 0, C.shade, lt);
    for (const z of [-14, 0]) pin(q * 25, 20, z, 13, lt, 2.6);
    for (const x of [11, 18]) win(q * x, 8, 0, 2, 7, 0, 1);
  }
  block(-7.4, 7.4, 20, 38, -14.4, 0.4, st);
  block(-8, 8, 38, 39, -15, 1, lt);
  for (const d of [-3.8, 0, 3.8]) {
    for (const q of [-1, 1]) win(q * 7.4, 30, -7 + d, 2, 4.4, q, 0);
    win(d, 30, 0.4, 2, 4.4, 0, 1);
    win(d, 30, -14.4, 2, 4.4, 0, -1);
  }
  spire(0, -7, 8.4, 39, 40, cop);
  for (const q of [-1, 1]) for (const z of [-14.4, 0.4]) pin(q * 7.4, 38, z, 13, lt, 2.8);
  s.add(box(0.0008, 0.008, 0.0008), C.gold, 0, 78.4, -7);
  s.add(box(0.004, 0.0008, 0.0008), C.gold, 0, 81.6, -7);
  // The octagon at the east end.
  s.drum(0, -43, 12, 0, 11, st, 8);
  s.drum(0, -43, 12.6, 11, 15, roof, 8, 7.4);
  s.drum(0, -43, 7, 14, 25, st, 8);
  spire(0, -43, 8, 25, 15, cop);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU;
    for (const [r, y, h, w] of [
      [11.1, 3, 5, 2.4],
      [6.5, 17, 5, 1.8],
    ] as const)
      s.out.push(
        part(
          box(w * s.u, h * s.u, 0.0011),
          C.shade,
          [Math.sin(t) * r * s.u, y * s.u, (-43 + Math.cos(t) * r) * s.u],
          t,
        ),
      );
    const q = t + Math.PI / 8;
    pin(Math.sin(q) * 12.2, 10, -43 + Math.cos(q) * 12.2, 7, lt, 1.6);
  }
  // The broad west front like a screen, with two towers.
  block(-18, 18, 0, 24, 47, 53, st);
  for (const y of [8, 16, 23.4]) block(-18.4, 18.4, y, y + 0.8, 52, 53.5, lt);
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) win(i * 3, 10, 53, 1.6, 4, 0, 1);
  s.rose(0, 18.6, 53, 4.6, 0, 1, GLASS, lt);
  win(0, 0, 53, 4.6, 6, 0, 1, { c: C.wood });
  for (const q of [-1, 1]) {
    win(q * 9, 0, 53, 3, 4.4, 0, 1, { c: C.wood });
    block(q * 14 - 5, q * 14 + 5, 23, 36, 45, 55, st);
    for (const d of [-2, 2]) {
      win(q * 14 + d, 26, 55, 2, 5, 0, 1);
      win(q * 19, 26, 50 + d, 2, 5, q, 0);
    }
    spire(q * 14, 50, 7.4, 36, 14, cop, 4);
  }
  return s.out;
}

/** Notre-Dame: two square towers, rose, flying buttresses round the choir, a spire on the ridge. */
function notreDame(): Parts {
  const st: RGB = named([222, 208, 176], S.stone);
  const lt: RGB = named([238, 226, 198], S.stone);
  const lead: RGB = named([104, 116, 132], S.slate);
  const s = site(0.00158);
  const { block, pin, win, roofZ, roofX, spire, flyer, lean } = s;
  block(-32, 32, 0, 0.8, -70, 78, C.court);
  // Nave and choir, tribunes and chapels.
  block(-7, 7, 0, 32, -48, 52, st);
  roofZ(-7.8, 7.8, -48, 52, 32, 11, lead);
  for (const q of [-1, 1]) {
    block(q > 0 ? 7 : -14, q > 0 ? 14 : -7, 0, 17, -48, 52, st);
    lean(q * 14.4, q * 7, -48, 52, 17, 3.4, lead);
    block(q > 0 ? 14 : -20, q > 0 ? 20 : -14, 0, 9, -48, 52, st);
    lean(q * 20.4, q * 14, -48, 52, 9, 3, lead);
    for (let i = 0; i < 12; i++) {
      const z = -46 + i * 8.6;
      if (Math.abs(z + 2) < 9) continue;
      flyer(q * 7, 29, q * 20.4, 19.4, z, lt, 8);
      if (z + 4.3 < 50 && Math.abs(z + 6.3) > 8) {
        win(q * 7, 22, z + 4.3, 3.4, 5, q, 0, { c: GLASS });
        win(q * 20, 2, z + 4.3, 3.2, 3.4, q, 0, { c: GLASS });
      }
    }
  }
  // The round east end with its ring of flyers.
  s.drum(0, -48, 20.4, 0, 9, st, 20);
  s.drum(0, -48, 20.8, 9, 12, lead, 20, 14);
  s.drum(0, -48, 14, 0, 17, st, 16);
  s.drum(0, -48, 14.4, 17, 20.4, lead, 16, 7);
  s.drum(0, -48, 7, 17, 32, st, 14);
  s.spire(0, -48, 7.8, 32, 11, lead, 14);
  for (let i = 1; i < 6; i++) {
    const ray = site(s.u);
    ray.flyer(7, 29, 20.4, 19.4, 0, lt, 8);
    s.out.push(...put(ray.out, 0, 0, -48 * s.u, (i / 6) * Math.PI));
  }
  // Transept with a rose at either end.
  block(-24, 24, 0, 32, -9, 5, st);
  roofX(-24.4, 24.4, -9.6, 5.6, 32, 11, lead);
  for (const q of [-1, 1]) {
    s.rose(q * 24, 23, -2, 5.6, q, 0, [104, 66, 116], lt);
    win(q * 24, 0, -2, 5, 7, q, 0, { c: C.wood });
    for (const z of [-7, -3.6, -0.4, 3]) win(q * 24, 13, z, 1.6, 2.6, q, 0, { c: GLASS });
    for (const z of [-9, 5]) {
      block(q * 24 - 1, q * 24 + 1.2, 0, 32, z - 1.2, z + 1.2, lt);
      pin(q * 24, 32, z, 12, lt, 2.4);
    }
  }
  s.drum(0, -2, 2.6, 40, 51, lead, 8);
  spire(0, -2, 3.2, 51, 36, lead);
  // West front: portals, gallery, rose, arcade, towers.
  block(-21, 21, 0, 43, 52, 64, st);
  for (const y of [15, 19.6, 36.4, 42.4]) block(-21.5, 21.5, y, y + 0.9, 52, 64.7, lt);
  for (const x of [-13.6, 0, 13.6]) win(x, 0, 64, 6.6, x ? 8 : 9, 0, 1, { c: C.wood });
  for (let i = 0; i < 17; i++) {
    win((i - 8) * 2.4, 16, 64, 1.2, 2.4, 0, 1, { c: [128, 112, 88] });
    win((i - 8) * 2.4, 37.6, 64, 1.3, 3.2, 0, 1);
  }
  s.rose(0, 28, 64, 5.6, 0, 1, [104, 66, 116], lt);
  for (const q of [-1, 1]) {
    for (const d of [-2.4, 2.4]) win(q * 13.6 + d, 22, 64, 2.6, 7, 0, 1, { c: GLASS });
    win(q * 21, 4, 58, 3, 8, q, 0, { c: GLASS });
    win(q * 21, 22, 58, 3, 8, q, 0, { c: GLASS });
    block(q * 13.8 - 7.2, q * 13.8 + 7.2, 43, 69, 50, 64, st);
    block(q * 13.8 - 7.8, q * 13.8 + 7.8, 69, 71, 49.4, 64.6, lt);
    for (const d of [-3, 3]) {
      win(q * 13.8 + d, 46, 64, 2.8, 16, 0, 1);
      win(q * 13.8 + d, 46, 50, 2.8, 16, 0, -1);
      for (const e of [-1, 1]) win(q * 13.8 + e * 7.2, 46, 57 + d, 2.8, 16, e, 0);
    }
    for (const x of [6.8, 20.8]) block(q * x - 1.1, q * x + 1.1, 0, 69, 63, 65, lt);
  }
  return s.out;
}

/** Novgorod: the oval citadel of red brick, its roofed towers, the white cathedral within. */
function novgorodDetinets(): Parts {
  const brick: RGB = named([164, 104, 84], S.brick);
  const wood: RGB = named([112, 84, 60], S.planks);
  const out: Parts = [];
  const [A, D] = [0.118, 0.152];
  out.push(part(cyl(1, 1, 0.0024, 40), C.grass, [0, 0, 0], 0, [A + 0.004, 1, D + 0.004]));
  const N = 14;
  const at = (i: number): [number, number] => {
    const t = (i / N) * TAU;
    const k = 1 + 0.05 * Math.sin(t * 2 + 0.6);
    return [Math.sin(t) * A * k, Math.cos(t) * D * k];
  };
  const h = 0.0185;
  for (let i = 0; i < N; i++) {
    const [[x0, z0], [x1, z1]] = [at(i), at(i + 1)];
    const [len, rot] = [Math.hypot(x1 - x0, z1 - z0), Math.atan2(-(z1 - z0), x1 - x0)];
    const mid: V3 = [(x0 + x1) / 2, 0, (z0 + z1) / 2];
    out.push(part(box(len, h, 0.0052), brick, mid, rot));
    out.push(part(box(len, 0.0016, 0.0064), C.pale, [mid[0], h * 0.68, mid[2]], rot));
    const n = 6;
    for (let k = 0; k < n; k++) {
      const q = (k + 0.5) / n;
      out.push(
        part(
          box(len / n / 1.9, 0.0044, 0.0024),
          brick,
          [x0 + (x1 - x0) * q, h, z0 + (z1 - z0) * q],
          rot,
        ),
      );
    }
    // A tower at every other corner, square and round by turns; two are gates.
    if (i % 2) continue;
    const gate = i === 0 || i === N / 2;
    const w = gate ? 0.021 : 0.017;
    const th = gate ? 0.04 : 0.035;
    const turn = (i / N) * TAU;
    const t: Parts = [];
    if (i % 4)
      t.push(
        part(cyl(w * 0.52, w * 0.56, th, 14), brick),
        part(cyl(w * 0.64, w * 0.56, 0.0056, 14), brick, [0, th, 0]),
      );
    else
      t.push(part(box(w, th, w), brick), part(box(w * 1.16, 0.0056, w * 1.16), brick, [0, th, 0]));
    t.push(part(box(w * 1.12, 0.0012, w * 1.12), C.pale, [0, th * 0.66, 0]));
    for (const y of [0.42, 0.76])
      for (const x of [-0.24, 0.24])
        t.push(part(box(w * 0.14, 0.0042, w * 1.14), C.shade, [x * w, th * y, 0]));
    if (gate) t.push(part(box(w * 0.42, 0.012, w * 1.1), C.shade));
    t.push(
      part(cone(w * 0.84, w * 0.95, i % 4 ? 12 : 4), wood, [0, th + 0.0056, 0], Math.PI / 4),
      part(box(0.0042, 0.0046, 0.0042), wood, [0, th + 0.0056 + w * 0.8, 0]),
      part(cone(0.0044, 0.006, 4), wood, [0, th + 0.0102 + w * 0.8, 0], Math.PI / 4),
    );
    out.push(...put(t, x0, 0, z0, turn));
  }
  // Holy Wisdom: tall plain walls, five helmet domes and one over its stairs.
  const s = site(0.0021);
  const W = C.lime;
  const helm = (x: number, z: number, r: number, y: number, dh: number, c: RGB) => {
    s.drum(x, z, r, y, y + dh, W, 12);
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * TAU;
      s.out.push(
        part(
          box(r * 0.24 * s.u, dh * 0.6 * s.u, 0.001),
          C.shade,
          [(x + Math.sin(t) * r) * s.u, (y + dh * 0.22) * s.u, (z + Math.cos(t) * r) * s.u],
          t,
        ),
      );
    }
    s.out.push(
      part(ONION, c, [x * s.u, (y + dh) * s.u, z * s.u], 0, [
        r * 1.16 * s.u,
        r * 1.36 * s.u,
        r * 1.16 * s.u,
      ]),
    );
    s.add(box(0.0007, 0.005, 0.0007), C.gold, x, y + dh + r * 1.8, z);
    s.add(box(0.0028, 0.0007, 0.0007), C.gold, x, y + dh + r * 1.8 + 1.4, z);
  };
  s.block(-15, 15, 0, 23, -14, 14, W);
  s.block(-15.4, 15.4, 23, 23.8, -14.4, 14.4, C.lead);
  for (const q of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const p = -11.2 + i * 7.5;
      for (const y of [6, 14]) {
        s.win(p, y, q * 14, 1.5, 4, 0, q, { round: true });
        s.win(q * 15, y, p * 0.92, 1.5, 4, q, 0, { round: true });
      }
      s.out.push(
        part(
          cyl(3.5 * s.u, 3.5 * s.u, 1.4 * s.u, 14),
          W,
          [p * s.u, 22.8 * s.u, (q * 14 - 0.7 * q - 0.7) * s.u],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
    }
    for (let i = 0; i < 5; i++) {
      s.block(-15 + i * 7.5 - 0.6, -15 + i * 7.5 + 0.6, 0, 23, q * 14 - 0.5, q * 14 + 0.5, W);
    }
    for (const z of [-7.4, 7.4]) helm(q * 8.4, z, 2.9, 23.4, 8, C.lead);
  }
  for (const x of [-9, 0, 9]) s.drum(x, -14, 3.4, 0, 17, W, 12);
  helm(0, 0, 4.8, 23.4, 14, C.gold);
  s.block(-22.4, -15, 0, 21, 5, 13, W);
  s.win(-18.7, 12, 13, 1.4, 4, 0, 1, { round: true });
  helm(-18.7, 9, 3, 21, 5, C.lead);
  s.win(0, 0, 14, 3.4, 5, 0, 1, { c: C.wood, round: true });
  out.push(...put(s.out, 0, 0.0024, -0.034));
  // The bell wall, the archbishop's halls, other roofs and trees.
  const hall = (
    x: number,
    z: number,
    w: number,
    d: number,
    hh: number,
    rot: number,
    c: RGB,
    roof: RGB,
  ) =>
    out.push(
      ...put(
        [
          part(box(w, hh, d), c),
          part(gable(w * 1.06, d * 1.2, d * 0.5), roof, [0, hh, 0]),
          part(box(w * 0.7, hh * 0.3, d * 1.02), C.shade, [0, hh * 0.4, 0]),
          part(box(w * 0.06, hh * 0.32, d * 1.03), c, [0, hh * 0.39, 0]),
        ],
        x,
        0.0024,
        z,
        rot,
      ),
    );
  hall(0.062, -0.014, 0.046, 0.013, 0.02, Math.PI / 2, C.lime, wood);
  hall(-0.068, 0.022, 0.05, 0.016, 0.014, Math.PI / 2, C.lime, wood);
  hall(-0.022, 0.058, 0.042, 0.015, 0.012, 0.2, C.wood, C.thatch);
  hall(0.046, 0.066, 0.036, 0.015, 0.012, -0.5, C.wood, C.thatch);
  hall(-0.052, -0.088, 0.036, 0.014, 0.012, 0.5, C.wood, C.thatch);
  hall(0.05, -0.09, 0.034, 0.014, 0.012, -0.6, C.wood, C.thatch);
  out.push(part(box(0.012, 0.0009, 0.15), C.earth, [0, 0.0022, 0.072]));
  for (const [x, z] of [
    [0.03, 0.098],
    [-0.05, 0.096],
    [-0.084, -0.024],
    [0.086, 0.03],
    [0.014, -0.118],
  ] as const)
    out.push(...treeOf(x, z, 0.02, 'round', 0.0024));
  return out;
}

/** Aachen: the domed octagon in its sixteen-sided ring, tall porch with two stair towers, atrium. */
function palatineChapel(): Parts {
  const st: RGB = named([206, 190, 158], S.stone);
  const lt: RGB = named([226, 214, 186], S.stone);
  const lead: RGB = named([112, 122, 136], S.slate);
  const s = site(0.0029);
  const { block, win, roofZ, spire } = s;
  s.drum(0, 0, 24, 0, 0.6, C.court, 28);
  s.drum(0, 0, 16.6, 0, 15, st, 16);
  for (const y of [7.4, 14.6]) s.drum(0, 0, 17, y, y + 0.7, lt, 16);
  s.drum(0, 0, 17.2, 15.3, 20.4, lead, 16, 8.6);
  s.drum(0, 0, 9, 18, 29.6, st, 8);
  s.drum(0, 0, 9.5, 29.6, 30.5, lt, 8);
  spire(0, 0, 9.8, 30.5, 9.6, lead);
  s.out.push(part(new THREE.IcosahedronGeometry(1.2 * s.u, 1), C.gold, [0, 40.6 * s.u, 0]));
  s.add(box(0.001, 0.0076, 0.001), C.gold, 0, 41.4, 0);
  s.add(box(0.0044, 0.001, 0.001), C.gold, 0, 43, 0);
  for (let i = 0; i < 16; i++) {
    const t = ((i + 0.5) / 16) * TAU;
    for (const [y, h] of [
      [2.4, 3.4],
      [9.2, 3.8],
    ] as const) {
      s.out.push(
        part(
          box(2.5 * s.u, (h + 1.4) * s.u, 0.001),
          lt,
          [Math.sin(t) * 16.26 * s.u, (y - 0.3) * s.u, Math.cos(t) * 16.26 * s.u],
          t,
        ),
      );
      s.out.push(
        part(
          box(1.6 * s.u, h * s.u, 0.0018),
          C.shade,
          [Math.sin(t) * 16.26 * s.u, y * s.u, Math.cos(t) * 16.26 * s.u],
          t,
        ),
      );
    }
  }
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU;
    const at: V3 = [Math.sin(t) * 8.34 * s.u, 22 * s.u, Math.cos(t) * 8.34 * s.u];
    s.out.push(
      part(box(3 * s.u, 5.6 * s.u, 0.001), lt, [at[0], 21.6 * s.u, at[2]], t),
      part(box(2 * s.u, 4.8 * s.u, 0.0018), C.shade, at, t),
    );
    const q = t + Math.PI / 8;
    s.out.push(
      part(
        box(1.2 * s.u, 11.6 * s.u, 1.2 * s.u),
        lt,
        [Math.sin(q) * 8.9 * s.u, 18 * s.u, Math.cos(q) * 8.9 * s.u],
        q,
      ),
    );
  }
  // The porch.
  block(-5.4, 5.4, 0, 27, 13, 23, st);
  roofZ(-6, 6, 13, 23.6, 27, 5.6, lead);
  win(0, 0, 23, 7.4, 17, 0, 1, { c: [110, 96, 78], round: true });
  s.add(box(3.4 * s.u, 6.4 * s.u, 0.0016), C.wood, 0, 0, 23.3);
  s.add(box(7.4 * s.u, 0.7 * s.u, 0.0022), lt, 0, 8, 23.3);
  for (const x of [-2, 0, 2]) s.add(box(1.1 * s.u, 4 * s.u, 0.0016), C.shade, x, 9.4, 23.3);
  for (const q of [-1, 1]) {
    s.drum(q * 7.6, 20, 3.1, 0, 29, st, 14);
    s.drum(q * 7.6, 20, 3.4, 29, 29.8, lt, 14);
    spire(q * 7.6, 20, 3.7, 29.8, 7, lead, 14);
    for (const y of [5, 13, 21])
      s.add(box(0.7 * s.u, 2.4 * s.u, 6.4 * s.u), C.shade, q * 7.6, y, 20);
    // The arcaded court before it, and side chapels.
    block(q > 0 ? 11 : -15, q > 0 ? 15 : -11, 0, 5, 26, 56, st);
    roofZ(q > 0 ? 10.6 : -15.4, q > 0 ? 15.4 : -10.6, 26, 56, 5, 2.6, C.tile);
    for (let i = 0; i < 6; i++) win(q * 11, 0.6, 29 + i * 4.8, 2.4, 2.2, -q, 0, { round: true });
    block(q > 0 ? 17 : -29, q > 0 ? 29 : -17, 0, 9, -5, 5, st);
    s.roofX(q > 0 ? 16 : -29.4, q > 0 ? 29.4 : -16, -5.5, 5.5, 9, 4, C.tile);
    for (const x of [21, 25.6]) win(q * x, 3, 5, 1.4, 3, 0, 1, { round: true });
  }
  block(-15, 15, 0, 5, 52, 56, st);
  s.roofX(-15.4, 15.4, 51.6, 56.4, 5, 2.6, C.tile);
  win(0, 0, 56, 3.6, 2.6, 0, 1, { c: C.wood, round: true });
  block(-11, 11, 0, 0.5, 23, 52, C.court);
  s.drum(0, 40, 1.7, 0.5, 1.6, C.pale, 10);
  s.add(cone(0.9 * s.u, 2.4 * s.u, 8), C.copper, 0, 1.6, 40);
  return put(s.out, 0, 0, -0.052);
}

/** A Doric temple `n` columns by `m`, its front towards +z; its floor is at y = 0. */
function doric(
  s: ReturnType<typeof site>,
  o: {
    w: number;
    l: number;
    n: number;
    m: number;
    h: number;
    d: number;
    st: RGB;
    frieze: RGB;
    roof: RGB;
    cella: RGB;
  },
): void {
  const { u } = s;
  const { w, l, n, m, h, d, st } = o;
  for (let i = 0; i < 3; i++) {
    const e = 2.6 - i * 0.8;
    s.block(-w / 2 - e, w / 2 + e, -1.8 + i * 0.6, -1.2 + i * 0.6, -l / 2 - e, l / 2 + e, st);
  }
  s.block(-w * 0.33, w * 0.33, 0, h, -l * 0.4, l * 0.4, o.cella);
  for (const q of [-1, 1]) s.win(0, 0, q * l * 0.4, w * 0.15, h * 0.66, 0, q, { c: C.wood });
  const shaft = cyl(d * 0.39 * u, d * 0.5 * u, h * 0.93 * u, 9);
  const col = (x: number, z: number) => {
    s.add(shaft, st, x, 0, z);
    s.add(cyl(d * 0.62 * u, d * 0.4 * u, h * 0.04 * u, 9), st, x, h * 0.92, z);
    s.add(box(d * 1.3 * u, h * 0.04 * u, d * 1.3 * u), st, x, h * 0.96, z);
  };
  const [ex, ez] = [w / 2 - d * 0.6, l / 2 - d * 0.6];
  for (let i = 0; i < n; i++) for (const q of [-1, 1]) col(-ex + (2 * ex * i) / (n - 1), q * ez);
  for (let i = 1; i < m - 1; i++)
    for (const q of [-1, 1]) col(q * ex, -ez + (2 * ez * i) / (m - 1));
  const b = h * 0.3;
  s.block(-w / 2, w / 2, h, h + b * 0.5, -l / 2, l / 2, st);
  s.block(-w / 2 + 0.12, w / 2 - 0.12, h + b * 0.5, h + b, -l / 2 + 0.12, l / 2 - 0.12, o.frieze);
  const trig = (x: number, z: number, side: boolean) =>
    s.add(
      box((side ? 0.5 : d * 0.5) * u, b * 0.5 * u, (side ? d * 0.5 : 0.5) * u),
      st,
      x,
      h + b * 0.5,
      z,
    );
  for (let i = 0; i < n * 2 - 1; i++)
    for (const q of [-1, 1]) trig(-ex + (2 * ex * i) / (n * 2 - 2), q * (l / 2 - 0.2), false);
  for (let i = 1; i < m * 2 - 2; i++)
    for (const q of [-1, 1]) trig(q * (w / 2 - 0.2), -ez + (2 * ez * i) / (m * 2 - 2), true);
  s.block(-w / 2 - 0.9, w / 2 + 0.9, h + b, h + b + 0.6, -l / 2 - 0.9, l / 2 + 0.9, st);
  // Stone gables a little proud of the tiled roof.
  s.roofZ(-w / 2 - 0.7, w / 2 + 0.7, -l / 2 + 1, l / 2 - 1, h + b + 0.6, w * 0.13, o.roof);
  for (const q of [-1, 1]) {
    s.roofZ(
      -w / 2 - 0.75,
      w / 2 + 0.75,
      q * (l / 2 - 0.4) - 0.7,
      q * (l / 2 - 0.4) + 0.7,
      h + b + 0.6,
      w * 0.132,
      st,
    );
  }
}

/** A flat-topped rock: outline radii vary round it; `k` narrows its top. */
function mesa(a: number, d: number, h: number, k: number, rock: RGB, top: RGB, seed = 0): Parts {
  const N = 34;
  const rows = [0, 0.32, 0.74, 1];
  const P = (i: number, r: number): V3 => {
    const t = ((i % N) / N) * TAU;
    const rough =
      1 +
      0.05 * Math.sin(t * 3 + seed) +
      0.03 * Math.sin(t * 7 + seed * 2) +
      0.016 * Math.sin((i % N) * 2.4 + r * 5);
    const s = (1 - (1 - k) * rows[r]!) * rough;
    return [Math.sin(t) * a * s, h * rows[r]!, Math.cos(t) * d * s];
  };
  const side: V3[] = [];
  const cap: V3[] = [];
  for (let i = 0; i < N; i++) {
    for (let r = 0; r < 3; r++) {
      const [p, q, c, e] = [P(i, r), P(i + 1, r), P(i + 1, r + 1), P(i, r + 1)];
      side.push(p, q, c, p, c, e);
    }
    cap.push([0, h, 0], P(i, 3), P(i + 1, 3));
  }
  return [part(mesh(side), rock), part(mesh(cap), top)];
}

/** Athens: the marble temple whole on its walled rock, a church of the Virgin. */
function parthenon(): Parts {
  const mar: RGB = named([240, 228, 200], S.plaster);
  const H = 0.034;
  const out = mesa(0.15, 0.142, H, 0.84, C.rock, [196, 178, 140], 1.4);
  // Walls round the brow, the great gate and its ramp, the small temple with a porch.
  const N = 22;
  const rim = (i: number): [number, number] => {
    const t = (i / N) * TAU;
    return [Math.sin(t) * 0.122, Math.cos(t) * 0.116];
  };
  for (let i = 0; i < N; i++) {
    if (i === 0 || i === N - 1) continue;
    const [[x0, z0], [x1, z1]] = [rim(i), rim(i + 1)];
    out.push(
      part(
        box(Math.hypot(x1 - x0, z1 - z0) * 1.03, 0.0105, 0.004),
        C.pale,
        [(x0 + x1) / 2, H - 0.0055, (z0 + z1) / 2],
        Math.atan2(-(z1 - z0), x1 - x0),
      ),
    );
  }
  const g: Parts = [
    part(box(0.044, 0.012, 0.012), mar),
    part(gable(0.046, 0.017, 0.005), C.tile, [0, 0.0145, 0]),
    part(box(0.046, 0.0025, 0.015), mar, [0, 0.012, 0]),
  ];
  for (let i = 0; i < 6; i++)
    g.push(part(cyl(0.0011, 0.0013, 0.012, 7), mar, [(i / 5 - 0.5) * 0.036, 0, 0.0085]));
  g.push(part(box(0.0064, 0.0088, 0.0126), C.shade));
  out.push(...put(g, 0, H, 0.108));
  for (let i = 0; i < 9; i++)
    out.push(part(box(0.022, (H * (9 - i)) / 9.6, 0.0056), C.pale, [0, 0, 0.122 + i * 0.0053]));
  const e: Parts = [
    part(box(0.016, 0.0105, 0.026), mar),
    part(gable(0.028, 0.019, 0.0044), C.tile, [0, 0.0105, 0], Math.PI / 2),
    part(box(0.009, 0.0074, 0.009), mar, [0.012, 0, 0.004]),
    part(box(0.011, 0.0012, 0.011), mar, [0.0122, 0.0074, 0.004]),
  ];
  for (let i = 0; i < 4; i++)
    e.push(part(cyl(0.0009, 0.001, 0.0105, 6), mar, [(i / 3 - 0.5) * 0.0135, 0, 0.0156]));
  out.push(...put(e, -0.076, H, -0.012));
  const s = site(0.00225);
  doric(s, {
    w: 31,
    l: 68,
    n: 8,
    m: 17,
    h: 10.6,
    d: 1.95,
    st: mar,
    frieze: [166, 184, 188],
    roof: C.tile,
    cella: [150, 130, 108],
  });
  s.add(box(0.001, 0.0086, 0.001), C.gold, 0, 18.4, 33.6);
  s.add(box(0.0046, 0.001, 0.001), C.gold, 0, 21, 33.6);
  s.drum(0, -30, 4.6, 0, 9.6, C.cream, 12);
  out.push(...put(s.out, 0.026, H + 0.0036, -0.018));
  for (const [x, z] of [
    [-0.052, 0.062],
    [-0.09, 0.04],
    [0.07, 0.078],
    [-0.04, -0.09],
  ] as const)
    out.push(...treeOf(x, z, 0.016, 'round', H));
  for (const [x, z, h] of [
    [-0.118, 0.092, 0.026],
    [0.12, 0.09, 0.028],
    [0.142, -0.04, 0.024],
  ] as const)
    out.push(...treeOf(x, z, h, 'cypress'));
  return out;
}

/** Kyiv: thirteen lead domes rising in steps over rose-coloured walls and galleries. */
function saintSophiaKyiv(): Parts {
  const st: RGB = named([224, 178, 150], S.brick);
  const lt: RGB = named([242, 220, 196], S.plaster);
  const roof: RGB = [136, 148, 158];
  const s = site(0.00235);
  const { block, win } = s;
  s.block(-29, 29, 0, 0.7, -28, 33, C.court);
  const ring = (
    w: number,
    z0: number,
    z1: number,
    y0: number,
    y1: number,
    nx: number,
    nz: number,
  ) => {
    block(-w, w, y0, y1, z0, z1, st);
    block(-w - 0.5, w + 0.5, y1, y1 + 0.7, z0 - 0.5, z1 + 0.5, roof);
    block(-w - 0.3, w + 0.3, y1 - 0.9, y1, z0 - 0.3, z1 + 0.3, lt);
    const h = (y1 - y0) * 0.42;
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx - 0.5) * 2 * w;
      win(x, y0 + 1.4, z1, (w / nx) * 0.86, h, 0, 1, { round: true });
      if (Math.abs(x) > 15) win(x, y0 + 1.4, z0, (w / nx) * 0.86, h, 0, -1, { round: true });
    }
    for (let i = 0; i < nz; i++) {
      const z = z0 + ((i + 0.5) / nz) * (z1 - z0);
      for (const q of [-1, 1]) win(q * w, y0 + 1.4, z, (w / nx) * 0.86, h, q, 0, { round: true });
    }
  };
  ring(25, -20, 25, 0.4, 8, 11, 9);
  ring(20, -20, 19, 8, 15, 9, 8);
  ring(14, -18, 13, 15, 21, 5, 6);
  const cap = (x: number, z: number, r: number, y: number, h: number, c: RGB = roof) => {
    s.drum(x, z, r, y, y + h, st, 12);
    s.drum(x, z, r * 1.1, y + h, y + h + 0.6, lt, 12);
    s.cap(x, z, r * 1.08, y + h + 0.6, c, 0.94, 14);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * TAU;
      s.out.push(
        part(
          box(r * 0.3 * s.u, h * 0.6 * s.u, 0.0012),
          C.shade,
          [
            (x + Math.sin(t) * r * 0.98) * s.u,
            (y + h * 0.24) * s.u,
            (z + Math.cos(t) * r * 0.98) * s.u,
          ],
          t,
        ),
      );
    }
    const top = y + h + 0.6 + r;
    s.add(box(0.0008, 0.0056, 0.0008), C.gold, x, top, z);
    s.add(box(0.0032, 0.0008, 0.0008), C.gold, x, top + 1.4, z);
  };
  cap(0, -3, 6.2, 21, 11, C.gold);
  for (const q of [-1, 1]) {
    for (const z of [-12, 7]) cap(q * 9.4, z, 3.8, 21, 5.4);
    for (const z of [-15.5, -2, 14]) cap(q * 16.8, z, 3.2, 15, 4.6);
    cap(q * 6, 16, 3.2, 15, 4.6);
    // Stair towers at the western corners.
    s.drum(q * 22, 25, 3.8, 0.4, 16.4, st, 16);
    s.drum(q * 22, 25, 4.1, 16.4, 17.2, lt, 16);
    s.cap(q * 22, 25, 4, 17.2, roof, 0.95, 16);
    for (const y of [5, 11]) {
      win(q * 22, y, 28.8, 1.3, 2.4, 0, 1, { round: true });
      win(q * 25.8, y, 25, 1.3, 2.4, q, 0, { round: true });
    }
  }
  // Five apses to the east.
  for (const [x, r, h] of [
    [0, 5.4, 18],
    [-9.4, 3.8, 14.6],
    [9.4, 3.8, 14.6],
    [-17.4, 3.2, 12],
    [17.4, 3.2, 12],
  ] as const) {
    s.drum(x, -20, r, 0.4, h, st, 14);
    s.cap(x, -20, r, h, roof, 0.5, 14);
    for (const t of [-0.6, 0, 0.6])
      s.out.push(
        part(
          box(1.1 * s.u, 4 * s.u, 0.0012),
          C.shade,
          [(x - Math.sin(t) * r) * s.u, h * 0.5 * s.u, (-20 - Math.cos(t) * r) * s.u],
          t,
        ),
      );
  }
  win(0, 0.4, 25.3, 5, 4.4, 0, 1, { c: C.wood, round: true });
  for (const g of s.out) g.scale(1, 1.22, 1);
  return s.out;
}

/** Santiago: granite cross with galleries, two square western towers, eight-sided crossing tower. */
function santiagoCathedral(): Parts {
  const st: RGB = named([190, 172, 136], S.stone);
  const lt: RGB = named([212, 196, 162], S.stone);
  const tile: RGB = named([164, 96, 70], S.tiles);
  const s = site(0.0018);
  const { block, win, roofZ, roofX, lean, spire } = s;
  block(-35, 35, 0, 0.7, -56, 61, C.court);
  const body = (z0: number, z1: number, n: number) => {
    block(-6, 6, 0, 21, z0, z1, st);
    roofZ(-6.8, 6.8, z0, z1, 21, 5.6, tile);
    for (const q of [-1, 1]) {
      block(q > 0 ? 6 : -13, q > 0 ? 13 : -6, 0, 14, z0, z1, st);
      lean(q * 13.8, q * 6, z0, z1, 14, 4.4, tile);
      for (let i = 0; i < n; i++) {
        const z = z0 + ((i + 0.5) * (z1 - z0)) / n;
        win(q * 13, 3, z, 1.6, 3, q, 0, { round: true });
        win(q * 13, 9, z, 1.6, 2, q, 0, { round: true });
        block(
          q * 13.4 - 0.9,
          q * 13.4 + 0.9,
          0,
          14,
          z - (z1 - z0) / n / 2 - 0.8,
          z - (z1 - z0) / n / 2 + 0.8,
          lt,
        );
      }
    }
  };
  body(-2, 46, 7);
  body(-36, -16, 3);
  // Transept with double doors at each end.
  block(-32, 32, 0, 20, -17, -1, st);
  roofX(-32.6, 32.6, -17.8, -0.2, 20, 6, tile);
  for (const q of [-1, 1]) {
    for (const d of [-3.4, 3.4]) {
      win(q * 32, 0, -9 + d, 4, 5, q, 0, { c: C.wood, round: true });
      win(q * 32, 11.4, -9 + d, 2.6, 4.4, q, 0, { round: true });
    }
    block(q * 32 - 0.6, q * 32 + 0.6, 9, 9.8, -17, -1, lt);
    for (const x of [18, 25]) {
      win(q * x, 9, -1, 2, 5, 0, 1, { round: true });
      s.drum(q * x, -17, 3, 0, 11, st, 12);
      s.cap(q * x, -17, 3.2, 11, tile, 0.7, 12);
    }
  }
  // Crossing tower.
  block(-8, 8, 20, 26, -17, -1, st);
  s.drum(0, -9, 7.6, 26, 35, st, 8);
  s.drum(0, -9, 8, 34.6, 35.6, lt, 8);
  spire(0, -9, 8.4, 35.6, 8, tile);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU;
    s.out.push(
      part(
        box(2 * s.u, 5.4 * s.u, 0.0014),
        C.shade,
        [Math.sin(t) * 7 * s.u, 28 * s.u, (-9 + Math.cos(t) * 7) * s.u],
        t,
      ),
    );
  }
  // The round east end with its ring of chapels.
  s.drum(0, -36, 13, 0, 12, st, 18);
  s.drum(0, -36, 13.6, 12, 16, tile, 18, 6.6);
  s.drum(0, -36, 6, 12, 21, st, 14);
  spire(0, -36, 6.8, 21, 5, tile, 14);
  for (let i = 0; i < 5; i++) {
    const t = Math.PI + ((i - 2) * Math.PI) / 4.6;
    const [x, z] = [Math.sin(t) * 14, -36 + Math.cos(t) * 14];
    s.drum(x, z, 3.6, 0, 8, st, 12);
    spire(x, z, 4, 8, 3, tile, 12);
  }
  // West front: stairs, deep porch, rose, two towers.
  block(-7, 7, 0, 22, 44, 52, st);
  roofZ(-7.6, 7.6, 44, 52.4, 22, 5.6, tile);
  win(0, 1.4, 52, 9.4, 7, 0, 1, { c: lt, round: true });
  win(0, 1.4, 52.4, 7, 6, 0, 1, { round: true });
  s.add(box(2 * s.u, 6 * s.u, 0.0026), lt, 0, 1.4, 52.4);
  s.rose(0, 17.6, 52, 3.4, 0, 1, GLASS, lt);
  for (const q of [-1, 1]) {
    block(q * 12.4 - 5.6, q * 12.4 + 5.6, 0, 36, 42, 53, st);
    for (const y of [12, 23, 35.4])
      block(q * 12.4 - 6.1, q * 12.4 + 6.1, y, y + 0.9, 41.5, 53.5, lt);
    spire(q * 12.4, 47.5, 8.4, 36.3, 7.4, tile, 4);
    for (const d of [-2.4, 2.4]) {
      win(q * 12.4 + d, 26, 53, 2.4, 5.4, 0, 1, { round: true });
      win(q * 12.4 + d, 15, 53, 1.5, 4, 0, 1, { round: true });
      win(q * 18, 26, 47.5 + d, 2.4, 5.4, q, 0, { round: true });
      win(q * 12.4 + d, 26, 42, 2.4, 5.4, 0, -1, { round: true });
    }
    win(q * 12.4, 4, 53, 2, 4, 0, 1, { round: true });
  }
  for (let i = 0; i < 4; i++)
    block(-15 + i * 1.4, 15 - i * 1.4, 0.4, 0.8 + i * 0.5, 53, 60 - i * 1.7, lt);
  return s.out;
}

/** Coimbra: the fortress church, battlements all round, deep porch and window one over the other. */
function seVelha(): Parts {
  const st: RGB = named([226, 190, 130], S.stone);
  const lt: RGB = named([240, 212, 160], S.stone);
  const s = site(0.00265);
  const { block, win } = s;
  const crown = (x0: number, x1: number, z0: number, z1: number, y: number, step = 2.7) => {
    const tooth = (x: number, z: number) => {
      s.add(box(1.3 * s.u, 1.2 * s.u, 1.3 * s.u), lt, x, y, z);
      s.add(cone(0.94 * s.u, 1.2 * s.u, 4), lt, x, y + 1.2, z, Math.PI / 4);
    };
    const [nx, nz] = [Math.round((x1 - x0) / step), Math.round((z1 - z0) / step)];
    for (let i = 0; i <= nx; i++)
      for (const z of [z0 + 0.65, z1 - 0.65]) tooth(x0 + 0.65 + ((x1 - x0 - 1.3) * i) / nx, z);
    for (let i = 1; i < nz; i++)
      for (const x of [x0 + 0.65, x1 - 0.65]) tooth(x, z0 + 0.65 + ((z1 - z0 - 1.3) * i) / nz);
  };
  block(-22, 22, 0, 0.8, -30, 36, C.court);
  for (let i = 0; i < 5; i++)
    block(-9 + i * 0.5, 9 - i * 0.5, 0.8, 1.3 + i * 0.5, 28, 34 - i * 1.1, C.pale);
  block(-13.5, 13.5, 0.8, 17, -22, 25, st);
  crown(-13.5, 13.5, -22, 25, 17);
  block(-6, 6, 17, 21, -20, 24, st);
  s.roofZ(-4.8, 4.8, -19, 23, 21, 1.4, C.tile);
  crown(-6, 6, -20, 24, 21);
  // Transept arms and the lantern.
  block(-16.4, 16.4, 0.8, 19, -13, -3, st);
  crown(-16.4, 16.4, -13, -3, 19);
  block(-5.6, 5.6, 21, 27.4, -13.6, -2.4, st);
  block(-6, 6, 27.4, 28, -14, -2, lt);
  s.spire(0, -8, 8.6, 28, 4, C.tile, 4);
  for (const d of [-3, 0, 3])
    for (const q of [-1, 1]) {
      win(q * 5.6, 23, -8 + d, 1.3, 2.2, q, 0, { round: true });
      win(d, 23, -8 + q * 5.6, 1.3, 2.2, 0, q, { round: true });
    }
  for (const q of [-1, 1]) {
    win(q * 16.4, 8, -8, 1.6, 6, q, 0, { round: true });
    for (const z of [2, 9.4, 17]) {
      win(q * 13.5, 1.6, z, 4.4, 8.6, q, 0, { c: [190, 152, 98], round: true });
      win(q * 13.7, 6, z, 1, 3.6, q, 0, { round: true });
    }
    for (const z of [5.7, 13.2, 21.4])
      block(q * 14 - 0.7, q * 14 + 0.7, 0.8, 14, z - 0.7, z + 0.7, lt);
    block(q * 12.2 - 1.7, q * 12.2 + 1.7, 0.8, 18.6, 23, 26.4, st);
    crown(q * 12.2 - 1.7, q * 12.2 + 1.7, 23, 26.4, 18.6, 2);
    win(q * 8.6, 8, 25, 1.1, 4.4, 0, 1, { round: true });
  }
  // The projecting porch.
  block(-6.2, 6.2, 0.8, 21.4, 23, 29, lt);
  crown(-6.2, 6.2, 23, 29, 21.4, 2.5);
  for (const [y, w, h] of [
    [2.9, 8, 4.4],
    [12, 7.4, 3.4],
  ] as const) {
    win(0, y, 29, w, h, 0, 1, { c: [190, 152, 98], round: true });
    win(0, y, 29.4, w * 0.76, h, 0, 1, { c: lt, round: true });
    win(0, y, 29.7, w * 0.54, h, 0, 1, { c: y < 5 ? C.wood : C.shade, round: true });
  }
  block(-6.4, 6.4, 11, 11.6, 23, 29.4, lt);
  // The three rounded apses.
  for (const [x, r, h] of [
    [0, 5.6, 16],
    [-9.4, 3.6, 12],
    [9.4, 3.6, 12],
  ] as const) {
    s.drum(x, -22, r, 0.8, h, st, 14);
    s.spire(x, -22, r * 1.06, h, 2.4, C.tile, 14);
    win(x, h * 0.5, -22 - r, 1.1, 3, 0, -1, { round: true });
  }
  for (const [x, z] of [
    [-19, 28],
    [19, 30],
    [19.6, 8],
  ] as const)
    s.out.push(...treeOf(x * s.u, z * s.u, 0.018, x < 0 ? 'cypress' : 'round', 0.8 * s.u));
  return s.out;
}

/** Venice: five high lead domes, five gilded doorways under ogee crowns, the brick bell tower. */
function stMarks(): Parts {
  const st: RGB = named([236, 222, 196], S.plaster);
  const lt: RGB = named([250, 242, 226], S.plaster);
  const brick: RGB = named([170, 114, 94], S.brick);
  const lead: RGB = [128, 142, 158];
  const s = site(0.00205);
  const { block, pin, win } = s;
  block(-34, 34, 0, 0.6, -40, 58, C.court);
  block(-27, 27, 0.6, 20.4, -34, 30, brick);
  block(-27.6, 27.6, 20.4, 21.2, -34.6, 30, lead);
  block(-31, 31, 0.6, 12, 0, 38, st);
  block(-31.5, 31.5, 12, 13, -0.5, 38.5, lt);
  block(-27, 27, 13, 21.4, 8, 31, st);
  block(-26, 26, 21.4, 22, 8, 30, lead);
  const cap = (x: number, z: number, r: number) => {
    s.drum(x, z, r * 0.96, 20.4, 25.4, st, 18);
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * TAU;
      s.out.push(
        part(
          box(1.1 * s.u, 2.8 * s.u, 0.0012),
          C.shade,
          [(x + Math.sin(t) * r * 0.96) * s.u, 21.8 * s.u, (z + Math.cos(t) * r * 0.96) * s.u],
          t,
        ),
      );
    }
    s.cap(x, z, r, 25.4, lead, 1.24, 20);
    const top = 25.4 + r * 1.24;
    s.drum(x, z, r * 0.2, top - 0.5, top + 1.8, lead, 8);
    s.out.push(
      part(ONION, lead, [x * s.u, (top + 1.8) * s.u, z * s.u], 0, [
        r * 0.27 * s.u,
        r * 0.3 * s.u,
        r * 0.27 * s.u,
      ]),
    );
    s.add(box(0.001, 0.0066, 0.001), C.gold, x, top + 1.8 + r * 0.38, z);
    s.add(box(0.0044, 0.001, 0.001), C.gold, x, top + 4 + r * 0.38, z);
  };
  cap(0, -2, 9);
  cap(0, -23, 7.2);
  cap(-19, -2, 7.4);
  cap(19, -2, 7.4);
  cap(0, 18.4, 8);
  for (const x of [-9, 0, 9]) {
    s.drum(x, -34, x ? 3.6 : 5.6, 0.6, x ? 13 : 19, brick, 14);
    s.cap(x, -34, x ? 3.6 : 5.6, x ? 13 : 19, lead, 0.6, 14);
  }
  // The front: doorways below, lunettes with ogee crowns above, small spires between.
  const arch = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    sx: number,
    big: boolean,
  ) => {
    const sz = sx ? 0 : 1;
    win(x, y, z, w, h, sx, sz, { c: lt, round: true });
    const k = 0.3;
    win(x + sx * k, y, z + sz * k, w * 0.78, h, sx, sz, { c: C.gold, round: true });
    if (big)
      win(x + sx * 2 * k, y, z + sz * 2 * k, w * 0.5, h * 0.72, sx, sz, {
        c: C.shade,
        round: true,
      });
  };
  const bays = [-24, -12.6, 0, 12.6, 24];
  for (const x of bays) {
    arch(x, 0.6, 38, x ? 9.4 : 11, x ? 5.2 : 6, 0, true);
    for (const q of [-1, 1])
      for (const d of [4.6, 5.8])
        s.add(
          cyl(0.42 * s.u, 0.46 * s.u, 5.4 * s.u, 6),
          q > 0 ? C.greenTile : C.red,
          x + q * d,
          0.6,
          38.9,
        );
    const x2 = x * 0.92;
    const [w, y] = [x ? 9.6 : 11.4, 13];
    arch(x2, y, 31, w * 0.92, 4.4, 0, !x);
    // The crown over the round arch: a pointed cap with a gilded tip.
    const top = y + 4.4 + w * 0.46;
    s.out.push(
      part(
        cone(w * 0.34 * s.u, 4.4 * s.u, 4),
        lt,
        [x2 * s.u, (top - 1.6) * s.u, 30.6 * s.u],
        Math.PI / 4,
        [1, 1, 0.3],
      ),
    );
    s.add(cone(0.6 * s.u, 2 * s.u, 5), C.gold, x2, top + 2.4, 30.6);
  }
  for (const x of [-27, -17, -6.4, 6.4, 17, 27]) pin(x, 21, 30.6, 9, lt, 2);
  for (let i = 0; i < 21; i++) s.add(box(0.4 * s.u, 1.6 * s.u, 0.4 * s.u), lt, -30 + i * 3, 13, 38);
  block(-30.4, 30.4, 14.5, 14.9, 37.8, 38.3, lt);
  for (const x of [-3.4, -1.2, 1.2, 3.4]) {
    s.add(box(0.9 * s.u, 1.3 * s.u, 2.8 * s.u), C.gold, x, 14.4, 35.4);
    s.add(box(0.7 * s.u, 2 * s.u, 0.8 * s.u), C.gold, x, 15.2, 36.8);
    s.add(box(0.8 * s.u, 1.2 * s.u, 0.5 * s.u), C.gold, x, 13.2, 36.2);
  }
  for (const q of [-1, 1]) {
    for (const z of [7, 18, 29]) arch(q * 31, 0.6, z, 8, 5, q, true);
    for (const z of [-26, -14]) win(q * 27, 9, z, 3, 5, q, 0, { round: true });
    for (const z of [14, 24]) arch(q * 27, 13, z, 7.4, 3.6, q, false);
    pin(q * 27, 21, 9, 9, lt, 2);
    // Cross arms under the side domes.
    block(q > 0 ? 12 : -28, q > 0 ? 28 : -12, 0.6, 21, -11, 7, st);
  }
  // The bell tower standing by itself in the square.
  const [tx, tz] = [47, 36];
  block(tx - 9, tx + 9, 0, 1, tz - 9, tz + 9, C.court);
  block(tx - 6, tx + 6, 0.6, 50, tz - 6, tz + 6, brick);
  for (const d of [-4.6, -1.5, 1.5, 4.6]) {
    block(tx + d - 0.5, tx + d + 0.5, 0.6, 48, tz - 6.4, tz + 6.4, brick);
    block(tx - 6.4, tx + 6.4, 0.6, 48, tz + d - 0.5, tz + d + 0.5, brick);
  }
  block(tx - 6.8, tx + 6.8, 50, 51.4, tz - 6.8, tz + 6.8, lt);
  block(tx - 6, tx + 6, 51.4, 58, tz - 6, tz + 6, lt);
  for (const d of [-3.6, -1.2, 1.2, 3.6]) {
    block(tx + d - 0.8, tx + d + 0.8, 52, 57, tz - 6.2, tz + 6.2, C.shade);
    block(tx - 6.2, tx + 6.2, 52, 57, tz + d - 0.8, tz + d + 0.8, C.shade);
  }
  block(tx - 6.8, tx + 6.8, 58, 59.2, tz - 6.8, tz + 6.8, lt);
  s.spire(tx, tz, 8.6, 59.2, 15, C.greenTile, 4);
  s.add(cone(0.8 * s.u, 4 * s.u, 6), C.gold, tx, 73.4, tz);
  return put(s.out, -0.012, 0, -0.012);
}

/** Stonehenge: the broken ring of grey stones, its great gateways, bank, ditch and grazing. */
function stonehenge(): Parts {
  const turf: RGB = [128, 142, 82];
  const tones: RGB[] = [
    named([176, 174, 170], S.stone),
    named([190, 183, 170], S.stone),
    named([160, 160, 158], S.stone),
  ];
  const out: Parts = [
    part(cyl(0.128, 0.134, 0.0032, 44), turf),
    part(cyl(0.116, 0.116, 0.0036, 44), [98, 112, 64]),
    part(cyl(0.111, 0.111, 0.0042, 44), [138, 150, 90]),
  ];
  const g0 = 0.0042;
  let n = 0;
  /** A rough stone: broad face turned to the middle, narrower and uneven at the top. */
  const stone = (
    x: number,
    z: number,
    w: number,
    h: number,
    t: number,
    turn: number,
    tilt = 0,
  ): void => {
    n++;
    const g = new THREE.BoxGeometry(w, h, t, 2, 3, 2).toNonIndexed();
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i), p.getY(i) / h + 0.5, p.getZ(i)];
      const r = Math.sin(a * 900 + b * 7 + c * 700 + n * 2.1);
      const k = 1 - 0.2 * b + 0.05 * r;
      p.setXYZ(i, a * k, b * h - (b > 0.9 ? Math.abs(a) * 0.14 : 0), c * k);
    }
    g.computeVertexNormals();
    out.push(part(g, tones[n % 3]!, [x, g0 - 0.0006, z], turn, [1, 1, 1], 0, tilt));
  };
  const R = 0.062;
  const at = (deg: number, r = R): [number, number, number] => {
    const t = (deg * Math.PI) / 180;
    return [Math.sin(t) * r, Math.cos(t) * r, t];
  };
  const H = 0.0236;
  // The outer ring, twelve degrees apart; lintels lie where neighbours still stand.
  const standing = [6, 7, 10, 11, 14, 16, 17, 21, 22, 23, 27, 28, 29, 0, 1, 2, 3];
  for (const i of standing) {
    const [x, z, t] = at(i * 12 + 6);
    stone(x, z, 0.0092, H, 0.0054, t);
  }
  for (const i of [28, 29, 0, 1, 2, 10, 21, 22]) {
    const [x, z, t] = at(i * 12 + 12);
    out.push(part(box(0.0142, 0.0042, 0.0058), tones[i % 3]!, [x, g0 + H - 0.0008, z], t));
  }
  // Five gateways in a horseshoe; one has lost its lintel and leans.
  for (const [deg, h, whole] of [
    [180, 0.0405, false],
    [128, 0.036, true],
    [232, 0.036, true],
    [76, 0.0325, true],
    [284, 0.0325, true],
  ] as const) {
    const [x, z, t] = at(deg, 0.037);
    for (const q of [-1, 1]) {
      const [dx, dz] = [Math.cos(t) * q * 0.0078, -Math.sin(t) * q * 0.0078];
      if (!whole && q > 0) stone(x + dx, z + dz, 0.0116, h * 0.94, 0.0064, t, 0.42);
      else stone(x + dx, z + dz, 0.0116, h, 0.0064, t);
    }
    if (whole) out.push(part(box(0.0282, 0.0058, 0.0078), tones[1]!, [x, g0 + h - 0.0008, z], t));
  }
  // Bluestones, small, within and between.
  for (let i = 0; i < 13; i++) {
    const [x, z, t] = at(i * 27.7 + 14, 0.05);
    if (i % 5 !== 3) stone(x, z, 0.0042, 0.0098 + (i % 3) * 0.0016, 0.0034, t);
  }
  for (let i = 0; i < 7; i++) {
    const [x, z, t] = at(96 + i * 28, 0.0245);
    stone(x, z, 0.0038, 0.012, 0.0032, t);
  }
  // Fallen stones, the altar slab and the outlying stone on the avenue.
  for (const [x, z, w, t] of [
    [-0.008, -0.012, 0.024, 0.2],
    [0.05, 0.05, 0.024, 0.9],
    [-0.056, 0.012, 0.022, 1.5],
    [-0.072, -0.022, 0.02, 0.4],
    [0.022, 0.074, 0.02, 2.2],
  ] as const)
    out.push(part(box(w, 0.0048, 0.0088), tones[2]!, [x, g0, z], t, [1, 1, 1], 0, 0.04));
  out.push(part(box(0.012, 0.0008, 0.018), [150, 160, 104], [0, 0.0038, 0.1195]));
  stone(0.004, 0.121, 0.0088, 0.0195, 0.007, 0.3, 0.12);
  // Sheep.
  for (const [x, z, t] of [
    [0.086, 0.052, 0.4],
    [0.093, 0.041, 2],
    [0.078, 0.064, 1],
    [-0.09, 0.05, 2.6],
    [-0.082, 0.062, 0.2],
    [-0.096, -0.034, 1.4],
  ] as const)
    out.push(
      ...put(
        [
          part(new THREE.IcosahedronGeometry(0.0021, 1), C.lime, [0, 0.0032, 0], 0, [1.5, 1, 1]),
          part(box(0.0014, 0.0014, 0.0012), C.shade, [0.0034, 0.003, 0]),
          part(box(0.0034, 0.0016, 0.0016), C.shade),
        ],
        x,
        g0,
        z,
        t,
      ),
    );
  return out;
}

/** Strasbourg: rose-red front with a single stepped openwork spire, a long nave of green copper. */
function strasbourgMinster(): Parts {
  const st: RGB = named([206, 136, 112], S.stone);
  const lt: RGB = named([228, 168, 142], S.stone);
  const roof: RGB = named([98, 130, 112], S.slate);
  const s = site(0.00142);
  const { block, pin, win, roofZ, roofX, flyer, lean, spire } = s;
  block(-34, 34, 0, 0.8, -62, 66, C.court);
  block(-8.6, 8.6, 0, 32, -30, 44, st);
  roofZ(-9.4, 9.4, -30, 44, 32, 13, roof);
  for (const q of [-1, 1]) {
    block(q > 0 ? 8.6 : -20, q > 0 ? 20 : -8.6, 0, 14, -22, 44, st);
    lean(q * 20.6, q * 8.6, -22, 44, 14, 5, roof);
    for (let i = 0; i < 7; i++) {
      const z = -14 + i * 9;
      flyer(q * 8.6, 28, q * 20.6, 19, z, lt, 8);
      if (i < 6) {
        win(q * 8.6, 21, z + 4.5, 4.4, 6, q, 0, { c: GLASS });
        win(q * 20, 3, z + 4.5, 4, 6, q, 0, { c: GLASS });
      }
    }
  }
  // Transept, low crossing tower and choir.
  block(-28, 28, 0, 28, -44, -22, st);
  roofX(-28.6, 28.6, -44.8, -21.2, 28, 13, roof);
  for (const q of [-1, 1]) {
    for (const z of [-38, -28]) {
      win(q * 28, 0, z, 4, 5, q, 0, { c: C.wood, round: true });
      s.rose(q * 28, 20, z, 3.2, q, 0, GLASS, lt);
    }
    for (const z of [-44, -33, -22]) pin(q * 28, 27, z, 12, lt, 2.4);
  }
  s.drum(0, -33, 11, 34, 45, st, 8);
  spire(0, -33, 11.8, 45, 12, roof);
  s.drum(0, -46, 9, 0, 27, st, 12);
  spire(0, -46, 9.8, 27, 9, roof, 12);
  // The great front: buttresses, gabled doors, rose, harp-string shafts.
  block(-25.6, 25.6, 0, 66, 44, 58, st);
  for (const y of [21, 43, 65]) block(-26.2, 26.2, y, y + 1.3, 43.6, 58.8, lt);
  for (const x of [-17, 0, 17]) {
    win(x, 0, 58, 8, x ? 8 : 10, 0, 1, { c: lt });
    win(x, 0, 58.5, 5.2, x ? 7 : 9, 0, 1, { c: C.wood });
    s.out.push(
      part(
        cone(6.4 * s.u, 12 * s.u, 4),
        lt,
        [x * s.u, (x ? 12 : 14.6) * s.u, 58.6 * s.u],
        Math.PI / 4,
        [1, 1, 0.16],
      ),
    );
  }
  s.add(box(17 * s.u, 17 * s.u, 0.0012), C.red, 0, 24, 58.1);
  s.rose(0, 32.6, 58.7, 7, 0, 1, [104, 58, 92], lt);
  for (const x of [-17, 17])
    for (const y of [25, 47]) {
      win(x, y, 58, 7, 9, 0, 1);
      for (const d of [-1.8, 0, 1.8]) s.add(box(0.5 * s.u, 14 * s.u, 0.0022), lt, x + d, y, 58);
    }
  for (const x of [-5, 0, 5]) win(x, 47, 58, 2.8, 11, 0, 1);
  for (const q of [-1, 1]) for (const y of [4, 25, 47]) win(q * 25.6, y, 51, 5, 10, q, 0);
  for (const x of [-25, -9.4, 9.4, 25]) {
    block(x - 1.5, x + 1.5, 0, 62, 57, 60.4, lt);
    for (const y of [21, 42, 61]) pin(x, y, 60, 9, lt, 2.2);
    pin(x, 66, 45, 7, lt, 2);
  }
  // The octagon with its four stair turrets, then the spire in steps.
  const [X, Z] = [-16.4, 51];
  s.drum(X, Z, 7.6, 66, 100, st, 8);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU;
    for (const [y, h] of [
      [69, 18],
      [89.6, 7.4],
    ] as const)
      s.out.push(
        part(
          box(3.3 * s.u, h * s.u, 0.0014),
          C.shade,
          [(X + Math.sin(t) * 7.02) * s.u, y * s.u, (Z + Math.cos(t) * 7.02) * s.u],
          t,
        ),
      );
  }
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    s.drum(X + a * 6.9, Z + b * 6, 2, 66, 97, lt, 6);
    for (const y of [71, 78, 85, 92]) s.drum(X + a * 6.9, Z + b * 6, 2.08, y, y + 2.6, C.shade, 6);
    spire(X + a * 6.9, Z + b * 6, 2.4, 97, 8, lt, 6);
  }
  s.drum(X, Z, 8.4, 100, 101.4, lt, 8);
  for (let i = 0; i < 7; i++) {
    const r = 7.6 - i;
    const y = 101.4 + i * 5;
    s.drum(X, Z, r, y, y + 5, i % 2 ? st : lt, 8, r - 0.6);
    for (let k = 0; k < 8; k++) {
      const t = (k / 8) * TAU;
      const q = t + Math.PI / 8;
      if (i < 6)
        s.out.push(
          part(
            box(r * 0.36 * s.u, 3 * s.u, 0.0012),
            C.shade,
            [
              (X + Math.sin(t) * (r - 0.2) * 0.924) * s.u,
              (y + 0.9) * s.u,
              (Z + Math.cos(t) * (r - 0.2) * 0.924) * s.u,
            ],
            t,
          ),
        );
      if (i < 5 && k % 2 === 0) pin(X + Math.sin(q) * r, y, Z + Math.cos(q) * r, 5, lt, 1.2);
    }
  }
  s.spire(X, Z, 1.6, 136.4, 6, lt);
  s.add(box(0.0009, 0.0074, 0.0009), C.gold, X, 141, Z);
  s.add(box(0.0042, 0.0009, 0.0009), C.gold, X, 144, Z);
  return s.out;
}

/** Agrigento: the golden Doric temple on its ridge, with almond trees in flower. */
function templeOfConcord(): Parts {
  const st: RGB = named([222, 166, 94], S.stone);
  const rock: RGB = [200, 156, 92];
  const out = mesa(0.13, 0.104, 0.014, 0.8, rock, [176, 152, 88], 4);
  const s = site(0.0031);
  doric(s, {
    w: 17,
    l: 39.4,
    n: 6,
    m: 13,
    h: 6.9,
    d: 1.42,
    st,
    frieze: [198, 142, 78],
    roof: C.tile,
    cella: [150, 104, 58],
  });
  // The arches cut through the inner walls when it became a church.
  for (const q of [-1, 1])
    for (let i = 0; i < 6; i++)
      s.win(q * 17 * 0.33, 0.2, -11 + i * 4.4, 1.8, 3.2, q, 0, { round: true });
  out.push(...put(s.out, 0, 0.0136 + 1.8 * s.u, 0, Math.PI / 2));
  const bloom: RGB = [244, 206, 214];
  for (const [x, z, h] of [
    [-0.088, 0.042, 0.03],
    [-0.066, 0.058, 0.025],
    [0.082, 0.046, 0.032],
    [0.052, 0.06, 0.024],
    [-0.074, -0.054, 0.028],
    [0.02, -0.064, 0.026],
    [0.088, -0.034, 0.027],
  ] as const) {
    out.push(part(cyl(h * 0.045, h * 0.07, h * 0.5, 5), TRUNK, [x, 0.0136, z]));
    for (const [dx, dy, dz, r] of [
      [0, 0.72, 0, 0.27],
      [-0.2, 0.6, 0.1, 0.2],
      [0.2, 0.62, -0.06, 0.2],
    ] as const)
      out.push(
        part(new THREE.IcosahedronGeometry(h * r, 1), dx < 0 ? [250, 226, 230] : bloom, [
          x + dx * h,
          0.0136 + dy * h,
          z + dz * h,
        ]),
      );
  }
  for (const [x, z] of [
    [-0.03, 0.062],
    [0.012, 0.068],
    [-0.02, 0.07],
  ] as const)
    out.push(part(cyl(0.0036, 0.0036, 0.0042, 9), st, [x, 0.0136, z]));
  return out;
}

/** Kraków: the limestone hill with brick walls, stepped gables, towers and the cathedral's spires. */
function wawelCastle(): Parts {
  const brick: RGB = named([166, 108, 90], S.brick);
  const pale: RGB = named([222, 212, 190], S.stone);
  const tile: RGB = named([156, 78, 60], S.tiles);
  const H = 0.026;
  const out = mesa(0.142, 0.118, H, 0.82, [198, 190, 176], [124, 134, 86], 2.6);
  const p: Parts = [];
  // Walls along the brow with round and square towers.
  const N = 16;
  const at = (i: number): [number, number] => {
    const t = (i / N) * TAU;
    const k = 1 + 0.035 * Math.sin(t * 3 + 2.6);
    return [Math.sin(t) * 0.111 * k, Math.cos(t) * 0.092 * k];
  };
  for (let i = 0; i < N; i++) {
    const [[x0, z0], [x1, z1]] = [at(i), at(i + 1)];
    const [len, rot] = [Math.hypot(x1 - x0, z1 - z0), Math.atan2(-(z1 - z0), x1 - x0)];
    p.push(part(box(len * 1.04, 0.0125, 0.004), brick, [(x0 + x1) / 2, 0, (z0 + z1) / 2], rot));
    for (let k = 0; k < 5; k++)
      p.push(
        part(
          box(len / 10, 0.003, 0.004),
          brick,
          [x0 + ((x1 - x0) * (k + 0.5)) / 5, 0.0125, z0 + ((z1 - z0) * (k + 0.5)) / 5],
          rot,
        ),
      );
    if (i % 3 === 1) {
      p.push(
        part(cyl(0.0074, 0.0078, 0.0215, 14), brick, [x0, 0, z0]),
        part(cyl(0.0084, 0.0076, 0.003, 14), pale, [x0, 0.0205, z0]),
      );
      p.push(part(cone(0.0094, 0.0135, 14), tile, [x0, 0.0235, z0]));
    }
  }
  const tower = (
    x: number,
    z: number,
    w: number,
    h: number,
    c: RGB,
    sp: number,
    roof: RGB,
    n = 4,
  ) => {
    p.push(part(box(w, h, w), c, [x, 0, z]), part(box(w * 1.12, 0.002, w * 1.12), pale, [x, h, z]));
    p.push(part(cone(n === 4 ? w * 0.8 : w * 0.56, sp, n), roof, [x, h + 0.002, z], Math.PI / n));
    for (const y of [0.4, 0.62, 0.84])
      for (const d of [-0.22, 0.22])
        p.push(
          part(box(w * 0.14, h * 0.1, w * 1.03), C.shade, [x + d * w, h * y, z]),
          part(box(w * 1.03, h * 0.1, w * 0.14), C.shade, [x, h * y, z + d * w]),
        );
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        p.push(
          part(
            cone(w * 0.12, sp * 0.34, 4),
            pale,
            [x + a * w * 0.46, h + 0.002, z + b * w * 0.46],
            Math.PI / 4,
          ),
        );
    p.push(part(cyl(0.0005, 0.0005, 0.006, 4), C.gold, [x, h + sp, z]));
  };
  // The cathedral: long nave, chapels and three spired towers.
  const s = site(0.00125);
  s.block(-7, 7, 0, 21, -34, 26, brick);
  s.roofZ(-7.8, 7.8, -34, 26, 21, 10, C.copper);
  for (const q of [-1, 1]) {
    s.block(q > 0 ? 7 : -15, q > 0 ? 15 : -7, 0, 11, -34, 26, brick);
    s.lean(q * 15.6, q * 7, -34, 26, 11, 5, C.copper);
    for (let i = 0; i < 6; i++) {
      s.win(q * 15, 2, -28 + i * 9.6, 3, 5, q, 0);
      s.block(q * 15.4 - 1, q * 15.4 + 1, 0, 12, -34 + i * 9.8, -32 + i * 9.8, pale);
      s.win(q * 7, 16.6, -28 + i * 9.6, 2.4, 2.4, q, 0);
    }
  }
  s.block(-9, 9, 0, 20, 25, 27.6, pale);
  s.roofZ(-9, 9, 25, 27.6, 20, 12, pale);
  s.rose(0, 18, 27.6, 4, 0, 1, GLASS, brick);
  s.win(0, 0, 27.6, 4.4, 5, 0, 1, { c: C.wood });
  p.push(...put(s.out, -0.052, 0, 0.014));
  tower(-0.082, 0.034, 0.0175, 0.056, brick, 0.037, C.copper, 8);
  tower(-0.026, 0.046, 0.0125, 0.034, pale, 0.018, C.copper);
  tower(-0.083, -0.018, 0.0155, 0.05, brick, 0.026, C.copper);
  // The palace round its court: gabled brick halls, a stone keep, the corner tower.
  const hall = (x: number, z: number, w: number, d: number, h: number, rot: number, c: RGB) => {
    const g: Parts = [part(box(w, h, d), c), part(gable(w, d * 1.06, d * 0.72), tile, [0, h, 0])];
    for (const q of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        g.push(
          part(box(0.0026, d * (0.2 + i * 0.19), d * (1.02 - i * 0.26)), c, [
            q * (w / 2 - 0.0009),
            h,
            0,
          ]),
        );
      const n = Math.round(w / 0.0078);
      for (let i = 0; i < n; i++)
        for (const y of [0.18, 0.6])
          g.push(
            part(box(0.0024, h * 0.22, 0.001), C.shade, [
              ((i + 0.5) / n - 0.5) * w,
              h * y,
              q * (d / 2 + 0.0002),
            ]),
          );
      for (const e of [-0.24, 0.24])
        g.push(
          part(box(0.001, h * 0.24, 0.0026), C.shade, [q * (w / 2 + 0.0005), h * 0.58, e * d]),
        );
    }
    p.push(...put(g, x, 0, z, rot));
  };
  hall(0.036, -0.05, 0.072, 0.021, 0.026, 0, brick);
  hall(0.071, -0.008, 0.066, 0.021, 0.0285, Math.PI / 2, brick);
  hall(0.018, -0.012, 0.04, 0.016, 0.018, Math.PI / 2, pale);
  hall(0.04, 0.03, 0.036, 0.0165, 0.0195, 0, brick);
  tower(0.082, -0.052, 0.019, 0.054, brick, 0.022, tile);
  tower(0.017, -0.05, 0.0175, 0.05, pale, 0.018, tile);
  tower(0.079, 0.034, 0.015, 0.041, brick, 0.02, tile);
  p.push(part(box(0.034, 0.001, 0.036), C.court, [0.044, 0, -0.01]));
  p.push(
    ...treeOf(0.012, 0.066, 0.018),
    ...treeOf(-0.012, 0.074, 0.016),
    ...treeOf(-0.004, -0.074, 0.018),
  );
  out.push(...put(p, 0, H, 0));
  // The den in the rock, the way up, bushes at the foot.
  out.push(
    part(cyl(0.008, 0.008, 0.012, 12), C.shade, [-0.02, 0.0035, 0.106], 0, [1, 1, 1], Math.PI / 2),
  );
  for (let i = 0; i < 10; i++) {
    const t = 0.34 + i * 0.05;
    const r = 1.03 - (i / 9) * 0.16;
    out.push(
      part(
        box(0.0125, H * ((i + 1) / 10) + 0.0012, 0.0115),
        [186, 176, 156],
        [Math.sin(t) * 0.142 * r, 0, Math.cos(t) * 0.118 * r],
        t,
      ),
    );
  }
  for (const t of [1.6, 2.1, 2.9, 3.7, 4.4, 5.1, 5.7])
    out.push(...treeOf(Math.sin(t) * 0.144, Math.cos(t) * 0.12, 0.018 + 0.003 * Math.sin(t * 5)));
  return out;
}

/** London: the pale square keep with four capped turrets and the chapel's round end, in its ward. */
function whiteTower(): Parts {
  const st: RGB = named([232, 226, 210], S.stone);
  const lt: RGB = named([246, 242, 230], S.plaster);
  const wall: RGB = named([188, 182, 166], S.stone);
  const lead: RGB = [116, 126, 138];
  const s = site(0.00245);
  const { block, win } = s;
  const cren = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    c: RGB,
    step = 2.8,
    w = 1.5,
  ) => {
    const [nx, nz] = [Math.round((x1 - x0) / step), Math.round((z1 - z0) / step)];
    const tooth = (x: number, z: number) => s.add(box(w * s.u, 1.5 * s.u, w * s.u), c, x, y, z);
    for (let i = 0; i <= nx; i++)
      for (const z of [z0 + w / 2, z1 - w / 2]) tooth(x0 + w / 2 + ((x1 - x0 - w) * i) / nx, z);
    for (let i = 1; i < nz; i++)
      for (const x of [x0 + w / 2, x1 - w / 2]) tooth(x, z0 + w / 2 + ((z1 - z0 - w) * i) / nz);
  };
  // Ditch, ward and the curtain wall with its towers.
  const [A, D] = [46, 42];
  block(-A - 7, A + 7, 0, 0.8, -D - 7, D + 7, C.grass);
  block(-A - 5, A + 5, 0, 1.1, -D - 5, D + 5, WATER);
  block(-A, A, 0, 1.6, -D, D, C.grass);
  const g0 = 1.6;
  for (const q of [-1, 1]) {
    block(-A, A, g0, 10, q * D - 1.3, q * D + 1.3, wall);
    block(q * A - 1.3, q * A + 1.3, g0, 10, -D, D, wall);
    for (const x of [-A, 0, A]) {
      if (q > 0 && x === 0) continue;
      s.drum(x, q * D, 4.6, 0.4, 14, wall, 14);
      s.drum(x, q * D, 5.2, 14, 15.6, wall, 14);
      s.add(cyl(4.2 * s.u, 4.2 * s.u, 0.4 * s.u, 14), C.dark, x, 15.6, q * D);
    }
    s.drum(q * A, 0, 4.6, 0.4, 14, wall, 14);
    s.drum(q * A, 0, 5.2, 14, 15.6, wall, 14);
  }
  cren(-A - 1.3, A + 1.3, -D - 1.3, D + 1.3, 10, wall, 4.2, 1.9);
  // The gatehouse and its bridge.
  block(-7, 7, 0.4, 15, D - 4, D + 4, wall);
  cren(-7, 7, D - 4, D + 4, 15, wall, 3, 1.6);
  win(0, 1.6, D + 4, 4, 4, 0, 1, { c: C.wood, round: true });
  block(-2.6, 2.6, 0.6, 1.8, D + 4, D + 9, C.wood);
  // The keep.
  const k = 1.24;
  const [w, d] = [18 * k, 16.4 * k];
  const top = g0 + 31;
  block(-w - 0.8, w + 0.8, g0, g0 + 2.4, -d - 0.8, d + 0.8, st);
  block(-w, w, g0, top, -d, d, st);
  block(-w + 1.6, w - 1.6, top, top + 0.4, -d + 1.6, d - 1.6, lead);
  cren(-w, w, -d, d, top, st, 3, 1.7);
  s.drum(w - 0.4, d - 9, 6.6, g0, top, st, 18);
  s.drum(w - 0.4, d - 9, 6.2, top, top + 0.4, lead, 18);
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * TAU;
    if (Math.sin(t) > -0.1)
      s.add(
        box(1.6 * s.u, 1.5 * s.u, 1.6 * s.u),
        st,
        w - 0.4 + Math.sin(t) * 5.9,
        top,
        d - 9 + Math.cos(t) * 5.9,
      );
  }
  for (const t of [0.5, 1.1, 1.7, 2.3])
    for (const y of [15, 23])
      s.out.push(
        part(
          box(1.8 * s.u, 4.4 * s.u, 0.0014),
          C.shade,
          [(w - 0.4 + Math.sin(t) * 6.6) * s.u, y * s.u, (d - 9 + Math.cos(t) * 6.6) * s.u],
          t,
        ),
      );
  for (const q of [-1, 1]) {
    for (const x of [-0.5, 0, 0.5])
      block(x * w - 1.1, x * w + 1.1, g0, top - 1, q * d - 1, q * d + 1, lt);
    for (const z of [-0.5, 0, 0.5])
      if (q < 0 || z < 0) block(q * w - 1, q * w + 1, g0, top - 1, z * d - 1.1, z * d + 1.1, lt);
    for (const x of [-0.76, -0.25, 0.25, 0.76]) {
      for (const [y, h, ww] of [
        [8.6, 3, 1.3],
        [16.4, 4.2, 2.2],
        [25, 3, 2],
      ] as const) {
        win(x * w, y, q * d, ww, h, 0, q, { round: true });
        if (q < 0 || x < 0) win(q * w, y, x * d, ww, h, q, 0, { round: true });
      }
    }
    // Four turrets, one of them round, under pointed lead caps.
    for (const e of [-1, 1]) {
      const [x, z] = [q * (w - 2.6), e * (d - 2.6)];
      const round = q > 0 && e < 0;
      if (round) s.drum(x, z, 4.2, g0, top + 9, st, 16);
      else block(x - 3.6, x + 3.6, g0, top + 9, z - 3.6, z + 3.6, st);
      if (round) s.drum(x, z, 4.6, top + 8.6, top + 9.6, lt, 16);
      else block(x - 4, x + 4, top + 8.6, top + 9.6, z - 4, z + 4, lt);
      s.spire(x, z, round ? 4.9 : 5.7, top + 9.6, 7, lead, round ? 16 : 4);
      for (const o of [-1, 1]) {
        win(x, top + 2.8, z + o * (round ? 4.2 : 3.6), 1.7, 3, 0, o, { round: true });
        win(x + o * (round ? 4.2 : 3.6), top + 2.8, z, 1.7, 3, o, 0, { round: true });
      }
      s.add(cyl(0.22 * s.u, 0.22 * s.u, 6 * s.u, 4), C.wood, x, top + 16, z);
      if (!round) s.add(box(4 * s.u, 2.4 * s.u, 0.0006), C.lacquer, x + 2, top + 19.2, z);
    }
  }
  // The stair to the raised door, halls and trees of the ward.
  block(-w, -w + 11, g0, 12, d, d + 6, lt);
  cren(-w, -w + 11, d, d + 6, 12, lt, 2.6, 1.3);
  win(-w + 5.5, 6, d + 6, 2, 3, 0, 1, { round: true });
  for (let i = 0; i < 6; i++)
    block(-w + 11 + i * 1.7, -w + 12.7 + i * 1.7, g0, 8.4 - i * 1.1, d + 1, d + 5, lt);
  for (const [x, z, ww, dd] of [
    [34, 14, 9, 26],
    [-34, -10, 9, 30],
  ] as const) {
    block(x - ww / 2, x + ww / 2, g0, 7.4, z - dd / 2, z + dd / 2, C.cream);
    s.roofZ(
      x - ww / 2 - 0.8,
      x + ww / 2 + 0.8,
      z - dd / 2 - 0.6,
      z + dd / 2 + 0.6,
      7.4,
      5.4,
      C.thatch,
    );
  }
  for (const [x, z] of [
    [-33, 26],
    [33, -26],
    [26, 34],
  ] as const)
    s.out.push(...treeOf(x * s.u, z * s.u, 0.024, 'round', g0 * s.u));
  return s.out;
}

export const EUROPE2_MODELS: Readonly<Record<string, MonumentModel>> = {
  milan_cathedral: {
    at: 'centre',
    r: 0.125,
    works: { w: 0.066, d: 0.114, h: 0.082, ground: 0.0016 },
    build: milanCathedral,
  },
  nidaros_cathedral: {
    at: 'centre',
    r: 0.105,
    works: { w: 0.046, d: 0.098, h: 0.12, ground: 0.0014 },
    build: nidarosCathedral,
    replaces: [0, 1],
  },
  notre_dame: {
    at: 'centre',
    r: 0.125,
    works: { w: 0.042, d: 0.108, h: 0.114, ground: 0.0014 },
    build: notreDame,
    replaces: [0, 1],
  },
  novgorod_detinets: {
    base: { round: C.grass, k: 1.2 },
    at: 'centre',
    r: 0.165,
    works: { w: 0.12, d: 0.152, h: 0.096, ground: 0.0026 },
    build: novgorodDetinets,
    replaces: [0, 1],
  },
  palatine_chapel: {
    at: 'centre',
    r: 0.115,
    works: { w: 0.052, d: 0.072, h: 0.116, ground: 0.0018, z: -0.038 },
    build: palatineChapel,
    replaces: [0],
  },
  parthenon: {
    base: { round: C.rock },
    at: 'outside',
    r: 0.155,
    works: { w: 0.042, d: 0.084, h: 0.078, ground: 0.0342, x: 0.026, z: -0.018 },
    build: parthenon,
    replaces: [0],
  },
  saint_sophia_kyiv: {
    at: 'centre',
    r: 0.095,
    works: { w: 0.063, d: 0.066, h: 0.108, ground: 0.0021, z: 0.004 },
    build: saintSophiaKyiv,
    replaces: [0, 1],
  },
  santiago_cathedral: {
    at: 'centre',
    r: 0.115,
    works: { w: 0.06, d: 0.098, h: 0.079, ground: 0.0014 },
    build: santiagoCathedral,
    replaces: [0, 1],
  },
  se_velha_coimbra: {
    at: 'centre',
    r: 0.1,
    works: { w: 0.046, d: 0.074, h: 0.085, ground: 0.0022, z: 0.004 },
    build: seVelha,
  },
  st_marks: {
    at: 'centre',
    r: 0.12,
    works: { w: 0.066, d: 0.078, h: 0.082, ground: 0.0013, x: -0.012, z: -0.012 },
    build: stMarks,
    replaces: [0, 1],
  },
  stonehenge: {
    base: { round: [128, 142, 82] },
    at: 'outside',
    r: 0.135,
    works: { w: 0.072, d: 0.072, h: 0.044, ground: 0.0043 },
    build: stonehenge,
  },
  strasbourg_minster: {
    at: 'centre',
    r: 0.11,
    works: { w: 0.044, d: 0.09, h: 0.198, ground: 0.0013 },
    build: strasbourgMinster,
  },
  temple_of_concord: {
    base: { round: [200, 156, 92] },
    at: 'outside',
    r: 0.13,
    works: { w: 0.07, d: 0.036, h: 0.056, ground: 0.0142 },
    build: templeOfConcord,
  },
  wawel_castle: {
    base: { round: [198, 190, 176] },
    at: 'inside',
    r: 0.145,
    works: { w: 0.096, d: 0.07, h: 0.112, ground: 0.0265 },
    build: wawelCastle,
  },
  white_tower: {
    at: 'inside',
    r: 0.135,
    works: { w: 0.062, d: 0.062, h: 0.118, ground: 0.0042 },
    build: whiteTower,
    replaces: [2],
  },
};
