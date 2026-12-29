/**
 * Deals (brief §5.10): bundles of offerable items, how an AI values them,
 * whether it accepts (value adjusted by attitude must beat a threshold; the
 * screen shows Unlikely / Possible / Likely from the same function), and how
 * an accepted deal is carried out.
 */
import { giftGratitude, remember } from './memory.ts';
import { z } from 'zod';
import { dateOfTurn, turnsForYears } from '../calendar.ts';
import type { Balance } from '../data/schemas.ts';
import { capitalOf, settlementIncomeYear } from '../economy/formulas.ts';
import type { World } from '../economy/world.ts';
import { shareKnowledge } from '../knowledge.ts';
import { endWar, isLosing, startWar, yearsAtWar } from '../military/war.ts';
import type { GameState } from '../state.ts';
import { replacedSome, sortedIds, stableIds } from '../util/sortedIds.ts';
import { armiesOf, settlementsOf, withPeople } from '../indexes.ts';
import { attitude } from './attitude.ts';
import { inContact } from './reach.ts';
import {
  alliesOf,
  changeReputation,
  overlordOf,
  pairKey,
  relationOf,
  stanceOf,
  withRelation,
} from './relations.ts';

const Id = z.string().min(1);
export const DealItemSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('peace') }).strict(),
  z.object({ kind: z.literal('ceasefire') }).strict(),
  z.object({ kind: z.literal('alliance') }).strict(),
  z.object({ kind: z.literal('tradeRights') }).strict(),
  z.object({ kind: z.literal('access'), grantor: Id }).strict(),
  z.object({ kind: z.literal('mapInfo') }).strict(),
  z
    .object({
      kind: z.literal('payment'),
      from: Id,
      amount: z.number().int().min(1).max(10_000_000),
      /** 0 = once now; otherwise every year for this many years. */
      years: z.number().int().min(0).max(20),
    })
    .strict(),
  z.object({ kind: z.literal('overlordship'), overlord: Id }).strict(),
  z.object({ kind: z.literal('marriage'), a: Id, b: Id }).strict(),
  z.object({ kind: z.literal('settlement'), from: Id, settlementId: Id }).strict(),
  z.object({ kind: z.literal('joinWar'), who: Id, against: Id }).strict(),
  z.object({ kind: z.literal('breakAlliance'), who: Id, with: Id }).strict(),
]);
export type DealItem = z.infer<typeof DealItemSchema>;

export const ProposeDealSchema = z
  .object({
    type: z.literal('ProposeDeal'),
    factionId: Id,
    target: Id,
    items: z.array(DealItemSchema).min(1).max(8),
  })
  .strict();
export const AnswerOfferSchema = z
  .object({ type: z.literal('AnswerOffer'), factionId: Id, offerId: Id, accept: z.boolean() })
  .strict();
export type ProposeDeal = z.infer<typeof ProposeDealSchema>;
export type AnswerOffer = z.infer<typeof AnswerOfferSchema>;

/** A deal waiting for a human player's answer. */
export interface DealOffer {
  id: string;
  from: string;
  to: string;
  items: DealItem[];
  expiresTurn: number;
}

export interface DiplomacyRules {
  acceptThreshold: number;
  likelyMargin: number;
  attitudeWeight: number;
  peacePerYear: number;
  peaceLosing: number;
  peaceWinning: number;
  allianceAttitudeMin: number;
  tradeRightsValue: number;
  accessValue: number;
  mapInfoValue: number;
  paymentYearsPct: number;
  vassalPenalty: number;
  fearPerStrength: number;
  marriageValue: number;
  settlementIncomeYears: number;
  joinWarCost: number;
  breakTreatyRep: readonly number[];
  sackRep: number;
  /** Owner request (23 December 2026): reputation lost for a massacre. */
  massacreRep: number;
  assassinRep: number;
  vassalTributePct: number;
  ceasefireYears: number;
  offerTurns: number;
  /** Diplomatic reach (owner request, Phase 6b): km from a settlement, plus per road and market level. */
  reachKm: number;
  reachKmPerRoad: number;
  reachKmPerMarket: number;
  /** Sea reach in tiles from a harbour, plus this many per harbour level. */
  reachSeaTiles: number;
}

