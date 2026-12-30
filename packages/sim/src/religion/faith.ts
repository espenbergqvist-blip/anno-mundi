/**
 * Phase 18b: religious life (docs/PHASE18_PROMPT.md, R1–R7). Living heads of faiths, faiths
 * without a head, holy sites, pilgrimage, religious figures and orders, and what a ruler can ask
 * of them. A ruler's standing (−100 … +100, `FactionState.standing`) is the one measure: with the
 * head of the faith where there is one, otherwise with the faith's own institutions.
 *
 * Everything is integers, sorted ids and the seeded generator. Pilgrims are worked out per route
 * once a year, never as units on the map.
 */
import { z } from 'zod';
import { convert } from '../agents/agents.ts';
import { dateOfTurn, perTurnToYearly, turnsForYears } from '../calendar.ts';
import { changeTrait, effectiveAttrs } from '../characters/traits.ts';
import { inCulture, namesOf } from '../culture.ts';
import type { FaithForm, HolySite, ReligiousAuthority, ReligiousOrder } from '../data/schemas.ts';
import { isHuman } from '../diplomacy/deals.ts';
import { remember } from '../diplomacy/memory.ts';
import { changeReputation, withRelation } from '../diplomacy/relations.ts';
import { capitalOf, majorityReligion } from '../economy/formulas.ts';
import type { FactionState, SettlementState } from '../economy/state.ts';
import type { World } from '../economy/world.ts';
import { postsOf, settlementsOf, withPeople } from '../indexes.ts';
import { endWar, warKeyOf } from '../military/war.ts';
import { deriveRng, nextInt, rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { replacedSome, sameKeysAs, sortedIds, stableIds } from '../util/sortedIds.ts';
import { runSteps, type Steps } from '../util/steps.ts';
import {
  ACCESS,
  EMPTY_FAITH,
  FAITH_POLICIES,
  FIGURE_ANSWERS,
  FIGURE_KINDS,
  NEW_REALM_FAITH,
  TEMPERS,
  type FaithFigure,
  type FaithLeader,
  type FaithState,
  type RealmFaith,
  type SiteAccess,
} from './faithState.ts';
import { calmBpOf } from './faithRules.ts';
import { faithsUnderPolicy, rulingOrder, startRulings, upheavalBp } from './rulings.ts';
import { religionOf } from './realmReligion.ts';

const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
export const faithOf = (s: GameState): FaithState => s.faith ?? EMPTY_FAITH;
export const realmFaith = (s: GameState, f: string): RealmFaith =>
  faithOf(s).realms[f] ?? NEW_REALM_FAITH;

export function withRealm(s: GameState, f: string, change: Partial<RealmFaith>): GameState {
  const faith = faithOf(s);
  return {
    ...s,
    faith: { ...faith, realms: { ...faith.realms, [f]: { ...realmFaith(s, f), ...change } } },
  };
}

/** How many reasons for standing a realm remembers. */
const CAUSES_KEPT = 8;

/** Changes a realm's standing and remembers why. */
export function shiftStanding(s: GameState, f: string, delta: number, kind: string): GameState {
  const fs = s.factions[f];
  if (!fs || delta === 0) return s;
  const next = Math.max(-100, Math.min(100, (fs.standing ?? 0) + delta));
  const moved = {
    ...s,
    factions: sameKeysAs({ ...s.factions, [f]: { ...fs, standing: next } }, s.factions),
  };
  const causes = [...realmFaith(s, f).causes, { kind, amount: delta, turn: s.meta.turn }];
  return withRealm(moved, f, { causes: causes.slice(-CAUSES_KEPT) });
}

// ---- Who leads whom ----

export function formOf(world: World, religion: string): FaithForm | null {
  return world.faithForms.find((x) => x.religion === religion) ?? null;
}

export const follows = (world: World, s: GameState, a: ReligiousAuthority, f: string): boolean => {
  const fd = world.factions[f];
  if (!fd || religionOf(world, s, f) !== a.religion) return false;
  return !a.cultures || a.cultures.some((c) => inCulture(world, fd.culture, c));
};

/** The office a realm looks to, while it has a living holder. */
export function leaderOf(
  world: World,
  s: GameState,
  f: string,
): { office: ReligiousAuthority; leader: FaithLeader } | null {
  for (const office of world.authorities) {
    const holder = faithOf(s).leaders[office.id];
    if (!holder || !follows(world, s, office, f)) continue;
    // Phase 18d (R10): a realm may hold another claimant to be the true leader.
    const claim = realmFaith(s, f).recognises;
    const rival = claim ? faithOf(s).rivals[office.id]?.find((x) => x.id === claim) : undefined;
    return { office, leader: rival?.leader ?? holder };
  }
  return null;
}

/** Holy sites that exist this year. */
export function sitesNow(world: World, year: number): readonly HolySite[] {
  return world.holySites.filter((x) => x.fromYear === null || x.fromYear <= year);
}
export function sitesAt(world: World, settlement: string, year: number): HolySite[] {
  return sitesNow(world, year).filter((x) => x.settlement === settlement);
}

// ---- Start of a game, and old saves ----

function yearLeader(
  world: World,
  s: GameState,
  office: ReligiousAuthority,
  year: number,
): FaithLeader | null {
  if (office.fromYear != null && office.fromYear > year) return null;
  if (office.holder) {
    const court = s.courts[office.holder];
    const ruler = court?.ruler ? s.characters[court.ruler] : undefined;
    if (!ruler || settlementsOf(s.settlements, office.holder).length === 0) return null;
    return {
      name: ruler.name,
      birthYear: ruler.birthYear,
      sinceYear: year,
      temper: temperOf(world, s, ruler.id),
      piety: effectiveAttrs(world, ruler).piety,
      seat: seatFor(s, office),
      status: 'free',
      nth: 0,
      favours: null,
      ruler: ruler.id,
    };
  }
  const first = office.first;
  if (!first || !s.settlements[office.seat]) return null;
  return {
    name: first.name,
    birthYear: first.birthYear,
    sinceYear: Math.min(year, first.sinceYear),
    temper: first.temper,
    piety: first.piety,
    seat: office.seat,
    status: heldByFaith(world, s, office.seat, office.religion) ? 'free' : 'captive',
    nth: 0,
    favours: null,
    ruler: null,
  };
}

export const heldByFaith = (
  world: World,
  s: GameState,
  town: string,
  religion: string,
): boolean => {
  const st = s.settlements[town];
  if (!st) return false;
  return (religionOf(world, s, st.owner) ?? majorityReligion(st.religion)) === religion;
};

const seatFor = (s: GameState, office: ReligiousAuthority): string =>
  s.settlements[office.seat]?.owner === office.holder
    ? office.seat
    : (settlementsOf(s.settlements, office.holder!)[0] ?? office.seat);

/** A ruler's temper as a religious leader, from the strongest side of the character. */
function temperOf(world: World, s: GameState, id: string): FaithLeader['temper'] {
  const c = s.characters[id]!;
  const a = effectiveAttrs(world, c);
  if (a.command >= a.administration && a.command >= a.influence) return 'zealous';
  if (a.administration >= a.influence) return 'scholarly';
  return a.piety >= 6 ? 'gentle' : 'worldly';
}

/** Religious life at the start of a game, and for a save made before it existed. */
export function startFaith(world: World, s: GameState): GameState {
  const year = yearOf(s);
  const leaders: Record<string, FaithLeader> = {};
  for (const office of world.authorities) {
    const l = yearLeader(world, s, office, year);
    if (l) leaders[office.id] = l;
  }
  const factions = { ...s.factions };
  for (const f of sortedIds(factions))
    if (world.factions[f] && factions[f]!.standing === undefined)
      factions[f] = { ...factions[f]!, standing: 0 };
  const next = startRulings(world, { ...s, factions, faith: { ...EMPTY_FAITH, leaders } });
  return refreshFaith(world, yearlyPilgrims(world, next));
}

// ---- Standing ----

/** This year's reasons for a realm's standing to move (for the rules and the Religion window). */
export function standingParts(
  world: World,
  s: GameState,
  f: string,
): { kind: string; value: number }[] {
  const r = world.religion;
  const q = world.faith;
  const fd = world.factions[f];
  const faith = religionOf(world, s, f);
  const now = s.factions[f]?.standing ?? 0;
  const rf = realmFaith(s, f);
  const parts: { kind: string; value: number }[] = [];
  const add = (kind: string, value: number) => {
    if (value !== 0) parts.push({ kind, value });
  };
  const rid = s.courts[f]?.ruler;
  const ruler = rid ? s.characters[rid] : undefined;
  add('piety', ((ruler ? effectiveAttrs(world, ruler).piety : 5) - 5) * r.standingPerPiety);
  let worship = 0;
  let held = 0;
  let harmed = 0;
  const towns = settlementsOf(s.settlements, f);
  for (const id of towns) {
    const st = s.settlements[id]!;
    for (const chain of sortedIds(st.buildings))
      if (world.buildings[chain]?.requiresReligion === faith) worship += st.buildings[chain]!;
  }
  for (const site of sitesNow(world, yearOf(s))) {
    if (s.settlements[site.settlement]?.owner !== f) continue;
    if (!fd || !site.faiths.includes(religionOf(world, s, f)!)) continue;
    if ((faithOf(s).damage[site.id] ?? 0) > 0) harmed++;
    else held += site.rank;
  }
  add('worship', Math.min(5, Math.trunc(worship / 2)));
  add('sites', Math.min(q.siteStandingCap, held));
  add('sitesHarmed', -harmed * q.damagedSitePenalty);
  add('orders', Math.min(q.maxOrders, rf.orders.length) * q.orderStanding);
  add('bishops', rf.bishops ? -q.bishopsStanding : 0);
  let figures = 0;
  for (const x of faithOf(s).figures)
    if (s.settlements[x.place]?.owner === f && x.faith === faith) {
      if (x.stance === 'host') figures++;
      if (x.kind === 'reformer' && x.stance === 'support') figures++;
    }
  add('figures', figures);
  // Phase 18d: the clergy watch how other faiths are treated.
  let policy = 0;
  for (const x of sortedIds(rf.policies))
    policy += q.policyStanding[FAITH_POLICIES.indexOf(rf.policies[x]!)] ?? 0;
  add('policy', Math.max(-3, Math.min(3, policy)));
  const fade = Math.max(r.standingDecay, Math.trunc((Math.abs(now) * q.standingDecayPct) / 100));
  add('fading', now > 0 ? -Math.min(now, fade) : Math.min(-now, fade));
  return parts;
}

/** A year of standing for every realm. */
export function yearlyStanding(world: World, s: GameState): GameState {
  return runSteps(yearlyStandingSteps(world, s));
}

/** `yearlyStanding` in pieces (speed pass 4): a pause is possible after every ten realms. */
export function* yearlyStandingSteps(world: World, s: GameState): Steps<GameState> {
  const factions = { ...s.factions };
  let n = 0;
  for (const f of stableIds(s.factions)) {
    if (++n % 10 === 0) yield;
    if (!world.factions[f] || settlementsOf(s.settlements, f).length === 0) continue;
    const sum = standingParts(world, s, f).reduce((t, p) => t + p.value, 0);
    const next = Math.max(-100, Math.min(100, (factions[f]!.standing ?? 0) + sum));
    factions[f] = { ...factions[f]!, standing: next };
  }
  return { ...s, factions };
}

// ---- Pilgrims (R5) ----

export interface PilgrimRoute {
  site: string;
  faith: string;
  /** The realm the pilgrims come from, and its capital. */
  realm: string;
  from: string;
  /** Pilgrims' coin a year; 0 when the road is shut. */
  coin: number;
  shut: 'war' | 'closed' | null;
}

/** Towns per faith (by the majority of their people) and owner. */
function faithfulTowns(s: GameState): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const id of stableIds(s.settlements)) {
    const st = s.settlements[id]!;
    if (st.dormant) continue;
    const faith = majorityReligion(st.religion);
    let m = out.get(faith);
    if (!m) out.set(faith, (m = new Map<string, number>()));
    m.set(st.owner, (m.get(st.owner) ?? 0) + 1);
  }
  return out;
}

