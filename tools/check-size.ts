/** Fails the build if the bundle or map data exceed the brief §10.1 budgets. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gzipSync } from 'fflate';
import { ROOT } from './lib/loadData.ts';

// (Speed pass 5: with the game's data, which was part of the scripts before.)
const JS_LIMIT = 3 * 1024 * 1024;
const MAP_LIMIT = 15 * 1024 * 1024;
// Brief v3 §11 decision 4: about 60 MB of sound, loaded only when heard; pictures stay small.
const AUDIO_LIMIT = 60 * 1024 * 1024;
const ART_LIMIT = 15 * 1024 * 1024;
const dist = join(ROOT, 'dist');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) =>
    statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)],
  );

let js = 0;
let data = 0;
const dataFiles: string[] = [];
let mapData = 0;
let audio = 0;
let art = 0;
for (const f of files(dist)) {
  const bytes = readFileSync(f);
  if (f.endsWith('.js')) js += gzipSync(bytes, { level: 9 }).length;
  if (/\/assets\/[^/]*\.json$/.test(f)) {
    data += gzipSync(bytes, { level: 9 }).length;
    dataFiles.push(basename(f));
  }
  if (f.endsWith('.gz')) mapData += bytes.length;
  if (f.includes('/audio/')) audio += bytes.length;
  if (f.includes('/art/')) art += bytes.length;
}
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;
console.log(
  `JavaScript ${mb(js)} and game data ${mb(data)} (gzipped): ${mb(js + data)} of ${mb(JS_LIMIT)}` +
    ` · map data: ${mb(mapData)} of ${mb(MAP_LIMIT)}` +
    ` · sound: ${mb(audio)} of ${mb(AUDIO_LIMIT)} · pictures: ${mb(art)} of ${mb(ART_LIMIT)}`,
);
if (js + data > JS_LIMIT || mapData > MAP_LIMIT || audio > AUDIO_LIMIT || art > ART_LIMIT) {
  console.error('Bundle budget exceeded (brief §10.1).');
  process.exit(1);
}
// Speed pass 5: one file of game data for the page and the worker and one for the worker alone
// (packages/app/gameDataPlugin.ts), both kept by the offline store.
const store = readFileSync(join(dist, 'sw.js'), 'utf8');
const known = dataFiles.sort().join(' ');
if (
  !/^data-\w+\.json lanes-\w+\.json$/.test(known) ||
  !dataFiles.every((f) => store.includes(`"./assets/${f}"`))
) {
  console.error(`The game data is not published as it should be: ${known || 'no files'}.`);
  process.exit(1);
}
