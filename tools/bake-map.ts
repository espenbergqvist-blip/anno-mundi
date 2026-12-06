/**
 * npm run bake-map — turns open geodata into data/map/tiles.bin.gz,
 * tiles.meta.json and a bake report. Run once after changing settlements,
 * overrides or map balance numbers. Needs the source files in tools/.cache
 * (downloaded automatically on first run, about 550 MB).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, unzipSync } from 'fflate';
import { fromArrayBuffer, fromFile } from 'geotiff';
import {
  FLAG,
  KOPPEN_CODES,
  TILE_DEG,
  TILES_PER_DEG,
  TOP_LAT,
  MAP_COLS,
  MAP_ROWS,
  MAP_TILES,
  TERRAIN_ID,
  TERRAIN_KEYS,
  encodeMap,
  tileIndex,
  wrapCol,
  type MapLayers,
  type MapMeta,
  type TerrainKey,
} from '@anno/sim';
import {
  KdTree,
  SCOLS,
  SS,
  chordToKm,
  rasterise,
  rowWidthTable,
  tileCentre,
  tileCounts,
  tileOf,
  unitVector,
  type Feature,
} from './lib/geo.ts';
import { DATA, ROOT, bal, loadData } from './lib/loadData.ts';
import { runMapChecks } from './lib/mapChecks.ts';
import { extendRiverMouths } from './lib/riverMouths.ts';
import { runRegionBake } from './bake-regions.ts';

const CACHE = join(ROOT, 'tools', '.cache');
/** Phase 17c-1 (J1): east of this longitude the Yellow River's course comes from river_courses.json. */
const YELLOW_RIVER_CUT_LON = 113.7;
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const SOURCES = [
  {
    name: 'Natural Earth 1:10m land',
    file: 'ne_10m_land.geojson',
    url: NE + 'ne_10m_land.geojson',
  },
  {
    name: 'Natural Earth 1:10m minor islands',
    file: 'ne_10m_minor_islands.geojson',
    url: NE + 'ne_10m_minor_islands.geojson',
  },
  {
    name: 'Natural Earth 1:50m lakes',
    file: 'ne_50m_lakes.geojson',
    url: NE + 'ne_50m_lakes.geojson',
  },
  {
    name: 'Natural Earth 1:50m rivers',
    file: 'ne_50m_rivers_lake_centerlines.geojson',
    url: NE + 'ne_50m_rivers_lake_centerlines.geojson',
  },
  {
    name: 'Natural Earth 1:50m glaciated areas',
    file: 'ne_50m_glaciated_areas.geojson',
    url: NE + 'ne_50m_glaciated_areas.geojson',
  },
  {
    name: 'Natural Earth 1:10m geography regions',
    file: 'ne_10m_geography_regions_polys.geojson',
    url: NE + 'ne_10m_geography_regions_polys.geojson',
  },
  {
    name: 'NOAA ETOPO 2022 60 arc-second surface elevation',
    file: 'ETOPO_2022_v1_60s_N90W180_surface.tif',
    url: 'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif',
  },
  {
    name: 'Beck et al. 2018 Köppen-Geiger V1 (CC BY 4.0)',
    file: 'Beck_KG_V1.zip',
    url: 'https://ndownloader.figshare.com/files/12407516',
  },
] as const;

const log = (msg: string) => console.log(`[bake] ${msg}`);

async function ensureSources(): Promise<void> {
  mkdirSync(CACHE, { recursive: true });
  for (const s of SOURCES) {
    const path = join(CACHE, s.file);
    if (existsSync(path)) continue;
    log(`downloading ${s.name}…`);
    const res = await fetch(s.url);
    if (!res.ok) throw new Error(`download failed for ${s.url}: ${res.status}`);
    writeFileSync(path, new Uint8Array(await res.arrayBuffer()));
  }
}

function features(
  file: string,
  keep: (p: Record<string, unknown>) => boolean = () => true,
): Feature[] {
  const fc = JSON.parse(readFileSync(join(CACHE, file), 'utf8')) as { features: Feature[] };
  return fc.features.filter((f) => keep(f.properties ?? {}));
}

