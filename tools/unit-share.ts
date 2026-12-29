/**
 * The unit tests shared over three machines (speed pass 5, December 2026). On one machine they took
 * 4 to 9 minutes and were the last thing to finish before publishing: three long test games made up
 * more than half of the work, and counting covered lines slows all code down several times.
 *   1  the rules and the computer realms, with the lines counted (at least 80%)
 *   2  the long games of the rules, without counting: the shorter tests cover the same lines
 *   3  everything else (the page, the maps, the interface, sound, online play, the tools)
 * Every test file lands in exactly one share, and each run checks that it ran just its own files.
 *   npx tsx tools/unit-share.ts 2          runs the second share
 *   npx tsx tools/unit-share.ts 2 --list   only says which files it holds
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHARES = 3;

/** Whole games of 24 to 200 turns; each file keeps one processor core busy for minutes. */
const LONG_GAMES: ReadonlySet<string> = new Set([
  'tests/sim/knowledge.test.ts',
  'tests/sim/slice.test.ts',
  'tests/sim/sliceTwin.test.ts',
  'tests/sim/trespass.test.ts',
]);
/** Where the tests of the rules and of the computer realms live. */
const RULES = /^(packages\/(sim|ai)|tests\/sim)\//;

/** The share (1 to 3) a test file belongs to. */
export function shareOf(file: string): number {
  if (LONG_GAMES.has(file)) return 2;
  return RULES.test(file) ? 1 : 3;
}

const root = fileURLToPath(new URL('..', import.meta.url));

function main(): void {
  const which = Number(process.argv[2]);
  if (!Number.isInteger(which) || which < 1 || which > SHARES)
    throw new Error(`say which share, 1 to ${SHARES}`);
  const listed = execFileSync('npx', ['vitest', 'list', '--filesOnly', '--json'], {
    cwd: root,
    encoding: 'utf8',
  });
  const all = (JSON.parse(listed.slice(listed.indexOf('['))) as { file: string }[])
    .map((f) => relative(root, f.file).split('\\').join('/'))
    .sort();
  for (const f of LONG_GAMES)
    if (!all.includes(f)) throw new Error(`${f} is named here as a long game, but is not there`);
  const mine = all.filter((f) => shareOf(f) === which);
  console.log(`Share ${which} of ${SHARES}: ${mine.length} of ${all.length} test files`);
  if (process.argv.includes('--list')) {
    for (const f of mine) console.log(f);
    return;
  }
  const report = join(mkdtempSync(join(tmpdir(), 'anno-unit-')), 'report.json');
  const counted = which === 1;
  const r = spawnSync(
    'npx',
    [
      'vitest',
      'run',
      '--reporter=default',
      '--reporter=json',
      `--outputFile.json=${report}`,
      ...(counted ? ['--coverage'] : []),
      ...mine,
    ],
    {
      cwd: root,
      stdio: 'inherit',
      // Counting slows code several times; tests that hold a time limit widen it.
      env: { ...process.env, ...(counted ? { COVERAGE_RUN: '1' } : {}) },
    },
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
  // A name that Vitest reads otherwise than meant would leave a file out, or run one twice.
  const ran = (
    JSON.parse(readFileSync(report, 'utf8')) as { testResults: { name: string }[] }
  ).testResults
    .map((t) => relative(root, t.name).split('\\').join('/'))
    .sort();
  if (ran.join('\n') !== mine.join('\n'))
    throw new Error(
      `this share holds ${mine.length} files, but ${ran.length} ran: ` +
        [...mine.filter((f) => !ran.includes(f)), ...ran.filter((f) => !mine.includes(f))].join(
          ', ',
        ),
    );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
