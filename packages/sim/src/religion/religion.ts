/**
 * Religion (brief §5.11): yearly conversion pressure, standing with the
 * religious authority of a faction's faith, and Sanctioned Wars.
 */
import { convert } from '../agents/agents.ts';
import { effectiveAttrs } from '../characters/traits.ts';
import type { Balance } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { effect, majorityReligion } from '../economy/formulas.ts';
import type { GameState } from '../state.ts';
import { worshipIn } from '../indexes.ts';
import { sameKeysAs, stableIds } from '../util/sortedIds.ts';
import { runSteps, type Steps } from '../util/steps.ts';
import { faithOf, figureEffect, pilgrimPull, shiftStanding } from './faith.ts';
import { rulingPull } from './rulings.ts';
import { religionOf } from './realmReligion.ts';

export interface ReligionRules {
  /** Conversion per year (bp) per level of a place of worship, towards its faith. */
  worshipPerLevelBp: number;
  /**
   * Conversion per year (bp) from each neighbouring settlement, scaled by its majority faith's
   * share. Owner request (23 December 2026): by the neighbour's size: villages and towns, large
   * towns and cities, great cities and metropolises (castles count as small).
   */
  neighbourSmallBp: number;
  neighbourMiddleBp: number;
  neighbourGreatBp: number;
  /**
   * Owner request (23 December 2026): a place of worship's order, in percent of its listed value,
   * for the share of the people who follow its faith, and the order it costs among the rest.
   */
  worshipFollowerOrderPct: number;
  worshipOtherOrderPct: number;
  /** Conversion per year (bp) per point of a governor's Piety, towards the faction's faith. */
  governorPietyBp: number;
  /** Conversion per year (bp) per trade partner of another majority faith. */
  tradeBp: number;
  /** Most of a settlement's people that can change faith in one year (bp). */
  maxYearBp: number;
  /** Share of a building's own conversion effect (`conversionBp`) that applies, percent. */
  buildingConversionPct: number;
  /** Standing: yearly change per point of the ruler's Piety above 5. */
  standingPerPiety: number;
  /** Standing drifts back towards 0 by this much each year. */
  standingDecay: number;
  /** Standing lost for declaring war on a realm of the same faith. */
  standingAttackFaith: number;
  /** Standing gained for joining a Sanctioned War / lost for turning back. */
  standingJoin: number;
  /** Order per point of standing (bp). */
  standingOrderBp: number;
  /** At or below this standing, the authority may declare a Sanctioned War against the realm. */
  badStanding: number;
  /** Yearly chance (bp) that an authority calls a Sanctioned War when it has a target. */
  sanctionedChanceBp: number;
  sanctionedYears: number;
  /** Piety a ruler needs to call one where the faith has no authority. */
  rulerPietyToCall: number;
  /** Joiners: morale points in battles against the target's owner. */
  joinMorale: number;
  /** Joiners: recruitment cost reduction (percent). */
  joinRecruitPct: number;
  /** Men lost by a joiner who turns back (bp of every army). */
  desertionBp: number;
  /** Coin to the joiner who takes the target; others get a quarter. */
  rewardCoin: number;
}

export const DEFAULT_RELIGION_RULES: ReligionRules = {
  worshipPerLevelBp: 40,
  neighbourSmallBp: 10,
  neighbourMiddleBp: 20,
  neighbourGreatBp: 30,
  worshipFollowerOrderPct: 300,
  worshipOtherOrderPct: 100,
  governorPietyBp: 5,
  tradeBp: 3,
  maxYearBp: 300,
  buildingConversionPct: 20,
  standingPerPiety: 3,
  standingDecay: 2,
  standingAttackFaith: 20,
  standingJoin: 20,
  standingOrderBp: 10,
  badStanding: -50,
  sanctionedChanceBp: 400,
  sanctionedYears: 6,
  rulerPietyToCall: 7,
  joinMorale: 1,
  joinRecruitPct: 20,
  desertionBp: 1500,
  rewardCoin: 3000,
};

export const RELIGION_KEYS: readonly (keyof ReligionRules)[] = [
  'worshipPerLevelBp',
  'neighbourSmallBp',
  'neighbourMiddleBp',
  'neighbourGreatBp',
  'worshipFollowerOrderPct',
  'worshipOtherOrderPct',
  'governorPietyBp',
  'tradeBp',
  'maxYearBp',
  'buildingConversionPct',
  'standingPerPiety',
  'standingDecay',
  'standingAttackFaith',
  'standingJoin',
  'standingOrderBp',
  'badStanding',
  'sanctionedChanceBp',
  'sanctionedYears',
  'rulerPietyToCall',
  'joinMorale',
  'joinRecruitPct',
  'desertionBp',
  'rewardCoin',
];

export function religionRulesFrom(balance: Balance): ReligionRules {
  const out = { ...DEFAULT_RELIGION_RULES };
  for (const k of RELIGION_KEYS) {
    const v = balance[`religion.${k}`]?.value;
    if (typeof v !== 'number') throw new Error(`balance.json is missing religion.${k}`);
    out[k] = v;
  }
  return out;
}

/**
 * Owner request (23 December 2026): how strongly a neighbour pulls towards its faith, by its size
 * (city tiers 1–2, 3–4, 5–6; castles count as small).
 */
export function neighbourPullBp(r: ReligionRules, ns: { type: string; tier: number }): number {
  if (ns.type !== 'city' || ns.tier <= 2) return r.neighbourSmallBp;
  return ns.tier <= 4 ? r.neighbourMiddleBp : r.neighbourGreatBp;
}

