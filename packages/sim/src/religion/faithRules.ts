/** Phase 18b: numbers of religious life, from data/balance.json (`faith.*`, each with its reason). */
import type { Balance } from '../data/schemas.ts';
import { sortedIds } from '../util/sortedIds.ts';

export const DEFAULT_FAITH_RULES = {
  /** Standing fades by a fifth of itself a year (at least `religion.standingDecay`), so it must be kept up and cannot sit at 100 for ever. */
  standingDecayPct: 20 as number,
  /** Holding undamaged holy sites of the ruler's own faith earns up to this much standing a year (one point per rank). */
  siteStandingCap: 6 as number,
  /** A damaged holy site in the realm's care costs this much standing a year until it is repaired. */
  damagedSitePenalty: 3 as number,
  /** Appointing bishops oneself costs this much standing a year: the investiture quarrel. */
  bishopsStanding: 4 as number,
  /** Appointing bishops brings 4% more tax: church lands serve the crown. */
  bishopsTaxBp: 400 as number,
  /** Each religious order with a home in the realm adds one standing a year (up to three orders). */
  orderStanding: 1 as number,
  /** At this standing the head of the faith warns the ruler; a year later comes excommunication. */
  warnAt: -40 as number,
  /** At this standing an excommunicated realm is put under interdict. */
  interdictAt: -70 as number,
  /** Above this standing a censure is lifted. */
  liftAt: -20 as number,
  /** Order lost in every town: none, warned 1%, excommunicated 6%, interdict 12%. */
  censureOrderBp: [0, 100, 600, 1200] as readonly number[],
  /** Attitude lost with realms of the same faith while excommunicated (twice under interdict): vassals and allies waver. */
  censureAttitude: 15 as number,
  /** Order a holy site gives its town per rank, when the town's owner shares its faith. */
  siteOrderBp: 200 as number,
  /** Coin a year each town of the faithful within reach sends to a holy site. */
  pilgrimCoinPerTown: 4 as number,
  /** Most coin a year a site of rank 1, 2 or 3 can bring its town, so holy sites help but never replace trade. */
  pilgrimCap: [150, 450, 1200] as readonly number[],
  /** Distance in tiles at which half the pilgrims still come, by rank: great shrines draw the whole world, small ones the neighbourhood. */
  pilgrimReach: [80, 200, 600] as readonly number[],
  /** With a toll on other faiths: percent of their pilgrims who still come, and percent of coin each brings. */
  taxedPct: [60, 150] as readonly number[],
  /** Pull towards a site's faith each year in its town per rank, while pilgrims come. */
  pilgrimConversionBp: 15 as number,
  /** Learning a site's town gains per rank while pilgrims come: travellers bring ideas. */
  pilgrimLearningBp: 40 as number,
  /** Chance each turn that plague in a town of the faithful travels with pilgrims to a holy site. */
  pilgrimPlagueBp: 150 as number,
  /** Hospices and guards on the roads bring this many percent more pilgrims. */
  escortPct: 30 as number,
  /** Damage a sack does to a holy site (0 to 100). */
  siteSackDamage: 60 as number,
  /** Damage the faithful repair by themselves each year. */
  siteRepairYear: 4 as number,
  /** Coin to repair one point of damage, per rank. */
  siteRepairCost: 12 as number,
  /** Grudge per rank that every realm of a faith holds when its holy site falls to another faith, or is sacked. */
  siteGrudge: [4, 10] as readonly number[],
  /** Standing per rank: won by taking a site back for the faith, lost by losing one, lost by sacking one of one's own faith. */
  siteTakenStanding: [5, 5, 10] as readonly number[],
  /** A lost holy site counts as this many more people per rank when a faith chooses the target of a holy war. */
  siteTargetPeople: 6000 as number,
  /** A new head of the faith remembers only this share of what the last one held for or against each realm. */
  leaderChangeStandingPct: 50 as number,
  /** Standing gained by the realm whose candidate is chosen. */
  favourStanding: 25 as number,
  /** Standing lost by realms at war with the new leader's patron. */
  rivalStanding: 8 as number,
  /** Weight of a candidate who owes nobody anything, in coin: what backers must outbid. */
  neutralWeight: 1500 as number,
  /** A newly chosen leader is between these ages (the second is not reached). */
  leaderAge: [48, 70] as readonly number[],
  /** Chance a leader dies each year: under 60, under 70, under 80, older. */
  leaderDeathBp: [100, 400, 1000, 2200] as readonly number[],
  /** Chance that a leader flees rather than submits when a ruler of another faith takes the seat. */
  exileBp: 6000 as number,
  /** Cost of each action in percent of a year's income: gift, endowment, invitation, rite, recognition, dispensation, mediation, bishops, penance, escorts, backing a candidate, relic, pilgrimage. */
  costPct: [40, 60, 20, 30, 10, 20, 30, 0, 80, 25, 50, 70, 30] as readonly number[],
  /** No religious action costs less than this many coin. */
  minCost: 150 as number,
  /** Years before the same action can be used again, in the same order. */
  cooldownYears: [5, 4, 12, 6, 20, 10, 8, 5, 2, 10, 3, 40, 15] as readonly number[],
  /** Standing from a gift. */
  giftStanding: 10 as number,
  /** Standing from endowing a house in a town. */
  endowStanding: 6 as number,
  /** Share of a town's people won by a new house there. */
  endowConversionBp: 500 as number,
  /** Standing needed for: a blessing (faiths with a head), recognition, a dispensation, mediation, a relic, backing a candidate. */
  needStanding: [20, 40, 20, 30, 30, 20] as readonly number[],
  /** Order in every town while a rite's goodwill lasts. */
  blessedOrderBp: 400 as number,
  /** Years a successful rite is remembered. */
  blessedYears: 4 as number,
  /** Chance of an ill omen: ordinary rites, rites of Heaven and kingship, oracles. */
  riteBadBp: [0, 2500, 4000] as readonly number[],
  /** Standing lost by an ill omen. */
  riteBadStanding: 8 as number,
  /** Reputation from having one's title recognised. */
  recognitionReputation: 10 as number,
  /** Years a marriage dispensation lasts. */
  dispensationYears: 6 as number,
  /** Percent added to the worth of a marriage while it lasts. */
  dispensationValue: 60 as number,
  /** Chance a mediated peace is accepted at no standing; each point of standing adds 50. */
  mediateBp: 3000 as number,
  /** Years a ruler's pilgrimage takes. */
  journeyYears: 2 as number,
  /** Chance that the ruler dies on the road. */
  journeyDeathBp: 300 as number,
  /** Order lost while the ruler is away. */
  journeyOrderBp: 200 as number,
  /** Standing on the ruler's return. */
  journeyStanding: 20 as number,
  /** Order a great relic gives its town. */
  relicOrderBp: 300 as number,
  /** Coin a year pilgrims bring to a relic. */
  relicCoin: 120 as number,
  /** Religious orders a realm can house at once. */
  maxOrders: 3 as number,
  /** Standing lost by expelling an order. */
  expelStanding: 12 as number,
  /** Chance a year that a religious figure appears in a faith, before learning and era are counted. */
  figureChanceBp: 1200 as number,
  /** Most religious figures of one faith alive at once. */
  figureMaxPerFaith: 2 as number,
  /** Years a figure is active (the second is not reached). */
  figureYears: [8, 20] as readonly number[],
  /** Yearly pull of a preacher, learning from a scholar, order from a mystic, health from a healer, unrest from an unanswered reformer. */
  figureEffectBp: [60, 200, 150, 400, 100] as readonly number[],
  /** A supported figure's effect, percent. */
  figureSupportPct: 200 as number,
  /** Coin to support a figure. */
  figureSupportCost: 200 as number,
  /** Standing for supporting a figure, hosting one at court, ignoring one, or banning one. */
  figureStanding: [2, 1, 0, -5] as readonly number[],
  /** Order a cleric’s calming brings a town. */
  calmOrderBp: 600 as number,
  /** Years a cleric’s calming lasts. */
  calmYears: 3 as number,
  /** Share of a town’s people won by a successful public debate. */
  debateConversionBp: 300 as number,
  /** Extra standing for doing what the head of the faith personally wishes for. */
  wishStanding: 6 as number,
};
export type FaithRules = typeof DEFAULT_FAITH_RULES;

export function faithRulesFrom(balance: Balance): FaithRules {
  const out: Record<string, unknown> = {};
  for (const k of sortedIds(DEFAULT_FAITH_RULES)) {
    const e = balance[`faith.${k}`];
    const want = DEFAULT_FAITH_RULES[k as keyof FaithRules];
    if (!e || Array.isArray(e.value) !== Array.isArray(want))
      throw new Error(`balance.json is missing faith.${k}`);
    out[k] = e.value;
  }
  return out as FaithRules;
}