function tilesApart(world: World, a: string, b: string): number {
  const ta = world.settlementTile[a];
  const tb = world.settlementTile[b];
  const cols = world.map?.cols ?? 0;
  if (ta === undefined || tb === undefined || !cols) return 0;
  const dc = Math.abs((ta % cols) - (tb % cols));
  return Math.max(Math.min(dc, cols - dc), Math.abs(Math.trunc(ta / cols) - Math.trunc(tb / cols)));
}

/** Every pilgrim road to a holy site this year: who comes, what it brings, and what shuts it. */
export function pilgrimRoutes(world: World, s: GameState, only?: string): PilgrimRoute[] {
  const q = world.faith;
  const towns = faithfulTowns(s);
  const out: PilgrimRoute[] = [];
  for (const site of sitesNow(world, yearOf(s))) {
    if (only && site.id !== only) continue;
    const holder = s.settlements[site.settlement]?.owner;
    if (!holder) continue;
    const holderFaith = religionOf(world, s, holder) ?? null;
    const policy = realmFaith(s, holder);
    const whole = 100 - (faithOf(s).damage[site.id] ?? 0);
    const reach = q.pilgrimReach[site.rank - 1] ?? 100;
    const escort = policy.escortUntil > s.meta.turn ? 100 + q.escortPct : 100;
    for (const faith of site.faiths) {
      const from = towns.get(faith);
      if (!from) continue;
      for (const realm of [...from.keys()].sort()) {
        if (realm === 'independent') continue;
        const capital = capitalOf(world, s.factions, realm);
        if (!capital) continue;
        const far = tilesApart(world, capital, site.settlement);
        let coin = Math.trunc((from.get(realm)! * q.pilgrimCoinPerTown * reach) / (reach + far));
        let shut: PilgrimRoute['shut'] = null;
        if (realm !== holder && s.wars.includes(warKeyOf(realm, holder))) shut = 'war';
        else if (holderFaith !== null && faith !== holderFaith) {
          if (policy.access === 'closed') shut = 'closed';
          else if (policy.access === 'taxed')
            coin = Math.trunc((coin * q.taxedPct[0]! * q.taxedPct[1]!) / 10000);
        }
        coin = shut ? 0 : Math.trunc((coin * whole * escort) / 10000);
        if (coin > 0 || shut) out.push({ site: site.id, faith, realm, from: capital, coin, shut });
      }
    }
  }
  return out;
}

