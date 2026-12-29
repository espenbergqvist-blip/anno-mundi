/**
 * Economy, growth and public-order formulas (brief §5.4–5.5). All integer
 * maths: multiply first, divide last with Math.trunc, products below 2^53.
 * Yearly amounts are converted to per-turn amounts with perTurn().
 */
import type { EffectSchema, MonumentEffectKind } from '../data/schemas.ts';
import type { z } from 'zod';
import { maxKey, sortedIds } from '../util/sortedIds.ts';
import { buildingEffects, worshipIn } from '../indexes.ts';
import type { EconomyRules } from './rules.ts';
import type { ArmyState } from '../military/state.ts';
import type { FactionState, GarrisonUnit, SettlementState } from './state.ts';
import { canSailDeep, stepsFrom, type World } from './world.ts';
import { cultureKinship } from '../culture.ts';
import { turnsForYears, type Pacing } from '../calendar.ts';
import { religionOf } from '../religion/realmReligion.ts';

type EffectKind = z.infer<typeof EffectSchema>['kind'] | MonumentEffectKind;

/** Sum of an effect over a settlement's buildings (each chain counts its current level only). */
export function effect(world: World, st: SettlementState, kind: EffectKind): number {
  // (Speed pass: a town's building totals are worked out once per building list, not per call.)
  return effectOf(buildingEffects(world, st.buildings), st, kind);
}

/** `effect`, for one who asks for several and has the town's building totals in hand already. */
function effectOf(
  totals: ReadonlyMap<string, number>,
  st: SettlementState,
  kind: EffectKind,
): number {
  // The owner's technologies (Phase 7), cached on the settlement at the end of each turn.
  // Phase 19: and what the monuments add here.
  return (totals.get(kind) ?? 0) + (st.techBonus?.[kind] ?? 0) + (st.wonderBonus?.[kind] ?? 0);
}

/**
 * Splits a yearly amount over the turns of a year without losing coin: the
 * first (amount mod pacing) turns of the year get one extra unit. A turn of a year and a half
 * (Phase 17d) gets its share of the running total, so two such turns give exactly three years.
 */
export function perTurn(yearly: number, pacing: Pacing, turn: number): number {
  const sign = yearly < 0 ? -1 : 1;
  const abs = Math.abs(yearly);
  if (pacing === '18m')
    return sign * (Math.trunc((abs * 3 * (turn + 1)) / 2) - Math.trunc((abs * 3 * turn) / 2));
  const base = Math.trunc(abs / pacing);
  const extra = turn % pacing < abs % pacing ? 1 : 0;
  return sign * (base + extra);
}

/** Tax per year (brief §5.4): population × base rate × tax factor × modifiers. */
export function taxYear(
  rules: EconomyRules,
  population: number,
  taxRate: number,
  taxBp: number,
  isCastle: boolean,
): number {
  const factor = rules.taxFactorPct[taxRate] ?? 100;
  const raw = Math.trunc(
    (population * rules.baseTaxPerPopMilli * factor * (10000 + taxBp)) / (1000 * 100 * 10000),
  );
  return isCastle ? Math.trunc((raw * rules.castleTaxPct) / 100) : raw;
}

/** Farming surplus per year: population × farm coin rate × farm effect. */
export function farmYear(rules: EconomyRules, population: number, farmBp: number): number {
  return Math.trunc((population * rules.farmCoinPerPopMilli * farmBp) / (1000 * 10000));
}

/**
 * The realm's capital: the one its ruler moved it to (owner request, December 2026), else the
 * historical one.
 */
export function capitalOf(
  world: World,
  factions: Readonly<Record<string, FactionState>> | undefined,
  faction: string,
): string | undefined {
  return factions?.[faction]?.capital ?? world.factions[faction]?.capital;
}

/**
 * How much of the cost of distance from the capital is left after the owner's communication
 * technologies (owner request, December 2026), basis points of the full cost.
 */
export function distanceLeftBp(rules: EconomyRules, cutBp: number): number {
  return 10000 - Math.max(0, Math.min(rules.distanceMaxCutBp, cutBp));
}

/** Corruption share in basis points: grows per region step from the capital, capped. */
export function corruptionBp(rules: EconomyRules, stepsFromCapital: number | undefined): number {
  if (stepsFromCapital === undefined) return rules.corruptionCapBp;
  return Math.min(rules.corruptionCapBp, stepsFromCapital * rules.corruptionPerStepBp);
}

