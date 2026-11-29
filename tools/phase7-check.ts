/**
 * npm run phase7-check -- <dir> — reads every long-run JSON report under <dir> (the nightly
 * artifacts) and checks brief §10 Phase 7:
 * - gunpowder reaches the Mediterranean by 1350 in at least 70% of the runs that reached 1350;
 * - no realm holds more than 25% of settlements at turn 200 in more than 3 runs;
 * - on average at least 70% of the starting playable realms survive to turn 100.
 * Exits non-zero when a criterion fails.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

interface Run {
  seed: number;
  turns: number;
  gunpowderMedYear: number | null;
  maxSharePct: number;
  playableAliveAt100Pct: number | null;
}
const dir = process.argv[2] ?? 'longrun-report';
const files: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d).sort()) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.json')) files.push(p);
  }
};
walk(dir);
const runs: Run[] = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Run[]);
const long = runs.filter((r) => r.turns >= 200);
const gun = runs.filter((r) => r.turns >= 350);
const gunOk = gun.filter((r) => r.gunpowderMedYear !== null && r.gunpowderMedYear <= 1350).length;
const big = long.filter((r) => r.maxSharePct > 25).length;
const alive = runs.filter((r) => r.playableAliveAt100Pct !== null);
const avgAlive = alive.length
  ? Math.round(alive.reduce((a, r) => a + r.playableAliveAt100Pct!, 0) / alive.length)
  : 0;
const checks = [
  {
    name: 'gunpowder in the Mediterranean by 1350 in ≥70% of runs',
    ok: gun.length === 0 || gunOk * 100 >= gun.length * 70,
    detail: `${gunOk}/${gun.length} runs`,
  },
  {
    name: 'no realm above 25% of settlements at turn 200 in more than 3 runs',
    ok: big <= 3,
    detail: `${big} of ${long.length} runs above 25%`,
  },
  {
    name: 'on average ≥70% of playable realms alive at turn 100',
    ok: alive.length > 0 && avgAlive >= 70,
    detail: `${avgAlive}% over ${alive.length} runs`,
  },
];
for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}: ${c.detail}`);
if (checks.some((c) => !c.ok)) process.exit(1);
