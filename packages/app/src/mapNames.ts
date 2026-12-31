/**
 * What the names on the map are made from (owner request, 31 December 2026): the realms' names in
 * full and in short, and the places with their lines in tiles. Display only.
 */
import type { PlaceLabel, RealmNames } from '@anno/render';
import { MAP_COLS, TILE_DEG, TOP_LAT } from '@anno/sim';
import { factions, placeNames, realmShortNames, riverCourses } from './staticData.ts';

const shortOf = new Map(realmShortNames.map((r) => [r.realm, r.short]));

export const REALM_NAMES: RealmNames['names'] = Object.fromEntries(
  factions.map((f) => {
    const short = shortOf.get(f.id);
    // (What stands in brackets explains the name in a list; on the map its place does.)
    return [f.id, { full: f.name.replace(/ \(.*\)$/, ''), ...(short ? { short } : {}) }];
  }),
);

/** A line of longitudes and latitudes in tiles, the short way round the world. */
export function lineInTiles(line: readonly (readonly number[])[]): [number, number][] {
  const out: [number, number][] = [];
  for (const [lon, lat] of line) {
    let x = (lon! + 180) / TILE_DEG;
    const before = out.at(-1)?.[0];
    if (before !== undefined) x -= Math.round((x - before) / MAP_COLS) * MAP_COLS;
    out.push([x, (TOP_LAT - lat!) / TILE_DEG]);
  }
  return out;
}

/** The places as they are in a year: the Yellow River's name goes where the river ran. */
export function placeLabels(year: number): PlaceLabel[] {
  return placeNames.map(({ id, name, kind, rank, line, riverCourse }) => {
    const river = riverCourse ? riverCourses.find((r) => r.id === riverCourse) : undefined;
    const course = river?.courses.filter((c) => c.fromYear <= year).at(-1);
    return { id, name, kind, rank, line: lineInTiles(course?.points ?? line) };
  });
}
