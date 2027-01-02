import type { UnitLook } from './unitLook.ts';

/** What the renderer needs to know about the map. Supplied by app. */
export interface MapInput {
  cols: number;
  rows: number;
  terrain: Uint8Array;
  flags: Uint8Array;
  distLand: Uint8Array;
  /** terrain id → key, e.g. 'forest'. */
  terrainKeys: readonly string[];
  /** Water at or beyond this distLand value (tens of km) is open ocean. */
  openOceanTens: number;
  flagBits: { riverEast: number; riverSouth: number; coastal: number };
  /** Per-tile snow tier from the simulation's climate rule; `noSnow` = never. */
  snowTier: Uint8Array;
  noSnow: number;
  /** First southern-hemisphere row. */
  equatorRow: number;
  /** Region index per tile (0 = water or unclaimed). */
  region: Uint16Array;
  /** Phase 10: elevation and depth, `reliefPerTile` samples per tile edge (see tools/bake-relief.ts). */
  relief?: Uint8Array;
  reliefPerTile?: number;
  /** Phase 18a: the drawn shoreline (tools/bake-coast.ts) and mountain detail. */
  coast?: Uint8Array;
  mountains?: Uint8Array;
  /** The real ridges and valleys, unpacked (tools/bake-relief-fine.ts). */
  fine?: Uint8Array;
  /**
   * Köppen climate per tile, as a number into `climateKeys` ('Cfb'; 'none' = unknown). For the looks
   * of the land only: what a climate does in the game is the simulation's business.
   */
  climate?: Uint8Array;
  climateKeys?: readonly string[];
  /** The shoreline finer, with the kinds of coast and sea (unpacked shore.bin.gz; January 2027). */
  shore?: Uint8Array;
  /** The ways of the roads, worked out beforehand (unpacked roads.bin.gz; render3d/src/roadFile.ts). */
  roads?: Uint8Array;
  /** What covers the land, worked out beforehand (unpacked cover.bin.gz; render3d/src/landCover.ts). */
  cover?: Uint8Array;
  /** Where towns stand, so the drawn ground is level and rivers pass outside their walls. */
  /** (`tier`: its size at the start, 1 to 6, for the trodden earth round it.) */
  sites?: readonly { col: number; row: number; great?: boolean; tier?: number }[];
}

/** How far the snow lies now. */
export interface SnowLevels {
  /** Highest snow tier shown in the northern hemisphere; -1 = none. */
  north: number;
  south: number;
}

export type TownMood = 'content' | 'riot';

export interface Marker {
  id: string;
  col: number;
  row: number;
  label: string;
  color: string;
  major: boolean;
  /** Label priority when names would overlap (Phase 9): higher first, e.g. the settlement's size. */
  rank?: number;
  /** The town belongs to the player who looks at the map: its sign stays when far zoom thins them. */
  mine?: boolean;
  /** Under siege: a pulsing red ring and a siege-tower mark (owner request, Phase 7). */
  besieged?: boolean;
  /** Phase 14b: the besieger's colour (the siege camp's pennants on the 3D map). */
  siegeColor?: string;
  /** January 2027: the besieger's group of cultures (not every people built engines). */
  siegeGroup?: string;
  /** Phase 18e: siege works ready, in per cent of what storming the walls takes (3D map). */
  siegeWorks?: number;
  /** Phase 17b-2 (N10): a content town (bunting, warm lights, cheerful sounds) or a rioting one
   * (fires, smoke, an unrest mark, an angry crowd). Unset: an ordinary town. */
  mood?: TownMood;
  /** Just changed hands: a ring flashes in this colour (the new owner's) for a few seconds. */
  flash?: string;
  /** 3D map (Phase 10): what the town looks like. */
  look?: SettlementLook;
  /** Phase 12a: an image URL of the owner's emblem, shown on capitals' name plates (3D map). */
  emblem?: string;
  /** Phase 19: the town has a wonder: its reach (1 local, 2 regional, 3 realm-wide), and whether it is finished. */
  wonder?: { rank: 1 | 2 | 3; done: boolean };
}

/** How a settlement is modelled on the 3D map (Phase 10). */
export interface SettlementLook {
  /** Culture group (architecture style) and regional culture (palette and variant). */
  group: string;
  culture: string;
  /** Size 1–6. */
  tier: number;
  castle: boolean;
  walls: number;
  port: boolean;
  capital: boolean;
  greatCity: boolean;
  /** Main faith (worship building style). */
  religion: string;
  /** Phase 10b: buildings as they stand now (chain → level), when the player can see them. */
  buildings?: Record<string, number>;
  /** Something is being built (scaffolding). */
  constructing?: boolean;
  /** Phase 14a: years since the town was last sacked (scorch and ruins, then rebuilding). */
  sackedYearsAgo?: number;
  /** Phase 14a: 0 troubled, 1 ordinary, 2 growing, 3 thriving (fields, boats, market stalls). */
  prosperity?: number;
  /** Phase 19: the monument that belongs to this town, raised or not. */
  wonder?: string;
  /** Phase 19: the town's monument: under way (stages 1 and 2), finished (3), or damaged. */
  monument?: {
    id: string;
    stage: 1 | 2 | 3;
    damaged?: boolean;
    /** It stood already in 1000; "busy": work on it is under way. */
    old?: boolean;
    busy?: boolean;
  };
}

