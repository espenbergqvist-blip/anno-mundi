/** Monument models (Phase 19, W10): north africa. */
import * as THREE from 'three';
import { box, cone, cyl, dome, gable, hip, part, type RGB } from '../geometry.ts';
import { C, MARBLE, S, WATER, mesh, named, palm, put, stairs, treeOf, type Parts } from './kit.ts';
import { crag, lean, sweep } from './modelsSubSaharanAfrica.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
const SAND: RGB = [212, 184, 136];

/** Outline of a horseshoe arch standing on y = 0; `point` draws its crown up. */
function horseshoe(path: THREE.Path, w: number, h: number, point = 0): void {
  const r = w / 2;
  const cy = h - r * (1 + point);
  const n = 14;
  const a0 = -0.62;
  const foot = Math.cos(a0) * r;
  path.moveTo(-foot, 0);
  path.lineTo(foot, 0);
  for (let i = 0; i <= n; i++) {
    const t = a0 + ((Math.PI - 2 * a0) * i) / n;
    path.lineTo(
      Math.cos(t) * r,
      cy + Math.sin(t) * r * (Math.sin(t) > 0 ? 1 + point * Math.sin(t) ** 3 : 1),
    );
  }
  path.lineTo(-foot, 0);
}

/** A dark horseshoe opening within a pale frame, facing +z. */
function horse(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rim: RGB = C.lime,
  fill: RGB = C.shade,
): Parts {
  const face = (k: number, d: number, c: RGB): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    horseshoe(s, w * k, h * (1 + (k - 1) * 0.5));
    return part(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, [x, y, z]);
  };
  return [face(1.34, 0.0009, rim), face(1, 0.0015, fill)];
}

/** Pointed battlements in a row along x (or z). */
function crest(
  out: Parts,
  x: number,
  y: number,
  z: number,
  w: number,
  n: number,
  c: RGB,
  along: 'x' | 'z' = 'x',
  s = 0.0042,
): void {
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * w;
    const [px, pz] = along === 'x' ? [x + u, z] : [x, z + u];
    out.push(
      part(box(along === 'x' ? s : s * 0.55, s, along === 'x' ? s * 0.55 : s), c, [px, y, pz]),
      part(
        cone(s * 0.66, s * 0.62, 4),
        c,
        [px, y + s, pz],
        Math.PI / 4,
        along === 'x' ? [1, 1, 0.55] : [0.55, 1, 1],
      ),
    );
  }
}

/** Hidden floors inside thick masonry, so that it reads as solid wherever it is cut. */
const floors = (
  out: Parts,
  x: number,
  z: number,
  w: number,
  d: number,
  levels: readonly number[],
  c: RGB,
): void => {
  for (const y of levels) out.push(part(box(w, 0.0004, d), c, [x, y - 0.0005, z]));
};

/** Kairouan: the great many-sided basin with its pavilion, the settling basin, the aqueduct. */
function aghlabidBasins(): Parts {
  const st: RGB = named([222, 196, 150], S.stone);
  const lt: RGB = named([238, 218, 178], S.plaster);
  const out: Parts = [part(cyl(0.18, 0.184, 0.0018, 40), SAND, [0, 0, 0], 0, [1, 1, 0.76])];
  const basin = (x: number, z: number, r: number, h: number, n: number, br: number) => {
    const w = r * 0.07 + 0.002;
    const g = [
      part(
        sweep(
          [
            [r, 0],
            [r, h],
          ],
          0,
          TAU,
          n,
        ),
        st,
      ),
      part(
        sweep(
          [
            [r, h],
            [r - w, h],
          ],
          0,
          TAU,
          n,
        ),
        lt,
      ),
      part(
        sweep(
          [
            [r - w, h],
            [r - w, 0.002],
          ],
          0,
          TAU,
          n,
        ),
        st,
      ),
      part(
        sweep(
          [
            [r - w, h * 0.24],
            [r, h * 0.24],
          ].reverse() as [number, number][],
          0,
          TAU,
          n,
        ),
        st,
      ),
      part(
        new THREE.RingGeometry(0, r - w + 0.0004, n, 5),
        WATER,
        [0, h * 0.62, 0],
        0,
        [1, 1, 1],
        -Math.PI / 2,
      ),
    ];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU;
      g.push(part(cyl(br, br * 1.1, h * 1.06, 7), lt, [Math.sin(t) * r, 0, Math.cos(t) * r]));
    }
    out.push(...g.map((q) => q.translate(x, 0, z)));
  };
  basin(0.036, 0, 0.114, 0.019, 48, 0.0031);
  basin(-0.12, 0.034, 0.035, 0.0145, 17, 0.0028);
  // The channel between them and the covered cistern beside.
  out.push(
    part(box(0.024, 0.0125, 0.0095), st, [-0.083, 0, 0.028], 0.2),
    part(box(0.024, 0.0005, 0.0052), WATER, [-0.083, 0.0125, 0.028], 0.2),
  );
  for (let i = 0; i < 2; i++)
    out.push(
      part(box(0.034, 0.0075, 0.0115), st, [-0.128, 0, -0.026 - i * 0.0118]),
      part(
        cyl(0.0056, 0.0056, 0.034, 10),
        lt,
        [-0.145, 0.0072, -0.026 - i * 0.0118],
        0,
        [1, 1, 1],
        0,
        -Math.PI / 2,
      ),
    );
  // The pavilion on its pier in the middle.
  const [px, hp] = [0.036, 0.022];
  out.push(
    part(cyl(0.0112, 0.0122, hp, 16), st, [px, 0, 0]),
    part(cyl(0.0122, 0.0122, 0.0014, 16), lt, [px, hp, 0]),
    part(cyl(0.0056, 0.0056, 0.0125, 10), C.shade, [px, hp + 0.0014, 0]),
  );
  for (let i = 0; i < 8; i++)
    out.push(
      part(cyl(0.0012, 0.0014, 0.0125, 6), lt, [
        px + Math.sin((i / 8) * TAU) * 0.0094,
        hp + 0.0014,
        Math.cos((i / 8) * TAU) * 0.0094,
      ]),
    );
  out.push(
    part(cyl(0.0118, 0.0118, 0.0024, 16), lt, [px, hp + 0.0138, 0]),
    part(dome(0.0104, 14), lt, [px, hp + 0.0161, 0]),
    part(cyl(0.0004, 0.0005, 0.005, 4), C.gold, [px, hp + 0.026, 0]),
  );
  // The aqueduct from the hills.
  for (let i = 0; i < 9; i++) {
    const [x, z] = [0.14 - i * 0.0132, -0.128 + i * 0.0006];
    out.push(
      part(box(0.0036, 0.017, 0.0052), st, [x, 0, z]),
      part(box(0.0134, 0.0046, 0.0056), st, [x - 0.0066, 0.0152, z]),
    );
  }
  out.push(part(box(0.0056, 0.0165, 0.022), st, [0.026, 0, -0.1145]));
  for (const [x, z, h] of [
    [-0.172, -0.02, 0.044],
    [-0.06, 0.126, 0.05],
    [-0.046, 0.128, 0.038],
    [-0.04, -0.127, 0.046],
    [0.166, 0.03, 0.05],
    [0.169, 0.012, 0.04],
    [0.052, 0.127, 0.036],
  ] as const)
    out.push(...palm(x, z, h, x * 60));
  return out;
}

