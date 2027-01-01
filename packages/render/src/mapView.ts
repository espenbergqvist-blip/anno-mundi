/**
 * What the page asks of the map, and what the map tells the page. The 3D map (packages/render3d) is
 * the only map there is; the page's stand-in for it while it is built (packages/app/mapStandIn.ts)
 * and the tests answer to the same interface.
 */
import type { CameraKey } from './cameraKeys.ts';
import type { PlacedName, PlaceLabel, RealmNames } from './mapNames.ts';
import type {
  AgentMarker,
  ArmyMarker,
  FrameStats,
  MapClick,
  MapCover,
  MapHover,
  MapInput,
  Marker,
  PathPreview,
  RoadView,
  SnowLevels,
  TradeRouteView,
} from './types.ts';

/** Where the map looks, in tiles. */
export interface Camera {
  /** Tile-space x of the screen centre; wraps freely (not normalised). */
  cx: number;
  /** Tile-space y of the screen centre. */
  cy: number;
  /** Screen pixels per tile. */
  ppt: number;
  screenW: number;
  screenH: number;
}

/** The map's drawing levels (Settings). */
export type GraphicsLevel = 'auto' | 'high' | 'medium' | 'low';

export interface MapViewOptions {
  map: MapInput;
  /** Left click: the settlement id under the pointer, or null. Ignored when `onClick` is given. */
  onSelect?: ((id: string | null) => void) | undefined;
  /** Any click (left or right) with what it hit: army, settlement or plain tile. */
  onClick?: ((click: MapClick) => void) | undefined;
  /**
   * The tile under the pointer changed, or what a click there would be (null when the pointer leaves
   * the map).
   */
  onHover?: ((tile: MapHover | null) => void) | undefined;
  /** Initial camera centre in tiles. */
  start?: { col: number; row: number; ppt: number } | undefined;
  /** Frame-rate cap; used by measurements to emulate a 60 Hz display. 0 = the display's own rate. */
  maxFps?: number | undefined;
  /**
   * Browser tests only: the map is drawn with a sixteenth of its points and without its woods, at
   * most five times a second, and once a second when nothing happens on it. Places, clicks and
   * everything else on the page stay as they are.
   */
  light?: boolean | undefined;
  /**
   * Phase 12b: the camera action a key press stands for (the player's key map). Without it the
   * keys are WASD and the arrows, + and −, [ and ], Page Up and Page Down.
   */
  cameraKey?: ((e: KeyboardEvent) => CameraKey | null) | undefined;
  /**
   * The graphics level to begin with ('auto' without it); the rest follows `setGraphics`. (Speed
   * pass 5: at Low the canvas smooths by itself.)
   */
  graphics?: GraphicsLevel | undefined;
  /**
   * Speed pass 5: the map is built in steps, with pauses in which the page paints and answers
   * clicks. Asked after each pause: true when the map is no longer wanted; building it ends there,
   * with an error, and nothing of it is left in the page.
   */
  stopped?: (() => boolean) | undefined;
  /**
   * The browser has taken the graphics chip away from the map and has not given it back for a few
   * seconds (`true`), or has given it back after that (`false`).
   */
  onLost?: ((lost: boolean) => void) | undefined;
}

