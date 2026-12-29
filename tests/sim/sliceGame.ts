/**
 * Computer-only games on the regional slice, for the long tests (slice.test.ts and
 * sliceTwin.test.ts, which run side by side).
 */
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { hashState, newGame, type Command, type GameState } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

const { world, data } = loadWorld();
export { world };
export const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
export const settings = aiSettingsFrom(data.balance);
export const military = militarySettingsFrom(data.balance);
export const court = courtSettingsFrom(data.balance);
export const diplomacy = diplomacySettingsFrom(data.balance);
const winter = data.balance['climate.winterSeverityBp']!.value as number[];

export function start(seed: number): GameState {
  return newGame(world, {
    scenarioId: scenario.id,
    seed,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: winter,
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
  });
}

export function run(seed: number, turns: number, onWork?: () => void) {
  let s = start(seed);
  const hashes: string[] = [];
  const logs: Command[][] = [];
  let worstAiMs = 0;
  for (let i = 0; i < turns; i++) {
    const t0 = performance.now();
    const r = playTurn(
      world,
      s,
      [{ type: 'EndTurn', playerId: 'p1' }],
      settings,
      onWork,
      military,
      court,
      diplomacy,
    );
    worstAiMs = Math.max(worstAiMs, performance.now() - t0);
    s = r.state;
    logs.push(r.log);
    hashes.push(hashState(s));
  }
  return { final: s, hashes, logs, worstAiMs };
}
