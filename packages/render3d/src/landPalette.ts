/**
 * The colours of the land by climate and season (docs/LANDSCAPE_ART_GUIDE.md, sections 3 and 5).
 * Display only: the climate of a tile is the map's own (Köppen), and nothing here changes a rule.
 *
 * Every palette has four colours, for the LOCAL spring, summer, autumn and winter. In the tropics
 * these stand for: the rains begin, high rains, early dry, late dry.
 */
import type { MapInput } from '@anno/render';

type Four = readonly [string, string, string, string];

export const GROUND = {
  /** Atlantic pasture. */
  ATL: ['76894d', '6e8049', '828350', '6e7a50'],
  /** Central European farmland. (Greener than first planned: a whole continent of straw looks dried out.) */
  CEF: ['7a884f', '788250', '8c8252', '777352'],
  /** Mediterranean scrub and dry fields: green in winter, straw in summer. */
  MED: ['7c8450', '989062', '93835a', '7b8052'],
  /** North China plain and loess. */
  LOE: ['928b5b', '828650', 'a18c5c', 'a3906a'],
  /** Humid subtropical lowland. */
  HUM: ['74864e', '6c7f4c', '827c4b', '7b7853'],
  /** Grass steppe. */
  STE: ['868a5a', '969164', 'a89460', 'a0916b'],
  TUN: ['87805f', '7e7f57', '8c6e4c', '827965'],
  /** Ground between the trees of the northern forest. */
  TGA: ['6c7450', '66724c', '7a6a4c', '6c6654'],
  /** Alpine turf above the trees. */
  TRF: ['84845a', '7f8456', '8e8058', '857c60'],
  /** High plateau (Tibet, Altiplano). */
  PUN: ['9c8d61', '948a5c', 'a8925f', 'a38f68'],
  SAV: ['868a52', '748044', '96935a', '9f955f'],
  SAH: ['a3945f', '928f56', 'b39e6a', 'bda377'],
  /** Monsoon lowland. */
  MON: ['7a8149', '687b40', '938a52', 'a28c5b'],
  /** Clearings in the rainforest. */
  RFC: ['657a3f', '5f763c', '6b7a42', '717b46'],
  /** Tropical highland. */
  HTR: ['77854b', '6b7f45', '97894f', 'a18e5b'],
  /** Cold desert (Gobi, Taklamakan, Iran). */
  COD: ['ae9d77', 'b5a27a', 'b09b73', 'a3957a'],
  /** Hot deserts: gravel plain and rock plateau, each in the colour of its country. */
  REG: ['bea580', 'bea580', 'bea580', 'bea580'],
  HAM: ['a48763', 'a48763', 'a48763', 'a48763'],
  REGA: ['c19c71', 'c19c71', 'c19c71', 'c19c71'],
  HAMA: ['a17a57', 'a17a57', 'a17a57', 'a17a57'],
  REGO: ['b9825a', 'b9825a', 'b9825a', 'b9825a'],
  /** Sand seas: pale gold, orange, grey-buff. */
  ERG: ['d3b383', 'd3b383', 'd3b383', 'd3b383'],
  ERGA: ['cb9a68', 'cb9a68', 'cb9a68', 'cb9a68'],
  ERGC: ['c2ac84', 'c2ac84', 'c2ac84', 'c2ac84'],
  ICE: ['d4dde6', 'd4dde6', 'd4dde6', 'd4dde6'],
} satisfies Record<string, Four>;

export const WOOD = {
  /** Broadleaf of Europe, North America and north China. */
  OAK: ['667a42', '4e6137', '86703f', '6a5b49'],
  /** Oak, beech and spruce. */
  MIX: ['5a6e40', '475a37', '7a6238', '56533f'],
  /** Mediterranean evergreens. */
  MDW: ['58693f', '55633f', '59643f', '54623f'],
  /** Evergreen broadleaf of south China and Japan. */
  EVS: ['52683a', '465d35', '566238', '4b5c38'],
  /** Spruce and pine taiga. */
  TAI: ['46583b', '425438', '4b5639', '414d3a'],
  /** Larch taiga of Siberia: gold in autumn, bare in winter. */
  LAR: ['6a7b46', '526639', 'a8853e', '6e6152'],
  JUN: ['3e5632', '3a5230', '41562f', '42572f'],
  /** Monsoon forest. */
  MSF: ['63693a', '4a6033', '6c6a3c', '847346'],
  /** Crowns of the savanna. */
  ACA: ['646d3c', '59683a', '6b6f3f', '70713f'],
} satisfies Record<string, Four>;

