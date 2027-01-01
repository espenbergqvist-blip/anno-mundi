/**
 * npx tsx tools/bake-relief-fine.ts [--low 27] — the real ridges and valleys of the 3D map, at 8
 * samples per tile edge, from the cached NOAA ETOPO 2022 60 arc-second grid (the same source as
 * `bake-relief`, which must have run first: this file holds only the difference from it).
 *
 * The measured ridges are first worn into the shape of country as steep as it is drawn here
 * (lib/fineBake.ts `wear`, lib/erode.ts): a few main crests, long joined valleys, low foothills. The
 * rivers as drawn lie in valleys of their own, so this has to run again if riverNetwork.ts bends them
 * otherwise. The great volcanoes (packages/render3d/src/cones.ts) are raised on top. About 3 minutes.
 *
 * Display only. Output: packages/render3d/assets/terrain/fine.bin.gz; the form is in
 * packages/render3d/src/fineRelief.ts. `--low`: mean difference in metres at which detail begins (all of it from twice that).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'fflate';
import { fromFile } from 'geotiff';
import { MAP_COLS, MAP_ROWS, TOP_LAT } from '@anno/sim';
import { FINE_BLOCK, FINE_PER, packFine } from '../packages/render3d/src/fineRelief.ts';
import { buildRivers } from '../packages/render3d/src/riverNetwork.ts';
import { bakedInput, loadBakedMap } from './lib/bakedMap.ts';
import {
  blockOf,
  conesAt,
  crisp,
  keep,
  raiseCones,
  rivers,
  shares,
  smoothRelief,
  wear,
} from './lib/fineBake.ts';
import { DATA, ROOT } from './lib/loadData.ts';

const at = process.argv.indexOf('--low');
const LOW = at > 0 ? Number(process.argv[at + 1]) : 27;
const look = process.argv.indexOf('--look');
const LOOK = look > 0 ? process.argv[look + 1]! : null;
const ETOPO = join(ROOT, 'tools', '.cache', 'ETOPO_2022_v1_60s_N90W180_surface.tif');
if (!existsSync(ETOPO)) throw new Error(`Missing ${ETOPO}: run npm run bake-map first.`);
/** ETOPO cells (one arc minute) per row of the world and per tile edge. */
const SW = 21600;
const CELL = 15;
const SH = MAP_ROWS * CELL;
const ROW_OFFSET = (90 - TOP_LAT) * 60;
const W = MAP_COLS * FINE_PER;
const H = MAP_ROWS * FINE_PER;

const began = Date.now();
const image = await (await fromFile(ETOPO)).getImage();
const diff = new Float32Array(W * H);
const lowest = new Int16Array(W * H).fill(32767);
const highest = new Int16Array(W * H);
const xs = shares(W, CELL / FINE_PER, SW);
const zs = shares(H, CELL / FINE_PER, SH);
// Bands as high as the file's own blocks, several at a time.
const BAND = 256;
const top = Math.floor(ROW_OFFSET / BAND);
const end = Math.ceil((ROW_OFFSET + SH) / BAND);
/** For every source row, the rows of the result it has a share in. */
const into: [number, number][][] = Array.from({ length: SH }, () => []);
zs.forEach((z, y) => z.w.forEach((w, k) => into[z.from + k]!.push([y, w])));
const band = async (b: number): Promise<void> => {
  const from = Math.max(ROW_OFFSET, b * BAND);
  const to = Math.min(ROW_OFFSET + SH, (b + 1) * BAND);
  const got = (await image.readRasters({ window: [0, from, SW, to] }))[0] as Float32Array;
  const line = new Float32Array(W);
  const least = new Int16Array(W);
  const most = new Int16Array(W);
  for (let r = from; r < to; r++) {
    const s = (r - from) * SW;
    for (let x = 0; x < W; x++) {
      const q = xs[x]!;
      let v = 0;
      let lo = 32767;
      let hi = 0;
      // (The sea counts as level ground at 0: its floor must not pull a cliff down.)
      for (let j = 0; j < q.w.length; j++) {
        const m = Math.max(0, got[s + q.from + j]!);
        v += m * q.w[j]!;
        if (m < lo) lo = m;
        if (m > hi) hi = m;
      }
      line[x] = v;
      least[x] = lo;
      most[x] = hi;
    }
    for (const [y, w] of into[r - ROW_OFFSET]!)
      for (let x = 0, i = y * W; x < W; x++, i++) {
        diff[i]! += line[x]! * w;
        if (least[x]! < lowest[i]!) lowest[i] = least[x]!;
        if (most[x]! > highest[i]!) highest[i] = most[x]!;
      }
  }
};
let next = top;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < end) await band(next++);
  }),
);
console.log(`[fine] elevation read in ${((Date.now() - began) / 1000).toFixed(0)} s`);

const height = diff;
const { layers, meta } = loadBakedMap();
const WET = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
const wet = meta.terrain.map((k) => WET.has(k));
const land = Uint8Array.from(layers.terrain, (t) => (wet[t] ? 0 : 1));
const smooth = smoothRelief(
  gunzipSync(readFileSync(join(DATA, 'map', 'relief.bin.gz'))),
  MAP_COLS,
  MAP_ROWS,
  2,
);
const away = (z: Float32Array) => {
  const d = new Float32Array(z.length);
  for (let i = 0; i < z.length; i++) d[i] = z[i]! - smooth[i]!;
  return d;
};
const kept = keep(away(height), land, MAP_COLS, MAP_ROWS, LOW);
const cones = conesAt();
for (const k of cones) {
  const R = Math.ceil(k.radius + 0.6);
  for (let j = -R; j <= R; j++)
    for (let i = -R; i <= R; i++) {
      const t = (Math.floor(k.z) + j) * MAP_COLS + Math.floor(k.x) + i;
      if (land[t]) kept[t] = 1;
    }
}
crisp(height, lowest, highest, W, H);
wear(height, kept, rivers(buildRivers(bakedInput()), MAP_COLS, MAP_ROWS), MAP_COLS, MAP_ROWS, (t) =>
  console.log(`[fine] ${t} after ${((Date.now() - began) / 1000).toFixed(0)} s`),
);
raiseCones(height, cones, W, H);
if (LOOK) writeFileSync(LOOK, new Uint8Array(height.buffer));
for (let i = 0; i < height.length; i++) diff[i] = height[i]! - smooth[i]!;
const raw = packFine(MAP_COLS, MAP_ROWS, (bx, by) =>
  blockOf(diff, kept, MAP_COLS, MAP_ROWS, bx, by),
);
const gz = gzipSync(raw, { level: 9, mtime: 0 });
writeFileSync(join(ROOT, 'packages/render3d/assets/terrain/fine.bin.gz'), gz);
const blocks = Math.floor(raw.length / (FINE_BLOCK * FINE_PER) ** 2);
console.log(
  `[fine] ${blocks} of ${(MAP_COLS * MAP_ROWS) / FINE_BLOCK ** 2} blocks, ` +
    `${(raw.length / 1048576).toFixed(2)} MB, ${(gz.length / 1048576).toFixed(2)} MB compressed, ` +
    `${((Date.now() - began) / 1000).toFixed(0)} s`,
);
