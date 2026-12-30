import type { MonumentEvent } from './monuments/monuments.ts';
import type { Season } from './calendar.ts';
import type { LifeEvent } from './characters/life.ts';
import type { StoryEventLog } from './events/story.ts';
import type { TechEvent } from './tech/tech.ts';
import type { WorldEventLog } from './events/world.ts';
import type { VictoryEvent } from './victory.ts';
import type { TraitEvent } from './characters/traits.ts';
import type { AgentEvent } from './agents/agents.ts';
import type { DiplomacyEvent } from './diplomacy/upkeep.ts';
import type { FaithEvent } from './religion/faith.ts';
import type { ReligionEvent } from './religion/holyWar.ts';
import type { RulingEvent } from './religion/rulings.ts';
import type { CombatEvent } from './military/combat.ts';
import type { AmbitionEvent } from './events/ambitions.ts';
import type { CrisisEvent } from './events/crises.ts';

export type GameEvent =
  | { type: 'TurnStarted'; turn: number; year: number; season: Season; winterSeverity: number }
  | { type: 'CommandRejected'; commandType: string; reason: string }
  | { type: 'FactionIncome'; factionId: string; income: number; expenses: number; treasury: number }
  | { type: 'Riot'; settlementId: string; owner: string }
  | { type: 'Revolt'; settlementId: string; from: string; to: string }
  | { type: 'Bankruptcy'; factionId: string; desertedUnit: string | null }
  | { type: 'BuildingCompleted'; settlementId: string; owner: string; chain: string; level: number }
  | { type: 'TierUp'; settlementId: string; owner: string; tier: number }
  | {
      type: 'UnitRecruited';
      settlementId: string;
      owner: string;
      unit: string;
      /** Owner request (Phase 17c-3): sent towards the town's rally point, or kept (no way there). */
      rally?: 'marching' | 'stayed';
    }
  /**
   * Owner request (30 December 2026): a player's troops marched out of a garrison as this army
   * (which may have joined another army or garrison by now).
   */
  | { type: 'MarchedOut'; settlementId: string; armyId: string; owner: string }
  | { type: 'ArmyEmbarked'; armyId: string; fleetId: string; owner: string }
  /** Owner request: a fleet sailed onto another of the realm's fleets and joined it. */
  | { type: 'FleetsMerged'; fleetId: string; mergedId: string; owner: string }
  | { type: 'ArmyLanded'; armyId: string; fleetId: string; owner: string }
  | { type: 'SeaBattle'; attacker: string; defender: string; winner: string }
  | { type: 'FleetDestroyed'; fleetId: string; owner: string; armyLost: string | null }
  | { type: 'PortBlockaded'; settlementId: string; owner: string }
  /** Phase 17b (N6): a fleet caught by a storm at sea. */
  | {
      type: 'FleetStorm';
      fleetId: string;
      owner: string;
      tile: number;
      sunk: number;
      ships: number;
      crewLost: number;
      troopsLost: number;
      lostAll: boolean;
      /** Phase 17c-2 (J4): lost in waters beyond the realm's ships, not to a chance storm. */
      beyond?: boolean;
    }
  | {
      /** Phase 17b-2: an army lost men to the cold (N7) or a sandstorm (N8). */
      type: 'WeatherLoss';
      kind: 'cold' | 'sand';
      armyId: string;
      owner: string;
      tile: number;
      men: number;
      lostAll: boolean;
    }
  | CombatEvent
  | MonumentEvent
  | LifeEvent
  | StoryEventLog
  | TechEvent
  | WorldEventLog
  | VictoryEvent
  | TraitEvent
  | AgentEvent
  | DiplomacyEvent
  | ReligionEvent
  | FaithEvent
  | RulingEvent
  | AmbitionEvent
  | CrisisEvent
  | { type: 'WarDeclared'; by: string; target: string }
  | { type: 'PeaceMade'; a: string; b: string }
  | { type: 'PeaceRefused'; by: string; target: string }
  | { type: 'IndependentBand'; settlementId: string; armyId: string }
  /** Phase 17b (N13): an army in a realm it may not enter walked out to the nearest open tile. */
  | { type: 'ArmyEvicted'; armyId: string; owner: string; realm: string; to: number };