/** 8-neighbour iteration with east–west wrap; rows clamp at the map edge. */
function forNeighbours(i: number, fn: (j: number) => void): void {
  const col = i % MAP_COLS;
  const row = Math.floor(i / MAP_COLS);
  for (let dr = -1; dr <= 1; dr++) {
    const r = row + dr;
    if (r < 0 || r >= MAP_ROWS) continue;
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      fn(tileIndex(wrapCol(col + dc), r));
    }
  }
}

// Köppen-Geiger class (1..30) → base terrain for flat, temperate-relief land.

function climateTerrain(k: number): TerrainKey {
  const code = KOPPEN_CODES[k] ?? '';
  if (code === 'Af' || code === 'Am') return 'jungle';
  if (code === 'Aw') return 'grassland';
  if (code.startsWith('BW')) return 'desert';
  if (code.startsWith('BS')) return 'steppe';
  if (code === 'Cwb' || code === 'Cwc') return 'grassland';
  if (code.startsWith('C')) return code === 'Cfc' ? 'forest' : 'plains';
  if (code.startsWith('Ds')) return 'steppe';
  if (code === 'Dfa' || code === 'Dwa') return 'plains';
  if (code === 'Dwb') return 'grassland';
  if (code.startsWith('D')) return 'forest';
  if (code === 'ET') return 'tundra';
  if (code === 'EF') return 'ice';
  return 'plains';
}

