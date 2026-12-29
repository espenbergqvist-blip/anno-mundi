/**
 * Phase 18d (R8): holy wars as campaigns. A call has a cause and a goal; each realm of the faith
 * answers it (march, pay, promise or refuse); those who march gather companies of volunteers,
 * pass through each other's lands, suffer on long roads, quarrel, and may turn aside. What each
 * did is counted, and the outcome follows from it: the spoils are shared, the victor settles what
 * becomes of the town, and a failure costs the one who called. The defender has answers too.
 *
 * It replaces the scripted crusade of Phase 15a: history's calls are in `data/faith/calls.json`,
 * each tied to who holds its goal. The rules are the same for every faith.
 */
import { z } from 'zod';
import { dateOfTurn, turnsForYears } from '../calendar.ts';
import { effectiveAttrs } from '../characters/traits.ts';
import { isHuman } from '../diplomacy/deals.ts';
import { remember } from '../diplomacy/memory.ts';
import { withRelation } from '../diplomacy/relations.ts';
import { unitsOfCulture } from '../economy/eligibility.ts';
import { capitalOf, majorityReligion } from '../economy/formulas.ts';
import type { World } from '../economy/world.ts';
import type { GameEvent } from '../events.ts';
import { emerge, fireWorldEvent } from '../events/world.ts';
import { settlementsOf, withPeople } from '../indexes.ts';
import { endWar, startWar, warKeyOf } from '../military/war.ts';
import { deriveRng, rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import {
  faithOf,
  follows,
  realmFaith,
  salt,
  shiftStanding,
  sitesNow,
  withRealm,
  yearIncome,
} from './faith.ts';
import { religionOf } from './realmReligion.ts';
import { authorityOf, changeStanding } from './religion.ts';
import type { CallAnswer, CallReason, SanctionedWar } from './state.ts';

const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

const Id = z.string().min(1);
export const DeclareSanctionedWarSchema = z
  .object({ type: z.literal('DeclareSanctionedWar'), factionId: Id, settlementId: Id })
  .strict();
export const JoinSanctionedWarSchema = z
  .object({ type: z.literal('JoinSanctionedWar'), factionId: Id, warId: Id })
  .strict();
export const LeaveSanctionedWarSchema = z
  .object({ type: z.literal('LeaveSanctionedWar'), factionId: Id, warId: Id })
  .strict();
export const RELIGION_COMMAND_SCHEMAS = [
  DeclareSanctionedWarSchema,
  JoinSanctionedWarSchema,
  LeaveSanctionedWarSchema,
] as const;
export type ReligionCommand =
  | z.infer<typeof DeclareSanctionedWarSchema>
  | z.infer<typeof JoinSanctionedWarSchema>
  | z.infer<typeof LeaveSanctionedWarSchema>;
const TYPES = new Set(['DeclareSanctionedWar', 'JoinSanctionedWar', 'LeaveSanctionedWar']);
export function isReligionCommand(cmd: { type: string }): cmd is ReligionCommand {
  return TYPES.has(cmd.type);
}

export type ReligionEvent =
  | {
      type: 'SanctionedWarDeclared';
      warId: string;
      by: string;
      religion: string;
      target: string;
      targetOwner: string;
      reason: CallReason;
      call: string | null;
    }
  | { type: 'SanctionedWarJoined'; warId: string; faction: string }
  | { type: 'SanctionedWarLeft'; warId: string; faction: string; deserted: number }
  | {
      type: 'SanctionedWarEnded';
      warId: string;
      success: boolean;
      winner: string | null;
      target: string;
      religion: string;
      by: string;
      targetOwner: string;
      /** Coin each realm received, by what it did. */
      shares: Record<string, number>;
      /** It ended by agreement: the roads were opened. */
      agreed: boolean;
    }
  | { type: 'CallAnswered'; warId: string; faction: string; answer: CallAnswer; religion: string }
  | {
      type: 'HolyWarTurned';
      warId: string;
      religion: string;
      from: string;
      to: string;
      newOwner: string;
    }
  | { type: 'HolyWarQuarrel'; warId: string; religion: string; a: string; b: string }
  | {
      type: 'SpoilsSettled';
      warId: string;
      faction: string;
      settlementId: string;
      choice: string;
      to: string | null;
    }
  | {
      type: 'HolyDefence';
      warId: string;
      faction: string;
      what: string;
      good: boolean;
      other: string | null;
    };

/** A legal target: held by another faith, or by a realm of this faith in bad standing. */
export function isSanctionedTarget(
  world: World,
  s: GameState,
  religion: string,
  settlementId: string,
): boolean {
  const st = s.settlements[settlementId];
  if (!st) return false;
  const ownerFaith =
    st.owner === 'independent' ? majorityReligion(st.religion) : religionOf(world, s, st.owner);
  if (ownerFaith !== religion) return true;
  return (
    st.owner !== 'independent' &&
    (s.factions[st.owner]?.standing ?? 0) <= world.religion.badStanding
  );
}

export function activeSanctionedWarAgainst(
  s: GameState,
  joiner: string,
  owner: string,
): SanctionedWar | null {
  return (
    s.sanctionedWars.find(
      (w) => w.joiners.includes(joiner) && w.targetOwner === owner && w.endsTurn >= s.meta.turn,
    ) ?? null
  );
}

export function validateReligionCommand(
  world: World,
  s: GameState,
  cmd: ReligionCommand,
): string | null {
  const fd = world.factions[cmd.factionId];
  if (!fd || !s.factions[cmd.factionId]) return 'unknown faction';
  const faith = religionOf(world, s, cmd.factionId)!;
  if (cmd.type === 'DeclareSanctionedWar') {
    if ((faithOf(s).callReady[faith] ?? 0) > s.meta.turn)
      return 'the people are weary of holy wars';
    if (s.sanctionedWars.some((w) => w.religion === faith && !w.spoils))
      return 'a holy war of your faith is under way';
    if (authorityOf(world, faith)) return 'your faith has its own authority to call one';
    const ruler = s.courts[cmd.factionId]?.ruler
      ? s.characters[s.courts[cmd.factionId]!.ruler!]
      : undefined;
    if (!ruler || effectiveAttrs(world, ruler).piety < world.religion.rulerPietyToCall)
      return `your ruler needs Piety ${world.religion.rulerPietyToCall}`;
    if (!isSanctionedTarget(world, s, faith, cmd.settlementId)) return 'not a lawful target';
    return s.settlements[cmd.settlementId]?.owner === cmd.factionId ? 'that is yours' : null;
  }
  const war = s.sanctionedWars.find((w) => w.id === cmd.warId);
  if (!war || war.spoils || war.endsTurn < s.meta.turn) return 'no such Sanctioned War';
  if (cmd.type === 'JoinSanctionedWar') {
    if (faith !== war.religion) return 'only realms of that faith may join';
    if (war.joiners.includes(cmd.factionId) || war.left.includes(cmd.factionId))
      return 'already answered';
    return war.targetOwner === cmd.factionId ? 'you are its target' : null;
  }
  return war.joiners.includes(cmd.factionId) ? null : 'you have not joined';
}

// ---- Calling and answering ----

/** Why this town is worth a holy war, for a call nobody else explains. */
function reasonFor(world: World, s: GameState, religion: string, target: string): CallReason {
  const owner = s.settlements[target]!.owner;
  if (religionOf(world, s, owner) === religion) return 'censure';
  return sitesNow(world, yearOf(s)).some(
    (x) => x.settlement === target && x.faiths.includes(religion),
  )
    ? 'site'
    : 'border';
}

export function declareSanctionedWar(
  world: World,
  s: GameState,
  by: string,
  religion: string,
  target: string,
  why: CallReason = reasonFor(world, s, religion, target),
  call: string | null = null,
): { state: GameState; event: ReligionEvent } {
  const id = `sw_${s.meta.nextDealId}`;
  const owner = s.settlements[target]!.owner;
  const def = call ? world.holyCalls.find((c) => c.id === call) : undefined;
  const turns = turnsForYears(world.religion.sanctionedYears, s.meta.pacing);
  const road = def?.host ? turnsForYears(world.faith.hostYears, s.meta.pacing) : 0;
  const war: SanctionedWar = {
    id,
    by,
    religion,
    target,
    targetOwner: owner,
    declaredTurn: s.meta.turn,
    endsTurn: s.meta.turn + turns + road,
    joiners: [],
    left: [],
    reason: why,
    call,
    answers: {},
    score: {},
    hostTurn: road ? s.meta.turn + road : null,
    aside: null,
    defences: [],
    spoils: null,
  };
  return {
    state: {
      ...s,
      meta: { ...s.meta, nextDealId: s.meta.nextDealId + 1 },
      sanctionedWars: [...s.sanctionedWars, war],
    },
    event: {
      type: 'SanctionedWarDeclared',
      warId: id,
      by,
      religion,
      target,
      targetOwner: owner,
      reason: why,
      call,
    },
  };
}

function change(s: GameState, id: string, c: Partial<SanctionedWar>): GameState {
  return { ...s, sanctionedWars: s.sanctionedWars.map((w) => (w.id === id ? { ...w, ...c } : w)) };
}

/** Who may be asked to answer: living realms of the faith that are not its target. */
export function askedBy(world: World, s: GameState, war: SanctionedWar): string[] {
  return stableIds(s.factions).filter(
    (f) =>
      f !== war.targetOwner &&
      religionOf(world, s, f) === war.religion &&
      settlementsOf(s.settlements, f).length > 0,
  );
}

const prestigeOf = (world: World, s: GameState, office: string) =>
  faithOf(s).prestige[office] ?? world.faith.prestige[0]!;
export function shiftPrestige(world: World, s: GameState, office: string, by: number): GameState {
  if (!world.authorities.some((a) => a.id === office)) return s;
  const next = Math.max(0, Math.min(100, prestigeOf(world, s, office) + by));
  return { ...s, faith: { ...faithOf(s), prestige: { ...faithOf(s).prestige, [office]: next } } };
}

const treasury = (s: GameState, f: string, by: number): GameState => ({
  ...s,
  factions: { ...s.factions, [f]: { ...s.factions[f]!, treasury: s.factions[f]!.treasury + by } },
});

/** Companies that gather when this realm marches: a realm of a single town has no men to spare. */
export const volunteersOf = (world: World, s: GameState, f: string): number =>
  Math.min(world.faith.volunteerUnits, Math.max(0, settlementsOf(s.settlements, f).length - 1));

/** Companies of the realm's own plain foot, for its capital (or another own town). Volunteers need no barracks. */
function volunteers(world: World, s: GameState, f: string, count: number, at?: string): GameState {
  const home = at ?? capitalOf(world, s.factions, f);
  const sid = home && s.settlements[home]?.owner === f ? home : settlementsOf(s.settlements, f)[0];
  if (!sid) return s;
  const st = s.settlements[sid]!;
  const techs = s.factions[f]!.techs ?? [];
  const foot = unitsOfCulture(world, world.factions[f]?.culture ?? '')
    .filter(
      (u) =>
        u.tags.includes('infantry') &&
        !u.tags.includes('peasant') &&
        (u.fromYear === undefined || u.fromYear <= yearOf(s)) &&
        (!u.requiresTech || techs.includes(u.requiresTech)),
    )
    .sort((a, b) => a.cost - b.cost || (a.id < b.id ? -1 : 1))[0];
  if (!foot) return s;
  const added = Array.from({ length: count }, () => ({ unit: foot.id, men: foot.men }));
  return {
    ...s,
    settlements: { ...s.settlements, [sid]: { ...st, garrison: [...st.garrison, ...added] } },
  };
}

function joinWar(
  world: World,
  s0: GameState,
  warId: string,
  f: string,
): { state: GameState; event: ReligionEvent } {
  const war = s0.sanctionedWars.find((w) => w.id === warId)!;
  const promised = war.answers[f] === 'promise';
  let s = change(s0, warId, {
    joiners: [...war.joiners, f].sort(),
    answers: { ...war.answers, [f]: 'join' },
    score: { ...war.score, [f]: war.score[f] ?? 0 },
  });
  if (war.targetOwner !== 'independent') s = startWar(s, f, war.targetOwner);
  s = volunteers(world, s, f, volunteersOf(world, s, f));
  s = changeStanding(
    s,
    f,
    world.religion.standingJoin - (promised ? world.faith.promiseStanding[0]! : 0),
    'holyWar',
  );
  return { state: s, event: { type: 'SanctionedWarJoined', warId, faction: f } };
}

export function applyReligionCommand(
  world: World,
  s0: GameState,
  cmd: ReligionCommand,
): { state: GameState; events: ReligionEvent[] } {
  let s = s0;
  if (cmd.type === 'DeclareSanctionedWar') {
    const r = declareSanctionedWar(
      world,
      s,
      cmd.factionId,
      religionOf(world, s, cmd.factionId)!,
      cmd.settlementId,
      'ruler',
    );
    const joined = joinWar(world, r.state, r.state.sanctionedWars.at(-1)!.id, cmd.factionId);
    return { state: joined.state, events: [r.event, joined.event] };
  }
  if (cmd.type === 'JoinSanctionedWar') {
    const j = joinWar(world, s, cmd.warId, cmd.factionId);
    return { state: j.state, events: [j.event] };
  }
  // Turning back: men desert and standing falls.
  const war = s.sanctionedWars.find((w) => w.id === cmd.warId)!;
  let deserted = 0;
  const armies = { ...s.armies };
  for (const aid of sortedIds(armies)) {
    const a = armies[aid]!;
    if (a.owner !== cmd.factionId) continue;
    armies[aid] = {
      ...a,
      units: a.units.map((u) => {
        const lost = Math.trunc((u.men * world.religion.desertionBp) / 10000);
        deserted += lost;
        return { ...u, men: Math.max(1, u.men - lost) };
      }),
    };
  }
  s = {
    ...s,
    armies,
    sanctionedWars: s.sanctionedWars.map((w) =>
      w.id === war.id
        ? {
            ...w,
            joiners: w.joiners.filter((j) => j !== cmd.factionId),
            left: [...w.left, cmd.factionId],
          }
        : w,
    ),
  };
  s = changeStanding(s, cmd.factionId, -world.religion.standingJoin, 'turnedBack');
  return {
    state: s,
    events: [{ type: 'SanctionedWarLeft', warId: war.id, faction: cmd.factionId, deserted }],
  };
}

/** What paying for a holy war instead of marching costs a realm. */
export const callPrice = (world: World, s: GameState, f: string) =>
  Math.max(world.faith.minCost, Math.trunc((yearIncome(s, f) * world.faith.payIncomePct) / 100));
export const fortifyPrice = (world: World, s: GameState, f: string) =>
  Math.max(world.faith.minCost, Math.trunc((yearIncome(s, f) * world.faith.fortifyPct) / 100));

export type HolyChoice = {
  factionId: string;
  ruling: 'answerCall' | 'petition' | 'defend' | 'spoils';
  target: string;
  choice?: string | undefined;
  other?: string | undefined;
};

/** The holy war this realm of the faith leads or fights, against `f`. */
const against = (s: GameState, f: string, id: string) =>
  s.sanctionedWars.find((w) => w.id === id && !w.spoils && w.targetOwner === f);

/** Rivals of the same faith who fight the defender but not in the holy war's name. */
export function truceRivals(world: World, s: GameState, f: string, war: SanctionedWar): string[] {
  const faith = religionOf(world, s, f);
  return stableIds(s.factions).filter(
    (g) =>
      g !== f &&
      s.wars.includes(warKeyOf(f, g)) &&
      !war.joiners.includes(g) &&
      religionOf(world, s, g) === faith,
  );
}

/** The town a counter-call would aim at: the largest that a realm of the attackers holds nearby. */
export function counterTarget(
  world: World,
  s: GameState,
  f: string,
  war: SanctionedWar,
): string | null {
  const own = religionOf(world, s, f)!;
  const near = new Set<string>();
  for (const id of settlementsOf(s.settlements, f))
    for (const n of world.neighbours[id] ?? []) near.add(n);
  const list = [...near].filter((id) => {
    const o = s.settlements[id]?.owner;
    return !!o && religionOf(world, s, o) === war.religion && isSanctionedTarget(world, s, own, id);
  });
  const people = (id: string) => s.settlements[id]!.population;
  return list.sort((a, b) => people(b) - people(a) || (a < b ? -1 : 1))[0] ?? null;
}

/** A realm of the victor's faith that history or the data would set over the town, if it is not alive. */
export function newRealmFor(world: World, s: GameState, war: SanctionedWar): string | null {
  const host = world.holyCalls.find((c) => c.id === war.call)?.host;
  const event = host ? world.worldEvents[host] : undefined;
  const known = (event?.params['faction'] as string | undefined) ?? null;
  const fit = (f: string) =>
    !s.factions[f] &&
    world.factions[f]?.religion === war.religion &&
    !s.history?.flags.includes(`spawned:${f}`);
  if (known && fit(known)) return known;
  return (
    sortedIds(world.factions).find((f) => fit(f) && world.factions[f]!.capital === war.target) ??
    null
  );
}

export function holyChoiceProblem(world: World, s: GameState, c: HolyChoice): string | null {
  const f = c.factionId;
  const faith = religionOf(world, s, f)!;
  const coin = s.factions[f]!.treasury;
  const war = s.sanctionedWars.find((w) => w.id === c.target);
  if (c.ruling === 'answerCall') {
    if (!war || war.spoils || war.religion !== faith) return 'no such call';
    if (war.targetOwner === f) return 'you are its target';
    if (war.joiners.includes(f) || war.left.includes(f)) return 'already answered';
    const now = war.answers[f];
    if (now === c.choice || (now && now !== 'silent' && c.choice !== 'pay'))
      return 'already answered';
    if (c.choice === 'pay') {
      if (now === 'pay') return 'already answered';
      return coin >= callPrice(world, s, f) ? null : `needs ${callPrice(world, s, f)} coin`;
    }
    return c.choice === 'promise' || c.choice === 'refuse' ? null : 'choose an answer';
  }
  if (c.ruling === 'petition') {
    const office = authorityOf(world, faith);
    if (!office || !faithOf(s).leaders[office.id] || !follows(world, s, office, f))
      return 'your faith has no one to ask';
    if (office.holder === f) return 'that is yours to call';
    if (s.settlements[c.target]?.owner === f) return 'that is yours';
    if (!isSanctionedTarget(world, s, faith, c.target)) return 'not a lawful target';
    if (s.sanctionedWars.some((w) => w.religion === faith && !w.spoils))
      return 'a holy war of your faith is under way';
    if ((faithOf(s).callReady[faith] ?? 0) > s.meta.turn)
      return 'the people are weary of holy wars';
    const used = realmFaith(s, f).used['petition'];
    if (
      used !== undefined &&
      used + turnsForYears(world.faith.policyYears, s.meta.pacing) > s.meta.turn
    )
      return 'too soon to do this again';
    return realmFaith(s, f).censure > 0 ? 'not while the realm is under censure' : null;
  }
  if (c.ruling === 'defend') {
    const w = against(s, f, c.target);
    if (!w) return 'no holy war is aimed at you';
    if (w.defences.includes(c.choice ?? '')) return 'already done';
    if (c.choice === 'fortify') {
      if (s.settlements[w.target]?.owner !== f) return 'the town is no longer yours';
      return coin >= fortifyPrice(world, s, f) ? null : `needs ${fortifyPrice(world, s, f)} coin`;
    }
    if (c.choice === 'truce')
      return truceRivals(world, s, f, w).includes(c.other ?? '')
        ? null
        : 'you are not at war with them';
    if (c.choice === 'negotiate') {
      if (w.hostTurn !== null) return 'a great host is already on the road';
      return sitesNow(world, yearOf(s)).some(
        (x) => x.settlement === w.target && x.faiths.includes(w.religion),
      )
        ? null
        : 'there is no holy place to open';
    }
    if (c.choice === 'counter') {
      if ((faithOf(s).callReady[faith] ?? 0) > s.meta.turn)
        return 'the people are weary of holy wars';
      if (s.sanctionedWars.some((x) => x.religion === faith && !x.spoils))
        return 'a holy war of your faith is under way';
      if (faith === w.religion) return 'not against your own faith';
      return counterTarget(world, s, f, w) ? null : 'no neighbour of theirs is in reach';
    }
    return 'choose an answer';
  }
  if (!war?.spoils || war.spoils.winner !== f) return 'there is nothing to settle';
  if (s.settlements[war.target]?.owner !== f) return 'the town is no longer yours';
  const last = settlementsOf(s.settlements, f).length <= 1;
  if (c.choice === 'keep') return null;
  if (last) return 'it is your last town';
  if (c.choice === 'return')
    return s.factions[war.spoils.formerOwner] ? null : 'its former owner is gone';
  if (c.choice === 'newRealm')
    return newRealmFor(world, s, war) ? null : 'no one stands ready to rule it';
  if (c.choice === 'give') {
    const to = c.other ?? '';
    return to !== f && !!s.factions[to] && religionOf(world, s, to) === war.religion
      ? null
      : 'choose a realm of your faith';
  }
  return 'choose an answer';
}

export function applyHolyChoice(
  world: World,
  s0: GameState,
  c: HolyChoice,
): { state: GameState; events: GameEvent[] } {
  const f = c.factionId;
  const q = world.faith;
  const events: GameEvent[] = [];
  let s = s0;
  const rng = deriveRng(
    s.rng,
    salt(`${f}|${c.ruling}|${c.target}|${c.choice ?? ''}|${s.meta.turn}`),
  );
  const war = s.sanctionedWars.find((w) => w.id === c.target);
  const faith = religionOf(world, s, f)!;
  if (c.ruling === 'answerCall') {
    const answer = c.choice as CallAnswer;
    s = change(s, war!.id, { answers: { ...war!.answers, [f]: answer } });
    if (answer === 'pay') {
      const price = callPrice(world, s, f);
      s = treasury(s, f, -price);
      s = change(s, war!.id, {
        score: { ...war!.score, [f]: (war!.score[f] ?? 0) + q.scorePoints[3]! },
      });
      s = shiftStanding(s, f, q.payStanding, 'paidHolyWar');
      // What is given goes to those who march.
      for (const j of war!.joiners)
        if (s.factions[j]) s = treasury(s, j, Math.trunc(price / war!.joiners.length));
    } else if (answer === 'promise') s = shiftStanding(s, f, q.promiseStanding[0]!, 'promised');
    else s = shiftStanding(s, f, -q.refuseStanding, 'refusedCall');
    events.push({ type: 'CallAnswered', warId: war!.id, faction: f, answer, religion: faith });
    return { state: s, events };
  }
  if (c.ruling === 'petition') {
    s = withRealm(s, f, { used: { ...realmFaith(s, f).used, petition: s.meta.turn } });
    const [base = 0, per = 0] = q.petitionBp;
    const [yes] = rollBp(
      rng,
      Math.max(0, Math.min(9000, base + per * (s.factions[f]!.standing ?? 0))),
    );
    events.push({
      type: 'RulingDone',
      faction: f,
      ruling: 'petition',
      target: c.target,
      choice: null,
      good: yes,
    });
    if (!yes) return { state: s, events };
    const d = declareSanctionedWar(
      world,
      s,
      authorityOf(world, faith)!.id,
      faith,
      c.target,
      'petition',
    );
    const j = joinWar(world, d.state, d.state.sanctionedWars.at(-1)!.id, f);
    return { state: j.state, events: [...events, d.event, j.event] };
  }
  if (c.ruling === 'defend') {
    const w = war!;
    let good = true;
    let other: string | null = null;
    s = change(s, w.id, { defences: [...w.defences, c.choice!].sort() });
    if (c.choice === 'fortify') {
      s = treasury(s, f, -fortifyPrice(world, s, f));
      s = volunteers(world, s, f, q.fortifyUnits, w.target);
    } else if (c.choice === 'truce') {
      other = c.other!;
      if (isHuman(s, other)) {
        // Another player decides for himself: he receives an offer.
        s = {
          ...s,
          meta: { ...s.meta, nextDealId: s.meta.nextDealId + 1 },
          offers: [
            ...s.offers,
            {
              id: `offer_${s.meta.nextDealId}`,
              from: f,
              to: other,
              items: [{ kind: 'peace' }],
              expiresTurn: s.meta.turn + world.diplomacy.offerTurns,
            },
          ],
        };
      } else {
        [good] = rollBp(rng, q.truceBp);
        if (good) s = makePeace(s, f, other);
      }
    } else if (c.choice === 'counter') {
      const target = counterTarget(world, s, f, w)!;
      other = s.settlements[target]!.owner;
      const office = authorityOf(world, faith);
      const by = office && faithOf(s).leaders[office.id] ? office.id : f;
      const d = declareSanctionedWar(world, s, by, faith, target, 'petition');
      const j = joinWar(world, d.state, d.state.sanctionedWars.at(-1)!.id, f);
      s = j.state;
      events.push(d.event, j.event);
    } else {
      const fought = w.joiners.some((x) => (w.score[x] ?? 0) > 0);
      const [base = 0, more = 0] = q.settleBp;
      [good] = rollBp(rng, base + (fought ? 0 : more));
      s = withRealm(s, f, { access: 'open' });
      if (good) {
        const e = endHolyWar(
          world,
          s,
          s.sanctionedWars.find((x) => x.id === w.id)!,
          true,
        );
        s = e.state;
        events.push(e.event);
      }
    }
    events.push({ type: 'HolyDefence', warId: w.id, faction: f, what: c.choice!, good, other });
    return { state: s, events };
  }
  const done = settleSpoils(world, s, war!, c.choice!, c.other ?? null, rng);
  return done;
}

function makePeace(s: GameState, a: string, b: string): GameState {
  return withRelation(endWar(s, a, b), a, b, (r) => ({
    ...r,
    stance: 'peace',
    sinceTurn: s.meta.turn,
    lastWarTurn: s.meta.turn,
  }));
}

/** The victor settles what becomes of the town. */
function settleSpoils(
  world: World,
  s0: GameState,
  war: SanctionedWar,
  choice: string,
  other: string | null,
  rng: RngState,
): { state: GameState; events: GameEvent[] } {
  const q = world.faith;
  const { winner, formerOwner } = war.spoils!;
  const [given = 0, returned = 0] = q.spoilsStanding;
  const events: GameEvent[] = [];
  let s: GameState = { ...s0, sanctionedWars: s0.sanctionedWars.filter((w) => w.id !== war.id) };
  let to: string | null = null;
  const hand = (owner: string) => {
    const st = s.settlements[war.target]!;
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        [war.target]: {
          ...st,
          owner,
          governor: null,
          governorBonus: null,
          buildQueue: [],
          recruitQueue: [],
          siege: null,
        },
      },
    };
  };
  if (choice === 'give') {
    to = other!;
    hand(to);
    s = remember(world, s, to, winner, 'landGiven', world.memory.landGiven, war.target);
    s = shiftStanding(s, winner, given, 'gaveTown');
  } else if (choice === 'return') {
    to = formerOwner;
    const price = Math.min(
      Math.max(0, s.factions[to]!.treasury),
      Math.trunc((yearIncome(s, to) * q.ransomPct) / 100),
    );
    s = treasury(treasury(s, to, -price), winner, price);
    hand(to);
    if (s.wars.includes(warKeyOf(winner, to))) s = makePeace(s, winner, to);
    s = shiftStanding(s, winner, returned, 'returnedTown');
  } else if (choice === 'newRealm') {
    to = newRealmFor(world, s, war)!;
    // The town leaves the victor's hands first, so the new realm starts at peace with him.
    hand('independent');
    const units = s.settlements[war.target]!.garrison.map((g) => g.unit);
    s = emerge(world, s, to, war.target, units, q.minCost * 8, rng, [formerOwner]).state;
    s = shiftStanding(s, winner, given, 'gaveTown');
    if (s.factions[to])
      s = withRelation(s, winner, to, (r) => ({
        ...r,
        stance: 'alliance',
        sinceTurn: s.meta.turn,
      }));
  }
  events.push({
    type: 'SpoilsSettled',
    warId: war.id,
    faction: winner,
    settlementId: war.target,
    choice,
    to,
  });
  return { state: s, events };
}

