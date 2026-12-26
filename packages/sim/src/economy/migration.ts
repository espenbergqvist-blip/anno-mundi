/**
 * People moving into emptied towns (owner request, 26 December 2026). A town is built for a number
 * of people: its size (city tier, castle tier) says how many. When a massacre, a sack, a flood or an
 * epidemic leaves it far below that, there are empty houses and untilled fields, and people come from
 * the towns around it until it has `migration.fillPct` of the people it was built for. From there
 * on it grows by itself like any other town.
 *
 * It is a trickle on purpose: the town draws a tenth of what it lacks a year, and a neighbour lets
 * at most one in two hundred of its people go. Nobody is made or lost: whoever arrives has left
 * another town, and brings their faith along. All integer maths, in id order.
 */
import type { GameState } from '../state.ts';
import { compareIds, sortedIds, stableIds } from '../util/sortedIds.ts';
import { stanceOf } from '../diplomacy/relations.ts';
import { perTurn } from './formulas.ts';
import type { EconomyRules } from './rules.ts';
import type { SettlementState } from './state.ts';
import type { World } from './world.ts';

/** People moving from one town to another in a year. */
export interface MigrationFlow {
  from: string;
  to: string;
  people: number;
}

/** The people a town of this size was built for: a city's size limit, or half a castle's cap. */
export function builtForPopulation(
  rules: EconomyRules,
  st: Pick<SettlementState, 'type' | 'tier'>,
): number {
  if (st.type === 'castle')
    return Math.trunc(
      ((rules.castleTierPopCap[st.tier - 1] ?? 0) * rules.migrationCastlePct) / 100,
    );
  return Math.max(rules.migrationVillagePop, rules.cityTierMinPop[st.tier - 1] ?? 0);
}

/** The population up to which neighbours move in. */
export function refillPopulation(
  rules: EconomyRules,
  st: Pick<SettlementState, 'type' | 'tier'>,
): number {
  return Math.trunc((builtForPopulation(rules, st) * rules.migrationFillPct) / 100);
}

/** Towns people may come from: the bordering ones; for a lone island, the ports a short sail away. */
function sources(world: World, id: string): readonly string[] {
  const near = world.neighbours[id] ?? [];
  if (near.length) return near;
  return (world.seaLanes[id] ?? [])
    .filter((l) => !l.deep && l.tiles <= world.rules.migrationSeaTiles)
    .map((l) => l.to)
    .sort(compareIds);
}

/** Everyone who moves house this year, sorted by destination, then origin. */
export function migrationFlows(
  world: World,
  s: Pick<GameState, 'settlements' | 'relations' | 'wars'>,
): MigrationFlow[] {
  const r = world.rules;
  const lacks = (st: SettlementState) => refillPopulation(r, st) - st.population;
  // 1. What each emptied town hopes for from each neighbour, in proportion to who could go.
  const asked: MigrationFlow[] = [];
  const askedOf: Record<string, number> = {};
  const mayGo = (st: SettlementState) => Math.trunc((st.population * r.migrationLeaveBp) / 10000);
  for (const to of stableIds(s.settlements)) {
    const st = s.settlements[to]!;
    // Nobody moves into a town under siege, nor to an island not yet settled.
    if (st.dormant || st.siege) continue;
    const lack = lacks(st);
    if (lack <= 0) continue;
    const want = Math.max(1, Math.trunc((lack * r.migrationDrawBp) / 10000));
    const offers: { from: string; most: number }[] = [];
    let total = 0;
    for (const from of sources(world, to)) {
      const n = s.settlements[from];
      if (!n || n.dormant || n.siege || lacks(n) > 0) continue;
      let most = mayGo(n);
      if (n.owner !== st.owner) {
        if (stanceOf(s as GameState, n.owner, st.owner) === 'war') continue;
        most = Math.trunc((most * r.migrationForeignPct) / 100);
      }
      if (most <= 0) continue;
      offers.push({ from, most });
      total += most;
    }
    for (const { from, most } of offers) {
      // (Rounded up, so that a handful still set out; never more than may go.)
      const people = Math.min(most, Math.trunc((want * most + total - 1) / total));
      asked.push({ from, to, people });
      askedOf[from] = (askedOf[from] ?? 0) + people;
    }
  }
  // 2. A town asked for more than may leave shares them out between the towns that ask.
  return asked
    .map((f) => {
      const most = mayGo(s.settlements[f.from]!);
      const all = askedOf[f.from]!;
      return all <= most ? f : { ...f, people: Math.trunc((f.people * most) / all) };
    })
    .filter((f) => f.people > 0);
}

/** The faiths of a town once newcomers have joined it: whole basis points that sum to 10000. */
export function mixedFaiths(
  groups: readonly { people: number; religion: Readonly<Record<string, number>> }[],
): Record<string, number> {
  const total = groups.reduce((n, g) => n + g.people, 0);
  const sum: Record<string, number> = {};
  for (const g of groups)
    for (const f of sortedIds(g.religion)) sum[f] = (sum[f] ?? 0) + g.people * (g.religion[f] ?? 0);
  const faiths = sortedIds(sum);
  const out: Record<string, number> = {};
  let rest = 10000;
  for (const f of faiths) {
    out[f] = Math.trunc(sum[f]! / total);
    rest -= out[f]!;
  }
  // The basis points lost to rounding go to the largest remainders.
  const byRemainder = [...faiths].sort(
    (a, b) => (sum[b]! % total) - (sum[a]! % total) || compareIds(a, b),
  );
  for (const f of byRemainder.slice(0, rest)) out[f] = out[f]! + 1;
  for (const f of faiths) if (out[f] === 0) delete out[f];
  return out;
}

/** One turn of people moving: changes the (working) settlement records of `s` in place. */
export function movePeople(
  world: World,
  s: Pick<GameState, 'settlements' | 'relations' | 'wars' | 'meta'>,
): void {
  const { pacing, turn } = s.meta;
  const arriving: Record<string, MigrationFlow[]> = {};
  for (const f of migrationFlows(world, s)) {
    const people = perTurn(f.people, pacing, turn);
    if (people > 0) (arriving[f.to] ??= []).push({ ...f, people });
  }
  for (const to of sortedIds(arriving)) {
    const st = s.settlements[to]!;
    const flows = arriving[to]!;
    st.religion = mixedFaiths([
      { people: st.population, religion: st.religion },
      ...flows.map((f) => ({
        people: f.people,
        religion: s.settlements[f.from]!.religion,
      })),
    ]);
    for (const f of flows) {
      st.population += f.people;
      s.settlements[f.from]!.population -= f.people;
    }
  }
}
