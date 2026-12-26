/**
 * Treaty upkeep (brief §5.10): what happens each turn and each year, and what
 * a declaration of war sets off (broken treaties, allies called, vassals and
 * overlords drawn in).
 */
import { dateOfTurn, perTurnToYearly } from '../calendar.ts';
import type { World } from '../economy/world.ts';
import { startWar } from '../military/war.ts';
import type { GameState } from '../state.ts';
import { sortedIds } from '../util/sortedIds.ts';
import { changeStanding } from '../religion/religion.ts';
import { isHuman } from './deals.ts';
import { DEFAULT_MEMORY_RULES, fadeMemories, remember } from './memory.ts';
import {
  alliesOf,
  changeReputation,
  emptyRelation,
  overlordOf,
  pairKey,
  relationOf,
  vassalsOf,
  withRelation,
  type Relation,
} from './relations.ts';
import { religionOf } from '../religion/realmReligion.ts';

export type DiplomacyEvent =
  | { type: 'TreatyBroken'; by: string; with: string; treaty: string }
  | { type: 'AllyJoined'; ally: string; with: string; against: string }
  | { type: 'AllyCalled'; ally: string; with: string; against: string }
  | { type: 'PaymentMade'; from: string; to: string; amount: number; tribute: boolean }
  | { type: 'PaymentFailed'; from: string; to: string }
  | { type: 'CeasefireEnded'; a: string; b: string }
  | { type: 'DealAccepted'; from: string; to: string; items: number }
  | { type: 'DealRefused'; from: string; to: string }
  | { type: 'OfferReceived'; offerId: string; from: string; to: string };

const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

/**
 * Called when `by` declares war on `target` (before the war starts): treaties
 * between them are broken (reputation, grievance), and afterwards the target's
 * allies, overlord and vassals are drawn in.
 */
export function onWarDeclared(
  world: World,
  s0: GameState,
  by: string,
  target: string,
): { state: GameState; events: DiplomacyEvent[] } {
  let s = s0;
  const events: DiplomacyEvent[] = [];
  const r = relationOf(s, by, target);
  const [neutral = 15, peace = 25, cease = 35, ally = 40] = world.diplomacy.breakTreatyRep;
  const broken =
    r.stance === 'alliance' || r.stance === 'overlordship'
      ? ally
      : r.stance === 'ceasefire'
        ? cease
        : r.stance === 'peace'
          ? peace
          : r.tradeRights || r.access.length || r.payments.length
            ? neutral
            : 0;
  if (broken) {
    s = changeReputation(s, by, -broken);
    events.push({
      type: 'TreatyBroken',
      by,
      with: target,
      treaty: r.stance === 'neutral' ? 'trade' : r.stance,
    });
  }
  s = withRelation(s, by, target, (x) => ({
    ...emptyRelation(s.meta.turn),
    marriages: x.marriages,
    memories: x.memories,
    lastWarTurn: x.lastWarTurn,
  }));
  // The target remembers the war, and a broken treaty besides (Phase 15a).
  const mem = world.memory ?? DEFAULT_MEMORY_RULES;
  s = remember(world, s, target, by, 'warDeclared', mem.warDeclared);
  if (broken) s = remember(world, s, target, by, 'treatyBroken', mem.treatyBroken);
  // Attacking a realm of the same faith costs standing with the faith's authority.
  if (religionOf(world, s, by) === religionOf(world, s, target))
    s = changeStanding(s, by, -world.religion.standingAttackFaith, 'attackedFaithful');
  s = startWar(s, by, target);
  // Defenders' friends: the overlord protects its vassal; vassals follow their overlord; allies are called.
  const helpers: { f: string; forced: boolean }[] = [];
  const lord = overlordOf(s, target);
  if (lord && lord !== by) helpers.push({ f: lord, forced: true });
  for (const v of vassalsOf(s, target)) if (v !== by) helpers.push({ f: v, forced: true });
  for (const a of alliesOf(s, target)) if (a !== by) helpers.push({ f: a, forced: false });
  for (const { f, forced } of helpers) {
    if (s.wars.includes(pairKey(f, by)) || !s.factions[f]) continue;
    const wars = s.wars.filter((w) => w.split('|').includes(f)).length;
    if (!forced && isHuman(s, f)) {
      events.push({ type: 'AllyCalled', ally: f, with: target, against: by });
      continue;
    }
    // Allies honour the call unless it would mean a third war (brief §5.15).
    if (!forced && wars >= 2) continue;
    // Joining to defend breaks the joiner's own treaties with the aggressor.
    s = withRelation(s, f, by, (x) => ({
      ...emptyRelation(s.meta.turn),
      marriages: x.marriages,
      memories: x.memories,
    }));
    s = startWar(s, f, by);
    // The defended realm remembers who came to its side.
    s = remember(world, s, target, f, 'defended', mem.defended);
    events.push({ type: 'AllyJoined', ally: f, with: target, against: by });
  }
  return { state: s, events };
}