export type GroundKey = keyof typeof GROUND;
export type WoodKey = keyof typeof WOOD;
/** Shares of several palettes. */
export type Mix<K extends string> = [K, number][];

export const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const inside = (v: number, a: number, b: number, soft: number): number =>
  smooth(a - soft, a + soft, v) * (1 - smooth(b - soft, b + soft, v));

/** One tile, as the looks of the land need it. */
export interface Place {
  /** Köppen code ('' or 'none': unknown). */
  code: string;
  terrain: string;
  /** Signed degrees. */
  lat: number;
  lon: number;
  /** Real height in metres. */
  metres: number;
}

/** Terrains by themselves, for maps without climates (tests, old data). */
const PLAIN: Record<string, GroundKey> = {
  plains: 'CEF',
  grassland: 'SAV',
  steppe: 'STE',
  desert: 'REG',
  forest: 'TGA',
  jungle: 'RFC',
  tundra: 'TUN',
  ice: 'ICE',
};

/** Named sand seas: middle, half-size in tiles, and colour. (Places from general knowledge.) */
const SAND_SEAS: [lon: number, lat: number, rx: number, ry: number, key: GroundKey][] = [
  [0.5, 30.5, 8, 4, 'ERG'],
  [8, 31, 9, 7, 'ERG'],
  [-3, 26, 12, 6, 'ERG'],
  [13, 25, 6, 4, 'ERG'],
  [7.6, 27.4, 9, 3, 'ERG'],
  [7.5, 26.5, 4, 3, 'ERG'],
  [25, 27, 6, 9, 'ERG'],
  [-7, 22, 9, 5, 'ERG'],
  [11, 18.5, 9, 4, 'ERG'],
  [50, 20, 22, 8, 'ERGA'],
  [41, 28.3, 6, 3.5, 'ERGA'],
  [45.5, 25, 3, 9, 'ERGA'],
  [82.5, 38.8, 18, 6, 'ERGC'],
  [102.5, 40, 6, 4, 'ERGC'],
  [71, 27, 7, 7, 'ERG'],
  [60, 40, 9, 5, 'ERGC'],
  [15, -24.7, 2, 6, 'ERGA'],
  [124, -21, 12, 7, 'ERGA'],
  [137, -25.5, 7, 6, 'ERGA'],
];
/** How much of a place is sand sea (0–1), and of which colour. */
export function sandAt(p: Place): [number, GroundKey] {
  let most = 0;
  let key: GroundKey = 'ERG';
  if (p.terrain === 'desert') {
    // (Their edges run in and out: no ovals.)
    const at = p.lon + 1.3 * Math.sin(p.lat * 1.9 + p.lon * 0.5) + 0.6 * Math.sin(p.lat * 4.3);
    const up = p.lat + 0.9 * Math.sin(p.lon * 1.5 + p.lat * 0.4) + 0.5 * Math.sin(p.lon * 3.7);
    for (const [lon, lat, rx, ry, k] of SAND_SEAS) {
      const d = Math.hypot(((at - lon) * 4) / rx, ((up - lat) * 4) / ry);
      const s = 1 - smooth(0.7, 1.15, d);
      if (s > most) [most, key] = [s, k];
    }
  }
  return [most, key];
}

const monsoon = (p: Place): number =>
  inside(p.lon, 68, 122, 2) *
  smooth(7, 9, p.lat) *
  (1 - smooth(23, 31, p.lat)) *
  (p.terrain === 'jungle' ? 0 : 1);