/** Works out the year's pilgrims and keeps the result on each holy town. */
export function yearlyPilgrims(world: World, s: GameState): GameState {
  const year = yearOf(s);
  const coin = new Map<string, number>();
  for (const r of pilgrimRoutes(world, s)) coin.set(r.site, (coin.get(r.site) ?? 0) + r.coin);
  const byTown = new Map<string, number>();
  for (const site of sitesNow(world, year)) {
    const c = Math.min(world.faith.pilgrimCap[site.rank - 1] ?? 0, coin.get(site.id) ?? 0);
    if (c > 0) byTown.set(site.settlement, (byTown.get(site.settlement) ?? 0) + c);
  }
  for (const f of sortedIds(faithOf(s).realms)) {
    const at = faithOf(s).realms[f]!.relicAt;
    if (at && s.settlements[at]) byTown.set(at, (byTown.get(at) ?? 0) + world.faith.relicCoin);
  }
  const settlements = { ...s.settlements };
  let changed = false;
  for (const id of stableIds(s.settlements)) {
    const st = s.settlements[id]!;
    const want = byTown.get(id) ?? 0;
    if ((st.pilgrimCoin ?? 0) === want) continue;
    changed = true;
    const { pilgrimCoin: _old, ...rest } = st;
    void _old;
    settlements[id] = want > 0 ? { ...rest, pilgrimCoin: want } : rest;
  }
  return changed ? { ...s, settlements } : s;
}

/** Towns that pilgrims carry the plague to from `town` (its people's holy sites with open roads). */
export function pilgrimLinks(world: World, s: GameState, town: string): string[] {
  const st = s.settlements[town];
  if (!st) return [];
  const faith = majorityReligion(st.religion);
  return sitesNow(world, yearOf(s))
    .filter(
      (x) =>
        x.rank >= 2 &&
        x.settlement !== town &&
        x.faiths.includes(faith) &&
        (s.settlements[x.settlement]?.pilgrimCoin ?? 0) > 0,
    )
    .map((x) => x.settlement)
    .sort();
}

/** Pull towards a holy site's faith in its own town, while pilgrims come. */
export function pilgrimPull(
  world: World,
  s: GameState,
  town: string,
): { faith: string; bp: number }[] {
  if ((s.settlements[town]?.pilgrimCoin ?? 0) <= 0) return [];
  return sitesAt(world, town, yearOf(s)).flatMap((x) =>
    x.faiths.map((faith) => ({
      faith,
      bp: Math.trunc((x.rank * world.faith.pilgrimConversionBp) / x.faiths.length),
    })),
  );
}

// ---- What it does for towns and realms ----

const FIGURE_EFFECT: Record<FaithFigure['kind'], string> = {
  preacher: 'conversionBp',
  scholar: 'techDiffusionBp',
  mystic: 'orderBp',
  healer: 'healthBp',
  reformer: 'orderBp',
};

/** One figure's effect on the town he or she lives in. */
export function figureEffect(world: World, x: FaithFigure): { kind: string; value: number } {
  const base = world.faith.figureEffectBp[FIGURE_KINDS.indexOf(x.kind)] ?? 0;
  const value =
    x.stance === 'support' ? Math.trunc((base * world.faith.figureSupportPct) / 100) : base;
  if (x.kind === 'reformer')
    return { kind: 'orderBp', value: x.stance === 'support' || x.stance === 'host' ? 0 : -base };
  return { kind: FIGURE_EFFECT[x.kind], value };
}

/** Lasting effects of religious orders and of church lands, in every town of the realm. */
export function faithBonus(world: World, s: GameState, f: string): Record<string, number> {
  const out: Record<string, number> = {};
  const rf = s.faith?.realms[f];
  if (!rf) return out;
  for (const id of rf.orders)
    for (const e of world.religiousOrders.find((o) => o.id === id)?.effects ?? [])
      out[e.kind] = (out[e.kind] ?? 0) + e.value;
  if (rf.bishops) out['taxBp'] = (out['taxBp'] ?? 0) + world.faith.bishopsTaxBp;
  return out;
}

/** Effects of figures and of learned pilgrims on single towns (not order; see `refreshFaith`). */
export function townFaithBonus(world: World, s: GameState): Map<string, Record<string, number>> {
  const out = new Map<string, Record<string, number>>();
  const add = (town: string, kind: string, value: number) => {
    if (value === 0 || !s.settlements[town]) return;
    let m = out.get(town);
    if (!m) out.set(town, (m = {}));
    m[kind] = (m[kind] ?? 0) + value;
  };
  for (const x of faithOf(s).figures) {
    const e = figureEffect(world, x);
    // A preacher's pull goes to his own faith (see `faithPressure`), order to the town's order.
    if (e.kind !== 'orderBp' && e.kind !== 'conversionBp') add(x.place, e.kind, e.value);
  }
  for (const site of s.faith ? sitesNow(world, yearOf(s)) : [])
    if ((s.settlements[site.settlement]?.pilgrimCoin ?? 0) > 0)
      add(site.settlement, 'techDiffusionBp', site.rank * world.faith.pilgrimLearningBp);
  return out;
}

/** Order from blessings, censure and an absent ruler, the same in every town of the realm. */
export function realmFaithOrder(
  world: World,
  s: GameState,
  f: string,
): { kind: string; value: number }[] {
  const rf = s.faith?.realms[f];
  if (!rf) return [];
  const q = world.faith;
  const parts: { kind: string; value: number }[] = [];
  if (rf.blessedUntil > s.meta.turn) parts.push({ kind: 'blessed', value: q.blessedOrderBp });
  if (rf.censure > 0) parts.push({ kind: 'censure', value: -(q.censureOrderBp[rf.censure] ?? 0) });
  if (rf.journey) parts.push({ kind: 'away', value: -q.journeyOrderBp });
  const upheaval = upheavalBp(world, s, f);
  if (upheaval) parts.push({ kind: 'converted', value: upheaval });
  return parts;
}

/**
 * Caches the order each town and realm draws from religious life (read by `orderBreakdown`). Worked
 * out whole after every religious order, not only for the realm that gave it: towns change hands
 * and faith by other ways too, and later realms read these values in the same turn.
 */
export function refreshFaith(world: World, s: GameState): GameState {
  const q = world.faith;
  const town = new Map<string, number>();
  const add = (id: string, v: number) => {
    if (v !== 0) town.set(id, (town.get(id) ?? 0) + v);
  };
  for (const site of sitesNow(world, yearOf(s))) {
    const st = s.settlements[site.settlement];
    if (!st) continue;
    const ownerFaith = religionOf(world, s, st.owner) ?? majorityReligion(st.religion);
    if (!site.faiths.includes(ownerFaith)) continue;
    add(
      site.settlement,
      Math.trunc((site.rank * q.siteOrderBp * (100 - (faithOf(s).damage[site.id] ?? 0))) / 100),
    );
  }
  for (const x of faithOf(s).figures) {
    const e = figureEffect(world, x);
    if (e.kind === 'orderBp') add(x.place, e.value);
  }
  for (const f of sortedIds(faithOf(s).realms)) {
    const at = faithOf(s).realms[f]!.relicAt;
    if (at) add(at, q.relicOrderBp);
  }
  for (const id of sortedIds(faithOf(s).calm))
    if (s.settlements[id]) add(id, calmBpOf(q, faithOf(s).calm[id], s.meta.turn));
  // Phase 18d: movements, and the crown's policy towards other faiths.
  const ruled = new Set(faithOf(s).movements.flatMap((m) => sortedIds(m.towns)));
  for (const f of sortedIds(faithOf(s).realms))
    if (faithsUnderPolicy(faithOf(s).realms[f]!).length)
      for (const id of settlementsOf(s.settlements, f)) ruled.add(id);
  // (Speed pass 5: in the order of the towns' own list, which is sorted already.)
  for (const id of stableIds(s.settlements))
    if (ruled.has(id)) for (const p of rulingOrder(world, s, id)) add(id, p.value);
  // (Speed pass 4: the two registers are copied only when something in them really changes. Speed
  // pass 5: and the copy says which towns changed, so that who holds and governs what is known.)
  let settlements: Record<string, SettlementState> | null = null;
  const changed: string[] = [];
  for (const id of stableIds(s.settlements)) {
    const st = s.settlements[id]!;
    const want = town.get(id) ?? 0;
    if ((st.holyOrderBp ?? 0) === want) continue;
    settlements ??= { ...s.settlements };
    const { holyOrderBp: _old, ...rest } = st;
    void _old;
    settlements[id] = want !== 0 ? { ...rest, holyOrderBp: want } : rest;
    changed.push(id);
  }
  let factions: Record<string, FactionState> | null = null;
  for (const f of stableIds(s.factions)) {
    const want = realmFaithOrder(world, s, f).reduce((t, p) => t + p.value, 0);
    if ((s.factions[f]!.faithOrderBp ?? 0) === want) continue;
    factions ??= { ...s.factions };
    const { faithOrderBp: _old, ...rest } = s.factions[f]!;
    void _old;
    factions[f] = want !== 0 ? { ...rest, faithOrderBp: want } : rest;
  }
  return settlements || factions
    ? {
        ...s,
        settlements: settlements
          ? replacedSome(settlements, s.settlements, changed)
          : s.settlements,
        factions: factions ? sameKeysAs(factions, s.factions) : s.factions,
      }
    : s;
}

