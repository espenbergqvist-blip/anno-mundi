/**
 * npm run landscape-shots [-- --out dir] [-- --only name] — pictures of the 3D map at fixed places
 * and zooms, to judge trees, towns and seasons (Phase 14a). Run `npm run build` first.
 * Writes docs/mockups/phase14a/<name>.png unless --out is given.
 */
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const outArg = process.argv.indexOf('--out');
const OUT = outArg > 0 ? process.argv[outArg + 1]! : join(ROOT, 'docs/mockups/phase14a');
const onlyArg = process.argv.indexOf('--only');
const ONLY = onlyArg > 0 ? process.argv[onlyArg + 1]!.split(',') : null;
/** --port n: another preview port (when another run is using the default). */
const portArg = process.argv.indexOf('--port');
const PORT = portArg > 0 ? Number(process.argv[portArg + 1]) : 4175;
/** --dist dir: a build other than the usual one (to compare two of them). */
const distArg = process.argv.indexOf('--dist');
const DIST = distArg > 0 ? process.argv[distArg + 1]! : null;
/** --ppt n, --winter: how near, and in which season, the pictures of monuments (p19_…) are taken. */
const pptArg = process.argv.indexOf('--ppt');
const MONUMENT_PPT = pptArg > 0 ? Number(process.argv[pptArg + 1]) : 400;
const WINTER = process.argv.includes('--winter');
/** --shift col,row: the middle of these pictures, in tiles from the town. */
const shiftArg = process.argv.indexOf('--shift');
const [SHIFT_COL = 0, SHIFT_ROW = 0] =
  shiftArg > 0 ? process.argv[shiftArg + 1]!.split(',').map(Number) : [];

/** Tile column and row from longitude and latitude (0.25° tiles from 72° N). */
const at = (lon: number, lat: number): [number, number] => [(lon + 180) * 4, (72 - lat) * 4];

/** Every settlement of the year 1000, as the map's markers (pictures of places out of sight). */
interface TownData {
  id: string;
  name: string;
  lon: number;
  lat: number;
  type: string;
  tier: number;
  culture: string;
  religionShares: Record<string, number>;
  startingBuildings: [string, number][];
  isPort: boolean;
  wallLevel: number;
  isCapital: boolean;
  greatCity: boolean;
}
const readData = (f: string) => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8')) as unknown;
const DATA = (readdirSync(join(ROOT, 'data/settlements'), { recursive: true }) as string[])
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => readData(join('settlements', f)) as TownData[]);
const GROUPS = new Map(
  (readData('cultures/regional.json') as { id: string; group: string }[]).map((c) => [
    c.id,
    c.group,
  ]),
);
const TOWNS = new Map(DATA.map((t) => [t.id, at(t.lon, t.lat)] as const));
/** The town's wonder, as the game shows it at the start: the old ones stand, weathered. */
const WONDERS = new Map(
  readdirSync(join(ROOT, 'data/monuments')).flatMap((f) =>
    (readData(join('monuments', f)) as { id: string; settlement: string; standing: boolean }[]).map(
      (m) => [m.settlement, m] as const,
    ),
  ),
);
const wonderLook = (town: string) => {
  const m = WONDERS.get(town);
  if (!m) return {};
  return {
    wonder: m.id,
    ...(m.standing ? { monument: { id: m.id, stage: 1 as const, old: true } } : {}),
  };
};
const MARKERS = DATA.map((t) => ({
  id: t.id,
  col: Math.floor(at(t.lon, t.lat)[0]),
  row: Math.floor(at(t.lon, t.lat)[1]),
  label: t.name,
  color: '#7a3b2e',
  major: t.isCapital || t.greatCity,
  look: {
    group: GROUPS.get(t.culture) ?? t.culture,
    culture: t.culture,
    tier: t.tier,
    castle: t.type === 'castle',
    walls: t.wallLevel,
    port: t.isPort,
    capital: t.isCapital,
    greatCity: t.greatCity,
    religion: Object.keys(t.religionShares).reduce((a, b) =>
      t.religionShares[b]! > t.religionShares[a]! ? b : a,
    ),
    buildings: Object.fromEntries(t.startingBuildings),
    ...wonderLook(t.id),
  },
}));
const town = (id: string): [number, number] => {
  const t = TOWNS.get(id);
  if (!t) throw new Error(`no settlement ${id}`);
  return t;
};
/** Phase 18c: towns and famous places close by, in a year of the game. */
const place = (id: string, ppt = 260, year?: number) => ({
  name: `c18_${id}${year ? `_${year}` : ''}${ppt < 200 ? '_mid' : ''}`,
  where: town(id),
  ppt,
  all: true,
  gfx: { fog: false, clouds: false, ...(year ? { year } : {}) },
});

