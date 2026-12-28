/**
 * Ambitions (Phase 15a; Build Prompt v3, Pillar F item 1). Every realm has ambitions: its own,
 * historically inspired ones (data/ambitions), or generic ones if it has fewer than two of its
 * own. All of a realm's ambitions are open at once (owner decision); an ambition opens with its
 * era and stays open. Each is a chain of steps; a step is done when all its needs hold at the end
 * of a turn, and a done step stays done. A finished ambition pays its reward once, and its lasting
 * bonus applies in every town of the realm, like a technology's. Computer realms pursue the
 * places named by their open steps (packages/ai), so the player can read what they want.
 */
import { monumentStage } from '../monuments/monuments.ts';
import { dateOfTurn } from '../calendar.ts';
import type { Ambition, AmbitionNeed } from '../data/schemas.ts';
import { groupOf } from '../culture.ts';
import { alliesOf, changeReputation, vassalsOf } from '../diplomacy/relations.ts';
import type { World } from '../economy/world.ts';
import { settlementsOf } from '../indexes.ts';
import { faithOf, sitesNow } from '../religion/faith.ts';
import { authorityOf, changeStanding } from '../religion/religion.ts';
import { policyTo, realmShares } from '../religion/rulings.ts';
import type { GameState } from '../state.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import { religionOf } from '../religion/realmReligion.ts';

export interface AmbitionState {
  /** What each realm held when its ambitions were first seen (for "twice the realm" and the like). */
  baseline: Record<string, { settlements: number; income: number }>;
  /** Steps done per realm and ambition. */
  steps: Record<string, Record<string, number>>;
}
export const EMPTY_AMBITIONS: AmbitionState = { baseline: {}, steps: {} };

export type AmbitionEvent =
  | { type: 'AmbitionStep'; faction: string; ambition: string; step: number }
  | { type: 'AmbitionDone'; faction: string; ambition: string };

export interface AmbitionRules {
  /** First year of the early, middle and late eras. */
  eraYears: readonly number[];
}
export const DEFAULT_AMBITION_RULES: AmbitionRules = { eraYears: [1000, 1150, 1350] };
export function ambitionRulesFrom(balance: Record<string, { value: unknown }>): AmbitionRules {
  const e = balance['ambition.eraYears'];
  if (!e) throw new Error('balance.json is missing "ambition.eraYears"');
  return { eraYears: e.value as number[] };
}

const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

/** Every settlement of each culture group (cached per world). */
const cultureLandsCache = new WeakMap<World, Map<string, string[]>>();
function cultureLands(world: World, group: string): readonly string[] {
  let map = cultureLandsCache.get(world);
  if (!map) {
    map = new Map();
    for (const id of stableIds(world.settlements)) {
      const g = groupOf(world, world.settlements[id]!.culture);
      const list = map.get(g) ?? [];
      list.push(id);
      map.set(g, list);
    }
    cultureLandsCache.set(world, map);
  }
  return map.get(group) ?? [];
}

const coastal = (world: World, s: GameState, f: string) =>
  settlementsOf(s.settlements, f).some((id) => world.settlements[id]?.isPort);

/** The ambitions of a realm: its own, or the generic ones that fit it. */
export function ambitionsOf(world: World, s: GameState, f: string): Ambition[] {
  const all = stableIds(world.ambitions).map((id) => world.ambitions[id]!);
  const own = all.filter((a) => a.factions?.includes(f));
  // Phase 18d: ambitions of faith are open to every realm beside its own.
  if (own.length >= 2) return [...own, ...all.filter((a) => a.eligible === 'every')];
  const religion = religionOf(world, s, f) ?? '';
  const generic = all.filter((a) => {
    if (a.factions) return false;
    if (a.eligible === 'coastal') return coastal(world, s, f);
    if (a.eligible === 'authority') return !!authorityOf(world, religion);
    return true;
  });
  return [...own, ...generic];
}