export interface TradeLinkValue {
  to: string;
  kind: 'land' | 'sea';
  value: number;
}

/** Per town: what the goods of its region are worth together (they never change). */
const goodsWorth = new WeakMap<World, Map<string, number>>();
function regionGoods(world: World, id: string): number {
  let byTown = goodsWorth.get(world);
  if (!byTown) goodsWorth.set(world, (byTown = new Map()));
  let sum = byTown.get(id);
  if (sum === undefined) {
    sum = (world.settlements[id]?.resources ?? []).reduce(
      (n, res) => n + (world.resources[res]?.baseValue ?? 0),
      0,
    );
    byTown.set(id, sum);
  }
  return sum;
}

/** Active trade links of a settlement and the yearly value of each (before tradeBp and castle factor). */
export function tradeLinks(
  world: World,
  settlements: Readonly<Record<string, SettlementState>>,
  id: string,
  /** Phase 5: may these two owners trade? (trade rights; default: everyone trades). */
  canTrade?: (a: string, b: string) => boolean,
): TradeLinkValue[] {
  const r = world.rules;
  const st = settlements[id];
  if (!st) return [];
  const market = st.buildings['markets'] ?? 0;
  const road = effect(world, st, 'roadLevel');
  const port = effect(world, st, 'portLevel');
  const out: TradeLinkValue[] = [];
  for (const link of world.tradeLinks[id] ?? []) {
    // (Speed pass 4: most links are simply too long for the town's own road, or need a harbour it
    // has not got or cannot use: asked first, these cost nothing.)
    if (link.kind === 'land') {
      if (link.steps !== undefined && link.steps > r.tradeLinkMaxSteps + road) continue;
    } else if (port < 1 || st.blockaded) continue;
    const other = settlements[link.to];
    if (!other) continue;
    if (canTrade && !canTrade(st.owner, other.owner)) continue;
    // Ocean routes need a deep-water culture on at least one side (brief §5.8).
    if (
      link.deep &&
      !canSailDeep(world, st.owner) &&
      !canSailDeep(world, other.owner) &&
      !st.techBonus?.['deepWater'] &&
      !other.techBonus?.['deepWater']
    )
      continue;
    const base = r.tradeBaseCoin + Math.trunc(regionGoods(world, link.to) / 2);
    const marketPct = 100 + market * r.marketTradePctPerLevel;
    let value: number;
    if (link.kind === 'land') {
      const otherRoad = effect(world, other, 'roadLevel');
      const reach = r.tradeLinkMaxSteps + Math.min(road, otherRoad);
      const steps = link.steps ?? stepsFrom(world, id)?.get(link.to);
      if (steps === undefined || steps > reach) continue;
      const roadPct = 100 + Math.min(road, otherRoad) * r.roadTradePctPerLevel;
      value = Math.trunc((base * marketPct * roadPct) / (100 * 100));
    } else {
      const otherPort = effect(world, other, 'portLevel');
      if (port < 1 || otherPort < 1) continue;
      // A blockaded harbour has no sea trade (Phase 6b fleets).
      if (st.blockaded || other.blockaded) continue;
      const lengthPct = 100 + Math.trunc(link.seaTiles / r.seaTradeTilesPerBonusPct);
      const portPct = 100 + Math.min(port, otherPort) * r.roadTradePctPerLevel;
      value = Math.trunc((base * marketPct * lengthPct * portPct) / (100 * 100 * 100));
    }
    out.push({ to: link.to, kind: link.kind, value });
  }
  return out;
}

export interface IncomeBreakdown {
  tax: number;
  trade: number;
  farming: number;
  mining: number;
  /** Phase 18b: pilgrims at a holy site or relic (untouched by corruption: it is spent in the town). */
  pilgrims: number;
  /** Phase 19: visitors to a monument (spent in the town too). */
  visitors: number;
  corruption: number;
  /** tax + trade + farming + mining + pilgrims + visitors − corruption, per year. */
  net: number;
}

