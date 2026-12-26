/**
 * Achievements (Phase 16b; Build Prompt v3, Pillar F item 7; owner decision: about 30, all
 * visible, no rewards in play). Display only: the worker gathers a few facts about each human
 * realm at the end of a turn, `metAchievements` compares them and the turn's events with the
 * conditions in `data/presentation/achievements.json`, and the interface keeps what was earned in
 * this browser. Game rules and determinism are untouched.
 */
import {
  dateOfTurn,
  settlementsOf,
  type Achievement,
  type GameEvent,
  type GameState,
  type World,
} from '@anno/sim';
import { ambitionsView } from './workerAmbitions.ts';
import { settlementById } from './staticData.ts';

/** What the conditions are tested against: one human realm at the end of a turn. */
export interface AchievementFacts {
  turn: number;
  year: number;
  /** The realm still holds land. */
  alive: boolean;
  towns: number;
  /** Towns held when the game began (size achievements need more than that). */
  startTowns: number;
  held: ReadonlySet<string>;
  /** Each town's people now and when the game began (a town must grow past the mark). */
  townSizes: { now: number; start: number }[];
  treasury: number;
  /** Last turn's income. */
  income: number;
  techs: number;
  ambitionsDone: number;
  difficulty: string;
}

/** The facts for one realm (in the worker). */
export function achievementFacts(world: World, s: GameState, me: string): AchievementFacts {
  const towns = settlementsOf(s.settlements, me);
  const f = s.factions[me];
  const rows = ambitionsView(world, s, me)?.rows ?? [];
  return {
    turn: s.meta.turn,
    year: dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year,
    alive: towns.length > 0,
    towns: towns.length,
    startTowns: s.ambitions.baseline[me]?.settlements ?? towns.length,
    held: new Set(towns),
    townSizes: towns.map((id) => ({
      now: s.settlements[id]!.population,
      start: settlementById.get(id)?.gamePopulation ?? 0,
    })),
    treasury: f?.treasury ?? 0,
    income: f?.lastIncome ?? 0,
    techs: f?.techs?.length ?? 0,
    ambitionsDone: rows.filter(
      (r) => r.steps.length > 0 && r.steps.every((x) => x.state === 'done'),
    ).length,
    difficulty: s.rules.difficulty,
  };
}