/** Whether an ambition's era has begun. */
export function ambitionOpen(world: World, s: GameState, a: Ambition): boolean {
  const years = (world.ambitionRules ?? DEFAULT_AMBITION_RULES).eraYears;
  const i = a.era === 'early' ? 0 : a.era === 'middle' ? 1 : 2;
  return yearOf(s) >= (years[i] ?? 0);
}

const history = (s: GameState) => s.ambitions ?? EMPTY_AMBITIONS;
export const stepsDone = (s: GameState, f: string, id: string) => history(s).steps[f]?.[id] ?? 0;

/** Whether one need holds now, with how far along it is (`have` of `want`). */
export function needProgress(
  world: World,
  s: GameState,
  f: string,
  n: AmbitionNeed,
): { have: number; want: number } {
  const mine = settlementsOf(s.settlements, f);
  const base = history(s).baseline[f] ?? {
    settlements: mine.length,
    income: s.factions[f]?.lastIncome ?? 0,
  };
  switch (n.kind) {
    case 'holds':
      return { have: s.settlements[n.settlement]?.owner === f ? 1 : 0, want: 1 };
    case 'holdsSome':
      return {
        have: n.settlements.filter((id) => s.settlements[id]?.owner === f).length,
        want: n.count,
      };
    case 'settlements':
      return { have: mine.length, want: n.atLeast };
    case 'settlementsPct':
      return {
        have: mine.length,
        want: Math.max(base.settlements + 2, Math.ceil((base.settlements * n.pct) / 100)),
      };
    case 'cityTier':
      return {
        have: mine.filter((id) => (s.settlements[id]?.tier ?? 0) >= n.tier).length,
        want: n.count,
      };
    case 'treasury':
      return { have: Math.max(0, s.factions[f]?.treasury ?? 0), want: n.atLeast };
    case 'incomePct':
      return {
        have: Math.max(0, s.factions[f]?.lastIncome ?? 0),
        want: Math.max(100, Math.ceil((Math.max(1, base.income) * n.pct) / 100)),
      };
    case 'alliances':
      return { have: alliesOf(s, f).length, want: n.count };
    case 'vassals':
      return { have: vassalsOf(s, f).length, want: n.count };
    case 'ships': {
      let ships = 0;
      for (const id of sortedIds(s.fleets))
        if (s.fleets[id]!.owner === f) ships += s.fleets[id]!.ships.length;
      return { have: ships, want: n.count };
    }
    case 'building':
      return {
        have:
          mine.filter((id) => (s.settlements[id]?.buildings[n.chain] ?? 0) >= n.level).length +
          raisedInstead(world, s, f, n.chain),
        want: n.count,
      };
    case 'standing':
      return { have: s.factions[f]?.standing ?? 0, want: n.atLeast };
    case 'holySites': {
      const faith = religionOf(world, s, f)!;
      return {
        have: sitesNow(world, dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year).filter(
          (x) =>
            s.settlements[x.settlement]?.owner === f &&
            x.faiths.includes(faith) &&
            !faithOf(s).damage[x.id],
        ).length,
        want: n.count,
      };
    }
    case 'protected': {
      const crown = religionOf(world, s, f)!;
      const share = realmShares(s, f)
        .filter((x) => x.faith !== crown && policyTo(s, f, x.faith) === 'protected')
        .reduce((sum, x) => sum + x.share, 0);
      return { have: Math.trunc(share / 100), want: n.pct };
    }
    case 'tech':
      return { have: (s.factions[f]?.techs ?? []).includes(n.tech) ? 1 : 0, want: 1 };
    case 'cultureLands': {
      const group = groupOf(world, world.factions[f]?.culture ?? '');
      const lands = cultureLands(world, group).filter((id) => s.settlements[id]);
      const want = Math.max(1, Math.ceil((lands.length * n.pct) / 100));
      return { have: lands.filter((id) => s.settlements[id]!.owner === f).length, want };
    }
  }
}

export const needHolds = (world: World, s: GameState, f: string, n: AmbitionNeed) => {
  const p = needProgress(world, s, f, n);
  return p.have >= p.want;
};