/** Aghmat: the domed reception hall and three long vaulted rooms of the bath. */
function aghmatHammam(): Parts {
  const wall: RGB = named([206, 154, 112], S.brick);
  const plast: RGB = named([222, 178, 136], S.plaster);
  const pale: RGB = named([240, 216, 180], S.plaster);
  const out: Parts = [
    part(box(0.176, 0.0022, 0.122), C.earth, [0, 0, 0]),
    part(box(0.17, 0.0028, 0.03), C.court, [0, 0, 0.044]),
  ];
  const y = 0.002;
  // The hall: square walls, an eight-sided drum, a ribbed dome.
  const [hx, w, h] = [-0.052, 0.056, 0.031];
  out.push(
    part(box(w, h, 0.066), wall, [hx, y, -0.006]),
    part(box(w - 0.004, 0.0008, 0.062), plast, [hx, y + h, -0.006]),
  );
  crest(out, hx, y + h, 0.0255, w, 9, plast);
  crest(out, hx, y + h, -0.0375, w, 9, plast);
  for (const s of [-1, 1])
    crest(out, hx + s * (w / 2 - 0.0013), y + h, -0.006, 0.056, 9, plast, 'z');
  const yd = y + h + 0.0006;
  out.push(
    part(cyl(0.0265, 0.027, 0.0105, 8), plast, [hx, yd, -0.006], Math.PI / 8),
    part(cyl(0.0275, 0.0275, 0.0014, 8), pale, [hx, yd + 0.0102, -0.006], Math.PI / 8),
    part(dome(0.0246, 18), plast, [hx, yd + 0.0114, -0.006], 0, [1, 0.98, 1]),
  );
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU;
    out.push(...put(horse(0, yd + 0.0016, 0.0244, 0.0052, 0.0072, pale), hx, 0, -0.006, t));
  }
  // Ribs over the dome.
  for (let i = 0; i < 4; i++)
    out.push(
      part(
        new THREE.TorusGeometry(0.0246, 0.0008, 4, 18, Math.PI),
        pale,
        [hx, yd + 0.0114, -0.006],
        (i * Math.PI) / 4,
        [1, 0.98, 1],
      ),
    );
  out.push(part(cyl(0.0005, 0.0006, 0.008, 4), C.gold, [hx, yd + 0.0352, -0.006]));
  // The great doorway; the pool of eight sides shines in the porch.
  out.push(
    part(box(0.036, 0.0275, 0.006), plast, [hx, y, 0.029]),
    part(box(0.037, 0.0016, 0.0072), pale, [hx, y + 0.0275, 0.029]),
    ...horse(hx, y, 0.0321, 0.021, 0.0225, pale),
  );
  out.push(
    part(cyl(0.0088, 0.0092, 0.004, 8), MARBLE, [hx, y, 0.0455], Math.PI / 8),
    part(cyl(0.0074, 0.0074, 0.0043, 8), [86, 158, 168], [hx, y, 0.0455], Math.PI / 8),
  );
  // Cold, warm and hot rooms side by side under barrel vaults with star lights.
  for (let i = 0; i < 3; i++) {
    const x = 0.0015 + i * 0.0335;
    const [vw, vd, vh] = [0.0315, 0.08 - i * 0.004, 0.021];
    const z = -0.0125 + i * 0.001;
    out.push(
      part(box(vw, vh, vd), wall, [x, y, z]),
      part(
        new THREE.CylinderGeometry(vw / 2, vw / 2, vd, 14, 1, false, Math.PI / 2, Math.PI),
        i % 2 ? plast : wall,
        [x, y + vh, z],
        0,
        [1, 1, 0.86],
        Math.PI / 2,
      ),
    );
    for (const s of [-1, 1])
      out.push(
        part(
          new THREE.CylinderGeometry(
            vw / 2 + 0.0008,
            vw / 2 + 0.0008,
            0.002,
            14,
            1,
            false,
            Math.PI / 2,
            Math.PI,
          ),
          pale,
          [x, y + vh, z + s * (vd / 2 - 0.0006)],
          0,
          [1, 1, 0.86],
          Math.PI / 2,
        ),
      );
    for (let k = 0; k < 6; k++)
      out.push(
        part(cyl(0.0024, 0.0028, 0.0022, 6), pale, [
          x,
          y + vh + vw * 0.42,
          z + (k / 5 - 0.5) * vd * 0.78,
        ]),
        part(cyl(0.0015, 0.0015, 0.0025, 6), C.shade, [
          x,
          y + vh + vw * 0.42,
          z + (k / 5 - 0.5) * vd * 0.78,
        ]),
      );
    out.push(
      ...horse(x, y, z + vd / 2 + 0.0006, 0.0082, 0.014, pale),
      part(
        cyl(0.0024, 0.0024, 0.0014, 8),
        C.shade,
        [x, y + vh + 0.0026, z + vd / 2 + 0.0004],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  }
  // The furnace yard with its chimney and stacked wood.
  out.push(
    part(box(0.013, 0.014, 0.034), wall, [0.092, y, -0.022]),
    part(lean(0.0082, 0.0082, 0.05, 0.8), wall, [0.0925, y, -0.034]),
    part(box(0.0086, 0.0024, 0.0086), pale, [0.0925, y + 0.0498, -0.034]),
  );
  for (let i = 0; i < 6; i++)
    out.push(
      part(
        cyl(0.0014, 0.0014, 0.012, 5),
        C.wood,
        [0.09 + (i % 3) * 0.0029, y + 0.0014 + Math.floor(i / 3) * 0.0027, 0.0025],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  out.push(
    ...palm(0.084, 0.054, 0.046, 1),
    ...palm(-0.086, 0.05, 0.042, 2),
    ...treeOf(-0.092, -0.046, 0.034, 'cypress'),
    ...treeOf(-0.092, -0.034, 0.03, 'cypress'),
    ...treeOf(0.066, 0.056, 0.02),
    ...treeOf(0.05, 0.057, 0.018),
  );
  return out;
}

/** A small ship: hull, mast and slanting sail, its bow towards +x. */
function vessel(x: number, y: number, z: number, l: number, rot: number, sail: boolean): Parts {
  const g: Parts = [
    part(
      new THREE.SphereGeometry(1, 10, 4, 0, TAU, Math.PI / 2, Math.PI / 2),
      C.wood,
      [0, l * 0.15, 0],
      0,
      [l / 2, l * 0.17, l * 0.13],
    ),
    part(box(l * 0.62, l * 0.02, l * 0.17), named([172, 132, 88], S.planks), [0, l * 0.13, 0]),
    part(cyl(l * 0.012, l * 0.02, l * 0.62, 5), C.wood, [l * 0.04, l * 0.12, 0]),
  ];
  if (sail)
    g.push(
      part(
        mesh([
          [l * 0.42, l * 0.24, 0.0002],
          [-l * 0.36, l * 0.9, 0.0002],
          [-l * 0.3, l * 0.26, l * 0.09],
          [l * 0.42, l * 0.24, -0.0002],
          [-l * 0.3, l * 0.26, l * 0.09],
          [-l * 0.36, l * 0.9, -0.0002],
        ]),
        C.lime,
      ),
    );
  return put(g, x, y, z, rot);
}

/** Salé: the sea gate, its canal and the walled yard where ships are built. */
function babAlMrisa(): Parts {
  const st: RGB = named([214, 166, 108], S.stone);
  const lt: RGB = named([234, 198, 146], S.plaster);
  const out: Parts = [part(box(0.21, 0.003, 0.186), SAND, [0, 0, 0])];
  // Canal from the river through the gate into the basin, between stone quays.
  out.push(
    part(box(0.05, 0.0046, 0.1), st, [0, 0, 0.043]),
    part(box(0.044, 0.005, 0.1005), WATER, [0, 0, 0.0432]),
    part(box(0.104, 0.0046, 0.062), st, [0, 0, -0.036]),
    part(box(0.098, 0.005, 0.056), WATER, [0, 0, -0.036]),
  );
  const y = 0.003;
  const [zg, W, H, D] = [0.05, 0.088, 0.078, 0.02];
  // The gate wall pierced by a great pointed horseshoe.
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0);
  s.lineTo(W / 2, 0);
  s.lineTo(W / 2, H);
  s.lineTo(-W / 2, H);
  s.lineTo(-W / 2, 0);
  const wall = (
    w: number,
    h: number,
    z: number,
    d: number,
    c: RGB,
    outer?: [number, number],
  ): void => {
    const sh = outer ? new THREE.Shape() : s.clone();
    if (outer) horseshoe(sh, outer[0], outer[1], 0.24);
    const hole = new THREE.Path();
    horseshoe(hole, w, h, 0.24);
    sh.holes = [hole];
    out.push(part(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), c, [0, y, z]));
  };
  wall(0.054, 0.061, zg - D / 2, D, st);
  for (const q of [0, Math.PI]) {
    // Raised rings of voussoirs, the carved frame and the inscribed band, on both faces.
    const n0 = out.length;
    wall(0.0545, 0.0614, D / 2, 0.0012, lt, [0.068, 0.0695]);
    out.push(part(box(W, 0.0052, 0.0016), lt, [0, y + H - 0.0078, D / 2 + 0.0006]));
    for (const e of [-1, 1]) {
      out.push(
        part(
          cyl(0.0036, 0.0036, 0.0016, 10),
          lt,
          [e * 0.0355, y + 0.054, D / 2 - 0.0002],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
        part(
          cyl(0.0022, 0.0022, 0.002, 8),
          RED,
          [e * 0.0355, y + 0.054, D / 2 - 0.0002],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
      for (let i = 0; i < 2; i++)
        out.push(
          part(
            box(0.005, 0.005, 0.001),
            lt,
            [e * 0.0355, y + 0.0605, D / 2 + 0.0001],
            0,
            [1, 1, 1],
            0,
            Math.PI / 4,
          ),
        );
    }
    for (let i = 0; i < 13; i++) {
      const t = -1.5 + i * 0.25;
      out.push(
        part(
          box(0.0011, 0.0075, 0.0004),
          st,
          [
            Math.sin(t) * 0.0276,
            y + 0.0355 + Math.cos(t) * 0.0276 * (Math.cos(t) > 0 ? 1 + 0.24 * Math.cos(t) ** 3 : 1),
            D / 2 + 0.0011,
          ],
          0,
          [1, 1, 1],
          0,
          -t,
        ),
      );
    }
    put(out.slice(n0), 0, 0, zg, q);
  }
  for (const e of [-1, 1])
    floors(out, e * 0.0357, zg, 0.0164, D - 0.0006, [0.0274, 0.035, 0.043], lt);
  floors(out, 0, zg, W - 0.0006, D - 0.0006, [0.0672, 0.072], lt);
  for (const e of [-1, 1]) floors(out, e * 0.038, zg, 0.0118, D - 0.0006, [0.052, 0.0625], lt);
  crest(out, 0, y + H, zg + D / 2 - 0.0016, W, 11, lt, 'x', 0.0052);
  crest(out, 0, y + H, zg - D / 2 + 0.0016, W, 11, lt, 'x', 0.0052);
  // The flanking bastions, higher than the gate.
  for (const e of [-1, 1]) {
    const x = e * (W / 2 + 0.0095);
    out.push(
      part(box(0.0205, H + 0.012, 0.03), st, [x, y, zg]),
      part(box(0.0213, 0.0016, 0.0308), lt, [x, y + H + 0.0065, zg]),
    );
    for (const f of [-1, 1])
      crest(out, x, y + H + 0.012, zg + f * 0.0137, 0.0205, 3, lt, 'x', 0.0046);
    for (const f of [-1, 1])
      crest(out, x + f * 0.0092, y + H + 0.012, zg, 0.021, 3, lt, 'z', 0.0046);
    out.push(part(box(0.0135, 0.0165, 0.001), lt, [x, y + 0.056, zg + 0.0151]));
    for (let i = 0; i < 4; i++)
      out.push(
        part(
          box(0.0038, 0.0038, 0.0008),
          st,
          [x + ((i % 2) - 0.5) * 0.0058, y + 0.0575 + Math.floor(i / 2) * 0.0066, zg + 0.0156],
          0,
          [1, 1, 1],
          0,
          Math.PI / 4,
        ),
      );
    out.push(...horse(x, y + 0.03, zg + 0.0152, 0.0042, 0.0078, lt));
    floors(out, x, zg, 0.02, 0.0295, [0.0274, 0.035, 0.043, 0.052, 0.0625, 0.072, 0.082], lt);
    // The town wall round the yard.
    const run = (cx: number, cz: number, w: number, d: number, n: number) => {
      out.push(part(box(w, 0.031, d), st, [cx, y, cz]));
      floors(out, cx, cz, w - 0.0004, d - 0.0004, [0.0274], lt);
      crest(out, cx, y + 0.031, cz, Math.max(w, d), n, lt, w > d ? 'x' : 'z', 0.0042);
    };
    run(e * 0.082, zg, 0.036, 0.008, 5);
    run(e * 0.0985, -0.016, 0.008, 0.122, 15);
    out.push(
      part(box(0.017, 0.04, 0.017), st, [e * 0.0985, y, zg]),
      part(box(0.017, 0.04, 0.017), st, [e * 0.0985, y, -0.082]),
    );
    crest(out, e * 0.0985, y + 0.04, zg + 0.0068, 0.017, 3, lt);
    crest(out, e * 0.0985, y + 0.04, -0.0755, 0.017, 3, lt);
    crest(out, e * 0.0985, y + 0.04, zg - 0.0068, 0.017, 3, lt);
    // Long sheds where hulls lie on the slips.
    out.push(
      part(box(0.018, 0.013, 0.044), C.lime, [e * 0.077, y, -0.038]),
      part(gable(0.047, 0.0225, 0.0075), C.greenTile, [e * 0.077, y + 0.013, -0.038], Math.PI / 2),
    );
    for (let i = 0; i < 4; i++)
      out.push(
        ...put(
          horse(0, 0, 0, 0.0066, 0.0096),
          e * 0.0678,
          y,
          -0.0545 + i * 0.011,
          -e * (Math.PI / 2),
        ),
      );
  }
  out.push(part(box(0.19, 0.031, 0.008), st, [0, y, -0.082]));
  floors(out, 0, -0.082, 0.1896, 0.0076, [0.0274], lt);
  for (const x of [-0.0985, 0.0985])
    for (const z of [zg, -0.082]) floors(out, x, z, 0.0166, 0.0166, [0.0274, 0.036], lt);
  crest(out, 0, y + 0.031, -0.082, 0.176, 22, lt);
  out.push(
    ...vessel(-0.022, 0.0044, -0.038, 0.034, 0.25, true),
    ...vessel(0.024, 0.0044, -0.03, 0.03, -0.3, false),
    ...vessel(0, 0.0044, 0.08, 0.034, -Math.PI / 2, true),
  );
  return out;
}

const RED: RGB = [150, 72, 52];

/** Karnak: half-fallen gateways, the hall of columns, obelisks, the lake; sand over all. */
function karnak(): Parts {
  const st: RGB = named([208, 176, 128], S.stone);
  const lt: RGB = named([226, 200, 156], S.stone);
  const mud: RGB = named([172, 134, 96], S.mud);
  const out: Parts = [part(cyl(0.2, 0.206, 0.0018, 40), SAND, [0, 0, 0], 0, [0.82, 1, 1.02])];
  const y = 0.0016;
  // One wing of a gateway; `cut` lowers its top step by step where it has fallen.
  const wing = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    cut: readonly number[],
    side: 1 | -1,
  ): void => {
    const n = cut.length;
    for (let i = 0; i < n; i++) {
      const hh = h * cut[i]!;
      const x0 = -w / 2 + (w * (i + 0.5)) / n;
      out.push(
        part(
          lean(w / n + (i === n - 1 ? 0 : 0.0004), d, hh, 1, 1 - (0.42 * hh) / h),
          i % 2 ? st : lt,
          [x + side * x0, y, z],
        ),
      );
    }
    for (const q of [0.0268, 0.036, 0.046])
      for (let i = 0; i < n; i++)
        if (q < h * cut[i]!)
          floors(
            out,
            x + side * (-w / 2 + (w * (i + 0.5)) / n),
            z,
            w / n,
            d * (1 - (0.42 * q) / h) - 0.0004,
            [q],
            lt,
          );
    if (cut.every((c) => c === 1))
      out.push(
        part(box(w * 1.04, 0.0042, d * 0.76), lt, [x, y + h, z]),
        part(
          cyl(0.0016, 0.0016, w * 1.02, 6),
          st,
          [x - w * 0.51, y + h - 0.0004, z + d * 0.33],
          0,
          [1, 1, 1],
          0,
          -Math.PI / 2,
        ),
      );
    // Grooves for the flag masts and rows of worn carving.
    for (const u of [-0.24, 0.22])
      out.push(
        part(
          box(0.0036, h * 0.62, 0.0014),
          C.dark,
          [x + u * w, y, z + d * 0.47],
          0,
          [1, 1, 1],
          (-0.2 * d) / h,
        ),
      );
  };
  const z1 = 0.098;
  wing(-0.041, z1, 0.058, 0.02, 0.058, [1, 1, 1, 1], 1);
  wing(0.041, z1, 0.058, 0.02, 0.058, [0.98, 0.9, 0.7, 0.52, 0.36], 1);
  out.push(
    part(box(0.005, 0.034, 0.016), lt, [-0.0095, y, z1]),
    part(box(0.005, 0.03, 0.016), lt, [0.0095, y, z1]),
    part(box(0.024, 0.005, 0.015), lt, [0, y + 0.0335, z1]),
  );
  // The first court: galleries at its sides, one tall column left of ten.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0055, 0.0185, 0.062), st, [s * 0.066, y, 0.056]),
      part(box(0.0125, 0.0028, 0.058), lt, [s * 0.0605, y + 0.0165, 0.056]),
    );
    for (let i = 0; i < 6; i++)
      out.push(part(cyl(0.0022, 0.0027, 0.0165, 7), lt, [s * 0.056, y, 0.031 + i * 0.01]));
  }
  out.push(
    part(cyl(0.0032, 0.0036, 0.037, 9), lt, [0.012, y, 0.062]),
    part(cyl(0.0062, 0.0032, 0.0052, 9), lt, [0.012, y + 0.037, 0.062]),
  );
  for (const [x, z] of [
    [-0.012, 0.062],
    [-0.012, 0.048],
    [0.012, 0.048],
  ] as const)
    out.push(part(cyl(0.0036, 0.004, 0.006, 9), st, [x, y, z]));
  const z2 = 0.02;
  wing(-0.037, z2, 0.05, 0.015, 0.044, [0.46, 0.7, 0.92, 1], 1);
  wing(0.037, z2, 0.05, 0.015, 0.044, [1, 0.86, 0.94, 0.6], 1);
  // The great hall (plain colours: the shafts are too slim for a stone pattern): two rows of giants down the middle, ranks of lesser columns beside them.
  const col = (x: number, z: number, r: number, h: number, open: boolean) => {
    out.push(
      part(cyl(r * 0.88, r, h, 7), [222, 194, 148], [x, y, z]),
      part(open ? cyl(r * 1.9, r * 0.9, r * 1.6, 7) : cyl(r * 0.86, r * 1.24, r * 1.5, 7), st, [
        x,
        y + h,
        z,
      ]),
    );
  };
  const hz = -0.022;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) col(s * 0.0078, hz + 0.026 - i * 0.0104, 0.0032, 0.0385, true);
    out.push(part(box(0.0052, 0.0044, 0.0585), lt, [s * 0.0078, y + 0.0434, hz]));
    for (let k = 0; k < 4; k++) {
      const x = s * (0.0205 + k * 0.0102);
      const n = s > 0 && k > 1 ? 5 : 7;
      for (let i = 0; i < n; i++)
        col(x, hz + 0.0264 - i * 0.0088, 0.0024, s > 0 && k === 3 ? 0.019 : 0.0262, false);
      if (!(s > 0 && k === 3))
        out.push(
          part(box(0.0042, 0.0036, 0.0088 * n), st, [
            x,
            y + 0.0296,
            hz + 0.0264 - ((n - 1) * 0.0088) / 2,
          ]),
        );
    }
    out.push(part(box(0.005, 0.026, 0.06), st, [s * 0.0605, y, hz]));
  }
  // A few roof slabs still lie over the hall.
  for (const [x, z, w] of [
    [-0.0256, hz + 0.018, 0.0225],
    [-0.0358, hz - 0.004, 0.0225],
    [0, hz + 0.004, 0.022],
    [0, hz - 0.018, 0.022],
  ] as const)
    out.push(part(box(w, 0.0018, 0.0125), lt, [x, x ? y + 0.0331 : y + 0.0477, z]));
  // Obelisks beyond it.
  const needle = (x: number, z: number, h: number, w: number) =>
    out.push(
      part(box(w * 1.7, 0.003, w * 1.7), st, [x, y, z]),
      part(lean(w, w, h, 0.7), C.red, [x, y + 0.003, z]),
      part(hip(w * 0.7, w * 0.7, w * 0.95), C.pale, [x, y + 0.0029 + h, z]),
    );
  needle(-0.0125, -0.068, 0.074, 0.0066);
  needle(0.0135, -0.082, 0.096, 0.0078);
  out.push(part(box(0.0078, 0.0064, 0.034), C.red, [0.036, y, -0.074], 0.5));
  wing(-0.032, -0.0585, 0.034, 0.0095, 0.029, [0.5, 0.8, 1], 1);
  wing(0.032, -0.0585, 0.034, 0.0095, 0.029, [0.9, 0.62, 0.4], 1);
  // The sanctuary and the festival hall behind, low and broken.
  out.push(
    part(box(0.034, 0.0165, 0.03), st, [0, y, -0.112]),
    part(box(0.036, 0.0018, 0.032), lt, [0, y + 0.0165, -0.112]),
    part(box(0.0085, 0.012, 0.001), C.shade, [0, y, -0.0967]),
    part(box(0.092, 0.013, 0.004), st, [0, y, -0.148]),
  );
  for (const s of [-1, 1])
    out.push(part(box(0.004, 0.013 - (s + 1) * 0.002, 0.058), st, [s * 0.046, y, -0.121]));
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1])
      if (i !== 2 || s < 0)
        out.push(
          part(cyl(0.0019, 0.0021, 0.0115, 7), lt, [
            -0.0325 + i * 0.013,
            y,
            -0.136 + (s + 1) * 0.0028,
          ]),
        );
  // The sacred lake, the way of ram-headed lions, the old brick enclosure.
  out.push(
    part(box(0.05, 0.0026, 0.036), lt, [0.102, 0, -0.056]),
    part(box(0.044, 0.0031, 0.03), WATER, [0.102, 0, -0.056]),
  );
  out.push(part(box(0.016, 0.0014, 0.078), C.pale, [0, y - 0.0004, 0.148]));
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1])
      out.push(
        ...put(
          [
            part(box(0.0125, 0.0032, 0.0054), st, [0, 0, 0]),
            part(box(0.0088, 0.0038, 0.0038), lt, [0.0012, 0.0032, 0]),
            part(box(0.0034, 0.0052, 0.003), lt, [-0.0042, 0.0052, 0]),
            part(box(0.0026, 0.0024, 0.0052), st, [-0.0036, 0.0078, 0]),
          ],
          s * 0.0165,
          y - 0.0006,
          0.117 + i * 0.0124,
          s > 0 ? 0 : Math.PI,
        ),
      );
  for (const [x, z, w, d, h] of [
    [-0.118, 0.02, 0.008, 0.13, 0.017],
    [-0.112, -0.112, 0.008, 0.07, 0.0125],
    [0.132, 0.022, 0.008, 0.09, 0.0145],
    [-0.06, -0.17, 0.1, 0.007, 0.0135],
    [0.07, -0.168, 0.06, 0.007, 0.009],
  ] as const)
    out.push(part(lean(w, d, h, w < d ? 0.6 : 0.97, d < w ? 0.6 : 0.97), mud, [x, 0.0012, z]));
  // Sand banked against the walls; fallen drums and blocks.
  for (const [x, z, a, b, h] of [
    [0.062, 0.114, 0.03, 0.017, 0.013],
    [-0.062, 0.112, 0.024, 0.0135, 0.009],
    [0.068, -0.02, 0.013, 0.034, 0.012],
    [-0.068, 0.0, 0.0125, 0.032, 0.0095],
  ] as const)
    out.push(
      part(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2), SAND, [x, 0.0008, z], 0, [
        a,
        h,
        b,
      ]),
    );
  for (let i = 0; i < 15; i++) {
    const t = i * 2.4;
    out.push(
      i % 3
        ? part(
            box(0.0072, 0.0044, 0.005),
            i % 2 ? st : lt,
            [0.075 + Math.sin(t) * 0.018, y, 0.068 + Math.cos(t) * 0.03],
            t,
          )
        : part(cyl(0.0036, 0.0036, 0.0046, 8), lt, [
            0.03 + Math.sin(t) * 0.02,
            y,
            0.066 + Math.cos(t) * 0.014,
          ]),
    );
  }
  for (const [x, z, h] of [
    [0.126, -0.03, 0.044],
    [0.138, -0.078, 0.05],
    [0.084, -0.088, 0.042],
    [-0.14, 0.07, 0.048],
    [-0.132, 0.09, 0.04],
    [0.118, 0.11, 0.046],
    [-0.05, 0.172, 0.042],
  ] as const)
    out.push(...palm(x, z, h, x * 50));
  return out;
}