// ---- The course of a holy war ----

/** Ends one, for good or ill, and lets the faith rest. */
function endHolyWar(
  world: World,
  s0: GameState,
  war: SanctionedWar,
  agreed: boolean,
): { state: GameState; event: ReligionEvent } {
  const q = world.faith;
  let s: GameState = { ...s0, sanctionedWars: s0.sanctionedWars.filter((w) => w.id !== war.id) };
  const years = agreed ? q.fatigueYears[0]! : q.fatigueYears[1]!;
  s = rest(s, war.religion, years);
  if (agreed)
    for (const j of war.joiners)
      if (
        s.factions[j] &&
        s.factions[war.targetOwner] &&
        s.wars.includes(warKeyOf(j, war.targetOwner)) &&
        !isHuman(s, j)
      )
        s = makePeace(s, j, war.targetOwner);
  if (!agreed) {
    s = shiftPrestige(world, s, war.by, -q.prestige[2]!);
    // A ruler who called it himself answers for its failure.
    if (s.factions[war.by]) s = shiftStanding(s, war.by, -q.prestige[2]!, 'failedHolyWar');
  }
  return {
    state: s,
    event: {
      type: 'SanctionedWarEnded',
      warId: war.id,
      success: false,
      winner: null,
      target: war.target,
      religion: war.religion,
      by: war.by,
      targetOwner: war.targetOwner,
      shares: {},
      agreed,
    },
  };
}
const rest = (s: GameState, faith: string, years: number): GameState => ({
  ...s,
  faith: {
    ...faithOf(s),
    callReady: {
      ...faithOf(s).callReady,
      [faith]: s.meta.turn + turnsForYears(years, s.meta.pacing),
    },
  },
});

