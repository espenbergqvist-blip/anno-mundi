/**
 * Town policies carried out (Phase 15b; Build Prompt v3, Pillar F item 4). For a human realm,
 * turns each town's policy into ordinary commands (tax, one building, garrison recruits) within
 * the spending share the player set, and says what it did and why. The worker runs this at the
 * end of the turn, before the turn is processed, so the turn stays pure and the commands are in
 * the turn log like the player's own. Pure and deterministic: towns in id order.
 */
import {
  buildOptions,
  checkRecruit,
  dateOfTurn,
  policiesOf,
  policyOf,
  settlementIncomeYear,
  settlementsOf,
  unitsOfCulture,
  yearlyPerTurn,
  type Balance,
  type BuildCheck,
  type Command,
  type GameState,
  type Policy,
  type World,
  religionOf,
  unitsInTraining,
} from '@anno/sim';
import { worshipPleases } from './economyAi.ts';

export interface PolicySettings {
  /** The treasury is never taken below this many turns of expenses. */
  reserveTurns: number;
  /** Tax rate each policy aims for (grow, fortify, money, order). */
  taxRate: readonly number[];
  /** Below this order a town's tax is lowered whatever its policy (bp). */
  orderFloorBp: number;
  /** "Make money" raises tax only while order stays above this (bp). */
  orderMoneyBp: number;
  /** "Keep order" recruits garrison below this order (bp). */
  orderRecruitBp: number;
  /** "Fortify" keeps this many units beyond the town's tier. */
  fortifyExtraUnits: number;
}