/** The open ground of a tile; an empty list where nothing fits (the neighbours decide). */
export function groundOf(p: Place): Mix<GroundKey> {
  const { code, terrain, metres } = p;
  const lat = Math.abs(p.lat);
  const high = terrain === 'mountains' || terrain === 'high_mountains' || terrain === 'hills';
  if (terrain === 'ice' || code === 'EF') return [['ICE', 1]];
  if (!code || code === 'none') return PLAIN[terrain] ? [[PLAIN[terrain], 1]] : [];
  if (code.startsWith('BW') || terrain === 'desert') {
    const cold = code === 'BWk' || !code.startsWith('B') ? 1 : 0;
    const stony = Math.max(high ? 0.8 : 0, smooth(350, 900, metres) * 0.8);
    const [sand, erg] = sandAt(p);
    const list: Mix<GroundKey> = [[erg, sand]];
    const rest = 1 - sand;
    if (cold) list.push(['COD', rest * (1 - stony * 0.4)], ['HAM', rest * stony * 0.4]);
    else {
      const arabia = inside(p.lon, 34, 60, 1.5) * inside(p.lat, 11, 34, 1.5);
      const red = Math.max(
        inside(p.lon, 110, 155, 2) * (p.lat < 0 ? 1 : 0),
        inside(p.lon, 11, 24, 1) * (p.lat < -15 ? 1 : 0),
      );
      const pale = Math.max(0, 1 - arabia - red);
      list.push(
        ['REG', rest * pale * (1 - stony)],
        ['HAM', rest * pale * stony],
        ['REGA', rest * arabia * (1 - stony)],
        ['HAMA', rest * arabia * stony],
        ['REGO', rest * red],
      );
    }
    return list;
  }
  if (code === 'ET' || terrain === 'tundra') {
    const plateau = (1 - smooth(40, 44, lat)) * smooth(2600, 3300, metres);
    const turf = (1 - smooth(50, 56, lat)) * (1 - plateau);
    return [
      ['PUN', plateau],
      ['TRF', turf],
      ['TUN', Math.max(0, 1 - plateau - turf)],
    ];
  }
  const loess = inside(p.lon, 103, 122, 2) * smooth(30, 37, p.lat) * (1 - smooth(41, 43, p.lat));
  const two = (a: GroundKey, b: GroundKey, k: number): Mix<GroundKey> => [
    [a, 1 - k],
    [b, k],
  ];
  if (/^Cs/.test(code) || code === 'Dsa') return [['MED', 1]];
  if (code === 'BSh') return [['SAH', 1]];
  if (code === 'BSk') return two('STE', 'LOE', loess);
  if (/^Ds/.test(code)) return two('STE', 'TUN', smooth(56, 64, lat) * 0.7);
  if (code === 'Aw') return two('SAV', 'MON', monsoon(p));
  if (code === 'Af' || code === 'Am') return two('RFC', 'MON', monsoon(p));
  if (code === 'Cwb' || code === 'Cwc') return [['HTR', 1]];
  // (The green south of China pales into the dry north over seven degrees, whatever the climate's line.)
  if (code === 'Cwa' || code === 'Cfa')
    return [
      ['LOE', loess],
      ['MON', (1 - loess) * (code === 'Cwa' ? monsoon(p) : 0)],
      ['HUM', (1 - loess) * (code === 'Cwa' ? 1 - monsoon(p) : 1)],
    ];
  // (No line on the map parts Atlantic from central Europe: one turns slowly into the other.)
  if (code === 'Cfb' || code === 'Cfc')
    return two('ATL', 'CEF', p.lat > 0 ? smooth(1, 10, p.lon) * (1 - smooth(60, 70, p.lon)) : 0);
  if (code === 'Dwa' || code === 'Dwb') return two('CEF', 'LOE', loess);
  if (/^D.[cd]/.test(code)) return [['TGA', 1]];
  return [['CEF', 1]];
}

