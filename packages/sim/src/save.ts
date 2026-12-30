import { refreshMonuments, startingMonument } from './monuments/monuments.ts';
import { GRATITUDE_KINDS, GRUDGE_KINDS } from './diplomacy/memory.ts';
import { z } from 'zod';
import { AGENT_KINDS, CLERIC_TASKS } from './agents/agents.ts';
import { dateOfTurn, turnsForYears, type Pacing } from './calendar.ts';
import { initialCharacters } from './characters/life.ts';
import { hashState, hashStateSteps } from './hash.ts';
import { recordLots, sortedIds } from './util/sortedIds.ts';
import { runSteps, type Steps } from './util/steps.ts';
import type { SettlementState } from './economy/state.ts';
import type { World } from './economy/world.ts';
import { initialSettlement, newGame } from './newGame.ts';
import { startingTechs } from './tech/tech.ts';
import { deriveRng, type RngState } from './rng.ts';
import { DealItemSchema } from './diplomacy/deals.ts';
import { emptyRelation } from './diplomacy/relations.ts';
import { SAVE_VERSION, type GameState } from './state.ts';
import { POLICIES } from './policy.ts';
import { startFaith } from './religion/faith.ts';
import {
  ACCESS,
  EMPTY_FAITH,
  FIGURE_KINDS,
  MOVEMENT_ANSWERS,
  NEW_REALM_FAITH,
  FAITH_POLICIES,
  TEMPERS,
  type RealmFaith,
} from './religion/faithState.ts';
import { CALL_ANSWERS, CALL_REASONS } from './religion/state.ts';

const ArmySaveSchema = z
  .object({
    id: z.string(),
    owner: z.string(),
    tile: z.number().int().min(0),
    units: z.array(
      z
        .object({
          unit: z.string(),
          men: z.number().int().min(0),
          exp: z.number().int().min(0).max(9),
          guardOf: z.string().optional(),
          /** Phase 17b (N7): winters spent in the snow, up to acclimatisation. */
          winters: z.number().int().min(0).max(99).optional(),
        })
        .strict(),
    ),
    captain: z.object({ command: z.number().int().min(0).max(10) }).strict(),
    general: z.string().nullable(),
    landed: z.boolean(),
    plan: z.array(z.number().int().min(0)).max(2000).optional(),
    /** Owner request (Phase 17c-3): the own town whose garrison it joins on arrival. */
    garrisonAt: z.string().optional(),
    movement: z.number().int().min(0),
    /** Phase 17b (N9): turns of recent defeats. */
    defeats: z.array(z.number().int().min(0)).max(50).optional(),
  })
  .strict();

/** Phase 18b: religious life. */
const Turn = z.number().int().min(0);
const LeaderSchema = z
  .object({
    name: z.string().min(1),
    birthYear: z.number().int(),
    sinceYear: z.number().int(),
    temper: z.enum(TEMPERS),
    piety: z.number().int().min(0).max(20),
    seat: z.string(),
    status: z.enum(['free', 'captive', 'exiled']),
    nth: z.number().int().min(0),
    favours: z.string().nullable(),
    ruler: z.string().nullable(),
  })
  .strict();
const FaithSaveSchema = z
  .object({
    leaders: z.record(z.string(), LeaderSchema),
    realms: z.record(
      z.string(),
      z
        .object({
          causes: z.array(
            z.object({ kind: z.string(), amount: z.number().int(), turn: Turn }).strict(),
          ),
          used: z.record(z.string(), Turn),
          censure: z.number().int().min(0).max(3),
          bishops: z.boolean(),
          access: z.enum(ACCESS),
          orders: z.array(z.string()),
          backing: z.number().int().min(0),
          blessedUntil: Turn,
          dispensationUntil: Turn,
          escortUntil: Turn,
          relicAt: z.string().nullable(),
          journey: z.object({ site: z.string(), returnsTurn: Turn }).strict().nullable(),
          policies: z.record(z.string(), z.enum(FAITH_POLICIES)),
          policySince: z.record(z.string(), Turn),
          wronged: z.record(z.string(), Turn),
          recognises: z.string().nullable(),
          converted: z.object({ from: z.string(), turn: Turn }).strict().nullable(),
        })
        .strict(),
    ),
    damage: z.record(z.string(), z.number().int().min(1).max(100)),
    figures: z.array(
      z
        .object({
          id: z.string(),
          kind: z.enum(FIGURE_KINDS),
          name: z.string(),
          faith: z.string(),
          place: z.string(),
          sinceTurn: Turn,
          untilTurn: Turn,
          stance: z.enum(['new', 'support', 'host', 'ignore']),
        })
        .strict(),
    ),
    calm: z.record(z.string(), z.array(Turn).min(1)),
    nextFigure: z.number().int().min(1),
    movements: z.array(
      z
        .object({
          id: z.string(),
          sinceYear: z.number().int(),
          towns: z.record(z.string(), z.number().int().min(1).max(100)),
          answers: z.record(z.string(), z.enum(MOVEMENT_ANSWERS)),
          broken: z.boolean(),
        })
        .strict(),
    ),
    schism: z.object({ tension: z.number().int().min(0).max(100), broken: z.boolean() }).strict(),
    rivals: z.record(
      z.string(),
      z.array(z.object({ id: z.string(), title: z.string(), leader: LeaderSchema }).strict()),
    ),
    prestige: z.record(z.string(), z.number().int().min(0).max(100)),
    callReady: z.record(z.string(), Turn),
    called: z.array(z.string()),
  })
  .strict();

const U32 = z.number().int().min(0).max(0xffffffff);