/** Counts what the turn's battles and captures did for each holy war. */
function countDeeds(world: World, s: GameState, events: readonly GameEvent[]): GameState {
  const [battle = 0, town = 0, goal = 0] = world.faith.scorePoints;
  const wars = s.sanctionedWars.map((w) => {
    if (w.spoils || !w.joiners.length) return w;
    const score = { ...w.score };
    let changed = false;
    const add = (f: string, n: number) => {
      score[f] = (score[f] ?? 0) + n;
      changed = true;
    };
    for (const e of events) {
      if (e.type === 'Battle') {
        const won = e.winner === 'attacker' ? e.attacker : e.defender;
        const lost = e.winner === 'attacker' ? e.defender : e.attacker;
        if (lost === w.targetOwner && w.joiners.includes(won)) add(won, battle);
      } else if (e.type === 'SettlementCaptured' && w.joiners.includes(e.to)) {
        if (e.settlementId === w.target) add(e.to, goal);
        else if (e.from === w.targetOwner) add(e.to, town);
      }
    }
    return changed ? { ...w, score } : w;
  });
  return wars.some((w, i) => w !== s.sanctionedWars[i]) ? { ...s, sanctionedWars: wars } : s;
}

/** Hunger and sickness for armies of a holy war far from any town of their own. */
function longRoads(world: World, s: GameState): GameState {
  const marching = new Set(s.sanctionedWars.filter((w) => !w.spoils).flatMap((w) => w.joiners));
  const cols = world.map?.cols ?? 0;
  if (!marching.size || !cols) return s;
  const armies = { ...s.armies };
  let changed = false;
  for (const id of sortedIds(armies)) {
    const a = armies[id]!;
    if (!marching.has(a.owner)) continue;
    const near = settlementsOf(s.settlements, a.owner).some((t) => {
      const at = world.settlementTile[t];
      if (at === undefined) return false;
      const dc = Math.abs((at % cols) - (a.tile % cols));
      const dr = Math.abs(Math.trunc(at / cols) - Math.trunc(a.tile / cols));
      return Math.max(Math.min(dc, cols - dc), dr) <= world.faith.supplyTiles;
    });
    if (near) continue;
    changed = true;
    armies[id] = {
      ...a,
      units: a.units.map((u) => ({
        ...u,
        men: Math.max(1, u.men - Math.trunc((u.men * world.faith.supplyLossBp) / 10000)),
      })),
    };
  }
  return changed ? { ...s, armies } : s;
}