/** What the woods of a tile are made of. */
export function woodOf(p: Place): Mix<WoodKey> {
  const { code, terrain } = p;
  const lat = Math.abs(p.lat);
  const list: Mix<WoodKey> = [];
  const mon = monsoon(p);
  if (terrain === 'jungle' || code === 'Af' || code === 'Am')
    list.push(['JUN', 1 - mon * 0.5], ['MSF', mon * 0.5]);
  else if (code === 'Aw' || code === 'BSh' || code === 'BWh')
    list.push(['ACA', 1 - mon], ['MSF', mon]);
  else if (code === 'Cwa' || code === 'Cfa') {
    const south = inside(p.lon, 95, 150, 2) * (1 - smooth(32, 36, lat));
    list.push(['EVS', south * (1 - mon)], ['MSF', mon], ['OAK', (1 - south) * (1 - mon)]);
  } else if (code === 'Cwb' || code === 'Cwc') list.push(['EVS', 0.6], ['MSF', 0.4]);
  else if (/^Cs/.test(code) || code === 'Dsa') list.push(['MDW', 1]);
  else if (code.startsWith('BS') && lat < 54) list.push(['OAK', 1]);
  else if (code === 'Cfb' || code === 'Cfc') {
    if (p.lat < 0) list.push(['EVS', 1]);
    else list.push(['OAK', 0.75], ['MIX', 0.25]);
  } else if (/^D.[ab]$/.test(code)) {
    const north = smooth(47, 54, lat);
    list.push(['OAK', 1 - north], ['MIX', north * (1 - smooth(55, 61, lat))]);
    list.push(['TAI', north * smooth(55, 61, lat)]);
  } else {
    const east = /^Dw|^Dfd/.test(code) ? 1 : smooth(92, 108, p.lon);
    list.push(['LAR', east], ['TAI', 1 - east]);
  }
  // Spruce and pine take over below the tree line (in the tropics a dark, small-leaved wood).
  const k = smooth(0.42, 0.72, p.metres / treeLine(p.lat, code)) * 0.85;
  if (k > 0) {
    for (const m of list) m[1] *= 1 - k;
    list.push([lat > 26 ? 'TAI' : 'EVS', k]);
  }
  return list;
}

const LINES: [lat: number, metres: number][] = [
  [0, 3600],
  [18, 3900],
  [30, 4000],
  [36, 2900],
  [42, 2300],
  [47, 1950],
  [52, 1450],
  [61, 1000],
  [66, 700],
  [70, 450],
  [75, 50],
];
/** Reads a table of heights by latitude. */
function along(lines: readonly [number, number][], lat: number): number {
  const a = Math.abs(lat);
  // (The south is colder: its lines lie as much lower as ten degrees make.)
  const at = lat < -28 ? a + smooth(-28, -40, lat) * 8 : a;
  let y = lines.at(-1)![1];
  for (let i = 1; i < lines.length; i++) {
    const [a0, m0] = lines[i - 1]!;
    const [a1, m1] = lines[i]!;
    if (at <= a1) {
      y = m0 + ((m1 - m0) * (at - a0)) / (a1 - a0);
      break;
    }
  }
  return y;
}
/** Where the trees end, in real metres. */
export const treeLine = (lat: number, code = ''): number =>
  along(LINES, lat) + (code.startsWith('B') ? 300 : 0);

const SNOWS: [lat: number, metres: number][] = [
  [0, 4900],
  [12, 5150],
  [20, 5400],
  [30, 5550],
  [36, 4500],
  [42, 3250],
  [46.5, 2600],
  [52, 2250],
  [61, 1500],
  [68, 950],
  [75, 300],
];
/** Where the snow lies all the year, in real metres (the finer relief has lost the very tops). */
export function snowLine(lat: number, code = ''): number {
  return along(SNOWS, lat) + (code.startsWith('B') ? 400 : 0);
}

