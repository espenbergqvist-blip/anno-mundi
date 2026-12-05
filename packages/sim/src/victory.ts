/**
 * Victory, defeat and the final score (Phase 7; brief §5.14). The campaign is chosen at New game
 * (owner decision; Long by default):
 * - Short (to 1500 in 18-month turns, Phase 17d; was 1250): 40 settlements including the realm's 3 heartland settlements, or 2 of its
 *   named historical rivals eliminated.
 * - Long (to 1500): 100 settlements, or 4 of the 8 Great Cities, and survive.
 * - At the end year every surviving realm is scored and ranked.
 * - Defeat: all settlements lost, or the dynasty ends (the realm is destroyed).
 * The game may continue after a victory; the outcome is recorded once.
 */
import { dateOfTurn } from './calendar.ts';
import type { World } from './economy/world.ts';
import type { GameState } from './state.ts';
import { sortedIds, stableIds } from './util/sortedIds.ts';

export const CAMPAIGNS = ['short', 'long'] as const;
export type Campaign = (typeof CAMPAIGNS)[number];
export const GREAT_CITIES = [
  'constantinople',
  'baghdad',
  'cairo',
  'kaifeng',
  'cordoba',
  'rome',
  'yasodharapura',
  'thanjavur',
] as const;
/**
 * Owner decision (Phase 17d): both campaigns run to 1500; the short one in turns of a year and a
 * half (and with its smaller goal), so it has about a third as many turns as the long one.
 */
export const CAMPAIGN_END: Record<Campaign, number> = { short: 1500, long: 1500 };

export interface Outcome {
  kind: 'victory' | 'defeat' | 'ended';
  faction: string | null;
  turn: number;
  year: number;
  reason: string;
}

export type VictoryEvent = { type: 'CampaignOutcome'; outcome: Outcome };

const held = (s: GameState, f: string) =>
  stableIds(s.settlements).filter((id) => s.settlements[id]!.owner === f);

/** Progress toward the campaign goal, for the screen. */
export function goalProgress(world: World, s: GameState, faction: string) {
  const campaign: Campaign = s.meta.campaign ?? 'long';
  const mine = held(s, faction);
  const heart = (world.factions[faction]?.heartland ?? []).slice(0, 3);
  const rivals = world.factions[faction]?.rivals ?? [];
  const needRivals = Math.min(2, rivals.length);
  const greatHeld = GREAT_CITIES.filter((c) => s.settlements[c]?.owner === faction);
  return {
    campaign,
    endYear: CAMPAIGN_END[campaign],
    settlements: mine.length,
    settlementsNeeded: campaign === 'short' ? 40 : 100,
    heartlandHeld: heart.filter((h) => s.settlements[h]?.owner === faction).length,
    heartlandNeeded: heart.length,
    rivalsEliminated: rivals.filter((r) => !s.factions[r]).length,
    rivalsNeeded: needRivals,
    greatCities: greatHeld.length,
    greatCitiesNeeded: 4,
  };
}

function won(world: World, s: GameState, faction: string): string | null {
  const g = goalProgress(world, s, faction);
  if (g.campaign === 'short') {
    if (g.settlements >= 40 && g.heartlandHeld >= g.heartlandNeeded) return 'settlements';
    if (g.rivalsNeeded > 0 && g.rivalsEliminated >= g.rivalsNeeded) return 'rivals';
    return null;
  }
  if (g.settlements >= 100) return 'settlements';
  if (g.greatCities >= 4) return 'greatCities';
  return null;
}

/** Final score (brief §5.14): settlements, population, treasury, technologies, standing, buildings. */
export function scoreOf(s: GameState, faction: string): number {
  const fs = s.factions[faction];
  if (!fs) return 0;
  let pop = 0;
  let buildings = 0;
  const mine = held(s, faction);
  for (const id of mine) {
    const st = s.settlements[id]!;
    pop += st.population;
    for (const c of sortedIds(st.buildings)) buildings += st.buildings[c]!;
  }
  return (
    mine.length * 100 +
    Math.trunc(pop / 100) +
    Math.trunc(Math.max(0, fs.treasury) / 100) +
    (fs.techs?.length ?? 0) * 50 +
    Math.max(0, fs.standing ?? 0) +
    buildings * 5
  );
}

export function ranking(s: GameState): { faction: string; score: number }[] {
  return sortedIds(s.factions)
    .map((f) => ({ faction: f, score: scoreOf(s, f) }))
    .sort((a, b) => b.score - a.score || (a.faction < b.faction ? -1 : 1));
}

/** End of turn: the human players' victory or defeat, and the campaign's end. Recorded once. */
export function checkOutcome(
  world: World,
  s: GameState,
  destroyed: readonly string[],
): { state: GameState; events: VictoryEvent[] } {
  if (s.meta.outcome) return { state: s, events: [] };
  const turn = s.meta.turn;
  const year = dateOfTurn(turn, s.meta.pacing, s.meta.startYear).year;
  const campaign: Campaign = s.meta.campaign ?? 'long';
  let outcome: Outcome | null = null;
  for (const p of s.players) {
    if (!p.factionId) continue;
    const reason = won(world, s, p.factionId);
    if (reason) {
      outcome = { kind: 'victory', faction: p.factionId, turn, year, reason };
      break;
    }
  }
  // A realm that fell this turn: the player who led it has become an observer.
  for (const f of destroyed)
    if (!outcome && world.factions[f]?.tier !== 'emergent' && s.meta.humanFactions?.includes(f))
      outcome = { kind: 'defeat', faction: f, turn, year, reason: 'destroyed' };
  if (!outcome && year >= CAMPAIGN_END[campaign])
    outcome = { kind: 'ended', faction: null, turn, year, reason: campaign };
  if (!outcome) return { state: s, events: [] };
  return {
    state: { ...s, meta: { ...s.meta, outcome } },
    events: [{ type: 'CampaignOutcome', outcome }],
  };
}