const MONUMENTS = readdirSync(join(ROOT, 'data/monuments')).flatMap(
  (f) =>
    JSON.parse(readFileSync(join(ROOT, 'data/monuments', f), 'utf8')) as {
      id: string;
      settlement: string;
    }[],
);
/** Phase 19: a town with its monument, finished. */
const monument = (town: string, id: string, ppt: number) => {
  const at = place(town, ppt, 1450);
  return {
    ...at,
    where: [at.where[0] + SHIFT_COL, at.where[1] + SHIFT_ROW] as [number, number],
    name: `p19_${id}`,
    monuments: { [town]: { id, stage: 3 } },
    ...(WINTER ? { season: 'winter' as const, snow: [2, -1] as [number, number] } : {}),
  };
};

/** A straight route of tiles between two points, red from step `dangerFrom` (pictures only). */
function straightRoute(a: [number, number], b: [number, number], dangerFrom: number) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  const tiles = Array.from({ length: n }, (_, i) => ({
    col: Math.round(a[0] + ((b[0] - a[0]) * (i + 1)) / n),
    row: Math.round(a[1] + ((b[1] - a[1]) * (i + 1)) / n),
  }));
  return { tiles, reachable: 40, dangerFrom };
}

const FOOT = ['spear', 'spear', 'infantry', 'infantry', 'archer'];
/** Phase 18e: armies of five cultures side by side on the plain north of Thessaloniki. */
const HOSTS = [
  {
    col: 812,
    row: 116,
    color: '#b03a2e',
    group: 'latin_west',
    holy: 'latin_christianity',
    units: 12,
    kinds: [...FOOT, 'cavalry', 'cavalry', 'siege'],
  },
  {
    col: 813,
    row: 117,
    color: '#7a2a8a',
    group: 'byzantine_caucasus',
    units: 9,
    kinds: [...FOOT, 'cavalry', 'cavalry'],
    royal: true,
  },
  {
    col: 814,
    row: 116,
    color: '#1e8449',
    group: 'steppe',
    units: 8,
    kinds: ['horseArcher', 'horseArcher', 'cavalry'],
  },
  {
    col: 815,
    row: 117,
    color: '#c98a1b',
    group: 'south_asia',
    units: 14,
    kinds: [...FOOT, 'cavalry', 'elephant', 'elephant'],
  },
  { col: 814, row: 118, color: '#2e6da4', group: 'east_asia', units: 4, kinds: FOOT },
];

