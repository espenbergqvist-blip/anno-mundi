/**
 * What kind of coast lies where, and the colour of every sea (the rules of section 6 of
 * docs/LANDSCAPE_ART_GUIDE.md), for `npm run bake-coast`. Display only.
 *
 * The rule looks at the height of the land behind the shore, how low it lies, the depth before it,
 * how open the sea is, the great rivers and the climate. Named places it gets wrong, or whose fame
 * it misses, are set by hand (`PLACES`). Colours and places are art choices from general knowledge.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'fflate';
import { FLAG, MAP_COLS, MAP_ROWS, TOP_LAT, type MapLayers, type MapMeta } from '@anno/sim';
import { decodeMetres } from '../../packages/render3d/src/heights.ts';
import { buildRivers } from '../../packages/render3d/src/riverNetwork.ts';
import { KIND, KINDS, SEA_GRIDS } from '../../packages/render3d/src/shoreData.ts';
import { DATA } from './loadData.ts';

type Shore = 'fjord' | 'skerries' | 'cliff' | 'rocky' | 'shingle' | 'beach' | 'mud' | 'mangrove';
type Look = { rock: number; sand: number; mud: number; tone: number };
const LOOK: Record<Shore, Look> = {
  fjord: { rock: 1, sand: 0, mud: 0, tone: 0.3 },
  skerries: { rock: 0.75, sand: 0.06, mud: 0, tone: 0.34 },
  cliff: { rock: 0.95, sand: 0.05, mud: 0, tone: 0.45 },
  rocky: { rock: 0.6, sand: 0.28, mud: 0, tone: 0.6 },
  shingle: { rock: 0.3, sand: 0.35, mud: 0, tone: 0.48 },
  beach: { rock: 0, sand: 0.6, mud: 0, tone: 0.8 },
  mud: { rock: 0, sand: 0.3, mud: 1, tone: 0.6 },
  mangrove: { rock: 0, sand: 0, mud: 1, tone: 0.1 },
};
/** Places set by hand: longitude, latitude, reach in tiles, class, colour of the strand. */
const PLACES: [lon: number, lat: number, reach: number, shore: Shore, tone?: number][] = [
  [14.5, 68.3, 7, 'fjord'], // Lofoten
  [-5.6, 57.3, 6, 'fjord'], // west Scotland
  [-127.8, 52.3, 10, 'fjord'], // British Columbia
  [-7, 62.1, 4, 'cliff', 0.1], // Faroe Islands
  [14.6, -23.5, 16, 'beach', 0.72], // Namib
  [0.3, 52.9, 2.5, 'mud'], // the Wash
  [4.6, 43.4, 2.5, 'mud'], // Camargue
  [12.4, 45, 2.5, 'mud'], // the Po's mouth and the lagoon of Venice
  [108.5, 21.6, 5, 'mangrove'], // Gulf of Tonkin, north shore
  [1.4, 51.1, 2.2, 'cliff', 1], // Dover and Calais: chalk
  [8, 53.7, 6, 'mud'], // Wadden Sea
  [-9.5, 53, 5, 'cliff', 0.3], // west Ireland
  [-149.4, -17.7, 5, 'cliff', 0.12], // Tahiti
  [-18.5, 65, 18, 'cliff', 0.1], // Iceland
  [-156, 20.5, 16, 'cliff', 0.1], // Hawaii
  [9, 44.1, 5, 'cliff', 0.4], // Liguria
  [7.2, 43.6, 4, 'rocky', 0.55], // the Riviera
];
/** Reefs set by hand, out at sea. */
const REEFS: [lon: number, lat: number, reach: number][] = [
  [146, -17, 8],
  [150, -20.5, 10],
  [-78, 24.5, 12],
];

