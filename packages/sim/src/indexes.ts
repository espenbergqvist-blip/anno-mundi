/**
 * Lookups worked out once per state record (speed pass, December 2026). The simulation asks "which
 * settlements does this realm hold?" and "what do this town's buildings add up to?" thousands of
 * times a turn; each used to walk all 1,500 settlements or sort a town's building list again.
 * These answers are remembered by the record object they were worked out from. State records are
 * replaced, never edited, so a remembered answer stays true; code that does edit a private copy in
 * place calls `forgetDerived` on it (util/verify.ts), and the test suite re-checks every answer.
 */
import type { SettlementState } from './economy/state.ts';
import type { World } from './economy/world.ts';
import type { ArmyState } from './military/state.ts';
import { stableIds } from './util/sortedIds.ts';
import { derivedCache, remembered, sameList } from './util/verify.ts';

type Settlements = Readonly<Record<string, SettlementState>>;
type Armies = Readonly<Record<string, ArmyState>>;
const NONE: readonly string[] = Object.freeze([]);

function sameIndex(
  a: ReadonlyMap<string, readonly string[]>,
  b: ReadonlyMap<string, readonly string[]>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) {
    const w = b.get(k);
    if (!w || !sameList(v, w)) return false;
  }
  return true;
}

function byOwner(
  record: Readonly<Record<string, { owner: string }>>,
): Map<string, readonly string[]> {
  const out = new Map<string, string[]>();
  for (const id of stableIds(record)) {
    const owner = record[id]!.owner;
    const list = out.get(owner);
    if (list) list.push(id);
    else out.set(owner, [id]);
  }
  for (const list of out.values()) Object.freeze(list);
  return out;
}

const settlementOwners = derivedCache<object, Map<string, readonly string[]>>();

/** The settlements a realm holds, in id order (shared and frozen: do not change it). */
export function settlementsOf(settlements: Settlements, faction: string): readonly string[] {
  return (
    remembered(
      settlementOwners,
      settlements,
      () => byOwner(settlements),
      sameIndex,
      'settlements by owner',
    ).get(faction) ?? NONE
  );
}

const armyOwners = derivedCache<object, Map<string, readonly string[]>>();

/** A realm's armies, in id order (shared and frozen). Only for an armies record that is complete. */
export function armiesOf(armies: Armies, faction: string): readonly string[] {
  return (
    remembered(armyOwners, armies, () => byOwner(armies), sameIndex, 'armies by owner').get(
      faction,
    ) ?? NONE
  );
}

const effectTotals = derivedCache<object, WeakMap<World, Map<string, number>>>();

/**
 * Every effect of a settlement's buildings, summed by kind (each chain counts its current level
 * only). Remembered by the settlement's `buildings` record, per world.
 */
export function buildingEffects(
  world: World,
  buildings: SettlementState['buildings'],
): ReadonlyMap<string, number> {
  let byWorld = effectTotals.get(buildings);
  if (!byWorld) effectTotals.set(buildings, (byWorld = new WeakMap()));
  return remembered(
    byWorld,
    world,
    () => {
      const totals = new Map<string, number>();
      for (const chainId of stableIds(buildings)) {
        const lv = world.buildings[chainId]?.levels[buildings[chainId]! - 1];
        if (!lv) continue;
        for (const e of lv.effects) totals.set(e.kind, (totals.get(e.kind) ?? 0) + e.value);
      }
      return totals;
    },
    (a, b) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v),
    'building effects',
  );
}