type Season = 'spring' | 'summer' | 'autumn' | 'winter';
/** A shot may preview a season (display only): the season's colours and its snow (north, south). */
const SHOTS: {
  name: string;
  where: [number, number];
  ppt: number;
  /** Shows every settlement of the year 1000, in sight or not (Phase 18c). */
  all?: boolean;
  /** Phase 19: monuments to show, by town (pictures only). */
  monuments?: Record<string, { id: string; stage: number; damaged?: boolean }>;
  /** Display switches for the shot (see debugGfx in the 3D view), reset afterwards. */
  gfx?: Record<string, unknown>;
  season?: Season;
  snow?: [number, number];
  /** Phase 17c-1: draw the moving rivers as they ran in this year. */
  riverYear?: number;
  /** Camera turn (radians), when not looking north. */
  yaw?: number;
  /** Plays the cinematic these events bring, over years before and after (Phase 14b). */
  cinematic?: { events: unknown[]; years?: [number, number] };
  /** Fleets to show instead of the game's armies (pictures only; such shots go last). */
  fleets?: { col: number; row: number; color: string; group: string; culture: string }[];
  /** Phase 18e: armies to show instead of the game's (pictures only). */
  armies?: Record<string, unknown>[];
  /** Phase 17c-2: a route preview to draw (pictures only). */
  path?: { tiles: { col: number; row: number }[]; reachable: number; dangerFrom?: number };
}[] = [
  { name: 'sacked', where: at(22.95, 40.64), ppt: 300, gfx: { ruins: 0.3 } },
  { name: 'rebuilding', where: at(22.95, 40.64), ppt: 300, gfx: { ruins: 4 } },
  { name: 'siege_camp', where: at(22.95, 40.64), ppt: 220, gfx: { siege: 'thessaloniki' } },
  // Phase 17b-2 (N10): a rioting town and a content one.
  { name: 'riot', where: at(22.95, 40.64), ppt: 220, gfx: { moods: { thessaloniki: 'riot' } } },
  { name: 'riot_far', where: at(22.95, 40.64), ppt: 40, gfx: { moods: { thessaloniki: 'riot' } } },
  {
    name: 'content',
    where: at(22.95, 40.64),
    ppt: 260,
    gfx: { moods: { thessaloniki: 'content' } },
  },
  // Phase 17c-2 (J4): a fleet off Portugal ordered across the open Atlantic without the ships for it.
  {
    name: 'atlantic_beyond',
    where: at(-24, 36),
    ppt: 14,
    path: straightRoute(at(-9.6, 38.6), at(-45, 30), 22),
  },
  // Phase 17c-1 (J1): the Yellow River's courses.
  {
    name: 'yellow_river_1000',
    where: at(116.6, 36.6),
    ppt: 80,
    riverYear: 1000,
    gfx: { clouds: false, fog: false },
  },
  {
    name: 'yellow_river_1048',
    where: at(116.0, 37.3),
    ppt: 80,
    riverYear: 1048,
    gfx: { clouds: false, fog: false },
  },
  {
    name: 'yellow_river_1128',
    where: at(116.8, 34.9),
    ppt: 80,
    riverYear: 1128,
    gfx: { clouds: false, fog: false },
  },
  {
    name: 'yellow_river_1391',
    where: at(115.6, 33.6),
    ppt: 80,
    riverYear: 1391,
    gfx: { clouds: false, fog: false },
  },
  {
    name: 'yellow_river_1495',
    where: at(116.4, 34.5),
    ppt: 80,
    riverYear: 1495,
    gfx: { clouds: false, fog: false },
  },
  { name: 'troubled', where: at(22.95, 40.64), ppt: 200, gfx: { prosperity: 0 } },
  { name: 'thriving', where: at(22.95, 40.64), ppt: 200, gfx: { prosperity: 3 } },
  { name: 'balkans_close', where: at(22.3, 43.4), ppt: 160 },
  { name: 'town_close', where: at(22.9, 42.8), ppt: 400 },
  { name: 'thessaloniki_close', where: at(22.95, 40.64), ppt: 300 },
  { name: 'cairo_close', where: at(31.25, 30.05), ppt: 300 },
  { name: 'novgorod_close', where: at(31.27, 58.52), ppt: 300 },
  { name: 'kaifeng_close', where: at(114.3, 34.8), ppt: 300 },
  { name: 'balkans_near', where: at(22.5, 42.6), ppt: 48 },
  { name: 'balkans_mid', where: at(23, 42), ppt: 16 },
  { name: 'scandinavia_near', where: at(15, 61), ppt: 48 },
  { name: 'italy_near', where: at(12.5, 42.5), ppt: 48 },
  { name: 'congo_near', where: at(22, 0), ppt: 48 },
  { name: 'savanna_near', where: at(35, -3), ppt: 48 },
  { name: 'nile_close', where: at(31.2, 27.2), ppt: 160 },
  { name: 'forest_close', where: at(25.5, 46.5), ppt: 160 },
  { name: 'constantinople_near', where: at(28.9, 41.0), ppt: 48 },
  // Phase 18a: the prototype place and the regions the graphics are judged by (far, middle, close).
  { name: 'p18_const_far', where: at(28.9, 40.6), ppt: 9, gfx: { fog: false } },
  { name: 'p18_const_mid', where: at(28.9, 40.8), ppt: 22, gfx: { fog: false } },
  { name: 'p18_const_near', where: at(28.9, 40.9), ppt: 60, gfx: { fog: false } },
  { name: 'p18_const_close', where: at(28.9, 40.9), ppt: 170, gfx: { fog: false } },
  { name: 'p18_alps', where: at(9.5, 46.2), ppt: 40, gfx: { fog: false } },
  { name: 'p18_nile', where: at(31.1, 29.4), ppt: 40, gfx: { fog: false } },
  { name: 'p18_aegean', where: at(25.2, 37.6), ppt: 44, gfx: { fog: false } },
  { name: 'p18_himalaya', where: at(85.0, 28.4), ppt: 30, gfx: { fog: false } },
  { name: 'p18_china', where: at(114.3, 34.2), ppt: 40, gfx: { fog: false } },
  { name: 'p18_japan', where: at(136.5, 35.3), ppt: 40, gfx: { fog: false } },
  { name: 'p18_java', where: at(110.5, -7.3), ppt: 40, gfx: { fog: false } },
  { name: 'p18_mali', where: at(-5.0, 14.0), ppt: 40, gfx: { fog: false } },
  { name: 'p18_andes', where: at(-71.9, -13.5), ppt: 40, gfx: { fog: false } },
  { name: 'p18_mexico', where: at(-98.8, 19.4), ppt: 40, gfx: { fog: false } },
  { name: 'p18_polynesia', where: at(-175.0, -20.5), ppt: 40, gfx: { fog: false } },
  { name: 'p18_steppe', where: at(68.0, 47.0), ppt: 40, gfx: { fog: false } },
  { name: 'p18_england', where: at(-1.0, 52.2), ppt: 40, gfx: { fog: false } },
  { name: 'p18_norway', where: at(8.0, 61.0), ppt: 40, gfx: { fog: false } },
  { name: 'p18_india', where: at(80.5, 25.6), ppt: 40, gfx: { fog: false } },
  // Phase 18c: towns of every kind of country, and famous places in their time.
  ...[
    'constantinople',
    'rome',
    'kyiv',
    'cordoba',
    'cairo',
    'jerusalem',
    'mecca',
    'baghdad',
    'kairouan',
    'kaifeng',
    'heiankyo',
    'lhasa',
    'varanasi',
    'mataram',
    'chichenitza',
    'cholula',
    'cahokia',
    'pachacamac',
    'otuken',
    'aksum',
    'ife',
    'venice',
    'nidaros',
    'regensburg',
    'novgorod',
    'thessaloniki',
    'damascus',
    'nishapur',
    'koumbisaleh',
    'chaco',
    'uluru',
    'taputapuatea',
    'yanzhou',
    'puri',
    'izumo',
    'gyeongju',
    'milan',
    'zaragoza',
    'winchester',
  ].map((id) => place(id)),
  place('paris', 260, 1300),
  place('cologne', 260, 1350),
  place('florence', 260, 1450),
  place('kyiv', 260, 1100),
  place('samarkand', 260, 1450),
  place('thanjavur', 260, 1100),
  place('madurai', 260, 1250),
  place('bagan', 260, 1150),
  place('yasodharapura', 230, 1200),
  // Any of the 150, by name (`--only p19_karnak,p19_pharos`); all of them would take an hour.
  ...MONUMENTS.filter((m) => ONLY?.includes(`p19_${m.id}`)).map((m) =>
    monument(m.settlement, m.id, MONUMENT_PPT),
  ),
  place('jenne', 260, 1300),
  place('great_zimbabwe', 260, 1300),
  place('kilwa', 260, 1400),
  place('kaifeng', 260, 1100),
  place('venice', 260, 1000),
  place('venice', 260, 1200),
  place('khajuraho', 260, 1000),
  place('khajuraho', 260, 1100),
  place('mainz', 260, 1000),
  place('mainz', 260, 1200),
  ...(
    [
      ['england', -1, 52.3],
      ['china', 114.5, 34.5],
      ['india', 78.5, 11],
      ['mali', -4, 14.5],
      ['mexico', -98, 19],
    ] as const
  ).map(([n, lon, lat]) => ({ ...place('rome', 26), name: `c18_${n}_far`, where: at(lon, lat) })),
  place('constantinople', 90),
  place('jerusalem', 90),
  place('mecca', 90),
  place('kaifeng', 90),
  place('cholula', 90),
  { name: 'p18_alps_winter', where: at(9.5, 46.2), ppt: 40, season: 'winter', snow: [1, -1] },
  { name: 'c18_novgorod_winter', where: at(31.3, 58.5), ppt: 200, season: 'winter', snow: [2, -1] },
  { name: 'c18_regensburg_winter', where: at(12.1, 49), ppt: 200, season: 'winter', snow: [1, -1] },
  { name: 'c18_regensburg_autumn', where: at(12.1, 49), ppt: 200, season: 'autumn' },
  { name: 'p18_const_winter', where: at(28.9, 40.9), ppt: 60, season: 'winter', snow: [1, -1] },
  // Seasons and weather (Phase 14a task 5).
  {
    name: 'seasons_balkans_summer',
    where: at(22.5, 44.6),
    ppt: 24,
    season: 'summer',
    snow: [-1, 1],
  },
  {
    name: 'seasons_balkans_autumn',
    where: at(22.5, 44.6),
    ppt: 24,
    season: 'autumn',
    snow: [-1, -1],
  },
  {
    name: 'seasons_balkans_winter',
    where: at(22.5, 44.6),
    ppt: 24,
    season: 'winter',
    snow: [1, -1],
  },
  {
    name: 'seasons_forest_winter',
    where: at(25.5, 46.5),
    ppt: 160,
    season: 'winter',
    snow: [2, -1],
  },
  {
    name: 'seasons_forest_autumn',
    where: at(25.5, 46.5),
    ppt: 160,
    season: 'autumn',
    snow: [-1, -1],
  },
  { name: 'seasons_north_winter', where: at(20, 65), ppt: 40, season: 'winter', snow: [2, -1] },
  { name: 'seasons_aurora', where: at(20, 65.5), ppt: 20, season: 'winter', snow: [2, -1] },
  { name: 'seasons_sahara_summer', where: at(9, 25), ppt: 48, season: 'summer', snow: [-1, 1] },
  { name: 'seasons_river_winter', where: at(31.2, 30.6), ppt: 48, season: 'winter', snow: [1, -1] },
  // Things that move (Phase 14b): ships of each region, wakes, birds, herds and fishing boats.
  {
    name: 'cinematic_comet',
    where: at(28.9, 41.0),
    ppt: 8,
    gfx: { fog: false },
    cinematic: { events: [], years: [1065, 1066] },
  },
  {
    name: 'cinematic_schism',
    where: at(28.9, 41.0),
    ppt: 8,
    gfx: { fog: false },
    cinematic: {
      events: [{ type: 'WorldEvent', event: 'schism_1054', faction: null, settlement: null }],
    },
  },
  { name: 'ships_bosporus', where: [834.5, 121.5], ppt: 160, gfx: { fog: false } },
  { name: 'wetland_birds', where: at(89.0, 22.0), ppt: 220, gfx: { fog: false } },
  { name: 'nile_delta_birds', where: at(31.0, 31.3), ppt: 200, gfx: { fog: false } },
  { name: 'steppe_herds', where: at(33.0, 46.5), ppt: 200, gfx: { fog: false } },
  { name: 'grassland_herds', where: at(78.0, 20.0), ppt: 200, gfx: { fog: false } },
  { name: 'fishing_coast', where: at(22.95, 40.55), ppt: 240, gfx: { fog: false } },
  { name: 'trade_ships', where: at(5.0, 43.0), ppt: 120, gfx: { fog: false } },
  // Phase 18e: armies, siege works as they grow, and the weather that strikes.
  { name: 'e18_armies', where: [813.9, 117.3], ppt: 330, gfx: { fog: false }, armies: HOSTS },
  { name: 'e18_armies_mid', where: [813.9, 117.3], ppt: 70, gfx: { fog: false }, armies: HOSTS },
  { name: 'e18_armies_far', where: [813.9, 117.3], ppt: 22, gfx: { fog: false }, armies: HOSTS },
  ...[0, 20, 50, 80, 100].map((w) => ({
    name: `e18_siege_${w}`,
    where: at(22.95, 40.64),
    ppt: 300,
    gfx: { siege: 'thessaloniki', siegeWorks: w },
  })),
  {
    name: 'e18_struck',
    where: [820.6, 130.4],
    ppt: 220,
    gfx: { fog: false },
    armies: [
      {
        col: 820,
        row: 130,
        fleet: true,
        units: 6,
        color: '#7a2a8a',
        group: 'byzantine_caucasus',
        struck: 'storm',
      },
      { col: 822, row: 131, fleet: true, units: 2, color: '#b03a2e', group: 'latin_west' },
    ],
  },
  {
    name: 'e18_rain',
    where: at(27, 43.6),
    ppt: 60,
    season: 'winter',
    snow: [-1, -1],
    gfx: { fog: false },
  },
  {
    name: 'e18_snowfall',
    where: at(27, 47),
    ppt: 60,
    season: 'winter',
    snow: [2, -1],
    gfx: { fog: false },
  },
  // A dromon, a cog, an outrigger canoe and a Polynesian outrigger in the Aegean, side by side.
  {
    name: 'ships_gallery',
    where: [820.6, 130.4],
    ppt: 300,
    yaw: 0.7,
    gfx: { fog: false },
    fleets: [
      { col: 819, row: 130, color: '#7a2a8a', group: 'byzantine_caucasus', culture: 'greek' },
      { col: 821, row: 130, color: '#b03a2e', group: 'latin_west', culture: 'frankish' },
      { col: 822, row: 131, color: '#2e86c1', group: 'southeast_asia', culture: 'malay_javanese' },
      { col: 820, row: 131, color: '#1e8449', group: 'americas_oceania', culture: 'polynesian' },
    ],
  },
];

