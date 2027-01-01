/**
 * npm run bake-trees — photographs CC0 tree, shrub and rock models (Poly Haven) into the impostor
 * sheets the 3D map draws its vegetation from (Phase 14a). Models download once into
 * tools/.cache/polyhaven (ignored by git); only the two sheets and their index are committed:
 *   packages/render3d/assets/trees/trees_colour.webp, trees_shape.webp
 *   packages/render3d/src/treeSheet.json
 * Run it again after changing the list below. Takes a minute or two (the fir is large).
 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';
import { polyHavenModel } from './lib/polyhaven.ts';
import type { BakeResult, BakeVariant, Species } from './treebake/bake.ts';

/** One frame's side in pixels. Trees are at most about 60 px tall on screen. */
const FRAME = 128;

interface Variant extends Omit<BakeVariant, 'url'> {
  /** Name the map uses. */
  name: string;
  /** Poly Haven asset id. */
  model: string;
}

/**
 * The variants, by the kind of vegetation the map asks for. Tints keep the greens of the
 * different photographs close to each other.
 */
const grown = (name: string, sp: Species): Variant => ({
  name,
  model: `grow:${JSON.stringify(sp)}`,
  nodes: [],
});
const VARIANTS: Variant[] = [
  // Grown here from leaves (Phase 18a), a species for each climate.
  grown('spruce_a', {
    seed: 11,
    crown: [],
    spire: { from: 0.7, width: 2.1, tiers: 9 },
    leaves: 5200,
    leaf: 0.3,
    green: [62, 88, 58],
    trunk: { height: 2, radius: 0.16, colour: [84, 66, 50] },
  }),
  grown('spruce_b', {
    seed: 23,
    crown: [],
    spire: { from: 1.0, width: 2.6, tiers: 7 },
    leaves: 5200,
    leaf: 0.33,
    green: [70, 94, 56],
    trunk: { height: 2, radius: 0.18, colour: [92, 70, 52] },
  }),
  grown('stone_pine', {
    seed: 31,
    leaves: 4200,
    leaf: 0.3,
    green: [78, 104, 52],
    crown: [
      [0, 8.3, 0, 3.4, 1.25, 3.3],
      [1.4, 7.7, 0.8, 2.1, 0.95, 1.9],
      [-1.5, 7.8, -0.6, 2.0, 0.95, 2.0],
    ],
    trunk: { height: 7.6, radius: 0.24, colour: [128, 88, 62], lean: 0.4 },
  }),
  grown('cypress', {
    seed: 41,
    leaves: 3800,
    leaf: 0.26,
    green: [54, 78, 48],
    crown: [
      [0, 4.2, 0, 1.0, 3.7, 1.0],
      [0, 7.4, 0, 0.62, 2.6, 0.62],
    ],
    trunk: { height: 1.4, radius: 0.16, colour: [96, 74, 56] },
  }),
  grown('oak_a', {
    seed: 53,
    leaves: 6400,
    leaf: 0.33,
    green: [92, 122, 52],
    crown: [
      [0, 6.4, 0, 3.0, 2.9, 3.0],
      [2.3, 5.4, 0.7, 2.1, 1.9, 2.1],
      [-2.2, 5.6, -0.6, 2.2, 2.0, 2.1],
      [0.2, 5.0, 2.2, 2.0, 1.8, 1.9],
      [-0.3, 7.9, -0.8, 2.0, 1.7, 2.0],
    ],
    trunk: { height: 4, radius: 0.42, colour: [104, 82, 62] },
  }),
  grown('oak_b', {
    seed: 67,
    leaves: 6000,
    leaf: 0.32,
    green: [80, 112, 48],
    crown: [
      [0.3, 6.2, 0, 2.7, 3.0, 2.6],
      [-1.9, 5.2, 0.9, 2.1, 1.9, 2.0],
      [1.7, 4.8, -1.4, 1.9, 1.7, 1.9],
      [0.6, 8.2, 0.5, 1.7, 1.5, 1.7],
    ],
    trunk: { height: 3.6, radius: 0.38, colour: [98, 80, 62] },
  }),
  grown('beech', {
    seed: 71,
    leaves: 5600,
    leaf: 0.3,
    green: [104, 134, 56],
    crown: [
      [0, 6.0, 0, 2.2, 3.6, 2.2],
      [0.8, 4.2, 0.7, 1.9, 2.0, 1.8],
      [-0.8, 4.6, -0.5, 1.8, 2.1, 1.9],
    ],
    trunk: { height: 3, radius: 0.3, colour: [128, 120, 108] },
  }),
  grown('birch', {
    seed: 83,
    leaves: 3400,
    leaf: 0.27,
    green: [128, 148, 70],
    crown: [
      [0, 6.6, 0, 1.5, 3.2, 1.5],
      [0.5, 4.6, 0.4, 1.3, 1.6, 1.2],
    ],
    trunk: { height: 5.4, radius: 0.15, colour: [214, 208, 194] },
  }),
  grown('olive', {
    seed: 97,
    leaves: 4400,
    leaf: 0.3,
    green: [122, 134, 92],
    crown: [
      [0, 6.2, 0, 3.3, 2.5, 3.1],
      [2.4, 5.4, 0.8, 2.2, 1.8, 2.0],
      [-2.3, 5.8, 0.4, 2.2, 1.9, 2.2],
    ],
    trunk: { height: 4.2, radius: 0.5, colour: [120, 108, 92], lean: 0.6 },
  }),
  grown('acacia', {
    seed: 101,
    leaves: 3600,
    leaf: 0.3,
    green: [112, 122, 58],
    crown: [
      [0, 8.2, 0, 4.3, 0.9, 4.1],
      [2.4, 7.4, 1.0, 2.4, 0.7, 2.2],
      [-2.6, 7.6, -0.9, 2.4, 0.7, 2.4],
    ],
    trunk: { height: 7.4, radius: 0.24, colour: [112, 90, 66], lean: 0.7 },
  }),
  grown('jungle_a', {
    seed: 113,
    leaves: 6800,
    leaf: 0.36,
    green: [58, 100, 46],
    crown: [
      [0, 7.6, 0, 3.1, 2.1, 3.1],
      [2.2, 6.7, 1.2, 2.4, 1.6, 2.3],
      [-2.2, 6.9, -0.7, 2.5, 1.7, 2.4],
      [0.2, 5.6, -2.1, 2.0, 1.5, 2.0],
      [-0.6, 5.2, 2.1, 1.9, 1.5, 1.9],
    ],
    trunk: { height: 6, radius: 0.3, colour: [130, 116, 96] },
  }),
  grown('jungle_b', {
    seed: 127,
    leaves: 6200,
    leaf: 0.4,
    green: [76, 118, 44],
    crown: [
      [0, 6.4, 0, 2.6, 2.9, 2.6],
      [1.8, 4.9, -0.9, 2.1, 1.8, 2.0],
      [-1.7, 4.6, 1.0, 2.1, 1.9, 2.1],
      [0.4, 8.4, 0.2, 1.8, 1.4, 1.8],
    ],
    trunk: { height: 4, radius: 0.32, colour: [112, 96, 78] },
  }),
  // More shapes, so that no wood is one crown over and over (January 2027).
  grown('oak_c', {
    seed: 131,
    leaves: 6400,
    leaf: 0.34,
    green: [84, 114, 50],
    crown: [
      [0.2, 6.3, 0, 3.2, 2.0, 3.0],
      [3.1, 5.2, 0.6, 2.2, 1.5, 2.0],
      [-3.0, 5.5, -0.5, 2.3, 1.6, 2.2],
      [0.6, 5.0, 2.9, 2.1, 1.4, 1.9],
      [-0.7, 5.3, -2.8, 2.2, 1.5, 1.9],
      [1.2, 7.8, -0.6, 1.9, 1.3, 1.8],
    ],
    trunk: { height: 4, radius: 0.5, colour: [104, 82, 62] },
  }),
  grown('lime', {
    seed: 137,
    leaves: 5200,
    leaf: 0.29,
    green: [98, 128, 54],
    crown: [
      [0, 4.3, 0, 1.9, 2.3, 1.8],
      [0.3, 6.8, 0.1, 1.6, 2.4, 1.6],
      [-0.2, 8.6, -0.1, 1.0, 1.6, 1.0],
    ],
    trunk: { height: 2.6, radius: 0.28, colour: [108, 94, 78] },
  }),
  grown('ash', {
    seed: 139,
    leaves: 4200,
    leaf: 0.3,
    green: [110, 134, 62],
    vary: 0.3,
    crown: [
      [0.4, 7.9, 0, 1.9, 1.8, 1.8],
      [-1.7, 6.4, 0.7, 1.7, 1.3, 1.6],
      [2.0, 5.6, -0.8, 1.6, 1.3, 1.5],
      [-0.4, 4.7, -1.7, 1.5, 1.1, 1.4],
      [0.9, 4.4, 1.6, 1.3, 1.0, 1.3],
    ],
    trunk: { height: 6.4, radius: 0.26, colour: [126, 116, 100], lean: 0.3 },
  }),
  grown('scots_pine', {
    seed: 149,
    leaves: 3600,
    leaf: 0.3,
    green: [66, 92, 62],
    crown: [
      [0.2, 8.6, 0, 1.6, 1.3, 1.5],
      [-1.2, 7.3, 0.5, 1.4, 0.8, 1.3],
      [1.3, 6.7, -0.4, 1.4, 0.8, 1.3],
      [-0.2, 5.5, -0.9, 1.3, 0.6, 1.2],
    ],
    trunk: { height: 8, radius: 0.2, colour: [150, 98, 66], lean: 0.25 },
  }),
  grown('jungle_c', {
    seed: 151,
    leaves: 5600,
    leaf: 0.36,
    green: [84, 122, 54],
    crown: [
      [0, 8.7, 0, 3.6, 1.1, 3.5],
      [2.1, 8.0, 1.1, 2.2, 1.0, 2.0],
      [-2.2, 8.1, -0.8, 2.3, 1.0, 2.2],
      [0.3, 9.3, -0.3, 2.0, 0.7, 2.0],
    ],
    trunk: { height: 8, radius: 0.34, colour: [158, 148, 128] },
  }),
  grown('jungle_d', {
    seed: 157,
    leaves: 5600,
    leaf: 0.38,
    green: [52, 90, 42],
    crown: [
      [0.3, 5.6, 0.2, 2.0, 1.7, 1.9],
      [-2.1, 6.8, 0.6, 1.7, 1.4, 1.6],
      [2.2, 7.4, -0.5, 1.6, 1.5, 1.6],
      [0.1, 8.6, 1.2, 1.3, 1.3, 1.3],
      [-0.6, 4.6, -2.0, 1.7, 1.3, 1.6],
      [1.3, 4.2, 1.9, 1.6, 1.2, 1.5],
    ],
    trunk: { height: 5.6, radius: 0.3, colour: [112, 98, 82] },
  }),
  // The same broadleaved trees in winter.
  grown('bare_oak', {
    seed: 211,
    leaves: 0,
    leaf: 0,
    green: [136, 112, 92],
    crown: [
      [0, 6.2, 0, 3.9, 3.7, 3.9],
      [0, 5.0, 0, 4.4, 2.3, 4.4],
    ],
    trunk: { height: 3, radius: 0.4, colour: [92, 74, 60] },
    bare: { forks: 6, limbs: 6, twig: 0.042 },
  }),
  grown('bare_beech', {
    seed: 223,
    leaves: 0,
    leaf: 0,
    green: [150, 124, 104],
    crown: [[0, 6.1, 0, 2.7, 4.0, 2.7]],
    trunk: { height: 3.2, radius: 0.3, colour: [122, 110, 98] },
    bare: { forks: 6, limbs: 6, twig: 0.04 },
  }),
  grown('bare_lime', {
    seed: 227,
    leaves: 0,
    leaf: 0,
    green: [128, 102, 84],
    crown: [
      [0, 5.4, 0, 2.2, 3.6, 2.2],
      [0, 8.0, 0, 1.3, 2.1, 1.3],
    ],
    trunk: { height: 2.6, radius: 0.26, colour: [96, 80, 66] },
    bare: { forks: 6, limbs: 6, twig: 0.04 },
  }),
  grown('bare_birch', {
    seed: 229,
    leaves: 0,
    leaf: 0,
    green: [122, 92, 82],
    crown: [[0, 6.4, 0, 1.9, 3.7, 1.9]],
    trunk: { height: 4.6, radius: 0.17, colour: [206, 200, 190] },
    bare: { forks: 6, limbs: 7, twig: 0.038 },
  }),
  { name: 'palm', model: 'proc:palm', nodes: [], tint: [1.25, 1.2, 1.1] },
  { name: 'shrub_a', model: 'searsia_lucida', nodes: ['searsia_lucida_b_LOD0'] },
  { name: 'shrub_b', model: 'searsia_lucida', nodes: ['searsia_lucida_c_LOD0'] },
  { name: 'shrub_d', model: 'searsia_lucida', nodes: ['searsia_lucida_a_LOD0'] },
  {
    name: 'dry_bush',
    model: 'searsia_lucida',
    nodes: ['searsia_lucida_e_LOD0'],
    tint: [1.35, 1.12, 0.75],
  },
  { name: 'rock_a', model: 'boulder_01', nodes: [] },
  { name: 'rock_b', model: 'namaqualand_boulder_02', nodes: [] },
];