export const GameStateSchema = z
  .object({
    meta: z
      .object({
        saveVersion: z.number().int(),
        scenarioId: z.string().min(1),
        seed: z.number().int(),
        pacing: z.union([z.literal(1), z.literal(2), z.literal('18m')]),
        startYear: z.number().int(),
        turn: z.number().int().min(0),
        winterSeverity: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
        nextArmyId: z.number().int().min(1),
        nextCharacterId: z.number().int().min(1),
        nextAgentId: z.number().int().min(1),
        nextDealId: z.number().int().min(1),
        nextFleetId: z.number().int().min(1),
        campaign: z.enum(['short', 'long']).optional(),
        activePlayer: z.number().int().min(0).max(7).optional(),
        historicalMaps: z.boolean().optional(),
        humanFactions: z.array(z.string()).optional(),
        session: z
          .object({
            mode: z.enum(['online', 'local']),
            turnLimitSec: z.union([z.literal(0), z.literal(120), z.literal(300)]),
          })
          .strict()
          .optional(),
        outcome: z
          .object({
            kind: z.enum(['victory', 'defeat', 'ended']),
            faction: z.string().nullable(),
            turn: z.number().int(),
            year: z.number().int(),
            reason: z.string(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    rules: z
      .object({
        winterSeverityBp: z.array(z.number().int().min(0)).length(4),
        snowShiftMax: z.number().int().min(0).max(9).optional(),
        difficulty: z.enum(['easy', 'normal', 'hard', 'very_hard']),
        aiIncomePct: z.number().int().min(-100).max(200),
        aiAggressionPct: z.number().int().min(10).max(300),
      })
      .strict(),
    rng: z.tuple([U32, U32, U32, U32]),
    players: z
      .array(
        z
          .object({
            id: z.string().min(1),
            factionId: z.string().nullable(),
            name: z.string().max(24).optional(),
          })
          .strict(),
      )
      .min(1),
    factions: z.record(
      z.string(),
      z
        .object({
          treasury: z.number().int(),
          negativeTurns: z.number().int().min(0),
          bankrupt: z.boolean(),
          lastIncome: z.number().int(),
          lastExpenses: z.number().int(),
          standing: z.number().int().min(-100).max(100).optional(),
          faithOrderBp: z.number().int().optional(),
          religion: z.string().optional(),
          techs: z.array(z.string()).optional(),
          capital: z.string().min(1).optional(),
          capitalMovedTurn: z.number().int().min(0).optional(),
        })
        .strict(),
    ),
    settlements: z.record(
      z.string(),
      z
        .object({
          owner: z.string(),
          independentName: z.string().nullable(),
          type: z.enum(['city', 'castle']),
          tier: z.number().int().min(1).max(6),
          population: z.number().int().min(1),
          taxRate: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
          buildings: z.record(z.string(), z.number().int().min(1)),
          buildQueue: z.array(
            z
              .object({
                chain: z.string(),
                level: z.number().int(),
                turnsLeft: z.number().int().min(1),
                cost: z.number().int().min(0),
              })
              .strict(),
          ),
          recruitQueue: z.array(
            z
              .object({
                unit: z.string(),
                agent: z.enum(AGENT_KINDS).optional(),
                turnsLeft: z.number().int().min(1),
                cost: z.number().int().min(0),
              })
              .strict(),
          ),
          garrison: z.array(
            z
              .object({
                unit: z.string(),
                men: z.number().int().min(0),
                movement: z.number().int().min(0).optional(),
              })
              .strict(),
          ),
          religion: z.record(z.string(), z.number().int().min(0)),
          order: z.number().int().min(0).max(20000),
          rioting: z.boolean(),
          siege: z
            .object({
              armyId: z.string(),
              by: z.string(),
              suppliesLeft: z.number().int().min(0),
              equipment: z.number().int().min(0),
              joined: z.array(z.string()).optional(),
              fresh: z.object({ turn: z.number().int(), armies: z.array(z.string()) }).optional(),
              hunger: z.number().int().min(0).optional(),
            })
            .strict()
            .nullable(),
          conquest: z
            .object({
              turnsLeft: z.number().int().min(1),
              totalTurns: z.number().int().min(1),
              orderBp: z.number().int().min(0),
            })
            .strict()
            .nullable(),
          petrified: z
            .object({ turnsLeft: z.number().int().min(1), orderBp: z.number().int().min(0) })
            .strict()
            .optional(),
          governor: z.string().nullable(),
          governorBonus: z
            .object({
              incomeBp: z.number().int(),
              orderBp: z.number().int(),
              corruptionCutBp: z.number().int(),
            })
            .strict()
            .nullable(),
          builtThisYear: z.number().int().min(0),
          infiltrated: z
            .object({ by: z.string(), untilTurn: z.number().int() })
            .strict()
            .nullable(),
          blockaded: z.boolean().optional(),
          flood: z
            .object({
              turnsLeft: z.number().int().min(1),
              totalTurns: z.number().int().min(1),
              orderBp: z.number().int().min(0),
              growthBp: z.number().int().min(0),
            })
            .strict()
            .optional(),
          techBonus: z.record(z.string(), z.number().int()).optional(),
          dormant: z.boolean().optional(),
          monument: z
            .object({
              stage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
              damaged: z.literal(true).optional(),
              works: z
                .object({
                  kind: z.enum(['build', 'repair']),
                  by: z.string(),
                  turnsLeft: z.number().int().min(1),
                  total: z.number().int().min(1),
                  cost: z.number().int().min(0),
                  credit: z.number().int().min(1).optional(),
                  since: z.number().int().min(0),
                })
                .strict()
                .optional(),
              credited: z.number().int().min(1).optional(),
            })
            .strict()
            .optional(),
          wonderBonus: z.record(z.string(), z.number().int()).optional(),
          pilgrimCoin: z.number().int().min(1).optional(),
          holyOrderBp: z.number().int().optional(),
          rally: z
            .object({ tile: z.number().int().min(0), owner: z.string() })
            .strict()
            .optional(),
        })
        .strict(),
    ),
    armies: z.record(z.string(), ArmySaveSchema),
    wars: z.array(z.string().regex(/^[a-z0-9_]+\|[a-z0-9_]+$/)),
    warInfo: z.record(
      z.string(),
      z
        .object({
          sinceTurn: z.number().int().min(0),
          lost: z.record(z.string(), z.number().int().min(0)),
          settlementsLost: z.record(z.string(), z.number().int().min(0)),
        })
        .strict(),
    ),
    sackMemory: z.array(
      z.object({ culture: z.string(), by: z.string(), untilYear: z.number().int() }).strict(),
    ),
    characters: z.record(
      z.string(),
      z
        .object({
          id: z.string(),
          name: z.string(),
          faction: z.string(),
          female: z.boolean(),
          birthYear: z.number().int(),
          deathYear: z.number().int().nullable(),
          lifespan: z.number().int().min(0),
          father: z.string().nullable(),
          mother: z.string().nullable(),
          spouse: z.string().nullable(),
          dynasty: z.string().nullable(),
          family: z.boolean(),
          attrs: z
            .object({
              command: z.number().int().min(0).max(10),
              administration: z.number().int().min(0).max(10),
              piety: z.number().int().min(0).max(10),
              influence: z.number().int().min(0).max(10),
              renown: z.number().int().min(-5).max(5),
            })
            .strict(),
          traits: z.record(z.string(), z.number().int().min(1).max(3)),
          retinue: z.array(z.string()).max(8),
          adoptable: z.boolean(),
        })
        .strict(),
    ),
    courts: z.record(
      z.string(),
      z.object({ ruler: z.string().nullable(), heir: z.string().nullable() }).strict(),
    ),
    intel: z.record(z.string(), z.record(z.string(), z.string())),
    relations: z.record(
      z.string(),
      z
        .object({
          stance: z.enum(['neutral', 'ceasefire', 'peace', 'alliance', 'overlordship']),
          sinceTurn: z.number().int(),
          ceasefireUntil: z.number().int().nullable(),
          overlord: z.string().nullable(),
          tradeRights: z.boolean(),
          access: z.array(z.string()),
          mapInfo: z.boolean(),
          payments: z.array(
            z
              .object({
                from: z.string(),
                to: z.string(),
                amount: z.number().int().min(0),
                untilYear: z.number().int().nullable(),
              })
              .strict(),
          ),
          marriages: z.number().int().min(0),
          memories: z.record(
            z.string(),
            z.array(
              z
                .object({
                  kind: z.enum([...GRUDGE_KINDS, ...GRATITUDE_KINDS]),
                  amount: z.number().int().min(-100).max(100),
                  turn: z.number().int().min(0),
                  place: z.string().optional(),
                })
                .strict(),
            ),
          ),
          lastWarTurn: z.number().int().nullable(),
        })
        .strict(),
    ),
    reputation: z.record(z.string(), z.number().int().min(-100).max(100)),
    offers: z.array(
      z
        .object({
          id: z.string(),
          from: z.string(),
          to: z.string(),
          items: z.array(DealItemSchema),
          expiresTurn: z.number().int(),
        })
        .strict(),
    ),
    faith: FaithSaveSchema,
    sanctionedWars: z.array(
      z
        .object({
          id: z.string(),
          by: z.string(),
          religion: z.string(),
          target: z.string(),
          targetOwner: z.string(),
          declaredTurn: z.number().int(),
          endsTurn: z.number().int(),
          joiners: z.array(z.string()),
          left: z.array(z.string()),
          reason: z.enum(CALL_REASONS),
          call: z.string().nullable(),
          answers: z.record(z.string(), z.enum(CALL_ANSWERS)),
          score: z.record(z.string(), z.number().int().min(0)),
          hostTurn: z.number().int().nullable(),
          aside: z.string().nullable(),
          defences: z.array(z.string()),
          spoils: z
            .object({ winner: z.string(), formerOwner: z.string(), untilTurn: z.number().int() })
            .strict()
            .nullable(),
        })
        .strict(),
    ),
    story: z
      .object({
        fired: z.record(z.string(), z.array(z.string())),
        pending: z.array(
          z
            .object({
              key: z.string(),
              event: z.string(),
              faction: z.string(),
              turn: z.number().int(),
              expiresTurn: z.number().int(),
            })
            .strict(),
        ),
        lastOffer: z.record(z.string(), z.number().int()).optional(),
        nudgeOff: z.array(z.string()).optional(),
      })
      .strict(),
    history: z
      .object({
        flags: z.array(z.string()),
        plague: z.record(
          z.string(),
          z.object({ untilTurn: z.number().int(), immuneUntilTurn: z.number().int() }).strict(),
        ),
      })
      .strict(),
    ambitions: z
      .object({
        baseline: z.record(
          z.string(),
          z.object({ settlements: z.number().int().min(0), income: z.number().int() }).strict(),
        ),
        steps: z.record(z.string(), z.record(z.string(), z.number().int().min(0))),
      })
      .strict(),
    knowledge: z
      .record(
        z.string(),
        z
          .object({
            regions: z.string().regex(/^[A-Za-z0-9+/]*$/),
            sea: z.string().regex(/^[A-Za-z0-9+/]*$/),
          })
          .strict(),
      )
      .optional(),
    policies: z.record(
      z.string(),
      z
        .object({
          default: z.enum(POLICIES).nullable(),
          towns: z.record(z.string(), z.enum([...POLICIES, 'none'])),
          spendPct: z.number().int().min(0).max(100),
        })
        .strict(),
    ),
    crises: z.record(
      z.string(),
      z
        .object({
          stage: z.enum(['warned', 'raging', 'aftermath', 'over']),
          warnedTurn: z.number().int().min(0),
          nextTurn: z.number().int().min(0),
          threatened: z.array(z.string()),
          called: z.array(z.string()),
          prepared: z.record(z.string(), z.string()),
          power: z.string().nullable(),
        })
        .strict(),
    ),
    fleets: z.record(
      z.string(),
      z
        .object({
          id: z.string(),
          owner: z.string(),
          tile: z.number().int().min(0),
          ships: z.array(z.object({ unit: z.string(), men: z.number().int().min(0) }).strict()),
          movement: z.number().int().min(0),
          carrying: ArmySaveSchema.nullable(),
          plan: z.array(z.number().int().min(0)).max(2000).optional(),
        })
        .strict(),
    ),
    agents: z.record(
      z.string(),
      z
        .object({
          id: z.string(),
          owner: z.string(),
          kind: z.enum(['diplomat', 'spy', 'assassin', 'merchant', 'cleric']),
          name: z.string(),
          skill: z.number().int().min(0).max(10),
          tile: z.number().int().min(0),
          movement: z.number().int().min(0),
          birthYear: z.number().int(),
          lifespan: z.number().int().min(0),
          task: z.enum(CLERIC_TASKS).optional(),
          plan: z.array(z.number().int().min(0)).max(2000).optional(),
        })
        .strict(),
    ),
  })
  .strict();

/**
 * Phase 12b: one line of the message ledger. Display text only, written by the interface after
 * each turn for each human realm; kept outside the game state, so it never affects the state hash.
 */
export const LedgerEntrySchema = z
  .object({
    turn: z.number().int().min(0),
    /** The human realm the line was written for (hot-seat keeps one ledger per realm). */
    faction: z.string(),
    kind: z.string(),
    text: z.string(),
    mine: z.boolean(),
    realms: z.array(z.string()).optional(),
    global: z.boolean().optional(),
  })
  .strict();
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

/**
 * Phase 13b: one entry of the Chronicle, the running history of the campaign. Structured and
 * compact (ids and numbers, never text): the words are written when the Chronicle is shown, so the
 * same game always reads the same way and the text can be translated later. Kept outside the game
 * state like the ledger, so it never affects the state hash, and kept for the whole campaign.
 */
export const ChronicleEntrySchema = z
  .object({
    turn: z.number().int().min(0),
    /** What happened (see packages/app/src/chronicle.ts for the list). */
    kind: z.string().min(1),
    /** Whose Chronicle the entry belongs to; absent = world history, in every realm's Chronicle. */
    realm: z.string().optional(),
    /** Realms (or, for a few kinds, other ids such as a building chain or a world event). */
    a: z.string().optional(),
    b: z.string().optional(),
    c: z.string().optional(),
    settlement: z.string().optional(),
    character: z.string().optional(),
    /** The person's name when it was written, in case they cannot be found later. */
    name: z.string().optional(),
    n: z.number().int().optional(),
  })
  .strict();
export type ChronicleEntry = z.infer<typeof ChronicleEntrySchema>;

export const SaveFileSchema = z
  .object({
    saveVersion: z.number().int().min(1),
    gameVersion: z.string(),
    createdAtTurn: z.number().int().min(0),
    seed: z.number().int(),
    pacing: z.union([z.literal(1), z.literal(2), z.literal('18m')]),
    stateHash: z.string().regex(/^[0-9a-f]{16}$/),
    state: z.unknown(),
    /** Empty since speed pass 5 (see `SaveFile`). */
    recentLog: z.tuple([]),
    ledger: z.array(LedgerEntrySchema),
    chronicle: z.array(ChronicleEntrySchema),
    scars: z.record(z.string(), z.number().int().min(0)),
  })
  .strict();

export interface SaveFile {
  saveVersion: number;
  gameVersion: string;
  createdAtTurn: number;
  seed: number;
  pacing: Pacing;
  stateHash: string;
  state: GameState;
  /**
   * Always empty (speed pass 5). It held everyone's orders of the last 20 turns, for bug reports: up
   * to a third of the file, and nothing ever read them. The field itself has to stay: every version
   * of the game that reads format 30 refuses a save without it, so with an empty list yesterday's
   * version still opens today's saves and the format keeps its number. What older saves hold here is
   * dropped when they are read, before anything looks at it.
   */
  recentLog: [];
  /** Phase 12b: the message ledger of the last LEDGER_TURNS turns. */
  ledger: LedgerEntry[];
  /** Phase 13b: the Chronicle of the whole campaign. */
  chronicle: ChronicleEntry[];
  /**
   * Phase 14a: the turn each settlement was last sacked, for the ruins on the 3D map (display
   * only, outside the state; entries older than SCAR_TURNS are dropped).
   */
  scars: Record<string, number>;
}

/** How many turns a sack stays on the map (ruins, then rebuilding). */
export const SCAR_TURNS = 40;

/** The scars without those older than SCAR_TURNS before `turn`, in sorted key order. */
export function trimScars(
  scars: Readonly<Record<string, number>>,
  turn: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of sortedIds(scars)) if (scars[id]! > turn - SCAR_TURNS) out[id] = scars[id]!;
  return out;
}

/** How many past turns of messages the ledger keeps (owner decision, Phase 12b). */
export const LEDGER_TURNS = 100;

/** The ledger without lines older than LEDGER_TURNS turns before `turn`. */
export function trimLedger(ledger: readonly LedgerEntry[], turn: number): LedgerEntry[] {
  return ledger.filter((e) => e.turn > turn - LEDGER_TURNS);
}

export function makeSave(
  state: GameState,
  gameVersion: string,
  /** `hashState(state)`, when the caller has already worked it out (it is the slow part). */
  stateHash: string = hashState(state),
  ledger: readonly LedgerEntry[] = [],
  chronicle: readonly ChronicleEntry[] = [],
  scars: Readonly<Record<string, number>> = {},
): SaveFile {
  return {
    saveVersion: SAVE_VERSION,
    gameVersion,
    createdAtTurn: state.meta.turn,
    seed: state.meta.seed,
    pacing: state.meta.pacing,
    stateHash,
    state,
    recentLog: [],
    ledger: trimLedger(ledger, state.meta.turn),
    chronicle: [...chronicle],
    scars: trimScars(scars, state.meta.turn),
  };
}

/** Default rules given to saves made before rules were stored in the state. */
export const V1_DEFAULT_WINTER_WEIGHTS_BP = [2000, 4500, 2500, 1000];

type Json = Record<string, unknown>;

/**
 * Migrations: MIGRATIONS[n] turns a version-n save into version n+1. The state changes, so its
 * fingerprint does too: `readSave` works it out once, after the last step (speed pass 4: it used
 * to be made again after every step, and nobody read the ones in between).
 */
/** What a migration may need beyond the save itself: the static world of the current version. */
export interface MigrationContext {
  world: World;
  scenarioId: string;
  startingTreasury: Readonly<Record<string, number>>;
}

export const MIGRATIONS: Readonly<
  Record<number, (save: Json, ctx: MigrationContext | undefined) => Json>
> = {
  /** v1 → v2: adds meta.winterSeverity (a normal winter) and rules.winterSeverityBp. */
  1: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 2, winterSeverity: 1 },
      rules: { winterSeverityBp: [...V1_DEFAULT_WINTER_WEIGHTS_BP] },
    };
    return { ...save, saveVersion: 2, state: migrated };
  },
  /**
   * v2 → v3: the economy arrives. A Phase 1 save had only owners; its game
   * continues as an observer game whose settlements start from the
   * scenario's 1000 values, keeping the old calendar, seed, RNG and winter.
   */
  2: (save, ctx) => {
    if (!ctx) throw new Error('this older save needs the game data to be upgraded');
    const old = save['state'] as Json;
    const meta = old['meta'] as Json;
    const fresh = newGame(ctx.world, {
      scenarioId: ctx.scenarioId,
      seed: meta['seed'] as number,
      pacing: meta['pacing'] as 1 | 2,
      startYear: meta['startYear'] as number,
      winterSeverityBp: (old['rules'] as { winterSeverityBp: number[] }).winterSeverityBp,
      players: old['players'] as GameState['players'],
      startingTreasury: ctx.startingTreasury,
    });
    const migrated: GameState = {
      ...fresh,
      meta: {
        ...fresh.meta,
        turn: meta['turn'] as number,
        winterSeverity: meta['winterSeverity'] as GameState['meta']['winterSeverity'],
      },
      rng: old['rng'] as GameState['rng'],
    };
    return { ...save, saveVersion: 3, state: migrated };
  },
  /** v3 → v4: armies, sieges and conquest arrive. None existed before. */
  3: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = {
      ...state,
      meta: {
        ...meta,
        saveVersion: 4,
        nextArmyId: (meta['nextArmyId'] as number | undefined) ?? 1,
      },
      armies: (state['armies'] as Json | undefined) ?? {},
      wars: (state['wars'] as string[] | undefined) ?? [],
      warInfo: (state['warInfo'] as Json | undefined) ?? {},
      sackMemory: (state['sackMemory'] as unknown[] | undefined) ?? [],
      settlements: (() => {
        const old = state['settlements'] as Record<string, Json>;
        const out: Record<string, Json> = {};
        for (const id of sortedIds(old)) out[id] = { siege: null, conquest: null, ...old[id] };
        return out;
      })(),
    };
    return { ...save, saveVersion: 4, state: migrated };
  },
  /**
   * v4 → v5: ruling families arrive. The starting families of 1000 are placed
   * into the save's current year (ages follow their birth years); factions
   * without data get a generated family. A derived random stream is used, so
   * the save's own RNG is untouched.
   */
  4: (save, ctx) => {
    if (!ctx) throw new Error('this older save needs the game data to be upgraded');
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const year = dateOfTurn(
      meta['turn'] as number,
      meta['pacing'] as 1 | 2,
      meta['startYear'] as number,
    ).year;
    const people = initialCharacters(
      ctx.world,
      sortedIds(state['factions'] as Json),
      year,
      deriveRng(state['rng'] as RngState, 0x5ca1ab1e),
    );
    const settlements = state['settlements'] as Record<string, Json>;
    const armies = state['armies'] as Record<string, Json>;
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 5, nextCharacterId: people.nextCharacterId, nextAgentId: 1 },
      agents: {},
      intel: {},
      settlements: Object.fromEntries(
        sortedIds(settlements).map((id) => [
          id,
          {
            ...settlements[id],
            governor: null,
            governorBonus: null,
            builtThisYear: 0,
            infiltrated: null,
          },
        ]),
      ),
      armies: Object.fromEntries(
        sortedIds(armies).map((id) => [id, { ...armies[id], general: null, landed: false }]),
      ),
      characters: people.characters,
      courts: people.courts,
    };
    return { ...save, saveVersion: 5, state: migrated };
  },
  /**
   * v5 → v6: diplomacy and religion arrive. Every pair not at war trades
   * freely (as before); no treaties, a neutral reputation, no offers and no
   * Sanctioned Wars; standing 0 for realms whose faith has an authority.
   */
  5: (save, ctx) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const wars = (state['wars'] as string[] | undefined) ?? [];
    const factions = state['factions'] as Record<string, Json>;
    const ids = sortedIds(factions);
    const relations: Record<string, Json> = {};
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const key = `${ids[i]}|${ids[j]}`;
        if (wars.includes(key)) continue;
        relations[key] = { ...emptyRelation(meta['turn'] as number), tradeRights: true };
      }
    const withStanding: Record<string, Json> = {};
    for (const f of ids) {
      const religion = ctx?.world.factions[f]?.religion;
      const hasAuthority = !!ctx?.world.authorities.some((a) => a.religion === religion);
      withStanding[f] = hasAuthority ? { ...factions[f], standing: 0 } : { ...factions[f] };
    }
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 6, nextDealId: 1 },
      factions: withStanding,
      relations,
      reputation: {},
      offers: [],
      sanctionedWars: [],
    };
    return { ...save, saveVersion: 6, state: migrated };
  },
  /** v9 → v10 (Phase 8): hot-seat saves record whose turn it is; older saves start with player 1. */
  /**
   * v10 → v11 (Phase 9, the bigger world): settlements added to the world since the save are
   * placed as they stood in 1000. Those whose realm of 1000 is not in the game are independent.
   */
  10: (save, ctx) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    let settlements = state['settlements'] as Record<string, Json>;
    const factions = state['factions'] as Record<string, Json>;
    if (ctx && meta['scenarioId'] === ctx.scenarioId) {
      const added: Record<string, Json> = {};
      for (const id of ctx.world.settlementIds) {
        if (settlements[id]) continue;
        const owner = ctx.world.settlements[id]!.owner1000;
        added[id] = initialSettlement(
          ctx.world,
          id,
          owner !== 'independent' && factions[owner] ? owner : 'independent',
        ) as unknown as Json;
      }
      settlements = { ...settlements, ...added };
    }
    const migrated: Json = { ...state, settlements, meta: { ...meta, saveVersion: 11 } };
    return { ...save, saveVersion: 11, state: migrated };
  },
  9: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 10, activePlayer: 0 } };
    return { ...save, saveVersion: 10, state: migrated };
  },
  /** v8 → v9 (Phase 7): difficulty (older games play on at Normal) and the technologies of 1000. */
  8: (save, ctx) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const rules = state['rules'] as Json;
    const factions = state['factions'] as Record<string, Json>;
    const withTechs: Record<string, Json> = {};
    for (const f of sortedIds(factions))
      withTechs[f] = ctx
        ? { ...factions[f], techs: startingTechs(ctx.world, f) }
        : { ...factions[f] };
    const migrated: Json = {
      ...state,
      history: { flags: [], plague: {} },
      factions: withTechs,
      meta: { ...meta, saveVersion: 9 },
      rules: { ...rules, difficulty: 'normal', aiIncomePct: 0, aiAggressionPct: 100 },
    };
    return { ...save, saveVersion: 9, state: migrated };
  },
  /** v7 → v8: fleets (Phase 6b) start empty; no harbour is blockaded. */
  7: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 8, nextFleetId: 1 },
      fleets: {},
    };
    return { ...save, saveVersion: 8, state: migrated };
  },
  /** v11 → v12: the message ledger (Phase 12b) starts empty. */
  11: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 12 } };
    return {
      ...save,
      saveVersion: 12,
      state: migrated,
      ledger: [],
    };
  },
  /** v12 → v13: the Chronicle (Phase 13b) starts empty. */
  12: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 13 } };
    return {
      ...save,
      saveVersion: 13,
      state: migrated,
      chronicle: [],
    };
  },
  /** v13 → v14: the record of sacked towns (Phase 14a) starts empty. */
  13: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 14 } };
    return {
      ...save,
      saveVersion: 14,
      state: migrated,
      scars: {},
    };
  },
  /** v14 → v15: grievances become memories (Phase 15a), kept as old quarrels. */
  14: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const turn = meta['turn'] as number;
    const relations: Json = {};
    const old = state['relations'] as Record<string, Json>;
    for (const key of sortedIds(old)) {
      const { grievance, ...rest } = old[key]!;
      const memories: Record<string, unknown[]> = {};
      const g = (grievance ?? {}) as Record<string, number>;
      for (const f of sortedIds(g))
        if (g[f]! > 0) memories[f] = [{ kind: 'old', amount: -g[f]!, turn }];
      relations[key] = { ...rest, memories };
    }
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 15 },
      relations,
      ambitions: { baseline: {}, steps: {} },
      crises: {},
    };
    return { ...save, saveVersion: 15, state: migrated };
  },
  /** v15 → v16: town policies (Phase 15b), none set. */
  15: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 16 }, policies: {} };
    return { ...save, saveVersion: 16, state: migrated };
  },
  /**
   * v16 → v17 (Phase 17a): a siege may remember the armies that began it this turn, so they can
   * still storm. Older saves have none, which is right: they were saved between turns. Snowlines
   * now shift a little each winter: older games take the shift of new ones (4 tenths, balance.json
   * `climate.snowShiftMax` when this was written).
   */
  /**
   * v17 → v18 (Phase 17b-1): armies remember their recent defeats (N9) and sieges count hungry
   * turns (N4). Both are optional and start empty, so only the version changes.
   */
  17: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 18 } };
    return { ...save, saveVersion: 18, state: migrated };
  },
  /**
   * v18 → v19 (Phase 17b-2): troops count the winters they spent in the snow (N7). The count is
   * optional and starts at none, so only the version changes.
   */
  18: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 19 } };
    return { ...save, saveVersion: 19, state: migrated };
  },
  /**
   * v19 → v20 (Phase 17c-1): a town flooded when the Yellow River changed course remembers the harm
   * for some years (J1). Optional and absent in older saves, so only the version changes.
   */
  19: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 20 } };
    return { ...save, saveVersion: 20, state: migrated };
  },
  /**
   * v20 → v21 (Phase 17c-3): what each realm knows of the world (J3). Older games had no starting
   * maps, so everyone keeps knowing everything: only the version changes.
   */
  20: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 21 } };
    return { ...save, saveVersion: 21, state: migrated };
  },
  /**
   * v21 → v22 (Phase 17d): a turn may last a year and a half (the short campaign). Older games
   * keep their one or two turns a year: only the version changes.
   */
  21: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 22 } };
    return { ...save, saveVersion: 22, state: migrated };
  },
  /**
   * v22 → v23 (multiplayer, 19 December 2026): players may carry a name, and a game may record how
   * it is played (online or on one computer) and its turn time limit. Older games have neither:
   * only the version changes (a hot-seat game is a game on one computer without a limit).
   */
  22: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 23 } };
    return { ...save, saveVersion: 23, state: migrated };
  },
  /**
   * v23 → v24 (Phase 18b): religious life arrives. With the world at hand, every office gets the
   * holder it would have this year, holy sites their pilgrims, and every realm a standing;
   * without it (a bare file check) religious life starts empty.
   */
  23: (save, ctx) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const bare = { ...state, meta: { ...meta, saveVersion: 24 }, faith: EMPTY_FAITH };
    const migrated = ctx
      ? (startFaith(ctx.world, bare as unknown as GameState) as unknown as Json)
      : (bare as Json);
    return { ...save, saveVersion: 24, state: migrated };
  },
  /**
   * v24 → v25 (Phase 18d): holy wars become campaigns, and movements, claimants, policies towards
   * other faiths and rulers who change faith arrive. A holy war under way goes on as one that has
   * been answered; Rome and Constantinople are as strained as the year suggests. The scripted
   * crusade of older versions is gone: if it had only been announced, the call will come anew.
   */
  24: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const faith = state['faith'] as Json;
    const realms: Record<string, RealmFaith> = {};
    const old = faith['realms'] as Record<string, RealmFaith>;
    for (const f of sortedIds(old)) realms[f] = { ...NEW_REALM_FAITH, ...old[f]! };
    const flags = ((state['history'] as Json | undefined)?.['flags'] ?? []) as string[];
    const broken = flags.includes('schism');
    const { crusade_crisis: _old, ...crises } = (state['crises'] ?? {}) as Json;
    void _old;
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 25 },
      crises,
      faith: {
        ...EMPTY_FAITH,
        ...faith,
        realms,
        schism: { tension: broken ? 100 : 50, broken },
        called: flags.includes('fired:first_crusade') ? ['crusade_first'] : [],
      },
      sanctionedWars: ((state['sanctionedWars'] ?? []) as Json[]).map((w) => ({
        reason: 'border',
        call: null,
        answers: Object.fromEntries((w['joiners'] as string[]).map((j) => [j, 'join'])),
        score: {},
        hostTurn: null,
        aside: null,
        defences: [],
        spoils: null,
        ...w,
      })),
    };
    return { ...save, saveVersion: 25, state: migrated };
  },
  /**
   * v25 → v26 (owner request, 26 December 2026): the survivors of a massacre are petrified for 8
   * years. Towns massacred lately (the only conquests with a 10% order penalty) get what is left of
   * those years. The numbers are those of the day the format changed.
   */
  25: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const old = state['settlements'] as Record<string, Json>;
    const settlements: Record<string, Json> = {};
    for (const id of sortedIds(old)) {
      const st = old[id]!;
      const c = st['conquest'] as SettlementState['conquest'];
      const left = c
        ? turnsForYears(8, meta['pacing'] as Pacing) - (c.totalTurns - c.turnsLeft)
        : 0;
      settlements[id] =
        c?.orderBp === 1000 && left > 0
          ? { ...st, petrified: { turnsLeft: left, orderBp: 1000 } }
          : st;
    }
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 26 }, settlements };
    return { ...save, saveVersion: 26, state: migrated };
  },
  /**
   * v26 → v27 (owner request, 26 December 2026): agents age. Those already in service are 30 to 44
   * years old and will live to between 55 and 75, by their number.
   */
  26: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const old = state['agents'] as Record<string, Json>;
    const year = dateOfTurn(
      meta['turn'] as number,
      meta['pacing'] as Pacing,
      meta['startYear'] as number,
    ).year;
    const agents: Record<string, Json> = {};
    sortedIds(old).forEach((id, i) => {
      agents[id] = {
        ...old[id]!,
        birthYear: year - 30 - ((i * 4) % 15),
        lifespan: 55 + ((i * 13) % 21),
      };
    });
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 27 }, agents };
    return { ...save, saveVersion: 27, state: migrated };
  },
  /**
   * v27 → v28 (owner request, 27 December 2026): clerics calm a town again and again, and each
   * success is felt for its own years. The one there was is the first of them.
   */
  27: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const faith = state['faith'] as Json;
    const old = faith['calm'] as Record<string, number>;
    const calm: Record<string, number[]> = {};
    for (const id of sortedIds(old)) calm[id] = [old[id]!];
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 28 },
      faith: { ...faith, calm },
    };
    return { ...save, saveVersion: 28, state: migrated };
  },
  /**
   * v28 → v29 (owner report, 28 December 2026): agents may keep the rest of a long journey. Those of
   * older saves had forgotten theirs: nothing to add.
   */
  28: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = { ...state, meta: { ...meta, saveVersion: 29 } };
    return { ...save, saveVersion: 29, state: migrated };
  },
  /**
   * v29 → v30 (Phase 19): the monuments that stood in 1000 stand at their first stage, whoever holds
   * their town now. Nothing else changes; the others can be begun when their time comes.
   */
  29: (save, ctx) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const settlements = { ...(state['settlements'] as Record<string, Json>) };
    const world = ctx?.world;
    for (const m of world?.monuments ?? []) {
      const monument = startingMonument(world!, m.settlement);
      const st = settlements[m.settlement];
      if (monument && st && !st['monument']) settlements[m.settlement] = { ...st, monument };
    }
    const bare: Json = { ...state, meta: { ...meta, saveVersion: 30 }, settlements };
    const migrated = world
      ? (refreshMonuments(world, bare as unknown as GameState) as unknown as Json)
      : bare;
    return { ...save, saveVersion: 30, state: migrated };
  },
  /**
   * v30 → v31 (30 December 2026): troops of a garrison remember what movement they have left when
   * they marched there this turn. In older games nobody has marched: nothing changes.
   */
  30: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    return { ...save, saveVersion: 31, state: { ...state, meta: { ...meta, saveVersion: 31 } } };
  },
  16: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const rules = state['rules'] as Json;
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 17 },
      rules: { ...rules, snowShiftMax: 4 },
    };
    return { ...save, saveVersion: 17, state: migrated };
  },
  /** v6 → v7: realm events (Phase 6b) start with none fired and none pending. */
  6: (save) => {
    const state = save['state'] as Json;
    const meta = state['meta'] as Json;
    const migrated: Json = {
      ...state,
      meta: { ...meta, saveVersion: 7 },
      story: { fired: {}, pending: [] },
    };
    return { ...save, saveVersion: 7, state: migrated };
  },
};