mkdirSync(OUT, { recursive: true });
const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: PORT, strictPort: true },
  ...(DIST ? { build: { outDir: DIST } } : {}),
});
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.goto(`http://localhost:${PORT}/?notitle=1`);
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('start-game').click();
  await page.waitForSelector('[data-testid="start-game"]', { state: 'detached' });
  await page.waitForTimeout(2500);
  // --political: with the realms' colours.
  if (process.argv.includes('--political')) await page.getByTestId('political').click();
  // --bare: the map alone, without the interface; --graphics low|medium|high: that level.
  if (process.argv.includes('--bare'))
    await page.addStyleTag({
      content:
        'body *{visibility:hidden!important} canvas[aria-label="World map"]{visibility:visible!important}',
    });
  const level = process.argv.indexOf('--graphics');
  if (level > 0)
    await page.evaluate(
      (g) =>
        (
          window as unknown as { __anno: { view: { setGraphics(g: string): void } } }
        ).__anno.view.setGraphics(g),
      process.argv[level + 1]!,
    );
  // The first picture is taken twice: the game's own opening (camera, fog of war) can still
  // override the first settings.
  let allShown = false;
  // --towns rome@1200,delhi@1300@300@sunni_islam: these towns in these years (and so near, and of
  // this faith), and nothing else.
  const list = process.argv.indexOf('--towns');
  const wanted =
    list > 0
      ? process.argv[list + 1]!.split(',').map((t): (typeof SHOTS)[number] => {
          const [id = '', year, ppt, faith] = t.split('@');
          const its = MARKERS.find((m) => m.id === id);
          if (its && faith) its.look = { ...its.look, religion: faith };
          return place(id, Number(ppt ?? 260), Number(year ?? 1000));
        })
      : SHOTS.filter((s) => !ONLY || ONLY.includes(s.name));
  for (const s of [...wanted.slice(0, 1), ...wanted]) {
    await page.evaluate(
      ([c, r, p]) =>
        (
          window as unknown as {
            __anno: { view: { centerOn(c: number, r: number, p: number): void } };
          }
        ).__anno.view.centerOn(c, r, p),
      [s.where[0], s.where[1], s.ppt] as const,
    );
    type View = {
      flyTo(stops: { col: number; row: number; ppt: number; yaw?: number }[], o: object): void;
      setArmies(list: object[]): void;
    };
    if (s.yaw !== undefined)
      await page.evaluate(
        ([c, r, p, yaw]) =>
          (window as unknown as { __anno: { view: View } }).__anno.view.flyTo(
            [{ col: c, row: r, ppt: p, yaw }],
            { sec: 0.2 },
          ),
        [s.where[0], s.where[1], s.ppt, s.yaw] as const,
      );
    if (s.all && !allShown) {
      allShown = true;
      await page.evaluate(
        (l) =>
          (
            window as unknown as { __anno: { view: { setMarkers(l: unknown[]): void } } }
          ).__anno.view.setMarkers(l),
        MARKERS as unknown[],
      );
    }
    // (Pictures of monuments show the map alone, without the game's windows.)
    if (s.monuments)
      await page.addStyleTag({
        content: 'body *{visibility:hidden}canvas[aria-label="World map"]{visibility:visible}',
      });
    if (s.monuments)
      await page.evaluate(
        (l) =>
          (
            window as unknown as { __anno: { view: { setMarkers(l: unknown[]): void } } }
          ).__anno.view.setMarkers(l),
        MARKERS.map((m) =>
          s.monuments![m.id] ? { ...m, look: { ...m.look, monument: s.monuments![m.id] } } : m,
        ) as unknown[],
      );
    if (s.fleets) {
      const list = s.fleets.map((f, i) => ({
        ...f,
        id: `shot_fleet_${i}`,
        units: 3,
        spent: false,
        fleet: true,
      }));
      await page.evaluate(
        (l) => (window as unknown as { __anno: { view: View } }).__anno.view.setArmies(l),
        list,
      );
    }
    if (s.armies)
      await page.evaluate(
        (l) => (window as unknown as { __anno: { view: View } }).__anno.view.setArmies(l),
        s.armies.map((a, i) => ({ id: `shot_army_${i}`, units: 8, spent: false, ...a })),
      );
    if (s.path)
      await page.evaluate(
        (p) =>
          (
            window as unknown as {
              __anno: { view: { setPathPreview(p: unknown): void } };
            }
          ).__anno.view.setPathPreview({ ...p, attack: false }),
        s.path,
      );
    if (s.riverYear !== undefined)
      await page.evaluate(
        (y) =>
          (window as unknown as { __anno: { riverYear(y: number): void } }).__anno.riverYear(y),
        s.riverYear,
      );
    type Gfx = { __anno: { view: { debugGfx(o: Record<string, unknown>): void } } };
    if (s.gfx)
      await page.evaluate((g) => (window as unknown as Gfx).__anno.view.debugGfx(g), s.gfx);
    if (s.season) {
      const [season, north, south] = [s.season, s.snow?.[0] ?? -1, s.snow?.[1] ?? -1] as const;
      await page.evaluate(
        ([season, north, south]) => {
          const v = (
            window as unknown as {
              __anno: {
                view: {
                  setSnow(l: { north: number; south: number }): void;
                  setSeason?(s: string): void;
                  debugGfx(o: { fog?: boolean }): void;
                };
              };
            }
          ).__anno.view;
          // The whole land in sight, so the season shows everywhere (pictures only).
          v.debugGfx({ fog: false });
          v.setSeason?.(season);
          v.setSnow({ north, south });
        },
        [season, north, south] as const,
      );
      // The season blends in over a few seconds.
      await page.waitForTimeout(2000);
    }
    await page.waitForTimeout(2500);
    type Cine = { __anno: { cinematic(e: unknown[], a?: number, b?: number, ms?: number): void } };
    if (s.cinematic) {
      const [events, a, b] = [s.cinematic.events, s.cinematic.years?.[0], s.cinematic.years?.[1]];
      await page.evaluate(
        ([events, a, b]) => (window as unknown as Cine).__anno.cinematic(events, a, b, 60_000),
        [events, a, b] as const,
      );
      // The flight takes 3.2 s.
      await page.waitForTimeout(4000);
    }
    // (The game sets the fog again as the camera moves: lifted once more for the picture.)
    if (s.gfx?.['fog'] === false) {
      await page.evaluate(() => (window as unknown as Gfx).__anno.view.debugGfx({ fog: false }));
      await page.waitForTimeout(150);
    }
    await page.screenshot({ path: join(OUT, `${s.name}.png`) });
    if (s.cinematic) await page.keyboard.press('Escape');
    if (s.gfx)
      await page.evaluate(() =>
        (window as unknown as Gfx).__anno.view.debugGfx({
          ruins: null,
          prosperity: null,
          siege: null,
          moods: {},
          year: null,
          clouds: true,
        }),
      );
    console.log(s.name);
  }
} finally {
  await browser.close();
  await server.httpServer.close();
}