export function policySettingsFrom(balance: Balance): PolicySettings {
  const v = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing ${k}`);
    return e.value;
  };
  return {
    reserveTurns: v('policy.reserveTurns') as number,
    taxRate: v('policy.taxRate') as number[],
    orderFloorBp: v('policy.orderFloorBp') as number,
    orderMoneyBp: v('policy.orderMoneyBp') as number,
    orderRecruitBp: v('policy.orderRecruitBp') as number,
    fortifyExtraUnits: v('policy.fortifyExtraUnits') as number,
  };
}

const ORDER: readonly Policy[] = ['grow', 'fortify', 'money', 'order'];

/** Building wishes per policy, most wanted first ('worship' = the realm's own faith); other buildings come after. */
export const POLICY_BUILDS: Readonly<Record<Policy, readonly string[]>> = {
  grow: ['farms', 'health', 'core_government', 'roads', 'worship', 'markets', 'ports', 'unique'],
  fortify: ['walls', 'barracks', 'archery', 'stables', 'core_government', 'farms', 'worship'],
  money: ['markets', 'ports', 'roads', 'mines', 'unique', 'core_government', 'farms', 'learning'],
  order: ['worship', 'core_government', 'health', 'learning', 'walls', 'farms', 'markets'],
};

/** What an automated town did, for the turn summary (locale key `policy.note.<kind>`). */
export interface PolicyNote {
  settlement: string;
  policy: Policy;
  kind: 'built' | 'taxUp' | 'taxDown' | 'recruit' | 'noMoney';
  /** The building chain and level, or the unit. */
  what?: string;
  level?: number;
}

function slotOf(world: World, chain: string): string {
  const c = world.buildings[chain];
  if (!c) return chain;
  if (c.category === 'religion') return 'worship';
  if (c.category === 'unique') return 'unique';
  return chain;
}

export function planPolicies(
  world: World,
  s: GameState,
  faction: string,
  settings: PolicySettings,
): { commands: Command[]; notes: PolicyNote[] } {
  const commands: Command[] = [];
  const notes: PolicyNote[] = [];
  const fs = s.factions[faction];
  const realm = world.factions[faction];
  if (!fs || !realm) return { commands, notes };
  const towns = settlementsOf(s.settlements, faction).filter(
    (id) => policyOf(s, faction, id) !== null,
  );
  if (!towns.length) return { commands, notes };
  const faith = religionOf(world, s, faction)!;
  const share = policiesOf(s, faction).spendPct;
  // Spending: a share of the turn's income, never below the reserve.
  const reserve = Math.max(0, fs.lastExpenses) * settings.reserveTurns;
  // Review B1 (14 December 2026): before the first turn there is no last income yet, so
  // automation built nothing on turn one. Estimate it from the towns instead.
  const income = fs.lastIncome > 0 ? fs.lastIncome : firstTurnIncome(world, s, faction);
  let money = Math.min(Math.trunc((income * share) / 100), Math.max(0, fs.treasury - reserve));
  let margin = fs.lastIncome - fs.lastExpenses;
  const techs = fs.techs ?? [];
  const year = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
  let short = false;

  for (const id of towns) {
    const st = s.settlements[id]!;
    const policy = policyOf(s, faction, id)!;
    // Tax: towards the policy's rate, one step a turn; lower whatever the policy if order is low.
    const want = settings.taxRate[ORDER.indexOf(policy)] ?? 1;
    let rate = st.taxRate as number;
    if (st.order < settings.orderFloorBp && rate > 0) rate--;
    else if (rate > want) rate--;
    else if (rate < want && (policy !== 'money' || st.order > settings.orderMoneyBp)) rate++;
    if (rate !== st.taxRate) {
      commands.push({
        type: 'SetTaxRate',
        factionId: faction,
        settlementId: id,
        rate: rate as 0 | 1 | 2 | 3,
      });
      notes.push({ settlement: id, policy, kind: rate > st.taxRate ? 'taxUp' : 'taxDown' });
    }

    // Building: one at a time, when the queue is empty, the most wanted the money allows.
    if (st.buildQueue.length === 0) {
      const wishes = POLICY_BUILDS[policy];
      // The policy's own wishes first, then anything else useful (as the computer does).
      const rank = (chain: string) => {
        const slot = slotOf(world, chain);
        if (
          slot === 'worship' &&
          (world.buildings[chain]?.requiresReligion !== faith || !worshipPleases(world, st, faith))
        )
          return -1;
        const i = wishes.indexOf(slot);
        return i >= 0 ? i : wishes.length;
      };
      const options = buildOptions(world, st, id, s.meta.pacing, s.settlements, techs, fs.religion)
        .filter((o): o is Extract<BuildCheck, { ok: true }> => o.ok && rank(o.chain) >= 0)
        .sort((a, b) => rank(a.chain) - rank(b.chain) || (a.chain < b.chain ? -1 : 1));
      const best = options.find((o) => o.cost <= money);
      if (best) {
        commands.push({
          type: 'QueueBuilding',
          factionId: faction,
          settlementId: id,
          chain: best.chain,
        });
        notes.push({ settlement: id, policy, kind: 'built', what: best.chain, level: best.level });
        money -= best.cost;
      } else if (options.length) short = true;
    }

    // Garrison: fortify keeps tier + extra units; keep order recruits while order is low.
    const fortify =
      policy === 'fortify' && st.garrison.length < st.tier + settings.fortifyExtraUnits;
    const calm = policy === 'order' && st.order < settings.orderRecruitBp;
    if ((fortify || calm) && unitsInTraining(st) === 0) {
      const unit = unitsOfCulture(world, realm.culture)
        .filter(
          (u) =>
            u.tags.includes('infantry') &&
            u.cost <= money &&
            u.upkeep <= margin &&
            checkRecruit(world, st, u.id, year, techs).ok,
        )
        // Fortify: the strongest affordable; order: the cheapest.
        .sort((a, b) => (fortify ? b.cost - a.cost : a.cost - b.cost) || (a.id < b.id ? -1 : 1))[0];
      if (unit) {
        commands.push({ type: 'RecruitUnit', factionId: faction, settlementId: id, unit: unit.id });
        notes.push({ settlement: id, policy, kind: 'recruit', what: unit.id });
        money -= unit.cost;
        margin -= unit.upkeep;
      } else short = true;
    }
  }
  if (short && towns[0])
    notes.push({ settlement: towns[0], policy: policyOf(s, faction, towns[0])!, kind: 'noMoney' });
  return { commands, notes };
}

/** Income a realm will earn this turn, for the turn before any income was recorded. */
function firstTurnIncome(world: World, s: GameState, faction: string): number {
  let yearly = 0;
  for (const id of settlementsOf(s.settlements, faction))
    yearly += settlementIncomeYear(world, s.settlements, id, undefined, s.factions).net;
  return Math.max(0, yearlyPerTurn(yearly, s.meta.pacing));
}
