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
import type { BakeResult, BakeVariant } from './treebake/bake.ts';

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
const VARIANTS: Variant[] = [
  { name: 'fir_a', model: 'fir_tree_01', nodes: ['fir_tree_01_a_LOD0'], tint: [0.62, 0.86, 0.74] },
  { name: 'fir_b', model: 'fir_tree_01', nodes: ['fir_tree_01_b_LOD0'], tint: [0.62, 0.86, 0.74] },
  {
    name: 'cypress',
    model: 'fir_tree_01',
    nodes: ['fir_tree_01_a_LOD0'],
    squeeze: 0.42,
    tint: [0.62, 0.86, 0.74],
  },
  { name: 'broadleaf_a', model: 'tree_small_02', nodes: [] },
  { name: 'broadleaf_b', model: 'island_tree_01', nodes: [], dropMaterials: [] },
  { name: 'olive', model: 'island_tree_02', nodes: [] },
  { name: 'acacia', model: 'jacaranda_tree', nodes: [] },
  { name: 'palm', model: 'proc:palm', nodes: [] },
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
  if (!v.model.startsWith('proc:') && !paths.has(v.model))
    paths.set(v.model, await polyHavenModel(v.model));
// The palm is built from photographed bark and leaves (Poly Haven, CC0).
const tex = (id: string, file: string): string =>
  `/@fs${join(paths.get(id)!, '..', 'textures', file)}`;
const PALM = `proc:palm:${tex('tree_small_02', 'tree_small_02_diff_1k.jpg')}|${tex('tree_small_02', 'tree_small_02_leaves_diff_1k.jpg')}`;

const server = await createServer({
  root: join(ROOT, 'tools/treebake'),
  configFile: false,
  logLevel: 'error',
  server: { port: 4199, strictPort: true, fs: { allow: [ROOT] } },
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') console.error('page:', m.text());
  });
  await page.goto('http://localhost:4199/index.html');
  await page.waitForFunction(() => (window as unknown as { ready?: boolean }).ready === true);
  const specs: BakeVariant[] = VARIANTS.map((v) => ({
    url: v.model === 'proc:palm' ? PALM : `/@fs${paths.get(v.model)!}`,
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