/** Mansourah: the sultan's mosque within its walls, the carved tower over its great door. */
function mansourah(): Parts {
  const st: RGB = named([212, 154, 92], S.stone);
  const lt: RGB = named([236, 194, 132], S.plaster);
  const pan: RGB = named([222, 172, 108], S.plaster);
  const out: Parts = [
    part(box(0.2, 0.0022, 0.222), C.grass, [0, 0, -0.004]),
    part(box(0.156, 0.003, 0.178), C.court, [0, 0, -0.012]),
  ];
  const y = 0.0028;
  const [W, D, h] = [0.148, 0.166, 0.0215];
  const zc = -0.014;
  const zf = zc + D / 2;
  // Outer wall with crest and side doors.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.005, h, D), st, [(s * W) / 2, y, zc]),
      part(box(W / 2 - 0.02, h, 0.005), st, [s * (W / 4 + 0.01), y, zf]),
    );
    crest(out, (s * W) / 2, y + h, zc, D, 20, lt, 'z', 0.0046);
    crest(out, s * (W / 4 + 0.01), y + h, zf, W / 2 - 0.02, 7, lt, 'x', 0.0046);
    for (const z of [-0.052, -0.006, 0.036]) {
      const g: Parts = [
        part(box(0.0175, h + 0.003, 0.0035), pan, [0, 0, 0]),
        ...horse(0, 0, 0.0018, 0.0088, 0.0162, lt),
      ];
      out.push(...put(g, s * (W / 2 + 0.0024), y, z, (s * Math.PI) / 2));
    }
    out.push(...horse(s * 0.05, y, zf + 0.0025, 0.0088, 0.0155, lt));
  }
  out.push(part(box(W, h, 0.005), st, [0, y, zc - D / 2]));
  crest(out, 0, y + h, zc - D / 2, W, 18, lt, 'x', 0.0046);
  // The prayer hall: naves under ridged roofs of green tile, a dome before the niche.
  const hd = 0.094;
  const hz = zc - D / 2 + hd / 2 + 0.002;
  out.push(part(box(W - 0.008, h - 0.002, hd), C.lime, [0, y, hz]));
  for (let i = 0; i < 9; i++)
    if (i !== 4)
      out.push(
        part(
          gable(hd, 0.0152, 0.0072),
          C.greenTile,
          [(i - 4) * 0.0155, y + h - 0.002, hz],
          Math.PI / 2,
        ),
      );
  out.push(
    part(box(0.0165, 0.0055, hd), C.lime, [0, y + h - 0.002, hz]),
    part(gable(hd + 0.002, 0.019, 0.0085), C.greenTile, [0, y + h + 0.0034, hz], Math.PI / 2),
  );
  out.push(
    part(box(0.0265, 0.0145, 0.0265), pan, [0, y + h - 0.002, hz - 0.031]),
    part(hip(0.0305, 0.0305, 0.0135), C.greenTile, [0, y + h + 0.0125, hz - 0.031]),
  );
  for (let i = 0; i < 9; i++)
    out.push(...horse((i - 4) * 0.0155, y, hz + hd / 2, 0.0098, 0.0155, lt));
  // Galleries round the court and its basin.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0155, h - 0.004, 0.061), C.lime, [s * 0.0625, y, 0.035]),
      part(
        gable(0.063, 0.0185, 0.0062),
        C.greenTile,
        [s * 0.0625, y + h - 0.004, 0.035],
        Math.PI / 2,
      ),
    );
    for (let i = 0; i < 4; i++)
      out.push(
        ...put(
          horse(0, 0, 0, 0.0092, 0.014, lt),
          s * 0.0546,
          y,
          0.0125 + i * 0.0142,
          -s * (Math.PI / 2),
        ),
      );
  }
  out.push(
    part(cyl(0.0095, 0.0095, 0.0032, 8), MARBLE, [0, y, 0.03]),
    part(cyl(0.0078, 0.0078, 0.0035, 8), WATER, [0, y, 0.03]),
  );
  // The tower: the door in its foot, then storeys of paired windows, lattice and arcade.
  const [w, H, tz] = [0.036, 0.112, zf + 0.007];
  const t: Parts = [part(box(w, H, w), st, [0, 0, 0])];
  for (let q = 0; q < 4; q++) {
    const f: Parts = [];
    const z = w / 2;
    if (q === 0) {
      f.push(part(box(w * 0.98, 0.0435, 0.0014), pan, [0, 0, z + 0.0004]));
      for (const [k, hh, c, d] of [
        [0.029, 0.0375, lt, 0.0008],
        [0.0245, 0.0335, st, 0.0013],
        [0.02, 0.0295, lt, 0.0018],
        [0.0155, 0.0252, C.wood, 0.0023],
      ] as const) {
        const s = new THREE.Shape();
        horseshoe(s, k, hh);
        f.push(
          part(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), c, [
            0,
            0,
            z + 0.0008,
          ]),
        );
      }
      for (let i = 0; i < 6; i++)
        f.push(part(box(0.0018, 0.003, 0.0034), st, [(i - 2.5) * 0.0062, 0.0425, z + 0.0014]));
      f.push(part(box(w + 0.003, 0.0021, 0.0046), lt, [0, 0.0452, z + 0.0018]));
      for (const s of [-1, 1])
        f.push(
          part(
            cyl(0.002, 0.002, 0.001, 8),
            C.turquoise,
            [s * 0.0138, 0.0375, z + 0.0008],
            0,
            [1, 1, 1],
            Math.PI / 2,
          ),
        );
    } else
      f.push(
        part(box(0.0066, 0.0145, 0.001), pan, [0, 0.022, z]),
        ...horse(0, 0.0235, z + 0.0002, 0.0034, 0.0078, lt),
      );
    f.push(part(box(w * 0.86, 0.0165, 0.001), pan, [0, 0.0495, z]));
    for (const s of [-1, 1]) f.push(...horse(s * 0.0052, 0.0505, z + 0.0005, 0.0066, 0.0115, lt));
    // Lattice of lozenges.
    f.push(part(box(w * 0.86, 0.0225, 0.001), lt, [0, 0.0685, z]));
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6 - (j % 2); i++)
        f.push(
          part(
            box(0.0031, 0.0031, 0.0008),
            st,
            [(i - (5 - (j % 2)) / 2) * 0.0049, 0.0702 + j * 0.005, z + 0.0006],
            0,
            [1, 1, 1],
            0,
            Math.PI / 4,
          ),
        );
    f.push(part(box(w * 0.86, 0.0105, 0.001), pan, [0, 0.0935, z]));
    for (let i = 0; i < 4; i++)
      f.push(...horse((i - 1.5) * 0.0072, 0.0943, z + 0.0005, 0.0046, 0.0076, lt));
    crest(f, 0, H, z - 0.0014, w, 5, lt, 'x', 0.005);
    t.push(...put(f, 0, 0, 0, (q * Math.PI) / 2));
  }
  t.push(
    part(box(w + 0.0014, 0.0022, w + 0.0014), lt, [0, 0.1075, 0]),
    part(box(0.0145, 0.018, 0.0145), st, [0, H, 0]),
    ...horse(0, H + 0.0035, 0.0073, 0.0042, 0.0095, lt),
    part(box(0.0155, 0.0014, 0.0155), lt, [0, H + 0.0175, 0]),
    part(dome(0.0066, 12), C.greenTile, [0, H + 0.0188, 0]),
    part(cyl(0.0004, 0.0005, 0.0085, 4), C.gold, [0, H + 0.025, 0]),
  );
  for (const k of [0, 1, 2])
    t.push(
      part(new THREE.SphereGeometry(0.0015 - k * 0.0003, 6, 5), C.gold, [
        0,
        H + 0.0268 + k * 0.0027,
        0,
      ]),
    );
  out.push(...put(t, 0, y, tz), ...stairs(0.03, tz + 0.031, 0.0028, 0.011, 2, C.pale));
  // Corner towers of the camp-city's rampart and olive trees.
  for (const s of [-1, 1])
    for (const z of [-0.106, 0.096]) {
      out.push(
        part(box(0.0125, 0.027, 0.0125), st, [s * 0.0925, 0.002, z]),
        part(box(0.007, 0.0165, 0.034), st, [s * 0.0945, 0.002, z + (z < 0 ? 0.022 : -0.022)]),
      );
      crest(out, s * 0.0925, 0.029, z + 0.0048, 0.0125, 3, lt, 'x', 0.0034);
      crest(out, s * 0.0925, 0.029, z - 0.0048, 0.0125, 3, lt, 'x', 0.0034);
      out.push(...treeOf(s * 0.092, z * 0.3, 0.024), ...treeOf(s * 0.0935, z * 0.3 + 0.022, 0.02));
    }
  return out;
}

