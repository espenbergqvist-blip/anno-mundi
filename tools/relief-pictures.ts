/**
 * npx tsx tools/relief-pictures.ts [--only alps,andes] [--out folder] — the land's shape before and
 * after the finer relief (packages/render3d/src/fineRelief.ts), without a browser: each picture
 * shows today's ground on the left and the finer one on the right, from straight above and, below
 * it, a part of it at the slant of the game's near camera (41°), with the sun where the game has it.
 *
 * Today's side is worked out from the game's own code (heights.ts, relief.ts, landform.ts) and the
 * sums of its ground shader (terrain.ts). One plain ground colour, so that only the shape speaks.
 */
import { execFileSync, spawn } from 'node:child_process';
import { readdirSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { gunzipSync } from 'fflate';
import { crc32 } from 'node:zlib';
import { atOnce, type MapInput } from '@anno/render';
import { FLAG, MAP_COLS, MAP_ROWS, NO_SNOW, TOP_LAT } from '@anno/sim';
import {
  fineAtlasSteps,
  fineLift,
  fineSteps,
  levelTowns,
  FINE_BLOCK,
  FINE_PER,
  FINE_SHADE,
  MOUNT_FADE,
  MOUNT_SHADE,
  SOFT,
} from '../packages/render3d/src/fineRelief.ts';
import { buildHeights } from '../packages/render3d/src/heights.ts';
import {
  AMP_MAX,
  landHeight,
  mountAt,
  riverAt,
  sampleGrid,
  shoreAt,
} from '../packages/render3d/src/landform.ts';
import { reliefSteps } from '../packages/render3d/src/relief.ts';
import { loadBakedMap } from './lib/bakedMap.ts';
import { DATA, ROOT } from './lib/loadData.ts';

const word = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const OUT = resolve(word('out') ?? join(ROOT, 'docs/mockups/landscape/relief'));
const ONLY = word('only')?.split(',');
/** West, north, and tiles across and down; then the same for the slanting view. */
const PLACES: Record<string, { from: [number, number]; near: [number, number] }> = {
  alps: { from: [5, 49], near: [6.2, 48] },
  himalaya: { from: [80, 32.5], near: [83.5, 30.8] },
  andes: { from: [-77, -9], near: [-74, -11] },
  norway: { from: [4, 64], near: [5, 62.8] },
  japan: { from: [134, 39], near: [135.8, 37.8] },
  appalachians: { from: [-84, 40.5], near: [-82.5, 38.5] },
};
const PLAN = { w: 44, h: 26, px: 18 };
const SLANT = { w: 22, h: 17, px: 36 };

// Each place in a process of its own, four at a time.
if (!ONLY || ONLY.length > 1) {
  const left = ONLY ? [...ONLY] : Object.keys(PLACES);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let name = left.shift(); name; name = left.shift()) {
        const args = [...process.execArgv, process.argv[1]!, '--only', name, '--out', OUT];
        const code = await new Promise((done) =>
          spawn(process.execPath, args, { stdio: 'inherit' }).on('exit', done),
        );
        if (code !== 0) throw new Error(`The picture of ${name} failed`);
      }
    }),
  );
  process.exit(0);
}

