/**
 * npm run bench -- [--turns 60] [--seed 1] [--scenario world_1000] [--verify]
 *   [--pacing 1|2|18m] [--campaign short] [--historical-maps] [--hashes out.json]
 * Plays all-computer turns headless and prints how long they took and the final state hash
 * (speed pass, December 2026). The hash is the proof that a speed-up changed nothing: the same
 * scenario, seed and number of turns must end in the same hash before and after.
 * `--verify` switches on the checks that guard the remembered lookups (several times slower).
 * Speed pass 2: `--hashes out.json` writes the state hash after every turn (taken outside the
 * timings), for `tools/compare-hashes.ts`; `--pacing`, `--campaign` and `--historical-maps` start
 * the game as the long run does.
 */
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { writeFileSync } from 'node:fs';
import { hashState, newGame, setVerifyCaches, type Pacing } from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const arg = (name: string, fallback: number | string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : String(fallback);
};
if (process.argv.includes('--verify')) setVerifyCaches(true);
const turns = Number(arg('turns', 60));
const seed = Number(arg('seed', 1));
const scenarioId = arg('scenario', 'world_1000');
const pacingArg = arg('pacing', 2);
const pacing: Pacing = pacingArg === '18m' ? '18m' : (Number(pacingArg) as 1 | 2);
const campaign = arg('campaign', 'long') === 'short' ? 'short' : 'long';
const historicalMaps = process.argv.includes('--historical-maps');
const hashesOut = process.argv.includes('--hashes') ? arg('hashes', 'hashes.json') : null;

const loadStart = performance.now();
const { world, data } = loadWorld(scenarioId);
const scenario = data.scenarios.find((s) => s.id === scenarioId)!;
const settings = aiSettingsFrom(data.balance);
const military = militarySettingsFrom(data.balance);
const court = courtSettingsFrom(data.balance);
const diplomacy = diplomacySettingsFrom(data.balance);
const loadMs = performance.now() - loadStart;

const startAt = performance.now();
let state = newGame(world, {
  scenarioId: scenario.id,
  seed,
  pacing,
  campaign,
  startYear: 1000,
  winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
  players: [{ id: 'p1', factionId: null }],
  startingTreasury: scenario.startingTreasury,
  ...(historicalMaps ? { historicalMaps: true } : {}),
});
const newGameMs = performance.now() - startAt;

const ms: number[] = [];
const hashes: string[] = [];
for (let t = 0; t < turns; t++) {
  const t0 = performance.now();
  state = playTurn(
    world,
    state,
    [{ type: 'EndTurn', playerId: 'p1' }],
    settings,
    undefined,
    military,
    court,
    diplomacy,
  ).state;
  ms.push(performance.now() - t0);
  if (hashesOut) hashes.push(hashState(state));
}
if (hashesOut)
  writeFileSync(
    hashesOut,
    JSON.stringify(
      { scenario: scenarioId, seed, pacing, campaign, historicalMaps, turns, hashes },
      null,
      1,
    ) + '\n',
  );
const heapMb = (() => {
  (globalThis as { gc?: () => void }).gc?.();
  return Math.round(process.memoryUsage().heapUsed / 1048576);
})();
const sorted = [...ms].sort((a, b) => a - b);
const total = ms.reduce((a, b) => a + b, 0);
const avg = (list: number[]) => Math.round(list.reduce((a, b) => a + b, 0) / list.length);
console.log(
  JSON.stringify({
    scenario: scenarioId,
    seed,
    pacing,
    campaign,
    historicalMaps,
    turns,
    loadMs: Math.round(loadMs),
    newGameMs: Math.round(newGameMs),
    totalMs: Math.round(total),
    avgTurnMs: avg(ms),
    medianTurnMs: Math.round(sorted[Math.floor(turns / 2)]!),
    worstTurnMs: Math.round(sorted[turns - 1]!),
    lastFiveAvgMs: avg(ms.slice(-5)),
    first30AvgMs: avg(ms.slice(0, 30)),
    turns120to150AvgMs: ms.length >= 150 ? avg(ms.slice(119, 150)) : null,
    heapMb,
    hash: hashState(state),
  }),
);