/** The great host arrives: a realm of its own, or fresh companies for the one it founded before. */
function hostArrives(
  world: World,
  s0: GameState,
  war: SanctionedWar,
  rngIn: RngState,
): { state: GameState; events: GameEvent[]; rng: RngState } {
  let s = change(s0, war.id, { hostTurn: null });
  let rng = rngIn;
  const events: GameEvent[] = [];
  const def = world.worldEvents[world.holyCalls.find((c) => c.id === war.call)?.host ?? ''];
  if (!def) return { state: s, events, rng };
  const realm = def.params['faction'] as string;
  const units = ((def.params['units'] as string[] | undefined) ?? []).filter((u) => world.units[u]);
  const helpers = sortedIds(war.answers).filter(
    (f) => war.answers[f] === 'join' || war.answers[f] === 'pay',
  ).length;
  let more = helpers * world.faith.hostExtraUnits;
  if (!s.factions[realm]) {
    if (s.history.flags.includes(`spawned:${realm}`)) return { state: s, events, rng };
    // A defender who fortified, and realms of the caller's own faith, are passed by.
    const avoid = new Set(
      stableIds(s.factions).filter(
        (f) =>
          religionOf(world, s, f) === war.religion ||
          (f === war.targetOwner && war.defences.includes('fortify')),
      ),
    );
    const fired = fireWorldEvent(world, s, def, rng, avoid);
    s = fired.state;
    rng = fired.rng;
    events.push(...fired.events);
    if (!s.factions[realm]) return { state: s, events, rng };
  } else more += Math.trunc(units.length / 2);
  const home = settlementsOf(s.settlements, realm)[0];
  if (home && units.length && more > 0) {
    const st = s.settlements[home]!;
    const added = Array.from({ length: more }, (_, i) => units[i % units.length]!).map((u) => ({
      unit: u,
      men: world.units[u]!.men,
    }));
    s = {
      ...s,
      settlements: { ...s.settlements, [home]: { ...st, garrison: [...st.garrison, ...added] } },
    };
  }
  if (
    home &&
    !war.joiners.includes(realm) &&
    realm !== war.targetOwner &&
    religionOf(world, s, realm) === war.religion
  ) {
    s = change(s, war.id, {
      joiners: [...war.joiners, realm].sort(),
      answers: { ...war.answers, [realm]: 'join' },
      score: { ...war.score, [realm]: world.faith.scorePoints[1]! },
    });
    if (s.settlements[war.target]?.owner === war.targetOwner && s.factions[war.targetOwner])
      s = startWar(s, realm, war.targetOwner);
    events.push({ type: 'SanctionedWarJoined', warId: war.id, faction: realm });
  }
  return { state: s, events, rng };
}

