/**
 * Phase 19: computer realms and their monuments over 500 years, in turns of a year and a half.
 * `npx tsx tools/monument-run.ts --seed 1 [--years 500] [--scenario world_1000]`
 * Prints a line each 50 years and, at the end, what was finished by region and rank.
 */
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import {
  dateOfTurn,
  monumentFromYear,
  newGame,
  perTurnToYearly,
  sortedIds,
  type GameState,
} from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : fallback;
};
const seed = Number(arg('seed', '1'));
const years = Number(arg('years', '500'));
const scenarioId = arg('scenario', 'world_1000');
const { world, data } = loadWorld(scenarioId);
const b = data.balance;
let s: GameState = newGame(world, {
  scenarioId,
  seed,
  pacing: 2,
  campaign: 'short',
  startYear: 1000,
  winterSeverityBp: b['climate.winterSeverityBp']!.value as number[],
  players: [{ id: 'p1', factionId: null }],
  startingTreasury: data.scenarios.find((x) => x.id === scenarioId)!.startingTreasury,
});
const settings = [
  aiSettingsFrom(b),
  undefined,
  militarySettingsFrom(b),
  courtSettingsFrom(b),
  diplomacySettingsFrom(b),
] as const;
const count: Record<string, number> = {};
const brokeAfter: string[] = [];
const spentBy = new Map<string, number>();
const add = (k: string) => (count[k] = (count[k] ?? 0) + 1);
let next = 1000;
const line = (year: number) => {
  const stages = [0, 0, 0, 0];
  let damaged = 0;
  let works = 0;
  for (const m of world.monuments) {
    const mon = s.settlements[m.settlement]!.monument;
    stages[mon?.stage ?? 0]!++;
    if (mon?.damaged) damaged++;
    if (mon?.works) works++;
  }
  const realms = sortedIds(s.factions).filter((f) =>
    sortedIds(s.settlements).some((id) => s.settlements[id]!.owner === f),
  );
  const money = realms.map((f) => s.factions[f]!.treasury).sort((x, y) => x - y);
  const inc = realms
    .map((f) => perTurnToYearly(s.factions[f]!.lastIncome, s.meta.pacing))
    .sort((x, y) => x - y);
  const mid = (l: number[]) => l[l.length >> 1] ?? 0;
  const free = world.monuments.filter((m) => s.settlements[m.settlement]!.owner === 'independent');
  console.log(
    `${seed} ${year}: stages ${stages.join('/')} damaged ${damaged} working ${works} | in independent towns ${free.length} | realms ${realms.length} mid treasury ${mid(money)} mid income ${mid(inc)} | ${JSON.stringify(count)}`,
  );
};
for (;;) {
  const { year } = dateOfTurn(s.meta.turn, s.meta.pacing, 1000);
  if (year >= next) {
    line(year);
    next += 50;
  }
  if (year >= 1000 + years) break;
  const r = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], ...settings);
  s = r.state;
  for (const c of r.log)
    if (c.type === 'WorkOnMonument') {
      add(c.action);
      spentBy.set(c.factionId, s.meta.turn);
    }
  for (const e of r.events) {
    if (e.type === 'MonumentStage' && e.stage === 3) add('finished');
    else if (e.type === 'MonumentTaken') add(e.damaged ? 'sacked' : 'taken');
    else if (e.type === 'Bankruptcy') {
      add('bankrupt');
      const at = spentBy.get(e.factionId);
      if (at !== undefined && s.meta.turn - at < 6) brokeAfter.push(`${e.factionId}@${year}`);
    } else if (e.type === 'CommandRejected' && e.commandType === 'WorkOnMonument') add('rejected');
  }
}
const rows: Record<string, { total: number; done: number; raised: number }> = {};
for (const m of world.monuments) {
  const stage = s.settlements[m.settlement]!.monument?.stage ?? 0;
  for (const k of [m.region, m.rank, m.standing ? 'standing in 1000' : 'not standing in 1000']) {
    const row = (rows[k] ??= { total: 0, done: 0, raised: 0 });
    row.total++;
    if (stage === 3) row.done++;
    if (stage > (m.standing ? 1 : 0)) row.raised++;
  }
}
console.log(seed, 'finished / with new work / all');
for (const k of sortedIds(rows))
  console.log(`  ${k}: ${rows[k]!.done} / ${rows[k]!.raised} / ${rows[k]!.total}`);
console.log(seed, 'bankrupt soon after paying:', brokeAfter.join(' ') || 'none');
console.log(
  seed,
  'not begun:',
  world.monuments
    .filter((m) => !m.standing && !s.settlements[m.settlement]!.monument)
    .map((m) => `${m.id}(${s.settlements[m.settlement]!.owner},${monumentFromYear(world, m)})`)
    .join(' '),
);
