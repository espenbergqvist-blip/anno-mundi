/**
 * Phase 18d: what divides the faithful and what a ruler decides about it. Movements of reform,
 * dissent and devotion (R9); the strain between Rome and Constantinople, and rival claimants of an
 * office (R10); policy towards the people of other faiths, and a ruler who changes faith (R11).
 * The rules are the same for every faith; what differs is in `data/faith`. Integers, sorted ids and
 * the seeded generator only.
 */
import { z } from 'zod';
import { convert } from '../agents/agents.ts';
import { dateOfTurn, turnsForYears } from '../calendar.ts';
import { inCulture } from '../culture.ts';
import type { MovementDef, ReligiousAuthority } from '../data/schemas.ts';
import { isHuman } from '../diplomacy/deals.ts';
import { remember } from '../diplomacy/memory.ts';
import { changeReputation, relationOf } from '../diplomacy/relations.ts';
import { majorityReligion } from '../economy/formulas.ts';
import type { World } from '../economy/world.ts';
import type { GameEvent } from '../events.ts';
import { fireWorldEvent } from '../events/world.ts';
import { settlementsOf } from '../indexes.ts';
import { warKeyOf } from '../military/war.ts';
import { deriveRng, nextInt, rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { sameKeysAs, sortedIds, stableIds } from '../util/sortedIds.ts';
import { remembered, sameList } from '../util/verify.ts';
import {
  faithOf,
  follows,
  heldByFaith,
  leaderOf,
  realmFaith,
  refreshFaith,
  salt,
  shiftStanding,
  withRealm,
  yearIncome,
} from './faith.ts';
import {
  FAITH_POLICIES,
  MOVEMENT_ANSWERS,
  type FaithLeader,
  type FaithPolicy,
  type Movement,
  type MovementAnswer,
  type RealmFaith,
  type Rival,
} from './faithState.ts';
import { applyHolyChoice, holyChoiceProblem, shiftPrestige, type HolyChoice } from './holyWar.ts';
import { religionOf } from './realmReligion.ts';

const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

export const RULINGS = [
  'answerCall',
  'petition',
  'defend',
  'spoils',
  'movement',
  'schism',
  'recognise',
  'council',
  'policy',
  'convert',
] as const;
export type RulingKind = (typeof RULINGS)[number];

const Id = z.string().min(1);
export const FaithRulingSchema = z
  .object({
    type: z.literal('FaithRuling'),
    factionId: Id,
    ruling: z.enum(RULINGS),
    /** A holy war, town, movement, office or faith, by ruling. */
    target: Id,
    choice: Id.optional(),
    /** Another realm, where the choice names one. */
    other: Id.optional(),
  })
  .strict();
export type FaithRuling = z.infer<typeof FaithRulingSchema>;
export const isFaithRuling = (cmd: { type: string }): cmd is FaithRuling =>
  cmd.type === 'FaithRuling';

export type RulingEvent =
  | {
      type: 'RulingDone';
      faction: string;
      ruling: RulingKind;
      target: string;
      choice: string | null;
      good: boolean;
    }
  | {
      type: 'MovementBegan' | 'MovementSpread';
      movement: string;
      settlementId: string;
      owner: string;
      religion: string;
    }
  | { type: 'MovementBroke'; movement: string; from: string; to: string; towns: string[] }
  | { type: 'SchismHealed'; by: string }
  | {
      type: 'RivalAppeared';
      office: string;
      claimant: string;
      title: string;
      name: string;
      seat: string;
      religion: string;
    }
  | { type: 'RivalryEnded'; office: string; claimant: string; name: string; religion: string }
  | { type: 'RealmConverted'; faction: string; from: string; to: string };

// ---- Movements (R9) ----

export const movementDef = (world: World, id: string): MovementDef | undefined =>
  world.movementDefs.find((m) => m.id === id);

export const MOVEMENT_CAUSES = [
  'wealth',
  'outOfFavour',
  'learning',
  'tax',
  'disaster',
  'preacher',
] as const;
export type MovementCause = (typeof MOVEMENT_CAUSES)[number];

/** What feeds a movement in this town (shown to the player in these words). */
export function movementCauses(world: World, s: GameState, town: string): MovementCause[] {
  const st = s.settlements[town];
  if (!st) return [];
  const f = st.owner;
  const rf = realmFaith(s, f);
  let worship = 0;
  let learning = 0;
  for (const c of sortedIds(st.buildings)) {
    const b = world.buildings[c];
    if (b?.category === 'religion') worship = Math.max(worship, st.buildings[c]!);
    if (b?.category === 'learning') learning = Math.max(learning, st.buildings[c]!);
  }
  const out: MovementCause[] = [];
  if (rf.bishops || rf.orders.length >= 2 || worship >= 3) out.push('wealth');
  if (rf.censure > 0 || (s.factions[f]?.standing ?? 0) <= -20) out.push('outOfFavour');
  if (learning >= 2) out.push('learning');
  if (st.taxRate >= 3) out.push('tax');
  if (st.rioting || st.siege || st.flood || (s.history.plague[town]?.untilTurn ?? 0) > s.meta.turn)
    out.push('disaster');
  if (
    faithOf(s).figures.some(
      (x) => x.place === town && (x.kind === 'preacher' || x.kind === 'reformer'),
    )
  )
    out.push('preacher');
  return out;
}
const causeWeight = (world: World, list: readonly MovementCause[]) =>
  list.reduce((n, c) => n + (world.faith.movementCause[MOVEMENT_CAUSES.indexOf(c)] ?? 0), 0);

export const answerOf = (m: Movement, f: string): MovementAnswer => m.answers[f] ?? 'tolerate';

/** Whether the clergy oppose it (it unsettles towns until it is answered). */
const opposed = (d: MovementDef) => d.kind === 'dissent' || d.kind === 'doctrine';

/** Order a movement brings or costs a town now (bp). */
export function movementOrder(world: World, s: GameState, m: Movement, town: string): number {
  const d = movementDef(world, m.id);
  const support = m.towns[town] ?? 0;
  if (!d || !support || !s.settlements[town]) return 0;
  const q = world.faith;
  const a = answerOf(m, s.settlements[town]!.owner);
  const own = d.effects.reduce((n, e) => (e.kind === 'orderBp' ? n + e.value : n), 0);
  let full = a === 'suppress' ? 0 : a === 'adopt' ? Math.trunc((own * 3) / 2) : own;
  if (opposed(d) && (a === 'tolerate' || a === 'debate')) full -= q.movementUnrestBp;
  if (a === 'suppress') full -= q.suppressOrderBp + (opposed(d) ? q.movementUnrestBp : 0);
  if (a === 'reform') full += q.reformOrderBp;
  return Math.trunc((full * support) / 100);
}

const withMovement = (s: GameState, m: Movement): GameState => ({
  ...s,
  faith: { ...faithOf(s), movements: faithOf(s).movements.map((x) => (x.id === m.id ? m : x)) },
});

/** Puts a movement into the world (used by the year's turn and by checks). */
export function beginMovement(s: GameState, id: string, town: string, support: number): GameState {
  const m: Movement = {
    id,
    sinceYear: yearOf(s),
    towns: { [town]: support },
    answers: {},
    broken: false,
  };
  return { ...s, faith: { ...faithOf(s), movements: [...faithOf(s).movements, m] } };
}

function yearlyMovements(
  world: World,
  s0: GameState,
  year: number,
  rngIn: RngState,
  events: GameEvent[],
): { state: GameState; rng: RngState } {
  let s = s0;
  let rng = rngIn;
  const q = world.faith;
  // New ones, where history or the times call for them.
  for (const d of world.movementDefs) {
    if (year < d.fromYear || year > d.toYear) continue;
    if (faithOf(s).movements.some((m) => m.id === d.id)) continue;
    const town = d.origins.find(
      (t) =>
        s.settlements[t] &&
        !s.settlements[t]!.dormant &&
        majorityReligion(s.settlements[t]!.religion) === d.religion,
    );
    if (!town) continue;
    const pct = 50 + causeWeight(world, movementCauses(world, s, town));
    const [go, r1] = rollBp(rng, Math.min(10000, Math.trunc((d.chancePerYearBp * pct) / 100)));
    rng = r1;
    if (!go) continue;
    s = beginMovement(s, d.id, town, q.movementStart);
    events.push({
      type: 'MovementBegan',
      movement: d.id,
      settlementId: town,
      owner: s.settlements[town]!.owner,
      religion: d.religion,
    });
  }
  for (const was of faithOf(s).movements) {
    const d = movementDef(world, was.id);
    if (!d || was.broken || !sortedIds(was.towns).length) continue;
    const old = year - was.sinceYear > q.movementLife;
    const towns: Record<string, number> = {};
    for (const t of sortedIds(was.towns)) {
      const st = s.settlements[t];
      if (!st) continue;
      const answer = answerOf(was, st.owner);
      const grow = Math.trunc(
        (q.movementGrowth * (50 + causeWeight(world, movementCauses(world, s, t)))) / 100,
      );
      const by = grow + (q.movementAnswer[MOVEMENT_ANSWERS.indexOf(answer)] ?? 0) - (old ? 5 : 0);
      const next = Math.min(100, was.towns[t]! + by);
      if (next > 0) towns[t] = next;
    }
    let m: Movement = { ...was, towns };
    // It travels with trade and learning: at most one new town a year.
    const strong = sortedIds(towns).filter((t) => towns[t]! >= q.movementStrong);
    if (strong.length) {
      const [go, r2] = rollBp(rng, q.movementSpreadBp);
      rng = r2;
      if (go) {
        const [i, r3] = nextInt(rng, strong.length);
        rng = r3;
        const from = strong[i]!;
        const near = new Set([
          ...(world.neighbours[from] ?? []),
          ...(world.tradeLinks[from] ?? []).map((l) => l.to),
        ]);
        const open = [...near].sort().filter((t) => {
          const st = s.settlements[t];
          return (
            !!st &&
            !st.dormant &&
            towns[t] === undefined &&
            majorityReligion(st.religion) === d.religion &&
            answerOf(m, st.owner) !== 'suppress'
          );
        });
        if (open.length) {
          const [k, r4] = nextInt(rng, open.length);
          rng = r4;
          const to = open[k]!;
          const owner = s.settlements[to]!.owner;
          const first = !sortedIds(towns).some((t) => s.settlements[t]?.owner === owner);
          m = { ...m, towns: { ...towns, [to]: Math.trunc(q.movementStart / 2) } };
          if (first)
            events.push({
              type: 'MovementSpread',
              movement: d.id,
              settlementId: to,
              owner,
              religion: d.religion,
            });
        }
      }
    }
    // A strong movement the Church has not reconciled may become a church of its own.
    if (d.breaksAway && year >= q.breakYear && strong.length >= q.breakTowns) {
      const [breaks, r5] = rollBp(rng, q.breakBp);
      rng = r5;
      if (breaks) {
        const settlements = { ...s.settlements };
        for (const t of sortedIds(m.towns)) {
          const st = settlements[t]!;
          const share = Math.trunc(((st.religion[d.religion] ?? 0) * m.towns[t]!) / 100);
          settlements[t] = { ...st, religion: convert(st.religion, d.breaksAway, share) };
        }
        s = { ...s, settlements };
        events.push({
          type: 'MovementBroke',
          movement: d.id,
          from: d.religion,
          to: d.breaksAway,
          towns: strong,
        });
        m = { ...m, towns: {}, broken: true };
      }
    }
    s = withMovement(s, m);
  }
  return { state: s, rng };
}

// ---- Rome and Constantinople (R10) ----

export const LATIN = 'latin_christianity';
export const ORTHODOX = 'eastern_orthodox';
const inSchism = (faith: string | undefined) => faith === LATIN || faith === ORTHODOX;

function yearlySchism(
  world: World,
  s0: GameState,
  rngIn: RngState,
  events: GameEvent[],
): { state: GameState; rng: RngState } {
  const q = world.faith;
  let s = s0;
  const was = faithOf(s).schism;
  if (was.broken) return { state: s, rng: rngIn };
  const atWar = s.wars.some((w) => {
    const [a, b] = w.split('|') as [string, string];
    const fa = religionOf(world, s, a);
    const fb = religionOf(world, s, b);
    return fa !== fb && inSchism(fa) && inSchism(fb);
  });
  const tension = Math.min(100, was.tension + q.schismDrift + (atWar ? q.schismDrift : 0));
  s = { ...s, faith: { ...faithOf(s), schism: { ...was, tension } } };
  const over = tension - q.schismBreakAt;
  if (over <= 0) return { state: s, rng: rngIn };
  const [breaks, rng] = rollBp(rngIn, Math.min(10000, over * q.schismBreakBp));
  if (!breaks) return { state: s, rng };
  const def = stableIds(world.worldEvents)
    .map((id) => world.worldEvents[id]!)
    .find((e) => e.kind === 'schism');
  s = { ...s, faith: { ...faithOf(s), schism: { tension, broken: true } } };
  if (!def) return { state: s, rng };
  const fired = fireWorldEvent(world, s, def, rng);
  events.push(...fired.events);
  return { state: fired.state, rng: fired.rng };
}

// ---- Rival claimants (R10) ----

const seatOwner = (s: GameState, town: string) => s.settlements[town]?.owner ?? 'independent';

/** Realms that take a claimant's side when he appears: his protector, friends of his, foes of the seat's lord. */
function sides(
  world: World,
  s: GameState,
  office: ReligiousAuthority,
  seat: string,
  cultures: readonly string[] | null,
): string[] {
  const lord = seatOwner(s, seat);
  const holder = seatOwner(s, faithOf(s).leaders[office.id]?.seat ?? office.seat);
  return stableIds(s.factions).filter((f) => {
    if (!follows(world, s, office, f) || f === office.holder || f === holder) return false;
    if (settlementsOf(s.settlements, f).length === 0) return false;
    if (f === lord) return true;
    if (isHuman(s, f)) return false;
    if (cultures) return cultures.some((c) => inCulture(world, world.factions[f]!.culture, c));
    if (lord !== 'independent' && relationOf(s, f, lord).stance === 'alliance') return true;
    return s.wars.includes(warKeyOf(f, holder)) || (s.factions[f]!.standing ?? 0) <= -30;
  });
}

/** A second claimant steps forward. */
export function addRival(
  world: World,
  s0: GameState,
  office: ReligiousAuthority,
  rival: Rival,
  cultures: readonly string[] | null,
  events: GameEvent[],
): GameState {
  let s = s0;
  const list = faithOf(s).rivals[office.id] ?? [];
  s = {
    ...s,
    faith: { ...faithOf(s), rivals: { ...faithOf(s).rivals, [office.id]: [...list, rival] } },
  };
  for (const f of sides(world, s, office, rival.leader.seat, cultures))
    s = withRealm(s, f, { recognises: rival.id });
  s = shiftPrestige(world, s, office.id, -world.faith.prestige[3]!);
  events.push({
    type: 'RivalAppeared',
    office: office.id,
    claimant: rival.id,
    title: rival.title,
    name: rival.leader.name,
    seat: rival.leader.seat,
    religion: office.religion,
  });
  return s;
}

function endRival(
  world: World,
  s0: GameState,
  office: ReligiousAuthority,
  id: string,
  events: GameEvent[],
): GameState {
  let s = s0;
  const list = faithOf(s).rivals[office.id] ?? [];
  const gone = list.find((x) => x.id === id);
  if (!gone) return s;
  const { [office.id]: _was, ...others } = faithOf(s).rivals;
  void _was;
  const left = list.filter((x) => x.id !== id);
  s = {
    ...s,
    faith: { ...faithOf(s), rivals: left.length ? { ...others, [office.id]: left } : others },
  };
  for (const f of sortedIds(faithOf(s).realms))
    if (faithOf(s).realms[f]!.recognises === id) s = withRealm(s, f, { recognises: null });
  events.push({
    type: 'RivalryEnded',
    office: office.id,
    claimant: id,
    name: gone.leader.name,
    religion: office.religion,
  });
  return s;
}

const claimLeader = (
  name: string,
  birthYear: number,
  year: number,
  seat: string,
  n: number,
): FaithLeader => ({
  name,
  birthYear,
  sinceYear: year,
  temper: 'worldly',
  piety: 5,
  seat,
  status: 'free',
  nth: n,
  favours: null,
  ruler: null,
});

/** Strain between the churches and claimants at the start of a game. */
export function startRulings(world: World, s0: GameState): GameState {
  const year = yearOf(s0);
  let s = s0;
  const broken = s.history.flags.includes('schism');
  const tension = Math.min(100, world.faith.schismStart + Math.max(0, year - 1000));
  s = { ...s, faith: { ...faithOf(s), schism: { tension, broken } } };
  for (const c of world.claimants) {
    if (!c.atStart || year < c.fromYear || year > c.toYear) continue;
    const office = world.authorities.find((a) => a.id === c.office);
    if (!office || !faithOf(s).leaders[office.id]) continue;
    if (c.realm && seatOwner(s, c.seat) !== c.realm) continue;
    const leader = claimLeader(c.name, c.birthYear, year, c.seat, 0);
    s = addRival(world, s, office, { id: c.id, title: c.title, leader }, c.cultures, []);
    // The division is old: it has cost the office nothing new.
    const { [office.id]: _p, ...prestige } = faithOf(s).prestige;
    void _p;
    s = { ...s, faith: { ...faithOf(s), prestige } };
  }
  return s;
}

function yearlyRivals(
  world: World,
  s0: GameState,
  year: number,
  rngIn: RngState,
  events: GameEvent[],
): { state: GameState; rng: RngState } {
  const q = world.faith;
  let s = s0;
  let rng = rngIn;
  for (const office of world.authorities) {
    const holder = faithOf(s).leaders[office.id];
    // Prestige settles back towards the middle.
    const p = faithOf(s).prestige[office.id];
    if (p !== undefined && p !== q.prestige[0])
      s = shiftPrestige(world, s, office.id, p < q.prestige[0]! ? 1 : -1);
    for (const r of faithOf(s).rivals[office.id] ?? []) {
      const def = world.claimants.find((c) => c.id === r.id);
      const seated = def?.realm
        ? seatOwner(s, r.leader.seat) === def.realm
        : heldByFaith(world, s, r.leader.seat, office.religion);
      const backed = sortedIds(faithOf(s).realms).some(
        (f) =>
          faithOf(s).realms[f]!.recognises === r.id && settlementsOf(s.settlements, f).length > 0,
      );
      if (!holder || !seated || !backed) {
        s = endRival(world, s, office, r.id, events);
        continue;
      }
      const age = year - r.leader.birthYear;
      const band = age < 60 ? 0 : age < 70 ? 1 : age < 80 ? 2 : 3;
      const [dies, r1] = rollBp(rng, q.leaderDeathBp[band] ?? 0);
      rng = r1;
      if (!dies) continue;
      const names = def?.names.length ? def.names : (office.names ?? []);
      const name = names[r.leader.nth % Math.max(1, names.length)] ?? r.leader.name;
      const leader = claimLeader(name, year - 55, year, r.leader.seat, r.leader.nth + 1);
      s = {
        ...s,
        faith: {
          ...faithOf(s),
          rivals: {
            ...faithOf(s).rivals,
            [office.id]: faithOf(s).rivals[office.id]!.map((x) =>
              x.id === r.id ? { ...x, leader } : x,
            ),
          },
        },
      };
    }
    if (!holder || (faithOf(s).rivals[office.id] ?? []).length) continue;
    // Claimants history knew.
    let came = false;
    for (const c of world.claimants) {
      if (c.office !== office.id || c.atStart || year < c.fromYear || year > c.toYear) continue;
      if (faithOf(s).called.includes(c.id)) continue;
      if (c.ifSeatLost && heldByFaith(world, s, office.seat, office.religion)) continue;
      if (!heldByFaith(world, s, c.seat, office.religion) || seatOwner(s, c.seat) === 'independent')
        continue;
      const weight = 150 - (faithOf(s).prestige[office.id] ?? q.prestige[0]!);
      const [go, r2] = rollBp(rng, Math.trunc((c.chancePerYearBp * weight) / 100));
      rng = r2;
      if (!go) continue;
      const leader = claimLeader(c.name, Math.max(c.birthYear, year - 70), year, c.seat, 0);
      s = addRival(world, s, office, { id: c.id, title: c.title, leader }, c.cultures, events);
      s = { ...s, faith: { ...faithOf(s), called: [...faithOf(s).called, c.id] } };
      came = true;
      break;
    }
    // Where an elected office has lost its good name, others put a man of their own forward.
    if (came || office.succession !== 'elected') continue;
    if ((faithOf(s).prestige[office.id] ?? q.prestige[0]!) >= q.rivalPrestige) continue;
    const seat = (office.refuges ?? []).find(
      (t) =>
        t !== holder.seat &&
        seatOwner(s, t) !== 'independent' &&
        seatOwner(s, t) !== office.holder &&
        heldByFaith(world, s, t, office.religion),
    );
    const [go, r3] = rollBp(rng, seat ? q.rivalBp : 0);
    rng = r3;
    if (!go) continue;
    const names = office.names ?? [];
    const name = names[(year * 7) % Math.max(1, names.length)] ?? 'Anselm';
    const id = `rival_${office.id}_${year}`;
    const leader = claimLeader(name, year - 55, year, seat!, 0);
    s = addRival(world, s, office, { id, title: office.title ?? '', leader }, null, events);
  }
  return { state: s, rng };
}

// ---- Policy towards other faiths, and rulers who change theirs (R11) ----

export const policyTo = (s: GameState, f: string, faith: string): FaithPolicy =>
  s.faith?.realms[f]?.policies[faith] ?? 'tolerated';
export const policyIndex = (p: FaithPolicy) => FAITH_POLICIES.indexOf(p);

const ruledFaiths = new WeakMap<RealmFaith, readonly string[]>();

/**
 * The faiths a realm has a policy towards or once pressed, in id order (shared and frozen). Speed
 * pass 5: listed once for the realm; it was sorted anew for every one of its towns, at every
 * religious order.
 */
export const faithsUnderPolicy = (rf: RealmFaith): readonly string[] =>
  remembered(
    ruledFaiths,
    rf,
    () => Object.freeze(sortedIds({ ...rf.policies, ...rf.wronged })),
    sameList,
    'faiths under a policy',
  );

/** Faiths of a town whose people live under a policy other than plain toleration, or remember one. */
export function policyParts(
  world: World,
  s: GameState,
  town: string,
): { faith: string; share: number; policy: FaithPolicy; wronged: number }[] {
  const st = s.settlements[town]!;
  const rf = s.faith?.realms[st.owner];
  if (!rf) return [];
  const faiths = faithsUnderPolicy(rf);
  if (!faiths.length) return [];
  const crown = religionOf(world, s, st.owner);
  const years = turnsForYears(world.faith.wrongYears, s.meta.pacing);
  const out = [];
  for (const faith of faiths) {
    const share = st.religion[faith] ?? 0;
    if (!share || faith === crown) continue;
    const left = Math.max(0, (rf.wronged[faith] ?? 0) - s.meta.turn);
    out.push({
      faith,
      share,
      policy: rf.policies[faith] ?? ('tolerated' as const),
      wronged: Math.min(100, Math.trunc((left * 100) / Math.max(1, years))),
    });
  }
  return out;
}

/** Order from movements and from policy towards other faiths, in one town (bp). */
export function rulingOrder(
  world: World,
  s: GameState,
  town: string,
): { kind: 'movement' | 'policy' | 'wronged'; id: string; value: number }[] {
  const q = world.faith;
  const out: { kind: 'movement' | 'policy' | 'wronged'; id: string; value: number }[] = [];
  for (const m of faithOf(s).movements) {
    const value = m.towns[town] ? movementOrder(world, s, m, town) : 0;
    if (value) out.push({ kind: 'movement', id: m.id, value });
  }
  for (const p of policyParts(world, s, town)) {
    const value = Math.trunc((p.share * (q.policyOrderBp[policyIndex(p.policy)] ?? 0)) / 10000);
    if (value) out.push({ kind: 'policy', id: p.faith, value });
    // While they are pressed the policy itself says it all; the memory weighs afterwards.
    const old =
      p.policy === 'pressed' ? 0 : -Math.trunc((p.share * q.wrongOrderBp * p.wronged) / 1000000);
    if (old) out.push({ kind: 'wronged', id: p.faith, value: old });
  }
  return out;
}

/** Tax, learning and growth from movements and policies, in one town. */
export function rulingBonus(world: World, s: GameState): Map<string, Record<string, number>> {
  const q = world.faith;
  const out = new Map<string, Record<string, number>>();
  const add = (town: string, kind: string, value: number) => {
    if (!value) return;
    const m = out.get(town) ?? {};
    m[kind] = (m[kind] ?? 0) + value;
    out.set(town, m);
  };
  for (const m of faithOf(s).movements) {
    const d = movementDef(world, m.id);
    if (!d || m.broken) continue;
    for (const t of sortedIds(m.towns)) {
      const a = s.settlements[t] ? answerOf(m, s.settlements[t]!.owner) : 'suppress';
      if (a === 'suppress') continue;
      for (const e of d.effects)
        if (e.kind !== 'orderBp' && e.kind !== 'conversionBp')
          add(t, e.kind, Math.trunc((e.value * m.towns[t]! * (a === 'adopt' ? 3 : 2)) / 200));
    }
  }
  for (const f of sortedIds(faithOf(s).realms)) {
    if (!sortedIds(faithOf(s).realms[f]!.policies).length) continue;
    for (const t of settlementsOf(s.settlements, f))
      for (const p of policyParts(world, s, t)) {
        const i = policyIndex(p.policy);
        add(t, 'taxBp', Math.trunc((p.share * (q.policyTaxBp[i] ?? 0)) / 10000));
        add(t, 'techDiffusionBp', Math.trunc((p.share * (q.policyLearningBp[i] ?? 0)) / 10000));
        add(t, 'growthBp', Math.trunc((p.share * (q.policyGrowthBp[i] ?? 0)) / 10000));
      }
  }
  return out;
}

/** Pull towards a faith from movements and from the crown's policy (read by `faithPressure`). */
export function rulingPull(
  world: World,
  s: GameState,
  town: string,
): { faith: string; bp: number; source: string }[] {
  const out: { faith: string; bp: number; source: string }[] = [];
  for (const m of faithOf(s).movements) {
    const support = m.towns[town];
    const d = support ? movementDef(world, m.id) : undefined;
    const pull = d?.effects.reduce((n, e) => (e.kind === 'conversionBp' ? n + e.value : n), 0) ?? 0;
    if (pull)
      out.push({ faith: d!.religion, bp: Math.trunc((pull * support!) / 100), source: 'movement' });
  }
  const crown = religionOf(world, s, s.settlements[town]!.owner);
  if (crown)
    for (const p of policyParts(world, s, town)) {
      const bp = world.faith.policyConversionBp[policyIndex(p.policy)] ?? 0;
      if (bp) out.push({ faith: crown, bp: Math.trunc((bp * p.share) / 10000), source: 'policy' });
    }
  return out;
}

/** How the crown's change of faith still weighs on every town (bp, below zero). */
export function upheavalBp(world: World, s: GameState, f: string): number {
  const c = s.faith?.realms[f]?.converted;
  if (!c) return 0;
  const turns = turnsForYears(world.faith.convertYears, s.meta.pacing);
  const left = c.turn + turns - s.meta.turn;
  return left > 0 ? -Math.trunc((world.faith.convertOrderBp * left) / turns) : 0;
}

/** The realm's people by faith, in basis points of all its people. */
export function realmShares(s: GameState, f: string): { faith: string; share: number }[] {
  const sum: Record<string, number> = {};
  let people = 0;
  for (const id of settlementsOf(s.settlements, f)) {
    const st = s.settlements[id]!;
    people += st.population;
    for (const r of sortedIds(st.religion))
      sum[r] = (sum[r] ?? 0) + Math.trunc((st.population * st.religion[r]!) / 10000);
  }
  return sortedIds(sum)
    .map((faith) => ({ faith, share: Math.trunc((sum[faith]! * 10000) / Math.max(1, people)) }))
    .filter((x) => x.share > 0)
    .sort((a, b) => b.share - a.share || (a.faith < b.faith ? -1 : 1));
}

// ---- The command ----

/** What a ruling costs, in coin. */
export function rulingCost(
  world: World,
  s: GameState,
  f: string,
  ruling: RulingKind,
  choice?: string,
): number {
  const q = world.faith;
  const pct =
    ruling === 'movement'
      ? (q.movementCost[MOVEMENT_ANSWERS.indexOf(choice as MovementAnswer)] ?? 0)
      : ruling === 'council' || (ruling === 'schism' && choice === 'union')
        ? q.councilPct
        : 0;
  return pct ? Math.max(q.minCost, Math.trunc((yearIncome(s, f) * pct) / 100)) : 0;
}

/** The first turn a ruling may be given again. */
export function rulingReady(world: World, s: GameState, f: string, key: string): number {
  const used = realmFaith(s, f).used[key];
  return used === undefined ? 0 : used + turnsForYears(world.faith.policyYears, s.meta.pacing);
}

export function validateFaithRuling(world: World, s: GameState, c: FaithRuling): string | null {
  const f = c.factionId;
  if (!world.factions[f] || !s.factions[f]) return 'unknown faction';
  const faith = religionOf(world, s, f)!;
  const rf = realmFaith(s, f);
  const q = world.faith;
  const standing = s.factions[f]!.standing ?? 0;
  const soon = (key: string) =>
    rulingReady(world, s, f, key) > s.meta.turn ? 'too soon to do this again' : null;
  const check = (): string | null => {
    switch (c.ruling) {
      case 'answerCall':
      case 'petition':
      case 'defend':
      case 'spoils':
        return holyChoiceProblem(world, s, c as HolyChoice);
      case 'movement': {
        const m = faithOf(s).movements.find((x) => x.id === c.target);
        if (!m || m.broken || !sortedIds(m.towns).some((t) => s.settlements[t]?.owner === f))
          return 'it has not reached your lands';
        if (!(MOVEMENT_ANSWERS as readonly string[]).includes(c.choice ?? ''))
          return 'choose an answer';
        if (m.answers[f] === c.choice) return 'already so';
        return m.answers[f] ? soon(`movement:${m.id}`) : null;
      }
      case 'schism':
        if (!inSchism(faith)) return 'it does not concern your faith';
        if (c.choice === 'union') {
          if (!faithOf(s).schism.broken) return 'the churches are not divided';
          return standing >= 20 ? soon('schism') : `needs standing 20 (now ${standing})`;
        }
        if (c.choice !== 'soften' && c.choice !== 'worsen') return 'choose an answer';
        return faithOf(s).schism.broken ? 'the churches are already divided' : soon('schism');
      case 'recognise': {
        const office = world.authorities.find((a) => a.id === c.target);
        if (!office || !follows(world, s, office, f)) return 'not an office of your faith';
        if (office.holder === f) return 'you hold that office yourself';
        if (c.choice === 'seat') return rf.recognises ? soon('recognise') : 'already so';
        if (!faithOf(s).rivals[office.id]?.some((x) => x.id === c.choice))
          return 'no such claimant';
        return rf.recognises === c.choice ? 'already so' : soon('recognise');
      }
      case 'council': {
        const office = world.authorities.find((a) => a.id === c.target);
        if (!office || !follows(world, s, office, f)) return 'not an office of your faith';
        return (faithOf(s).rivals[office.id] ?? []).length ? soon('council') : 'no one disputes it';
      }
      case 'policy':
        if (c.target === faith) return 'that is the faith of the crown';
        if (!world.faithForms.some((x) => x.religion === c.target)) return 'unknown faith';
        if (!(FAITH_POLICIES as readonly string[]).includes(c.choice ?? ''))
          return 'unknown policy';
        if (policyTo(s, f, c.target) === c.choice) return 'already so';
        return (rf.policySince[c.target] ?? -Infinity) +
          turnsForYears(q.policyYears, s.meta.pacing) >
          s.meta.turn
          ? 'too soon to do this again'
          : null;
      case 'convert': {
        if (c.target === faith) return 'that is the faith of the crown';
        if (world.authorities.some((a) => a.holder === f))
          return 'the head of a faith cannot leave it';
        if (!s.courts[f]?.ruler) return 'there is no ruler';
        const share = realmShares(s, f).find((x) => x.faith === c.target)?.share ?? 0;
        if (share < q.convertShareBp)
          return `needs ${Math.trunc(q.convertShareBp / 100)}% of your people`;
        return rf.converted &&
          rf.converted.turn + turnsForYears(q.convertCooldown, s.meta.pacing) > s.meta.turn
          ? 'too soon to do this again'
          : null;
      }
    }
  };
  const problem = check();
  if (problem) return problem;
  const cost = rulingCost(world, s, f, c.ruling, c.choice);
  return s.factions[f]!.treasury >= cost ? null : `needs ${cost} coin`;
}

/** The crown takes another faith: standing starts anew, old bonds end, and the realm is uneasy. */
export function convertCrown(world: World, s0: GameState, f: string, to: string): GameState {
  const q = world.faith;
  const from = religionOf(world, s0, f)!;
  const { religion: _old, ...fs } = s0.factions[f]!;
  void _old;
  const home = world.factions[f]!.religion;
  let s: GameState = {
    ...s0,
    factions: sameKeysAs(
      { ...s0.factions, [f]: { ...fs, standing: 0, ...(to === home ? {} : { religion: to }) } },
      s0.factions,
    ),
  };
  const { [to]: _policy, ...policies } = realmFaith(s, f).policies;
  void _policy;
  s = withRealm(s, f, {
    policies,
    orders: [],
    bishops: false,
    censure: 0,
    backing: 0,
    relicAt: null,
    recognises: null,
    blessedUntil: 0,
    dispensationUntil: 0,
    converted: { from, turn: s.meta.turn },
  });
  // Holy wars of the old faith are no longer his.
  s = {
    ...s,
    sanctionedWars: s.sanctionedWars.map((w) =>
      w.religion === from && w.joiners.includes(f) && !w.spoils
        ? { ...w, joiners: w.joiners.filter((j) => j !== f), left: [...w.left, f] }
        : w,
    ),
  };
  for (const g of stableIds(s.factions))
    if (g !== f && religionOf(world, s, g) === from && settlementsOf(s.settlements, g).length)
      s = remember(world, s, g, f, 'leftFaith', q.convertGrudge);
  return changeReputation(s, f, -q.convertReputation);
}

export function applyFaithRuling(
  world: World,
  s0: GameState,
  c: FaithRuling,
): { state: GameState; events: GameEvent[] } {
  const f = c.factionId;
  const q = world.faith;
  if (
    c.ruling === 'answerCall' ||
    c.ruling === 'petition' ||
    c.ruling === 'defend' ||
    c.ruling === 'spoils'
  )
    return applyHolyChoice(world, s0, c as HolyChoice);
  const events: GameEvent[] = [];
  const cost = rulingCost(world, s0, f, c.ruling, c.choice);
  const fs = s0.factions[f]!;
  let s: GameState = {
    ...s0,
    factions: sameKeysAs(
      { ...s0.factions, [f]: { ...fs, treasury: fs.treasury - cost } },
      s0.factions,
    ),
  };
  const rng = deriveRng(
    s.rng,
    salt(`${f}|${c.ruling}|${c.target}|${c.choice ?? ''}|${s.meta.turn}`),
  );
  const mark = (key: string) => {
    s = withRealm(s, f, { used: { ...realmFaith(s, f).used, [key]: s.meta.turn } });
  };
  const standing = fs.standing ?? 0;
  let good = true;
  switch (c.ruling) {
    case 'movement': {
      const m = faithOf(s).movements.find((x) => x.id === c.target)!;
      const answer = c.choice as MovementAnswer;
      mark(`movement:${m.id}`);
      s = withMovement(s, { ...m, answers: { ...m.answers, [f]: answer } });
      const d = movementDef(world, m.id)!;
      // The clergy judge an answer only where the movement troubles them.
      const by = q.movementStanding[MOVEMENT_ANSWERS.indexOf(answer)] ?? 0;
      if (d.religion === religionOf(world, s, f))
        s = shiftStanding(s, f, opposed(d) ? by : Math.max(0, -by), `movement.${answer}`);
      if (answer === 'suppress') s = changeReputation(s, f, -q.suppressReputation);
      break;
    }
    case 'schism': {
      mark('schism');
      if (c.choice === 'union') {
        const [base = 0, per = 0] = q.unionBp;
        [good] = rollBp(rng, Math.min(9000, base + per * standing));
        if (!good) break;
        s = {
          ...s,
          faith: { ...faithOf(s), schism: { tension: q.schismStart, broken: false } },
          history: { ...s.history, flags: s.history.flags.filter((x) => x !== 'schism') },
        };
        s = changeReputation(s, f, q.recognitionReputation);
        events.push({ type: 'SchismHealed', by: f });
        break;
      }
      const by = c.choice === 'soften' ? -q.schismShift : q.schismShift;
      const was = faithOf(s).schism;
      const tension = Math.max(0, Math.min(100, was.tension + by));
      s = { ...s, faith: { ...faithOf(s), schism: { ...was, tension } } };
      // Firm words please one's own clergy; soft ones please the other church's rulers.
      s = shiftStanding(s, f, c.choice === 'soften' ? -2 : 2, `schism.${c.choice}`);
      break;
    }
    case 'recognise':
      mark('recognise');
      s = withRealm(s, f, { recognises: c.choice === 'seat' ? null : c.choice!, censure: 0 });
      s = shiftStanding(
        s,
        f,
        Math.trunc((standing * q.switchStanding) / 100) - standing,
        'recognition',
      );
      break;
    case 'council': {
      mark('council');
      const office = world.authorities.find((a) => a.id === c.target)!;
      const [base = 0, per = 0] = q.councilBp;
      [good] = rollBp(rng, Math.max(500, Math.min(9000, base + per * standing)));
      if (!good) break;
      for (const r of [...(faithOf(s).rivals[office.id] ?? [])])
        s = endRival(world, s, office, r.id, events);
      s = shiftPrestige(world, s, office.id, q.prestige[1]!);
      s = shiftStanding(s, f, q.favourStanding, 'council');
      break;
    }
    case 'policy': {
      const rf = realmFaith(s, f);
      const was = policyTo(s, f, c.target);
      const policies = { ...rf.policies, [c.target]: c.choice as FaithPolicy };
      if (c.choice === 'tolerated') delete policies[c.target];
      const until = s.meta.turn + turnsForYears(q.wrongYears, s.meta.pacing);
      const pressed = c.choice === 'pressed' || was === 'pressed';
      s = withRealm(s, f, {
        policies,
        policySince: { ...rf.policySince, [c.target]: s.meta.turn },
        ...(pressed ? { wronged: { ...rf.wronged, [c.target]: until } } : {}),
      });
      break;
    }
    case 'convert': {
      const from = religionOf(world, s, f)!;
      s = convertCrown(world, s, f, c.target);
      events.push({ type: 'RealmConverted', faction: f, from, to: c.target });
      break;
    }
  }
  events.push({
    type: 'RulingDone',
    faction: f,
    ruling: c.ruling,
    target: c.target,
    choice: c.choice ?? null,
    good,
  });
  return { state: refreshFaith(world, s), events };
}

/** Once a year, after leaders and figures. */
export function yearlyRulings(
  world: World,
  s0: GameState,
  year: number,
  rngIn: RngState,
): { state: GameState; events: GameEvent[]; rng: RngState } {
  const events: GameEvent[] = [];
  const m = yearlyMovements(world, s0, year, rngIn, events);
  const d = yearlySchism(world, m.state, m.rng, events);
  const r = yearlyRivals(world, d.state, year, d.rng, events);
  let s = r.state;
  // Old wrongs are forgotten in time; a claimant long gone is no longer named.
  for (const f of sortedIds(faithOf(s).realms)) {
    const rf = faithOf(s).realms[f]!;
    const over = sortedIds(rf.wronged).filter(
      (x) => rf.wronged[x]! <= s.meta.turn && rf.policies[x] !== 'pressed',
    );
    if (over.length) {
      const wronged = { ...rf.wronged };
      for (const x of over) delete wronged[x];
      s = withRealm(s, f, { wronged });
    }
    const led = rf.recognises ? leaderOf(world, s, f) : null;
    if (
      rf.recognises &&
      !(led && faithOf(s).rivals[led.office.id]?.some((x) => x.id === rf.recognises))
    )
      s = withRealm(s, f, { recognises: null });
  }
  return { state: s, events, rng: r.rng };
}
