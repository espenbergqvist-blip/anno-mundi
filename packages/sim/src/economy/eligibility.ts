import type { Unit } from '../data/schemas.ts';
import { stableIds } from '../util/sortedIds.ts';
import type { Pacing } from '../calendar.ts';
import type { SettlementState } from './state.ts';
import type { World } from './world.ts';
import { buildTurns, cutBy, effect } from './formulas.ts';
import { settlementsOf } from '../indexes.ts';
import { groupOf, inCulture } from '../culture.ts';

export type BuildCheck =
  | { ok: true; chain: string; level: number; cost: number; turns: number }
  | { ok: false; chain: string; level: number; reason: string };

/**
 * Whether the next level of a building chain can be queued in a settlement,
 * counting levels already queued (brief §5.2–5.3).
 */
/**
 * What a building level costs: its price in the data, raised for the top levels by
 * `construction.levelCostPct` (Phase 17b-2, N11: a money sink for rich realms).
 */
export function buildingLevelCost(world: World, chainId: string, level: number): number {
  const base = world.buildings[chainId]?.levels[level - 1]?.cost ?? 0;
  const pct =
    world.rules.levelCostPct?.[Math.min(level, world.rules.levelCostPct.length) - 1] ?? 100;
  return Math.trunc((base * pct) / 100);
}

export function checkBuild(
  world: World,
  st: SettlementState,
  settlementId: string,
  chainId: string,
  pacing: Pacing,
  /** Every settlement, for once-per-realm landmarks. */
  allSettlements?: Readonly<Record<string, SettlementState>>,
  /** The owner's technologies (Phase 7); levels that need one are closed without it. */
  techs?: readonly string[],
  /** The faith the owner's crown took, when it changed (Phase 18d). */
  crownFaith?: string,
): BuildCheck {
  const chain = world.buildings[chainId];
  const queued = st.buildQueue.filter((q) => q.chain === chainId).length;
  const level = (st.buildings[chainId] ?? 0) + queued + 1;
  const fail = (reason: string): BuildCheck => ({ ok: false, chain: chainId, level, reason });
  if (!chain) return fail('unknown building');
  const lv = chain.levels[level - 1];
  if (!lv) return fail('fully built');
  const staticS = world.settlements[settlementId];
  if (!staticS) return fail('unknown settlement');
  const owner = world.factions[st.owner];
  const culture = world.cultures[owner?.culture ?? staticS.culture];
  if (lv.requiresTech && !(techs ?? []).includes(lv.requiresTech))
    return fail(`needs ${world.technologies[lv.requiresTech]?.name ?? lv.requiresTech}`);
  if (chain.cityOnly && st.type !== 'city') return fail('cities only');
  if (chain.castleOnly && st.type !== 'castle') return fail('castles only');
  if (chain.coastal && !staticS.isPort) return fail('needs a coast');
  if (
    chain.requiresResource.length &&
    !chain.requiresResource.some((r) => staticS.resources.includes(r))
  ) {
    return fail('needs a mineral resource');
  }
  // Owner request (Dec 2026): the realm's own faith may always raise a place of worship in a city
  // with none (the one-faith rule below still applies), even where nobody yet follows it.
  if (
    chain.requiresReligion &&
    !st.religion[chain.requiresReligion] &&
    chain.requiresReligion !== (crownFaith ?? owner?.religion)
  )
    return fail('that faith is not present');
  // Owner request (Phase 17a, M10): one faith's place of worship per city. Another faith's temple,
  // built or queued, closes this one; temples already standing in old saves are left alone.
  if (chain.requiresReligion && otherFaithTemple(world, st, chain.requiresReligion))
    return fail(OTHER_FAITH);
  if (chain.requiresCulture && !inCulture(world, culture?.id ?? '', chain.requiresCulture))
    return fail('belongs to another culture');
  if (chain.requiresFaction && chain.requiresFaction !== st.owner)
    return fail('a landmark of another realm');
  if (chain.requiresFaction || chain.oncePerRealm) {
    // A landmark is built once in the realm (counting one already queued).
    const elsewhere =
      !!allSettlements &&
      settlementsOf(allSettlements, st.owner).some(
        (id) =>
          id !== settlementId &&
          ((allSettlements[id]!.buildings[chainId] ?? 0) > 0 ||
            allSettlements[id]!.buildQueue.some((q) => q.chain === chainId)),
      );
    if (elsewhere) return fail(BUILT_ELSEWHERE);
  }
  if (chainId === 'stables' && culture && !culture.hasHorses && !culture.hasCamels)
    return fail('no horses or camels');
  if (chainId === 'elephant_stables' && culture && !culture.hasElephants)
    return fail('no war elephants');
  if (chainId === 'core_government') {
    // Level n unlocks tier n: it needs tier n−1 and the population for tier n.
    if (st.tier < level - 1) return fail(`needs tier ${level - 1}`);
    const r = world.rules;
    const needed =
      st.type === 'city'
        ? (r.cityTierMinPop[level - 1] ?? Infinity)
        : Math.trunc(((r.castleTierPopCap[level - 2] ?? 0) * 3) / 4);
    if (st.population < needed) return fail(`needs ${needed} population`);
    if (st.type === 'castle' && level > r.castleTierPopCap.length)
      return fail('castles stop at tier 5');
  } else if (lv.minTier > st.tier) {
    return fail(`needs tier ${lv.minTier}`);
  }
  if (st.buildQueue.length >= world.rules.buildQueueMax) return fail('queue full');
  return {
    ok: true,
    chain: chainId,
    level,
    // Phase 19: a monument's masons may make ordinary buildings cheaper here.
    cost: cutBy(buildingLevelCost(world, chainId, level), effect(world, st, 'buildCostBp')),
    turns: buildTurns(lv.years, pacing),
  };
}

