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
  /** The most order the clerics’ calming brings one town at any one time. */
  calmMaxBp: 2000 as number,
  /** Years a cleric’s calming lasts. */
  calmYears: 3 as number,
  /** Extra standing for doing what the head of the faith personally wishes for. */
  wishStanding: 6 as number,
  // ---- Phase 18d: holy wars, movements, schism and mixed faiths ----
  /** Percent of a year’s income a realm pays instead of marching to a holy war. */
  payIncomePct: 30 as number,
  /** Standing gained by paying for a holy war. */
  payStanding: 8 as number,
  /** Years a realm that promised to join a holy war has to keep its word. */
  promiseYears: 2 as number,
  /** Standing for a promise to join, and lost by breaking it. */
  promiseStanding: [3, 12] as readonly number[],
  /** Standing lost by refusing or ignoring a call, where the faith has a leader. */
  refuseStanding: 5 as number,
  /** Years after which silence counts as a refusal. */
  answerYears: 1 as number,
  /** Contribution to a holy war: a battle won, a town taken, the goal itself taken, coin paid. */
  scorePoints: [10, 20, 40, 15] as readonly number[],
  /** Coin shared among those who took part in a successful holy war, by contribution. */
  spoilsCoin: 6000 as number,
  /** Companies of volunteers who join a realm that answers a call. */
  volunteerUnits: 2 as number,
  /** Years a great host needs to gather and reach a far country. */
  hostYears: 2 as number,
  /** More companies in the host for each realm that joined or paid. */
  hostExtraUnits: 2 as number,
  /** Years before a faith calls again after a success, and after a failure: people grow tired of holy wars. */
  fatigueYears: [14, 22] as readonly number[],
  /** Yearly chance that the leaders of a holy war turn to another goal. */
  turnAsideBp: 500 as number,
  /** Yearly chance that two leaders of a holy war quarrel. */
  quarrelBp: 900 as number,
  /** Grudge between two leaders who quarrel. */
  quarrelGrudge: 12 as number,
  /** Men each army of a holy war loses a year far from home: hunger, sickness and the road. */
  supplyLossBp: 400 as number,
  /** Tiles from the nearest own town at which an army counts as far from home. */
  supplyTiles: 25 as number,
  /** Chance that offering open roads to the holy place ends the war, and added while the attackers have won nothing. */
  settleBp: [2000, 2000] as readonly number[],
  /** Percent of a year’s income to fortify the town a holy war is aimed at. */
  fortifyPct: 30 as number,
  /** Companies added to its garrison. */
  fortifyUnits: 3 as number,
  /** Chance that a rival of the same faith agrees to a truce while a holy war threatens. */
  truceBp: 5500 as number,
  /** Chance that a petition for a holy war is heard, and added per point of standing. */
  petitionBp: [1500, 80] as readonly number[],
  /** A new leader’s prestige; gained by a successful holy war; lost by a failed one; lost when a rival appears. */
  prestige: [60, 20, 25, 15] as readonly number[],
  /** Years the victor has to decide what becomes of the town. */
  spoilsYears: 2 as number,
  /** Standing for giving the town to another realm of the faith, or returning it to its former owner. */
  spoilsStanding: [15, -8] as readonly number[],
  /** Percent of a year’s income the former owner pays for a town returned. */
  ransomPct: 50 as number,
  /** Support (percent) a movement has in the town where it begins. */
  movementStart: 20 as number,
  /** Weight of each cause: rich clergy, a ruler out of favour, learning, heavy tax, disaster, a gifted preacher. */
  movementCause: [25, 20, 20, 20, 25, 30] as readonly number[],
  /** Percent of support a movement gains a year before causes and the ruler’s answer. */
  movementGrowth: 4 as number,
  /** Yearly change of support when the ruler tolerates, debates, reforms, suppresses or adopts it. */
  movementAnswer: [0, -5, -7, -10, 6] as readonly number[],
  /** Yearly chance that a strong movement reaches a neighbouring town of the same faith. */
  movementSpreadBp: 1200 as number,
  /** Support at which a movement can spread to other towns. */
  movementStrong: 40 as number,
  /** Years after which a movement’s first fire fades. */
  movementLife: 60 as number,
  /** Order lost in a town wholly behind a movement the clergy oppose. */
  movementUnrestBp: 900 as number,
  /** Cost of each answer in percent of a year’s income. */
  movementCost: [0, 20, 50, 10, 20] as readonly number[],
  /** Standing with the faith for each answer, when it is given. */
  movementStanding: [0, 2, -4, 4, -15] as readonly number[],
  /** More order lost where a movement is suppressed by force. */
  suppressOrderBp: 500 as number,
  /** Reputation lost by suppressing a movement. */
  suppressReputation: 4 as number,
  /** Order gained in affected towns by honest reform. */
  reformOrderBp: 300 as number,
  /** The first year a strong movement may break away as a church of its own. */
  breakYear: 1370 as number,
  /** Yearly chance of a break once conditions allow it. */
  breakBp: 800 as number,
  /** Towns with strong support a movement needs before it can break away. */
  breakTowns: 4 as number,
  /** Tension between Rome and Constantinople in 1000 (0 to 100). */
  schismStart: 28 as number,
  /** Tension grows by this much a year, and again while a Latin and an Orthodox realm are at war. */
  schismDrift: 1 as number,
  /** Tension from which the two churches may break. */
  schismBreakAt: 70 as number,
  /** Yearly chance of a break for each point of tension above that. */
  schismBreakBp: 150 as number,
  /** Tension a ruler adds or removes by taking a side. */
  schismShift: 8 as number,
  /** Chance that a council of union heals the break, and added per point of standing. */
  unionBp: [800, 40] as readonly number[],
  /** Yearly chance that a rival claimant appears when an elected leader’s prestige is low. */
  rivalBp: 150 as number,
  /** Prestige below which rivals appear. */
  rivalPrestige: 35 as number,
  /** Attitude lost between realms that recognise different leaders. */
  rivalAttitude: 10 as number,
  /** Percent of standing kept when a realm changes whom it recognises. */
  switchStanding: 50 as number,
  /** Chance that a council ends a rivalry, and added per point of standing. */
  councilBp: [1500, 60] as readonly number[],
  /** Percent of a year’s income to call a council. */
  councilPct: 60 as number,
  /** Support a movement loses in a town when a cleric answers it in debate. */
  clericDebate: 15 as number,
  /** Years before the policy towards a faith can be changed again. */
  policyYears: 5 as number,
  /** Order in a town wholly of another faith under each policy: protected, tolerated, taxed separately, restricted, pressed to convert. */
  policyOrderBp: [400, 0, -300, -800, -2000] as readonly number[],
  /** Tax under each policy, by the share of that faith in the town. */
  policyTaxBp: [0, 0, 800, -200, -1200] as readonly number[],
  /** Learning under each policy. */
  policyLearningBp: [400, 100, 0, -400, -1000] as readonly number[],
  /** Growth under each policy: people leave where they are pressed. */
  policyGrowthBp: [10, 0, 0, -10, -50] as readonly number[],
  /** Pull towards the ruler’s faith a year under each policy, by the share of that faith in the town. */
  policyConversionBp: [0, 0, 20, 40, 120] as readonly number[],
  /** Attitude of realms of that faith towards the ruler under each policy. */
  policyAttitude: [6, 0, -3, -8, -20] as readonly number[],
  /** Standing with the ruler’s own faith a year for each policy. */
  policyStanding: [-1, 0, 0, 0, 1] as readonly number[],
  /** Years a people pressed to convert remembers it. */
  wrongYears: 25 as number,
  /** Order lost in a town wholly of a people once pressed to convert. */
  wrongOrderBp: 700 as number,
  /** Share of the realm’s people who must follow a faith before the ruler can take it. */
  convertShareBp: 3000 as number,
  /** Years of upheaval after a ruler changes faith. */
  convertYears: 10 as number,
  /** Order lost everywhere at the start of that upheaval; it fades. */
  convertOrderBp: 1500 as number,
  /** Grudge held by realms of the faith the ruler left. */
  convertGrudge: 20 as number,
  /** Years before the crown can change faith again. */
  convertCooldown: 40 as number,
  /** Reputation lost by changing faith. */
  convertReputation: 10 as number,
};
export type FaithRules = typeof DEFAULT_FAITH_RULES;

/** Order a town has from its clerics' calming: every success still felt, up to the limit. */
export function calmBpOf(
  q: Pick<FaithRules, 'calmOrderBp' | 'calmMaxBp'>,
  until: readonly number[] | undefined,
  turn: number,
): number {
  const felt = (until ?? []).filter((t) => t > turn).length;
  return Math.min(q.calmMaxBp, felt * q.calmOrderBp);
}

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