/** Yearly income of one settlement for its owner (zero while rioting or independent). */
export function settlementIncomeYear(
  world: World,
  settlements: Readonly<Record<string, SettlementState>>,
  id: string,
  canTrade?: (a: string, b: string) => boolean,
  factions?: Readonly<Record<string, FactionState>>,
): IncomeBreakdown {
  const zero = {
    tax: 0,
    trade: 0,
    farming: 0,
    mining: 0,
    pilgrims: 0,
    visitors: 0,
    corruption: 0,
    net: 0,
  };
  const st = settlements[id];
  if (!st || st.owner === 'independent' || st.rioting) return zero;
  const r = world.rules;
  const isCastle = st.type === 'castle';
  const tax = taxYear(r, st.population, st.taxRate, effect(world, st, 'taxBp'), isCastle);
  const linkSum = tradeLinks(world, settlements, id, canTrade).reduce((sum, l) => sum + l.value, 0);
  let trade = Math.trunc((linkSum * (10000 + effect(world, st, 'tradeBp'))) / 10000);
  if (isCastle) trade = Math.trunc((trade * r.castleTradePct) / 100);
  const farming = farmYear(r, st.population, effect(world, st, 'farmBp'));
  const mining = effect(world, st, 'mineCoin');
  const gov = st.governorBonus;
  // A governor adds (or, with poor traits, removes) a share of gross income and cuts corruption.
  const gross = Math.max(
    0,
    Math.trunc(((tax + trade + farming + mining) * (10000 + (gov?.incomeBp ?? 0))) / 10000),
  );
  const capital = capitalOf(world, factions, st.owner);
  const steps =
    capital && settlements[capital]?.owner === st.owner
      ? stepsFrom(world, capital)?.get(id)
      : undefined;
  // Communication technologies cut the cost of distance (owner request, December 2026).
  const left = distanceLeftBp(r, effect(world, st, 'distanceCutBp'));
  const corrBp = Math.max(
    0,
    Math.trunc((corruptionBp(r, steps) * left) / 10000) - (gov?.corruptionCutBp ?? 0),
  );
  const corruption = Math.trunc((gross * corrBp) / 10000);
  const pilgrims = st.pilgrimCoin ?? 0;
  const visitors = effect(world, st, 'pilgrimCoin');
  return {
    tax,
    trade,
    farming,
    mining,
    pilgrims,
    visitors,
    corruption,
    net: gross + pilgrims + visitors - corruption,
  };
}

/** An amount less a share in basis points (never more than all of it). */
export function cutBy(amount: number, bp: number): number {
  return amount - Math.trunc((amount * Math.max(0, Math.min(10000, bp))) / 10000);
}

/** Yearly upkeep of a garrison after free slots (free slots cover the costliest units first). */
export function garrisonUpkeepYear(world: World, st: SettlementState): number {
  const free =
    (world.rules.freeGarrisonSlots[st.type === 'castle' ? 1 : 0] ?? 0) +
    effect(world, st, 'garrisonSlots');
  const costs = st.garrison.map((g) => world.units[g.unit]?.upkeep ?? 0).sort((a, b) => b - a);
  const full = costs.slice(free).reduce((a, b) => a + b, 0);
  // Phase 19: a monument may make soldiers kept here cheaper.
  return cutBy(full, effect(world, st, 'armyUpkeepBp'));
}

/**
 * Phase 17b-2 (N11): a big realm pays more to keep its soldiers: each settlement beyond the first
 * `realmUpkeepFreeTowns` adds `realmUpkeepPctPerTown` percent to garrison and army upkeep, up to
 * `realmUpkeepMaxPct`. Returns the extra upkeep on `military` (the same period as `military`).
 */
export function realmSizeUpkeep(rules: EconomyRules, towns: number, military: number): number {
  const per = rules.realmUpkeepPctPerTown ?? 0;
  if (per <= 0 || military <= 0) return 0;
  const pct = Math.min(
    rules.realmUpkeepMaxPct ?? 0,
    Math.max(0, towns - (rules.realmUpkeepFreeTowns ?? 0)) * per,
  );
  return Math.trunc((military * pct) / 100);
}

/** Squalor in basis points of growth per year: rises with population, reduced by health buildings. */
export function squalorBp(rules: EconomyRules, population: number, healthBp: number): number {
  const reduced = 10000 - Math.min(healthBp, 9000);
  return Math.trunc((population * rules.squalorPerThousandBp * reduced) / (1000 * 10000));
}

/**
 * Owner request (23 December 2026): order lost to squalor, in basis points. It grows with the
 * square of population, so a city five times larger suffers twenty-five times the squalor
 * (3,000 people about 1%, 15,000 about 25% before health buildings), up to a ceiling. Health
 * buildings cut it as before.
 */
