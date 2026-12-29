/**
 * npx tsx tools/speed4-late.ts --out <folder> [--turns 400] [--at 5,150,400] [--seed 7] [--every 25]
 * Speed search 4: plays one all-computer game of the whole world and, at the turns in --at, hands
 * the biggest realm to a human player and writes the game as a save file (`late-150.json.gz`), so
 * that every measurement of a late game starts from the same game. Every --every turns it writes a
 * line to `growth.jsonl`: how many of everything there is, how large each part of the state is as
 * text, and how large the save is, to show what grows over a long campaign.
 */
import { gzipSync, strToU8 } from 'fflate';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { makeSave, newGame, settlementsOf, type GameState } from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const out = arg('out', '.');
const turns = Number(arg('turns', '400'));
const at = new Set(arg('at', '5,150,400').split(',').map(Number));
const every = Number(arg('every', '25'));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'growth.jsonl'), '');

const { world, data } = loadWorld('world_1000');
const scenario = data.scenarios.find((s) => s.id === 'world_1000')!;
let s: GameState = newGame(world, {
  scenarioId: scenario.id,
  seed: Number(arg('seed', '7')),
  pacing: 2,
  startYear: 1000,
  winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
  players: [{ id: 'p1', factionId: null }],
  startingTreasury: scenario.startingTreasury,
});
const ai = [
  aiSettingsFrom(data.balance),
  undefined,
  militarySettingsFrom(data.balance),
  courtSettingsFrom(data.balance),
  diplomacySettingsFrom(data.balance),
] as const;

const count = (r: unknown) => (r && typeof r === 'object' ? Object.keys(r).length : 0);
const text = (x: unknown) => (JSON.stringify(x) ?? '').length;
let ms = 0;
let slowest = 0;
for (let t = 1; t <= turns; t++) {
  const t0 = performance.now();
  s = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], ...ai).state;
  const took = performance.now() - t0;
  ms += took;
  slowest = Math.max(slowest, took);
  if (t % every === 0) {
    const sizes: Record<string, number> = {};
    for (const k of Object.keys(s)) sizes[k] = Math.round(text(s[k as keyof GameState]) / 1024);
    const chars = Object.values(s.characters) as {
      died?: number | null;
      deathYear?: number | null;
    }[];
    const line = {
      turn: t,
      avgMs: Math.round(ms / every),
      slowestMs: Math.round(slowest),
      realms: Object.values(s.factions).length,
      towns: count(s.settlements),
      armies: count(s.armies),
      agents: count(s.agents),
      fleets: count(s.fleets),
      characters: chars.length,
      relations: count(s.relations),
      wars: s.wars.length,
      warInfo: count(s.warInfo),
      stateKb: Math.round(text(s) / 1024),
      sizesKb: sizes,
      saveKb: Math.round(
        gzipSync(strToU8(JSON.stringify(makeSave(s, [], 'x'))), { level: 4 }).length / 1024,
      ),
    };
    appendFileSync(join(out, 'growth.jsonl'), JSON.stringify(line) + '\n');
    ms = 0;
    slowest = 0;
  }
  if (at.has(t)) {
    const sizes = Object.keys(s.factions)
      .filter((f) => f !== 'independent')
      .map((f) => [f, settlementsOf(s.settlements, f).length] as const)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    const me = sizes[0]![0];
    const handed: GameState = {
      ...s,
      players: [{ ...s.players[0]!, factionId: me }],
      meta: { ...s.meta, humanFactions: [me] },
    };
    writeFileSync(
      join(out, `late-${t}.json.gz`),
      gzipSync(strToU8(JSON.stringify(makeSave(handed, [], 'measure')))),
    );
    console.log(
      `turn ${t}: ${me} holds ${sizes[0]![1]} towns; next ${JSON.stringify(sizes.slice(1, 4))}`,
    );
  }
}