type Three = [shallow: string, shelf: string, deep: string];
/** Colours of the seas in the sun, seen straight down (section 6 of the guide). */
const SEA = {
  north: ['#4C7478', '#2B5363', '#1A3A50'],
  northSea: ['#678A88', '#3B6672', '#26506A'],
  baltic: ['#4F7476', '#305866', '#1F4357'],
  mid: ['#568C90', '#2A6073', '#193F5A'],
  med: ['#4F969A', '#25677D', '#16405F'],
  black: ['#4B8284', '#225668', '#15364E'],
  tropic: ['#6A9C86', '#35737C', '#174A66'],
  reef: ['#6FC0B4', '#2F8C9C', '#124A6E'],
  silt: ['#839A8E', '#4E7A7E', '#2F6074'],
  cold: ['#5A8380', '#33636A', '#1E475A'],
  south: ['#47666B', '#2A4956', '#172F40'],
  lakeNorth: ['#4D7682', '#30596D', '#234A61'],
  lakeHigh: ['#7FB7B5', '#3F8EAA', '#2F7FA3'],
  lakeSalt: ['#6BA3A8', '#42859A', '#2F728A'],
  lakeTropic: ['#4F8688', '#327482', '#27647A'],
  lakeShallow: ['#5E959F', '#3E7C90', '#2C6880'],
  lakeMid: ['#4F8A92', '#327080', '#1F4F66'],
} satisfies Record<string, Three>;
type Sea = keyof typeof SEA;

/** Mouths of the rivers that stain the sea. */
const MUDDY: [lon: number, lat: number, much?: number][] = [
  [-50, 0], // Amazon
  [119, 37.7], // Huang He
  [121.5, 31.5], // Yangtze
  [90.5, 22.3], // Ganges and Brahmaputra
  [67.5, 24], // Indus
  [-89.5, 29.3], // Mississippi
  [95.5, 16], // Irrawaddy
  [106.5, 10], // Mekong
  [106.5, 20.3], // Red River
  [-62, 9], // Orinoco
  [-57.5, -34.5], // La Plata
  [12.4, 45, 0.5], // Po
  [31, 31.5, 0.55], // Nile
  [29.6, 45.1, 0.6], // Danube
  [6, 4.4], // Niger
  [48.5, 30], // Tigris and Euphrates
];

const box = (lon: number, lat: number, w: number, e: number, s: number, n: number) =>
  lon >= w && lon <= e && lat >= s && lat <= n;

function seaAt(lon: number, lat: number): Sea {
  if (box(lon, lat, 27.3, 42, 40.9, 47.6) || box(lon, lat, 46, 55.5, 36, 48)) return 'black';
  if (box(lon, lat, -5.5, 36.5, 30, 41) || box(lon, lat, -1, 27.3, 41, 46)) return 'med';
  if (box(lon, lat, 12.6, 31, 53.3, 66.2) || box(lon, lat, -96, -76, 51, 64)) return 'baltic';
  if (box(lon, lat, 32, 42, 63.5, 68)) return 'baltic';
  if (box(lon, lat, -7, 12.6, 49.2, 58.5) && !box(lon, lat, -7, -5, 55.5, 58.5)) return 'northSea';
  if (box(lon, lat, 117, 125.5, 30.5, 41.5) || box(lon, lat, 85, 93, 20.5, 23)) return 'silt';
  if (box(lon, lat, -53, -43, -3, 6)) return 'silt';
  if (box(lon, lat, -83, -69, -38, -4) || box(lon, lat, 4, 18.6, -34, -13)) return 'cold';
  if (box(lon, lat, -20, -8, 19, 35) || box(lon, lat, -130, -110, 25, 46)) return 'cold';
  if (lat < -43) return 'south';
  if (lat > 46) return 'north';
  return Math.abs(lat) < 28 ? 'tropic' : 'mid';
}
function lakeAt(lon: number, lat: number, high: number): Sea {
  if (box(lon, lat, 35, 36, 30.8, 32) || box(lon, lat, 42, 46, 37, 39)) return 'lakeSalt';
  if (box(lon, lat, 12, 16, 11, 15) || box(lon, lat, 58, 79, 43, 47.5)) return 'lakeShallow';
  if (high > 2800) return 'lakeHigh';
  if (Math.abs(lat) < 20) return 'lakeTropic';
  return lat > 52 ? 'lakeNorth' : 'lakeMid';
}