/** Rock, lit face, by what it is made of (the guide's section 4). */
export const ROCK = {
  /** Pale limestone. */
  LIM: 'b0a999',
  /** Grey granite and gneiss. */
  GRA: '96928a',
  /** Dark slate and old rock. */
  SLT: '807c73',
  /** Brown volcanic rock. */
  AND: '8b7561',
  /** Red sandstone. */
  RED: 'a8764f',
  /** Dark basalt and ash. */
  BAS: '645b53',
  /** Loess. */
  LOS: 'bfa06c',
  /** The brown stone of most dry lands. */
  DRY: '9c8266',
} as const;
type RockKey = keyof typeof ROCK;
/** Ranges that are not of granite: west, east, south, north, and their rock. */
const RANGES: [number, number, number, number, RockKey, number][] = [
  [5, 16.5, 43.2, 48.2, 'LIM', 0.6],
  [-5, 3.5, 41.8, 43.6, 'LIM', 0.6],
  [7, 29, 35, 46, 'LIM', 0.85],
  [29, 42, 35.5, 38.5, 'LIM', 0.7],
  [44, 58, 27, 37, 'LIM', 0.6],
  [-11, 0, 51, 60, 'SLT', 0.9],
  [18, 27, 44.5, 50, 'SLT', 0.6],
  [54, 64, 48, 68, 'SLT', 0.9],
  [-88, -68, 32, 48, 'SLT', 0.9],
  [95, 104, 24, 34, 'SLT', 0.6],
  [-82, -64, -45, 10, 'AND', 0.85],
  [-107, -84, 8, 24, 'AND', 0.85],
  [33, 46, 4, 17, 'AND', 0.85],
  [27, 31, -32, -26, 'AND', 0.85],
  [32, 45, 12, 30.5, 'RED', 0.7],
  [-10, 9, 28, 33.5, 'RED', 0.5],
  [-115, -106, 33, 40, 'RED', 0.8],
  [3, 8, 21, 25, 'BAS', 0.8],
  [15, 24, 16, 23, 'BAS', 0.7],
  [-25, -13, 63, 67, 'BAS', 0.9],
  [95, 126, -11, 6, 'BAS', 0.75],
  [103, 113, 34.5, 39.5, 'LOS', 0.7],
];
const ROCK_LINEAR = new Map(Object.entries(ROCK).map(([key, hex]) => [key, linear(hex)]));
/** The colour of the bare rock at a place (linear). */
export function rockAt(p: Place): [number, number, number] {
  const mix: [number, number, number] = [...ROCK_LINEAR.get('GRA')!];
  const towards = (key: RockKey, k: number) => {
    const c = ROCK_LINEAR.get(key)!;
    for (let j = 0; j < 3; j++) mix[j]! += (c[j]! - mix[j]!) * k;
  };
  if (p.code.startsWith('B')) towards('DRY', p.code.startsWith('BW') ? 0.85 : 0.5);
  for (const [w, e, s, n, key, k] of RANGES)
    if (p.lon > w - 1 && p.lon < e + 1 && p.lat > s - 1 && p.lat < n + 1)
      towards(key, k * inside(p.lon, w, e, 1) * inside(p.lat, s, n, 1));
  return mix;
}

/** How much of a tile is hidden under trees (0–1), before rivers, towns and heights have their say. */
export function coverOf(p: Place): number {
  const { code, terrain } = p;
  const lat = Math.abs(p.lat);
  if (terrain === 'ice' || code === 'EF' || terrain === 'desert') return 0;
  if (terrain === 'jungle') return 1;
  if (terrain === 'marsh') return 0.25;
  if (terrain === 'tundra') return 0.03;
  // Closed in the south of the taiga, open and thin towards the tundra.
  const taiga = 0.95 - 0.4 * smooth(61, 68, lat);
  if (terrain === 'forest') {
    if (/^Dfb/.test(code)) return 0.66 + 0.2 * smooth(50, 57, lat);
    return /^Dwd|^Dfd/.test(code) ? Math.min(0.68, taiga) : taiga;
  }
  const america = inside(p.lon, -98, -66, 2) * (p.lat > 25 ? 1 : 0);
  if (terrain === 'plains' || terrain === 'grassland') {
    if (code === 'Cfb') return p.lat < 0 ? 0.55 : 0.24;
    if (code === 'Cfa') return 0.24 + 0.5 * america + (p.lat < 0 ? 0.05 : 0);
    if (code === 'Dfa') return 0.1 + 0.4 * inside(p.lon, -88, -66, 2);
    if (code === 'Cwa') return 0.2;
    if (code === 'Aw') return 0.34;
    if (code === 'Dwa') return 0.1;
    if (code === 'Dwb') return 0.42;
    if (code === 'Cwb') return 0.28;
    return 0.15;
  }
  if (terrain === 'steppe')
    return code === 'Dsc' || code === 'Dsd' ? 0.3 : code === 'BSh' ? 0.1 : 0.008;
  // Hills and mountains, by climate.
  const slopes = (k: number) => (terrain === 'hills' ? k : k * 0.95);
  if (code === 'Af' || code === 'Am') return slopes(0.98);
  if (code.startsWith('BW')) return code === 'BWk' ? 0.03 : 0;
  if (code.startsWith('BS')) return slopes(0.13);
  if (/^Cs|^Ds[ab]/.test(code)) return slopes(0.42);
  if (code === 'Aw') return slopes(0.5);
  if (code === 'Cfa' || code === 'Cwa') return slopes(0.72);
  if (code === 'Cwb' || code === 'Cwc') return slopes(0.5);
  if (code === 'Cfb' || code === 'Cfc') return slopes(0.55);
  if (code === 'ET') return terrain === 'hills' ? 0.1 : 0.28;
  if (/^D.[ab]$/.test(code)) return slopes(0.78);
  if (code.startsWith('D')) return Math.min(taiga, slopes(0.9));
  return 0.4;
}