export type LoadResult =
  | { ok: true; save: SaveFile; hashMatches: true; migratedFrom: number | null }
  | { ok: false; reason: string };

/** Long records and lists of a save are checked so many entries at a time. */
const LOT = 64;

/**
 * `schema.safeParse(value)` with a pause now and then (speed pass 5). The long records and lists
 * among the fields are taken out, checked a few entries at a time by the very rule they have in
 * `schema`, and put back in their places, their entries in the same order. When anything is wrong
 * the whole is checked in one go after all, so the reason given is always the same.
 */
function* checkSteps<S extends z.ZodObject>(
  schema: S,
  value: unknown,
): Steps<z.ZodSafeParseResult<z.output<S>>> {
  if (typeof value !== 'object' || value === null) return schema.safeParse(value);
  const all = value as Readonly<Json>;
  const short: Json = { ...all };
  const long: { field: string; rule: z.ZodRecord | z.ZodArray; lots: Iterable<unknown> }[] = [];
  for (const field of sortedIds(schema.shape)) {
    const rule: unknown = schema.shape[field];
    const v = all[field];
    if (typeof v !== 'object' || v === null) continue;
    if (rule instanceof z.ZodRecord && !Array.isArray(v) && sortedIds(v as Json).length > LOT) {
      long.push({ field, rule, lots: recordLots(v as Json, LOT) });
      short[field] = {};
    } else if (rule instanceof z.ZodArray && Array.isArray(v) && v.length > LOT) {
      long.push({ field, rule, lots: listLots(v, LOT) });
      short[field] = [];
    }
  }
  // A rule about the whole of something (how long a list may be) cannot be checked in lots.
  if ([schema, ...long.map(({ rule }) => rule)].some(({ def }) => def.checks?.length))
    return schema.safeParse(value);
  const r = schema.safeParse(short);
  if (!r.success) return schema.safeParse(value);
  yield;
  const checked = r.data as Json;
  for (const { field, rule, lots } of long)
    for (const lot of lots) {
      const part = rule.safeParse(lot);
      if (!part.success) return schema.safeParse(value);
      const into = checked[field];
      if (Array.isArray(into)) into.push(...(part.data as unknown[]));
      else Object.assign(into as Json, part.data);
      yield;
    }
  return r;
}

