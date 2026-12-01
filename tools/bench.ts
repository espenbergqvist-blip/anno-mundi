/**
 * npm run bench -- [--turns 60] [--seed 1] [--scenario world_1000] [--verify]
 * Plays all-computer turns headless and prints how long they took and the final state hash
 * (speed pass, December 2026). The hash is the proof that a speed-up changed nothing: the same
 * scenario, seed and number of turns must end in the same hash before and after.
 * `--verify` switches on the checks that guard the remembered lookups (several times slower).
 */
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { hashState, newGame, setVerifyCaches } from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const arg = (name: string, fallback: number | string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : String(fallback);
};
if (process.argv.includes('--verify')) setVerifyCaches(true);
const turns = Number(arg('turns', 60));
const seed = Number(arg('seed', 1));
const scenarioId = arg('scenario', 'world_1000');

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
  pacing: 2,
  startYear: 1000,
  winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
  players: [{ id: 'p1', factionId: null }],
  startingTreasury: scenario.startingTreasury,
});
const newGameMs = performance.now() - startAt;

const ms: number[] = [];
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
}
const sorted = [...ms].sort((a, b) => a - b);
const total = ms.reduce((a, b) => a + b, 0);
const avg = (list: number[]) => Math.round(list.reduce((a, b) => a + b, 0) / list.length);
console.log(
  JSON.stringify({
    scenario: scenarioId,
    seed,
    turns,
    loadMs: Math.round(loadMs),
    newGameMs: Math.round(newGameMs),
    totalMs: Math.round(total),
    avgTurnMs: avg(ms),
    medianTurnMs: Math.round(sorted[Math.floor(turns / 2)]!),
    worstTurnMs: Math.round(sorted[turns - 1]!),
    lastFiveAvgMs: avg(ms.slice(-5)),
    hash: hashState(state),
  }),
);