// ---- Events ----

export type FaithEvent =
  | { type: 'LeaderChosen'; office: string; name: string; from: string; favours: string | null }
  | { type: 'LeaderMoved'; office: string; status: FaithLeader['status']; seat: string }
  | { type: 'OfficeEnded'; office: string }
  | { type: 'Censured'; faction: string; office: string; level: number }
  | { type: 'CensureLifted'; faction: string; office: string }
  | {
      type: 'FigureAppeared';
      figureId: string;
      kind: FaithFigure['kind'];
      name: string;
      faith: string;
      settlementId: string;
      owner: string;
    }
  | { type: 'RulerReturned'; faction: string; site: string }
  | { type: 'RulerLostOnRoad'; faction: string; site: string }
  | {
      type: 'HolySiteTaken';
      site: string;
      from: string;
      to: string;
      settlementId: string;
      sacked: boolean;
    }
  | {
      type: 'FaithDone';
      faction: string;
      action: FaithActionKind;
      target: string | null;
      good: boolean;
    };

// ---- Holy sites lost and won (R4) ----

/** A holy town has changed hands: the faithful everywhere take note. */
export function siteTaken(
  world: World,
  s0: GameState,
  e: { settlementId: string; from: string; to: string; sacked: boolean },
): { state: GameState; events: FaithEvent[] } {
  let s = s0;
  const events: FaithEvent[] = [];
  const q = world.faith;
  const newFaith = religionOf(world, s, e.to);
  const oldFaith = religionOf(world, s, e.from);
  for (const site of sitesAt(world, e.settlementId, yearOf(s))) {
    const lost = !newFaith || !site.faiths.includes(newFaith);
    if (e.sacked) {
      const faith = faithOf(s);
      const was = faith.damage[site.id] ?? 0;
      s = {
        ...s,
        faith: {
          ...faith,
          damage: { ...faith.damage, [site.id]: Math.min(100, was + q.siteSackDamage) },
        },
      };
    }
    const [won = 0, gone = 0, sack = 0] = q.siteTakenStanding;
    if (oldFaith && site.faiths.includes(oldFaith))
      s = shiftStanding(s, e.from, -gone * site.rank, 'siteLost');
    if (!lost && oldFaith !== newFaith) s = shiftStanding(s, e.to, won * site.rank, 'siteWon');
    if (!lost && e.sacked) s = shiftStanding(s, e.to, -sack * site.rank, 'siteSacked');
    if (lost || e.sacked) {
      const grudge = (q.siteGrudge[e.sacked ? 1 : 0] ?? 0) * site.rank;
      for (const f of stableIds(s.factions)) {
        const faith = religionOf(world, s, f);
        if (f === e.to || !faith || !site.faiths.includes(faith)) continue;
        if (settlementsOf(s.settlements, f).length === 0) continue;
        s = remember(world, s, f, e.to, 'holySite', grudge, e.settlementId);
      }
    }
    events.push({
      type: 'HolySiteTaken',
      site: site.id,
      from: e.from,
      to: e.to,
      settlementId: e.settlementId,
      sacked: e.sacked,
    });
  }
  return { state: s, events };
}

// ---- A year of religious life ----

function pickBacked(
  world: World,
  s: GameState,
  office: ReligiousAuthority,
  rngIn: RngState,
): { favours: string | null; rng: RngState } {
  const list = stableIds(s.factions).filter(
    (f) =>
      follows(world, s, office, f) &&
      realmFaith(s, f).backing > 0 &&
      settlementsOf(s.settlements, f).length > 0,
  );
  const total = list.reduce((t, f) => t + realmFaith(s, f).backing, world.faith.neutralWeight);
  if (!list.length) return { favours: null, rng: rngIn };
  const [drawn, rng] = nextInt(rngIn, Math.max(1, total));
  let pick = drawn;
  for (const f of list) {
    if (pick < realmFaith(s, f).backing) return { favours: f, rng };
    pick -= realmFaith(s, f).backing;
  }
  return { favours: null, rng };
}

/** The odds at the next election, in percent (for the Religion window). */
export function electionOdds(
  world: World,
  s: GameState,
  officeId: string,
): { faction: string | null; pct: number }[] {
  const office = world.authorities.find((a) => a.id === officeId);
  if (!office || office.succession !== 'elected') return [];
  const list = stableIds(s.factions).filter(
    (f) => follows(world, s, office, f) && realmFaith(s, f).backing > 0,
  );
  const total = list.reduce((t, f) => t + realmFaith(s, f).backing, world.faith.neutralWeight);
  return [
    ...list.map((f) => ({
      faction: f as string | null,
      pct: Math.trunc((realmFaith(s, f).backing * 100) / total),
    })),
    { faction: null, pct: Math.trunc((world.faith.neutralWeight * 100) / total) },
  ];
}

function newLeader(
  world: World,
  s0: GameState,
  office: ReligiousAuthority,
  old: FaithLeader,
  year: number,
  rngIn: RngState,
): { state: GameState; rng: RngState; event: FaithEvent } {
  const q = world.faith;
  let s = s0;
  let rng = rngIn;
  let favours: string | null = null;
  if (office.succession === 'elected') {
    const p = pickBacked(world, s, office, rng);
    favours = p.favours;
    rng = p.rng;
  } else if (office.succession === 'appointed') {
    // The ruler who holds the seat names his own man, if they share the faith.
    const owner = s.settlements[old.seat]?.owner ?? '';
    favours = religionOf(world, s, owner) === office.religion ? owner : null;
  }
  const ruler = office.holder ? (s.courts[office.holder]?.ruler ?? null) : null;
  const c = ruler ? s.characters[ruler] : undefined;
  let next: FaithLeader;
  if (c) {
    next = {
      ...old,
      name: c.name,
      birthYear: c.birthYear,
      temper: temperOf(world, s, c.id),
      piety: effectiveAttrs(world, c).piety,
      ruler,
    };
  } else {
    const [lo = 45, hi = 70] = q.leaderAge;
    let age: number;
    let t: number;
    let p: number;
    [age, rng] = nextInt(rng, Math.max(1, hi - lo));
    [t, rng] = nextInt(rng, TEMPERS.length);
    [p, rng] = nextInt(rng, 5);
    const names = office.names ?? [];
    const culture = world.factions[s.settlements[old.seat]?.owner ?? '']?.culture ?? '';
    const spare = namesOf(world, culture)?.male ?? [old.name];
    next = {
      ...old,
      name:
        names[old.nth] ??
        names[old.nth % Math.max(1, names.length)] ??
        spare[old.nth % spare.length]!,
      birthYear: year - lo - age,
      temper: TEMPERS[t]!,
      piety: 4 + p,
      ruler: null,
    };
  }
  next = { ...next, sinceYear: year, nth: old.nth + 1, favours };
  s = { ...s, faith: { ...faithOf(s), leaders: { ...faithOf(s).leaders, [office.id]: next } } };
  // A new head of the faith judges rulers afresh, in part.
  for (const f of stableIds(s.factions)) {
    if (!follows(world, s, office, f) || f === office.holder) continue;
    const now = s.factions[f]!.standing ?? 0;
    const kept = Math.trunc((now * q.leaderChangeStandingPct) / 100);
    if (kept !== now) s = shiftStanding(s, f, kept - now, 'newLeader');
    if (f === favours) s = shiftStanding(s, f, q.favourStanding, 'ourCandidate');
    else if (favours && s.wars.includes(warKeyOf(f, favours)))
      s = shiftStanding(s, f, -q.rivalStanding, 'rivalCandidate');
    if (realmFaith(s, f).backing > 0) s = withRealm(s, f, { backing: 0 });
  }
  return {
    state: s,
    rng,
    event: { type: 'LeaderChosen', office: office.id, name: next.name, from: old.name, favours },
  };
}