/** Why a building allowed once in a realm (a landmark, a great foundation) cannot be built again. */
export const BUILT_ELSEWHERE = 'already built elsewhere in the realm';

/** Why a second faith's temple cannot be built (Phase 17a, M10). */
export const OTHER_FAITH = 'a place of worship of another faith stands here';

/** Whether a city has (or is building) a place of worship of a faith other than `religion`. */
export function otherFaithTemple(world: World, st: SettlementState, religion: string): boolean {
  const other = (c: string) => {
    const r = world.buildings[c]?.requiresReligion;
    return !!r && r !== religion;
  };
  for (const c of stableIds(st.buildings)) if ((st.buildings[c] ?? 0) > 0 && other(c)) return true;
  return st.buildQueue.some((q) => other(q.chain));
}

/** Every chain id with its build check, for the UI and the AI (sorted by id). */
export function buildOptions(
  world: World,
  st: SettlementState,
  settlementId: string,
  pacing: Pacing,
  allSettlements?: Readonly<Record<string, SettlementState>>,
  techs?: readonly string[],
  crownFaith?: string,
): BuildCheck[] {
  return candidateChains(world, settlementId, st.owner, crownFaith).map((c) =>
    checkBuild(world, st, settlementId, c, pacing, allSettlements, techs, crownFaith),
  );
}

const candidates = new WeakMap<World, Map<string, readonly string[]>>();

/**
 * The building chains a settlement lists under an owner, before the per-turn checks. It depends
 * only on the settlement's place and the owner's culture, so it is worked out once for each
 * settlement and owner (speed pass: the computer asks for every town every turn).
 */