export const DEFAULT_DIPLOMACY_RULES: DiplomacyRules = {
  acceptThreshold: 0,
  likelyMargin: 300,
  attitudeWeight: 10,
  peacePerYear: 150,
  peaceLosing: 800,
  peaceWinning: 600,
  allianceAttitudeMin: 30,
  tradeRightsValue: 150,
  accessValue: 120,
  mapInfoValue: 60,
  paymentYearsPct: 70,
  vassalPenalty: 3000,
  fearPerStrength: 600,
  marriageValue: 250,
  settlementIncomeYears: 8,
  joinWarCost: 400,
  breakTreatyRep: [15, 25, 35, 40],
  sackRep: 5,
  massacreRep: 20,
  assassinRep: 10,
  vassalTributePct: 15,
  ceasefireYears: 4,
  offerTurns: 2,
  reachKm: 800,
  reachKmPerRoad: 200,
  reachKmPerMarket: 100,
  reachSeaTiles: 60,
};

export const DIPLOMACY_KEYS: readonly (keyof DiplomacyRules)[] = [
  'acceptThreshold',
  'likelyMargin',
  'attitudeWeight',
  'peacePerYear',
  'peaceLosing',
  'peaceWinning',
  'allianceAttitudeMin',
  'tradeRightsValue',
  'accessValue',
  'mapInfoValue',
  'paymentYearsPct',
  'vassalPenalty',
  'fearPerStrength',
  'marriageValue',
  'settlementIncomeYears',
  'joinWarCost',
  'breakTreatyRep',
  'sackRep',
  'massacreRep',
  'assassinRep',
  'vassalTributePct',
  'ceasefireYears',
  'offerTurns',
  'reachKm',
  'reachKmPerRoad',
  'reachKmPerMarket',
  'reachSeaTiles',
];