function* listLots(list: readonly unknown[], size: number): Generator<unknown[], void, void> {
  for (let i = 0; i < list.length; i += size) yield list.slice(i, i + size);
}

/** Validates, migrates and hash-checks a parsed save. Never throws. */
export function readSave(raw: unknown, ctx?: MigrationContext): LoadResult {
  return runSteps(readSaveSteps(raw, ctx));
}

/**
 * `readSave` with a pause now and then (speed pass 5), so that the newest autosave can be made ready
 * while the title is shown. There is only this one way of reading a save.
 */
export function* readSaveSteps(raw: unknown, ctx?: MigrationContext): Steps<LoadResult> {
  try {
    let obj = raw as Record<string, unknown>;
    if (typeof obj !== 'object' || obj === null) return { ok: false, reason: 'not a save file' };
    const declared = obj['saveVersion'];
    if (typeof declared !== 'number') return { ok: false, reason: 'missing saveVersion' };
    let version: number = declared;
    if (version < SAVE_VERSION) {
      // Check the old save's own fingerprint before migrating, so damage is never hidden by a migration.
      const oldHash = typeof obj['stateHash'] === 'string' ? obj['stateHash'] : '';
      if ((yield* hashStateSteps(obj['state'])) !== oldHash)
        return { ok: false, reason: 'state hash mismatch in the original save' };
    }
    if (version > SAVE_VERSION) {
      return { ok: false, reason: `save is from a newer game version (format ${version})` };
    }
    while (version < SAVE_VERSION) {
      const step = MIGRATIONS[version];
      if (!step) return { ok: false, reason: `no migration from format ${version}` };
      obj = step(obj, ctx);
      version = obj['saveVersion'] as number;
      yield;
    }
    if (declared < SAVE_VERSION) obj = { ...obj, stateHash: yield* hashStateSteps(obj['state']) };
    // Whatever orders an older save remembers are dropped unread: they must never keep a player from
    // their game (27 December 2026: an order taken out of the game did), and checking them took time.
    const parsed = yield* checkSteps(SaveFileSchema, { ...obj, recentLog: [] });
    if (!parsed.success)
      return { ok: false, reason: parsed.error.issues[0]?.message ?? 'invalid save' };
    const state = yield* checkSteps(GameStateSchema, parsed.data.state);
    if (!state.success)
      return { ok: false, reason: `invalid state: ${state.error.issues[0]?.message ?? ''}` };
    const hash = yield* hashStateSteps(state.data);
    if (hash !== parsed.data.stateHash) {
      return {
        ok: false,
        reason: `state hash mismatch (saved ${parsed.data.stateHash}, computed ${hash})`,
      };
    }
    return {
      ok: true,
      hashMatches: true,
      migratedFrom: declared < SAVE_VERSION ? declared : null,
      save: { ...parsed.data, state: state.data as unknown as GameState },
    };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
}