function yearlyLeaders(
  world: World,
  s0: GameState,
  year: number,
  rngIn: RngState,
  events: FaithEvent[],
): { state: GameState; rng: RngState } {
  let s = s0;
  let rng = rngIn;
  const q = world.faith;
  for (const office of world.authorities) {
    let l = faithOf(s).leaders[office.id];
    if (!l) {
      if (office.fromYear !== year) continue;
      const made = yearLeader(world, s, office, year);
      if (!made) continue;
      s = { ...s, faith: { ...faithOf(s), leaders: { ...faithOf(s).leaders, [office.id]: made } } };
      events.push({
        type: 'LeaderChosen',
        office: office.id,
        name: made.name,
        from: '',
        favours: null,
      });
      continue;
    }
    // An office held by a realm's ruler changes hands with the realm's crown.
    const holderAlive = !!office.holder && settlementsOf(s.settlements, office.holder).length > 0;
    if (office.holder && !holderAlive && office.succession === 'hereditary') {
      const { [office.id]: _gone, ...rest } = faithOf(s).leaders;
      void _gone;
      s = { ...s, faith: { ...faithOf(s), leaders: rest } };
      events.push({ type: 'OfficeEnded', office: office.id });
      continue;
    }
    if (holderAlive) {
      const ruler = s.courts[office.holder!]?.ruler ?? null;
      if (ruler && ruler !== l.ruler) {
        const n = newLeader(world, s, office, l, year, rng);
        s = n.state;
        rng = n.rng;
        events.push(n.event);
      }
    } else {
      const age = year - l.birthYear;
      const band = age < 60 ? 0 : age < 70 ? 1 : age < 80 ? 2 : 3;
      const [dies, r1] = rollBp(rng, q.leaderDeathBp[band] ?? 0);
      rng = r1;
      if (dies) {
        const n = newLeader(world, s, office, l, year, rng);
        s = n.state;
        rng = n.rng;
        events.push(n.event);
      }
    }
    // Where the office is kept: its own seat, under a stranger's rule, or in flight.
    l = faithOf(s).leaders[office.id]!;
    if (holderAlive) {
      const seat = seatFor(s, office);
      if (seat !== l.seat)
        s = placeLeader(
          s,
          office.id,
          { ...l, seat, status: seat === office.seat ? 'free' : 'exiled' },
          events,
        );
      continue;
    }
    if (l.seat !== office.seat && heldByFaith(world, s, office.seat, office.religion)) {
      s = placeLeader(s, office.id, { ...l, seat: office.seat, status: 'free' }, events);
    } else if (heldByFaith(world, s, l.seat, office.religion)) {
      const status = l.seat === office.seat ? 'free' : 'exiled';
      if (l.status !== status) s = placeLeader(s, office.id, { ...l, status }, events);
    } else if (l.status !== 'captive') {
      const refuge = (office.refuges ?? []).find(
        (t) => t !== l!.seat && heldByFaith(world, s, t, office.religion),
      );
      const [flees, r2] = rollBp(rng, refuge ? q.exileBp : 0);
      rng = r2;
      s = placeLeader(
        s,
        office.id,
        flees ? { ...l, seat: refuge!, status: 'exiled' } : { ...l, status: 'captive' },
        events,
      );
    }
  }
  return { state: s, rng };
}

function placeLeader(s: GameState, id: string, l: FaithLeader, events: FaithEvent[]): GameState {
  events.push({ type: 'LeaderMoved', office: id, status: l.status, seat: l.seat });
  return { ...s, faith: { ...faithOf(s), leaders: { ...faithOf(s).leaders, [id]: l } } };
}

function yearlyCensures(world: World, s0: GameState, events: FaithEvent[]): GameState {
  let s = s0;
  const q = world.faith;
  for (const f of stableIds(s.factions)) {
    if (settlementsOf(s.settlements, f).length === 0) continue;
    const now = realmFaith(s, f).censure;
    const led = leaderOf(world, s, f);
    const standing = s.factions[f]!.standing ?? 0;
    const strict =
      !!led?.office.censures && led.office.holder !== f && led.leader.status !== 'captive';
    let next = now;
    if (!strict || standing > q.liftAt) next = 0;
    else if (standing <= q.warnAt) next = Math.min(standing <= q.interdictAt ? 3 : 2, now + 1);
    if (next === now) continue;
    s = withRealm(s, f, { censure: next });
    if (next > now)
      events.push({ type: 'Censured', faction: f, office: led!.office.id, level: next });
    else if (next === 0 && led)
      events.push({ type: 'CensureLifted', faction: f, office: led.office.id });
  }
  return s;
}

function yearlyFigures(
  world: World,
  s0: GameState,
  year: number,
  rngIn: RngState,
  events: FaithEvent[],
): { state: GameState; rng: RngState } {
  let s = s0;
  let rng = rngIn;
  const q = world.faith;
  const living = faithOf(s).figures.filter(
    (x) => x.untilTurn > s.meta.turn && s.settlements[x.place],
  );
  if (living.length !== faithOf(s).figures.length)
    s = { ...s, faith: { ...faithOf(s), figures: living } };
  const homes = new Map<string, string[]>();
  for (const id of stableIds(s.settlements)) {
    const st = s.settlements[id]!;
    if (st.dormant || st.owner === 'independent') continue;
    // They come from towns with a place of worship or learning.
    const settled = sortedIds(st.buildings).some((c) => {
      const b = world.buildings[c];
      return b?.category === 'religion' || b?.category === 'learning';
    });
    if (!settled) continue;
    const faith = majorityReligion(st.religion);
    const list = homes.get(faith);
    if (list) list.push(id);
    else homes.set(faith, [id]);
  }
  for (const faith of [...homes.keys()].sort()) {
    const alive = faithOf(s).figures.filter((x) => x.faith === faith).length;
    if (alive >= q.figureMaxPerFaith) continue;
    const towns = homes.get(faith)!;
    // Learned and restless times bring more of them: a little more likely each century.
    const era = 100 + Math.min(100, Math.trunc((Math.max(0, year - 1000) * 100) / 400));
    const [come, r1] = rollBp(rng, Math.trunc((q.figureChanceBp * era) / 100));
    rng = r1;
    if (!come) continue;
    let k: number;
    let t: number;
    let y: number;
    let n: number;
    [t, rng] = nextInt(rng, towns.length);
    [k, rng] = nextInt(rng, FIGURE_KINDS.length);
    const [lo = 8, hi = 20] = q.figureYears;
    [y, rng] = nextInt(rng, Math.max(1, hi - lo));
    [n, rng] = nextInt(rng, 1000);
    const s1 = addFigure(world, s, faith, towns[t]!, FIGURE_KINDS[k]!, lo + y, n, 'new');
    s = s1.state;
    events.push(s1.event);
  }
  return { state: s, rng };
}

