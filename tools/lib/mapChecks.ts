import {
  MAP_COLS,
  TERRAIN_KEYS,
  WATER_TERRAINS,
  tileIndex,
  type MapLayers,
  type MapMeta,
} from '@anno/sim';
import { tileCentre, tileOf, rowWidthTable } from './geo.ts';
import { bal, type GameData } from './loadData.ts';

export interface CheckResult {
  id: string;
  pass: boolean;
  detail: string;
}

export interface SeaReport {
  id: string;
  name: string;
  waterTiles: number;
  openOceanTiles: number;
  mustHaveNoOpenOcean: boolean;
}

export function seaReport(layers: MapLayers, data: GameData): SeaReport[] {
  const openTens = Math.ceil(bal(data.balance, 'map.openOceanKm') / 10);
  const inBox = (lat: number, lon: number, [s, n, w, e]: readonly number[]) =>
    lat >= s! && lat <= n! && lon >= w! && lon <= e!;
  return data.namedSeas.map((sea) => {
    let water = 0;
    let open = 0;
    for (let i = 0; i < layers.terrain.length; i++) {
      const t = layers.terrain[i]!;
      if (!WATER_TERRAINS.has(t) || TERRAIN_KEYS[t] === 'lake') continue;
      const { lat, lon } = tileCentre(i % MAP_COLS, Math.floor(i / MAP_COLS));
      if (!sea.boxes.some((b) => inBox(lat, lon, b)) || sea.exclude.some((b) => inBox(lat, lon, b)))
        continue;
      water++;
      if (layers.distLand[i]! >= openTens) open++;
    }
    return {
      id: sea.id,
      name: sea.name,
      waterTiles: water,
      openOceanTiles: open,
      mustHaveNoOpenOcean: sea.mustHaveNoOpenOcean,
    };
  });
}

export function runMapChecks(
  layers: MapLayers,
  meta: MapMeta,
  data: GameData,
): { checks: CheckResult[]; seas: SeaReport[] } {
  const checks: CheckResult[] = [];
  const add = (id: string, problems: string[], okDetail: string) =>
    checks.push({
      id,
      pass: problems.length === 0,
      detail: problems.length ? problems.join('; ') : okDetail,
    });

  const dataIds = data.settlements.map((s) => s.id).sort();
  const metaIds = Object.keys(meta.settlements).sort();
  const missing = dataIds.filter((id) => !meta.settlements[id]);
  const stale = metaIds.filter((id) => !dataIds.includes(id));
  add(
    'bake-is-current',
    [
      ...(missing.length ? [`not in bake: ${missing.join(', ')} (run npm run bake-map)`] : []),
      ...(stale.length ? [`baked but removed from data: ${stale.join(', ')}`] : []),
    ],
    `${dataIds.length} settlements in data and bake`,
  );

  const onLand: string[] = [];
  for (const s of data.settlements) {
    const want = tileOf(s.lat, s.lon);
    const got = meta.settlements[s.id];
    if (!got) continue;
    if (got.col !== want.col || got.row !== want.row) onLand.push(`${s.id} moved since bake`);
    const t = layers.terrain[tileIndex(want.col, want.row)]!;
    if (WATER_TERRAINS.has(t)) onLand.push(`${s.id} is on ${TERRAIN_KEYS[t]}`);
  }
  add('settlements-on-land', onLand, 'every settlement sits on a land tile');

  const minGap = bal(data.balance, 'map.settlementMinSpacingTiles');
  const close: string[] = [];
  const tiles = data.settlements.map((s) => ({ id: s.id, ...tileOf(s.lat, s.lon) }));
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      const a = tiles[i]!;
      const b = tiles[j]!;
      const dc = Math.min(Math.abs(a.col - b.col), MAP_COLS - Math.abs(a.col - b.col));
      if (Math.max(dc, Math.abs(a.row - b.row)) < minGap) close.push(`${a.id}–${b.id}`);
    }
  }
  add('settlement-spacing', close, `all pairs at least ${minGap} tiles apart`);

  const seas = seaReport(layers, data);
  add(
    'enclosed-seas-coastal',
    seas
      .filter((s) => s.mustHaveNoOpenOcean && s.openOceanTiles > 0)
      .map((s) => `${s.name}: ${s.openOceanTiles} open-ocean tiles`),
    seas
      .filter((s) => s.mustHaveNoOpenOcean)
      .map((s) => s.name)
      .join(', ') + ': no open ocean',
  );

  const expected = rowWidthTable(bal(data.balance, 'map.rowWidthFloorPct'));
  const badRows = expected.flatMap((v, r) =>
    meta.rowWidthPct[r] === v ? [] : [`row ${r}: ${meta.rowWidthPct[r]} ≠ ${v}`],
  );
  add(
    'row-width-table',
    badRows.slice(0, 5),
    `equator ${expected[tileOf(0.1, 0).row]}%, 45°N ${expected[tileOf(45.1, 0).row]}%, 60°N ${expected[tileOf(60.1, 0).row]}%`,
  );

  const badTerrain = layers.terrain.findIndex((t) => t >= TERRAIN_KEYS.length);
  add(
    'terrain-ids-valid',
    badTerrain >= 0 ? [`tile ${badTerrain} has terrain ${layers.terrain[badTerrain]}`] : [],
    `${TERRAIN_KEYS.length} terrain classes`,
  );

  return { checks, seas };
}
