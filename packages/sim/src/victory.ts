/**
 * Victory, defeat and the final score (Phase 7; brief §5.14). The campaign is chosen at New game
 * (owner decision; Long by default):
 * - Short (to 1500 in 18-month turns, Phase 17d; was 1250): 40 settlements (more for a realm that
 *   starts larger, see `SETTLEMENT_GOAL`) including the realm's 3 heartland settlements, or 2 of
 *   its named historical rivals eliminated.
 * - Long (to 1500): 100 settlements (more for a large realm), or 4 of the realm's 8 nearest Great
 *   Cities (more for a realm that starts with several), and survive.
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
/**
 * The Great Cities of 1000 across the world (design review, batch 4, 14 December 2026: the old
 * list of 8 had 5 around the Mediterranean). Each realm's goal is the 8 of these nearest its
 * capital (`greatCitiesFor`), of which it must hold 4, so Song, Chola or Ghana have a path as
 * reachable as Byzantium's. [U] The choice of cities is estimated (model knowledge — needs
 * verification); see docs/HISTORY_NOTES.md.
 */
export const GREAT_CITIES = [
  // Europe and the Mediterranean
  'constantinople',
  'rome',
  'cordoba',
  'venice',
  'paris',
  'kyiv',
  'regensburg',
  'palermo',
  'novgorod',
  'bolghar',
  // The Islamic world and Central Asia
  'baghdad',
  'cairo',
  'damascus',
  'kairouan',
  'fez',
  'nishapur',
  'bukhara',
  'samarkand',
  'rayy',
  'kashgar',
  'aden',
  // Africa south of the Sahara
  'koumbisaleh',
  'gao',
  'jenne',
  'njimi',
  'ife',
  'olddongola',
  'aksum',
  'kilwa',
  'mogadishu',
  'mapungubwe',
  // South Asia
  'thanjavur',
  'kannauj',
  'lahore',
  'multan',
  'kanchipuram',
  'somnath',
  // East and Southeast Asia
  'kaifeng',
  'changan',
  'hangzhou',
  'guangzhou',
  'quanzhou',
  'heiankyo',
  'gyeongju',
  'shangjing',
  'yasodharapura',
  'bagan',
  'palembang',
  // The Americas
  'tollan',
  'chichenitza',
  'cholula',
  'chaco',
  'cahokia',
  'tiwanaku',
  'chanchan',
  'pachacamac',
  // Oceania
  'tongatapu',
  'upolu',
  'rewa',
  'taputapuatea',
] as const;
/** How many Great Cities each realm is set, and how many of them it must hold. */
export const GREAT_CITIES_EACH = 8;
export const GREAT_CITIES_NEEDED = 4;

/**
 * A realm's own Great Cities: the `GREAT_CITIES_EACH` nearest its capital, by squared tile
 * distance (the map wraps east–west), ties by id. Without a map, the first ones in the list.
 */
export function greatCitiesFor(world: World, faction: string): string[] {
  const all = GREAT_CITIES.filter((c) => world.settlements[c]);
  const cols = world.map?.cols ?? 0;
  const home = world.settlementTile[world.factions[faction]?.capital ?? ''];
  if (!cols || home === undefined) return all.slice(0, GREAT_CITIES_EACH);
  const hc = home % cols;
  const hr = Math.floor(home / cols);
  return all
    .map((c) => {
      const t = world.settlementTile[c];
      if (t === undefined) return { c, d: Number.MAX_SAFE_INTEGER };
      const dc0 = Math.abs((t % cols) - hc);
      const dc = Math.min(dc0, cols - dc0);
      const dr = Math.floor(t / cols) - hr;
      return { c, d: dc * dc + dr * dr };
    })
    .sort((a, b) => a.d - b.d || (a.c < b.c ? -1 : 1))
    .slice(0, GREAT_CITIES_EACH)
    .map((x) => x.c);
}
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

/**
 * Owner bug report (22 December 2026): Byzantium won the short campaign after one turn, because it
 * starts with 46 settlements and the goal was 40 (Song started past the long campaign's goals
 * too). A realm's goals are now measured from where it starts: the settlement goal is the base
 * goal or the starting count plus a fixed growth, whichever is larger, and the Great City goal is
 * 4 or the number held at the start plus 2 (at most all 8). Realms that start below the old goals
 * keep them unchanged.
 */
export const SETTLEMENT_GOAL: Record<Campaign, { base: number; growth: number }> = {
  short: { base: 40, growth: 20 },
  long: { base: 100, growth: 50 },
};
export const GREAT_CITIES_GROWTH = 2;