const packed = (f: string) => gunzipSync(readFileSync(f));
const terrainDir = join(ROOT, 'packages/render3d/assets/terrain');
const { layers, meta } = loadBakedMap();
const great = new Set(
  (readdirSync(join(DATA, 'settlements'), { recursive: true }) as string[])
    .filter((f) => f.endsWith('.json'))
    .flatMap(
      (f) =>
        JSON.parse(readFileSync(join(DATA, 'settlements', f), 'utf8')) as {
          id: string;
          greatCity: boolean;
        }[],
    )
    .filter((t) => t.greatCity)
    .map((t) => t.id),
);
const sites = Object.entries(meta.settlements).map(([id, t]) => ({
  col: t.col,
  row: t.row,
  great: great.has(id),
}));
const map: MapInput = {
  cols: MAP_COLS,
  rows: MAP_ROWS,
  terrain: layers.terrain,
  flags: layers.flags,
  distLand: layers.distLand,
  terrainKeys: meta.terrain,
  openOceanTens: 40,
  flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
  snowTier: new Uint8Array(MAP_COLS * MAP_ROWS).fill(NO_SNOW),
  noSnow: NO_SNOW,
  equatorRow: TOP_LAT * 4,
  region: layers.region,
  relief: packed(join(DATA, 'map/relief.bin.gz')),
  reliefPerTile: 2,
  coast: packed(join(terrainDir, 'coast.bin.gz')),
  mountains: packed(join(terrainDir, 'mountains.bin.gz')),
  sites,
};
const time = <T>(what: string, f: () => T): T => {
  const a = performance.now();
  const r = f();
  console.log(`[pictures] ${what}: ${(performance.now() - a).toFixed(0)} ms`);
  return r;
};
const field = time('today’s land', () => buildHeights(map));
const form = field.form!;
const light = time('today’s light', () => atOnce(reliefSteps(field))).image.data as Uint8Array;
const bytes = packed(join(terrainDir, 'fine.bin.gz'));
const fine = time('finer relief read', () => atOnce(fineSteps(bytes)));
time('towns levelled', () => levelTowns(fine, sites));
const tex = time('finer light', () => atOnce(fineAtlasSteps(fine)));
const atlas = tex.image as { data: Uint8Array; width: number; height: number };
console.log(
  `[pictures] held: ${((fine.data.length + fine.index.byteLength + fine.floor.byteLength) / 1048576).toFixed(1)} MB; ` +
    `texture ${atlas.width} × ${atlas.height}, ${((atlas.data.length * 1.25) / 1048576).toFixed(1)} MB`,
);

const ease = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bedAt = (rv: number, amp: number): number =>
  ease(0.05 + 0.67 * Math.min(1, amp * 1.4), 0.75 + 0.2 * Math.min(1, amp * 1.4), rv);
const ampAt = (x: number, z: number): number =>
  (sampleGrid(form.amp, field.w, field.h, field.per, x, z) / 255) * AMP_MAX;
type Ground = (x: number, z: number) => number;
const oldGround: Ground = (x, z) => landHeight(form, x, z);
const newGround: Ground = (x, z) => {
  const s = shoreAt(form, x, z);
  const inland = ease(0.15, 0.95, s);
  const y = landHeight(form, x, z, false);
  if (inland <= 0) return y;
  const amp = ampAt(x, z);
  const m = mountAt(form, x, z) * amp;
  return Math.max(
    0.012,
    y + inland * fineLift(fine, x, z, m, amp, bedAt(riverAt(form, x, z), amp)),
  );
};

