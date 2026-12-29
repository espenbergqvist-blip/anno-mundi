/**
 * Speed pass 4: plays turns and prints a fingerprint after each, to compare two versions of the
 * rules; with --pieces the turn runs in pieces, and the longest pieces are listed.
 *   npx tsx tools/turn-check.ts [--save late-150.json.gz] [--turns 40] [--seed 1] [--region]
 *     [--pieces] [--maps] [--out hashes.json] [--against hashes.json]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, strFromU8 } from 'fflate';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
  playTurnSteps,
} from '@anno/ai';
import { hashState, newGame, readSave, type GameState } from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const has = (k: string) => process.argv.includes(`--${k}`);
const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const turns = Number(arg('turns', '40'));
const save = arg('save', '');
const scenarioId = has('region') ? 'regional_slice' : 'world_1000';

const { world, data } = loadWorld(scenarioId);
const scenario = data.scenarios.find((s) => s.id === scenarioId)!;
let state: GameState;
if (save) {
  const r = readSave(JSON.parse(strFromU8(gunzipSync(readFileSync(save)))), {
    world,
    scenarioId,
    startingTreasury: scenario.startingTreasury,
  });
  if (!r.ok) throw new Error(r.reason);
  state = r.save.state;
} else
  state = newGame(world, {
    scenarioId: scenario.id,
    seed: Number(arg('seed', '1')),
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
    ...(has('maps') ? { historicalMaps: true } : {}),
  });
const settings = [
  aiSettingsFrom(data.balance),
  undefined,
  militarySettingsFrom(data.balance),
  courtSettingsFrom(data.balance),
  diplomacySettingsFrom(data.balance),
] as const;
const hashes: Record<string, string> = {};
const times: number[] = [];
const pieces: { ms: number; at: number; turn: number }[] = [];
const counts: number[] = [];
for (let t = 0; t < turns; t++) {
  const orders = state.players.map((p) => ({ type: 'EndTurn' as const, playerId: p.id }));
  const t0 = performance.now();
  if (has('pieces')) {
    const steps = playTurnSteps(world, state, orders, ...settings);
    let n = 0;
    for (;;) {
      const a = performance.now();
      const r = steps.next();
      pieces.push({ ms: performance.now() - a, at: n++, turn: state.meta.turn });
      if (r.done) {
        state = r.value.state;
        break;
      }
    }
    counts.push(n);
  } else state = playTurn(world, state, orders, ...settings).state;
  times.push(performance.now() - t0);
  hashes[state.meta.turn] = hashState(state);
}
const mid = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]!;
const last = Object.values(hashes).at(-1)!;
console.log(
  `${turns} turns, middle ${mid(times).toFixed(0)} ms, all ${(times.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} s, ends at turn ${state.meta.turn} with ${last}`,
);
if (has('pieces')) {
  const ms = pieces.map((p) => p.ms).sort((a, b) => b - a);
  console.log(
    `pieces a turn: ${mid(counts)}; longest ${ms
      .slice(0, 5)
      .map((x) => x.toFixed(1))
      .join(
        ', ',
      )} ms; over 8 ms: ${(ms.filter((x) => x > 8).length / turns).toFixed(1)} a turn, over 16 ms: ${(ms.filter((x) => x > 16).length / turns).toFixed(1)}, over 30 ms: ${(ms.filter((x) => x > 30).length / turns).toFixed(1)}`,
  );
  console.log(
    pieces
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 25)
      .map(
        (p) =>
          `${p.turn}#${p.at}/${counts[p.turn - (state.meta.turn - turns)] ?? '?'}:${p.ms.toFixed(0)}`,
      )
      .join('  '),
  );
}
if (arg('out', '')) writeFileSync(arg('out', ''), JSON.stringify(hashes, null, 0));
if (arg('against', '')) {
  const file = JSON.parse(readFileSync(arg('against', ''), 'utf8')) as
    Record<string, string> | { hashes: string[] };
  // (A list holds the fingerprints of a new game's turns 1, 2, 3 …)
  const other: Record<string, string> = Array.isArray(file.hashes)
    ? Object.fromEntries(file.hashes.map((h, i) => [String(i + 1), h]))
    : (file as Record<string, string>);
  const differ = Object.keys(hashes).filter(
    (t) => other[t] !== undefined && other[t] !== hashes[t],
  );
  const compared = Object.keys(hashes).filter((t) => other[t] !== undefined).length;
  console.log(
    differ.length
      ? `DIFFERENT from turn ${differ[0]} on (${differ.length} of ${compared} turns)`
      : `the same fingerprint after every one of ${compared} turns`,
  );
  if (differ.length || !compared) process.exitCode = 1;
}
