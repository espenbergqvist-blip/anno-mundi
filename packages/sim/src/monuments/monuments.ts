/**
 * Phase 19, Wonders of the World: one great building in each of 150 towns. A monument is raised in
 * three paid stages on a track of its own, beside the town's ordinary building. It is never lost:
 * a sack damages it, and it can be repaired. Its effects belong to whoever holds the town.
 */
import { z } from 'zod';
import { dateOfTurn, turnsForYears } from '../calendar.ts';
import { cultureKinship } from '../culture.ts';
import type { Monument, MonumentEffectKind } from '../data/schemas.ts';
import { buildingLevelCost } from '../economy/eligibility.ts';
import { majorityReligion } from '../economy/formulas.ts';
import type { MonumentState, SettlementState } from '../economy/state.ts';
import { stepsFrom, type World } from '../economy/world.ts';
import { buildingEffects, settlementsOf } from '../indexes.ts';
import { religionOf } from '../religion/realmReligion.ts';
import type { GameState } from '../state.ts';
import { replacedSome, sameNumbers, sortedIds } from '../util/sortedIds.ts';
import { derivedCache, remembered, verifyingCaches } from '../util/verify.ts';
import { EFFECTS_BY_RANK, LENT_KINDS, STEP_KINDS, rankIndex } from './rules.ts';

const Id = z.string().min(1);
/** Starts the next stage or a repair, or takes back an order given this turn. */
export const WorkOnMonumentSchema = z
  .object({
    type: z.literal('WorkOnMonument'),
    factionId: Id,
    settlementId: Id,
    action: z.enum(['build', 'repair', 'undo']),
  })
  .strict();
export type WorkOnMonument = z.infer<typeof WorkOnMonumentSchema>;

export type MonumentEvent =
  | { type: 'MonumentBegun'; monument: string; settlementId: string; owner: string; stage: number }
  | { type: 'MonumentStage'; monument: string; settlementId: string; owner: string; stage: number }
  | { type: 'MonumentRepaired'; monument: string; settlementId: string; owner: string }
  /** A town with a monument changed hands; `damaged`: it was harmed when the town was sacked. */
  | {
      type: 'MonumentTaken';
      monument: string;
      settlementId: string;
      from: string;
      to: string;
      damaged: boolean;
    };

type Settlements = Readonly<Record<string, SettlementState>>;

/** Finished stages (0 when nothing stands). */
export const monumentStage = (st: SettlementState | undefined): number => st?.monument?.stage ?? 0;

/** What a town's monument is at the start of a game (or of an old save): old ones already stand. */
export function startingMonument(world: World, settlementId: string): MonumentState | undefined {
  return world.monumentAt[settlementId]?.standing ? { stage: 1 } : undefined;
}

/** The whole price of a monument: the same all game long. */
export function monumentCost(world: World, m: Monument): number {
  const r = world.monumentRules;
  if (!r) return 0;
  const full = r.cost[rankIndex(m.rank)] ?? 0;
  if (m.rank !== 'local') return full;
  const tier = world.settlements[m.settlement]?.tier ?? 1;
  return Math.trunc((full * (r.sizePct[Math.min(tier, r.sizePct.length) - 1] ?? 100)) / 100);
}

/** The price of one stage (1 foundations, 2 main work, 3 completion). */
export function stageCost(world: World, m: Monument, stage: number): number {
  const pct = world.monumentRules?.stageCostPct[stage - 1] ?? 0;
  return Math.trunc((monumentCost(world, m) * pct) / 100);
}

/** The price of repairing it: a share of what its finished stages cost. */
export function repairCost(world: World, m: Monument, stage: number): number {
  let done = 0;
  for (let i = 1; i <= stage; i++) done += stageCost(world, m, i);
  return Math.trunc((done * (world.monumentRules?.repairCostPct ?? 0)) / 100);
}

/** The first year a monument may be begun (null: at any time, it stands already). */
export function monumentFromYear(world: World, m: Monument): number | null {
  if (m.standing) return null;
  // Where only the finishing year is known, work is taken to have lasted some twenty years.
  const begun = m.begun ?? (m.finished ?? 1000) - 20;
  return begun - (world.monumentRules?.earlyYears ?? 0);
}