/** Another goal near those who march (R8: an army that turns aside). */
function anotherGoal(world: World, s: GameState, war: SanctionedWar): string | null {
  const near = new Set<string>();
  for (const j of war.joiners)
    for (const id of settlementsOf(s.settlements, j))
      for (const n of world.neighbours[id] ?? []) near.add(n);
  const people = (id: string) => s.settlements[id]!.population;
  return (
    [...near]
      .filter((id) => id !== war.target && isSanctionedTarget(world, s, war.religion, id))
      .filter((id) => religionOf(world, s, s.settlements[id]!.owner) !== war.religion)
      .sort((a, b) => people(b) - people(a) || (a < b ? -1 : 1))[0] ?? null
  );
}

/**
 * Every turn: deeds are counted; hosts arrive; a holy war succeeds when its goal falls to a realm
 * of the faith, or runs out. Every year: long roads, quarrels, turning aside, broken promises and
 * silence; and new calls, history's and others.
 */
export function resolveSanctionedWars(
  world: World,
  s0: GameState,
  newYear: boolean,
  rngIn: RngState,
  turnEvents: readonly GameEvent[] = [],
): { state: GameState; events: GameEvent[]; rng: RngState } {
  let s = countDeeds(world, s0, turnEvents);
  let rng = rngIn;
  const events: GameEvent[] = [];
  for (const { id } of s.sanctionedWars) {
    let war = s.sanctionedWars.find((w) => w.id === id);
    if (!war) continue;
    if (war.spoils) {
      // Nothing settled in time: the victor keeps the town. A town lost again needs no settling.
      const { winner, untilTurn } = war.spoils;
      if (s.settlements[war.target]?.owner !== winner)
        s = { ...s, sanctionedWars: s.sanctionedWars.filter((w) => w.id !== id) };
      else if (untilTurn <= s.meta.turn) {
        const r = settleSpoils(world, s, war, 'keep', null, rng);
        s = r.state;
        events.push(...r.events);
      }
      continue;
    }
    if (war.hostTurn !== null && war.hostTurn <= s.meta.turn) {
      const h = hostArrives(world, s, war, rng);
      s = h.state;
      rng = h.rng;
      events.push(...h.events);
      war = s.sanctionedWars.find((w) => w.id === id)!;
    }
    const owner = s.settlements[war.target]?.owner;
    if (owner && owner !== war.targetOwner && religionOf(world, s, owner) === war.religion) {
      const won = succeed(world, s, war, owner);
      s = won.state;
      events.push(won.event);
      continue;
    }
    // The goal has passed to someone else of another faith: the call follows it.
    if (owner && owner !== war.targetOwner) {
      s = change(s, id, { targetOwner: owner });
      for (const j of war.joiners)
        if (owner !== 'independent' && owner !== j && s.factions[j] && !isHuman(s, j))
          s = startWar(s, j, owner);
      war = s.sanctionedWars.find((w) => w.id === id)!;
    }
    if (war.endsTurn < s.meta.turn) {
      const e = endHolyWar(world, s, war, false);
      s = e.state;
      events.push(e.event);
      continue;
    }
    if (newYear) {
      const y = yearOfWar(world, s, war, rng);
      s = y.state;
      rng = y.rng;
      events.push(...y.events);
    }
  }
  if (!newYear) return { state: s, events, rng };
  s = longRoads(world, s);
  const c = newCalls(world, s, rng);
  return { state: c.state, events: [...events, ...c.events], rng: c.rng };
}