function addFigure(
  world: World,
  s: GameState,
  faith: string,
  place: string,
  kind: FaithFigure['kind'],
  years: number,
  n: number,
  stance: FaithFigure['stance'],
): { state: GameState; event: FaithEvent } {
  const all = faithOf(s);
  const owner = s.settlements[place]!.owner;
  const names = namesOf(world, world.settlements[place]?.culture ?? '');
  const pool = (kind === 'healer' && n % 2 === 0 ? names?.female : names?.male) ?? ['Anon'];
  const x: FaithFigure = {
    id: `fig_${all.nextFigure}`,
    kind,
    name: pool[n % pool.length]!,
    faith,
    place,
    sinceTurn: s.meta.turn,
    untilTurn: s.meta.turn + turnsForYears(years, s.meta.pacing),
    stance,
  };
  return {
    state: {
      ...s,
      faith: { ...all, figures: [...all.figures, x], nextFigure: all.nextFigure + 1 },
    },
    event: {
      type: 'FigureAppeared',
      figureId: x.id,
      kind,
      name: x.name,
      faith,
      settlementId: place,
      owner,
    },
  };
}

/** Every turn: rulers come home from pilgrimage, and the effects on towns are brought up to date. */
export function turnlyFaith(
  world: World,
  s0: GameState,
  rngIn: RngState,
): { state: GameState; events: FaithEvent[]; rng: RngState } {
  let s = s0;
  let rng = rngIn;
  const events: FaithEvent[] = [];
  const q = world.faith;
  for (const f of sortedIds(faithOf(s).realms)) {
    const j = faithOf(s).realms[f]!.journey;
    if (!j || j.returnsTurn > s.meta.turn) continue;
    s = withRealm(s, f, { journey: null });
    const rid = s.courts[f]?.ruler;
    const c = rid ? s.characters[rid] : undefined;
    if (!c || c.deathYear !== null || settlementsOf(s.settlements, f).length === 0) continue;
    const [lost, r1] = rollBp(rng, q.journeyDeathBp);
    rng = r1;
    if (lost) {
      // The usual death and succession follow at the next New Year.
      const age = Math.max(1, yearOf(s) - c.birthYear);
      s = {
        ...s,
        characters: withPeople(s.characters, {
          [c.id]: { ...c, lifespan: Math.min(c.lifespan, age) },
        }),
      };
      events.push({ type: 'RulerLostOnRoad', faction: f, site: j.site });
      continue;
    }
    const pious = { ...c, attrs: { ...c.attrs, piety: Math.min(10, c.attrs.piety + 1) } };
    const changed = world.traits['pilgrim']
      ? changeTrait(world, pious, 'pilgrim', 1).character
      : pious;
    s = { ...s, characters: withPeople(s.characters, { [c.id]: changed }) };
    s = shiftStanding(s, f, q.journeyStanding, 'pilgrimage');
    events.push({ type: 'RulerReturned', faction: f, site: j.site });
  }
  return { state: refreshFaith(world, s), events, rng };
}

/** Once a year, after standing: leaders, censures, figures, repairs and pilgrims. */
export function yearlyFaith(
  world: World,
  s0: GameState,
  year: number,
  rngIn: RngState,
): { state: GameState; events: FaithEvent[]; rng: RngState } {
  const events: FaithEvent[] = [];
  const lead = yearlyLeaders(world, s0, year, rngIn, events);
  let s = yearlyCensures(world, lead.state, events);
  const figs = yearlyFigures(world, s, year, lead.rng, events);
  s = figs.state;
  const calm: Record<string, number[]> = {};
  for (const id of sortedIds(faithOf(s).calm)) {
    const felt = faithOf(s).calm[id]!.filter((t) => t > s.meta.turn);
    if (felt.length) calm[id] = felt;
  }
  if (sortedIds(faithOf(s).calm).length) s = { ...s, faith: { ...faithOf(s), calm } };
  const damage: Record<string, number> = {};
  for (const id of sortedIds(faithOf(s).damage)) {
    const left = faithOf(s).damage[id]! - world.faith.siteRepairYear;
    if (left > 0) damage[id] = left;
  }
  if (sortedIds(faithOf(s).damage).length) s = { ...s, faith: { ...faithOf(s), damage } };
  // An order stays only while its realm keeps the faith and exists; a lost relic is gone.
  for (const f of sortedIds(faithOf(s).realms)) {
    const at = faithOf(s).realms[f]!.relicAt;
    if (at && s.settlements[at]?.owner !== f) s = withRealm(s, f, { relicAt: null });
  }
  return { state: yearlyPilgrims(world, s), events, rng: figs.rng };
}

// ---- What a ruler can do (R3) ----

/** What the head of a faith personally wishes a ruler would do, by temper. */
const WISHES: Record<FaithLeader['temper'], FaithActionKind> = {
  gentle: 'endow',
  scholarly: 'invite',
  worldly: 'donate',
  zealous: 'grantOrder',
};
export function wishOf(world: World, s: GameState, f: string): FaithActionKind | null {
  const led = leaderOf(world, s, f);
  return led && led.office.holder !== f ? WISHES[led.leader.temper] : null;
}

/** In the order of `faith.costPct` and `faith.cooldownYears`. */
const COSTED = [
  'donate',
  'endow',
  'invite',
  'rite',
  'recognition',
  'dispensation',
  'mediate',
  'bishops',
  'penance',
  'escort',
  'back',
  'relic',
  'journey',
] as const;
export const FAITH_ACTIONS = [
  ...COSTED,
  'access',
  'repair',
  'grantOrder',
  'expelOrder',
  'figure',
] as const;
export type FaithActionKind = (typeof FAITH_ACTIONS)[number];

const Id = z.string().min(1);
export const FaithActionSchema = z
  .object({
    type: z.literal('FaithAction'),
    factionId: Id,
    action: z.enum(FAITH_ACTIONS),
    /** A town, realm, holy site, order, figure or access policy, by action. */
    target: Id.optional(),
    /** For a religious figure: how the ruler answers. */
    answer: z.enum(FIGURE_ANSWERS).optional(),
  })
  .strict();
export type FaithActionCommand = z.infer<typeof FaithActionSchema>;
export const isFaithCommand = (cmd: { type: string }): cmd is FaithActionCommand =>
  cmd.type === 'FaithAction';

/** Coin a year a town is taken to bring before the first accounts are known. */
const GUESSED_TOWN_INCOME = 300;
const costIndex = (a: FaithActionKind) => (COSTED as readonly string[]).indexOf(a);
/** A year's income; before the first accounts, a rough guess from the realm's size. */
export const yearIncome = (s: GameState, f: string) =>
  s.factions[f]?.lastIncome
    ? Math.max(0, perTurnToYearly(s.factions[f]!.lastIncome, s.meta.pacing))
    : settlementsOf(s.settlements, f).length * GUESSED_TOWN_INCOME;