const only = process.argv.includes('--list');
if (only) {
  for (const v of VARIANTS) console.log(v.name, v.model);
  process.exit(0);
}

const paths = new Map<string, string>();
for (const v of VARIANTS)
  if (!/^(proc|grow):/.test(v.model) && !paths.has(v.model))
    paths.set(v.model, await polyHavenModel(v.model));
if (!paths.has('tree_small_02')) paths.set('tree_small_02', await polyHavenModel('tree_small_02'));
// The palm is built from photographed bark and leaves (Poly Haven, CC0).
const tex = (id: string, file: string): string =>
  `/@fs${join(paths.get(id)!, '..', 'textures', file)}`;
const PALM = `proc:palm:${tex('tree_small_02', 'tree_small_02_diff_1k.jpg')}|${tex('tree_small_02', 'tree_small_02_leaves_diff_1k.jpg')}`;

const server = await createServer({
  root: join(ROOT, 'tools/treebake'),
  configFile: false,
  logLevel: 'error',
  server: { port: 4299, strictPort: true, fs: { allow: [ROOT] } },
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') console.error('page:', m.text());
  });
  await page.goto('http://localhost:4299/index.html');
  await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
  const specs: BakeVariant[] = VARIANTS.map((v) => ({
    url: v.model.startsWith('grow:')
      ? v.model
      : v.model === 'proc:palm'
        ? PALM
        : `/@fs${paths.get(v.model)!}`,
    nodes: v.nodes,
    ...(v.dropMaterials ? { dropMaterials: v.dropMaterials } : {}),
    ...(v.tint ? { tint: v.tint } : {}),
    ...(v.squeeze ? { squeeze: v.squeeze } : {}),
  }));
  const t0 = Date.now();
  const res = (await page.evaluate(
    ([s, f]) =>
      (window as unknown as { bake: (v: BakeVariant[], f: number) => Promise<BakeResult> }).bake(
        s,
        f,
      ),
    [specs, FRAME] as const,
  )) as BakeResult;
  const out = join(ROOT, 'packages/render3d/assets/trees');
  mkdirSync(out, { recursive: true });
  const save = (name: string, url: string): number => {
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    writeFileSync(join(out, name), buf);
    return buf.length;
  };
  const a = save('trees_colour.webp', res.albedo);
  const n = save('trees_shape.webp', res.normal);
  writeFileSync(
    join(ROOT, 'tools/.cache/trees_preview.png'),
    Buffer.from(res.preview.slice(res.preview.indexOf(',') + 1), 'base64'),
  );
  const index = {
    frame: FRAME,
    azimuths: 8,
    elevations: [0.35, 1.0],
    variants: VARIANTS.map((v, i) => ({
      name: v.name,
      half: Math.round(res.frames[i]!.half * 1000) / 1000,
      centre: Math.round(res.frames[i]!.centre * 1000) / 1000,
      mean: res.means[i]!.map((v) => Math.round(v * 10000) / 10000),
    })),
  };
  writeFileSync(
    join(ROOT, 'packages/render3d/src/treeSheet.json'),
    JSON.stringify(index, null, 2) + '\n',
  );
  console.log(
    `${VARIANTS.length} variants in ${((Date.now() - t0) / 1000).toFixed(0)} s · colour ${(a / 1e6).toFixed(2)} MB · shape ${(n / 1e6).toFixed(2)} MB`,
  );
} finally {
  await browser.close();
  await server.close();
}