/** The goal is taken: honour, spoils by what each did, and the town's future to settle. */
function succeed(
  world: World,
  s0: GameState,
  war: SanctionedWar,
  winner: string,
): { state: GameState; event: ReligionEvent } {
  const q = world.faith;
  let s = s0;
  const list = [...new Set([...sortedIds(war.score), winner])].filter((f) => s.factions[f]).sort();
  const points = (f: string) =>
    (war.score[f] ?? 0) + (f === winner && !war.score[f] ? q.scorePoints[2]! : 0);
  const total = Math.max(
    1,
    list.reduce((n, f) => n + points(f), 0),
  );
  const shares: Record<string, number> = {};
  for (const f of list) {
    const coin = Math.trunc((q.spoilsCoin * points(f)) / total);
    if (coin <= 0) continue;
    shares[f] = coin;
    s = treasury(s, f, coin);
  }
  // The victor's ruler gains Piety.
  const rid = s.courts[winner]?.ruler;
  if (rid && s.characters[rid]) {
    const c = s.characters[rid]!;
    s = {
      ...s,
      characters: withPeople(s.characters, {
        [rid]: { ...c, attrs: { ...c.attrs, piety: Math.min(10, c.attrs.piety + 1) } },
      }),
    };
  }
  s = shiftPrestige(world, s, war.by, q.prestige[1]!);
  s = rest(s, war.religion, q.fatigueYears[0]!);
  s = change(s, war.id, {
    spoils: {
      winner,
      formerOwner: war.targetOwner,
      untilTurn: s.meta.turn + turnsForYears(q.spoilsYears, s.meta.pacing),
    },
  });
  return {
    state: s,
    event: {
      type: 'SanctionedWarEnded',
      warId: war.id,
      success: true,
      winner,
      target: war.target,
      religion: war.religion,
      by: war.by,
      targetOwner: war.targetOwner,
      shares,
      agreed: false,
    },
  };
}