/** Did this turn's events or the realm's state meet the condition? */
function met(
  a: Achievement,
  f: AchievementFacts,
  events: readonly GameEvent[],
  me: string,
): boolean {
  const c = a.condition;
  switch (c.kind) {
    case 'turns':
      return f.alive && f.turn >= c.count;
    case 'year':
      return f.alive && f.year >= c.year;
    case 'towns':
      return f.towns >= c.count && f.towns > f.startTowns;
    case 'population':
      return f.townSizes.some((t) => t.now >= c.count && t.start < c.count);
    case 'treasury':
      return f.treasury >= c.amount && f.treasury >= c.turnsOfIncome * f.income;
    case 'techs':
      return f.techs >= c.count;
    case 'ambitions':
      return f.ambitionsDone >= c.count;
    case 'holdsSome':
      return c.settlements.filter((id) => f.held.has(id)).length >= c.count;
    case 'battle':
      return events.some((e) => {
        if (e.type !== 'Battle') return false;
        const mine = e.attacker === me ? 'attacker' : e.defender === me ? 'defender' : null;
        if (!mine || e.winner !== mine) return false;
        if (c.decisive && !e.decisive) return false;
        if (c.outnumberedPct !== undefined) {
          const start = e.strength[0];
          if (!start) return false;
          const ours = mine === 'attacker' ? start.attacker : start.defender;
          const theirs = mine === 'attacker' ? start.defender : start.attacker;
          if (ours <= 0 || theirs * 100 < ours * c.outnumberedPct) return false;
        }
        return true;
      });
    case 'seaBattle':
      return events.some(
        (e) =>
          e.type === 'SeaBattle' && e.winner === me && (e.attacker === me || e.defender === me),
      );
    case 'capture':
      return events.some(
        (e) =>
          e.type === 'SettlementCaptured' &&
          e.to === me &&
          (c.settlement === undefined || e.settlementId === c.settlement),
      );
    case 'tierUp':
      return events.some((e) => e.type === 'TierUp' && e.owner === me && e.tier >= c.tier);
    case 'building':
      return events.some(
        (e) => e.type === 'BuildingCompleted' && e.owner === me && e.level >= c.level,
      );
    case 'peace':
      return events.some((e) => e.type === 'PeaceMade' && (e.a === me || e.b === me));
    case 'allyJoined':
      return events.some((e) => e.type === 'AllyJoined' && e.with === me);
    case 'tribute':
      return events.some((e) => e.type === 'PaymentMade' && e.tribute && e.to === me);
    case 'marriage':
      return events.some((e) => e.type === 'Married' && e.faction === me);
    case 'succession':
      return events.some((e) => e.type === 'Succession' && e.faction === me && e.from !== null);
    case 'crisisEnded':
      return f.alive && events.some((e) => e.type === 'CrisisEnded');
    case 'holyWarWon':
      return events.some((e) => e.type === 'SanctionedWarEnded' && e.success && e.winner === me);
    case 'pilgrimage':
      return events.some((e) => e.type === 'RulerReturned' && e.faction === me);
    case 'spoils':
      return events.some(
        (e) =>
          e.type === 'SpoilsSettled' &&
          e.faction === me &&
          (c.choices as string[]).includes(e.choice),
      );
    case 'holyPeace':
      return events.some(
        (e) => e.type === 'SanctionedWarEnded' && e.agreed && e.targetOwner === me,
      );
    case 'ruling':
      return events.some(
        (e) =>
          e.type === 'RulingDone' &&
          e.faction === me &&
          e.good &&
          e.ruling === c.ruling &&
          (c.choice === undefined || e.choice === c.choice),
      );
    case 'victory':
      return events.some(
        (e) =>
          e.type === 'CampaignOutcome' &&
          e.outcome.kind === 'victory' &&
          e.outcome.faction === me &&
          (!c.difficulty || (c.difficulty as string[]).includes(f.difficulty)),
      );
  }
}

/** The ids of the achievements met by this realm at the end of this turn (in data order). */
export function metAchievements(
  defs: readonly Achievement[],
  facts: AchievementFacts,
  events: readonly GameEvent[],
  me: string,
): string[] {
  return defs.filter((a) => met(a, facts, events, me)).map((a) => a.id);
}

/** Every human realm in the game before or after a turn (one that just fell still counts). */
export function humanRealms(
  s: GameState,
  before: readonly { factionId: string | null }[] = [],
): string[] {
  const out = new Set<string>();
  for (const p of [...before, ...s.players]) if (p.factionId) out.add(p.factionId);
  return [...out].sort();
}

/** One earned achievement, as kept in this browser. */
export interface EarnedAchievement {
  realm: string;
  year: number;
  turn: number;
  difficulty: string;
  /** When it was earned (the player's clock; display only). */
  at: string;
}

const KEY = 'anno-mundi.achievements';

export function loadEarned(): Record<string, EarnedAchievement> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    return v && typeof v === 'object' ? (v as Record<string, EarnedAchievement>) : {};
  } catch {
    return {};
  }
}

/**
 * Records newly met achievements; returns the ids earned for the first time. An achievement is
 * kept once per browser, with the realm and year of the first time.
 */
export function recordEarned(
  met: Record<string, string[]>,
  at: { year: number; turn: number; difficulty: string; now: string },
  store: Record<string, EarnedAchievement> = loadEarned(),
): { earned: { id: string; realm: string }[]; store: Record<string, EarnedAchievement> } {
  const earned: { id: string; realm: string }[] = [];
  const next = { ...store };
  for (const realm of Object.keys(met).sort())
    for (const id of met[realm]!) {
      if (next[id]) continue;
      next[id] = { realm, year: at.year, turn: at.turn, difficulty: at.difficulty, at: at.now };
      earned.push({ id, realm });
    }
  return { earned, store: next };
}

export function saveEarned(store: Record<string, EarnedAchievement>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // Storage full or blocked: the achievement shows now and is simply not kept.
  }
}