export interface CoastKinds {
  /** The kinds (KIND) and then the colours of the sea, for every 2 × 2 tiles. */
  grids: Uint8Array[];
  /** Steep land cut by ice: real fjords may divide its tiles. */
  steep: (c: number, r: number) => boolean;
  /** How ragged the small coves are (1: usual). */
  rough: (c: number, r: number) => number;
  /** The class of a coastal land tile. */
  shore: (c: number, r: number) => Shore | undefined;
}

export function coastKinds(layers: MapLayers, meta: MapMeta): CoastKinds {
  const W = MAP_COLS;
  const H = MAP_ROWS;
  const WET = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
  const lakeId = meta.terrain.indexOf('lake');
  const wet = Uint8Array.from(layers.terrain, (t) => (WET.has(meta.terrain[t]!) ? 1 : 0));
  const relief = gunzipSync(readFileSync(join(DATA, 'map', 'relief.bin.gz')));
  const wrap = (c: number) => ((c % W) + W) % W;
  const at = (c: number, r: number) => Math.min(H - 1, Math.max(0, r)) * W + wrap(c);
  const metres = (c: number, r: number, i: number, j: number) =>
    decodeMetres(relief[(Math.min(H - 1, Math.max(0, r)) * 2 + j) * W * 2 + wrap(c) * 2 + i]!);
  const climate = (i: number) => meta.climate[layers.climate[i]!] ?? 'none';

  // Great rivers' mouths, as wide as they were drawn when the rule was tuned (December 2026).
  const rivers = buildRivers({
    cols: W,
    rows: H,
    terrain: layers.terrain,
    flags: layers.flags,
    distLand: layers.distLand,
    terrainKeys: meta.terrain,
    openOceanTens: 50,
    flagBits: { riverEast: FLAG.riverEast, riverSouth: FLAG.riverSouth, coastal: FLAG.coastal },
    snowTier: new Uint8Array(0),
    noSnow: 255,
    equatorRow: TOP_LAT * 4,
    region: layers.region,
    relief,
    reliefPerTile: 2,
  });
  const mouths = rivers
    .filter((r) => r.mouth)
    .map((r) => {
      const [x, z] = r.pts.at(-1)!;
      return { x, z, half: Math.min(0.105, 0.012 + 0.0098 * Math.sqrt(r.water)) * 1.7 };
    });
  const riv = new Float32Array(W * H);
  for (const m of mouths) {
    const reach = 1.5 + 45 * m.half;
    const n = Math.ceil(reach);
    for (let dr = -n; dr <= n; dr++)
      for (let dc = -n; dc <= n; dc++) {
        if (Math.hypot(dc + 0.5, dr + 0.5) > reach) continue;
        const r = Math.floor(m.z) + dr;
        if (r < 0 || r >= H) continue;
        const k = at(Math.floor(m.x) + dc, r);
        riv[k] = Math.max(riv[k]!, m.half);
      }
  }

  const DIRS = Array.from({ length: 16 }, (_, i) => [
    Math.cos((i * Math.PI) / 8),
    Math.sin((i * Math.PI) / 8),
  ]);
  /** Of 16 directions, the share with open water for 12 tiles. */
  const openAt = (c: number, r: number): number => {
    let n = 0;
    for (const [dx, dy] of DIRS) {
      let open = true;
      for (let s = 1.5; s <= 12 && open; s += 0.75)
        if (!wet[at(Math.round(c + dx! * s), Math.round(r + dy! * s))]) open = false;
      if (open) n++;
    }
    return n / 16;
  };

  const shore = new Map<number, Shore>();
  const tone = new Map<number, number>();
  const steep = new Uint8Array(W * H);
  const sums = new Float32Array(W * H * 4);
  const weight = new Float32Array(W * H);
  const exposure = new Float32Array(W * H).fill(-1);
  const reef = new Float32Array(W * H);
  const iceGrid = new Float32Array(W * H);
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const i = at(c, r);
      const lon = (c + 0.5) / 4 - 180;
      const lat = TOP_LAT - (r + 0.5) / 4;
      let sea = false;
      let lakeOnly = true;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const j = at(c + dc, r + dr);
          if (wet[j]) {
            sea = true;
            if (layers.terrain[j] !== lakeId) lakeOnly = false;
          }
        }
      let high = -Infinity;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++)
          for (let k = 0; k < 4; k++)
            if (!wet[at(c + dc, r + dr)])
              high = Math.max(high, metres(c + dc, r + dr, k & 1, k >> 1));
      const k = climate(i);
      const ice =
        (lat >= 56 && !(k === 'Cfb' && high < 80)) ||
        lat < -42 ||
        (lat > 48 && lon > -170 && lon < -121) ||
        (lat > 46 && lon > -75 && lon < -52);
      if (ice && high >= 250) steep[i] = 1;
      if (wet[i] || !sea) continue;
      let low = 0;
      let lows = 0;
      let D = 0;
      let deeps = 0;
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++)
          for (let q = 0; q < 4; q++) {
            const m = metres(c + dc, r + dr, q & 1, q >> 1);
            if (wet[at(c + dc, r + dr)]) {
              D += Math.max(0, -m);
              deeps++;
            } else {
              lows++;
              if (m < 30) low++;
            }
          }
      low /= Math.max(1, lows);
      D /= Math.max(1, deeps);
      const open = openAt(c, r);
      const rv = riv[i]!;
      const warm = Math.abs(lat) < 28 && (/^A/.test(k) || k === 'Cwa' || k === 'Cfa');
      const s: Shore =
        ice && high >= 250
          ? 'fjord'
          : ice && !(rv >= 0.12 && D < 12)
            ? 'skerries'
            : high >= 330 && (low < 0.2 || (low < 0.45 && D >= 50))
              ? 'cliff'
              : warm &&
                  low >= 0.6 &&
                  high < 60 &&
                  ((rv >= 0.05 && D < 60) || (open < 0.4 && D < 30))
                ? 'mangrove'
                : low >= 0.6 &&
                    high < 60 &&
                    ((rv >= 0.05 && D < 35) || rv >= 0.12 || (D < 14 && open < 0.45))
                  ? 'mud'
                  : (high >= 150 && (low < 0.3 || D >= 50)) ||
                      (Math.abs(lat) >= 43 && high >= 60 && low < 0.5 && D >= 30)
                    ? 'rocky'
                    : Math.abs(lat) >= 49 && high >= 60
                      ? 'shingle'
                      : 'beach';
      let own = s;
      let ownTone: number | undefined;
      for (const [x, y, reach, to, t] of PLACES)
        if (!lakeOnly && Math.hypot((lon - x) * 4, (lat - y) * 4) <= reach) {
          own = to;
          ownTone = t;
        }
      const desert = /^BW/.test(k);
      const coral =
        Math.abs(lat) <= 30 &&
        rv < 0.05 &&
        own !== 'mud' &&
        own !== 'mangrove' &&
        !lakeOnly &&
        (!desert || box(lon, lat, 32, 60, 12, 30)) &&
        !box(lon, lat, -20, 16, -35, 36) &&
        !box(lon, lat, -120, -69, -40, 8) &&
        !box(lon, lat, -125, -86, 8, 33) &&
        !box(lon, lat, -60, -38, -5, 9) &&
        !box(lon, lat, 78, 99, 13, 24) &&
        !box(lon, lat, 105, 110, 17, 23) &&
        !box(lon, lat, 117, 130, 25.5, 42);
      if (ownTone === undefined) {
        ownTone = LOOK[own].tone;
        if (own === 'beach' || own === 'rocky') {
          if (Math.abs(lat) > 49) ownTone = 0.6;
          else if (coral) ownTone = own === 'beach' ? 1 : 0.75;
          // Java, Sumatra's west and the Lesser Antilles: dark volcanic sand.
          else if (box(lon, lat, 105, 116, -9, -7.2)) ownTone = 0.1;
        }
        if (own === 'cliff' && coral) ownTone = 0.3;
      }
      shore.set(i, own);
      tone.set(i, ownTone);
      const l = LOOK[own];
      // A lake's shore is narrow and quiet.
      const q = lakeOnly ? 0.35 : 1;
      const sand = l.sand * (own === 'beach' ? 0.65 + 0.7 * open : 1) * q;
      // (Laid over the tiles round it, the nearer the more.)
      for (let dr = -4; dr <= 4; dr++)
        for (let dc = -4; dc <= 4; dc++) {
          const rr = r + dr;
          if (rr < 0 || rr >= H) continue;
          const d2 = dr * dr + dc * dc;
          const w = Math.exp(-d2 / 1.6) + 1e-5;
          const j = at(c + dc, rr);
          sums[j * 4]! += l.rock * q * w;
          sums[j * 4 + 1]! += sand * w;
          sums[j * 4 + 2]! += l.mud * w;
          sums[j * 4 + 3]! += ownTone * w;
          weight[j]! += w;
          if (coral && d2 <= 9) reef[j] = Math.max(reef[j]!, 1 - Math.sqrt(d2) / 4.5);
          if (own === 'fjord' || own === 'skerries')
            iceGrid[j] = Math.max(iceGrid[j]!, 1 - Math.sqrt(d2) / 6);
        }
    }
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const i = at(c, r);
      if (weight[i]! > 0) exposure[i] = openAt(c, r);
      const lon = (c + 0.5) / 4 - 180;
      const lat = TOP_LAT - (r + 0.5) / 4;
      // (The Gulf of Suez is shallow sand, with next to no coral.)
      if (lon > 32 && lon < 34.2 && lat > 27.8 && lat < 30.3) reef[i] = 0;
      for (const [x, y, reach] of REEFS) {
        const d = Math.hypot((lon - x) * 4, (lat - y) * 4) / reach;
        if (d < 1 && wet[i] && metres(c, r, 0, 0) > -120)
          reef[i] = Math.max(reef[i]!, Math.min(1, (1 - d) * 2));
      }
    }
  // Silt: a fan before each great mouth, over water only, bent along the coast by spreading there.
  const silt = new Float32Array(W * H);
  {
    let now = new Float32Array(W * H);
    const src = new Map<number, number>();
    for (const m of mouths) {
      const lon = m.x / 4 - 180;
      const lat = TOP_LAT - m.z / 4;
      // (Only rivers known for it, and the greatest of the others a little.)
      const known = MUDDY.find(([x, y]) => Math.hypot((lon - x) * 4, (lat - y) * 4) < 14);
      if (m.half < (known ? 0.06 : 0.14)) continue;
      const big = known ? (known[2] ?? 1) : Math.abs(lat) > 52 ? 0 : 0.5;
      for (let dr = -2; dr <= 1; dr++)
        for (let dc = -2; dc <= 1; dc++) {
          const k = at(Math.floor(m.x) + dc + 0, Math.floor(m.z) + dr);
          if (wet[k] && Math.hypot(dc + 0.5, dr + 0.5) < 1.6)
            src.set(k, Math.max(src.get(k) ?? 0, big));
        }
    }
    for (let pass = 0; pass < 40; pass++) {
      const next = new Float32Array(W * H);
      for (let r = 1; r < H - 1; r++)
        for (let c = 0; c < W; c++) {
          const i = r * W + c;
          if (!wet[i]) continue;
          let s = now[i]! * 2;
          let n = 2;
          for (const j of [at(c - 1, r), at(c + 1, r), i - W, i + W])
            if (wet[j]) {
              s += now[j]!;
              n++;
            }
          next[i] = (s / n) * 0.975;
        }
      for (const [k, v] of src) next[k] = v;
      now = next;
    }
    silt.set(now);
    // (A fan begins under the land, so that the water at the very mouth is brown too.)
    for (let pass = 0; pass < 2; pass++) {
      const was = silt.slice();
      for (let r = 1; r < H - 1; r++)
        for (let c = 0; c < W; c++) {
          const i = r * W + c;
          if (!wet[i])
            silt[i] = Math.max(
              was[i]!,
              ...[at(c - 1, r), at(c + 1, r), i - W, i + W].map((j) => was[j]! * 0.96),
            );
        }
    }
  }

  // Colours of the seas: each tile its own, then spread among the waters only, so that they blend
  // over some 15 tiles but never through land.
  const colours = new Float32Array(W * H * SEA_GRIDS);
  const toRoot = (hex: string, k: number): number => {
    const v = parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16) / 255;
    const lin = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    return Math.sqrt(lin);
  };
  const table = new Map(
    (Object.keys(SEA) as Sea[]).map((s) => [
      s,
      SEA[s].flatMap((hex) => [0, 1, 2].map((k) => toRoot(hex, k))),
    ]),
  );
  const known = new Uint8Array(W * H);
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const i = r * W + c;
      if (!wet[i]) continue;
      const lon = (c + 0.5) / 4 - 180;
      const lat = TOP_LAT - (r + 0.5) / 4;
      const key =
        layers.terrain[i] === lakeId && !box(lon, lat, 46, 55.5, 36, 48)
          ? lakeAt(lon, lat, metres(c, r, 0, 0))
          : seaAt(lon, lat);
      colours.set(table.get(key)!, i * SEA_GRIDS);
      known[i] = 1;
    }
  for (let pass = 0; pass < 90; pass++) {
    const was = colours.slice();
    const had = known.slice();
    for (let r = 0; r < H; r++)
      for (let c = 0; c < W; c++) {
        const i = r * W + c;
        // (At the end the colours run on a little under the land, for the blend at the shore.)
        if (!wet[i] && (pass < 86 || had[i])) continue;
        let n = 0;
        const sum = new Float64Array(SEA_GRIDS);
        for (const j of [i, at(c - 1, r), at(c + 1, r), at(c, r - 1), at(c, r + 1)]) {
          if (!had[j] || (wet[i] && !wet[j])) continue;
          n++;
          for (let k = 0; k < SEA_GRIDS; k++) sum[k]! += was[j * SEA_GRIDS + k]!;
        }
        if (!n) continue;
        for (let k = 0; k < SEA_GRIDS; k++) colours[i * SEA_GRIDS + k] = sum[k]! / n;
        known[i] = 1;
      }
  }

  // Everything at one sample for 2 × 2 tiles.
  const w2 = W / 2;
  const h2 = H / 2;
  const grids = Array.from({ length: KINDS + SEA_GRIDS }, () => new Uint8Array(w2 * h2));
  for (let y = 0; y < h2; y++)
    for (let x = 0; x < w2; x++) {
      const four = [0, 1, 2, 3].map((q) => at(x * 2 + (q & 1), y * 2 + (q >> 1)));
      const i = y * w2 + x;
      const mean = (f: (t: number) => number, ok: (t: number) => boolean, none: number) => {
        let s = 0;
        let n = 0;
        for (const t of four)
          if (ok(t)) {
            s += f(t);
            n++;
          }
        return Math.round(255 * Math.min(1, Math.max(0, n ? s / n : none)));
      };
      const coast = (t: number) => weight[t]! > 0;
      for (let k = 0; k < 4; k++)
        grids[k]![i] = mean((t) => sums[t * 4 + k]! / weight[t]!, coast, k === 3 ? 0.7 : 0);
      grids[KIND.exposure]![i] = mean((t) => exposure[t]!, coast, 1);
      grids[KIND.reef]![i] = mean(
        (t) => reef[t]!,
        () => true,
        0,
      );
      grids[KIND.silt]![i] = mean(
        (t) => silt[t]!,
        () => true,
        0,
      );
      grids[KIND.ice]![i] = mean(
        (t) => iceGrid[t]!,
        () => true,
        0,
      );
      for (let k = 0; k < SEA_GRIDS; k++)
        grids[KINDS + k]![i] = mean(
          (t) => colours[t * SEA_GRIDS + k]!,
          (t) => !!known[t],
          0.3,
        );
    }
  const ROUGH: Record<Shore, number> = {
    fjord: 1.1,
    skerries: 1.5,
    cliff: 1.1,
    rocky: 1.2,
    shingle: 0.7,
    beach: 0.55,
    mud: 0.9,
    mangrove: 1,
  };
  const near = (c: number, r: number): Shore | undefined => {
    for (const [dc, dr] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ] as const) {
      const s = shore.get(at(c + dc, r + dr));
      if (s) return s;
    }
    return undefined;
  };
  return {
    grids,
    steep: (c, r) => steep[at(c, r)] === 1,
    rough: (c, r) => {
      const s = near(c, r);
      return s ? ROUGH[s] : 1;
    },
    shore: (c, r) => shore.get(at(c, r)),
  };
}