function yearOfWar(
  world: World,
  s0: GameState,
  war: SanctionedWar,
  rngIn: RngState,
): { state: GameState; events: GameEvent[]; rng: RngState } {
  const q = world.faith;
  let s = s0;
  let rng = rngIn;
  const events: GameEvent[] = [];
  const since = (years: number) =>
    s.meta.turn >= war.declaredTurn + turnsForYears(years, s.meta.pacing);
  // Promises not kept, and silence.
  const led = world.authorities.some((a) => a.id === war.by);
  const answers = { ...war.answers };
  for (const f of askedBy(world, s, war)) {
    if (answers[f] === 'promise' && since(q.promiseYears) && !war.joiners.includes(f)) {
      answers[f] = 'refuse';
      s = shiftStanding(s, f, -q.promiseStanding[1]!, 'brokenPromise');
    } else if (!answers[f] && since(q.answerYears)) {
      answers[f] = 'silent';
      if (led && f !== world.authorities.find((a) => a.id === war.by)?.holder)
        s = shiftStanding(s, f, -q.refuseStanding, 'refusedCall');
    }
  }
  s = change(s, war.id, { answers });
  if (war.joiners.length >= 2) {
    const [quarrel, r1] = rollBp(rng, q.quarrelBp);
    rng = r1;
    if (quarrel) {
      // The two who have done most fall out.
      const [a, b] = [...war.joiners].sort(
        (x, y) => (war.score[y] ?? 0) - (war.score[x] ?? 0) || (x < y ? -1 : 1),
      ) as [string, string];
      s = remember(world, s, a, b, 'quarrel', q.quarrelGrudge, war.target);
      s = remember(world, s, b, a, 'quarrel', q.quarrelGrudge, war.target);
      events.push({ type: 'HolyWarQuarrel', warId: war.id, religion: war.religion, a, b });
    }
  }
  if (war.joiners.length && !war.aside && war.hostTurn === null) {
    const [turns, r2] = rollBp(rng, q.turnAsideBp);
    rng = r2;
    const to = turns ? anotherGoal(world, s, war) : null;
    if (to) {
      const owner = s.settlements[to]!.owner;
      // A player is never carried into a new war: he may answer the changed call anew.
      const stay = war.joiners.filter((j) => !isHuman(s, j) && j !== owner);
      const kept = { ...s.sanctionedWars.find((w) => w.id === war.id)!.answers };
      for (const j of war.joiners) if (!stay.includes(j)) delete kept[j];
      s = change(s, war.id, {
        target: to,
        targetOwner: owner,
        aside: war.target,
        joiners: stay,
        answers: kept,
        defences: [],
      });
      if (owner !== 'independent') for (const j of stay) s = startWar(s, j, owner);
      s = shiftPrestige(world, s, war.by, -Math.trunc(q.prestige[2]! / 2));
      events.push({
        type: 'HolyWarTurned',
        warId: war.id,
        religion: war.religion,
        from: war.target,
        to,
        newOwner: owner,
      });
    }
  }
  return { state: s, events, rng };
}