/** 0 lush, about a half steppe, 1 desert. */
export function drynessOf(p: Place): number {
  const { code, terrain } = p;
  if (terrain === 'ice') return 0;
  if (terrain === 'desert' || code === 'BWh') return 1;
  if (code === 'BWk') return 0.9;
  if (code === 'BSh') return 0.55;
  if (code === 'BSk') return 0.45;
  if (/^Cs/.test(code)) return 0.28;
  if (/^Ds/.test(code)) return 0.25;
  if (code === 'Aw') return 0.25;
  if (code === 'ET') return Math.abs(p.lat) < 40 ? 0.4 : 0.12;
  return 0;
}

/** What the fields round the towns look like. */
export const FARM = { none: 0, strips: 1, plots: 2, paddies: 3, canals: 4 } as const;
/**
 * How the land is worked at a place (general knowledge, the guide's section 8): open-field strips in
 * the north of Europe, small plots round the Mediterranean and in most other lands, rice in the wet
 * lands of Asia, watered plots in the deserts, and herds without fields on the steppe.
 */
export function farmOf(p: Place): number {
  const { code, terrain, lat, lon } = p;
  if (!code || code === 'none' || terrain === 'ice' || terrain === 'tundra') return FARM.none;
  if (code === 'EF' || (code === 'ET' && Math.abs(lat) > 40)) return FARM.none;
  if (lon > 112 && lon < 155 && lat < -11) return FARM.none;
  if (code.startsWith('BW') || terrain === 'desert') return FARM.canals;
  if (lon < -30) return lat > 48 || lat < -38 || (lon < -98 && lat > 38) ? FARM.none : FARM.plots;
  if (/^B|^Ds|^Dw[cd]|^Dfd/.test(code) && lat > 42 && lon > 42 && lon < 125) return FARM.none;
  const wet = /^A|^C[fw]/.test(code) || (/^Dw[ab]/.test(code) && lon > 124 && lat < 38.5);
  if (wet && lon > 78 && lon < 147 && lat > -12 && lat < 38 && !(lon < 85 && lat > 23))
    // (Rice gives way to wheat and millet north of the Huai: not along a ruled line.)
    return lat < 33.6 + 0.9 * Math.sin(lon * 1.9) + 0.7 * Math.sin(lon * 4.3 + lat * 2) || lon > 124
      ? FARM.paddies
      : FARM.plots;
  if (lon < 65 && lat > 46.3 && /^[CD]/.test(code)) return FARM.strips;
  return FARM.plots;
}

/**
 * The old farmlands, where field lies beside field from town to town: middle, half-size in degrees,
 * and how much is under the plough. (From general knowledge; display only.)
 */
