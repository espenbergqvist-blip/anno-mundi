/**
 * AI diplomacy (brief §5.10, §5.15): an AI realm seeks trade, alliances and
 * marriages with realms it likes, demands overlordship of much weaker foes,
 * and joins Sanctioned Wars of its faith. It only proposes deals the other
 * side would accept (the same value function the receiver uses), except to
 * human players, who receive occasional offers to answer. Deterministic;
 * effort counted in work units.
 */
import {
  attitude,
  chooseTarget,
  dateOfTurn,
  deriveRng,
  effectiveAttrs,
  isHuman,
  isLosing,
  itemProblem,
  nextInt,
  relationOf,
  stableIds,
  stanceOf,
  valueDeal,
  yearsAtWar,
  type Command,
  type DealItem,
  type GameState,
  type World,
  inContact,
  armiesOf,
  charactersOf,
  settlementsOf,
  religionOf,
} from '@anno/sim';
import type { Budget } from './budget.ts';
import type { FaithSettings } from './faithAi.ts';
import type { RulingSettings } from './rulingsAi.ts';

export interface DiplomacySettings {
  dealsPerTurn: number;
  allianceAttitude: number;
  marriageChanceBp: number;
  vassalStrengthPct: number;
  humanOfferChanceBp: number;
  /**
   * Owner decision (14 December 2026): a computer realm losing a war with a human realm offers
   * peace, adding this many turns of its income as a one-off payment when it can afford it.
   */
  peaceOfferPaymentTurns?: number;
  /** Phase 18b: how computer rulers deal with religion (absent: not at all). */
  faith?: FaithSettings;
  /** Phase 18d: answers to calls, movements, claimants and other faiths. */
  rulings?: RulingSettings;
}

function strength(world: World, s: GameState, f: string): number {
  let total = 1;
  for (const id of settlementsOf(s.settlements, f))
    for (const g of s.settlements[id]!.garrison) total += g.men;
  for (const id of armiesOf(s.armies, f)) for (const u of s.armies[id]!.units) total += u.men;
  return total;
}