/** History's calls where their conditions hold, then calls nobody foresaw. */
function newCalls(
  world: World,
  s0: GameState,
  rngIn: RngState,
): { state: GameState; events: GameEvent[]; rng: RngState } {
  let s = s0;
  let rng = rngIn;
  const events: GameEvent[] = [];
  const year = yearOf(s);
  const busy = (faith: string) => s.sanctionedWars.some((w) => w.religion === faith && !w.spoils);
  const weary = (faith: string) => (faithOf(s).callReady[faith] ?? 0) > s.meta.turn;
  const officeFor = (faith: string) => {
    const o = authorityOf(world, faith);
    return o && faithOf(s).leaders[o.id] ? o.id : null;
  };
  for (const c of world.holyCalls) {
    if (year < c.fromYear || year > c.toYear || faithOf(s).called.includes(c.id)) continue;
    if (!c.certain && (busy(c.religion) || weary(c.religion))) continue;
    const by = officeFor(c.religion);
    const target = c.targets.find(
      (t) =>
        s.settlements[t] &&
        !s.settlements[t]!.dormant &&
        isSanctionedTarget(world, s, c.religion, t),
    );
    if (!by || !target) continue;
    const [go, r1] = rollBp(rng, c.certain && year === c.toYear ? 10000 : c.chancePerYearBp);
    rng = r1;
    if (!go) continue;
    const d = declareSanctionedWar(world, s, by, c.religion, target, 'history', c.id);
    s = { ...d.state, faith: { ...faithOf(d.state), called: [...faithOf(d.state).called, c.id] } };
    events.push(d.event);
  }
  for (const auth of world.authorities) {
    if (auth.callsWars === false || !faithOf(s).leaders[auth.id]) continue;
    if (busy(auth.religion) || weary(auth.religion)) continue;
    const target = chooseTarget(world, s, auth.religion);
    if (!target) continue;
    const [go, r1] = rollBp(rng, world.religion.sanctionedChanceBp);
    rng = r1;
    if (!go) continue;
    const d = declareSanctionedWar(world, s, auth.id, auth.religion, target);
    s = d.state;
    events.push(d.event);
  }
  return { state: s, events, rng };
}

/** The most populous lawful target next to the faith's lands, or a bad-standing realm's capital. */
export function chooseTarget(world: World, s: GameState, religion: string): string | null {
  const faithful = stableIds(s.settlements).filter((id) => {
    const o = s.settlements[id]!.owner;
    return o !== 'independent' && religionOf(world, s, o) === religion;
  });
  if (!faithful.length) return null;
  const candidates = new Set<string>();
  for (const id of faithful)
    for (const n of world.neighbours[id] ?? [])
      if (isSanctionedTarget(world, s, religion, n)) candidates.add(n);
  for (const f of sortedIds(s.factions))
    if (
      religionOf(world, s, f) === religion &&
      (s.factions[f]!.standing ?? 0) <= world.religion.badStanding
    ) {
      const cap = capitalOf(world, s.factions, f);
      if (cap && s.settlements[cap]?.owner === f) candidates.add(cap);
    }
  // Phase 18b: a holy site in other hands weighs as much as many more people.
  const holy = new Map<string, number>();
  for (const x of sitesNow(world, yearOf(s)))
    if (x.faiths.includes(religion))
      holy.set(x.settlement, (holy.get(x.settlement) ?? 0) + x.rank * world.faith.siteTargetPeople);
  const worth = (id: string) => s.settlements[id]!.population + (holy.get(id) ?? 0);
  return [...candidates].sort((a, b) => worth(b) - worth(a) || (a < b ? -1 : 1))[0] ?? null;
}