/** Alexandria: the lighthouse on its rock, square, eight-sided, round, with the fire on top. */
function pharos(): Parts {
  const st: RGB = named([226, 210, 180], S.stone);
  const lt: RGB = named([240, 230, 206], S.plaster);
  const bronze: RGB = [96, 142, 120];
  const out: Parts = [
    ...crag(0.078, 0.066, 0.0085, named([138, 126, 108], S.land), [176, 162, 136], 0.88),
  ];
  const y = 0.0084;
  // The court with corner towers and galleries, the ramped gate.
  const [cw, cd, ch] = [0.106, 0.086, 0.0125];
  out.push(
    part(box(cw, 0.0012, cd), C.court, [0, y - 0.0004, 0]),
    part(box(cw, ch, 0.0036), st, [0, y, -cd / 2]),
  );
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0036, ch, cd), st, [(s * cw) / 2, y, 0]),
      part(box(cw / 2 - 0.008, ch, 0.0036), st, [s * (cw / 4 + 0.004), y, cd / 2]),
    );
    crest(out, (s * cw) / 2, y + ch, 0, cd, 13, lt, 'z', 0.003);
    crest(out, s * (cw / 4 + 0.004), y + ch, cd / 2, cw / 2 - 0.008, 6, lt, 'x', 0.003);
    out.push(part(box(0.0062, ch + 0.005, 0.0075), st, [s * 0.0105, y, cd / 2]));
    for (const z of [-1, 1])
      out.push(
        part(box(0.0125, ch + 0.0065, 0.0125), st, [(s * cw) / 2, y, (z * cd) / 2]),
        part(box(0.0135, 0.0014, 0.0135), lt, [(s * cw) / 2, y + ch + 0.0065, (z * cd) / 2]),
      );
  }
  crest(out, 0, y + ch, -cd / 2, cw, 16, lt, 'x', 0.003);
  out.push(
    part(box(0.0275, 0.0024, 0.007), lt, [0, y + ch + 0.0045, cd / 2]),
    ...stairs(0.015, 0.078, y, 0.032, 6, lt),
  );
  // First storey, leaning in, many small windows; bronze sea-gods with shells at its corners.
  const [w1, h1, k1] = [0.043, 0.067, 0.8];
  out.push(
    part(box(w1 + 0.012, 0.0042, w1 + 0.012), lt, [0, y, 0]),
    part(lean(w1, w1, h1, k1), st, [0, y + 0.004, 0]),
  );
  const y1 = y + 0.004 + h1;
  for (let q = 0; q < 4; q++) {
    const f: Parts = [];
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 3; i++) {
        if (q === 0 && j === 0 && i === 1) continue;
        const u = 0.16 + j * 0.17;
        f.push(
          part(box(0.0024, 0.0048, 0.0012), C.shade, [
            (i - 1) * 0.0098,
            y + 0.004 + h1 * u,
            (w1 / 2) * (1 - (1 - k1) * (u + 0.03)),
          ]),
        );
      }
    if (q === 0)
      f.push(
        part(box(0.0125, 0.0145, 0.002), lt, [0, y + 0.004, w1 / 2 - 0.0012]),
        part(box(0.008, 0.0115, 0.0026), C.shade, [0, y + 0.004, w1 / 2 - 0.001]),
      );
    out.push(...put(f, 0, 0, 0, (q * Math.PI) / 2));
  }
  const top = w1 * k1;
  out.push(part(box(top + 0.0058, 0.003, top + 0.0058), lt, [0, y1, 0]));
  for (const s of [-1, 1]) {
    crest(out, 0, y1 + 0.003, s * (top / 2 + 0.0018), top, 8, lt, 'x', 0.0026);
    crest(out, s * (top / 2 + 0.0018), y1 + 0.003, 0, top, 8, lt, 'z', 0.0026);
    for (const z of [-1, 1])
      out.push(
        part(cone(0.0021, 0.0076, 7), bronze, [
          s * (top / 2 + 0.0014),
          y1 + 0.003,
          z * (top / 2 + 0.0014),
        ]),
        part(new THREE.SphereGeometry(0.0013, 6, 5), bronze, [
          s * (top / 2 + 0.0014),
          y1 + 0.0112,
          z * (top / 2 + 0.0014),
        ]),
        part(
          cone(0.0009, 0.0046, 5),
          bronze,
          [s * (top / 2 + 0.0024), y1 + 0.0098, z * (top / 2 + 0.0024)],
          0,
          [1, 1, 1],
          z * 1.1,
          -s * 0.8,
        ),
      );
  }
  // Second storey, eight-sided; third, round and open; fire, dome and statue.
  const [h2, r2] = [0.0345, 0.0138];
  out.push(part(cyl(r2 * 0.88, r2, h2, 8), st, [0, y1 + 0.003, 0], Math.PI / 8));
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 2; j++)
      if ((i + j) % 2)
        out.push(
          part(
            box(0.002, 0.0052, 0.0011),
            C.shade,
            [
              Math.sin((i / 8) * TAU) * r2 * (0.9 - j * 0.045),
              y1 + 0.011 + j * 0.0125,
              Math.cos((i / 8) * TAU) * r2 * (0.9 - j * 0.045),
            ],
            (i / 8) * TAU,
          ),
        );
  const y2 = y1 + 0.003 + h2;
  out.push(
    part(cyl(r2 * 1.1, r2 * 1.02, 0.0026, 8), lt, [0, y2, 0], Math.PI / 8),
    part(cyl(0.0078, 0.0084, 0.0075, 14), st, [0, y2 + 0.0026, 0]),
    part(cyl(0.0092, 0.0092, 0.0014, 14), lt, [0, y2 + 0.01, 0]),
  );
  const y3 = y2 + 0.0113;
  out.push(
    part(cone(0.0046, 0.0105, 7), [255, 176, 66], [0, y3, 0]),
    part(cone(0.0028, 0.0125, 6), [255, 232, 150], [0.0012, y3, 0.0014]),
  );
  for (let i = 0; i < 8; i++)
    out.push(
      part(cyl(0.0009, 0.001, 0.0125, 6), lt, [
        Math.sin((i / 8) * TAU + 0.39) * 0.0074,
        y3,
        Math.cos((i / 8) * TAU + 0.39) * 0.0074,
      ]),
    );
  out.push(
    part(cyl(0.0092, 0.0088, 0.002, 14), lt, [0, y3 + 0.0125, 0]),
    part(dome(0.0078, 14), bronze, [0, y3 + 0.0144, 0]),
    part(cone(0.0019, 0.0085, 7), C.gold, [0, y3 + 0.0214, 0]),
    part(new THREE.SphereGeometry(0.0013, 6, 5), C.gold, [0, y3 + 0.0304, 0]),
  );
  return out;
}