export function decideDiplomacy(
  world: World,
  state: GameState,
  faction: string,
  settings: DiplomacySettings,
  budget: Budget,
): Command[] {
  const fdata = world.factions[faction];
  if (!fdata || !state.factions[faction]) return [];
  const out: Command[] = [];
  const faith = religionOf(world, state, faction)!;
  let rng = deriveRng(
    state.rng,
    (state.meta.turn * 6151 + faction.length * 31 + faction.charCodeAt(0)) >>> 0,
  );
  const roll = (bp: number) => {
    const [n, r] = nextInt(rng, 10000);
    rng = r;
    return n < bp;
  };
  const year = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year;
  let deals = 0;
  const offer = (target: string, items: DealItem[]) => {
    if (deals >= settings.dealsPerTurn || !budget.spend()) return;
    if (items.some((i) => itemProblem(world, state, faction, target, i) !== null)) return;
    if (isHuman(state, target)) {
      if (!roll(settings.humanOfferChanceBp)) return;
      if (state.offers.some((o) => o.from === faction && o.to === target)) return;
    } else if (!valueDeal(world, state, faction, target, items).accepts) return;
    out.push({ type: 'ProposeDeal', factionId: faction, target, items });
    deals++;
  };

  // Realms that matter: neighbours by land, and every realm we have relations with.
  const owned = settlementsOf(state.settlements, faction);
  const near = new Set<string>();
  for (const id of owned)
    for (const n of world.neighbours[id] ?? []) {
      const o = state.settlements[n]?.owner;
      if (o && o !== faction && o !== 'independent' && state.factions[o]) near.add(o);
    }
  const others = [...near].sort();

  for (const o of others) {
    if (deals >= settings.dealsPerTurn) break;
    const stance = stanceOf(state, faction, o);
    if (stance === 'war') {
      // Owner decision (14 December 2026): losing to a human realm, past the shortest war, the
      // computer asks for peace itself (sometimes with coin) instead of waiting to be asked.
      if (
        isHuman(state, o) &&
        isLosing(world.war, state, faction, o) &&
        yearsAtWar(state, faction, o) >= world.war.peaceMinYears
      ) {
        const fs = state.factions[faction]!;
        const pay = Math.trunc(Math.max(0, fs.lastIncome) * (settings.peaceOfferPaymentTurns ?? 0));
        offer(
          o,
          pay > 0 && fs.treasury >= pay
            ? [{ kind: 'peace' }, { kind: 'payment', from: faction, amount: pay, years: 0 }]
            : [{ kind: 'peace' }],
        );
        continue;
      }
      // Demand overlordship of a much weaker enemy.
      if (
        // Difficulty (Phase 7): more aggressive realms demand vassalage from closer rivals.
        strength(world, state, faction) * (state.rules.aiAggressionPct ?? 100) >=
        strength(world, state, o) * settings.vassalStrengthPct
      )
        offer(o, [{ kind: 'overlordship', overlord: faction }]);
      continue;
    }
    const r = relationOf(state, faction, o);
    const att = attitude(world, state, faction, o).total;
    if (!r.tradeRights) offer(o, [{ kind: 'tradeRights' }]);
    if (att >= settings.allianceAttitude && r.stance !== 'alliance' && r.stance !== 'overlordship')
      offer(o, [{ kind: 'alliance' }]);
  }

  // Marriage across houses of the same faith.
  if (deals < settings.dealsPerTurn && roll(settings.marriageChanceBp)) {
    const coa = world.cultures[fdata.culture]?.comingOfAge ?? 16;
    const single = (f: string, female: boolean) =>
      charactersOf(state.characters, f)
        .map((id) => state.characters[id]!)
        .find(
          (c) =>
            c.family &&
            c.dynasty === f &&
            c.female === female &&
            !c.spouse &&
            c.deathYear === null &&
            year - c.birthYear >= coa &&
            year - c.birthYear <= 35,
        );
    const groom = single(faction, false);
    if (groom) {
      for (const o of stableIds(state.factions)) {
        if (o === faction || religionOf(world, state, o) !== faith) continue;
        if (!inContact(world, state, faction, o)) continue;
        if (stanceOf(state, faction, o) === 'war') continue;
        const bride = single(o, true);
        if (!bride) continue;
        offer(o, [{ kind: 'marriage', a: groom.id, b: bride.id }]);
        break;
      }
    }
  }

  const ruler = state.courts[faction]?.ruler
    ? state.characters[state.courts[faction]!.ruler!]
    : undefined;
  // Sanctioned Wars: devout and expansionist realms answer calls of their faith.
  const wars = state.wars.filter((w) => w.split('|').includes(faction)).length;
  for (const w of state.sanctionedWars) {
    const fighting =
      w.targetOwner !== 'independent' && stanceOf(state, faction, w.targetOwner) === 'war';
    if (wars >= (fighting ? 4 : 2)) continue;
    if (!budget.spend()) break;
    if (w.religion !== faith || w.joiners.includes(faction) || w.left.includes(faction)) continue;
    if (w.targetOwner === faction || w.spoils || w.answers[faction] === 'refuse') continue;
    // Phase 18d: one who promised keeps his word when he can.
    const promised = w.answers[faction] === 'promise';
    // The devout, the ambitious, pious rulers, and any who already fight the holder.
    const willing =
      promised ||
      fighting ||
      fdata.personality === 'devout' ||
      fdata.personality === 'expansionist' ||
      (ruler !== undefined &&
        effectiveAttrs(world, ruler).piety >= world.religion.rulerPietyToCall);
    if (!willing) continue;
    const tile = world.settlementTile[w.target];
    const close =
      fighting ||
      owned.some((id) =>
        (world.neighbours[id] ?? []).some(
          (n) =>
            n === w.target ||
            (w.targetOwner !== 'independent' && state.settlements[n]?.owner === w.targetOwner),
        ),
      );
    if (tile === undefined || !close) continue;
    out.push({ type: 'JoinSanctionedWar', factionId: faction, warId: w.id });
    break;
  }

  // A very pious ruler of a faith without an authority may call one himself.
  const hasAuthority = world.authorities.some((a) => a.religion === faith);
  if (
    !hasAuthority &&
    ruler &&
    fdata.personality === 'devout' &&
    effectiveAttrs(world, ruler).piety >= world.religion.rulerPietyToCall &&
    !state.sanctionedWars.some((w) => w.religion === faith && !w.spoils) &&
    (state.faith.callReady[faith] ?? 0) <= state.meta.turn &&
    wars < 2 &&
    budget.spend() &&
    roll(world.religion.sanctionedChanceBp)
  ) {
    const target = chooseTarget(world, state, faith);
    if (target && state.settlements[target]?.owner !== faction)
      out.push({ type: 'DeclareSanctionedWar', factionId: faction, settlementId: target });
  }
  return out;
}