/** What an action costs a realm now, in coin. */
export function faithCost(
  world: World,
  s: GameState,
  f: string,
  action: FaithActionKind,
  target?: string,
): number {
  const q = world.faith;
  if (action === 'access' || action === 'expelOrder' || action === 'bishops') return 0;
  if (action === 'figure') return q.figureSupportCost;
  if (action === 'repair') {
    const site = world.holySites.find((x) => x.id === target);
    return (faithOf(s).damage[target ?? ''] ?? 0) * (site?.rank ?? 1) * q.siteRepairCost;
  }
  const pct =
    action === 'grantOrder'
      ? (world.religiousOrders.find((o) => o.id === target)?.costPct ?? 50)
      : (q.costPct[costIndex(action)] ?? 30);
  return Math.max(q.minCost, Math.trunc((yearIncome(s, f) * pct) / 100));
}

/** The first turn an action can be used again (0: at once). */
export function faithReadyTurn(
  world: World,
  s: GameState,
  f: string,
  action: FaithActionKind,
): number {
  const used = realmFaith(s, f).used[action];
  const years = world.faith.cooldownYears[costIndex(action)];
  return used === undefined || years === undefined ? 0 : used + turnsForYears(years, s.meta.pacing);
}

export function ordersFor(world: World, s: GameState, f: string): readonly ReligiousOrder[] {
  const fd = world.factions[f];
  const year = yearOf(s);
  return world.religiousOrders.filter(
    (o) =>
      fd &&
      o.religion === religionOf(world, s, f) &&
      (o.fromYear === null || o.fromYear <= year) &&
      (!o.cultures || o.cultures.some((c) => inCulture(world, fd.culture, c))),
  );
}

/** Whether a realm's people may travel to a site now. */
export function siteOpenTo(world: World, s: GameState, f: string, site: HolySite): boolean {
  const holder = s.settlements[site.settlement]?.owner;
  const faith = religionOf(world, s, f);
  if (!holder || !faith || !site.faiths.includes(faith)) return false;
  if (holder === f) return true;
  if (s.wars.includes(warKeyOf(f, holder))) return false;
  return religionOf(world, s, holder) === faith || realmFaith(s, holder).access !== 'closed';
}

export function validateFaithCommand(
  world: World,
  s: GameState,
  cmd: FaithActionCommand,
): string | null {
  const f = cmd.factionId;
  const fd = world.factions[f];
  if (!fd || !s.factions[f]) return 'unknown faction';
  const q = world.faith;
  const rf = realmFaith(s, f);
  const form = formOf(world, religionOf(world, s, f)!);
  const led = leaderOf(world, s, f);
  const standing = s.factions[f]!.standing ?? 0;
  const [blessing = 0, recognise = 0, dispense = 0, mediate = 0, relic = 0, back = 0] =
    q.needStanding;
  const need = (n: number) => (standing >= n ? null : `needs standing ${n} (now ${standing})`);
  const ownTown = () =>
    s.settlements[cmd.target ?? '']?.owner === f ? null : 'choose one of your own towns';
  const check = (): string | null => {
    switch (cmd.action) {
      case 'donate':
      case 'invite':
        return null;
      case 'endow':
        return ownTown();
      case 'rite':
        if (rf.censure >= 2) return 'not while the realm is under censure';
        return form?.form === 'head' ? need(blessing) : null;
      case 'recognition':
        return need(recognise);
      case 'dispensation':
        return led?.office.censures ? need(dispense) : 'your faith needs no dispensation';
      case 'mediate': {
        const t = cmd.target ?? '';
        if (!s.factions[t] || !s.wars.includes(warKeyOf(f, t)))
          return 'you are not at war with them';
        if (!led || leaderOf(world, s, t)?.office.id !== led.office.id)
          return 'you do not share a religious leader with them';
        if (led.leader.status === 'captive') return 'your religious leader is not free';
        return need(mediate);
      }
      case 'bishops':
        return led?.office.censures && led.office.holder !== f
          ? null
          : 'your faith has no such quarrel';
      case 'penance':
        return rf.censure > 0 ? null : 'there is no censure to lift';
      case 'escort':
        return world.holySites.some((x) => s.settlements[x.settlement]?.owner === f)
          ? null
          : 'you hold no holy site';
      case 'back':
        if (led?.office.succession !== 'elected' || led.office.holder === f)
          return 'there is no election to influence';
        return need(back);
      case 'relic':
        if (!form?.relics) return 'relics are not part of your faith';
        if (rf.relicAt) return 'the realm already keeps a great relic';
        return ownTown() ?? need(relic);
      case 'journey': {
        const site = sitesNow(world, yearOf(s)).find((x) => x.id === cmd.target);
        const rid = s.courts[f]?.ruler;
        if (!rid || s.characters[rid]?.deathYear !== null) return 'there is no ruler to travel';
        if (rf.journey) return 'the ruler is already on pilgrimage';
        if (postsOf(s.armies, s.settlements).get(rid))
          return 'the ruler must first give up command or government of a town';
        if (!site || !siteOpenTo(world, s, f, site))
          return 'the road to that holy site is not open to you';
        return null;
      }
      case 'access':
        return (ACCESS as readonly string[]).includes(cmd.target ?? '') ? null : 'unknown policy';
      case 'repair': {
        const site = world.holySites.find((x) => x.id === cmd.target);
        if (!site || s.settlements[site.settlement]?.owner !== f)
          return 'that holy site is not yours';
        return (faithOf(s).damage[site.id] ?? 0) > 0 ? null : 'it is undamaged';
      }
      case 'grantOrder':
        if (!ordersFor(world, s, f).some((o) => o.id === cmd.target))
          return 'that order does not work in your lands';
        if (rf.orders.includes(cmd.target!)) return 'they already have a home here';
        return rf.orders.length < q.maxOrders ? null : `at most ${q.maxOrders} orders`;
      case 'expelOrder':
        return rf.orders.includes(cmd.target ?? '') ? null : 'they have no home here';
      case 'figure': {
        const x = faithOf(s).figures.find((y) => y.id === cmd.target);
        if (!x || s.settlements[x.place]?.owner !== f) return 'not in your lands';
        if (!cmd.answer) return 'choose an answer';
        return x.stance === cmd.answer ? 'already so' : null;
      }
    }
  };
  const problem = check();
  if (problem) return problem;
  if (faithReadyTurn(world, s, f, cmd.action) > s.meta.turn) return 'too soon to do this again';
  const cost =
    cmd.action === 'figure' && cmd.answer !== 'support'
      ? 0
      : faithCost(world, s, f, cmd.action, cmd.target);
  return s.factions[f]!.treasury >= cost ? null : `needs ${cost} coin`;
}

/** A small whole number from a text, so each realm's and action's roll differs. */
export function salt(text: string): number {
  let n = 7;
  for (let i = 0; i < text.length; i++) n = (n * 31 + text.charCodeAt(i)) % 1000003;
  return n;
}

