/**
 * Phase 15b acceptance: a town left on a policy for 50 turns does at least as well as a computer
 * town of the same size. The same game is played twice from the same seed: once with one realm in
 * the hands of "a player" who does nothing but set a realm-wide policy, once with the computer
 * running that realm. The realm's towns held throughout both games are compared, by starting
 * size: population growth, building levels added, income at the end, and garrison units.
 *
 *   npx tsx tools/policy-check.ts [--turns 50] [--seeds 3] [--faction byzantium] [--scenario regional_slice]
 */
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  planPolicies,
  playTurn,
  policySettingsFrom,
} from '@anno/ai';
import {
  applyCommands,
  newGame,
  settlementIncomeYear,
  sortedIds,
  type Command,
  type GameState,
} from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1]! : d;
};
const turns = Number(arg('turns', '50'));
const seeds = Number(arg('seeds', '3'));
const me = arg('faction', 'byzantium');
const scenarioId = arg('scenario', 'regional_slice');
const spend = Number(arg('spend', '50'));
const { world, data } = loadWorld(scenarioId);
const sc = data.scenarios.find((s) => s.id === scenarioId)!;
const ai = aiSettingsFrom(data.balance);
const military = militarySettingsFrom(data.balance);
const court = courtSettingsFrom(data.balance);
const diplomacy = diplomacySettingsFrom(data.balance);
const policy = policySettingsFrom(data.balance);
const winter = data.balance['climate.winterSeverityBp']!.value as number[];

const levels = (s: GameState, id: string) =>
  Object.values(s.settlements[id]!.buildings).reduce((a, b) => a + (b ?? 0), 0);

type Town = { tier: number; pop: number; built: number; income: number; garrison: number };

/** One game: the realm's towns held throughout, with their measures at the end. */
function play(seed: number, pol: (typeof POLS)[number] | null): Map<string, Town> {
  let s = newGame(world, {
    scenarioId: sc.id,
    seed,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: winter,
    players: [{ id: 'p1', factionId: pol ? me : null }],
    startingTreasury: sc.startingTreasury,
  });
  if (pol)
    s = applyCommands(world, s, [
      { type: 'SetPolicy', factionId: me, settlementId: null, policy: pol },
      { type: 'SetPolicySpend', factionId: me, pct: spend },
    ]).state;
  const s0 = s;
  const kept = new Set(sortedIds(s.settlements).filter((id) => s.settlements[id]!.owner === me));
  for (let t = 0; t < turns; t++) {
    const plan = pol ? planPolicies(world, s, me, policy).commands : [];
    const cmds: Command[] = [...plan, { type: 'EndTurn', playerId: 'p1' }];
    s = playTurn(world, s, cmds, ai, undefined, military, court, diplomacy).state;
    for (const id of [...kept]) if (s.settlements[id]!.owner !== me) kept.delete(id);
  }
  const out = new Map<string, Town>();
  for (const id of kept) {
    const a = s0.settlements[id]!;
    const b = s.settlements[id]!;
    out.set(id, {
      tier: a.tier,
      pop: Math.round(((b.population - a.population) * 100) / a.population),
      built: levels(s, id) - levels(s0, id),
      income: settlementIncomeYear(world, s.settlements, id, undefined, s.factions).net,
      garrison: b.garrison.length,
    });
  }
  return out;
}

const POLS = ['grow', 'money', 'fortify', 'order'] as const;
const control = Array.from({ length: seeds }, (_, i) => play(i + 1, null));
const avg = (xs: number[]) =>
  xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(0) : '—';
const line = (xs: Town[]) =>
  `${avg(xs.map((x) => x.pop))}% | ${avg(xs.map((x) => x.built))} | ${avg(xs.map((x) => x.income))} | ${avg(xs.map((x) => x.garrison))}`;
console.log(
  `${me}, ${turns} turns × ${seeds} seeds, policy towns spending ${spend}% of income; towns held in both games`,
);
console.log(
  'policy | size | towns | growth policy | computer | levels policy | computer | income policy | computer | garrison policy | computer',
);
for (const pol of POLS) {
  const mine: Town[] = [];
  const theirs: Town[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const r = play(seed, pol);
    for (const [id, t] of r) {
      const c = control[seed - 1]!.get(id);
      if (!c) continue;
      mine.push(t);
      theirs.push(c);
    }
  }
  for (const tier of [...new Set(mine.map((x) => x.tier))].sort((a, b) => a - b)) {
    const m = mine.filter((x) => x.tier === tier);
    const o = theirs.filter((x) => x.tier === tier);
    const [mp, mb, mi, mg] = line(m).split(' | ');
    const [op, ob, oi, og] = line(o).split(' | ');
    console.log(
      `${pol} | ${tier} | ${m.length} | ${mp} | ${op} | ${mb} | ${ob} | ${mi} | ${oi} | ${mg} | ${og}`,
    );
  }
  console.log(
    `${pol} | all | ${mine.length} | ${line(mine).split(' | ')[0]} | ${line(theirs).split(' | ')[0]} | ${line(mine).split(' | ')[1]} | ${line(theirs).split(' | ')[1]} | ${line(mine).split(' | ')[2]} | ${line(theirs).split(' | ')[2]} | ${line(mine).split(' | ')[3]} | ${line(theirs).split(' | ')[3]}`,
  );
}