/** Fez: the long green roofs of the Qarawiyyīn, its court and white minaret. */
function qarawiyyin(): Parts {
  const white: RGB = named([242, 236, 220], S.plaster);
  const green: RGB = named([58, 128, 88], S.tiles);
  const cedar: RGB = named([134, 88, 54], S.planks);
  const [W, D, h] = [0.208, 0.176, 0.0185];
  const out: Parts = [part(box(W + 0.012, 0.0026, D + 0.012), C.court, [0, 0, 0])];
  const y = 0.0024;
  const ridge = (
    x: number,
    z: number,
    l: number,
    d: number,
    hh: number,
    rh: number,
    along: 'x' | 'z' = 'x',
  ) =>
    out.push(
      part(gable(l, d, rh), green, [x, y + hh, z], along === 'x' ? 0 : Math.PI / 2),
      part(box(along === 'x' ? l : 0.0012, 0.0011, along === 'x' ? 0.0012 : l), white, [
        x,
        y + hh + rh - 0.0004,
        z,
      ]),
    );
  // Rows of roofs running side to side; the hall wraps round the court.
  const hall = 0.108;
  const hz = -D / 2 + hall / 2;
  out.push(part(box(W, h, hall), white, [0, y, hz]));
  const n = 7;
  const dz = hall / n;
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1])
      ridge(s * (W / 4 + 0.0055), -D / 2 + (i + 0.5) * dz, W / 2 - 0.011, dz * 0.98, h, 0.0078);
  // The raised nave to the prayer niche, its small domes and lanterns.
  out.push(part(box(0.0215, h + 0.0065, hall), white, [0, y, hz]));
  ridge(0, hz, hall, 0.0245, h + 0.0065, 0.0092, 'z');
  for (const [z, r] of [
    [-D / 2 + 0.013, 0.0098],
    [hz + 0.004, 0.0074],
  ] as const)
    out.push(
      part(box(r * 2.5, 0.0125, r * 2.5), white, [0, y + h + 0.0065, z]),
      part(hip(r * 2.9, r * 2.9, 0.0052), green, [0, y + h + 0.0188, z]),
      part(dome(r, 14), white, [0, y + h + 0.0205, z]),
      part(cyl(0.0004, 0.0005, 0.006, 4), C.gold, [0, y + h + 0.0202 + r, z]),
    );
  // Side wings and front range about the court.
  const cd = D - hall;
  const cz = D / 2 - cd / 2;
  for (const s of [-1, 1]) {
    out.push(part(box(0.053, h, cd), white, [s * (W / 2 - 0.0265), y, cz]));
    for (let i = 0; i < 3; i++)
      ridge(s * (W / 2 - 0.0088 - i * 0.0176), cz, cd, 0.0172, h, 0.0078, 'z');
    for (let i = 0; i < 4; i++)
      out.push(
        ...put(
          horse(0, 0, 0, 0.0092, 0.0142, white),
          s * (W / 2 - 0.053),
          y,
          cz - 0.0185 + i * 0.0118,
          -s * (Math.PI / 2),
        ),
      );
    for (let i = 0; i < 7; i++)
      out.push(
        ...put(
          horse(0, 0, 0, 0.0076, 0.0125, C.cream, cedar),
          (s * W) / 2,
          y,
          -0.072 + i * 0.024,
          s * (Math.PI / 2),
        ),
      );
    for (const x of [0.04, 0.072])
      out.push(...horse(s * x, y, D / 2, 0.0078, 0.0125, C.cream, cedar));
  }
  out.push(part(box(0.102, h, 0.0125), white, [0, y, D / 2 - 0.0063]));
  ridge(0, D / 2 - 0.0063, 0.102, 0.0145, h, 0.0062);
  for (let i = 0; i < 7; i++)
    if (i !== 3) out.push(...horse((i - 3) * 0.0142, y, hz + hall / 2, 0.0098, 0.0145, white));
  // The front of the nave on the court: carved plaster, a green canopy.
  out.push(
    part(box(0.0215, h + 0.0085, 0.0052), white, [0, y, hz + hall / 2 + 0.0022]),
    part(box(0.017, h + 0.0045, 0.0006), C.cream, [0, y, hz + hall / 2 + 0.005]),
    ...horse(0, y, hz + hall / 2 + 0.0053, 0.0118, 0.0178, white, cedar),
    part(hip(0.0275, 0.0145, 0.0072), green, [0, y + h + 0.0085, hz + hall / 2 + 0.003]),
  );
  // The court: tiled floor, the marble basin and two small pools.
  out.push(part(box(0.1, 0.0007, cd - 0.012), [186, 206, 204], [0, y, cz - 0.006]));
  for (let i = 0; i < 7; i++)
    out.push(
      part(box(0.0008, 0.0009, cd - 0.012), [92, 146, 158], [(i - 3) * 0.0142, y, cz - 0.006]),
    );
  out.push(
    part(cyl(0.0082, 0.0086, 0.0036, 14), MARBLE, [0, y, cz - 0.004]),
    part(cyl(0.0068, 0.0068, 0.0039, 14), WATER, [0, y, cz - 0.004]),
    part(cyl(0.001, 0.0014, 0.0075, 6), MARBLE, [0, y, cz - 0.004]),
    part(cyl(0.0034, 0.0016, 0.0016, 10), MARBLE, [0, y + 0.0074, cz - 0.004]),
  );
  // The gate on the front, and the square white minaret with its dome.
  out.push(
    part(box(0.0225, h + 0.012, 0.0085), white, [0, y, D / 2 + 0.0004]),
    ...horse(0, y, D / 2 + 0.0047, 0.0115, 0.0195, C.cream, cedar),
    part(hip(0.0275, 0.0145, 0.0068), green, [0, y + h + 0.012, D / 2 + 0.0004]),
  );
  const [mx, mz, mw, mh] = [-0.066, 0.0235, 0.0185, 0.077];
  const m: Parts = [
    part(box(mw, mh, mw), white, [0, 0, 0]),
    part(box(mw + 0.001, 0.0013, mw + 0.001), C.cream, [0, mh * 0.62, 0]),
    part(box(mw + 0.0016, 0.0018, mw + 0.0016), C.cream, [0, mh, 0]),
    part(box(0.0098, 0.0115, 0.0098), white, [0, mh + 0.001, 0]),
    part(dome(0.0056, 14), white, [0, mh + 0.0124, 0], 0, [1, 1.1, 1]),
    part(cyl(0.0004, 0.0005, 0.0078, 4), C.gold, [0, mh + 0.018, 0]),
    part(new THREE.SphereGeometry(0.0013, 6, 5), C.gold, [0, mh + 0.0215, 0]),
  ];
  for (let q = 0; q < 4; q++) {
    const f = [
      ...horse(0, mh * 0.42, mw / 2, 0.0038, 0.0078, C.cream),
      ...horse(0, mh * 0.72, mw / 2, 0.0056, 0.0105, C.cream),
      ...horse(0, mh + 0.003, 0.0049, 0.003, 0.006, C.cream),
    ];
    crest(f, 0, mh + 0.0018, mw / 2 - 0.001, mw, 4, white, 'x', 0.0034);
    m.push(...put(f, 0, 0, 0, (q * Math.PI) / 2));
  }
  out.push(...put(m, mx, y, mz));
  return out;
}

