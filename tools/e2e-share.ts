/**
 * The browser tests shared over several machines by how long they take (speed pass 4, December
 * 2026). Playwright's own `--shard` shares them by number and keeps each file whole, which left
 * one of two machines busy for 25 minutes and the other for 20. The lengths measured on GitHub's
 * machines are in tests/e2e/lengths.json; a test that is not in it counts as a middling one.
 * Every test lands in exactly one share.
 *   npx tsx tools/e2e-share.ts 3/10          runs the third of ten shares
 *   npx tsx tools/e2e-share.ts 3/10 --list   only says which tests it holds
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** What a test counts for that has not been measured yet, in seconds. */
const UNKNOWN = 60;

/** `[chromium] › court.spec.ts:4:1 › the family tree` → `court.spec.ts › the family tree`. */
export function keyOf(line: string): string {
  return line.trim().replace(/^\[[^\]]*\] › ([^:]+):\d+:\d+ › /, '$1 › ');
}

/**
 * Shares the tests over `n` machines, longest first, each to the machine that would be done first.
 * Two run side by side on a machine, and at worst its longest one starts last.
 */
export function share(
  lines: readonly string[],
  seconds: Readonly<Record<string, number>>,
  n: number,
): string[][] {
  const machines = Array.from({ length: n }, () => ({ sum: 0, longest: 0, lines: [] as string[] }));
  const lengthOf = (line: string) => seconds[keyOf(line)] ?? UNKNOWN;
  const order = [...lines].sort((a, b) => lengthOf(b) - lengthOf(a) || (a < b ? -1 : 1));
  for (const line of order) {
    const s = lengthOf(line);
    let best = machines[0]!;
    let bestEnd = Infinity;
    for (const m of machines) {
      const end = (m.sum + s + Math.max(m.longest, s)) / 2;
      if (end < bestEnd || (end === bestEnd && m.sum < best.sum)) {
        best = m;
        bestEnd = end;
      }
    }
    best.sum += s;
    best.longest = Math.max(best.longest, s);
    best.lines.push(line);
  }
  return machines.map((m) => m.lines);
}

function main(): void {
  const [which, of] = (process.argv[2] ?? '').split('/').map(Number);
  if (!which || !of || which < 1 || which > of) throw new Error('say which share, such as 3/10');
  const out = execFileSync('npx', ['playwright', 'test', '--list'], { encoding: 'utf8' });
  const lines = out.split('\n').filter((l) => /^\s+\[[^\]]+\] › /.test(l));
  const total = Number(/^Total: (\d+) tests?/m.exec(out)?.[1]);
  if (!total || lines.length !== total)
    throw new Error(`Playwright names ${total} tests, but ${lines.length} were read`);
  const { seconds } = JSON.parse(
    readFileSync(fileURLToPath(new URL('../tests/e2e/lengths.json', import.meta.url)), 'utf8'),
  ) as { seconds: Record<string, number> };
  const mine = share(lines, seconds, of)[which - 1]!;
  console.log(`Share ${which} of ${of}: ${mine.length} of ${total} tests`);
  for (const l of mine) console.log(`${l} (${seconds[keyOf(l)] ?? 'not measured'})`);
  if (process.argv.includes('--list') || !mine.length) return;
  const file = join(mkdtempSync(join(tmpdir(), 'anno-e2e-')), 'tests.txt');
  writeFileSync(file, mine.join('\n'));
  // Playwright leaves out, without a word, a line it cannot match to a test: count them first.
  const args = ['playwright', 'test', '--fully-parallel', '--test-list', file];
  const listed = execFileSync('npx', [...args, '--list'], { encoding: 'utf8' });
  const found = Number(/^Total: (\d+) tests?/m.exec(listed)?.[1] ?? 0);
  if (found !== mine.length)
    throw new Error(`this share holds ${mine.length} tests, but Playwright would run ${found}`);
  // Every test opens its own browser profile, so tests of one file may run beside each other.
  const r = spawnSync('npx', args, { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