/** One channel of today's light texture between its samples, as the graphics card reads it. */
const lit = (x: number, z: number, k: number): number => {
  const fx = x * 2 - 0.5;
  const fz = Math.min(field.h - 1.001, Math.max(0, z * 2 - 0.5));
  const a = Math.floor(fx);
  const b = Math.floor(fz);
  const at = (i: number, j: number) =>
    light[((b + j) * field.w + ((a + i + field.w) % field.w)) * 4 + k]!;
  const u = fx - a;
  const v = fz - b;
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
};
/** What `fineRelief` in FINE_GLSL gives, close in. */
const fineLit = (x: number, z: number): [number, number, number] => {
  const bx = Math.floor(x / FINE_BLOCK);
  const bz = Math.floor(z / FINE_BLOCK);
  const i = (bz * (MAP_COLS / FINE_BLOCK) + bx) * 4;
  const slot = atlas.data[i]! + atlas.data[i + 1]! * 256 - 1;
  if (slot < 0) return [0, 0, 1];
  const head = 2 * Math.ceil(fine.index.length / atlas.width / 2);
  const u = (slot % 120) * 34 + 0.5 + (x - bx * FINE_BLOCK) * FINE_PER;
  const v = head + Math.floor(slot / 120) * 34 + 0.5 + (z - bz * FINE_BLOCK) * FINE_PER;
  const a = Math.floor(u);
  const b = Math.floor(v);
  const s = [0, 1, 2].map((k) => {
    const at = (p: number, q: number) => atlas.data[((b + q) * atlas.width + a + p) * 4 + k]!;
    return (
      (at(0, 0) * (1 - u + a) + at(1, 0) * (u - a)) * (1 - v + b) +
      (at(0, 1) * (1 - u + a) + at(1, 1) * (u - a)) * (v - b)
    );
  });
  const slope = (q: number) => {
    const e = Math.max(-0.95, Math.min(0.95, (q - 128) / 127));
    return e / (1 - Math.abs(e));
  };
  return [slope(s[0]!), slope(s[1]!), s[2]! / 255];
};
const mountSlope = (x: number, z: number): [number, number] => {
  const e = 0.02;
  return [
    (mountAt(form, x + e, z) - mountAt(form, x - e, z)) / (2 * e),
    (mountAt(form, x, z + e) - mountAt(form, x, z - e)) / (2 * e),
  ];
};
const SUN = [-0.55, 0.62, 0.48].map((v) => v / Math.hypot(0.55, 0.62, 0.48)) as [
  number,
  number,
  number,
];
const tone = (v: number): number => {
  const c = v * 0.62;
  const t = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return Math.round(255 * Math.pow(Math.min(1, Math.max(0, t)), 1 / 2.2));
};
const paint = (
  x: number,
  z: number,
  newer: boolean,
  shade: number,
  px: number,
): [number, number, number] => {
  const S = shoreAt(form, x, z);
  if (S < 0) return [62, 92, 112];
  const rv = riverAt(form, x, z);
  const raw = ampAt(x, z);
  const open = ease(0.1, 0.6, S) * (1 - bedAt(rv, raw));
  const amp = raw * open * (newer ? MOUNT_SHADE * (1 - ease(...MOUNT_FADE, px)) : 1);
  const md = amp > 0.002 ? mountSlope(x, z) : [0, 0];
  let sx = (lit(x, z, 0) - 128) / 31.75 + md[0]! * amp * 2.3;
  let sz = (lit(x, z, 1) - 128) / 31.75 + md[1]! * amp * 2.3;
  let ao = lit(x, z, 2) / 255;
  if (newer) {
    const f = fineLit(x, z);
    sx += f[0] * FINE_SHADE * open;
    sz += f[1] * FINE_SHADE * open;
    ao *= 1 + (f[2] - 1) * open;
    const k = 1 / Math.sqrt(1 + (sx * sx + sz * sz) / SOFT ** 2);
    sx *= k;
    sz *= k;
  }
  const n = 1 / Math.hypot(sx, 1, sz);
  const sun = Math.max(0, (-sx * SUN[0] + SUN[1] - sz * SUN[2]) * n) * shade * 1.35;
  const sky = ao * 0.5 * (0.6 + 0.4 * n);
  const c: [number, number, number] = rv > 0.93 ? [0.12, 0.2, 0.3] : [0.42, 0.4, 0.3];
  return [
    tone(c[0] * (sun * 1.05 + sky * 0.85)),
    tone(c[1] * (sun + sky)),
    tone(c[2] * (sun * 0.86 + sky * 1.25)),
  ];
};

const GAP = 8;
const PW = PLAN.w * PLAN.px;
const PH = PLAN.h * PLAN.px;
const SIN = Math.sin((41 * Math.PI) / 180);
const COS = Math.cos((41 * Math.PI) / 180);
const SH = Math.round(SLANT.h * SLANT.px * SIN);
const W = 2 * PW + GAP;
const H = PH + GAP + SH;

