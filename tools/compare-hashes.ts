/**
 * npm run compare-hashes -- <baseline dir> <new dir>
 * Speed pass 2: compares the per-turn state hashes written by `npm run bench -- --hashes`. Every
 * file in the baseline folder must have a twin in the new folder with the same hash after every
 * turn; the first difference is reported and the exit code is 1.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [baseDir, newDir] = process.argv.slice(2);
if (!baseDir || !newDir) {
  console.error('usage: npm run compare-hashes -- <baseline dir> <new dir>');
  process.exit(2);
}
let bad = 0;
const files = readdirSync(baseDir)
  .filter((f) => f.endsWith('.json'))
  .sort();
for (const f of files) {
  const a = JSON.parse(readFileSync(join(baseDir, f), 'utf8')) as { hashes: string[] };
  let b: { hashes: string[] };
  try {
    b = JSON.parse(readFileSync(join(newDir, f), 'utf8')) as { hashes: string[] };
  } catch {
    console.log(`${f}: missing in ${newDir}`);
    bad++;
    continue;
  }
  const n = Math.max(a.hashes.length, b.hashes.length);
  const first = Array.from({ length: n }, (_, i) => i).find((i) => a.hashes[i] !== b.hashes[i]);
  if (first === undefined) console.log(`${f}: ${n} turns identical`);
  else {
    console.log(`${f}: DIFFERS from turn ${first + 1} (${a.hashes[first]} vs ${b.hashes[first]})`);
    bad++;
  }
}
console.log(bad ? `${bad} of ${files.length} runs differ` : `all ${files.length} runs identical`);
process.exit(bad ? 1 : 0);
