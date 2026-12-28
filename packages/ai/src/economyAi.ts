import {
  type BuildCheck,
  buildOptions,
  checkRecruit,
  type Command,
  dateOfTurn,
  type GameState,
  perTurnToYearly,
  settlementsOf,
  sortedIds,
  unitsOfCulture,
  type World,
  religionOf,
  unitsInTraining,
} from '@anno/sim';
import { shipToBuild } from './fleetAi.ts';
import { byDifficulty } from './militaryAi.ts';
import type { Budget } from './budget.ts';
import { planMonument, type MonumentAiSettings } from './monumentAi.ts';
import { BUILD_PRIORITY, ORDER_FIXES } from './priorities.ts';

export interface AiSettings {
  targetsCap: number;
  spendingPeaceBp: readonly number[];
  orderLowerTaxBelowBp: number;
  orderRaiseTaxAboveBp: number;
  orderRecruitBelowBp: number;
  buildQueueTarget: number;
  /** At war: [buildings, military, reserve] shares (brief §5.15). */
  spendingWarBp: readonly number[];
  /** Units per settlement beyond its tier that the AI keeps at war and at peace. */
  warGarrisonExtra: number;
  peaceGarrisonExtra: number;
  /** A treasury above this many years of income counts as rich: garrisons grow by `richGarrisonBonus`. */
  richTreasuryYears: number;
  richGarrisonBonus: number;
  /** Ships a realm at war keeps (Phase 6b fleets); 0 = none. */
  shipsPerRealm?: number;
  /** Phase 17b-2 (N11): steps of wealth that each add `richGarrisonBonus` garrison units. */
  richMaxSteps?: number;
  /** Phase 17b-2 (N11): more garrison units at Easy, Normal, Hard and Very hard. */
  garrisonExtraByDifficulty?: readonly number[];
  /**
   * Review (14 December 2026): when the books are in the red and the treasury would run out within
   * this many turns, field-army units are disbanded (costliest first) until the books balance.
   */
  disbandReserveTurns?: number;
  /** Phase 19: when it works on a monument (absent: never). */
  monuments?: MonumentAiSettings;
}

/**
 * Owner request (23 December 2026): a place of worship pleases its own faithful and angers the
 * rest, so it only helps order where enough of the people share its faith.
 */
export function worshipPleases(
  world: World,
  st: { religion: Readonly<Record<string, number>> },
  faith: string,
): boolean {
  const share = st.religion[faith] ?? 0;
  const r = world.religion;
  return share * r.worshipFollowerOrderPct > (10000 - share) * r.worshipOtherOrderPct;
}

/** Which priority slot a chain belongs to ('worship' for any place-of-worship chain, 'unique' for unique buildings). */
function slotOf(world: World, chainId: string): string {
  const c = world.buildings[chainId];
  if (!c) return chainId;
  if (c.category === 'religion') return 'worship';
  if (c.category === 'unique') return 'unique';
  return chainId;
}

/**
 * Economy decisions for one AI faction (brief §5.15, peace spending):
 * tax by order, one building per idle queue by personality priority,
 * garrison recruitment where order is low. Pure and deterministic.
 */
