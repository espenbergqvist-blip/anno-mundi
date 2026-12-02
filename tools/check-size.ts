/** Fails the build if the bundle or map data exceed the brief §10.1 budgets. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'fflate';
import { ROOT } from './lib/loadData.ts';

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
let mapData = 0;
let audio = 0;
let art = 0;
for (const f of files(dist)) {
  const bytes = readFileSync(f);
  if (f.endsWith('.js')) js += gzipSync(bytes, { level: 9 }).length;
  if (f.endsWith('.gz')) mapData += bytes.length;
  if (f.includes('/audio/')) audio += bytes.length;
  if (f.includes('/art/')) art += bytes.length;
}
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;
console.log(
  `JavaScript (gzipped): ${mb(js)} of ${mb(JS_LIMIT)} · map data: ${mb(mapData)} of ${mb(MAP_LIMIT)}` +
    ` · sound: ${mb(audio)} of ${mb(AUDIO_LIMIT)} · pictures: ${mb(art)} of ${mb(ART_LIMIT)}`,
);
if (js > JS_LIMIT || mapData > MAP_LIMIT || audio > AUDIO_LIMIT || art > ART_LIMIT) {
  console.error('Bundle budget exceeded (brief §10.1).');
  process.exit(1);
}