export function squalorOrderBp(rules: EconomyRules, population: number, healthBp: number): number {
  const reduced = 10000 - Math.min(healthBp, 9000);
  const k = Math.trunc(population / 10); // tens of people, so the square stays a safe integer
  const raw = Math.trunc((k * k * rules.squalorOrderMilliPerKSq) / (10000 * 1000));
  return Math.min(rules.squalorOrderMaxBp, Math.trunc((raw * reduced) / 10000));
}

/**
 * Owner request (23 December 2026): small towns grow faster and large ones slower, all else equal.
 * Growth is multiplied by 2R / (population + R), R = `growth.sizeRefPop`: half again as fast at
 * half that size, half as fast at three times it.
 */
export function sizeGrowthBp(rules: EconomyRules, population: number, growthBp: number): number {
  if (growthBp <= 0) return 0;
  const ref = rules.growthSizeRefPop;
  return Math.trunc((growthBp * 2 * ref) / (Math.max(0, population) + ref)) - growthBp;
}

/** What is left of a flood's harm to a town (Phase 17c-1): fading evenly over its turns. */
export function floodLeft(st: SettlementState, part: 'orderBp' | 'growthBp'): number {
  const f = st.flood;
  return f ? Math.trunc((f[part] * f.turnsLeft) / Math.max(1, f.totalTurns)) : 0;
}

/** Growth per year in basis points of population (brief §5.4); halved when order is 60–79%. */
export function growthBpYear(world: World, st: SettlementState): number {
  return growthBreakdown(world, st).total;
}

/** Review 3a (14 December 2026): the parts of a town's yearly growth (bp), for its breakdown card. */
export function growthBreakdown(
  world: World,
  st: SettlementState,
): {
  base: number;
  buildings: number;
  tax: number;
  squalor: number;
  flood: number;
  /** Faster growth in a small town (positive), slower in a large one (negative). */
  size: number;
  /** Growth lost because order is below the normal line (growth is halved). */
  lowOrder: number;
  total: number;
} {
  const r = world.rules;
  const base = r.growthBaseBp;
  const buildings = effect(world, st, 'growthBp');
  const tax = r.growthTaxBp[st.taxRate] ?? 0;
  const squalor = squalorBp(r, st.population, effect(world, st, 'healthBp'));
  const flood = floodLeft(st, 'growthBp');
  let g = base + buildings + tax - squalor - flood;
  const size = sizeGrowthBp(r, st.population, g);
  g += size;
  const [normal = 8000] = r.orderThresholdsBp;
  let lowOrder = 0;
  if (g > 0 && st.order < normal) {
    lowOrder = g - Math.trunc(g / 2);
    g -= lowOrder;
  }
  return { base, buildings, tax, squalor, flood, size, lowOrder, total: g };
}

/**
 * Population after one turn of growth, respecting the castle cap; never below 1. A town that grows
 * at all gains at least one person a year (26 December 2026: below some 60 people the gain was
 * rounded down to nothing, and the smallest places could never recover).
 */
export function grownPopulation(
  world: World,
  st: SettlementState,
  pacing: Pacing,
  turn: number,
): number {
  const bp = growthBpYear(world, st);
  let yearly = Math.trunc((st.population * bp) / 10000);
  if (bp > 0 && yearly === 0 && !st.dormant) yearly = 1;
  let pop = st.population + perTurn(yearly, pacing, turn);
  if (st.type === 'castle') pop = Math.min(pop, world.rules.castleTierPopCap[st.tier - 1] ?? pop);
  return Math.max(1, pop);
}

/**
 * Owner request (23 December 2026): the order a town's places of worship give. Among the people
 * of the building's faith it gives `worshipFollowerOrderPct` of its listed order; among the rest
 * it costs `worshipOtherOrderPct` of it. `listed` is the plain sum of their listed order, which
 * the ordinary building total leaves out.
 */
export function worshipOrderBp(
  world: World,
  st: SettlementState,
): { listed: number; order: number } {
  const r = world.religion;
  let listed = 0;
  let order = 0;
  // (Speed pass 5: which places of worship a town has is worked out once per building list.)
  for (const { faith, value } of worshipIn(world, st.buildings)) {
    const share = st.religion[faith] ?? 0;
    listed += value;
    order += Math.trunc(
      (value * (r.worshipFollowerOrderPct * share - r.worshipOtherOrderPct * (10000 - share))) /
        (100 * 10000),
    );
  }
  return { listed, order };
}