const startCache = new WeakMap<World, Map<string, number>>();
/** Settlements each realm holds at the start of the campaign (from the world's data, so fixed). */
function startingCount(world: World, faction: string): number {
  let by = startCache.get(world);
  if (!by) {
    by = new Map();
    for (const id of stableIds(world.settlements)) {
      const o = world.settlements[id]!.owner1000;
      by.set(o, (by.get(o) ?? 0) + 1);
    }
    startCache.set(world, by);
  }
  return by.get(faction) ?? 0;
}

/** How many settlements `faction` must hold to win this campaign. */
export function settlementsNeeded(world: World, campaign: Campaign, faction: string): number {
  const g = SETTLEMENT_GOAL[campaign];
  return Math.max(g.base, startingCount(world, faction) + g.growth);
}

/** How many of its Great Cities `faction` must hold to win the long campaign. */
export function greatCitiesNeeded(world: World, faction: string): number {
  const atStart = greatCitiesFor(world, faction).filter(
    (c) => world.settlements[c]?.owner1000 === faction,
  ).length;
  return Math.min(GREAT_CITIES_EACH, Math.max(GREAT_CITIES_NEEDED, atStart + GREAT_CITIES_GROWTH));
}

const held = (s: GameState, f: string) =>
  stableIds(s.settlements).filter((id) => s.settlements[id]!.owner === f);

/** Progress toward the campaign goal, for the screen. */
export function goalProgress(world: World, s: GameState, faction: string) {
  const campaign: Campaign = s.meta.campaign ?? 'long';
  const mine = held(s, faction);
  const heart = (world.factions[faction]?.heartland ?? []).slice(0, 3);
  const rivals = world.factions[faction]?.rivals ?? [];
  const needRivals = Math.min(2, rivals.length);
  const greatHeld = greatCitiesFor(world, faction).filter(
    (c) => s.settlements[c]?.owner === faction,
  );
  return {
    campaign,
    endYear: CAMPAIGN_END[campaign],
    settlements: mine.length,
    settlementsNeeded: settlementsNeeded(world, campaign, faction),
    heartlandHeld: heart.filter((h) => s.settlements[h]?.owner === faction).length,
    heartlandNeeded: heart.length,
    rivalsEliminated: rivals.filter((r) => !s.factions[r]).length,
    rivalsNeeded: needRivals,
    greatCities: greatHeld.length,
    greatCitiesNeeded: greatCitiesNeeded(world, faction),
  };
}

function won(world: World, s: GameState, faction: string): string | null {
  const g = goalProgress(world, s, faction);
  if (g.campaign === 'short') {
    if (g.settlements >= g.settlementsNeeded && g.heartlandHeld >= g.heartlandNeeded)
      return 'settlements';
    if (g.rivalsNeeded > 0 && g.rivalsEliminated >= g.rivalsNeeded) return 'rivals';
    return null;
  }
  if (g.settlements >= g.settlementsNeeded) return 'settlements';
  if (g.greatCities >= g.greatCitiesNeeded) return 'greatCities';
  return null;
}

/** The six parts of the final score, in points (design review, batch 4: shown on the end screen). */
export interface ScoreParts {
  settlements: number;
  people: number;
  treasury: number;
  learning: number;
  standing: number;
  buildings: number;
}

/** Final score parts (brief §5.14): settlements, population, treasury, technologies, standing, buildings. */
export function scoreParts(s: GameState, faction: string): ScoreParts {
  const fs = s.factions[faction];
  if (!fs)
    return { settlements: 0, people: 0, treasury: 0, learning: 0, standing: 0, buildings: 0 };
  let pop = 0;
  let buildings = 0;
  const mine = held(s, faction);
  for (const id of mine) {
    const st = s.settlements[id]!;
    pop += st.population;
    for (const c of sortedIds(st.buildings)) buildings += st.buildings[c]!;
  }
  return {
    settlements: mine.length * 100,
    people: Math.trunc(pop / 100),
    treasury: Math.trunc(Math.max(0, fs.treasury) / 100),
    learning: (fs.techs?.length ?? 0) * 50,
    standing: Math.max(0, fs.standing ?? 0),
    buildings: buildings * 5,
  };
}

/** Final score: the sum of its parts. */
export function scoreOf(s: GameState, faction: string): number {
  const p = scoreParts(s, faction);
  return p.settlements + p.people + p.treasury + p.learning + p.standing + p.buildings;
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