export function diplomacyRulesFrom(balance: Balance): DiplomacyRules {
  const v = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing ${k}`);
    return e.value;
  };
  const out = { ...DEFAULT_DIPLOMACY_RULES } as Record<string, number | readonly number[]>;
  for (const key of DIPLOMACY_KEYS) out[key] = v(`diplomacy.${key}`);
  return out as unknown as DiplomacyRules;
}

const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

function strength(world: World, s: GameState, f: string): number {
  let total = 1;
  const add = (units: readonly { unit: string; men: number }[]) => {
    for (const u of units) {
      const d = world.units[u.unit];
      if (d) total += u.men * (d.attack + d.defence + d.armour + d.missile + 1);
    }
  };
  for (const id of settlementsOf(s.settlements, f)) add(s.settlements[id]!.garrison);
  for (const id of armiesOf(s.armies, f)) add(s.armies[id]!.units);
  return total;
}

function settlementValue(world: World, s: GameState, id: string): number {
  const inc = settlementIncomeYear(world, s.settlements, id, undefined, s.factions).net;
  const capital = capitalOf(world, s.factions, s.settlements[id]?.owner ?? '') === id;
  return (
    Math.max(100, inc) * world.diplomacy.settlementIncomeYears * (capital ? 3 : 1) +
    Math.trunc((s.settlements[id]?.population ?? 0) / 20)
  );
}

const adultUnmarried = (s: GameState, id: string, faction: string, coa: number) => {
  const c = s.characters[id];
  return (
    !!c &&
    c.faction === faction &&
    c.deathYear === null &&
    !c.spouse &&
    c.family &&
    yearOf(s) - c.birthYear >= coa
  );
};

/** Null when the item is possible between proposer and receiver, otherwise why not. */
export function itemProblem(
  world: World,
  s: GameState,
  proposer: string,
  receiver: string,
  item: DealItem,
): string | null {
  const parties = [proposer, receiver];
  const atWar = stanceOf(s, proposer, receiver) === 'war';
  const r = relationOf(s, proposer, receiver);
  switch (item.kind) {
    case 'peace':
    case 'ceasefire':
      return atWar ? null : 'not at war';
    case 'alliance':
      if (atWar) return 'at war';
      return r.stance === 'alliance' || r.stance === 'overlordship' ? 'already bound' : null;
    case 'tradeRights':
      if (atWar) return 'at war';
      return r.tradeRights ? 'already trading' : null;
    case 'access':
      if (!parties.includes(item.grantor)) return 'only the two parties can grant access';
      if (atWar) return 'at war';
      return r.access.includes(item.grantor) ? 'already granted' : null;
    case 'mapInfo':
      if (atWar) return 'at war';
      return r.mapInfo ? 'already shared' : null;
    case 'payment': {
      if (!parties.includes(item.from)) return 'only the two parties can pay';
      const t = s.factions[item.from]?.treasury ?? 0;
      return item.years === 0 && t < item.amount ? 'not enough coin' : null;
    }
    case 'overlordship': {
      if (!parties.includes(item.overlord)) return 'only the two parties can be overlord';
      const vassal = item.overlord === proposer ? receiver : proposer;
      if (overlordOf(s, vassal) || overlordOf(s, item.overlord)) return 'already a vassal';
      return r.stance === 'overlordship' ? 'already bound' : null;
    }
    case 'marriage': {
      const ca = s.characters[item.a];
      const cb = s.characters[item.b];
      if (!ca || !cb) return 'no such person';
      const fa = ca.faction;
      const fb = cb.faction;
      if (!((fa === proposer && fb === receiver) || (fa === receiver && fb === proposer)))
        return 'one person from each house';
      if (ca.female === cb.female) return 'a marriage needs a man and a woman';
      const coa = (f: string) =>
        world.cultures[world.factions[f]?.culture ?? '']?.comingOfAge ?? 16;
      return adultUnmarried(s, ca.id, fa, coa(fa)) && adultUnmarried(s, cb.id, fb, coa(fb))
        ? null
        : 'both must be grown, unmarried members of their families';
    }
    case 'settlement': {
      if (!parties.includes(item.from)) return 'only the two parties can give a settlement';
      return s.settlements[item.settlementId]?.owner === item.from ? null : 'not held by that side';
    }
    case 'joinWar': {
      if (!parties.includes(item.who)) return 'only the two parties can be asked to join';
      const other = item.who === proposer ? receiver : proposer;
      if (parties.includes(item.against) || !s.factions[item.against])
        return 'choose a third realm';
      if (stanceOf(s, other, item.against) !== 'war')
        return 'the other side is not at war with them';
      return stanceOf(s, item.who, item.against) === 'war' ? 'already at war with them' : null;
    }
    case 'breakAlliance': {
      if (!parties.includes(item.who)) return 'only the two parties can break an alliance';
      return alliesOf(s, item.who).includes(item.with) ? null : 'no such alliance';
    }
  }
}

export interface DealValue {
  /** Value to the receiver, item by item (coin-equivalent). */
  parts: { item: DealItem; value: number }[];
  attitude: number;
  fear: number;
  total: number;
  accepts: boolean;
  likelihood: 'unlikely' | 'possible' | 'likely';
}

/** How the receiver values a deal. Deterministic; the same function decides and previews. */
export function valueDeal(
  world: World,
  s: GameState,
  proposer: string,
  receiver: string,
  items: readonly DealItem[],
): DealValue {
  const d = world.diplomacy;
  const att = attitude(world, s, receiver, proposer).total;
  const ratio100 = Math.trunc((strength(world, s, proposer) * 100) / strength(world, s, receiver));
  const parts = items.map((item) => ({
    item,
    value: itemValue(world, s, proposer, receiver, item, att, ratio100),
  }));
  // A much stronger proposer is harder to refuse — but only for demands: fear can offset what the
  // receiver gives up, never buy its friendship (an alliance stays a matter of attitude).
  const givenUp = Math.max(
    0,
    -parts
      .filter((p) => p.value < 0 && isDemand(p.item, receiver))
      .reduce((t, p) => t + p.value, 0),
  );
  const rawFear = ratio100 > 150 ? Math.trunc(((ratio100 - 150) * d.fearPerStrength) / 100) : 0;
  const fear = Math.min(rawFear, givenUp);
  const total = parts.reduce((t, p) => t + p.value, 0) + att * d.attitudeWeight + fear;
  const margin = total - d.acceptThreshold;
  const blocked = items.some((i) => itemProblem(world, s, proposer, receiver, i) !== null);
  const accepts = !blocked && margin > 0;
  return {
    parts,
    attitude: att,
    fear,
    total,
    accepts,
    likelihood: !accepts ? 'unlikely' : margin >= d.likelyMargin ? 'likely' : 'possible',
  };
}

/** Items in which the receiver gives something up to the proposer. */
function isDemand(item: DealItem, receiver: string): boolean {
  switch (item.kind) {
    case 'payment':
      return item.from === receiver;
    case 'settlement':
      return item.from === receiver;
    case 'access':
      return item.grantor === receiver;
    case 'overlordship':
      return item.overlord !== receiver;
    default:
      return false;
  }
}

function itemValue(
  world: World,
  s: GameState,
  proposer: string,
  receiver: string,
  item: DealItem,
  att: number,
  ratio100: number,
): number {
  const d = world.diplomacy;
  switch (item.kind) {
    case 'peace':
    case 'ceasefire': {
      const years = yearsAtWar(s, receiver, proposer);
      let v = years * d.peacePerYear;
      if (isLosing(world.war, s, receiver, proposer)) v += d.peaceLosing;
      if (isLosing(world.war, s, proposer, receiver)) v -= d.peaceWinning;
      if (years < world.war.peaceMinYears) v -= d.peaceWinning;
      // A ceasefire costs the receiver less: it ends on its own.
      return item.kind === 'ceasefire' ? Math.trunc(v / 2) + d.tradeRightsValue : v;
    }
    case 'alliance':
      return (att - d.allianceAttitudeMin) * d.attitudeWeight * 2;
    case 'tradeRights':
      return d.tradeRightsValue;
    case 'access':
      return item.grantor === receiver ? -d.accessValue : Math.trunc(d.accessValue / 2);
    case 'mapInfo':
      return att >= 0 ? d.mapInfoValue : -2 * d.mapInfoValue;
    case 'payment': {
      const total =
        item.years === 0
          ? item.amount
          : Math.trunc((item.amount * Math.min(10, item.years) * d.paymentYearsPct) / 100);
      return item.from === receiver ? -Math.trunc((total * 12) / 10) : total;
    }
    case 'overlordship': {
      if (item.overlord === receiver) {
        const vassal = proposer;
        const income = stableIds(s.settlements)
          .filter((id) => s.settlements[id]!.owner === vassal)
          .reduce(
            (t, id) =>
              t + settlementIncomeYear(world, s.settlements, id, undefined, s.factions).net,
            0,
          );
        return Math.trunc((income * d.vassalTributePct * 5) / 100);
      }
      // Becoming a vassal: only a much stronger overlord makes it acceptable.
      return -d.vassalPenalty + Math.max(0, ratio100 - 100) * 10;
    }
    case 'marriage':
      // Phase 18b (R3): a dispensation from the head of the faith makes the match worth more.
      return (
        Math.trunc(
          (d.marriageValue *
            (100 +
              ((s.faith.realms[proposer]?.dispensationUntil ?? 0) > s.meta.turn
                ? world.faith.dispensationValue
                : 0))) /
            100,
        ) +
        Math.max(0, att) * 2
      );
    case 'settlement': {
      const v = settlementValue(world, s, item.settlementId);
      return item.from === receiver ? -Math.trunc((v * 15) / 10) : v;
    }
    case 'joinWar': {
      const toward = attitude(world, s, receiver, item.against).total;
      const wars = s.wars.filter((w) => w.split('|').includes(item.who)).length;
      if (item.who === receiver)
        return -toward * d.attitudeWeight - d.joinWarCost - (wars >= 2 ? 100_000 : 0);
      return stanceOf(s, receiver, item.against) === 'war' ? d.joinWarCost : 0;
    }
    case 'breakAlliance': {
      const toward = attitude(world, s, receiver, item.with).total;
      return item.who === receiver ? -(toward + 50) * d.attitudeWeight : -toward * 5;
    }
  }
}

/** Carries out an accepted deal between proposer and receiver. */
export function applyDeal(
  world: World,
  stateIn: GameState,
  proposer: string,
  receiver: string,
  items: readonly DealItem[],
): GameState {
  let s = stateIn;
  const turn = s.meta.turn;
  const year = yearOf(s);
  // Phase 15a: a gift or a town given outside a peace settlement is remembered with gratitude.
  const kindly = !items.some(
    (x) => x.kind === 'peace' || x.kind === 'ceasefire' || x.kind === 'overlordship',
  );
  for (const item of items) {
    switch (item.kind) {
      case 'peace':
        s = endWar(s, proposer, receiver);
        s = withRelation(s, proposer, receiver, (r) => ({
          ...r,
          stance: 'peace',
          sinceTurn: turn,
          lastWarTurn: turn,
        }));
        break;
      case 'ceasefire':
        s = endWar(s, proposer, receiver);
        s = withRelation(s, proposer, receiver, (r) => ({
          ...r,
          stance: 'ceasefire',
          sinceTurn: turn,
          lastWarTurn: turn,
          ceasefireUntil: turn + turnsForYears(world.diplomacy.ceasefireYears, s.meta.pacing),
        }));
        break;
      case 'alliance':
        s = withRelation(s, proposer, receiver, (r) => ({
          ...r,
          stance: 'alliance',
          sinceTurn: turn,
        }));
        break;
      case 'tradeRights':
        s = withRelation(s, proposer, receiver, (r) => ({ ...r, tradeRights: true }));
        break;
      case 'access':
        s = withRelation(s, proposer, receiver, (r) => ({
          ...r,
          access: [...r.access, item.grantor].sort(),
        }));
        break;
      case 'mapInfo':
        s = withRelation(s, proposer, receiver, (r) => ({ ...r, mapInfo: true }));
        // Phase 17c-3 (J3): the maps change hands: each learns everything the other knows.
        s = shareKnowledge(world, s, proposer, receiver);
        break;
      case 'payment': {
        const to = item.from === proposer ? receiver : proposer;
        if (item.years === 0) {
          s = {
            ...s,
            factions: {
              ...s.factions,
              [item.from]: {
                ...s.factions[item.from]!,
                treasury: s.factions[item.from]!.treasury - item.amount,
              },
              [to]: { ...s.factions[to]!, treasury: s.factions[to]!.treasury + item.amount },
            },
          };
          if (kindly)
            s = remember(
              world,
              s,
              to,
              item.from,
              'gift',
              giftGratitude(world, item.amount, s.factions[to]!.lastIncome),
            );
        } else {
          // An annual payment is a treaty item only: it creates no vassal link (brief §5.10, Chanyuan).
          s = withRelation(s, proposer, receiver, (r) => ({
            ...r,
            payments: [
              ...r.payments,
              { from: item.from, to, amount: item.amount, untilYear: year + item.years - 1 },
            ],
          }));
        }
        break;
      }
      case 'overlordship':
        s = endWar(s, proposer, receiver);
        s = withRelation(s, proposer, receiver, (r) => ({
          ...r,
          stance: 'overlordship',
          overlord: item.overlord,
          sinceTurn: turn,
          tradeRights: true,
        }));
        break;
      case 'marriage': {
        const a = s.characters[item.a]!;
        const b = s.characters[item.b]!;
        // The bride joins her husband's court; her own house is unchanged.
        const husband = a.female ? b : a;
        const wife = a.female ? a : b;
        s = {
          ...s,
          characters: withPeople(s.characters, {
            [husband.id]: { ...husband, spouse: wife.id },
            [wife.id]: { ...wife, spouse: husband.id, faction: husband.faction },
          }),
        };
        s = withRelation(s, proposer, receiver, (r) => ({ ...r, marriages: r.marriages + 1 }));
        // A bride leaving her court gives up any post there.
        s = clearPosts(s, wife.id);
        break;
      }
      case 'settlement': {
        const to = item.from === proposer ? receiver : proposer;
        const st = s.settlements[item.settlementId]!;
        s = {
          ...s,
          settlements: {
            ...s.settlements,
            [item.settlementId]: {
              ...st,
              owner: to,
              governor: null,
              governorBonus: null,
              buildQueue: [],
              recruitQueue: [],
              siege: null,
            },
          },
        };
        if (kindly)
          s = remember(
            world,
            s,
            to,
            item.from,
            'landGiven',
            world.memory.landGiven,
            item.settlementId,
          );
        break;
      }
      case 'joinWar':
        s = startWar(s, item.who, item.against);
        break;
      case 'breakAlliance':
        s = withRelation(s, item.who, item.with, (r) => ({
          ...r,
          stance: 'neutral',
          sinceTurn: turn,
        }));
        s = changeReputation(s, item.who, -(world.diplomacy.breakTreatyRep[3] ?? 40));
        break;
    }
  }
  return s;
}

function clearPosts(s: GameState, id: string): GameState {
  const towns = stableIds(s.settlements).filter((sid) => s.settlements[sid]!.governor === id);
  const led = sortedIds(s.armies).filter((aid) => s.armies[aid]!.general === id);
  const settlements = { ...s.settlements };
  for (const sid of towns)
    settlements[sid] = { ...settlements[sid]!, governor: null, governorBonus: null };
  const armies = { ...s.armies };
  for (const aid of led) armies[aid] = { ...armies[aid]!, general: null };
  // (Speed pass 5: the copies say what changed in them, usually nothing.)
  return {
    ...s,
    settlements: replacedSome(settlements, s.settlements, towns),
    armies: replacedSome(armies, s.armies, led),
  };
}

export function isHuman(s: GameState, f: string): boolean {
  return s.players.some((p) => p.factionId === f);
}

export function validateDealCommand(
  world: World,
  s: GameState,
  cmd: ProposeDeal | AnswerOffer,
): string | null {
  if (cmd.type === 'AnswerOffer') {
    const o = s.offers.find((x) => x.id === cmd.offerId);
    if (!o) return 'no such offer';
    if (o.to !== cmd.factionId) return 'not addressed to you';
    return null;
  }
  if (!s.factions[cmd.factionId] || !s.factions[cmd.target]) return 'unknown faction';
  if (cmd.factionId === cmd.target) return 'not with yourself';
  if (!inContact(world, s, cmd.factionId, cmd.target)) return 'you have no contact with that realm';
  for (const item of cmd.items) {
    const why = itemProblem(world, s, cmd.factionId, cmd.target, item);
    if (why) return why;
  }
  return null;
}

export { pairKey };
