/**
 * Battle balance suite (Phase 17b, owner requests N2 and N3): standard match-ups fought over many
 * seeds with the rules before Phase 17b's troop matchups and with the current ones, and the
 * attacker's win rate for each. Runs in seconds; the nightly workflow prints it.
 *   npm run battle-balance -- [seeds=400]
 */
import {
  battleRulesFrom,
  resolveBattle,
  seedRng,
  type BattleRules,
  type BattleSideInput,
  type Battlefield,
  type Unit,
} from '@anno/sim';
import { loadWorld } from './lib/world.ts';

const seeds = Number(process.argv[2] ?? 400);
const { data } = loadWorld('world_1000');
const units = new Map<string, Unit>(data.units.map((u) => [u.id, u]));
const after = battleRulesFrom(data.balance);
// The rules before 17b: spears ×1.5 against horse, no charge-into-light or unarmoured bonus, camels ×1.2 without fear,
// elephants −2 morale, no archers' bonus on walls, and blows beyond a destroyed company lost.
const before: BattleRules = {
  ...after,
  matchupPct: [150, ...after.matchupPct.slice(1, 4), 100, 100, 120],
  fearMorale: [2, 0],
  wallMissilePct: after.wallMissilePct.map(() => 0),
  carryOverPct: 0,
  faceOpposite: 0,
};

const side = (ids: string[]): BattleSideInput => ({
  owner: 'x',
  units: ids.map((id) => {
    const u = units.get(id);
    if (!u) throw new Error(`no unit ${id}`);
    return { unit: u, men: u.men, exp: 0 };
  }),
  command: 1,
  stance: 'balanced',
  homeSoil: false,
});
const n = (id: string, k: number) => Array<string>(k).fill(id);
const plains: Battlefield = { terrain: 'plains', riverCrossing: false, wallPct: 100 };
const stoneWalls: Battlefield = { ...plains, wallPct: 170, wallLevel: 3 };

/** Each case: an attacking force and the defender's unit, fielded in 1–24 companies. */
const CASES: { name: string; a: string[]; d: string; field: Battlefield }[] = [
  { name: 'mixed army vs spearmen', a: mixed(), d: 'bc_skoutatoi', field: plains },
  { name: 'heavy horse vs peasants', a: n('bc_kavallarioi', 2), d: 'bc_peasants', field: plains },
  { name: 'light horse vs peasants', a: n('bc_trapezitai', 2), d: 'bc_peasants', field: plains },
  { name: 'archers vs peasants', a: n('bc_toxotai', 2), d: 'bc_peasants', field: plains },
  { name: 'archers vs spearmen', a: n('bc_toxotai', 6), d: 'bc_skoutatoi', field: plains },
  { name: 'heavy horse vs spearmen', a: n('bc_kavallarioi', 4), d: 'bc_skoutatoi', field: plains },
  { name: 'camels vs light horse', a: n('aa_camel_riders', 4), d: 'bc_trapezitai', field: plains },
  {
    name: 'elephants vs heavy horse',
    a: n('pt_war_elephants', 2),
    d: 'bc_kavallarioi',
    field: plains,
  },
  {
    name: 'storm stone walls: archers hold',
    a: n('bc_skoutatoi', 10),
    d: 'bc_toxotai',
    field: stoneWalls,
  },
  {
    name: 'storm stone walls: spearmen hold',
    a: n('bc_skoutatoi', 10),
    d: 'bc_skoutatoi',
    field: stoneWalls,
  },
];

function mixed(): string[] {
  return [
    'bc_skoutatoi',
    'bc_skoutatoi',
    'bc_thematic_levy',
    'bc_toxotai',
    'bc_toxotai',
    'bc_kavallarioi',
    'bc_trapezitai',
  ];
}

function winRate(
  rules: BattleRules,
  a: string[],
  d: string[],
  field: Battlefield,
  runs = seeds,
): number {
  let wins = 0;
  for (let s = 0; s < runs; s++)
    if (resolveBattle(rules, side(a), side(d), field, seedRng(s)).winner === 'attacker') wins++;
  return Math.round((wins * 1000) / runs) / 10;
}

/** Fewest defending companies (1–24) that win at least half the time; 25 if none do. */
function toHold(rules: BattleRules, c: (typeof CASES)[number]): number {
  for (let i = 1; i <= 24; i++) if (winRate(rules, c.a, n(c.d, i), c.field, 100) <= 50) return i;
  return 25;
}

// The win rates are taken at the old rules' breaking point: the smallest force that held before.
const rows = CASES.map((c) => {
  const k = Math.min(24, toHold(before, c));
  const d = n(c.d, k);
  return {
    case: `${c.name} (×${k})`,
    'win % before': winRate(before, c.a, d, c.field),
    'win % after': winRate(after, c.a, d, c.field),
    'to hold before': k,
    'to hold after': toHold(after, c),
  };
});
console.log(
  'Companies the defender needs to hold (win at least half the time; 25 = more than 24), and the\n' +
    `attacker's win rate (percent, ${seeds} seeds) against that many, before and after Phase 17b:`,
);
console.table(rows);