/** What is left of the price of the old landmark of the same building, if the realm built it. */
export function landmarkCredit(world: World, settlements: Settlements, m: Monument, owner: string) {
  const chain = m.replaces;
  const pct = world.monumentRules?.landmarkCreditPct ?? 0;
  if (!chain || !world.buildings[chain]) return 0;
  let level = 0;
  for (const id of settlementsOf(settlements, owner))
    level = Math.max(level, settlements[id]!.buildings[chain] ?? 0);
  let paid = 0;
  for (let l = 1; l <= level; l++) paid += buildingLevelCost(world, chain, l);
  const used = settlements[m.settlement]?.monument?.credited ?? 0;
  return Math.max(0, Math.trunc((paid * pct) / 100) - used);
}

export type MonumentBlock =
  | 'none' // no monument belongs to this town
  | 'finished'
  | 'working' // a stage or a repair is under way
  | 'damaged' // repair it first
  | 'whole' // nothing to repair
  | 'siege'
  | 'riot'
  | 'year'
  | 'tech'
  | 'fit'; // neither the faith nor the culture of the realm or the town fits

export type MonumentCheck =
  | {
      ok: true;
      action: 'build' | 'repair';
      stage: number;
      cost: number;
      credit: number;
      turns: number;
    }
  | { ok: false; reason: MonumentBlock; stage: number; cost: number };

/** Whether the realm's or the town's faith or culture fits a monument. */
export function monumentFits(
  world: World,
  state: Pick<GameState, 'factions' | 'settlements'>,
  m: Monument,
): boolean {
  if (m.faiths.length === 0) return true;
  const st = state.settlements[m.settlement];
  if (!st) return false;
  const crown = religionOf(world, state, st.owner);
  if (crown && m.faiths.includes(crown)) return true;
  if (m.faiths.includes(majorityReligion(st.religion))) return true;
  const own = world.factions[st.owner]?.culture;
  const town = world.settlements[m.settlement]?.culture;
  return !!own && !!town && cultureKinship(world, own, town) > 0;
}

/** What the holder of a town may do with its monument now, or what is missing. */
export function checkMonument(
  world: World,
  state: GameState,
  settlementId: string,
  action: 'build' | 'repair',
): MonumentCheck {
  const m = world.monumentAt[settlementId];
  const st = state.settlements[settlementId];
  const r = world.monumentRules;
  if (!m || !st || !r) return { ok: false, reason: 'none', stage: 0, cost: 0 };
  const now = st.monument?.stage ?? 0;
  const pacing = state.meta.pacing;
  const works = st.monument?.works;
  const underWay = !!works && works.by === st.owner;
  if (action === 'repair') {
    const cost = repairCost(world, m, now);
    const fail = (reason: MonumentBlock): MonumentCheck => ({
      ok: false,
      reason,
      stage: now,
      cost,
    });
    if (!st.monument?.damaged) return fail('whole');
    if (underWay) return fail('working');
    if (st.siege) return fail('siege');
    if (st.rioting) return fail('riot');
    const turns = Math.max(1, turnsForYears(r.repairYears[rankIndex(m.rank)] ?? 1, pacing));
    return { ok: true, action, stage: now, cost, credit: 0, turns };
  }
  const stage = Math.min(3, now + 1);
  const full = stageCost(world, m, stage);
  const credit = Math.min(full, landmarkCredit(world, state.settlements, m, st.owner));
  const cost = full - credit;
  const fail = (reason: MonumentBlock): MonumentCheck => ({ ok: false, reason, stage, cost });
  if (now >= 3) return fail(st.monument?.damaged ? 'damaged' : 'finished');
  if (st.monument?.damaged) return fail('damaged');
  if (underWay) return fail('working');
  const from = monumentFromYear(world, m);
  if (from !== null && dateOfTurn(state.meta.turn, pacing, state.meta.startYear).year < from)
    return fail('year');
  if (m.requiresTech && !(state.factions[st.owner]?.techs ?? []).includes(m.requiresTech))
    return fail('tech');
  if (!monumentFits(world, state, m)) return fail('fit');
  if (st.siege) return fail('siege');
  if (st.rioting) return fail('riot');
  const turns = Math.max(1, turnsForYears(r.stageYears[m.rank][stage - 1] ?? 1, pacing));
  return { ok: true, action, stage, cost, credit, turns };
}