function candidateChains(
  world: World,
  settlementId: string,
  owner: string,
  crownFaith?: string,
): readonly string[] {
  let byKey = candidates.get(world);
  if (!byKey) candidates.set(world, (byKey = new Map()));
  const key = `${settlementId}|${owner}|${crownFaith ?? ''}`;
  const hit = byKey.get(key);
  if (hit) return hit;
  // Owner request (Phase 6b): a city away from water never lists harbour buildings.
  const staticS = world.settlements[settlementId];
  const port = staticS?.isPort ?? false;
  const culture = world.factions[owner]?.culture;
  const cult = world.cultures[culture ?? staticS?.culture ?? ''];
  const list = Object.freeze(
    stableIds(world.buildings)
      .filter((c) => port || !world.buildings[c]!.coastal)
      // Phase 19: landmarks a monument has taken the place of are not offered any more.
      .filter((c) => !world.retiredLandmarks.has(c))
      // Other cultures' unique buildings and other realms' landmarks are not listed (Phase 6b).
      .filter((c) => {
        const b = world.buildings[c]!;
        if (b.requiresFaction && b.requiresFaction !== owner) return false;
        // Phase 18b: a great foundation is raised only by rulers of its faith.
        if (
          b.oncePerRealm &&
          b.requiresReligion !== (crownFaith ?? world.factions[owner]?.religion)
        )
          return false;
        return !b.requiresCulture || inCulture(world, culture ?? '', b.requiresCulture);
      })
      // Owner request (Phase 8): never list what this settlement can never build: mines without
      // a mineral resource, elephant pens without war elephants, stables without horses or camels.
      .filter((c) => {
        const b = world.buildings[c]!;
        if (
          b.requiresResource.length &&
          !b.requiresResource.some((r) => staticS?.resources.includes(r))
        )
          return false;
        if (c === 'elephant_stables' && cult && !cult.hasElephants) return false;
        if (c === 'stables' && cult && !cult.hasHorses && !cult.hasCamels) return false;
        return true;
      }),
  );
  byKey.set(key, list);
  return list;
}

export type RecruitCheck = { ok: true; unit: Unit } | { ok: false; reason: string };

/** Whether the owner can recruit a unit here: owner's culture roster and the settlement's buildings. */
export function checkRecruit(
  world: World,
  st: SettlementState,
  unitId: string,
  /** Current year: later-era units need it to have arrived (`fromYear`). */
  year?: number,
  /** The owner's technologies (Phase 7). */
  techs?: readonly string[],
): RecruitCheck {
  const unit = world.units[unitId];
  if (!unit) return { ok: false, reason: 'unknown unit' };
  if (unit.fromYear !== undefined && year !== undefined && year < unit.fromYear)
    return { ok: false, reason: `available from ${unit.fromYear}` };
  if (unit.requiresTech && techs !== undefined && !techs.includes(unit.requiresTech))
    return {
      ok: false,
      reason: `needs ${world.technologies[unit.requiresTech]?.name ?? unit.requiresTech}`,
    };
  const owner = world.factions[st.owner];
  if (!owner) return { ok: false, reason: 'independent settlements do not recruit' };
  // Phase 17b (N4): a besieged town can't raise troops; its queue waits for the siege to end.
  if (st.siege) return { ok: false, reason: 'the town is besieged' };
  if (!inCulture(world, owner.culture, unit.culture))
    return { ok: false, reason: "not in this faction's roster" };
  if (unit.tags.includes('bodyguard')) return { ok: false, reason: 'comes only with a leader' };
  const [chain, minLevel] = unit.recruitFrom;
  if ((st.buildings[chain] ?? 0) < minLevel)
    return { ok: false, reason: `needs ${chain} level ${minLevel}` };
  if (unitsInTraining(st) >= world.rules.recruitQueueMax)
    return { ok: false, reason: 'queue full' };
  return { ok: true, unit };
}

/** Soldiers and ships in training (agents train beside them and take none of their places). */
export function unitsInTraining(st: Pick<SettlementState, 'recruitQueue'>): number {
  return st.recruitQueue.filter((q) => !q.agent).length;
}

const rosters = new WeakMap<World, Map<string, readonly Unit[]>>();

/** Units of a culture sorted by id (worked out once per world and culture; shared and frozen). */
export function unitsOfCulture(world: World, culture: string): readonly Unit[] {
  let byCulture = rosters.get(world);
  if (!byCulture) rosters.set(world, (byCulture = new Map()));
  let roster = byCulture.get(culture);
  if (!roster) {
    roster = Object.freeze(
      stableIds(world.units)
        .map((id) => world.units[id]!)
        .filter((u) => inCulture(world, culture, u.culture) && !u.tags.includes('bodyguard')),
    );
    byCulture.set(culture, roster);
  }
  return roster;
}

/** The culture's guard unit for a leader who takes the field, if it has one. */
export function bodyguardUnit(world: World, culture: string): string | null {
  // The culture's own guard first, then its group's.
  const guard = (c: string) =>
    stableIds(world.units).find(
      (id) => world.units[id]!.culture === c && world.units[id]!.tags.includes('bodyguard'),
    );
  return guard(culture) ?? guard(groupOf(world, culture)) ?? null;
}
