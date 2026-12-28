/**
 * Phase 19 (W8): when a computer realm works on a monument. Only at peace, with its books in order
 * and a reserve left; it finishes what it began before it starts another, and it prefers what suits
 * its faith and its character. Pure and deterministic; every town looked at costs one unit of work.
 */
import {
  checkMonument,
  deriveRng,
  monumentStage,
  projectOf,
  religionOf,
  rollBp,
  salt,
  seedRng,
  settlementsOf,
  type Command,
  type Faction,
  type GameState,
  type MonumentEffectKind,
  type Pacing,
  type World,
} from '@anno/sim';
import type { Budget } from './budget.ts';

export interface MonumentAiSettings {
  /** Years of the realm's expenses that must be left after paying. */
  reserveYears: number;
  /** The realm saves for a stage that costs at most this many years of its income. */
  saveYears: number;
  /** While it saves, this share of its usual building money may still be spent. */
  saveBuildPct: number;
  /** The town must be at least this content (bp). */
  minOrderBp: number;
  /** The share of monuments computer realms ever begin (bp): any, and those to a realm's taste. */
  interestBp: readonly number[];
  /** Chance a year (bp) that a realm begins a new one when it could. */
  startChanceBp: number;
}

/** A yearly chance as a chance per turn. */
function chancePerTurn(yearly: number, pacing: Pacing): number {
  return pacing === '18m' ? Math.trunc((yearly * 3) / 2) : Math.trunc(yearly / pacing);
}

/** What each character likes best in a monument. */
export const MONUMENT_TASTE: Readonly<
  Record<Faction['personality'], readonly MonumentEffectKind[]>
> = {
  mercantile: [
    'tradeBp',
    'taxBp',
    'portLevel',
    'roadLevel',
    'pilgrimCoin',
    'shipCostBp',
    'mineCoin',
  ],
  expansionist: ['distanceCutBp', 'garrisonSlots', 'armyUpkeepBp', 'prestige', 'buildCostBp'],
  defensive: ['wallLevel', 'garrisonSlots', 'orderBp', 'healthBp', 'farmBp'],
  devout: ['conversionBp', 'orderBp', 'pilgrimCoin', 'techDiffusionBp', 'agentSkill'],
  opportunist: ['prestige', 'tradeBp', 'mineCoin', 'pilgrimCoin', 'taxBp'],
};

export interface MonumentPlan {
  command: Command | null;
  /** Coin the command takes. */
  spent: number;
  /** The realm is saving for a stage. */
  saving: boolean;
}

export function planMonument(
  world: World,
  state: GameState,
  factionId: string,
  settings: MonumentAiSettings,
  books: { atWar: boolean; yearIncome: number; yearExpenses: number },
  budget: Budget,
): MonumentPlan {
  const none: MonumentPlan = { command: null, spent: 0, saving: false };
  const faction = world.factions[factionId];
  const fs = state.factions[factionId];
  if (!faction || !fs || !world.monuments.length || books.atWar) return none;
  if (books.yearIncome <= books.yearExpenses) return none;
  const towns = settlementsOf(state.settlements, factionId).filter((id) => world.monumentAt[id]);
  if (!towns.length) return none;
  const free = fs.treasury - books.yearExpenses * settings.reserveYears;
  // A damaged monument first: a repair is cheap beside what it brings back.
  for (const id of towns) {
    if (!state.settlements[id]!.monument?.damaged || !budget.spend()) continue;
    const c = checkMonument(world, state, id, 'repair');
    if (c.ok && c.cost <= free)
      return {
        command: { type: 'WorkOnMonument', factionId, settlementId: id, action: 'repair' },
        spent: c.cost,
        saving: false,
      };
  }
  if (projectOf(world, state.settlements, factionId)) return none;
  const faith = religionOf(world, state, factionId) ?? '';
  const taste = MONUMENT_TASTE[faction.personality];
  const [starts] = rollBp(
    deriveRng(state.rng, salt(`${factionId}|monument|${state.meta.turn}`)),
    chancePerTurn(settings.startChanceBp, state.meta.pacing),
  );
  // Which monuments the computer cares for is settled by the game's seed.
  const wanted = (monument: string, liked: boolean): boolean =>
    rollBp(
      deriveRng(seedRng(state.meta.seed), salt(`monument|${monument}`)),
      settings.interestBp[liked ? 1 : 0] ?? 10000,
    )[0];
  let best: { id: string; cost: number; score: number } | null = null;
  for (const id of towns) {
    const st = state.settlements[id]!;
    const m = world.monumentAt[id]!;
    const begun = monumentStage(st) > (m.standing ? 1 : 0) ? monumentStage(st) : 0;
    const liked = taste.indexOf(m.effects.main);
    if (begun === 0 && !(starts && wanted(m.id, liked >= 0))) continue;
    if (st.order < settings.minOrderBp || !budget.spend()) continue;
    const c = checkMonument(world, state, id, 'build');
    if (!c.ok || c.cost > Math.max(free, books.yearIncome * settings.saveYears)) continue;
    const score =
      begun * 1000 +
      (liked >= 0 ? 300 - liked * 20 : 0) +
      (m.faiths.includes(faith) ? 150 : 0) -
      Math.trunc(c.cost / 1000);
    // (Towns come in id order, so equal scores keep the first.)
    if (!best || score > best.score) best = { id, cost: c.cost, score };
  }
  if (!best) return none;
  if (best.cost > free) return { ...none, saving: true };
  return {
    command: { type: 'WorkOnMonument', factionId, settlementId: best.id, action: 'build' },
    spent: best.cost,
    saving: false,
  };
}