export function decideEconomy(
  world: World,
  state: GameState,
  factionId: string,
  settings: AiSettings,
  budget: Budget,
): Command[] {
  const faction = world.factions[factionId];
  const fs = state.factions[factionId];
  if (!faction || !fs) return [];
  const commands: Command[] = [];
  const atWar = state.wars.some((w) => w.split('|').includes(factionId));
  const [buildShare = 6500, militaryShare = 2500] = atWar
    ? settings.spendingWarBp
    : settings.spendingPeaceBp;
  let buildMoney = Math.max(0, Math.trunc((fs.treasury * buildShare) / 10000));
  let militaryMoney = Math.max(0, Math.trunc((fs.treasury * militaryShare) / 10000));
  const priority = BUILD_PRIORITY[faction.personality];
  // Yearly surplus from last turn's books; new units must leave it at zero or above.
  const pacing = state.meta.pacing;
  let margin = perTurnToYearly(fs.lastIncome - fs.lastExpenses, pacing);
  // Phase 17b-2 (N11): the richer a realm (in steps of `richTreasuryYears` of income saved), the
  // more soldiers it keeps, up to `richMaxSteps` steps, so wealth turns into armies and upkeep.
  const yearIncome = perTurnToYearly(fs.lastIncome, pacing);
  const richSteps =
    yearIncome > 0
      ? Math.min(
          settings.richMaxSteps ?? 1,
          Math.floor(fs.treasury / (yearIncome * settings.richTreasuryYears)),
        )
      : 0;
  const extra =
    (atWar ? settings.warGarrisonExtra : settings.peaceGarrisonExtra) +
    richSteps * settings.richGarrisonBonus +
    byDifficulty(settings.garrisonExtraByDifficulty ?? [0], state.rules.difficulty);
  const owned = settlementsOf(state.settlements, factionId);
  const faith = religionOf(world, state, factionId)!;

  // Review (14 December 2026): a realm heading for bankruptcy pays off soldiers itself, instead
  // of losing one unit a turn to desertion for twenty turns while its towns go unguarded.
  const perTurnMargin = fs.lastIncome - fs.lastExpenses;
  if (
    settings.disbandReserveTurns !== undefined &&
    perTurnMargin < 0 &&
    fs.treasury + perTurnMargin * settings.disbandReserveTurns < 0
  ) {
    const units: { armyId: string; index: number; upkeep: number }[] = [];
    for (const aid of sortedIds(state.armies)) {
      const a = state.armies[aid]!;
      if (a.owner !== factionId) continue;
      a.units.forEach((u, index) =>
        units.push({ armyId: aid, index, upkeep: world.units[u.unit]?.upkeep ?? 0 }),
      );
    }
    units.sort(
      (a, b) =>
        b.upkeep - a.upkeep ||
        (a.armyId < b.armyId ? -1 : a.armyId > b.armyId ? 1 : b.index - a.index),
    );
    const gone: { armyId: string; index: number }[] = [];
    for (const u of units) {
      if (margin >= 0 || u.upkeep <= 0) break;
      gone.push(u);
      margin += u.upkeep;
    }
    // Highest index first within an army, so earlier indexes stay valid as units leave.
    gone.sort((a, b) => (a.armyId < b.armyId ? -1 : a.armyId > b.armyId ? 1 : b.index - a.index));
    for (const g of gone)
      commands.push({ type: 'DisbandUnit', factionId, armyId: g.armyId, index: g.index });
  }

  // Phase 19: a monument, when the realm is at peace and can afford it (or saves for it).
  if (settings.monuments) {
    const plan = planMonument(
      world,
      state,
      factionId,
      settings.monuments,
      { atWar, yearIncome, yearExpenses: perTurnToYearly(fs.lastExpenses, pacing) },
      budget,
    );
    if (plan.command) {
      commands.push(plan.command);
      const left = Math.max(0, fs.treasury - plan.spent);
      buildMoney = Math.trunc((left * buildShare) / 10000);
      militaryMoney = Math.trunc((left * militaryShare) / 10000);
    } else if (plan.saving)
      buildMoney = Math.trunc((buildMoney * settings.monuments.saveBuildPct) / 100);
  }

  for (const id of owned) {
    const st = state.settlements[id]!;
    // Tax: protect order first, then raise income where order is comfortable.
    if (st.order < settings.orderLowerTaxBelowBp && st.taxRate > 0) {
      commands.push({
        type: 'SetTaxRate',
        factionId,
        settlementId: id,
        rate: (st.taxRate - 1) as 0 | 1 | 2 | 3,
      });
    } else if (st.order > settings.orderRaiseTaxAboveBp && st.taxRate < 2) {
      commands.push({
        type: 'SetTaxRate',
        factionId,
        settlementId: id,
        rate: (st.taxRate + 1) as 0 | 1 | 2 | 3,
      });
    }

    if (budget.exhausted) continue; // fallback rules: taxes only
    // Building: one more item per turn while the queue is below its target length.
    if (st.buildQueue.length < settings.buildQueueTarget) {
      const options: BuildCheck[] = [];
      for (const option of buildOptions(
        world,
        st,
        id,
        state.meta.pacing,
        state.settlements,
        state.factions[factionId]?.techs ?? [],
        fs.religion,
      )) {
        if (!budget.spend()) break;
        options.push(option);
      }
      const ok = options.filter(
        (o): o is Extract<BuildCheck, { ok: true }> => o.ok && o.cost <= buildMoney,
      );
      const wantOrder = st.order < 8000;
      const rank = (o: { chain: string }) => {
        const slot = slotOf(world, o.chain);
        if (
          slot === 'worship' &&
          (world.buildings[o.chain]?.requiresReligion !== faith ||
            !worshipPleases(world, st, faith))
        )
          return 999;
        const fix = wantOrder ? ORDER_FIXES.indexOf(slot) : -1;
        if (fix >= 0) return fix - 100;
        const p = priority.indexOf(slot);
        return p < 0 ? 500 : p;
      };
      const best = ok
        .filter((o) => rank(o) < 999)
        .sort((a, b) => rank(a) - rank(b) || (a.chain < b.chain ? -1 : 1))[0];
      if (best) {
        commands.push({ type: 'QueueBuilding', factionId, settlementId: id, chain: best.chain });
        buildMoney -= best.cost;
      }
    }

    // Recruitment: where order is low (cheapest infantry), and up to a standing
    // force of tier + extra units (at war: the strongest affordable unit).
    const target = st.tier + extra;
    const lowOrder = st.order < settings.orderRecruitBelowBp;
    const understrength = st.garrison.length + unitsInTraining(st) < target;
    if ((lowOrder || understrength) && unitsInTraining(st) === 0 && budget.spend()) {
      const strongest = atWar && !lowOrder;
      const options = unitsOfCulture(world, faction.culture).filter(
        (u) =>
          (strongest
            ? !u.tags.includes('siege') && !u.tags.includes('naval')
            : u.tags.includes('infantry')) &&
          u.cost <= militaryMoney &&
          u.upkeep <= margin &&
          checkRecruit(
            world,
            st,
            u.id,
            dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year,
            state.factions[factionId]?.techs ?? [],
          ).ok,
      );
      // Phase 17b (N12): peasants only when nothing better can be raised here.
      const trained = options.filter((u) => !u.tags.includes('peasant'));
      const choice = (trained.length ? trained : options).sort(
        (a, b) => (strongest ? b.cost - a.cost : a.cost - b.cost) || (a.id < b.id ? -1 : 1),
      )[0];
      if (choice) {
        commands.push({ type: 'RecruitUnit', factionId, settlementId: id, unit: choice.id });
        militaryMoney -= choice.cost;
        margin -= choice.upkeep;
      }
    }
  }
  // Fleets (Phase 6b): at war, keep a few ships, built one at a time.
  const yearNow = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year;
  const ship = settings.shipsPerRealm
    ? shipToBuild(world, state, factionId, settings.shipsPerRealm, militaryMoney, yearNow)
    : null;
  if (ship && budget.spend())
    commands.push({
      type: 'RecruitUnit',
      factionId,
      settlementId: ship.settlementId,
      unit: ship.unit,
    });
  return commands;
}