async function main(): Promise<void> {
  const started = Date.now();
  const data = loadData();
  const B = (k: string) => bal(data.balance, k);
  await ensureSources();

  // ---- 1. Rasterise vectors at 0.05° ----
  log('rasterising land, islands, lakes, glaciers and wetlands at 0.05°…');
  const landMask = rasterise(features('ne_10m_land.geojson'));
  rasterise(features('ne_10m_minor_islands.geojson'), landMask);
  const lakeMask = rasterise(features('ne_50m_lakes.geojson'));
  for (let i = 0; i < landMask.length; i++) if (lakeMask[i]) landMask[i] = 0;
  const landCount = tileCounts(landMask);
  const lakeCount = tileCounts(lakeMask);
  const iceCount = tileCounts(rasterise(features('ne_50m_glaciated_areas.geojson')));
  const wetCount = tileCounts(
    rasterise(
      features('ne_10m_geography_regions_polys.geojson', (p) => p['FEATURECLA'] === 'Wetlands'),
    ),
  );

  // ---- 2. Land classification and the island rule (brief §4) ----
  const minCov = B('map.landCoveragePct');
  const base = new Uint8Array(MAP_TILES);
  for (let i = 0; i < MAP_TILES; i++) base[i] = landCount[i]! >= minCov ? 1 : 0;
  const land = base.slice();
  const flags = new Uint8Array(MAP_TILES);
  const islandTiles: number[] = [];
  for (let i = 0; i < MAP_TILES; i++) {
    if (base[i] || landCount[i] === 0) continue;
    let neighbour = false;
    forNeighbours(i, (j) => {
      if (base[j]) neighbour = true;
    });
    if (!neighbour) {
      land[i] = 1;
      flags[i]! |= FLAG.islandRule;
      islandTiles.push(i);
    }
  }
  const settlementTiles = new Map<number, string>();
  for (const s of data.settlements) {
    const { col, row } = tileOf(s.lat, s.lon);
    settlementTiles.set(tileIndex(col, row), s.id);
  }
  const forced: { tile: number; why: string }[] = [];
  for (const o of data.regionOverrides) {
    const i = tileIndex(o.tile[0], o.tile[1]);
    if (o.force === 'water' && settlementTiles.has(i)) {
      throw new Error(`override forces settlement ${settlementTiles.get(i)} tile to water`);
    }
    if ((o.force === 'land') !== Boolean(land[i])) {
      land[i] = o.force === 'land' ? 1 : 0;
      if (o.force === 'land') {
        flags[i]! |= FLAG.forcedLand;
        forced.push({ tile: i, why: `override: ${o.why}` });
      }
    }
  }
  for (const [i, id] of [...settlementTiles].sort((a, b) => a[0] - b[0])) {
    if (!land[i]) {
      land[i] = 1;
      flags[i]! |= FLAG.forcedLand;
      forced.push({ tile: i, why: `settlement ${id}` });
    }
  }
  // Owner request (6 December 2026): a town on a speck of an island could not be invaded, because
  // an army lands beside a town, never on it. Each town by the water gets at least
  // `map.landingSquaresMin` free land squares beside it (an enemy army on the only one would block
  // a landing again), one of them directly beside it: the neighbouring water squares with the most
  // real land in them (ties: east, south, west, north, then the corners), never another town's
  // square or a strait kept open.
  const keptWater = new Set(
    data.regionOverrides
      .filter((o) => o.force === 'water')
      .map((o) => tileIndex(o.tile[0], o.tile[1])),
  );
  const landingMin = B('map.landingSquaresMin');
  const ORDER = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const;
  for (const [i, id] of [...settlementTiles].sort((a, b) => a[0] - b[0])) {
    const col = i % MAP_COLS;
    const row = Math.floor(i / MAP_COLS);
    const around = ORDER.filter(([, dr]) => row + dr >= 0 && row + dr < MAP_ROWS).map(
      ([dc, dr]) => ({ j: tileIndex(wrapCol(col + dc), row + dr), side: dc === 0 || dr === 0 }),
    );
    if (around.every(({ j }) => land[j])) continue; // not by the water
    const free = () => around.filter(({ j }) => land[j] && !settlementTiles.has(j));
    const add = (onlySides: boolean) => {
      let pick = -1;
      for (const { j, side } of around) {
        if (land[j] || settlementTiles.has(j) || keptWater.has(j) || (onlySides && !side)) continue;
        if (pick === -1 || landCount[j]! > landCount[pick]!) pick = j;
      }
      if (pick === -1) return false;
      land[pick] = 1;
      flags[pick]! |= FLAG.forcedLand;
      forced.push({ tile: pick, why: `landing place beside ${id}` });
      return true;
    };
    if (!around.some(({ j, side }) => side && land[j])) add(true);
    while (free().length < landingMin && add(false));
  }

  // ---- 3. Elevation statistics from ETOPO (land cells only for land tiles) ----
  log('reading ETOPO 2022 elevation…');
  const etopo = await (
    await fromFile(join(CACHE, 'ETOPO_2022_v1_60s_N90W180_surface.tif'))
  ).getImage();
  const meanElev = new Int32Array(MAP_TILES);
  const relief = new Int32Array(MAP_TILES);
  const CELLS = 60 / TILES_PER_DEG; // ETOPO 1' cells per tile edge
  const ROW_OFFSET = (90 - TOP_LAT) * 60;
  const vals: number[] = [];
  const allVals: number[] = [];
  for (let row = 0; row < MAP_ROWS; row++) {
    const y0 = ROW_OFFSET + row * CELLS;
    const band = (
      await etopo.readRasters({ window: [0, y0, 21600, y0 + CELLS] })
    )[0] as Float32Array;
    for (let col = 0; col < MAP_COLS; col++) {
      const i = tileIndex(col, row);
      vals.length = 0;
      allVals.length = 0;
      for (let dy = 0; dy < CELLS; dy++) {
        const sy = row * SS + Math.floor((dy * SS) / CELLS);
        for (let dx = 0; dx < CELLS; dx++) {
          const v = band[dy * 21600 + col * CELLS + dx]!;
          allVals.push(v);
          if (landMask[sy * SCOLS + col * SS + Math.floor((dx * SS) / CELLS)]) vals.push(v);
        }
      }
      const use = land[i] && vals.length > 0 ? vals : allVals;
      use.sort((a, b) => a - b);
      meanElev[i] = Math.round(use.reduce((a, b) => a + b, 0) / use.length);
      const p = (q: number) => use[Math.min(use.length - 1, Math.floor(q * use.length))]!;
      relief[i] = Math.round(p(0.95) - p(0.05));
    }
  }

  // ---- 4. Climate (Köppen-Geiger, majority of the tile's cells, nearest class on coasts) ----
  log('reading Köppen-Geiger climate…');
  const zipped = unzipSync(readFileSync(join(CACHE, 'Beck_KG_V1.zip')), {
    filter: (f) => f.name === 'Beck_KG_V1_present_0p083.tif',
  });
  const kgBytes = zipped['Beck_KG_V1_present_0p083.tif']!;
  const kgImage = await (
    await fromArrayBuffer(
      kgBytes.buffer.slice(
        kgBytes.byteOffset,
        kgBytes.byteOffset + kgBytes.byteLength,
      ) as ArrayBuffer,
    )
  ).getImage();
  const kg = (await kgImage.readRasters())[0] as Uint8Array;
  const KW = 4320;
  const KG_CELLS = 12 / TILES_PER_DEG; // Köppen 1/12° cells per tile edge
  const kgAt = (x: number, y: number) => kg[y * KW + (((x % KW) + KW) % KW)] ?? 0;
  const climate = new Uint8Array(MAP_TILES);
  for (let row = 0; row < MAP_ROWS; row++) {
    for (let col = 0; col < MAP_COLS; col++) {
      const i = tileIndex(col, row);
      if (!land[i]) continue;
      const tally = new Array<number>(31).fill(0);
      const y0 = (90 - TOP_LAT) * 12 + row * KG_CELLS;
      for (let radius = 0; radius <= 9 && tally.every((t) => t === 0); radius += 1) {
        for (let y = y0 - radius; y < y0 + KG_CELLS + radius; y++) {
          for (let x = col * KG_CELLS - radius; x < col * KG_CELLS + KG_CELLS + radius; x++)
            tally[kgAt(x, y)]!++;
        }
        tally[0] = 0;
      }
      let best = 0;
      for (let k = 1; k <= 30; k++) if (tally[k]! > tally[best]!) best = k;
      climate[i] = best;
    }
  }

  // ---- 5. Terrain ----
  const terrain = new Uint8Array(MAP_TILES);
  const T = (k: TerrainKey) => TERRAIN_ID[k];
  for (let i = 0; i < MAP_TILES; i++) {
    if (land[i]) {
      const m = meanElev[i]!;
      const r = relief[i]!;
      let t: TerrainKey;
      if (iceCount[i]! >= 50 || climate[i] === 30) t = 'ice';
      else if (m >= B('map.impassableMinM') || (m >= 4000 && r >= B('map.impassableMinReliefM')))
        t = 'high_mountains';
      else if (m >= B('map.plateauMountainsMinM') || r >= B('map.mountainsMinReliefM'))
        t = 'mountains';
      else if (wetCount[i]! >= 40) t = 'marsh';
      else if (r >= B('map.hillsMinReliefM')) t = 'hills';
      else t = climateTerrain(climate[i]!);
      terrain[i] = T(t);
      let coast = false;
      forNeighbours(i, (j) => {
        if (!land[j]) coast = true;
      });
      if (coast) flags[i]! |= FLAG.coastal;
    } else {
      const water = 100 - landCount[i]!;
      let nearLand = false;
      forNeighbours(i, (j) => {
        if (land[j]) nearLand = true;
      });
      if (lakeCount[i]! * 2 >= water && lakeCount[i]! > 0) terrain[i] = T('lake');
      else if (nearLand) terrain[i] = T('coastal_water');
      else
        terrain[i] = meanElev[i]! >= B('map.shallowSeaMinM') ? T('shallow_sea') : T('deep_ocean');
    }
  }

  // ---- 6. Great-circle distance to land (k-d tree over unit vectors) ----
  log('computing distance to land…');
  const landPts: [number, number, number][] = [];
  for (let i = 0; i < MAP_TILES; i++) {
    if (land[i]) {
      const { lat, lon } = tileCentre(i % MAP_COLS, Math.floor(i / MAP_COLS));
      landPts.push(unitVector(lat, lon));
    }
  }
  const tree = new KdTree(landPts);
  const distLand = new Uint8Array(MAP_TILES);
  for (let i = 0; i < MAP_TILES; i++) {
    if (land[i]) continue;
    const { lat, lon } = tileCentre(i % MAP_COLS, Math.floor(i / MAP_COLS));
    distLand[i] = Math.min(
      255,
      Math.floor(chordToKm(tree.nearestChord(unitVector(lat, lon))) / 10),
    );
  }

  // ---- 7. Rivers along tile edges (vertices snapped to tile corners) ----
  log('tracing rivers along tile edges…');
  const maxRank = B('map.riverMaxScalerank');
  let riverEdges = 0;
  const setEdge = (i: number, flag: number, other: number) => {
    if (!land[i] && !land[other]) return;
    if (!(flags[i]! & flag)) riverEdges++;
    flags[i]! |= flag;
  };
  /** Marks the tile edges along one line of [lon, lat] points (the Yellow River's lower course is left out). */
  const trace = (line: number[][], yellow: boolean) => {
    let prev: [number, number] | null = null;
    for (const p of line) {
      if (yellow && p[0]! > YELLOW_RIVER_CUT_LON) {
        prev = null;
        continue;
      }
      const cur: [number, number] = [
        Math.round((p[0]! + 180) / TILE_DEG),
        Math.round((TOP_LAT - p[1]!) / TILE_DEG),
      ];
      if (cur[1] < 1 || cur[1] > MAP_ROWS - 1) {
        prev = null;
        continue;
      }
      if (prev) {
        let [ci, cj] = prev;
        while (ci !== cur[0] || cj !== cur[1]) {
          const di = cur[0] - ci;
          const dj = cur[1] - cj;
          if (Math.abs(di) >= Math.abs(dj)) {
            const ni = ci + Math.sign(di);
            // horizontal edge between tile rows cj-1 and cj, at tile column min(ci, ni)
            const col = wrapCol(Math.min(ci, ni));
            setEdge(tileIndex(col, cj - 1), FLAG.riverSouth, tileIndex(col, cj));
            ci = ni;
          } else {
            const nj = cj + Math.sign(dj);
            // vertical edge between tile columns ci-1 and ci, at tile row min(cj, nj)
            const row = Math.min(cj, nj);
            setEdge(tileIndex(wrapCol(ci - 1), row), FLAG.riverEast, tileIndex(wrapCol(ci), row));
            cj = nj;
          }
        }
      }
      prev = cur;
    }
  };
  for (const f of features(
    'ne_50m_rivers_lake_centerlines.geojson',
    (p) => Number(p['scalerank'] ?? 99) <= maxRank,
  )) {
    const g = f.geometry;
    if (!g) continue;
    const lines =
      g.type === 'LineString'
        ? [g.coordinates as number[][]]
        : g.type === 'MultiLineString'
          ? (g.coordinates as number[][][])
          : [];
    // Phase 17c-1 (J1): the Yellow River below Zhengzhou changes course over the centuries, so
    // its lower stretch comes from data/map/river_courses.json by year, not from the modern line.
    const props = f.properties ?? {};
    const yellow = props['name'] === 'Huang' || props['name_en'] === 'Yellow';
    for (const line of lines) trace(line, yellow);
  }
  // Phase 17d (owner request): river mouths that the source lines leave short of the coast.
  for (const m of data.riverMouths) trace(m.points, false);
  // Owner request (6 December 2026): every river reaches the sea or the lake it drains into; broken
  // stretches are joined (tools/lib/riverMouths.ts). Left whole: the Yellow River (its lower course
  // comes by year) and the Jordan (the Dead Sea is not water on this map).
  const kind = new Uint8Array(MAP_TILES);
  const mountainIds = new Set([T('mountains'), T('high_mountains')]);
  for (let i = 0; i < MAP_TILES; i++)
    kind[i] = !land[i] ? (terrain[i] === T('lake') ? 2 : 1) : mountainIds.has(terrain[i]!) ? 3 : 0;
  const near = (ci: number, cj: number, lon: number, lat: number, dLon: number, dLat: number) =>
    Math.abs(ci * TILE_DEG - 180 - lon) <= dLon && Math.abs(TOP_LAT - cj * TILE_DEG - lat) <= dLat;
  // Joining one stretch can leave the next to fix, so the pass repeats until nothing changes.
  const runMouths = () =>
    extendRiverMouths(
      flags,
      kind,
      MAP_COLS,
      MAP_ROWS,
      {
        joinSteps: B('map.riverJoinSteps'),
        maxSteps: B('map.riverMouthSteps'),
        lakeSeaSteps: B('map.riverLakeSeaSteps'),
      },
      (ci, cj) =>
        near(ci, cj, YELLOW_RIVER_CUT_LON, 34.9, 1, 1.5) || near(ci, cj, 35.55, 31.5, 0.75, 0.75),
    );
  const mouths = runMouths();
  for (let pass = 0; pass < 4; pass++) {
    const more = runMouths();
    if (!more.joined && !more.fixed.length) break;
    mouths.joined += more.joined;
    mouths.fixed.push(...more.fixed);
    mouths.inland = more.inland;
    mouths.reachedSea = more.reachedSea;
    mouths.endInLake = more.endInLake;
    mouths.systems = more.systems;
  }
  riverEdges = 0;
  for (let i = 0; i < MAP_TILES; i++)
    riverEdges += (flags[i]! & FLAG.riverEast ? 1 : 0) + (flags[i]! & FLAG.riverSouth ? 1 : 0);
  log(
    `rivers: ${mouths.systems} systems; ${mouths.joined} broken stretches joined; ${mouths.fixed.length} carried to the water; ${mouths.inland.length} end inland`,
  );

  // ---- 8. Write outputs ----
  const layers: MapLayers = {
    terrain,
    climate,
    flags,
    distLand,
    region: new Uint16Array(MAP_TILES),
  };
  const bin = encodeMap(layers);
  const settlementsMeta: MapMeta['settlements'] = {};
  for (const s of [...data.settlements].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const { col, row } = tileOf(s.lat, s.lon);
    settlementsMeta[s.id] = {
      col,
      row,
      landForced: Boolean(flags[tileIndex(col, row)]! & FLAG.forcedLand),
    };
  }
  const meta: MapMeta = {
    format: 1,
    cols: MAP_COLS,
    rows: MAP_ROWS,
    topLat: TOP_LAT,
    tileDeg: TILE_DEG,
    layers: ['terrain:u8', 'climate:u8', 'flags:u8', 'distLand:u8 (tens of km)', 'region:u16le'],
    terrain: [...TERRAIN_KEYS],
    climate: KOPPEN_CODES.map((c) => (c === '' ? 'none' : c)),
    flags: { ...FLAG },
    rowWidthPct: rowWidthTable(B('map.rowWidthFloorPct')),
    settlements: settlementsMeta,
    sources: SOURCES.map((s) => ({
      name: s.name,
      file: s.file,
      bytes: statSync(join(CACHE, s.file)).size,
    })),
    bakedOn: new Date().toISOString().slice(0, 10),
    sha: createHash('sha256').update(bin).digest('hex').slice(0, 16),
  };
  mkdirSync(join(DATA, 'map'), { recursive: true });
  writeFileSync(join(DATA, 'map', 'tiles.bin.gz'), gzipSync(bin, { level: 9, mtime: 0 }));
  writeFileSync(join(DATA, 'map', 'tiles.meta.json'), JSON.stringify(meta, null, 2) + '\n');

  // ---- 9. Report ----
  const { checks, seas } = runMapChecks(layers, meta, data);
  const terrainCounts = Object.fromEntries(
    TERRAIN_KEYS.map((k, id) => [k, terrain.filter((t) => t === id).length]),
  );
  const tileInfo = (i: number) => {
    const col = i % MAP_COLS;
    const row = Math.floor(i / MAP_COLS);
    const c = tileCentre(col, row);
    return { col, row, lat: c.lat, lon: c.lon };
  };
  const landTotal = land.reduce((a, b) => a + b, 0);
  const report = {
    bakedOn: meta.bakedOn,
    sha: meta.sha,
    landTiles: landTotal,
    waterTiles: MAP_TILES - landTotal,
    islandRuleTiles: islandTiles.length,
    forcedLandTiles: forced.map((f) => ({ ...tileInfo(f.tile), why: f.why })),
    settlementsOnIslandRuleTiles: data.settlements
      .filter(
        (s) =>
          flags[tileIndex(tileOf(s.lat, s.lon).col, tileOf(s.lat, s.lon).row)]! & FLAG.islandRule,
      )
      .map((s) => s.id),
    riverEdges,
    riverMouths: {
      systems: mouths.systems,
      joined: mouths.joined,
      reachedSea: mouths.reachedSea,
      endInLake: mouths.endInLake,
      leftWhole: mouths.left,
      carried: mouths.fixed.map((f) => ({
        lat: TOP_LAT - f.from[1] * TILE_DEG,
        lon: f.from[0] * TILE_DEG - 180,
        squares: f.steps,
        to: f.to,
      })),
      inland: mouths.inland.map((x) => ({
        lat: TOP_LAT - x.at[1] * TILE_DEG,
        lon: x.at[0] * TILE_DEG - 180,
        edges: x.edges,
      })),
    },
    terrainCounts,
    seas,
    checks,
    islandRuleTileList: islandTiles.map(tileInfo),
  };
  writeFileSync(join(DATA, 'map', 'bake_report.json'), JSON.stringify(report, null, 2) + '\n');
  const md = [
    '# Map bake report',
    '',
    `Baked ${meta.bakedOn} · map sha \`${meta.sha}\` · generated by \`npm run bake-map\`; do not edit.`,
    '',
    '## Checks',
    '',
    '| Check | Result | Detail |',
    '|---|---|---|',
    ...checks.map((c) => `| ${c.id} | ${c.pass ? 'PASS' : '**FAIL**'} | ${c.detail} |`),
    '',
    '## Open ocean per named sea (≥ ' + B('map.openOceanKm') + ' km from land)',
    '',
    '| Sea | Water tiles | Open-ocean tiles | Must be zero |',
    '|---|---|---|---|',
    ...seas.map(
      (s) =>
        `| ${s.name} | ${s.waterTiles} | ${s.openOceanTiles} | ${s.mustHaveNoOpenOcean ? 'yes' : 'no'} |`,
    ),
    '',
    '## Forced land tiles',
    '',
    `Island rule (isolated small islands): **${islandTiles.length} tiles** (full list in \`bake_report.json\`). Settlements on island-rule tiles: ${report.settlementsOnIslandRuleTiles.join(', ') || 'none'}.`,
    '',
    'Forced by a settlement or an override:',
    '',
    '| Tile (col, row) | Centre | Reason |',
    '|---|---|---|',
    ...report.forcedLandTiles.map(
      (f) => `| ${f.col}, ${f.row} | ${f.lat.toFixed(2)}°, ${f.lon.toFixed(2)}° | ${f.why} |`,
    ),
    ...(report.forcedLandTiles.length ? [] : ['| — | — | none |']),
    '',
    '## Totals',
    '',
    `Land tiles ${landTotal} · water tiles ${MAP_TILES - landTotal} · river edges ${riverEdges}`,
    '',
    `Rivers: ${mouths.systems} systems; ${mouths.joined} broken stretches joined to their river; ${mouths.fixed.length} carried to the sea or their lake (1–${Math.max(0, ...mouths.fixed.map((f) => f.steps))} squares); ${mouths.inland.length} end inland (listed in \`bake_report.json\`).`,
    '',
    '| Terrain | Tiles |',
    '|---|---|',
    ...Object.entries(terrainCounts).map(([k, v]) => `| ${k} | ${v} |`),
    '',
  ].join('\n');
  writeFileSync(join(DATA, 'map', 'bake_report.md'), md);
  log(`done in ${Math.round((Date.now() - started) / 1000)} s`);
  for (const c of checks) log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}: ${c.detail}`);
  for (const s of seas) log(`sea ${s.name}: ${s.openOceanTiles} open-ocean of ${s.waterTiles}`);
  if (checks.some((c) => !c.pass)) process.exit(1);
  runRegionBake();
}

await main();