/** Each turn: ceasefires lapse; offers to players expire. */
export function turnlyDiplomacy(s0: GameState): { state: GameState; events: DiplomacyEvent[] } {
  let s = s0;
  const events: DiplomacyEvent[] = [];
  for (const key of sortedIds(s.relations)) {
    const r = s.relations[key]!;
    if (r.stance === 'ceasefire' && r.ceasefireUntil !== null && r.ceasefireUntil <= s.meta.turn) {
      const [a, b] = key.split('|') as [string, string];
      s = withRelation(s, a, b, (x) => ({
        ...x,
        stance: 'neutral',
        ceasefireUntil: null,
        sinceTurn: s.meta.turn,
      }));
      events.push({ type: 'CeasefireEnded', a, b });
    }
  }
  const offers = s.offers.filter(
    (o) => o.expiresTurn >= s.meta.turn && s.factions[o.from] && s.factions[o.to],
  );
  if (offers.length !== s.offers.length) s = { ...s, offers };
  return { state: s, events };
}

/** Each year: annual payments and vassal tribute, reputation drift, fading memories. */
export function yearlyDiplomacy(
  world: World,
  s0: GameState,
): { state: GameState; events: DiplomacyEvent[] } {
  const events: DiplomacyEvent[] = [];
  const year = yearOf(s0);
  // Speed pass (December 2026): the relations, factions and reputation records are each copied
  // once, when first changed, and then changed in the copy. (Before, every change made a new copy
  // of the whole record: with 800 pairs of realms that was 800 copies of 800 entries a year.) The
  // order of the changes, and so the result, is the same.
  let relations = s0.relations;
  let factions = s0.factions;
  let reputation = s0.reputation;
  const setRelation = (key: string, change: (r: Relation) => Relation) => {
    if (relations === s0.relations) relations = { ...relations };
    (relations as Record<string, Relation>)[key] = change(
      relations[key] ?? emptyRelation(s0.meta.turn),
    );
  };
  const addReputation = (f: string, delta: number) => {
    if (reputation === s0.reputation) reputation = { ...reputation };
    (reputation as Record<string, number>)[f] = Math.max(
      -100,
      Math.min(100, (reputation[f] ?? 0) + delta),
    );
  };
  const pay = (from: string, to: string, amount: number) => {
    const ff = factions[from];
    const tf = factions[to];
    if (!ff || !tf) return false;
    if (factions === s0.factions) factions = { ...factions };
    const next = factions as Record<string, typeof ff>;
    // (Both sides are read before either is written, as one copy of the record did.)
    next[from] = { ...ff, treasury: ff.treasury - amount };
    next[to] = { ...tf, treasury: tf.treasury + amount };
    return true;
  };
  const kept: Record<string, number> = {};
  for (const key of sortedIds(s0.relations)) {
    const r = relations[key]!;
    const [a, b] = key.split('|') as [string, string];
    if (s0.wars.includes(key)) continue;
    // Annual payments (treaty items: no vassal link).
    const still: typeof r.payments = [];
    for (const p of r.payments) {
      if (p.untilYear !== null && p.untilYear < year) continue;
      const can = (factions[p.from]?.treasury ?? 0) >= p.amount;
      if (can && pay(p.from, p.to, p.amount)) {
        events.push({
          type: 'PaymentMade',
          from: p.from,
          to: p.to,
          amount: p.amount,
          tribute: false,
        });
        still.push(p);
      } else {
        events.push({ type: 'PaymentFailed', from: p.from, to: p.to });
        addReputation(p.from, -(world.diplomacy.breakTreatyRep[0] ?? 15));
      }
    }
    if (still.length !== r.payments.length) setRelation(key, (x) => ({ ...x, payments: still }));
    // Vassal tribute.
    if (r.stance === 'overlordship' && r.overlord) {
      const vassal = r.overlord === a ? b : a;
      const yearly = Math.max(
        0,
        perTurnToYearly(factions[vassal]?.lastIncome ?? 0, s0.meta.pacing),
      );
      const tribute = Math.trunc((yearly * world.diplomacy.vassalTributePct) / 100);
      if (tribute > 0 && pay(vassal, r.overlord, tribute))
        events.push({
          type: 'PaymentMade',
          from: vassal,
          to: r.overlord,
          amount: tribute,
          tribute: true,
        });
    }
    if (r.stance !== 'neutral') {
      kept[a] = (kept[a] ?? 0) + 1;
      kept[b] = (kept[b] ?? 0) + 1;
    }
  }
  // Kept treaties slowly earn trust; a bad name slowly fades.
  for (const f of sortedIds(factions)) {
    const now = reputation[f] ?? 0;
    const gain = Math.min(3, kept[f] ?? 0) + (now < 0 ? 1 : 0);
    if (gain) addReputation(f, gain);
  }
  const changed =
    relations !== s0.relations || factions !== s0.factions || reputation !== s0.reputation;
  const after = changed ? { ...s0, relations, factions, reputation } : s0;
  return { state: fadeMemories(world, after), events };
}