/** The places a realm's open, unfinished ambitions ask it to hold (for the AI and Diplomacy). */
export function ambitionTargets(world: World, s: GameState, f: string): string[] {
  const out = new Set<string>();
  for (const a of ambitionsOf(world, s, f)) {
    if (!ambitionOpen(world, s, a)) continue;
    const step = a.steps[stepsDone(s, f, a.id)];
    if (!step) continue;
    for (const n of step.needs) {
      if (n.kind === 'holds' && s.settlements[n.settlement]?.owner !== f) out.add(n.settlement);
      if (n.kind === 'holdsSome' && !needHolds(world, s, f, n))
        for (const id of n.settlements) if (s.settlements[id]?.owner !== f) out.add(id);
    }
  }
  return [...out].sort();
}

/** The lasting bonuses of a realm's finished ambitions, by effect kind. */
export function ambitionBonus(world: World, s: GameState, f: string): Record<string, number> {
  const out: Record<string, number> = {};
  const done = history(s).steps[f];
  if (!done) return out;
  for (const id of sortedIds(done)) {
    const a = world.ambitions[id];
    if (!a || done[id]! < a.steps.length) continue;
    for (const b of a.reward.bonus ?? []) out[b.kind] = (out[b.kind] ?? 0) + b.value;
  }
  return out;
}

function pay(world: World, sIn: GameState, f: string, a: Ambition): GameState {
  let s = sIn;
  const r = a.reward;
  const fs = s.factions[f];
  if (r.incomeTurns && fs) {
    const coin = Math.max(0, fs.lastIncome) * r.incomeTurns;
    s = { ...s, factions: { ...s.factions, [f]: { ...fs, treasury: fs.treasury + coin } } };
  }
  if (r.reputation) s = changeReputation(s, f, r.reputation);
  if (r.standing) s = changeStanding(s, f, r.standing, 'ambition');
  return s;
}

/** End of each turn: baselines for new realms, then every open step that now holds is done. */
export function resolveAmbitions(
  world: World,
  sIn: GameState,
): { state: GameState; events: AmbitionEvent[] } {
  if (!stableIds(world.ambitions).length) return { state: sIn, events: [] };
  let s = sIn;
  const events: AmbitionEvent[] = [];
  const h = history(s);
  let baseline = h.baseline;
  let steps = h.steps;
  for (const f of sortedIds(s.factions)) {
    if (f === 'independent' || !settlementsOf(s.settlements, f).length) continue;
    if (!baseline[f]) {
      if (baseline === h.baseline) baseline = { ...baseline };
      baseline[f] = {
        settlements: settlementsOf(s.settlements, f).length,
        income: s.factions[f]!.lastIncome,
      };
    }
    for (const a of ambitionsOf(world, s, f)) {
      if (!ambitionOpen(world, s, a)) continue;
      let done = steps[f]?.[a.id] ?? 0;
      const before = done;
      // Several steps can be done in one turn if their needs already hold.
      while (done < a.steps.length && a.steps[done]!.needs.every((n) => needHolds(world, s, f, n)))
        done++;
      if (done === before) continue;
      if (steps === h.steps) steps = { ...steps };
      steps[f] = { ...(steps[f] ?? {}), [a.id]: done };
      for (let i = before; i < done; i++)
        events.push({ type: 'AmbitionStep', faction: f, ambition: a.id, step: i });
      if (done === a.steps.length) {
        s = pay(world, s, f, a);
        events.push({ type: 'AmbitionDone', faction: f, ambition: a.id });
      }
    }
  }
  if (baseline !== h.baseline || steps !== h.steps) s = { ...s, ambitions: { baseline, steps } };
  return { state: s, events };
}

/**
 * Phase 19: where a monument took the place of a realm's landmark, one new stage of it counts as
 * the landmark for the realm's ambitions (0 or 1).
 */
function raisedInstead(world: World, s: GameState, f: string, chain: string): number {
  if (!world.retiredLandmarks.has(chain)) return 0;
  const m = world.monuments.find((x) => x.replaces === chain);
  const st = m && s.settlements[m.settlement];
  if (!m || !st || st.owner !== f) return 0;
  return monumentStage(st) > (m.standing ? 1 : 0) ? 1 : 0;
}