/** The faith most of a town's people hold, and how many hold it (basis points). */
interface MainFaith {
  faith: string;
  share: number;
}
function mainFaithOf(st: { religion: Readonly<Record<string, number>> }): MainFaith {
  const faith = majorityReligion(st.religion);
  return { faith, share: st.religion[faith] ?? 0 };
}

/**
 * Hands every pull towards a faith on one town this year to `pull`, in the order they are listed.
 * (Speed pass 5: one walk for the list the player reads and for the yearly sums. `mainOf` gives the
 * main faith of a town in the game: the yearly step works them all out once, because each town is
 * asked by every neighbour and every trade partner.)
 */
function eachPull(
  world: World,
  s: GameState,
  id: string,
  mainOf: (town: string) => MainFaith | undefined,
  pull: (faith: string, bp: number, source: string) => void,
): void {
  const r = world.religion;
  const st = s.settlements[id]!;
  for (const w of worshipIn(world, st.buildings))
    pull(w.faith, w.level * r.worshipPerLevelBp, 'worship');
  // Design review (14 December 2026): the conversion effect of monasteries, schools and the like
  // (in the data and the encyclopedia, but never applied) pulls towards the owner's faith.
  const ownerFaith = religionOf(world, s, st.owner);
  const built = Math.trunc((effect(world, st, 'conversionBp') * r.buildingConversionPct) / 100);
  if (ownerFaith) pull(ownerFaith, built, 'building');
  for (const n of world.neighbours[id] ?? []) {
    const main = mainOf(n);
    if (!main) continue;
    const bp = Math.trunc((neighbourPullBp(r, s.settlements[n]!) * main.share) / 10000);
    pull(main.faith, bp, 'neighbour');
  }
  const gov = st.governor ? s.characters[st.governor] : undefined;
  if (gov && ownerFaith && gov.deathYear === null)
    pull(ownerFaith, effectiveAttrs(world, gov).piety * r.governorPietyBp, 'governor');
  const own = mainOf(id)?.faith;
  for (const link of world.tradeLinks[id] ?? []) {
    const main = mainOf(link.to);
    if (main && main.faith !== own) pull(main.faith, r.tradeBp, 'trade');
  }
  // Phase 18b: pilgrims at a holy site, and a preacher in the town.
  for (const p of pilgrimPull(world, s, id)) pull(p.faith, p.bp, 'pilgrims');
  for (const x of faithOf(s).figures)
    if (x.place === id && x.kind === 'preacher')
      pull(x.faith, figureEffect(world, x).value, 'preacher');
  // Phase 18d: movements, and the crown's policy towards other faiths.
  if (s.faith) for (const p of rulingPull(world, s, id)) pull(p.faith, p.bp, p.source);
}

/** Faith pressure on one settlement this year: bp towards each faith, with the reasons. */
export function faithPressure(
  world: World,
  s: GameState,
  id: string,
): { faith: string; bp: number; source: string }[] {
  const out: { faith: string; bp: number; source: string }[] = [];
  const mainOf = (town: string) => {
    const st = s.settlements[town];
    return st && mainFaithOf(st);
  };
  eachPull(world, s, id, mainOf, (faith, bp, source) => {
    if (bp > 0) out.push({ faith, bp, source });
  });
  return out;
}

/** One year of conversion in every settlement; shares stay whole and sum to 10000. */
export function yearlyConversion(world: World, s: GameState): GameState {
  return runSteps(yearlyConversionSteps(world, s));
}

/** `yearlyConversion` in pieces (speed pass 4): a pause is possible after every hundred towns. */
export function* yearlyConversionSteps(world: World, s: GameState): Steps<GameState> {
  const ids = stableIds(s.settlements);
  // Every town looks at its neighbours as they were when the year began (`s`, which does not
  // change): the new shares go into the copy.
  const settlements = sameKeysAs({ ...s.settlements }, s.settlements);
  const mains = new Map<string, MainFaith>();
  for (const id of ids) mains.set(id, mainFaithOf(s.settlements[id]!));
  const mainOf = (town: string) => mains.get(town);
  const sums = new Map<string, number>();
  const add = (faith: string, bp: number) => {
    if (bp > 0) sums.set(faith, (sums.get(faith) ?? 0) + bp);
  };
  let n = 0;
  for (const id of ids) {
    if (++n % 100 === 0) yield;
    sums.clear();
    eachPull(world, s, id, mainOf, add);
    // Only the net push matters: the strongest faith (the first by name among equals) gains at the
    // expense of the rest, capped. (Found in one look, in whatever order they come.)
    let top = '';
    let most = 0;
    let second = 0;
    for (const [faith, bp] of sums)
      if (bp > most || (bp === most && faith < top)) {
        second = most;
        top = faith;
        most = bp;
      } else if (bp > second) second = bp;
    if (!top) continue;
    const net = Math.min(world.religion.maxYearBp, most - second);
    if (net <= 0) continue;
    settlements[id] = {
      ...settlements[id]!,
      religion: convert(settlements[id]!.religion, top, net),
    };
  }
  return { ...s, settlements };
}

/** The office that may call a holy war for a faith, if it has one. */
export function authorityOf(world: World, religion: string) {
  return world.authorities.find((a) => a.religion === religion && a.callsWars !== false) ?? null;
}

/** Changes a realm's standing with its faith; `cause` is shown in the Religion window. */
export function changeStanding(s: GameState, f: string, delta: number, cause = 'event'): GameState {
  return shiftStanding(s, f, delta, cause);
}