/** Null when the order may be given, otherwise the reason. */
export function monumentProblem(
  world: World,
  state: GameState,
  cmd: WorkOnMonument,
): string | null {
  if (cmd.action === 'undo') {
    const w = state.settlements[cmd.settlementId]?.monument?.works;
    if (!w || w.by !== cmd.factionId) return 'no work is under way';
    return w.since === state.meta.turn ? null : 'the work has begun';
  }
  const c = checkMonument(world, state, cmd.settlementId, cmd.action);
  if (!c.ok) return `monument: ${c.reason}`;
  return (state.factions[cmd.factionId]?.treasury ?? 0) >= c.cost ? null : 'not enough coin';
}

/** The town after a (valid) order, and what it does to the treasury. */
export function orderMonument(
  world: World,
  state: GameState,
  cmd: WorkOnMonument,
): { settlement: SettlementState; coin: number } {
  const st = state.settlements[cmd.settlementId]!;
  const now: MonumentState = st.monument ?? { stage: 0 };
  if (cmd.action === 'undo') {
    const { works, ...rest } = now;
    const credited = (rest.credited ?? 0) - (works?.credit ?? 0);
    const monument: MonumentState = { ...rest };
    if (credited > 0) monument.credited = credited;
    else delete monument.credited;
    const settlement: SettlementState = { ...st, monument };
    // An order taken back leaves a town where nothing stands as it was.
    if (monument.stage === 0) delete settlement.monument;
    return { settlement, coin: works?.cost ?? 0 };
  }
  const c = checkMonument(world, state, cmd.settlementId, cmd.action);
  if (!c.ok) throw new Error(c.reason);
  const credited = (now.credited ?? 0) + c.credit;
  return {
    settlement: {
      ...st,
      monument: {
        ...now,
        ...(credited > 0 ? { credited } : {}),
        works: {
          kind: c.action,
          by: cmd.factionId,
          turnsLeft: c.turns,
          total: c.turns,
          cost: c.cost,
          ...(c.credit > 0 ? { credit: c.credit } : {}),
          since: state.meta.turn,
        },
      },
    },
    coin: -c.cost,
  };
}

/** One turn of work on every monument. `settlements` is the turn's own working copy. */
export function advanceMonuments(
  world: World,
  settlements: Record<string, SettlementState>,
  turn: number,
): MonumentEvent[] {
  const events: MonumentEvent[] = [];
  for (const m of world.monuments) {
    const st = settlements[m.settlement];
    const works = st?.monument?.works;
    if (!st?.monument || !works) continue;
    const { works: _drop, ...rest } = st.monument;
    void _drop;
    // The town changed hands: the work under way is lost, every finished stage stays.
    if (works.by !== st.owner) {
      if (rest.stage > 0) st.monument = rest;
      else delete st.monument;
      continue;
    }
    const at = { monument: m.id, settlementId: m.settlement, owner: st.owner };
    if (works.kind === 'build' && works.since === turn)
      events.push({ type: 'MonumentBegun', ...at, stage: rest.stage + 1 });
    // A siege or a riot stops the work until it ends.
    if (st.siege || st.rioting) continue;
    if (works.turnsLeft > 1) {
      st.monument = { ...st.monument, works: { ...works, turnsLeft: works.turnsLeft - 1 } };
      continue;
    }
    if (works.kind === 'repair') {
      const { damaged: _whole, ...sound } = rest;
      void _whole;
      st.monument = sound;
      events.push({ type: 'MonumentRepaired', ...at });
    } else {
      const stage = Math.min(3, rest.stage + 1) as 1 | 2 | 3;
      st.monument = { ...rest, stage };
      events.push({ type: 'MonumentStage', ...at, stage });
    }
  }
  return events;
}

/** The monument of a town that has just been taken: work is lost; a sack damages what stands. */
export function takenMonument(st: SettlementState, sacked: boolean): MonumentState | undefined {
  if (!st.monument) return undefined;
  const { works: _lost, ...rest } = st.monument;
  void _lost;
  if (rest.stage === 0) return undefined;
  return sacked ? { ...rest, damaged: true } : rest;
}

/** Coin a year to keep up a town's monument. */
export function monumentUpkeepYear(world: World, settlementId: string, st: SettlementState) {
  const m = world.monumentAt[settlementId];
  const r = world.monumentRules;
  const stage = monumentStage(st);
  if (!m || !r || stage === 0 || st.monument?.damaged) return 0;
  return Math.trunc(
    ((r.upkeep[rankIndex(m.rank)] ?? 0) * (r.stageEffectPct[stage - 1] ?? 0)) / 100,
  );
}