/** A trade route on the 3D map (Phase 10b). */
export interface TradeRouteView {
  from: { col: number; row: number };
  to: { col: number; row: number };
  kind: 'land' | 'sea';
  /** Yearly value (thickness). */
  value: number;
  /** The two settlements (land routes then follow the roads between them). */
  fromId?: string;
  toId?: string;
  /** Between two different realms (trade under trading rights). */
  crossRealm?: boolean;
  /** The player's own realm takes part. */
  mine?: boolean;
}

/** A road between two neighbouring settlements (3D map). */
export interface RoadView {
  a: string;
  b: string;
  from: { col: number; row: number };
  to: { col: number; row: number };
  /** The road level the player knows: 0 track, 1 road, 2+ paved. */
  level: number;
}

/**
 * What lies over the map (speed pass 5): nothing, the half-dark veil of a window, or something that
 * hides it whole for long (the hand-over card).
 */
export type MapCover = 'no' | 'veil' | 'all';

export interface FrameStats {
  avgFps: number;
  worstFrameMs: number;
  frames: number;
}

/** An army banner on the map. */
export interface ArmyMarker {
  id: string;
  col: number;
  row: number;
  color: string;
  /** Number of units, shown on the banner. */
  units: number;
  /** True when the army has no movement left this turn (drawn faded). */
  spent: boolean;
  /** Led by a member of the ruling family (a small crown on the banner). */
  royal?: boolean;
  /** A fleet (Phase 6b): drawn as a ship; `units` counts ships. */
  fleet?: boolean;
  /** 3D map (Phase 10): the owner's culture group and regional culture (soldiers' and ships' look). */
  group?: string;
  culture?: string;
  /** Share of mounted units, 0–100 (3D figures). */
  mountedPct?: number;
  /** Each unit's kind of figure, in the army's order (3D map: soldiers by kind of troop). */
  kinds?: readonly (
    'spear' | 'infantry' | 'archer' | 'cavalry' | 'horseArcher' | 'camel' | 'elephant' | 'siege'
  )[];
  /** January 2027: each unit's rank, armour and weapon, in the same order as `kinds` (3D figures). */
  looks?: readonly UnitLook[];
  /** The year in which dress last changed somewhere (`dressYear`), not the year now (3D figures). */
  year?: number;
  /**
   * Phase 17a (M3): an army that has just merged into another. It is shown only while it walks its
   * trail to the army it joined, then disappears.
   */
  ghost?: boolean;
  /**
   * It has just been put ashore by this fleet, which lay at `col`/`row` then: the map shows it only
   * once the ship has been seen to arrive there.
   */
  ashore?: { fleet: string; col: number; row: number };
  /** Phase 14b: the route walked since the map last showed it, from the old tile to `col`/`row`. */
  trail?: readonly { col: number; row: number }[];
  /**
   * Owner request (30 December 2026): it has just marched out of a garrison, so the map has not
   * shown it before: its walk begins at its town, on the first tile of `trail`.
   */
  setOut?: boolean;
  /** Phase 18e: struck by the weather this turn: a storm at sea, a sandstorm, a blizzard (3D map). */
  struck?: 'storm' | 'sand' | 'cold';
  /** Phase 18e: the faith whose holy war the army's realm has joined (a pennant on its standard). */
  holy?: string;
  /** Phase 14b: the owner's emblem as an image URL, shown on the army's banner (3D map). */
  emblem?: string;
}

/** What a click on the map hit. `button` 0 = left (select), 2 = right (order). */
/** An agent on the map (Phase 4). */
export interface AgentMarker {
  id: string;
  col: number;
  row: number;
  color: string;
  kind: string;
  spent: boolean;
  /** The owner's culture group (dress on the 3D map). */
  group?: string;
  /** The route walked since the map last showed them, from the old tile to `col`/`row`. */
  trail?: readonly { col: number; row: number }[];
}

export interface MapClick {
  kind: 'army' | 'settlement' | 'agent' | 'tile';
  id: string | null;
  col: number;
  row: number;
  button: number;
  /**
   * Design review, batch 3: set when the town was hit by its name plate: the tile actually under
   * the pointer (a fleet sails there, since a name plate may lie over open water).
   */
  under?: { col: number; row: number };
  /**
   * Owner report (28 December 2026): set on a tile among the houses of a town drawn wider than its
   * own tile: the town's tile. Agents sent there go into the town, not to the ground beside it.
   */
  town?: { col: number; row: number };
}

/**
 * The square under the pointer, and what a click there would be: the figures of an army that stands
 * in a town are drawn beside it, and a town's houses and its name plate reach over other squares.
 * The arrow that shows where somebody would go is worked out from the click, as the order is.
 */
export interface MapHover {
  col: number;
  row: number;
  click: MapClick;
}

/** A planned route: tiles in order; the first `reachable` are reachable this turn. */
export interface PathPreview {
  tiles: readonly { col: number; row: number }[];
  reachable: number;
  /** The route ends in an attack (drawn red at the end). */
  attack: boolean;
  /** Turn on which each tile is reached (1 = this turn); each turn gets its own colour. */
  turns?: readonly number[];
  /**
   * Phase 17c-2 (J4): from this step on the waters are beyond the realm's ships (drawn red): the
   * fleet would be lost there.
   */
  dangerFrom?: number;
}