/** Wādī al-Naṭrūn: the walled monastery of Saint Macarius, its keep and domed churches. */
function saintMacarius(): Parts {
  const wall: RGB = named([230, 208, 166], S.plaster);
  const pale: RGB = named([246, 236, 212], S.plaster);
  const cross = (x: number, y: number, z: number, k = 1): Parts => [
    part(box(0.0009, 0.007 * k, 0.0009), C.wood, [x, y, z]),
    part(box(0.0042 * k, 0.0009, 0.0009), C.wood, [x, y + 0.0042 * k, z]),
  ];
  const [W, D, h] = [0.156, 0.126, 0.021];
  const out: Parts = [
    part(cyl(0.118, 0.122, 0.0018, 36), SAND, [0, 0, 0], 0, [1, 1, 0.86]),
    part(box(W, 0.0028, D), [216, 186, 138], [0, 0, 0]),
  ];
  const y = 0.0026;
  // The enclosure, buttressed, with a walk along its top.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0062, h, D), wall, [(s * W) / 2, 0, 0]),
      part(box(0.0072, 0.0014, D), pale, [(s * W) / 2, h, 0]),
    );
    for (let i = 0; i < 5; i++)
      out.push(
        part(lean(0.007, 0.0085, h * 0.92, 0.4, 0.8), wall, [
          s * (W / 2 + 0.0028),
          0,
          -0.048 + i * 0.024,
        ]),
      );
    for (let i = 0; i < 6; i++)
      if (s < 0 || i !== 4)
        out.push(
          part(lean(0.0085, 0.007, h * 0.92, 0.8, 0.4), wall, [
            -0.066 + i * 0.0264,
            0,
            s * (D / 2 + 0.0028),
          ]),
        );
  }
  for (const [x, w, z] of [
    [0, W, -D / 2],
    [-0.0245, 0.107, D / 2],
    [0.066, 0.024, D / 2],
  ] as const)
    out.push(
      part(box(w, h, 0.0062), wall, [x, 0, z]),
      part(box(w, 0.0014, 0.0072), pale, [x, h, z]),
    );
  // The gatehouse with its small dome.
  out.push(
    part(box(0.026, h + 0.0075, 0.0165), pale, [0.0415, 0, D / 2 + 0.001]),
    part(cyl(0.0078, 0.0078, 0.0024, 12), pale, [0.0415, h + 0.0075, D / 2 + 0.001]),
    part(dome(0.0074, 12), pale, [0.0415, h + 0.0097, D / 2 + 0.001]),
    part(box(0.0088, 0.0115, 0.001), C.wood, [0.0415, 0, D / 2 + 0.0095]),
    part(
      cyl(0.0044, 0.0044, 0.001, 10),
      C.wood,
      [0.0415, 0.0115, D / 2 + 0.009],
      0,
      [1, 1, 1],
      Math.PI / 2,
    ),
    ...cross(0.0415, h + 0.0168, D / 2 + 0.001),
  );
  // Cells along the walls, each under its own small vault.
  for (let i = 0; i < 9; i++) {
    const x = -0.0645 + i * 0.0161;
    out.push(
      part(box(0.0155, 0.0098, 0.0145), pale, [x, y, -0.0525]),
      part(
        new THREE.CylinderGeometry(0.0077, 0.0077, 0.0145, 10),
        pale,
        [x, y + 0.0096, -0.0525],
        0,
        [1, 1, 0.6],
        Math.PI / 2,
      ),
      part(box(0.0042, 0.0075, 0.001), C.shade, [x, y, -0.0451]),
    );
  }
  for (let i = 0; i < 4; i++) {
    const z = -0.0295 + i * 0.0161;
    out.push(
      part(box(0.0145, 0.0098, 0.0155), pale, [-0.067, y, z]),
      part(
        new THREE.CylinderGeometry(0.0077, 0.0077, 0.0145, 10),
        pale,
        [-0.067, y + 0.0096, z],
        0,
        [0.6, 1, 1],
        0,
        Math.PI / 2,
      ),
      part(box(0.001, 0.0075, 0.0042), C.shade, [-0.0596, y, z]),
    );
  }
  // The church of Saint Macarius with three domes, and a lesser one.
  const church = (
    x: number,
    z: number,
    w: number,
    d: number,
    hh: number,
    domes: readonly (readonly [number, number, number])[],
  ) => {
    out.push(
      part(box(w, hh, d), pale, [x, y, z]),
      part(box(w + 0.001, 0.0012, d + 0.001), wall, [x, y + hh - 0.0012, z]),
      part(box(0.0062, hh * 0.62, 0.001), C.wood, [x, y, z + d / 2]),
    );
    for (const s of [-1, 1])
      out.push(
        part(box(0.0024, 0.0045, 0.001), C.shade, [x + s * w * 0.3, y + hh * 0.5, z + d / 2]),
      );
    for (const [dx, dzz, r] of domes)
      out.push(
        part(cyl(r * 1.04, r * 1.06, 0.0032, 14), pale, [x + dx, y + hh, z + dzz]),
        part(dome(r, 14), pale, [x + dx, y + hh + 0.003, z + dzz], 0, [1, 1.06, 1]),
        ...cross(x + dx, y + hh + 0.0025 + r, z + dzz, 0.85),
      );
  };
  church(0.041, -0.012, 0.047, 0.038, 0.0155, [
    [-0.0145, -0.008, 0.0074],
    [0.001, -0.007, 0.0098],
    [0.0165, -0.008, 0.0074],
    [0.001, 0.011, 0.0062],
  ]);
  church(-0.026, 0.0335, 0.026, 0.021, 0.013, [[0, 0, 0.0084]]);
  // The keep, with a stair tower and the drawbridge between them.
  const [kx, kz, kw, kh] = [-0.017, -0.012, 0.0335, 0.0545];
  out.push(
    part(lean(kw, kw, kh, 0.96), wall, [kx, y, kz]),
    part(box(kw * 0.93, 0.0008, kw * 0.93), pale, [kx, y + kh, kz]),
  );
  const top: Parts = [];
  for (let q = 0; q < 4; q++) {
    const f: Parts = [];
    for (let i = 0; i < 6; i++)
      f.push(part(box(0.0032, 0.0036, 0.002), pale, [(i - 2.5) * 0.0057, kh, kw * 0.47]));
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++)
        if (!(q === 3 && j === 1))
          f.push(
            part(box(0.0026, 0.0056, 0.0012), C.shade, [
              (i - 1) * 0.0098,
              0.0105 + j * 0.0155,
              kw * (0.4965 - j * 0.0055),
            ]),
          );
    top.push(...put(f, 0, 0, 0, (q * Math.PI) / 2));
  }
  out.push(
    ...put(top, kx, y, kz),
    part(cyl(0.0072, 0.0072, 0.0024, 12), pale, [kx + 0.004, y + kh, kz - 0.004]),
    part(dome(0.0068, 12), pale, [kx + 0.004, y + kh + 0.0022, kz - 0.004]),
    ...cross(kx + 0.004, y + kh + 0.0086, kz - 0.004),
  );
  const sx = kx - kw / 2 - 0.0165;
  out.push(
    part(box(0.0092, 0.0245, 0.0105), pale, [sx, y, kz]),
    part(box(0.0125, 0.0014, 0.0058), C.wood, [sx + 0.0104, y + 0.0238, kz]),
    part(box(0.001, 0.0112, 0.0068), C.shade, [kx - kw * 0.4885, y + 0.0245, kz]),
  );
  for (const s of [-1, 1])
    out.push(
      part(
        box(0.0142, 0.0005, 0.0005),
        C.wood,
        [sx + 0.0102, y + 0.0308, kz + s * 0.0028],
        0,
        [1, 1, 1],
        0,
        0.72,
      ),
    );
  // Plots of the garden, the well; palms stand outside the walls.
  for (const [x, z, w, d] of [
    [0.018, 0.0415, 0.026, 0.02],
    [-0.002, 0.0135, 0.02, 0.009],
    [0.041, 0.031, 0.012, 0.0125],
  ] as const)
    out.push(part(box(w, 0.0016, d), LEAFY, [x, y - 0.0004, z]));
  out.push(
    part(cyl(0.0036, 0.0036, 0.0036, 10), pale, [0.026, y, 0.0215]),
    part(cyl(0.0025, 0.0025, 0.0038, 10), WATER, [0.026, y, 0.0215]),
  );
  for (const [x, z, k] of [
    [-0.094, 0.05, 0.046],
    [-0.1, 0.034, 0.038],
    [0.096, 0.042, 0.044],
    [0.092, -0.052, 0.04],
    [-0.06, 0.082, 0.042],
  ] as const)
    out.push(...palm(x, z, k, x * 60));
  return out;
}