export interface MonumentEffect {
  kind: MonumentEffectKind;
  /** In its own town (or, for effects counted once, for the realm). */
  home: number;
  /** In each other town it reaches. */
  far: number;
  main: boolean;
}

/** What a monument does at a stage, before the holder's faith is asked about. */
export function monumentEffects(world: World, m: Monument, stage: number): MonumentEffect[] {
  const r = world.monumentRules;
  if (!r || stage <= 0) return [];
  const rank = rankIndex(m.rank);
  const pct = r.stageEffectPct[stage - 1] ?? 0;
  const out: MonumentEffect[] = [];
  const add = (kind: MonumentEffectKind, main: boolean) => {
    const step = STEP_KINDS.has(kind);
    const once = EFFECTS_BY_RANK.includes(kind);
    const table = r.effects[kind];
    const full = (v: number, atHome: boolean) => {
      if (main || v === 0) return v;
      if (step) return atHome ? Math.max(1, Math.trunc((v * r.minorPct + 50) / 100)) : 0;
      return Math.trunc((v * r.minorPct) / 100);
    };
    const part = (v: number) => Math.trunc((v * pct + (step ? 50 : 0)) / 100);
    const home = once ? (r.byRank[kind]?.[rank] ?? 0) : (table?.[0] ?? 0);
    const far = once ? 0 : (table?.[rank + 1] ?? 0);
    out.push({ kind, home: part(full(home, true)), far: part(full(far, false)), main });
  };
  add(m.effects.main, true);
  if (m.effects.minor) add(m.effects.minor, false);
  return out;
}

const NO_TOWNS: readonly string[] = Object.freeze([]);

/** The towns a monument's holder has (shared and frozen; none for an independent town). */
function holderTowns(settlements: Settlements, m: Monument): readonly string[] {
  const owner = settlements[m.settlement]?.owner;
  return !owner || owner === 'independent' ? NO_TOWNS : settlementsOf(settlements, owner);
}

/** The other towns of the holder a monument reaches, in id order. */
export function monumentReach(world: World, settlements: Settlements, m: Monument): string[] {
  const towns = holderTowns(settlements, m).filter((id) => id !== m.settlement);
  if (m.rank === 'realm') return towns;
  const steps = world.monumentRules?.reachSteps[rankIndex(m.rank)] ?? 0;
  const from = stepsFrom(world, m.settlement);
  return towns.filter((id) => (from?.get(id) ?? Infinity) <= steps);
}

/** Whether an effect works for the present holder: the religious part rests under another faith. */
export function effectRests(
  world: World,
  state: Pick<GameState, 'factions' | 'settlements'>,
  m: Monument,
  kind: MonumentEffectKind,
): boolean {
  if (kind !== 'conversionBp') return false;
  const owner = state.settlements[m.settlement]?.owner ?? '';
  const faith = religionOf(world, state, owner);
  return !faith || !m.faiths.includes(faith);
}

export interface MonumentShare {
  settlement: string;
  monument: string;
  kind: MonumentEffectKind;
  value: number;
}

/** What one working monument gives, with everything that was worked out from. */
interface Given {
  held: readonly string[];
  stage: number;
  rests: boolean;
  shares: readonly Readonly<MonumentShare>[];
}
const given = new WeakMap<World, Map<string, Given>>();

/**
 * What a monument at a stage gives to its own town and to every town it reaches (walls, ports and
 * roads too, although only a town that has some is lent more: see `monumentShares`). Speed pass 5:
 * remembered until the holder's towns change, or its stage, or whether its religious part rests.
 * The list of a realm's towns stays the same one until one of them changes hands; so when a town is
 * captured, only the monuments of its old and its new holder are worked out again.
 */