const PLOUGHLANDS: [lon: number, lat: number, rx: number, ry: number, share: number][] = [
  [116, 35.5, 4.5, 4.5, 0.95], // the North China plain
  [109, 34.5, 2.6, 0.9, 0.8], // the Wei
  [104.6, 30.6, 2, 1.8, 0.85], // Sichuan
  [119.6, 31.6, 2.6, 2, 0.9], // the lower Yangtze
  [112.8, 29.8, 3, 1.6, 0.7],
  [113.1, 22.9, 1.3, 0.8, 0.7], // Canton
  [106, 20.7, 1.1, 0.9, 0.85], // the Red River
  [105.4, 11, 2, 1.4, 0.5], // the lower Mekong
  [100.5, 15, 1, 1.5, 0.6],
  [82, 26.4, 7, 2, 0.9], // the Ganges
  [89.2, 23.8, 2.4, 2.2, 0.8], // Bengal
  [74.5, 31, 3, 2, 0.6], // the Punjab
  [79.3, 11, 1, 1.2, 0.7], // the Kaveri
  [81, 16.5, 1, 0.9, 0.6],
  [80.5, 7.6, 0.8, 1, 0.5],
  [95.3, 20.5, 0.9, 1.8, 0.55], // upper Burma
  [110.5, -7.4, 4, 0.9, 0.7], // Java
  [115.2, -8.5, 0.5, 0.4, 0.7],
  [139.8, 36, 0.9, 0.7, 0.6], // Kanto
  [135.5, 34.8, 1, 0.6, 0.7], // the country round Kyoto
  [126.9, 36.3, 0.9, 1.7, 0.5],
  [10.4, 45.1, 3.2, 0.9, 0.8], // the Po
  [2.8, 49.4, 3.4, 1.9, 0.6], // the Paris basin and Flanders
  [-0.8, 52, 1.7, 1.5, 0.5],
  [7.4, 50.6, 1.6, 2.2, 0.45],
  [11, 52, 2.5, 0.9, 0.45],
  [-5, 37.6, 1.6, 0.6, 0.6], // the Guadalquivir
  [14, 37.5, 1.3, 0.6, 0.5],
  [-99, 19.4, 0.9, 0.8, 0.6], // the valley of Mexico
  [-91.5, 31.5, 1, 3, 0.25],
];
/** How much of a place is under the plough, towns apart (0–1). */
export function tillOf(p: Place, farm = farmOf(p)): number {
  const { code, terrain, lat, lon } = p;
  if (terrain === 'mountains' || terrain === 'high_mountains') return 0;
  if (farm === FARM.none || farm === FARM.canals) return 0;
  let most = lon < -30 || lat < -11 ? 0.05 : /^[CD][fw][ab]|^Cs/.test(code) ? 0.22 : 0.1;
  for (const [x, z, rx, ry, k] of PLOUGHLANDS)
    if (Math.abs(lon - x) < 1.35 * rx && Math.abs(lat - z) < 1.35 * ry)
      most = Math.max(
        most,
        k * (1 - smooth(0.7, 1.35, Math.hypot((lon - x) / rx, (lat - z) / ry))),
      );
  const ease =
    terrain === 'plains' || terrain === 'grassland' ? 1 : terrain === 'hills' ? 0.45 : 0.25;
  return most * ease;
}

/** sRGB (hex) to linear light. */
export function linear(hex: string): [number, number, number] {
  const n = parseInt(hex, 16);
  return [toLinear(n >> 16), toLinear((n >> 8) & 255), toLinear(n & 255)];
}
/** A byte of sRGB to linear light. */
export function toLinear(byte: number): number {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
/** Linear light to a byte of sRGB. */
export const srgb = (v: number): number =>
  Math.round(
    255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055),
  );

/** Reads the map's tiles as places. */
export function placeReader(map: MapInput): (i: number, metres: number, into: Place) => Place {
  const codes = map.climateKeys;
  return (i, metres, into) => {
    const row = Math.floor(i / map.cols);
    into.code = codes && map.climate ? codes[map.climate[i]!]! : '';
    into.terrain = map.terrainKeys[map.terrain[i]!] ?? '';
    into.lat = (map.equatorRow - row - 0.5) / 4;
    into.lon = ((i % map.cols) + 0.5) / 4 - 180;
    into.metres = metres;
    return into;
  };
}