function picture(name: string): void {
  const p = PLACES[name]!;
  const out = Buffer.alloc((W * 3 + 1) * H, 235);
  for (let y = 0; y < H; y++) out[y * (W * 3 + 1)] = 0;
  const put = (x: number, y: number, c: [number, number, number]) => {
    const o = y * (W * 3 + 1) + 1 + x * 3;
    out[o] = c[0];
    out[o + 1] = c[1];
    out[o + 2] = c[2];
  };
  const tile = ([lon, lat]: [number, number]): [number, number] => [
    (lon + 180) * 4,
    (TOP_LAT - lat) * 4,
  ];
  for (const newer of [false, true]) {
    const left = newer ? PW + GAP : 0;
    const [x0, z0] = tile(p.from);
    for (let y = 0; y < PH; y++)
      for (let x = 0; x < PW; x++)
        put(
          left + x,
          y,
          paint(x0 + (x + 0.5) / PLAN.px, z0 + (y + 0.5) / PLAN.px, newer, 1, 1 / PLAN.px),
        );
    // The slanting view: the ground as the near mesh has it (4 corners to a tile edge).
    const [nx, nz] = tile(p.near);
    const M = 4;
    const gw = (SLANT.w + 8) * M;
    const gh = (SLANT.h + 8) * M;
    const ground = newer ? newGround : oldGround;
    const g = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++)
      for (let i = 0; i < gw; i++) g[j * gw + i] = ground(nx - 4 + i / M, nz - 4 + j / M);
    const high: Ground = (x, z) => {
      const u = Math.min(gw - 1.001, Math.max(0, (x - nx + 4) * M));
      const v = Math.min(gh - 1.001, Math.max(0, (z - nz + 4) * M));
      const a = Math.floor(u);
      const b = Math.floor(v);
      const at = (i: number, j: number) => g[(b + j) * gw + a + i]!;
      return (
        (at(0, 0) * (1 - u + a) + at(1, 0) * (u - a)) * (1 - v + b) +
        (at(0, 1) * (1 - u + a) + at(1, 1) * (u - a)) * (v - b)
      );
    };
    const shadow = (x: number, z: number, y: number): number => {
      let clear = 1;
      for (let t = 0.12; t < 3; t += 0.1)
        clear = Math.min(
          clear,
          1 + (y + 0.03 + t * SUN[1] - high(x + t * SUN[0], z + t * SUN[2])) * 9,
        );
      return Math.max(0, clear);
    };
    for (let x = 0; x < PW; x++) {
      const wx = nx + (x + 0.5) / SLANT.px;
      if (wx > nx + SLANT.w) continue;
      let top = SH;
      // From the foot of the picture away from the eye: only what rises above the nearer ground shows.
      for (let s = 0; s < (SLANT.h + 7.5) * 40 && top > 0; s++) {
        const wz = nz + SLANT.h + 3.9 - s / 40;
        const h = Math.max(0, high(wx, wz));
        const y = Math.round(((wz - nz) * SIN - h * COS) * SLANT.px);
        if (y >= top) continue;
        const c = paint(wx, wz, newer, shadow(wx, wz, h), 1 / SLANT.px);
        for (let k = Math.max(0, y); k < top; k++) put(left + x, PH + GAP + k, c);
        top = Math.max(0, y);
      }
    }
  }
  const chunk = (kind: string, body: Buffer): Buffer => {
    const all = Buffer.concat([Buffer.alloc(4), Buffer.from(kind), body, Buffer.alloc(4)]);
    all.writeUInt32BE(body.length, 0);
    all.writeUInt32BE(crc32(all.subarray(4, -4)), all.length - 4);
    return all;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0);
  head.writeUInt32BE(H, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const file = join(OUT, `${name}.png`);
  writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', head),
      chunk('IDAT', deflateSync(out, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
  // (Smaller where the Mac's own converter is at hand.)
  if (process.platform === 'darwin') {
    const jpg = join(OUT, `${name}.jpg`);
    execFileSync(
      'sips',
      ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', file, '--out', jpg],
      {
        stdio: 'ignore',
      },
    );
    rmSync(file);
  }
}
mkdirSync(OUT, { recursive: true });
time(ONLY[0]!, () => picture(ONLY[0]!));
