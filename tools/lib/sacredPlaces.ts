/** Checks on the famous holy buildings of the towns (display data only) against the rest of /data. */
import { join } from 'node:path';
import { SacredPlaceFileSchema, type SacredPlaceData } from '@anno/sim';
import { DATA, parseFile, type GameData } from './loadData.ts';

export const SACRED_PLACES_FILE = join(DATA, 'presentation', 'sacred_places.json');

export function loadSacredPlaces(): SacredPlaceData[] {
  return parseFile(SACRED_PLACES_FILE, SacredPlaceFileSchema);
}

type Known = {
  settlements: readonly { id: string }[];
  religions: readonly { id: string }[];
  monuments: readonly { id: string; settlement: string }[];
};

export function sacredPlaceProblems(
  places: readonly SacredPlaceData[],
  data: Known | GameData,
): string[] {
  const towns = new Set(data.settlements.map((s) => s.id));
  const faiths = new Set(data.religions.map((r) => r.id));
  const wonders = new Map(data.monuments.map((m) => [m.id, m.settlement] as const));
  return places.flatMap((p) => {
    const at = `sacred_places: ${p.town} "${p.name}"`;
    const out: string[] = [];
    if (!towns.has(p.town)) out.push(`${at}: no such settlement`);
    for (const f of p.faiths ?? []) if (!faiths.has(f)) out.push(`${at}: no such faith ${f}`);
    for (const m of [p.monument, p.before])
      if (m && wonders.get(m) !== p.town) out.push(`${at}: ${m} is no wonder of this town`);
    return out;
  });
}