const LEAFY: RGB = [112, 132, 70];

export const NORTH_AFRICA_MODELS: Readonly<Record<string, MonumentModel>> = {
  aghlabid_basins: {
    base: { round: SAND, k: 0.76 },
    at: 'outside',
    r: 0.178,
    works: { w: 0.155, d: 0.114, h: 0.052, ground: 0.0024, x: -0.004 },
    build: aghlabidBasins,
  },
  aghmat_hammam: {
    at: 'inside',
    r: 0.095,
    works: { w: 0.084, d: 0.052, h: 0.069, ground: 0.0032, x: 0.004, z: -0.004 },
    build: aghmatHammam,
  },
  bab_al_mrisa: {
    at: 'shore',
    r: 0.112,
    works: { w: 0.107, d: 0.081, h: 0.0985, ground: 0.0052, z: -0.016 },
    build: babAlMrisa,
  },
  karnak: {
    base: { round: SAND },
    at: 'outside',
    r: 0.2,
    works: { w: 0.07, d: 0.13, h: 0.1, ground: 0.0034, z: -0.02 },
    build: karnak,
  },
  mansourah: {
    at: 'outside',
    r: 0.125,
    works: { w: 0.08, d: 0.097, h: 0.142, ground: 0.0034, z: -0.004 },
    build: mansourah,
  },
  pharos: {
    base: { round: [138, 126, 108], k: 0.86 },
    sea: true,
    at: 'shore',
    r: 0.085,
    works: { w: 0.03, d: 0.03, h: 0.16, ground: 0.0126 },
    build: pharos,
    replaces: [0],
  },
  qarawiyyin: {
    at: 'centre',
    r: 0.122,
    works: { w: 0.106, d: 0.094, h: 0.1, ground: 0.0034 },
    build: qarawiyyin,
    replaces: [0],
  },
  saint_macarius: {
    base: { round: SAND, k: 0.86 },
    at: 'outside',
    r: 0.118,
    works: { w: 0.083, d: 0.07, h: 0.07, ground: 0.0034 },
    build: saintMacarius,
    replaces: [0],
  },
};