export interface MapView {
  setMarkers(markers: readonly Marker[]): void;
  setSelected(id: string | null): void;
  /** Army banners; call again whenever armies move or change. */
  setArmies(armies: readonly ArmyMarker[]): void;
  /** Another game is shown: nobody is still on the way of an order in the last one. */
  forgetWalks?(): void;
  setSelectedArmy(id: string | null): void;
  /** Draws a planned route, or clears it with null. */
  setPathPreview(path: PathPreview | null): void;
  /** Tests: how much of a route preview is drawn (0 = none). */
  debugPath?(): number;
  /** Tests: the names of realms and places now on the map. */
  debugNames?(): readonly PlacedName[];
  /** Agents on the map (Phase 4). */
  setAgents(agents: readonly AgentMarker[]): void;
  setSelectedAgent(id: string | null): void;
  /**
   * Fog of war: one byte per tile (1 = in sight, 0 = known but out of sight, 2 = never known:
   * hidden completely, Phase 17c-3), or null for no fog.
   */
  setFog(visible: Uint8Array | null): void;
  /** Screen position of an agent (tests). */
  screenPositionOfAgent(id: string): { x: number; y: number } | null;
  centerOn(col: number, row: number, ppt?: number): void;
  /**
   * Phase 11: a smooth camera flight through the stops, `sec` seconds each. `loop` keeps
   * flying round them (the title screen); `locked` ignores the player's pan and zoom meanwhile.
   * The player's own pan or zoom ends an unlocked flight.
   */
  flyTo?(
    stops: readonly { col: number; row: number; ppt: number; yaw?: number }[],
    opts?: { sec?: number; loop?: boolean; locked?: boolean },
  ): void;
  stopFlight?(): void;
  /**
   * Phase 11: hides names, signs, borders and armies for the title screen ('title', which also
   * hides the towns) and the opening tour ('tour'); null shows everything again.
   */
  setCinematic?(mode: 'title' | 'tour' | null): void;
  flying?(): boolean;
  /**
   * Speed pass 5: settles once the map has drawn a picture in which nothing is missing any more, or
   * after a few seconds at most. `covered`: a loading picture hides the map meanwhile, so it is
   * built in bigger pieces than while the player looks on, and changes at once (snow, seasons).
   */
  settled(covered: boolean): Promise<void>;
  attachMinimap(canvas: HTMLCanvasElement | null): void;
  /** Shows snow for the given levels, cross-fading from the previous ones. */
  setSnow(levels: SnowLevels): void;
  /**
   * Phase 17a (M5): land bridges that still stand, as line segments [x1, y1, x2, y2] in tile units
   * (tile centres at +0.5); drawn as a chain of sand shoals in shallow water. An empty list removes them.
   */
  setCauseways?(segments: readonly (readonly [number, number, number, number])[]): void;
  /** Phase 18c: the game year, for famous buildings that stand only in some years. */
  setYear?(year: number): void;
  /**
   * Phase 17c-1 (J1): the map's river flags changed (a river changed course) around these tiles;
   * redraw the rivers there.
   */
  refreshRivers?(tiles: readonly number[]): void;
  /**
   * Phase 14a: the season for the colour grade and the weather (display only). The game
   * has summer and winter turns (null in one-turn-a-year games); spring and autumn are previews.
   */
  setSeason?(season: 'spring' | 'summer' | 'autumn' | 'winter' | null): void;
  /**
   * Political view: a CSS colour per region index (null = no tint), or null to hide it.
   * Call again whenever owners change. Phase 12b: in colour-blind mode, a pattern number per
   * region index (null = plain) drawn over the tint. `strong`: the colours
   * cover more of the ground, where they have to be told from a legend.
   */
  setPolitical(
    regionColors: readonly (string | null)[] | null,
    regionPatterns?: readonly (number | null)[] | null,
    strong?: boolean,
  ): void;
  /**
   * Which realm holds each region (any name for it; null = none, or the player knows nothing of it),
   * for `setLitRealm`. Call again when owners change.
   */
  setRealms?(regionRealms: readonly (string | null)[]): void;
  /** Lights up all land of one realm, the one under the pointer; null for none. */
  setLitRealm?(realm: string | null): void;
  /** Tests: the realm that is lit up now. */
  debugLit?(): string | null;
  /** Keyboard pan speed in percent of normal (Phase 8 settings). */
  setScrollSpeed(pct: number): void;
  /** The graphics level (graphics pass). */
  setGraphics?(level: GraphicsLevel): void;
  /**
   * Speed pass 5: what now lies over the map, so that it draws fewer pictures behind a
   * window and none under something that hides it. Panels that leave the map free to use do not
   * count.
   */
  setCovered?(by: MapCover): void;
  /** Phase 10b: trade routes; null hides them. */
  setTradeRoutes?(routes: readonly TradeRouteView[] | null): void;
  /** Phase 10c: owner colour per region, for realm borders drawn at all times. */
  setRealmColors?(regionColors: readonly (string | null)[]): void;
  /**
   * Owner request (31 December 2026): the names written across the map: the realms on their land and
   * seas, rivers, ranges and regions. Call again when a realm, a river or the typeface changes. What
   * was never known (see `setFog`) is never named.
   */
  setNames?(realms: RealmNames, places: readonly PlaceLabel[]): void;
  /** Shows or hides them (Settings). */
  setNamesShown?(on: boolean): void;
  /** Trade routes that always carry travellers. */
  setTradeTraffic?(routes: readonly TradeRouteView[]): void;
  /** The road network. */
  setRoads?(roads: readonly RoadView[]): void;
  getStats(): FrameStats;
  resetStats(): void;
  /** Screen position (CSS px, relative to the host) of a marker's first visible copy. */
  screenPositionOf(id: string): { x: number; y: number } | null;
  /** Screen position of an army banner's first visible copy (tests and tutorials). */
  screenPositionOfArmy(id: string): { x: number; y: number } | null;
  /** Screen position of a tile's centre (nearest copy). */
  screenPositionOfTile(col: number, row: number): { x: number; y: number };
  /** Cities currently drawn with a siege ring or a capture flash (for tests). */
  alerts(): { siege: string[]; flash: string[] };
  getCamera(): Readonly<Camera>;
  destroy(): void;
}
