/**
 * npx tsx tools/soldier-late.ts <save.json.gz> — writes `tools/lib/soldierLate.json`: where every army
 * of a late game stands, whose it is and what it is made of, for the pictures and counts of
 * `soldier-shots.ts`. The save comes from `tools/speed4-late.ts`. Kept in the repository, so that
 * every build is judged by the same armies for good; make it again only for a good reason.
 */
import { gunzipSync, strFromU8 } from 'fflate';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAP_COLS } from '@anno/sim';
import { ROOT } from './lib/loadData.ts';
import type { LateGame } from './lib/soldierScenes.ts';

interface SavedArmy {
  owner: string;
  tile: number;
  units: { unit: string }[];
  general: string | null;
}
const file = process.argv[2];
if (!file) throw new Error('name a save: npx tsx tools/soldier-late.ts <save.json.gz>');
const save = JSON.parse(strFromU8(gunzipSync(readFileSync(file)))) as {
  createdAtTurn: number;
  state: { armies: Record<string, SavedArmy>; characters: Record<string, { family?: unknown }> };
};
const units: string[] = [];
const noOf = (id: string) => {
  if (!units.includes(id)) units.push(id);
  return units.indexOf(id);
};
const { armies, characters } = save.state;
const late: LateGame = {
  turn: save.createdAtTurn,
  units,
  armies: Object.keys(armies)
    .sort()
    .map((id) => armies[id]!)
    .map((a) => [
      a.tile % MAP_COLS,
      Math.floor(a.tile / MAP_COLS),
      a.owner,
      a.general && characters[a.general]?.family ? 1 : 0,
      a.units.map((u) => noOf(u.unit)),
    ]),
};
const out = join(ROOT, 'tools/lib/soldierLate.json');
writeFileSync(
  out,
  `{"turn":${late.turn},"units":${JSON.stringify(units)},"armies":[\n${late.armies
    .map((a) => JSON.stringify(a))
    .join(',\n')}\n]}\n`,
);
console.log(`${late.armies.length} armies of turn ${late.turn} in ${out}`);