export function applyFaithCommand(
  world: World,
  s0: GameState,
  cmd: FaithActionCommand,
): { state: GameState; events: FaithEvent[] } {
  const f = cmd.factionId;
  const q = world.faith;
  const events: FaithEvent[] = [];
  const cost =
    cmd.action === 'figure' && cmd.answer !== 'support'
      ? 0
      : faithCost(world, s0, f, cmd.action, cmd.target);
  const fs = s0.factions[f]!;
  let s: GameState = {
    ...s0,
    factions: sameKeysAs(
      { ...s0.factions, [f]: { ...fs, treasury: fs.treasury - cost } },
      s0.factions,
    ),
  };
  s = withRealm(s, f, {
    used: {
      ...realmFaith(s, f).used,
      ...(costIndex(cmd.action) >= 0 ? { [cmd.action]: s.meta.turn } : {}),
    },
  });
  const religion = religionOf(world, s, f)!;
  const rf = realmFaith(s, f);
  const rng = deriveRng(s.rng, salt(`${f}|${cmd.action}|${cmd.target ?? ''}|${s.meta.turn}`));
  const until = (years: number) => s.meta.turn + turnsForYears(years, s.meta.pacing);
  // (Speed pass 5: one copy of the towns for all that are won; a rite of the monasteries made one
  // for each town of the realm.)
  const winTowns = (ids: readonly string[], bp: number) => {
    if (!ids.length) return;
    const settlements = { ...s.settlements };
    for (const id of ids) {
      const st = settlements[id]!;
      settlements[id] = { ...st, religion: convert(st.religion, religion, bp) };
    }
    s = { ...s, settlements: replacedSome(settlements, s.settlements, ids) };
  };
  let good = true;
  switch (cmd.action) {
    case 'donate':
      s = shiftStanding(s, f, q.giftStanding, 'gift');
      break;
    case 'endow':
      winTowns([cmd.target!], q.endowConversionBp);
      s = shiftStanding(s, f, q.endowStanding, 'endowment');
      break;
    case 'invite': {
      const home = capitalOf(world, s.factions, f);
      const at =
        home && s.settlements[home]?.owner === f ? home : settlementsOf(s.settlements, f)[0]!;
      const [n] = nextInt(rng, 1000);
      s = addFigure(world, s, religion, at, 'scholar', q.figureYears[0] ?? 8, n, 'host').state;
      break;
    }
    case 'rite': {
      const form = formOf(world, religion)?.form ?? 'council';
      const bad =
        form === 'oracles'
          ? q.riteBadBp[2]!
          : form === 'royal_cult'
            ? q.riteBadBp[1]!
            : q.riteBadBp[0]!;
      const [ill] = rollBp(rng, bad);
      good = !ill;
      if (ill) {
        s = shiftStanding(s, f, -q.riteBadStanding, 'illOmen');
        break;
      }
      const rid = s.courts[f]?.ruler;
      const piety = rid && s.characters[rid] ? effectiveAttrs(world, s.characters[rid]!).piety : 5;
      // Each form of authority gives its own kind of help.
      const years =
        form === 'oracles' || form === 'royal_cult' ? q.blessedYears + 2 : q.blessedYears;
      s = withRealm(s, f, { blessedUntil: until(years) });
      if (form === 'council') s = shiftStanding(s, f, (piety - 4) * 3, 'rite');
      if (form === 'ancestors') s = shiftStanding(s, f, q.endowStanding, 'rite');
      if (form === 'royal_cult') s = shiftStanding(s, f, q.riteBadStanding, 'rite');
      if (form === 'monasteries')
        winTowns(settlementsOf(s.settlements, f), Math.trunc(q.endowConversionBp / 5));
      if (form === 'temples') {
        const damage = { ...faithOf(s).damage };
        for (const x of world.holySites)
          if (s.settlements[x.settlement]?.owner === f) delete damage[x.id];
        s = { ...s, faith: { ...faithOf(s), damage } };
      }
      break;
    }
    case 'recognition':
      s = changeReputation(s, f, q.recognitionReputation);
      break;
    case 'dispensation':
      s = withRealm(s, f, { dispensationUntil: until(q.dispensationYears) });
      break;
    case 'mediate': {
      const t = cmd.target!;
      if (isHuman(s, t)) {
        // Another player decides for himself: he receives an offer of peace.
        s = {
          ...s,
          meta: { ...s.meta, nextDealId: s.meta.nextDealId + 1 },
          offers: [
            ...s.offers,
            {
              id: `offer_${s.meta.nextDealId}`,
              from: f,
              to: t,
              items: [{ kind: 'peace' }],
              expiresTurn: s.meta.turn + world.diplomacy.offerTurns,
            },
          ],
        };
        break;
      }
      const [yes] = rollBp(rng, Math.min(9000, q.mediateBp + (s.factions[f]!.standing ?? 0) * 50));
      good = yes;
      if (!yes) break;
      s = endWar(s, f, t);
      s = withRelation(s, f, t, (r) => ({
        ...r,
        stance: 'peace',
        sinceTurn: s.meta.turn,
        lastWarTurn: s.meta.turn,
      }));
      break;
    }
    case 'bishops':
      s = withRealm(s, f, { bishops: !rf.bishops });
      s = rf.bishops ? s : shiftStanding(s, f, -q.bishopsStanding, 'bishops');
      break;
    case 'penance':
      s = shiftStanding(
        s,
        f,
        Math.max(0, q.liftAt + 5 - (s.factions[f]!.standing ?? 0)),
        'penance',
      );
      s = withRealm(s, f, { censure: 0 });
      break;
    case 'escort':
      s = withRealm(s, f, { escortUntil: until(q.cooldownYears[costIndex('escort')] ?? 10) });
      break;
    case 'back':
      s = withRealm(s, f, { backing: rf.backing + cost });
      break;
    case 'relic':
      s = withRealm(s, f, { relicAt: cmd.target! });
      break;
    case 'journey':
      s = withRealm(s, f, { journey: { site: cmd.target!, returnsTurn: until(q.journeyYears) } });
      break;
    case 'access': {
      const access = cmd.target as SiteAccess;
      s = withRealm(s, f, { access });
      // Shutting the roads to other faiths' holy places is remembered as an injury.
      if (access === 'closed' && rf.access !== 'closed')
        for (const site of sitesNow(world, yearOf(s))) {
          if (s.settlements[site.settlement]?.owner !== f) continue;
          for (const g of stableIds(s.factions)) {
            const gf = religionOf(world, s, g);
            if (
              g !== f &&
              gf &&
              gf !== religion &&
              site.faiths.includes(gf) &&
              settlementsOf(s.settlements, g).length
            )
              s = remember(
                world,
                s,
                g,
                f,
                'holySite',
                (q.siteGrudge[0] ?? 0) * site.rank,
                site.settlement,
              );
          }
        }
      break;
    }
    case 'repair': {
      const { [cmd.target!]: _whole, ...damage } = faithOf(s).damage;
      void _whole;
      s = { ...s, faith: { ...faithOf(s), damage } };
      const site = world.holySites.find((x) => x.id === cmd.target)!;
      if (site.faiths.includes(religion)) s = shiftStanding(s, f, 2 * site.rank, 'repair');
      break;
    }
    case 'grantOrder':
      s = withRealm(s, f, { orders: [...rf.orders, cmd.target!].sort() });
      break;
    case 'expelOrder':
      s = withRealm(s, f, { orders: rf.orders.filter((o) => o !== cmd.target) });
      s = shiftStanding(s, f, -q.expelStanding, 'expelled');
      break;
    case 'figure': {
      const x = faithOf(s).figures.find((y) => y.id === cmd.target)!;
      const answer = cmd.answer!;
      const home = capitalOf(world, s.factions, f);
      const place = answer === 'host' && home && s.settlements[home]?.owner === f ? home : x.place;
      const figures =
        answer === 'ban'
          ? faithOf(s).figures.filter((y) => y.id !== x.id)
          : faithOf(s).figures.map((y) => (y.id === x.id ? { ...y, stance: answer, place } : y));
      s = { ...s, faith: { ...faithOf(s), figures } };
      if (x.faith === religion)
        s = shiftStanding(
          s,
          f,
          q.figureStanding[FIGURE_ANSWERS.indexOf(answer)] ?? 0,
          `figure.${answer}`,
        );
      break;
    }
  }
  if (good && wishOf(world, s0, f) === cmd.action) s = shiftStanding(s, f, q.wishStanding, 'wish');
  events.push({
    type: 'FaithDone',
    faction: f,
    action: cmd.action,
    target: cmd.target ?? null,
    good,
  });
  return { state: refreshFaith(world, s), events };
}