/** The order a town loses to squalor (basis points), after its health buildings. */
export function townSqualorBp(
  world: World,
  st: SettlementState,
  totals = buildingEffects(world, st.buildings),
): number {
  return squalorOrderBp(world.rules, st.population, effectOf(totals, st, 'healthBp'));
}

export interface OrderBreakdown {
  base: number;
  garrison: number;
  buildings: number;
  /**
   * Owner request (23 December 2026): places of worship, weighed by who follows their faith
   * (much more order among the faithful, less among the rest). Not part of `buildings`.
   */
  worship: number;
  faith: number;
  squalor: number;
  distance: number;
  tax: number;
  culture: number;
  bankruptcy: number;
  conquest: number;
  /** Owner request (26 December 2026): the survivors of a massacre, too frightened to rise. */
  petrified: number;
  /** Phase 17c-1 (J1): the river's change of course. */
  flood: number;
  /** The governor's traits (Phase 4). */
  governor: number;
  /** Standing with the faith's authority (Phase 5). */
  standing: number;
  /** Phase 18b: a holy site, relic or religious figure in the town. */
  holy: number;
  /** Phase 18b: a blessing, a censure or the ruler's absence, everywhere in the realm. */
  church: number;
  /** Phase 19: monuments, here and within reach. */
  wonders: number;
  /** Clamped to 0–20000 basis points (0–200%). */
  total: number;
}

/** Public order (brief §5.5) with every term, so the UI can explain it. */
export function orderBreakdown(
  world: World,
  settlements: Readonly<Record<string, SettlementState>>,
  factions: Readonly<Record<string, FactionState>>,
  id: string,
): OrderBreakdown {
  const lines = {} as OrderBreakdown;
  sumOrder(world, settlements, factions, id, lines);
  return lines;
}

/**
 * `orderBreakdown(…).total` alone (speed pass 5): the end of a turn asks it twice for every town
 * and has no use for the twenty lines. Both add up in `sumOrder`, so they cannot differ.
 */
export function orderTotal(
  world: World,
  settlements: Readonly<Record<string, SettlementState>>,
  factions: Readonly<Record<string, FactionState>>,
  id: string,
): number {
  return sumOrder(world, settlements, factions, id);
}

/** Adds up a town's order; the single terms are written into `lines` when it is given. */
function sumOrder(
  world: World,
  settlements: Readonly<Record<string, SettlementState>>,
  factions: Readonly<Record<string, FactionState>>,
  id: string,
  lines?: OrderBreakdown,
): number {
  const r = world.rules;
  const st = settlements[id]!;
  const staticS = world.settlements[id];
  const owner = world.factions[st.owner];
  const totals = buildingEffects(world, st.buildings);
  const men = st.garrison.reduce((sum, g: GarrisonUnit) => sum + g.men, 0);
  const garrison = Math.min(r.garrisonCapBp, men * r.garrisonPerManBp);
  const { listed: worshipListed, order: worship } = worshipOrderBp(world, st);
  const wonders = st.wonderBonus?.['orderBp'] ?? 0;
  const buildings = effectOf(totals, st, 'orderBp') - worshipListed - wonders;
  const rulerReligion = religionOf(world, { factions }, st.owner) ?? majorityReligion(st.religion);
  const share = st.religion[rulerReligion] ?? 0;
  let faith = Math.trunc((r.faithMaxBp * (2 * share - 10000)) / 10000);
  // Protected-minority customs (e.g. dhimmi status) halve the cost of other faiths (brief §5.11).
  if (faith < 0 && owner && world.cultures[owner.culture]?.protectedMinorities)
    faith = Math.trunc(faith / 2);
  // Standing with the faith's authority (brief §5.11): good standing gives order.
  const standing = owner ? (factions[owner.id]?.standing ?? 0) * world.religion.standingOrderBp : 0;
  const squalor = townSqualorBp(world, st, totals);
  let distance = 0;
  let tax = 0;
  let culture = 0;
  let bankruptcy = 0;
  if (owner) {
    const capital = capitalOf(world, factions, owner.id) ?? owner.capital;
    const steps =
      settlements[capital]?.owner === st.owner ? stepsFrom(world, capital)?.get(id) : undefined;
    distance = Math.trunc(
      ((steps ?? 6) *
        r.distancePerStepBp *
        distanceLeftBp(r, effectOf(totals, st, 'distanceCutBp'))) /
        10000,
    );
    tax = r.orderTaxBp[st.taxRate] ?? 0;
    // Phase 9: a culture of the same group counts half as foreign.
    if (staticS) {
      const kin = cultureKinship(world, staticS.culture, owner.culture);
      culture =
        kin === 2 ? 0 : kin === 1 ? Math.trunc(r.cultureDifferenceBp / 2) : r.cultureDifferenceBp;
    }
    if (factions[owner.id]?.bankrupt) bankruptcy = r.bankruptcyOrderBp;
  }
  const conquest = st.conquest
    ? Math.trunc(
        (st.conquest.orderBp * st.conquest.turnsLeft) / Math.max(1, st.conquest.totalTurns),
      )
    : 0;
  const petrified = st.petrified?.orderBp ?? 0;
  const flood = floodLeft(st, 'orderBp');
  const governor = st.governorBonus?.orderBp ?? 0;
  const holy = st.holyOrderBp ?? 0;
  const church = owner ? (factions[owner.id]?.faithOrderBp ?? 0) : 0;
  const raw =
    r.orderBaseBp +
    garrison +
    buildings +
    worship +
    faith +
    governor +
    standing +
    holy +
    church +
    wonders +
    petrified +
    tax -
    squalor -
    distance -
    culture -
    bankruptcy -
    conquest -
    flood;
  const total = Math.max(0, Math.min(20000, raw));
  if (lines)
    Object.assign(lines, {
      base: r.orderBaseBp,
      garrison,
      buildings,
      worship,
      faith,
      squalor,
      distance,
      tax,
      culture,
      bankruptcy,
      conquest,
      petrified,
      flood,
      governor,
      standing,
      holy,
      church,
      wonders,
      total,
    } satisfies OrderBreakdown);
  return total;
}