function sharesOf(
  world: World,
  state: Pick<GameState, 'factions' | 'settlements'>,
  m: Monument,
  stage: number,
): readonly Readonly<MonumentShare>[] {
  const held = holderTowns(state.settlements, m);
  const rests = effectRests(world, state, m, 'conversionBp');
  let byMonument = given.get(world);
  if (!byMonument) given.set(world, (byMonument = new Map()));
  const last = byMonument.get(m.id);
  const known = last && last.held === held && last.stage === stage && last.rests === rests;
  if (known && !verifyingCaches()) return last.shares;
  const shares: MonumentShare[] = [];
  const give = (settlement: string, kind: MonumentEffectKind, value: number) =>
    shares.push(Object.freeze({ settlement, monument: m.id, kind, value }));
  for (const e of monumentEffects(world, m, stage)) {
    if (effectRests(world, state, m, e.kind)) continue;
    if (e.home > 0) give(m.settlement, e.kind, e.home);
    if (e.far > 0)
      for (const id of monumentReach(world, state.settlements, m)) give(id, e.kind, e.far);
  }
  if (known) {
    if (JSON.stringify(last.shares) !== JSON.stringify(shares))
      throw new Error('shares of a monument: they depend on more than they are remembered by');
    return last.shares;
  }
  byMonument.set(m.id, { held, stage, rests, shares });
  return shares;
}

/** Every share of every working monument, town by town, before the ceiling. */
export function monumentShares(
  world: World,
  state: Pick<GameState, 'factions' | 'settlements'>,
): Readonly<MonumentShare>[] {
  const out: Readonly<MonumentShare>[] = [];
  for (const m of world.monuments) {
    const st = state.settlements[m.settlement];
    const stage = monumentStage(st);
    if (!st || stage === 0 || st.monument?.damaged) continue;
    for (const x of sharesOf(world, state, m, stage)) {
      // Walls, ports and roads are lent only to towns that have their own, asked each time.
      if (
        LENT_KINDS.has(x.kind) &&
        x.settlement !== m.settlement &&
        !buildingEffects(world, state.settlements[x.settlement]!.buildings).get(x.kind)
      )
        continue;
      out.push(x);
    }
  }
  return out;
}

/** The most all monuments together may add of one kind in one town. */
export function monumentCap(world: World, kind: MonumentEffectKind): number {
  const r = world.monumentRules;
  if (!r) return 0;
  const most = r.effects[kind]?.[0] ?? Math.max(0, ...(r.byRank[kind] ?? []));
  return Math.trunc((most * r.capPct) / 100);
}

/**
 * Keeps each town's share of the monuments' effects on the town itself (read by `effect`). Called at
 * the end of each turn and whenever a town with a monument changes hands.
 */
export function refreshMonuments(world: World, state: GameState): GameState {
  if (!world.monuments.length) return state;
  const sums = new Map<string, Record<string, number>>();
  for (const s of monumentShares(world, state)) {
    let row = sums.get(s.settlement);
    if (!row) sums.set(s.settlement, (row = {}));
    row[s.kind] = Math.min(monumentCap(world, s.kind), (row[s.kind] ?? 0) + s.value);
  }
  let settlements: Record<string, SettlementState> | null = null;
  const changed: string[] = [];
  for (const id of world.settlementIds) {
    const st = state.settlements[id];
    if (!st) continue;
    const row = sums.get(id);
    const old = st.wonderBonus;
    if (!row && !old) continue;
    if (row && old && sameNumbers(row, old)) continue;
    settlements ??= { ...state.settlements };
    changed.push(id);
    const { wonderBonus: _old, ...rest } = st;
    void _old;
    settlements[id] = row
      ? { ...rest, wonderBonus: Object.fromEntries(sortedIds(row).map((k) => [k, row[k]!])) }
      : rest;
  }
  return settlements
    ? { ...state, settlements: replacedSome(settlements, state.settlements, changed) }
    : state;
}

const prestige = derivedCache<object, Map<string, number>>();

/** The goodwill a realm's monuments win it among the others (attitude points). */
export function monumentPrestige(world: World, settlements: Settlements, faction: string): number {
  const cap = world.monumentRules?.prestigeCap;
  if (!cap) return 0;
  const all = remembered(
    prestige,
    settlements,
    () => {
      const out = new Map<string, number>();
      for (const m of world.monuments) {
        const st = settlements[m.settlement];
        const v = st?.wonderBonus?.['prestige'] ?? 0;
        if (st && v > 0) out.set(st.owner, (out.get(st.owner) ?? 0) + v);
      }
      return out;
    },
    (a, b) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v),
    'monument prestige',
  );
  return Math.min(cap, all.get(faction) ?? 0);
}
