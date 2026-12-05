/**
 * Phase 17c-2 (J4): the routes to the Americas. Open water of an ocean basin
 * (`data/map/ocean_routes.json`) is beyond the ships of every realm without the basin's key (a
 * technology or a seafaring culture). A fleet that sails there is lost; route-finding (and so the
 * computer) avoids it. Open ocean anywhere is beyond ships without deep-water skill.
 */
import { MAP_COLS, MAP_ROWS, TILE_DEG, TOP_LAT } from '../data/mapFormat.ts';
import type { OceanBasinData } from '../data/schemas.ts';
import { canSailDeep, type World } from '../economy/world.ts';
import { inCulture } from '../culture.ts';
import type { GameState } from '../state.ts';

export interface OceanBasin {
  id: string;
  tech?: string;
  cultures?: readonly string[];
  /** Tiles in a column below this one are west of the crossing line (none without one). */
  crossingCol: number;
}

export interface OceanBasins {
  basins: readonly OceanBasin[];
  /** Per tile: 0 outside every basin, else 1 + the basin's index. */
  tileBasin: Uint8Array;
}

/** Ocean basins as tiles on a map `cols` × `rows` (tile (c, r) spans lon −180 + c/4°, lat 72 − r/4°). */
export function oceanBasins(
  data: readonly OceanBasinData[],
  cols = MAP_COLS,
  rows = MAP_ROWS,
): OceanBasins {
  const perDeg = Math.round(1 / TILE_DEG);
  const tileBasin = new Uint8Array(cols * rows);
  const basins: OceanBasin[] = [];
  data.forEach((b, i) => {
    const basin: OceanBasin = {
      id: b.id,
      crossingCol: b.crossingWestOfLon === undefined ? -1 : (b.crossingWestOfLon + 180) * perDeg,
    };
    if (b.tech !== undefined) basin.tech = b.tech;
    if (b.cultures) basin.cultures = b.cultures;
    basins.push(basin);
    for (const [latMin, latMax, lonMin, lonMax] of b.boxes) {
      const r0 = Math.max(0, (TOP_LAT - latMax) * perDeg);
      const r1 = Math.min(rows, (TOP_LAT - latMin) * perDeg);
      const c0 = (lonMin + 180) * perDeg;
      const c1 = (lonMax + 180) * perDeg;
      // Columns from c0 eastward to c1, across 180° when the box wraps.
      const width = (((c1 - c0) % cols) + cols) % cols || cols;
      for (let r = r0; r < r1; r++)
        for (let k = 0; k < width; k++) {
          const t = r * cols + ((c0 + k) % cols);
          if (!tileBasin[t]) tileBasin[t] = i + 1;
        }
    }
  });
  return { basins, tileBasin };
}

/** Open ocean (brief §4): beyond `map.openOceanKm` from land. Old maps without distances have none. */
export function isOpenOcean(world: World, tile: number): boolean {
  const map = world.map!;
  return !!map.distLand && (map.distLand[tile] ?? 0) >= (map.openOceanTens ?? 255);
}

/** The basin whose open water this tile is, if any. */
export function openBasinOf(world: World, tile: number): OceanBasin | null {
  const map = world.map;
  const b = map?.oceans?.tileBasin[tile] ?? 0;
  if (!b || !isOpenOcean(world, tile)) return null;
  return map!.oceans!.basins[b - 1] ?? null;
}

type TechState = { factions: Readonly<Record<string, { techs?: readonly string[] }>> };

/** May this realm sail the open water of this basin? */
export function basinOpenTo(
  world: World,
  state: TechState,
  faction: string,
  basin: OceanBasin,
): boolean {
  if (basin.tech && state.factions[faction]?.techs?.includes(basin.tech)) return true;
  const culture = world.factions[faction]?.culture ?? '';
  return (basin.cultures ?? []).some((c) => inCulture(world, culture, c));
}

/**
 * A tester for "is this tile beyond this realm's ships?" (worked out once per realm and state):
 * open ocean without deep-water skill, or a basin's open water without its key.
 */
export function beyondShipsOf(
  world: World,
  state: TechState,
  faction: string,
): (tile: number) => boolean {
  const deep = canSailDeep(world, faction, state);
  const open = new Map<OceanBasin, boolean>();
  return (tile) => {
    if (!isOpenOcean(world, tile)) return false;
    if (!deep) return true;
    const basin = openBasinOf(world, tile);
    if (!basin) return false;
    let ok = open.get(basin);
    if (ok === undefined) {
      ok = basinOpenTo(world, state, faction, basin);
      open.set(basin, ok);
    }
    return !ok;
  };
}

/** Is this tile beyond this realm's ships? */
export function beyondShips(
  world: World,
  state: TechState,
  faction: string,
  tile: number,
): boolean {
  return beyondShipsOf(world, state, faction)(tile);
}

/** The flag a real crossing of a basin sets in `history.flags` (e.g. `crossed:atlantic:castile`). */
export const crossingFlag = (basin: string, faction: string) => `crossed:${basin}:${faction}`;

/** Does a legal voyage onto this tile count as a real crossing of its basin? */
export function crossingBasin(world: World, tile: number): OceanBasin | null {
  const basin = openBasinOf(world, tile);
  if (!basin || basin.crossingCol < 0) return null;
  return tile % world.map!.cols < basin.crossingCol ? basin : null;
}

/** Has any realm (or this one) really crossed the basin? */
export function hasCrossed(state: GameState, basin: string, faction?: string): boolean {
  const flags = state.history?.flags ?? [];
  return faction
    ? flags.includes(crossingFlag(basin, faction))
    : flags.some((f) => f.startsWith(`crossed:${basin}:`));
}

/**
 * May this realm send an army along a deep sea lane between these ports? A deep lane from or to a
 * port inside a basin crosses the basin's open water, so it needs the basin's key too.
 */
export function deepLaneOpen(
  world: World,
  state: TechState,
  faction: string,
  from: string,
  to: string,
): boolean {
  if (!canSailDeep(world, faction, state)) return false;
  const oceans = world.map?.oceans;
  if (!oceans) return true;
  for (const sid of [from, to]) {
    const t = world.settlementTile[sid];
    const b = t === undefined ? 0 : (oceans.tileBasin[t] ?? 0);
    const basin = b ? oceans.basins[b - 1] : undefined;
    if (basin && !basinOpenTo(world, state, faction, basin)) return false;
  }
  return true;
}