export function majorityReligion(shares: Readonly<Record<string, number>>): string {
  // The first of the largest shares in id order (worked out without sorting the ids).
  return maxKey(shares);
}

/** Riot chance in basis points for an order value (0 at or above the riot threshold). */
export function riotChanceBp(rules: EconomyRules, order: number): number {
  const riotBelow = rules.orderThresholdsBp[1] ?? 6000;
  if (order >= riotBelow) return 0;
  return Math.min(10000, Math.trunc(((riotBelow - order) * rules.riotChancePerBp) / 100));
}

/** Revolt chance in basis points (0 at or above the revolt threshold). */
export function revoltChanceBp(rules: EconomyRules, order: number): number {
  const revoltBelow = rules.orderThresholdsBp[2] ?? 3000;
  if (order >= revoltBelow) return 0;
  return Math.min(10000, Math.trunc(((revoltBelow - order) * rules.revoltChancePerBp) / 100));
}

/**
 * A town's chance (bp) to revolt at the end of the turn: none while its people are petrified (owner
 * request, 26 December 2026), when the ruler's soldiers in the town outnumber them (owner request,
 * same day), or when it has no ruler to rise against.
 */
export function townRevoltChanceBp(
  rules: EconomyRules,
  st: Pick<SettlementState, 'owner' | 'petrified' | 'population'>,
  order: number,
  soldiers: number,
): number {
  if (st.petrified || st.owner === 'independent' || st.population < soldiers) return 0;
  return revoltChanceBp(rules, order);
}

/** The ruler's soldiers in a town: its garrison and the realm's armies standing in it. */
export function soldiersInTown(
  world: World,
  armies: Readonly<Record<string, ArmyState>>,
  id: string,
  st: Pick<SettlementState, 'owner' | 'garrison'>,
): number {
  let men = st.garrison.reduce((n, g) => n + g.men, 0);
  const tile = world.settlementTile[id];
  if (tile === undefined) return men;
  // (Not stableIds: the turn passes its working list, which later steps still change.)
  for (const aid of sortedIds(armies)) {
    const a = armies[aid]!;
    if (a.tile === tile && a.owner === st.owner) men += a.units.reduce((n, u) => n + u.men, 0);
  }
  return men;
}

/** Build time in turns for a building level: years × pacing (a year and a half: rounded up). */
export function buildTurns(years: number, pacing: Pacing): number {
  return Math.max(1, turnsForYears(years, pacing));
}
