/**
 * Speed search 4: records every end of turn separately (headless, V8's own profiler) and says what
 * the slow turns do that the ordinary ones do not.
 *   node --import tsx tools/speed4-turns.ts [--save late-150.json.gz] [--turns 40] [--seed 1]
 *     [--skip 0] [--out turns.json]
 * With --save the game goes on from a save (its human realm only ends its turns); without it a new
 * world game is played by the computer alone; --skip plays that many turns first, unrecorded.
 */
import { Session, type Profiler } from 'node:inspector';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, strFromU8 } from 'fflate';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { newGame, readSave, type GameState } from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const turns = Number(arg('turns', '40'));
const skip = Number(arg('skip', '0'));
const save = arg('save', '');
const out = arg('out', '');

const { world, data } = loadWorld('world_1000');
const scenario = data.scenarios.find((s) => s.id === 'world_1000')!;
let state: GameState;
if (save) {
  const r = readSave(JSON.parse(strFromU8(gunzipSync(readFileSync(save)))), {
    world,
    scenarioId: 'world_1000',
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
  });
const settings = [
  aiSettingsFrom(data.balance),
  undefined,
  militarySettingsFrom(data.balance),
  courtSettingsFrom(data.balance),
  diplomacySettingsFrom(data.balance),
] as const;
const step = () =>
  playTurn(
    world,
    state,
    state.players.map((p) => ({ type: 'EndTurn' as const, playerId: p.id })),
    ...settings,
  );
for (let i = 0; i < skip; i++) state = step().state;

const session = new Session();
session.connect();
const post = <T>(m: string, p?: object) =>
  new Promise<T>((ok, no) =>
    session.post(m as 'Profiler.start', p as never, (e, r) => (e ? no(e) : ok(r as T))),
  );
await post('Profiler.enable');
await post('Profiler.setSamplingInterval', { interval: 400 });

interface Turn {
  turn: number;
  ms: number;
  orders: number;
  events: number;
  by: Record<string, number>;
}
const all: Turn[] = [];
for (let t = 0; t < turns; t++) {
  await post('Profiler.start');
  const t0 = performance.now();
  const r = step();
  const ms = performance.now() - t0;
  const { profile } = await post<{ profile: Profiler.Profile }>('Profiler.stop');
  state = r.state;
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map<number, number>();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const by: Record<string, number> = {};
  const chain = new Map<number, string[]>();
  const names = (id: number): string[] => {
    const had = chain.get(id);
    if (had) return had;
    const seen = new Set<string>();
    for (let m: number | undefined = id; m !== undefined; m = parent.get(m)) {
      const f = nodes.get(m)!.callFrame;
      const at = f.url.indexOf('/packages/');
      if (at >= 0)
        seen.add(`${f.functionName || '(unnamed)'} [${f.url.slice(at + 10).split('?')[0]}]`);
      else if (f.functionName === '(garbage collector)') seen.add('(clearing memory)');
    }
    const list = [...seen];
    chain.set(id, list);
    return list;
  };
  const d = profile.timeDeltas ?? [];
  (profile.samples ?? []).forEach((id, i) => {
    for (const n of names(id)) by[n] = (by[n] ?? 0) + (d[i] ?? 0) / 1000;
  });
  all.push({ turn: state.meta.turn, ms, orders: r.log.length, events: r.events.length, by });
}
session.disconnect();

const sorted = [...all].sort((a, b) => a.ms - b.ms);
const mid = sorted.slice(Math.floor(all.length * 0.3), Math.ceil(all.length * 0.7));
const slow = sorted.slice(-Math.max(2, Math.round(all.length * 0.1)));
const mean = (l: Turn[], k: string) => l.reduce((a, x) => a + (x.by[k] ?? 0), 0) / l.length;
const keys = [...new Set(all.flatMap((x) => Object.keys(x.by)))];
const avg = (l: Turn[]) => l.reduce((a, x) => a + x.ms, 0) / l.length;
console.log(
  `${all.length} turns: middle ${Math.round(sorted[Math.floor(all.length / 2)]!.ms)} ms, slowest ${slow.map((x) => `turn ${x.turn} ${Math.round(x.ms)}`).join(', ')}`,
);
console.log('turns:', all.map((x) => `${x.turn}:${Math.round(x.ms)}`).join(' '));
console.log(
  `\nWhat the slow turns (${Math.round(avg(slow))} ms) do more of than ordinary ones (${Math.round(avg(mid))} ms):`,
);
for (const k of keys
  .map((k) => [k, mean(slow, k) - mean(mid, k)] as const)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 28))
  console.log(
    `  +${k[1].toFixed(0).padStart(5)} ms  ${k[0]}  (${mean(mid, k[0]).toFixed(0)} → ${mean(slow, k[0]).toFixed(0)})`,
  );
console.log('\nAn ordinary turn, inclusive:');
for (const k of keys
  .map((k) => [k, mean(mid, k)] as const)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 70))
  console.log(
    `  ${k[1].toFixed(1).padStart(7)} ms ${((k[1] * 100) / avg(mid)).toFixed(1).padStart(5)}%  ${k[0]}`,
  );
if (out)
  writeFileSync(
    out,
    JSON.stringify(
      all.map((x) => ({
        ...x,
        ms: Math.round(x.ms),
        by: Object.fromEntries(
          Object.entries(x.by)
            .filter(([, v]) => v >= 1)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => [k, Math.round(v * 10) / 10]),
        ),
      })),
    ),
  );
