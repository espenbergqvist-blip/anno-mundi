import type { SessionInfo } from './seats.ts';
import type { Pacing } from './calendar.ts';
import type { WinterSeverity } from './climate.ts';
import type { FactionState, SettlementState } from './economy/state.ts';
import type { CharacterState, Court } from './characters/state.ts';
import type { AgentState } from './agents/agents.ts';
import type { DealOffer } from './diplomacy/deals.ts';
import type { Relation } from './diplomacy/relations.ts';
import type { SanctionedWar } from './religion/state.ts';
import type { FaithState } from './religion/faithState.ts';
import type { ArmyState } from './military/state.ts';
import type { WarRecord } from './military/war.ts';
import type { RngState } from './rng.ts';

export type { FactionState, SettlementState } from './economy/state.ts';
export type { ArmyState, ArmyUnit } from './military/state.ts';
export type { Attributes, CharacterState, Court } from './characters/state.ts';

/** Bump when the GameState shape changes; add a migration in save.ts. */
import type { StoryState } from './events/story.ts';
import type { FleetState } from './military/fleets.ts';
import type { HistoryState } from './events/world.ts';
import type { AmbitionState } from './events/ambitions.ts';
import type { CrisisState } from './events/crises.ts';
import type { PolicyState } from './policy.ts';
import type { KnownLands } from './knowledge.ts';
import type { Campaign, Outcome } from './victory.ts';

export const DIFFICULTIES = ['easy', 'normal', 'hard', 'very_hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const SAVE_VERSION = 27;

export interface PlayerSlot {
  id: string;
  /** null = observer (no faction). */
  factionId: string | null;
  /** Multiplayer (19 December 2026): the name the player typed, if any (shown to the others). */
  name?: string;
}

export interface GameState {
  meta: {
    saveVersion: number;
    scenarioId: string;
    seed: number;
    pacing: Pacing;
    startYear: number;
    turn: number;
    /** Severity of the winter in whichever hemisphere is in winter this turn (rolled each turn). */
    winterSeverity: WinterSeverity;
    /** Next number for army ids (army_1, army_2, …). */
    nextArmyId: number;
    /** Next number for generated character ids (ch_1, ch_2, …). */
    nextCharacterId: number;
    /** Next number for agent ids (agent_1, …). */
    nextAgentId: number;
    /** Next number for offer and sanctioned-war ids. */
    nextDealId: number;
    /** Next number for fleet ids (fleet_1, …; Phase 6b). */
    nextFleetId: number;
    /** Campaign chosen at New game (Phase 7; Long by default). */
    campaign?: Campaign;
    /** Factions led by humans at the start (to recognise a defeat after the slot turns observer). */
    humanFactions?: string[];
    /** Victory, defeat or the campaign's end, once reached. */
    outcome?: Outcome;
    /** Hot-seat (Phase 8): whose turn it is when saved (index into `players`). */
    activePlayer?: number;
    /** Phase 17c-3 (J3): realms start knowing only the world their people knew (New game option). */
    historicalMaps?: boolean;
    /** Multiplayer (save format 23): online or on one computer, and the turn time limit. */
    session?: SessionInfo;
  };
  /** Rule numbers copied from balance.json at game start, so a save replays with its own rules. */
  rules: {
    /** Weights in basis points for [mild, normal, cold, harsh] winters. */
    winterSeverityBp: number[];
    /**
     * Phase 17a (M4): the largest shift of the snowline from one winter to the next, in tenths of
     * a severity (balance.json `climate.snowShiftMax`).
     */
    snowShiftMax?: number;
    /** Difficulty chosen at New game (Phase 7, owner request). */
    difficulty: Difficulty;
    /** Extra income for computer realms, percent (brief §5.15: +0, +15, +30). */
    aiIncomePct: number;
    /** Computer war and demand readiness, percent of normal. */
    aiAggressionPct: number;
  };
  rng: RngState;
  players: PlayerSlot[];
  factions: Record<string, FactionState>;
  settlements: Record<string, SettlementState>;
  armies: Record<string, ArmyState>;
  /** Pairs at war, as "a|b" with a < b, sorted. */
  wars: string[];
  /** Per war: when it began and what each side has lost. */
  warInfo: Record<string, WarRecord>;
  /** Sacks remembered by the victims' culture group until a year (brief §5.9; used by diplomacy in Phase 5). */
  sackMemory: { culture: string; by: string; untilYear: number }[];
  /** Every character ever in play (the dead stay for the family tree). */
  characters: Record<string, CharacterState>;
  /** Ruler and heir per faction. */
  courts: Record<string, Court>;
  /** Agents on the map (brief §5.7). */
  agents: Record<string, AgentState>;
  /** Per human player's faction: the last owner seen of each settlement (fog of war memory). */
  intel: Record<string, Record<string, string>>;
  /** Treaties and stances per pair "a|b" (war itself stays in `wars`). */
  relations: Record<string, Relation>;
  /** Reputation per faction, −100 … +100 (brief §5.10). */
  reputation: Record<string, number>;
  /** Deals waiting for a human player's answer. */
  offers: DealOffer[];
  sanctionedWars: SanctionedWar[];
  /** Phase 18b: religious leaders, realms' religious life, holy sites and figures. */
  faith: FaithState;
  /** Realm events: which have fired, and choices waiting for human players (Phase 6b). */
  story: StoryState;
  /** Fleets at sea or in harbour (Phase 6b). */
  fleets: Record<string, FleetState>;
  /** World events: flags and the plague (Phase 7). */
  history: HistoryState;
  /** Ambitions (Phase 15a): baselines and steps done per realm. */
  ambitions: AmbitionState;
  /** Era crises (Phase 15a): each crisis's stage, threatened realms and their preparations. */
  crises: CrisisState;
  /** Town policies of human realms (Phase 15b). */
  policies: PolicyState;
  /** Phase 17c-3 (J3): what each realm knows of the world; absent = everyone knows everything. */
  knowledge?: Record<string, KnownLands>;
}
