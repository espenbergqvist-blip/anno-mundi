import {
  Application,
  BitmapFont,
  BitmapText,
  Container,
  Graphics,
  GraphicsContext,
  Sprite,
  Texture,
} from 'pixi.js';
import {
  CHUNK,
  clampCamera,
  lodFor,
  panBy,
  viewLeft,
  viewTop,
  visibleChunks,
  zoomAt,
  type Camera,
  type Lod,
  type VisibleChunk,
} from './camera.ts';
import { paintChunk } from './chunkPainter.ts';
import { Glides } from './glides.ts';
import { Landings } from './landings.ts';
import {
  drawMinimapBase,
  drawMinimapView,
  minimapToTile,
  mixMinimap,
  paintUnknown,
  UNCHARTED_RGB,
} from './minimap.ts';
import type { PlacedName, PlaceLabel, RealmNames } from './mapNames.ts';
import { createNames2d } from './names2d.ts';
import { createChartLayer } from './chartLayer.ts';
import {
  NO_SNOW_LEVELS,
  paintSnowChunk,
  paintSnowWorld,
  snowKey,
  type SnowLevels,
} from './snow.ts';
import {
  browserDrawsOnProcessor,
  drawnPlainly,
  sharpness,
  softwareDrawn,
  type GraphicsLevel,
} from './graphics.ts';
import { namesThatFit, type NameWish } from './names.ts';
import { packTint, paintTint, TintPieces } from './tint.ts';
import { surplus } from './pieces.ts';
import { defaultCameraKey, HeldKeys, type CameraKey } from './cameraKeys.ts';
import { pacer } from './pause.ts';
import { sameBytes, sameData, sameUnknown } from './same.ts';
import { Settling } from './settling.ts';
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
  TradeRouteView,
  RoadView,
} from './types.ts';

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
   * Phase 12b: the camera action a key press stands for (the player's key map). Without it the
   * keys are WASD and the arrows, + and −, [ and ], Page Up and Page Down.
   */
  cameraKey?: ((e: KeyboardEvent) => CameraKey | null) | undefined;
  /**
   * The graphics level to begin with; the rest follows `setGraphics`. (Speed pass 5: at Low the 3D
   * map's canvas smooths by itself and the 2D map's does not. Without it 'auto' in 3D, 'high' in 2D.)
   */
  graphics?: GraphicsLevel | undefined;
  /**
   * Speed pass 5: the map is built in steps, with pauses in which the page paints and answers
   * clicks. Asked after each pause: true when the map is no longer wanted; building it ends there,
   * with an error, and nothing of it is left in the page.
   */
  stopped?: (() => boolean) | undefined;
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
  /** Tests: how often each layer of the 2D map has been laid out. */
  debugLayouts?(): Readonly<Record<string, number>>;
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
   * Phase 11: a smooth camera flight through the stops, `sec` seconds each (3D map). `loop` keeps
   * flying round them (the title screen); `locked` ignores the player's pan and zoom meanwhile.
   * The player's own pan or zoom ends an unlocked flight. The 2D map jumps to the last stop.
   */
  flyTo?(
    stops: readonly { col: number; row: number; ppt: number; yaw?: number }[],
    opts?: { sec?: number; loop?: boolean; locked?: boolean },
  ): void;
  stopFlight?(): void;
  /**
   * Phase 11: hides names, signs, borders and armies for the title screen ('title', which also
   * hides the towns) and the opening tour ('tour'); null shows everything again (3D map).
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
  /** Phase 18c: the game year, for famous buildings that stand only in some years (3D map). */
  setYear?(year: number): void;
  /**
   * Phase 17c-1 (J1): the map's river flags changed (a river changed course) around these tiles;
   * redraw the rivers there.
   */
  refreshRivers?(tiles: readonly number[]): void;
  /**
   * Phase 14a (3D map): the season for the colour grade and the weather (display only). The game
   * has summer and winter turns (null in one-turn-a-year games); spring and autumn are previews.
   */
  setSeason?(season: 'spring' | 'summer' | 'autumn' | 'winter' | null): void;
  /**
   * Political view: a CSS colour per region index (null = no tint), or null to hide it.
   * Call again whenever owners change. Phase 12b: in colour-blind mode, a pattern number per
   * region index (patterns.ts; null = plain) drawn over the tint. `strong` (3D map): the colours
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
  /** The graphics level (graphics pass); on the 2D map only 'low' differs (speed pass 5). */
  setGraphics?(level: 'auto' | 'high' | 'medium' | 'low'): void;
  /**
   * Speed pass 5 (3D map): what now lies over the map, so that it draws fewer pictures behind a
   * window and none under something that hides it. Panels that leave the map free to use do not
   * count. (The 2D map rests by itself.)
   */
  setCovered?(by: MapCover): void;
  /** Phase 10b: trade routes (3D map only; the 2D map ignores them). */
  setTradeRoutes?(routes: readonly TradeRouteView[] | null): void;
  /** 3D map (Phase 10c): owner colour per region, for realm borders drawn at all times. */
  setRealmColors?(regionColors: readonly (string | null)[]): void;
  /**
   * Owner request (31 December 2026): the names written across the map: the realms on their land and
   * seas, rivers, ranges and regions. Call again when a realm, a river or the typeface changes. What
   * was never known (see `setFog`) is never named.
   */
  setNames?(realms: RealmNames, places: readonly PlaceLabel[]): void;
  /** Shows or hides them (Settings). */
  setNamesShown?(on: boolean): void;
  /** 3D map: trade routes that always carry travellers (the 2D map ignores it). */
  setTradeTraffic?(routes: readonly TradeRouteView[]): void;
  /** 3D map: the road network (the 2D map ignores it). */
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

const MAX_NEW_TEXTURES_PER_FRAME = 1;
/** The same behind a loading picture, where nobody sees the map stand still (speed pass 5). */
const COVERED_TEXTURES_PER_FRAME = 8;
/**
 * Texture cache caps per level (about 50 MB of mid and 64 MB of near textures). A screen that needs
 * more has them all.
 */
const CACHE_LIMIT: Readonly<Record<Lod, number>> = { far: Infinity, mid: 88, near: 16 };
const PAN_SPEED_PX = 700;
const HIT_RADIUS_PX = 14;
/** Extra tiles laid out beyond each screen edge so small pans need no relayout. */
const LAYOUT_MARGIN_TILES = CHUNK;
const LABEL_FONT = 'anno-labels';
/** Route colours by turn: this turn, then the next ones (owner request). */
const TURN_COLORS = ['#7ee07e', '#f4e36b', '#f5a54a', '#e8604f', '#c25bd6', '#6f86e8'];
/** Speed pass 4: after a change the map is drawn for this long, and a still one this often (ms). */
const DRAW_ON_MS = 500;
const DRAW_STILL_MS = 1000;
/** Snow opacity while the political map is shown (owner feedback: snow hid the colours). */
const POLITICAL_SNOW_ALPHA = 0.3;
/** Zoom (pixels per tile) from which every city name is shown; capitals always are. */
const LABEL_MIN_PPT = 9;

/**
 * What is laid out on the map, each on its own (speed pass 5): when the camera leaves the area laid
 * out, or when something of its own is new. One flag stood for them all before: a new route under
 * the pointer placed all 800 towns in view again and chose their names anew.
 */
const LAYERS = [
  'ground',
  'tint',
  'snow',
  'shoals',
  'fog',
  'names',
  'alerts',
  'towns',
  'route',
  'armies',
  'agents',
  'minimap',
] as const;
type Layer = (typeof LAYERS)[number];

/**
 * How the drawing works: everything on the map lives in one PixiJS render
 * group whose position is the camera. Panning only moves that group (applied
 * on the GPU), so chunk sprites and markers are laid out again only when the
 * zoom changes or the view crosses into a new chunk.
 */
export async function createMapView(host: HTMLElement, opts: MapViewOptions): Promise<MapView> {
  const { map } = opts;
  const world = { cols: map.cols, rows: map.rows };
  const app = new Application();
  /** Speed pass 5: at Low, one image point per screen point and no smoothing (graphics.ts). */
  let plain = drawnPlainly(opts.graphics ?? 'high', browserDrawsOnProcessor);
  await app.init({
    resizeTo: host,
    background: '#10243f',
    antialias: !plain,
    preference: 'webgl',
    autoDensity: true,
    resolution: sharpness(plain, window.devicePixelRatio),
    // The map finds what is under the pointer itself (speed pass 4: Pixi searched all its 9,000
    // dots and names at every movement of the mouse, for nothing).
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  });
  // Drawn when something has changed (see the frame loop), not on every screen refresh.
  app.ticker.remove(app.render, app);
  if (opts.maxFps) app.ticker.maxFPS = opts.maxFps;
  host.appendChild(app.canvas);
  app.canvas.style.display = 'block';
  app.canvas.setAttribute('aria-label', 'World map');
  app.canvas.tabIndex = 0;

  const worldGroup = new Container({ isRenderGroup: true });
  /**
   * Speed pass 5: when one thing in a render group changes its shape, Pixi lists the whole group
   * anew and sends all of it to the graphics chip. What changes on its own is therefore a group of
   * its own: a new route, or the pulsing ring of a siege, took all towns and names with it.
   */
  const ownGroup = () => new Container({ isRenderGroup: true });
  const tiles = new Container();
  const markerLayer = ownGroup();
  // Two snow layers so a season change can cross-fade from the old snow to the new.
  const snowLayers = [new Container(), new Container()] as const;
  const politicalLayer = new Container();
  /** The realm under the pointer, lit up. */
  const litLayer = new Container();
  litLayer.alpha = 0.6;
  // Both snow layers sit in one group so the political view can make snow faint.
  const snowGroup = new Container();
  snowGroup.addChild(snowLayers[0], snowLayers[1]);
  const pathLayer = new Graphics();
  const routeLayer = ownGroup();
  routeLayer.addChild(pathLayer);
  const causewayLayer = new Graphics();
  const armyLayer = ownGroup();
  const agentLayer = ownGroup();
  const fogLayer = new Container();
  /** Owner request (6 December 2026): never-known ground as an old chart (chartLayer.ts). */
  const chart = createChartLayer(map.cols, map.rows);
  /** Owner request (31 December 2026): the names of realms and places (names2d.ts). */
  const names = createNames2d(map, () => redo('names'));
  /** Sieges and fresh captures, drawn over the city dots and animated (owner request, Phase 7). */
  const alertLayer = ownGroup();
  worldGroup.addChild(
    tiles,
    politicalLayer,
    litLayer,
    snowGroup,
    causewayLayer,
    fogLayer,
    chart.container,
    names.container,
    alertLayer,
    markerLayer,
    routeLayer,
    armyLayer,
    agentLayer,
  );
  app.stage.addChild(worldGroup);

  let cam: Camera = clampCamera(
    {
      cx: (opts.start?.col ?? map.cols / 2) + 0.5,
      cy: (opts.start?.row ?? map.rows / 2) + 0.5,
      ppt: opts.start?.ppt ?? 6,
      screenW: host.clientWidth,
      screenH: host.clientHeight,
    },
    world,
  );
  let cameraMoved = true;
  /** The layers to lay out in the next picture. */
  const due = new Set<Layer>(LAYERS);
  const redo = (...layers: readonly Layer[]): void => {
    for (const l of layers) due.add(l);
  };

  // ---- Chunk textures, cached per level of detail ----
  const textures = new Map<string, Texture>();
  /** Textures assigned to laid-out sprites; protected from eviction. */
  const inUse = new Set<Texture>();
  /** Least-recently-used order per level; the far level is small and never evicted. */
  const lruOrder: Record<Lod, string[]> = { far: [], mid: [], near: [] };
  const keyOf = (wx: number, cy: number, lod: Lod) => `${lod}:${wx}:${cy}`;
  function cached(wx: number, cy: number, lod: Lod): Texture | null {
    const k = keyOf(wx, cy, lod);
    const hit = textures.get(k);
    if (hit && lod !== 'far') {
      const order = lruOrder[lod];
      order.splice(order.indexOf(k), 1);
      order.push(k);
    }
    return hit ?? null;
  }
  function create(wx: number, cy: number, lod: Lod): Texture {
    const k = keyOf(wx, cy, lod);
    const tex = Texture.from(paintChunk(map, wx, cy, lod));
    tex.source.scaleMode = lod === 'far' ? 'nearest' : 'linear';
    // Upload to the GPU now (usually a quiet frame), not when it first comes on screen,
    // otherwise several prepared chunks can upload in one frame and stall a pan.
    app.renderer.texture.initSource(tex.source);
    textures.set(k, tex);
    if (lod !== 'far') {
      const order = lruOrder[lod];
      order.push(k);
      const needed = (key: string) => inUse.has(textures.get(key)!);
      for (const old of surplus(order, CACHE_LIMIT[lod], needed)) {
        textures.get(old)?.destroy(true);
        textures.delete(old);
      }
    }
    return tex;
  }
  const retired: Texture[] = [];
  // The far level is cheap: build it all up front so there is never a blank chunk.
  const chunkCols = Math.ceil(map.cols / CHUNK);
  const chunkRows = Math.ceil(map.rows / CHUNK);
  // (Speed pass 5: with pauses, so that the title is painted and can be used meanwhile.)
  const { breathe } = pacer(opts.stopped);
  try {
    for (let cy = 0; cy < chunkRows; cy++)
      for (let wx = 0; wx < chunkCols; wx++) {
        create(wx, cy, 'far');
        await breathe();
      }
  } catch (e) {
    chart.destroy();
    app.destroy(true, { children: true });
    // (Pixi keeps a list of all pictures made from a canvas: they would stay as long as the page.)
    for (const t of textures.values()) t.destroy(true);
    throw e;
  }
  const settling = new Settling();

  /** How far a piece is from the middle of the view, in pieces. */
  function distance(wx: number, cy: number): number {
    const dxRaw = Math.abs(wx + 0.5 - cam.cx / CHUNK);
    const dx = Math.min(dxRaw, chunkCols - dxRaw);
    return Math.max(dx, Math.abs(cy + 0.5 - cam.cy / CHUNK));
  }

  /**
   * Quiet-frame warm-up: builds the missing mid-detail chunk nearest the view
   * (within about two screens), so pans rarely wait. Returns false when nothing
   * nearby is missing.
   */
  function warmOne(): boolean {
    if (lruOrder.mid.length >= CACHE_LIMIT.mid - 8) return false;
    const reach = (cam.screenW / cam.ppt / CHUNK) * 1.5 + 1;
    let best: { wx: number; cy: number; d: number } | null = null;
    for (let cy = 0; cy < chunkRows; cy++) {
      for (let wx = 0; wx < chunkCols; wx++) {
        if (textures.has(keyOf(wx, cy, 'mid'))) continue;
        const d = distance(wx, cy);
        if (d <= reach && (!best || d < best.d)) best = { wx, cy, d };
      }
    }
    if (!best) return false;
    create(best.wx, best.cy, 'mid');
    return true;
  }

  // ---- Layout: which chunks and marker copies exist, in group coordinates ----
  // Group coordinates are pixels relative to tile x = originX (a whole number of world widths).
  let originX = 0;
  let layoutKey = '';
  /** The pieces of the area laid out. */
  let chunks: VisibleChunk[] = [];
  const tilePool: Sprite[] = [];

  interface LayoutRange {
    left: number;
    right: number;
    top: number;
    bottom: number;
  }

  /** Chunk-aligned area to lay out: the view plus a margin, so small pans need no relayout. */
  function layoutRange(): LayoutRange {
    const margin = cam.ppt >= 12 ? CHUNK / 2 : LAYOUT_MARGIN_TILES;
    const left = viewLeft(cam) - margin;
    const right = viewLeft(cam) + cam.screenW / cam.ppt + margin;
    const top = Math.max(0, viewTop(cam) - margin / 2);
    const bottom = Math.min(map.rows, viewTop(cam) + cam.screenH / cam.ppt + margin / 2);
    return {
      left: Math.floor(left / CHUNK) * CHUNK,
      right: Math.ceil(right / CHUNK) * CHUNK,
      top: Math.floor(top / CHUNK) * CHUNK,
      bottom: Math.min(map.rows, Math.ceil(bottom / CHUNK) * CHUNK),
    };
  }

  function chunksIn(range: LayoutRange): VisibleChunk[] {
    const wide: Camera = {
      ...cam,
      cx: (range.left + range.right) / 2,
      cy: (range.top + range.bottom) / 2,
      screenW: (range.right - range.left) * cam.ppt,
      screenH: (range.bottom - range.top) * cam.ppt - 1,
    };
    return visibleChunks(wide, world);
  }

  /** Shows the pieces that have a texture, a sprite each; `pool` grows in `layer` as needed. */
  function placeChunks(
    pool: Sprite[],
    layer: Container,
    textureOf: (ch: VisibleChunk) => Texture | null,
  ): void {
    let n = 0;
    for (const ch of chunks) {
      const tex = textureOf(ch);
      if (!tex) continue;
      let sprite = pool[n];
      if (!sprite) {
        sprite = new Sprite();
        pool.push(sprite);
        layer.addChild(sprite);
      }
      const x0 = Math.round((ch.x - originX) * cam.ppt);
      const y0 = Math.round(ch.cy * CHUNK * cam.ppt);
      const rowsInChunk = Math.min(CHUNK, map.rows - ch.cy * CHUNK);
      sprite.texture = tex;
      sprite.visible = true;
      sprite.position.set(x0, y0);
      sprite.width = Math.round((ch.x + ch.width - originX) * cam.ppt) - x0;
      sprite.height = Math.round((ch.cy * CHUNK + rowsInChunk) * cam.ppt) - y0;
      n++;
    }
    for (let k = n; k < pool.length; k++) pool[k]!.visible = false;
  }

  function layoutTiles(): void {
    const lod = lodFor(cam.ppt);
    let budget = settling.covered ? COVERED_TEXTURES_PER_FRAME : MAX_NEW_TEXTURES_PER_FRAME;
    inUse.clear();
    // (Speed pass 5: all that the area needs is protected before a new piece pushes an old one out.
    // On a screen that needs more pieces than are kept, each new one pushed out the next, for good.)
    for (const ch of chunks) {
      const tex = textures.get(keyOf(ch.wx, ch.cy, lod));
      if (tex) inUse.add(tex);
    }
    placeChunks(tilePool, tiles, (ch) => {
      let tex = cached(ch.wx, ch.cy, lod);
      if (!tex && budget > 0) {
        tex = create(ch.wx, ch.cy, lod);
        budget--;
      }
      if (!tex) {
        redo('ground');
        tex = cached(ch.wx, ch.cy, 'mid') ?? cached(ch.wx, ch.cy, 'far')!;
      }
      inUse.add(tex);
      return tex;
    });
    // Textures replaced by refreshRivers go once no sprite shows them.
    for (let i = retired.length - 1; i >= 0; i--)
      if (!inUse.has(retired[i]!)) retired.splice(i, 1)[0]!.destroy(true);
  }

  // ---- Snow ----
  const snowTextures = new Map<string, Texture | null>();
  const snowPools: [Sprite[], Sprite[]] = [[], []];
  const snowState: [SnowLevels, SnowLevels] = [NO_SNOW_LEVELS, NO_SNOW_LEVELS];
  let snowCurrent: 0 | 1 = 0;
  let snowFadeStart = -1;
  const SNOW_FADE_MS = 1400;

  function snowTexture(wx: number, cy: number, l: SnowLevels): Texture | null {
    const key = `${wx}:${cy}:${snowKey(l)}`;
    if (!snowTextures.has(key)) {
      const canvas = paintSnowChunk(map, wx, cy, l);
      let tex: Texture | null = null;
      if (canvas) {
        tex = Texture.from(canvas);
        tex.source.scaleMode = 'nearest';
        app.renderer.texture.initSource(tex.source);
      }
      snowTextures.set(key, tex);
    }
    return snowTextures.get(key) ?? null;
  }

  function layoutSnow(): void {
    for (const layer of [0, 1] as const)
      placeChunks(snowPools[layer], snowLayers[layer], (ch) =>
        snowTexture(ch.wx, ch.cy, snowState[layer]),
      );
  }

  // ---- Political tint ----
  interface TintTexture {
    canvas: HTMLCanvasElement;
    tex: Texture;
  }
  const makeTints = () =>
    new TintPieces<TintTexture>(
      map,
      (piece, tint, scale, old) => {
        const canvas = paintTint(map, piece, tint, scale, old?.canvas);
        if (!canvas) return null;
        if (old) {
          old.tex.source.update();
          return old;
        }
        const tex = Texture.from(canvas);
        tex.source.scaleMode = 'nearest';
        app.renderer.texture.initSource(tex.source);
        return { canvas, tex };
      },
      (old) => old.tex.destroy(true),
    );
  const tints = makeTints();
  const lights = makeTints();
  let regionRealms: readonly (string | null)[] = [];
  let litRealm: string | null = null;
  /** The land of the realm under the pointer in a pale light. */
  function lightRealm(): void {
    const on = litRealm !== null && regionRealms.includes(litRealm);
    const pale = on ? regionRealms.map((r) => (r === litRealm ? '#fff4d0' : null)) : null;
    if (lights.tell(pale ? packTint(pale) : null)) redo('tint');
  }
  const litPool: Sprite[] = [];
  const tintPool: Sprite[] = [];
  const pieceOf = (ch: VisibleChunk) => ch.cy * chunkCols + ch.wx;
  function layoutTint(): void {
    // The pieces nearest the middle of the view first, should they take more than one picture.
    const near = [...chunks].sort((a, b) => distance(a.wx, a.cy) - distance(b.wx, b.cy));
    const inView = [...new Set(near.map(pieceOf))];
    const now = performance.now();
    if (tints.work(inView, cam.ppt, now)) redo('tint');
    if (lights.work(inView, cam.ppt, now)) redo('tint');
    placeChunks(tintPool, politicalLayer, (ch) => tints.at(pieceOf(ch))?.tex ?? null);
    placeChunks(litPool, litLayer, (ch) => lights.at(pieceOf(ch))?.tex ?? null);
  }

  let minimapSnow: HTMLCanvasElement | null = null;
  function updateMinimapSnow(): void {
    const l = snowState[snowCurrent];
    minimapSnow = l.north < 0 && l.south < 0 ? null : paintSnowWorld(map, l);
    remixMinimap();
  }

  function stepSnowFade(now: number): void {
    if (snowFadeStart < 0) return;
    const t = Math.min(1, (now - snowFadeStart) / SNOW_FADE_MS);
    snowLayers[snowCurrent].alpha = t;
    snowLayers[snowCurrent === 0 ? 1 : 0].alpha = 1 - t;
    if (t >= 1) snowFadeStart = -1;
  }

  // ---- Markers ----
  let markers: readonly Marker[] = [];
  let selected: string | null = null;
  interface MarkerSprite {
    dot: Graphics;
    label: BitmapText;
    labelText: string;
    /** The name's size on the map, measured when its text changes. */
    width: number;
    height: number;
    chosen: boolean;
  }
  /**
   * A dot and a name for every town, by its place in the list, and another set for each further
   * copy of the world in view. (Speed pass 5: three sets were made at the start, though most
   * screens never show a town twice; and handed out anew as towns came into view, so that a pan
   * gave most dots and names to another town.)
   */
  const markerSets: MarkerSprite[][] = [[]];
  /** Group-space positions of laid-out marker copies, for hit testing. */
  const placed: { id: string; gx: number; gy: number; ms: MarkerSprite }[] = [];

  BitmapFont.install({
    name: LABEL_FONT,
    style: {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: 13,
      fill: '#fdf8ec',
      stroke: { color: '#1b1b1b', width: 3 },
    },
    resolution: 2,
    chars: [
      ['a', 'z'],
      ['A', 'Z'],
      ['0', '9'],
      " .,-'’()ʻāēīōūăŏśṣḥĀŚŌươĐđạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹéèêëáàâäíìîïóòôöúùûüçñ◆◇",
    ],
  });

  // Marker shapes are built once per look and shared between markers.
  const dotContexts = new Map<string, GraphicsContext>();
  function dotContext(
    color: string,
    major: boolean,
    isSel: boolean,
    sizeStep: number,
  ): GraphicsContext {
    const key = `${color}|${major}|${isSel}|${sizeStep}`;
    let ctx = dotContexts.get(key);
    if (!ctx) {
      const r = (major ? 6 : 4.5) + sizeStep;
      ctx = new GraphicsContext()
        .circle(0, 0, r + (isSel ? 4 : 0))
        .fill({ color: isSel ? '#ffe9a8' : '#1b1b1b' })
        .circle(0, 0, r)
        .fill({ color })
        .stroke({ color: '#fdf8ec', width: major ? 2 : 1.5 });
      dotContexts.set(key, ctx);
    }
    return ctx;
  }

  function newMarkerSprite(): MarkerSprite {
    const ms: MarkerSprite = {
      dot: new Graphics(),
      label: new BitmapText({ text: '', style: { fontFamily: LABEL_FONT, fontSize: 13 } }),
      labelText: '',
      width: 0,
      height: 0,
      chosen: false,
    };
    ms.label.anchor.set(0.5, 0);
    ms.dot.visible = false;
    ms.label.visible = false;
    return ms;
  }

  /** Makes the dots and names that are missing to show every town `copies` times. */
  function growMarkers(copies: number): void {
    while (markerSets.length < copies) markerSets.push([]);
    let made = false;
    for (const set of markerSets)
      while (set.length < markers.length) {
        set.push(newMarkerSprite());
        made = true;
      }
    if (!made) return;
    // Drawn in the order of the list, a town's copies one after the other: where the world begins
    // again two different copies lie side by side.
    markerLayer.removeChildren();
    for (let i = 0; i < markerSets[0]!.length; i++)
      for (const set of markerSets) {
        const ms = set[i];
        if (ms) markerLayer.addChild(ms.dot, ms.label);
      }
  }

  const wanted: (NameWish & { label: BitmapText })[] = [];
  function layoutMarkers(range: LayoutRange): void {
    placed.length = 0;
    const showLabels = cam.ppt >= LABEL_MIN_PPT;
    const sizeStep = Math.min(4, Math.floor(cam.ppt / 16));
    markers.forEach((m, i) => {
      const x = m.col + 0.5;
      const first = x + Math.ceil((range.left - x) / map.cols) * map.cols;
      const isSel = m.id === selected;
      let copy = 0;
      for (let wx = first; wx < range.right; wx += map.cols) {
        if (!markerSets[copy]?.[i]) growMarkers(copy + 1);
        const ms = markerSets[copy]![i]!;
        copy++;
        const ctx = dotContext(m.color, m.major, isSel, sizeStep);
        if (ms.dot.context !== ctx) ms.dot.context = ctx;
        const gx = (wx - originX) * cam.ppt;
        const gy = (m.row + 0.5) * cam.ppt;
        ms.dot.position.set(gx, gy);
        ms.dot.visible = true;
        placed.push({ id: m.id, gx, gy, ms });
        if (!showLabels && !isSel && !m.major) {
          ms.label.visible = false;
          continue;
        }
        // Phase 19: a small gem after the name of a town with a wonder, filled once it is finished.
        const name = m.wonder ? `${m.label} ${m.wonder.done ? '◆' : '◇'}` : m.label;
        if (ms.labelText !== name) {
          ms.label.text = name;
          ms.labelText = name;
          ms.width = ms.label.width;
          ms.height = ms.label.height;
        }
        if (ms.chosen !== isSel) {
          ms.chosen = isSel;
          ms.label.tint = isSel ? 0xffe9a8 : 0xffffff;
        }
        const y = gy + (m.major ? 6 : 4.5) + sizeStep + 2;
        ms.label.position.set(gx, y);
        wanted.push({
          label: ms.label,
          x: gx,
          y,
          width: ms.width,
          height: ms.height,
          prio: (isSel ? 1000 : 0) + (m.major ? 100 : 0) + (m.rank ?? 0),
        });
      }
      for (; copy < markerSets.length; copy++) hideMarker(markerSets[copy]![i]);
    });
    // Phase 9 (denser world): names that would overlap a more important name are hidden until the
    // player zooms in. (Speed pass 5: names.ts chooses first; most keep the answer they had.)
    const shown = namesThatFit(wanted);
    wanted.forEach((w, k) => {
      w.label.visible = shown[k] === 1;
    });
    wanted.length = 0;
    for (const set of markerSets)
      for (let i = markers.length; i < set.length; i++) hideMarker(set[i]);
  }
  function hideMarker(ms: MarkerSprite | undefined): void {
    if (!ms) return;
    ms.dot.visible = false;
    ms.label.visible = false;
  }

  // ---- Sieges and captures (owner request, Phase 7) ----
  interface AlertSprite {
    g: Graphics;
    kind: 'siege' | 'ripple' | 'flash' | 'riot' | 'content';
  }
  const alertPool: AlertSprite[] = [];
  const flashStart = new Map<string, number>();
  const FLASH_MS = 6000;
  /** A besieged city: a translucent red disc and crossed swords above it. */
  function siegeContext(r: number): GraphicsContext {
    const ctx = new GraphicsContext();
    ctx
      .circle(0, 0, r)
      .fill({ color: '#e0321f', alpha: 0.35 })
      .stroke({ color: '#ff4a2e', width: 3 });
    // Crossed swords above the city.
    const y = -r - 9;
    const L = 9;
    for (const sgn of [-1, 1]) {
      ctx
        .moveTo(-L * sgn, y - L)
        .lineTo(L * sgn, y + L)
        .stroke({ color: '#1b1b1b', width: 5 })
        .moveTo(-L * sgn, y - L)
        .lineTo(L * sgn, y + L)
        .stroke({ color: '#f4f0e6', width: 2.5 })
        .moveTo(L * sgn * 0.45, y + L * 0.2)
        .lineTo(L * sgn * 0.05, y + L * 0.65)
        .stroke({ color: '#c9a227', width: 3 });
    }
    return ctx;
  }
  /** The expanding ring of a siege (animated). */
  function rippleContext(r: number): GraphicsContext {
    return new GraphicsContext().circle(0, 0, r).stroke({ color: '#ff4a2e', width: 3 });
  }
  /** Phase 17b-2 (N10): a rioting town: an orange ring and a flame above it. */
  function riotContext(r: number): GraphicsContext {
    const ctx = new GraphicsContext();
    ctx.circle(0, 0, r).stroke({ color: '#ff9a2e', width: 3 });
    const y = -r - 4;
    const flame = (s: number) => [
      0,
      y - 16 * s,
      7 * s,
      y - 4 * s,
      4 * s,
      y + 2 * s,
      -4 * s,
      y + 2 * s,
      -7 * s,
      y - 4 * s,
    ];
    ctx.poly(flame(1)).fill({ color: '#d2401c' }).stroke({ color: '#1b1b1b', width: 1.5 });
    ctx.poly(flame(0.55).map((v, i) => (i % 2 ? v + 3 : v))).fill({ color: '#ffd27a' });
    return ctx;
  }
  /** Phase 17b-2 (N10): a content town: a string of bunting above it. */
  function contentContext(r: number): GraphicsContext {
    const ctx = new GraphicsContext();
    const y = -r - 5;
    const w = r + 4;
    ctx
      .moveTo(-w, y - 4)
      .quadraticCurveTo(0, y + 4, w, y - 4)
      .stroke({ color: '#3b2a1a', width: 1.5 });
    const colours = ['#c4342c', '#e8ba40', '#3460aa', '#468c48', '#ece6d6'];
    for (let i = 0; i < 5; i++) {
      const k = (i + 0.5) / 5;
      const x = -w + 2 * w * k;
      const top = y - 4 + 8 * k * (1 - k) * 2 - 1;
      ctx.poly([x - 3, top, x + 3, top, x, top + 6]).fill({ color: colours[i]! });
    }
    return ctx;
  }
  /** The ring that flashes in the new owner's colour. */
  function flashContext(r: number, color: string): GraphicsContext {
    return new GraphicsContext().circle(0, 0, r + 2).stroke({ color, width: 5 });
  }
  const alertContexts = new Map<string, GraphicsContext>();
  function alertContext(kind: AlertSprite['kind'], r: number, color: string): GraphicsContext {
    // (Speed pass 5: the flash too has shapes of its own. It was drawn into whatever shape the mark
    // before it had used, which spoilt the crossed swords of every other siege until a reload.)
    const key = kind === 'flash' ? `${kind}|${r}|${color}` : `${kind}|${r}`;
    let ctx = alertContexts.get(key);
    if (!ctx) {
      ctx =
        kind === 'siege'
          ? siegeContext(r)
          : kind === 'riot'
            ? riotContext(r)
            : kind === 'content'
              ? contentContext(r)
              : kind === 'flash'
                ? flashContext(r, color)
                : rippleContext(r);
      alertContexts.set(key, ctx);
    }
    return ctx;
  }
  function layoutAlerts(range: LayoutRange): void {
    const sizeStep = Math.min(4, Math.floor(cam.ppt / 16));
    let n = 0;
    const now = performance.now();
    for (const m of markers) {
      const flashing = m.flash !== undefined && now - (flashStart.get(m.id) ?? now) < FLASH_MS;
      const mood = m.besieged ? undefined : m.mood;
      if (!m.besieged && !flashing && !mood) continue;
      const x = m.col + 0.5;
      const first = x + Math.ceil((range.left - x) / map.cols) * map.cols;
      // Never smaller than 12 px, so a siege is visible even far out.
      const r = Math.max(12, (m.major ? 6 : 4.5) + sizeStep + 7);
      for (let wx = first; wx < range.right; wx += map.cols) {
        const gx = (wx - originX) * cam.ppt;
        const gy = (m.row + 0.5) * cam.ppt;
        const kinds: AlertSprite['kind'][] = [];
        if (m.besieged) kinds.push('siege', 'ripple');
        if (mood) kinds.push(mood);
        if (flashing) kinds.push('flash');
        for (const kind of kinds) {
          let a = alertPool[n];
          if (!a) {
            a = { g: new Graphics(), kind };
            alertPool.push(a);
            alertLayer.addChild(a.g);
          }
          a.kind = kind;
          a.g.scale.set(1);
          a.g.alpha = 1;
          if (kind === 'flash') a.g.label = m.id;
          const ctx = alertContext(kind, r, m.flash ?? '');
          if (a.g.context !== ctx) a.g.context = ctx;
          a.g.position.set(gx, gy);
          a.g.visible = true;
          n++;
        }
      }
    }
    for (let k = n; k < alertPool.length; k++) alertPool[k]!.g.visible = false;
    alertsActive = n > 0;
  }
  let alertsActive = false;
  /** Siege ripples expand and fade on a loop; capture flashes blink and fade out. */
  function animateAlerts(now: number): void {
    if (!alertsActive) return;
    const phase = (now % 1400) / 1400;
    let expired = false;
    for (const a of alertPool) {
      if (!a.g.visible) continue;
      if (a.kind === 'ripple') {
        a.g.scale.set(1 + phase * 1.2);
        a.g.alpha = 1 - phase;
      } else if (a.kind === 'siege') {
        a.g.alpha = 0.8 + 0.2 * Math.sin(now / 200);
      } else if (a.kind === 'riot') {
        a.g.alpha = 0.75 + 0.25 * Math.sin(now / 330);
      } else if (a.kind === 'content') {
        // Still.
      } else {
        const t = (now - (flashStart.get(a.g.label) ?? now)) / FLASH_MS;
        if (t >= 1) expired = true;
        a.g.alpha = Math.max(0, 1 - t) * (0.5 + 0.5 * Math.abs(Math.sin(now / 160)));
        a.g.scale.set(1 + t * 0.8);
      }
    }
    if (expired) redo('alerts');
  }

  const layouts: Readonly<Record<Layer, (range: LayoutRange) => void>> = {
    ground: layoutTiles,
    tint: layoutTint,
    snow: layoutSnow,
    shoals: layoutCauseways,
    fog: layoutFog,
    names: (range) => names.layout(range, originX, cam.ppt),
    alerts: layoutAlerts,
    towns: layoutMarkers,
    route: layoutPath,
    armies: layoutArmies,
    agents: layoutAgents,
    minimap: layoutMinimap,
  };
  /** How often each layer has been laid out (tests). */
  const laidOut = Object.fromEntries(LAYERS.map((l) => [l, 0])) as Record<Layer, number>;

  function frame(): void {
    const range = layoutRange();
    const key = `${lodFor(cam.ppt)}|${cam.ppt}|${range.left}|${range.right}|${range.top}|${range.bottom}`;
    if (key !== layoutKey) {
      layoutKey = key;
      originX = Math.floor(range.left / map.cols) * map.cols;
      chunks = chunksIn(range);
      redo(...LAYERS);
    }
    for (const l of LAYERS) {
      // (One that is not finished, such as ground still to be painted, asks again for itself.)
      if (!due.delete(l)) continue;
      laidOut[l]++;
      layouts[l](range);
    }
    worldGroup.position.set(
      Math.round(-(viewLeft(cam) - originX) * cam.ppt),
      Math.round(-viewTop(cam) * cam.ppt),
    );
  }

  function screenOf(p: { gx: number; gy: number }): { x: number; y: number } {
    return { x: p.gx + worldGroup.position.x, y: p.gy + worldGroup.position.y };
  }

  /** Review 8a (14 December 2026): the town whose shown name plate is under the pointer. */
  function labelHit(x: number, y: number): string | null {
    for (const { id, ms } of placed) {
      if (!ms.label.visible) continue;
      const s = screenOf({ gx: ms.label.x, gy: ms.label.y });
      const half = ms.width / 2 + 2;
      if (x >= s.x - half && x <= s.x + half && y >= s.y - 1 && y <= s.y + ms.height + 1) return id;
    }
    return null;
  }

  function hitTest(x: number, y: number, radius = HIT_RADIUS_PX): string | null {
    let best: string | null = null;
    let bestD = radius * radius;
    for (const p of placed) {
      const s = screenOf(p);
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = p.id;
      }
    }
    return best;
  }

  // ---- Armies ----
  let armies: readonly ArmyMarker[] = [];
  /** What the map was last told, with those that are only there while they walk. */
  let armiesTold: readonly ArmyMarker[] | null = null;
  let selectedArmy: string | null = null;
  interface ArmySprite {
    flag: Graphics;
    count: BitmapText;
    countText: string;
  }
  const armyPool: ArmySprite[] = [];
  const armyPlaced: { id: string; gx: number; gy: number }[] = [];
  const armyContexts = new Map<string, GraphicsContext>();
  function armyContext(
    color: string,
    isSel: boolean,
    size: number,
    royal = false,
    fleet = false,
  ): GraphicsContext {
    const key = `${color}|${isSel}|${size}|${royal}|${fleet}`;
    let ctx = armyContexts.get(key);
    if (!ctx && fleet) {
      // A fleet: a hull with a mast and a sail in the owner's colour.
      const h = size / 2;
      ctx = new GraphicsContext();
      if (isSel) ctx.rect(-h - 3, -h - 3, size + 6, size + 6).fill({ color: '#ffe9a8' });
      ctx
        .moveTo(-h, h * 0.25)
        .lineTo(h, h * 0.25)
        .lineTo(h * 0.65, h)
        .lineTo(-h * 0.65, h)
        .closePath()
        .fill({ color: '#6b4a2b' })
        .stroke({ color: '#1b1b1b', width: 1.5 })
        .moveTo(0, h * 0.25)
        .lineTo(0, -h)
        .stroke({ color: '#1b1b1b', width: 1.5 })
        .moveTo(0, -h)
        .lineTo(h * 0.8, h * 0.05)
        .lineTo(0, h * 0.05)
        .closePath()
        .fill({ color })
        .stroke({ color: '#1b1b1b', width: 1 });
      armyContexts.set(key, ctx);
    }
    if (!ctx) {
      const h = size / 2;
      ctx = new GraphicsContext();
      if (isSel) ctx.rect(-h - 3, -h - 3, size + 6, size + 6).fill({ color: '#ffe9a8' });
      // A square banner on a short pole.
      ctx
        .rect(-h, -h, size, size)
        .fill({ color })
        .stroke({ color: '#1b1b1b', width: 2 })
        .moveTo(-h, h)
        .lineTo(-h, h + size * 0.45)
        .stroke({ color: '#1b1b1b', width: 2 });
      // A small gold crown above the banner: led by a member of the ruling family.
      if (royal)
        ctx
          .moveTo(-h * 0.7, -h - 2)
          .lineTo(-h * 0.7, -h - 2 - size * 0.4)
          .lineTo(-h * 0.35, -h - 2 - size * 0.2)
          .lineTo(0, -h - 2 - size * 0.45)
          .lineTo(h * 0.35, -h - 2 - size * 0.2)
          .lineTo(h * 0.7, -h - 2 - size * 0.4)
          .lineTo(h * 0.7, -h - 2)
          .closePath()
          .fill({ color: '#e8b923' })
          .stroke({ color: '#1b1b1b', width: 1 });
      armyContexts.set(key, ctx);
    }
    return ctx;
  }
  function newArmySprite(): ArmySprite {
    const as: ArmySprite = {
      flag: new Graphics(),
      count: new BitmapText({ text: '', style: { fontFamily: LABEL_FONT, fontSize: 12 } }),
      countText: '',
    };
    as.count.anchor.set(0.5, 0.5);
    as.flag.visible = false;
    as.count.visible = false;
    armyPool.push(as);
    armyLayer.addChild(as.flag, as.count);
    return as;
  }
  /** Where each army was last told to be. */
  const armyAt = new Map<string, { col: number; row: number }>();
  /** Troops whose walk out of their town has been shown, as long as the game still tells of it. */
  const walkedOut = new Set<string>();
  /** Armies and agents on the way. */
  const glides = new Glides(map.cols);
  const landings = new Landings();
  /** The tiles with a town on them. */
  const townTiles = new Set<number>();
  function layoutArmies(range: LayoutRange): void {
    armyPlaced.length = 0;
    const size = Math.max(12, Math.min(22, Math.round(cam.ppt * 0.9)));
    let n = 0;
    const now = performance.now();
    let gliding = false;
    for (const a of armies) {
      if (landings.waits(a.id, (s) => glides.nears(s.fleet, s, now))) {
        gliding = true;
        continue;
      }
      const g = glides.at(a.id, now);
      if (g) gliding = true;
      else if (a.ghost) continue;
      // Armies standing in a settlement are drawn up-left of its dot so both stay clickable.
      const inTown = !g && townTiles.has(a.row * map.cols + a.col);
      const ox = inTown ? -size * 0.8 : 0;
      const oy = inTown ? -size * 0.8 : -size * 0.3;
      const x = (g ? g.col : a.col) + 0.5;
      const ry = g ? g.row : a.row;
      const first = x + Math.ceil((range.left - x) / map.cols) * map.cols;
      for (let wx = first; wx < range.right; wx += map.cols) {
        const as = armyPool[n] ?? newArmySprite();
        const isSel = a.id === selectedArmy;
        const ctx = armyContext(a.color, isSel, size, a.royal ?? false, a.fleet ?? false);
        if (as.flag.context !== ctx) as.flag.context = ctx;
        const gx = (wx - originX) * cam.ppt + ox;
        const gy = (ry + 0.5) * cam.ppt + oy;
        as.flag.position.set(gx, gy);
        as.flag.alpha = a.spent && !isSel ? 0.6 : 1;
        as.flag.visible = true;
        const text = String(a.units);
        if (as.countText !== text) {
          as.count.text = text;
          as.countText = text;
        }
        as.count.position.set(gx, gy);
        as.count.visible = true;
        if (!a.ghost) armyPlaced.push({ id: a.id, gx, gy });
        n++;
      }
    }
    if (gliding) redo('armies');
    for (let k = n; k < armyPool.length; k++) {
      armyPool[k]!.flag.visible = false;
      armyPool[k]!.count.visible = false;
    }
  }

  // ---- Agents ----
  let agents: readonly AgentMarker[] = [];
  let agentsTold: readonly AgentMarker[] | null = null;
  let selectedAgent: string | null = null;
  /** Where each agent was last drawn (they glide along their route like armies). */
  const agentAt = new Map<string, { col: number; row: number }>();
  const agentPlaced: { id: string; gx: number; gy: number }[] = [];
  const agentPool: Graphics[] = [];
  const agentContexts = new Map<string, GraphicsContext>();
  function agentContext(color: string, isSel: boolean, size: number): GraphicsContext {
    const key = `${color}|${isSel}|${size}`;
    let ctx = agentContexts.get(key);
    if (!ctx) {
      const h = size / 2;
      ctx = new GraphicsContext();
      if (isSel) ctx.circle(0, 0, h + 4).fill({ color: '#ffe9a8' });
      // A small diamond: easy to tell apart from army banners and city dots.
      ctx
        .moveTo(0, -h)
        .lineTo(h, 0)
        .lineTo(0, h)
        .lineTo(-h, 0)
        .closePath()
        .fill({ color })
        .stroke({ color: '#fdf8ec', width: 1.5 });
      agentContexts.set(key, ctx);
    }
    return ctx;
  }
  function layoutAgents(range: LayoutRange): void {
    agentPlaced.length = 0;
    const size = Math.max(8, Math.min(14, Math.round(cam.ppt * 0.6)));
    let n = 0;
    const now = performance.now();
    for (const a of agents) {
      const g = glides.at(a.id, now);
      if (g) redo('agents');
      const at = g ?? a;
      const x = at.col + 0.5;
      const first = x + Math.ceil((range.left - x) / map.cols) * map.cols;
      for (let wx = first; wx < range.right; wx += map.cols) {
        let mark = agentPool[n];
        if (!mark) {
          mark = new Graphics();
          agentPool.push(mark);
          agentLayer.addChild(mark);
        }
        const ctx = agentContext(a.color, a.id === selectedAgent, size);
        if (mark.context !== ctx) mark.context = ctx;
        const gx = (wx - originX) * cam.ppt + size * 0.7;
        const gy = (at.row + 0.5) * cam.ppt + size * 0.7;
        mark.position.set(gx, gy);
        mark.alpha = a.spent && a.id !== selectedAgent ? 0.6 : 1;
        mark.visible = true;
        agentPlaced.push({ id: a.id, gx, gy });
        n++;
      }
    }
    for (let k = n; k < agentPool.length; k++) agentPool[k]!.visible = false;
  }
  function agentHit(x: number, y: number): string | null {
    let best: string | null = null;
    let bestD = 10 * 10;
    for (const p of agentPlaced) {
      const s = screenOf(p);
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = p.id;
      }
    }
    return best;
  }

  // ---- Fog of war: one texel per tile, darkened where out of sight ----
  /** What the map was last told is in sight. */
  let fogNow: Uint8Array | null | undefined;
  let fogTexture: Texture | null = null;
  const fogSprites: Sprite[] = [];
  function layoutFog(range: LayoutRange): void {
    let n = 0;
    if (fogTexture) {
      const firstK = Math.floor(range.left / map.cols);
      for (let k = firstK; k * map.cols < range.right; k++) {
        let sp = fogSprites[n];
        if (!sp) {
          sp = new Sprite();
          fogSprites.push(sp);
          fogLayer.addChild(sp);
        }
        sp.texture = fogTexture;
        sp.position.set((k * map.cols - originX) * cam.ppt, 0);
        sp.scale.set(cam.ppt);
        sp.visible = true;
        n++;
      }
    }
    for (let k = n; k < fogSprites.length; k++) fogSprites[k]!.visible = false;
    const firstCopy = Math.floor(range.left / map.cols);
    chart.layout(firstCopy, Math.ceil(range.right / map.cols) - firstCopy, originX, cam.ppt);
  }

  // ---- Land bridges (Phase 17a, M5) ----
  let causeways: readonly (readonly [number, number, number, number])[] = [];
  function layoutCauseways(range: LayoutRange): void {
    causewayLayer.clear();
    if (causeways.length === 0) return;
    const w = Math.max(2, cam.ppt * 0.45);
    const kFirst = Math.ceil((range.left - map.cols - 1) / map.cols);
    for (let k = kFirst; k * map.cols < range.right; k++) {
      const shift = k * map.cols - originX;
      for (const [x1, y1, x2, y2] of causeways) {
        const a = { x: (x1 + shift) * cam.ppt, y: y1 * cam.ppt };
        const b = { x: (x2 + shift) * cam.ppt, y: y2 * cam.ppt };
        // Adam's Bridge as it looks from above: pale shallows with a broken chain of low sand
        // shoals, not a built causeway. Sizes and offsets vary by a fixed hash (display only).
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const angle = Math.atan2(dy, dx);
        const seed = Math.abs(Math.round(x1 * 73 + y1 * 151 + x2 * 37 + y2 * 89));
        const at = (t: number, off: number) => ({
          x: a.x + dx * t + nx * off,
          y: a.y + dy * t + ny * off,
        });
        // Pale shallows: overlapping faint patches, so the edge fades into the sea.
        for (let i = 0; i < 7; i++) {
          const c = at((i + 0.5) / 7, (shoalHash(seed, i + 51) - 0.5) * w * 0.25);
          const rx = (len / 7) * (1.6 + 0.6 * shoalHash(seed, i + 71));
          const ry = w * (0.85 + 0.3 * shoalHash(seed, i + 61));
          causewayLayer
            .poly(ellipsePoints(c.x, c.y, rx, ry, Math.cos(angle), Math.sin(angle)))
            .fill({ color: '#a8cdb8', alpha: 0.14 });
        }
        // Long, thin sand bars with gaps between them, as on the real Adam's Bridge.
        for (let i = 0; i < 7; i++) {
          const c = at(
            (i + 0.25 + 0.5 * shoalHash(seed, i)) / 7,
            (shoalHash(seed, i + 11) - 0.5) * w * 0.3,
          );
          const rx = (len / 7) * (0.35 + 0.55 * shoalHash(seed, i + 23));
          const ry = w * (0.08 + 0.1 * shoalHash(seed, i + 37));
          const turn = angle + (shoalHash(seed, i + 43) - 0.5) * 0.5;
          const cos = Math.cos(turn);
          const sin = Math.sin(turn);
          // Wet sand rim, then the dry crest of the bar.
          causewayLayer
            .poly(ellipsePoints(c.x, c.y, rx * 1.2, ry * 1.5, cos, sin))
            .fill({ color: '#bfae84', alpha: 0.85 });
          causewayLayer.poly(ellipsePoints(c.x, c.y, rx, ry, cos, sin)).fill({ color: '#eadcb4' });
        }
      }
    }
  }

  /** A fixed pseudo-random number in [0, 1) for shoal shapes (display only). */
  function shoalHash(seed: number, i: number): number {
    return ((((seed * 9301 + i * 49297 + 233) % 233280) + 233280) % 233280) / 233280;
  }

  /** The corners of a rotated ellipse, as a flat list of points. */
  function ellipsePoints(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    cos: number,
    sin: number,
  ): number[] {
    const pts: number[] = [];
    for (let k = 0; k < 14; k++) {
      const u = (k / 14) * Math.PI * 2;
      const ex = Math.cos(u) * rx;
      const ey = Math.sin(u) * ry;
      pts.push(cx + ex * cos - ey * sin, cy + ex * sin + ey * cos);
    }
    return pts;
  }

  // ---- Path preview ----
  let path: PathPreview | null = null;
  /** Phase 17c-2 (J4): waters beyond the realm's ships. */
  const DANGER = '#d33b2c';
  function layoutPath(range: LayoutRange): void {
    pathLayer.clear();
    if (!path || path.tiles.length === 0) return;
    // Unwrap across the date line so consecutive steps stay next to each other.
    const xs: number[] = [];
    let prev = path.tiles[0]!.col;
    for (const t of path.tiles) {
      let c = t.col;
      while (c - prev > map.cols / 2) c -= map.cols;
      while (prev - c > map.cols / 2) c += map.cols;
      xs.push(c);
      prev = c;
    }
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const r = Math.max(2, Math.min(5, cam.ppt * 0.22));
    const kFirst = Math.ceil((range.left - maxX - 1) / map.cols);
    for (let k = kFirst; minX + k * map.cols < range.right; k++) {
      const shift = k * map.cols - originX;
      // A trail joining the steps, coloured by turn, under the dots.
      for (let i = 1; i < path.tiles.length; i++) {
        const turn = path.turns?.[i] ?? (i < path.reachable ? 1 : 2);
        const deadly = path.dangerFrom !== undefined && i >= path.dangerFrom;
        pathLayer
          .moveTo((xs[i - 1]! + 0.5 + shift) * cam.ppt, (path.tiles[i - 1]!.row + 0.5) * cam.ppt)
          .lineTo((xs[i]! + 0.5 + shift) * cam.ppt, (path.tiles[i]!.row + 0.5) * cam.ppt)
          .stroke({
            color: deadly ? DANGER : TURN_COLORS[(turn - 1) % TURN_COLORS.length]!,
            width: Math.max(2, r * 0.8),
            alpha: 0.85,
          });
      }
      path.tiles.forEach((t, i) => {
        const gx = (xs[i]! + 0.5 + shift) * cam.ppt;
        const gy = (t.row + 0.5) * cam.ppt;
        const last = i === path!.tiles.length - 1;
        if (last && path!.attack) {
          const s = r * 1.6;
          pathLayer
            .moveTo(gx - s, gy - s)
            .lineTo(gx + s, gy + s)
            .moveTo(gx + s, gy - s)
            .lineTo(gx - s, gy + s)
            .stroke({ color: '#d33b2c', width: 3 });
        } else {
          // Each turn of the march has its own colour; the stop at the end of a turn is drawn larger.
          const turn = path!.turns?.[i] ?? (i < path!.reachable ? 1 : 2);
          const endOfTurn = last || (path!.turns?.[i + 1] ?? turn) !== turn;
          const deadly = path!.dangerFrom !== undefined && i >= path!.dangerFrom;
          pathLayer
            .circle(gx, gy, endOfTurn ? r * 1.5 : r)
            .fill({ color: deadly ? DANGER : TURN_COLORS[(turn - 1) % TURN_COLORS.length]! })
            .stroke({ color: '#1b1b1b', width: endOfTurn ? 2 : 1.2 });
        }
      });
    }
  }

  function tileAt(x: number, y: number): { col: number; row: number } | null {
    const row = Math.floor(viewTop(cam) + y / cam.ppt);
    if (row < 0 || row >= map.rows) return null;
    const col = ((Math.floor(viewLeft(cam) + x / cam.ppt) % map.cols) + map.cols) % map.cols;
    return { col, row };
  }

  function armyHit(x: number, y: number): string | null {
    let best: string | null = null;
    let bestD = HIT_RADIUS_PX * HIT_RADIUS_PX;
    for (const p of armyPlaced) {
      const s = screenOf(p);
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = p.id;
      }
    }
    return best;
  }

  // ---- Minimap ----
  let minimap: HTMLCanvasElement | null = null;
  let minimapBase: HTMLCanvasElement | null = null;
  /** Phase 17c-3: never-known land, blank on the minimap. */
  let minimapUnknown: HTMLCanvasElement | null = null;
  /** All of it as one image, but for the frame of the view; null: to be mixed anew. */
  let minimapGround: HTMLCanvasElement | null = null;
  function remixMinimap(): void {
    minimapGround = null;
    redo('minimap');
  }
  function layoutMinimap(): void {
    if (!minimap || !minimapBase) return;
    minimapGround ??= mixMinimap(minimapBase, minimapSnow, minimapUnknown);
    drawMinimapView(minimap, minimapGround, cam, world);
  }
  let minimapDrag = false;
  const minimapMove = (e: PointerEvent) => {
    if (!minimap || (!minimapDrag && e.type === 'pointermove')) return;
    const t = minimapToTile(minimap, e.offsetX, e.offsetY, world);
    cam = clampCamera({ ...cam, cx: t.x, cy: t.y }, world);
    cameraMoved = true;
  };
  const minimapDown = (e: PointerEvent) => {
    minimapDrag = true;
    minimap?.setPointerCapture(e.pointerId);
    minimapMove(e);
  };
  const minimapUp = () => {
    minimapDrag = false;
  };

  // ---- Input ----
  const canvas = app.canvas;
  let dragging = false;
  let dragMoved = 0;
  let last = { x: 0, y: 0 };
  const local = (e: PointerEvent | WheelEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: PointerEvent) => {
    dragging = true;
    dragMoved = 0;
    last = local(e);
    canvas.setPointerCapture(e.pointerId);
    canvas.focus();
  };
  function pointerAt(p: { x: number; y: number }): void {
    if (dragging) {
      dragMoved += Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
      cam = panBy(cam, p.x - last.x, p.y - last.y, world);
      last = p;
      cameraMoved = true;
    } else {
      const t = tileAt(p.x, p.y);
      const click = clickAt(p.x, p.y, 2);
      canvas.style.cursor = click && click.kind !== 'tile' ? 'pointer' : 'grab';
      if (opts.onHover) {
        const hover = t && click ? { ...t, click } : null;
        const k = hover ? JSON.stringify(hover) : '';
        if (k !== hoverKey) {
          hoverKey = k;
          opts.onHover(hover);
        }
      }
    }
  }
  const onMove = (e: PointerEvent) => {
    const p = local(e);
    resting = p;
    pointerAt(p);
  };
  let hoverKey = '';
  /** Where the pointer is on the map: the map may move, or armies come, under it while it rests. */
  let resting: { x: number; y: number } | null = null;
  const onLeave = () => {
    resting = null;
    if (hoverKey !== '' && opts.onHover) opts.onHover(null);
    hoverKey = '';
  };
  const onContext = (e: MouseEvent) => e.preventDefault();
  /** What a click at this place of the picture is: an agent, an army, a town or a plain square. */
  function clickAt(x: number, y: number, button: number): MapClick | null {
    const t = tileAt(x, y);
    // A click right on a city dot always means the city, even with an army standing in it.
    const dot = hitTest(x, y, 7);
    const plate = dot ? null : labelHit(x, y);
    const onDot = dot ?? plate;
    const agent = onDot ? null : agentHit(x, y);
    const army = onDot || agent ? null : armyHit(x, y);
    const town = onDot ?? (agent || army ? null : hitTest(x, y));
    const target = agent
      ? agents.find((a) => a.id === agent)
      : army
        ? armies.find((a) => a.id === army)
        : town
          ? markers.find((m) => m.id === town)
          : null;
    const at = target ? { col: target.col, row: target.row } : t;
    if (!at) return null;
    return {
      kind: agent ? 'agent' : army ? 'army' : town ? 'settlement' : 'tile',
      id: agent ?? army ?? town,
      col: at.col,
      row: at.row,
      button,
      ...(plate && t ? { under: { col: t.col, row: t.row } } : {}),
    };
  }
  const onUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (dragMoved < 5) {
      const p = local(e);
      if (opts.onClick) {
        const click = clickAt(p.x, p.y, e.button);
        if (click) opts.onClick(click);
      } else if (e.button === 0) opts.onSelect?.(hitTest(p.x, p.y) ?? labelHit(p.x, p.y));
    }
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = local(e);
    cam = zoomAt(cam, Math.exp(-e.deltaY * 0.0015), p.x, p.y, world);
    cameraMoved = true;
  };
  const keys = new HeldKeys();
  const typing = () => {
    const el = document.activeElement;
    return (
      el instanceof HTMLInputElement ||
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLSelectElement
    );
  };
  const cameraKey = opts.cameraKey ?? defaultCameraKey;
  const onKeyDown = (e: KeyboardEvent) => {
    if (typing() || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = cameraKey(e);
    if (k === 'panUp' || k === 'panDown' || k === 'panLeft' || k === 'panRight') {
      keys.down(e, k);
      e.preventDefault();
    } else if (k === 'zoomIn') {
      cam = zoomAt(cam, 1.25, cam.screenW / 2, cam.screenH / 2, world);
      cameraMoved = true;
    } else if (k === 'zoomOut') {
      cam = zoomAt(cam, 0.8, cam.screenW / 2, cam.screenH / 2, world);
      cameraMoved = true;
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.up(e);
  const onBlur = () => keys.clear();
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('contextmenu', onContext);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  let scrollPct = 100;
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  const resizeObserver = new ResizeObserver(() => {
    cam = clampCamera({ ...cam, screenW: host.clientWidth, screenH: host.clientHeight }, world);
    cameraMoved = true;
  });
  resizeObserver.observe(host);

  // ---- Frame loop and statistics (whole window since the last reset) ----
  let warmPending = true;
  /** Since when nothing on the map has changed, and the browser's number for the call it owes. */
  let stillSince = performance.now();
  let warming = 0;
  /**
   * Speed pass 5: a piece of ground around the view, once the map has come to rest and the browser
   * has time to spare. It used to be one in every picture in which nothing changed, also in the
   * seconds in which a game is opened.
   */
  function warmUp(now: number): void {
    if (!warmPending || warming || now - stillSince < DRAW_ON_MS) return;
    const paint = () => {
      warming = 0;
      // (The map has moved on meanwhile: later.)
      if (!cameraMoved && !due.size) warmPending = warmOne();
    };
    if ('requestIdleCallback' in window) warming = window.requestIdleCallback(paint);
    else paint();
  }
  let frameCount = 0;
  let frameTotalMs = 0;
  let worstFrameMs = 0;
  let lastFrame = performance.now();
  let drawUntil = 0;
  let lastDraw = 0;
  /** Draws the next pictures: something on the map has changed. */
  const wake = (): void => {
    drawUntil = performance.now() + DRAW_ON_MS;
  };
  /** The map is to be drawn sharper or less sharp: in the next picture, for it empties the canvas. */
  let sharpnessDue = false;
  app.ticker.add((ticker) => {
    const now = performance.now();
    const dt = now - lastFrame;
    lastFrame = now;
    frameCount++;
    frameTotalMs += dt;
    if (dt > worstFrameMs) worstFrameMs = dt;
    if (keys.size) {
      const step = (PAN_SPEED_PX * scrollPct * ticker.deltaMS) / 100000;
      let dx = 0;
      let dy = 0;
      if (keys.has('panLeft')) dx += step;
      if (keys.has('panRight')) dx -= step;
      if (keys.has('panUp')) dy += step;
      if (keys.has('panDown')) dy -= step;
      cam = panBy(cam, dx, dy, world);
      cameraMoved = true;
    }
    stepSnowFade(now);
    if (sharpnessDue) {
      sharpnessDue = false;
      wake();
      app.renderer.resize(
        host.clientWidth,
        host.clientHeight,
        sharpness(plain, window.devicePixelRatio),
      );
    }
    if (cameraMoved) redo('minimap');
    if (due.size) {
      wake();
      const under = cameraMoved || due.has('armies') || due.has('agents');
      frame();
      if (under && resting && !dragging) pointerAt(resting);
      cameraMoved = false;
      warmPending = true;
      stillSince = now;
    } else warmUp(now);
    animateAlerts(now);
    // Speed pass 4: a still map is not drawn again and again (less heat, and more of a weak
    // processor for the computer realms); the marks of sieges, riots and captures keep moving.
    if (
      snowFadeStart >= 0 ||
      (alertsActive && alertPool.some((a) => a.g.visible && a.kind !== 'content'))
    )
      wake();
    if (now < drawUntil || now - lastDraw >= DRAW_STILL_MS) {
      lastDraw = now;
      app.render();
      settling.drawn(!due.has('ground') && !due.has('tint'));
    }
  });

  const view: MapView = {
    setMarkers(list) {
      const now = performance.now();
      // (A town may fall twice with no other news between: then its flash has another colour.)
      const last = new Map(markers.map((m) => [m.id, m.flash]));
      for (const m of list) if (m.flash && m.flash !== last.get(m.id)) flashStart.set(m.id, now);
      for (const id of [...flashStart.keys()])
        if (!list.some((m) => m.id === id && m.flash)) flashStart.delete(id);
      markers = list;
      townTiles.clear();
      for (const m of list) townTiles.add(m.row * map.cols + m.col);
      growMarkers(1);
      // (Armies stand beside a town, not on it.)
      redo('towns', 'alerts', 'armies');
    },
    setSelected(id) {
      if (id === selected) return;
      selected = id;
      redo('towns');
    },
    setArmies(list) {
      if (armiesTold && sameData(armiesTold, list)) return;
      const first = armiesTold === null;
      armiesTold = list;
      // Phase 17a (M3): armies glide along the route they walked (and merged armies walk to the
      // army they joined, then vanish), instead of jumping to their new tile.
      // (Owner request, 30 December 2026: troops new from a garrison walk from their town, once.)
      const now = performance.now();
      const leaving = new Set(list.filter((a) => a.setOut).map((a) => a.id));
      for (const id of [...walkedOut]) if (!leaving.has(id)) walkedOut.delete(id);
      const told = new Set<string>();
      for (const a of list) {
        const leaves = a.setOut && !first && !walkedOut.has(a.id);
        if (a.setOut) walkedOut.add(a.id);
        glides.start(a.id, leaves ? a.trail?.[0] : armyAt.get(a.id), a.trail, now);
        told.add(a.id);
      }
      landings.told(list, first, (s) => glides.nears(s.fleet, s, now));
      for (const a of list) if (!a.ghost) armyAt.set(a.id, { col: a.col, row: a.row });
      // A ghost is shown only while it walks; but to the end of its way, whatever is ordered meanwhile.
      const before = armies.filter((a) => a.ghost && !told.has(a.id));
      armies = [...list, ...before].filter((a) => !a.ghost || glides.on(a.id, now));
      redo('armies');
    },
    forgetWalks() {
      glides.clear();
      walkedOut.clear();
      landings.forget();
      armies = armies.filter((a) => !a.ghost);
      // (The next list is the first of its game: whoever is in it is already there.)
      armiesTold = agentsTold = null;
      redo('armies');
      redo('agents');
    },
    setSelectedArmy(id) {
      if (id === selectedArmy) return;
      selectedArmy = id;
      redo('armies');
    },
    setPathPreview(p) {
      if (sameData(p, path)) return;
      path = p;
      redo('route');
    },
    debugPath: () => path?.tiles.length ?? 0,
    debugLayouts: () => laidOut,
    debugNames: () => names.placed(),
    setAgents(list) {
      if (agentsTold && sameData(agentsTold, list)) return;
      agentsTold = list;
      const keep = new Set(list.map((a) => a.id));
      for (const id of [...agentAt.keys()])
        if (!keep.has(id)) {
          agentAt.delete(id);
          glides.drop(id);
        }
      const now = performance.now();
      for (const a of list) {
        glides.start(a.id, agentAt.get(a.id), a.trail, now);
        agentAt.set(a.id, { col: a.col, row: a.row });
      }
      agents = list;
      redo('agents');
    },
    setSelectedAgent(id) {
      if (id === selectedAgent) return;
      selectedAgent = id;
      redo('agents');
    },
    setFog(vis) {
      // Speed pass 4: most orders change nothing in sight, and nearly none what is known at all.
      const before = fogNow;
      if (before !== undefined && (before && vis ? sameBytes(before, vis) : before === vis)) return;
      fogNow = vis;
      fogTexture?.destroy(true);
      fogTexture = null;
      if (!before || !vis || !sameUnknown(before, vis)) {
        minimapUnknown = paintUnknown(vis, map.cols, map.rows);
        remixMinimap();
        chart.setFog(vis);
        names.setSight(vis);
      }
      if (vis && vis.length === map.cols * map.rows) {
        const c = document.createElement('canvas');
        c.width = map.cols;
        c.height = map.rows;
        const ctx = c.getContext('2d')!;
        const img = ctx.createImageData(map.cols, map.rows);
        // Out of sight: darkened. Never known: the chart layer covers it (and its smooth edge may
        // leave a sliver of a never-known tile showing, darkened like the rest). A browser without
        // WebGL cannot draw that layer: there it is blank parchment, as on the small map.
        const charted = !!(app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl;
        for (let i = 0; i < vis.length; i++)
          if (vis[i] === 2 && !charted) img.data.set([...UNCHARTED_RGB, 255], i * 4);
          else if (vis[i] !== 1) img.data[i * 4 + 3] = 95;
        ctx.putImageData(img, 0, 0);
        fogTexture = Texture.from(c);
        fogTexture.source.scaleMode = 'nearest';
      }
      redo('fog');
    },
    screenPositionOfAgent(id) {
      for (const p of agentPlaced) {
        if (p.id !== id) continue;
        const s = screenOf(p);
        if (s.x >= 0 && s.x <= cam.screenW && s.y >= 0 && s.y <= cam.screenH) return s;
      }
      return null;
    },
    setScrollSpeed(pct) {
      scrollPct = Math.max(10, Math.min(400, pct));
    },
    setPolitical(colors, patterns) {
      // Faint snow over the political view so owner colours stay readable.
      snowGroup.alpha = colors ? POLITICAL_SNOW_ALPHA : 1;
      // (Speed pass 5: the same colours again, as after every order with the faith map open.)
      if (tints.tell(colors ? packTint(colors, patterns) : null)) redo('tint');
    },
    setRealms(realms) {
      regionRealms = [...realms];
      lightRealm();
    },
    setLitRealm(realm) {
      if (realm === litRealm) return;
      litRealm = realm;
      lightRealm();
    },
    debugLit: () => (litRealm !== null && regionRealms.includes(litRealm) ? litRealm : null),
    setNames(realms, places) {
      names.set(realms, places);
    },
    setNamesShown(on) {
      names.setOn(on);
    },
    setGraphics(level) {
      const gl = (app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl;
      const next = drawnPlainly(level, () => !gl || softwareDrawn(gl));
      if (next === plain) return;
      plain = next;
      sharpnessDue = true;
    },
    setCauseways(list) {
      if (sameData(list, causeways)) return;
      causeways = list;
      redo('shoals');
    },
    refreshRivers(changed) {
      const keys = new Set<number>();
      for (const t of changed)
        keys.add(
          Math.floor(Math.floor(t / map.cols) / CHUNK) * 4096 + Math.floor((t % map.cols) / CHUNK),
        );
      for (const k of [...keys].sort((a, b) => a - b)) {
        const wx = k % 4096;
        const cy = Math.floor(k / 4096);
        for (const lod of ['far', 'mid', 'near'] as const) {
          const key = keyOf(wx, cy, lod);
          const old = textures.get(key);
          if (!old) continue;
          textures.delete(key);
          const order = lruOrder[lod];
          const i = order.indexOf(key);
          if (i >= 0) order.splice(i, 1);
          retired.push(old);
        }
        create(wx, cy, 'far');
      }
      redo('ground');
    },
    setSnow(levels) {
      if (snowKey(levels) === snowKey(snowState[snowCurrent])) return;
      snowCurrent = snowCurrent === 0 ? 1 : 0;
      snowState[snowCurrent] = levels;
      snowLayers[snowCurrent].alpha = 0;
      snowFadeStart = performance.now();
      updateMinimapSnow();
      redo('snow');
    },
    centerOn(col, row, ppt) {
      cam = clampCamera({ ...cam, cx: col + 0.5, cy: row + 0.5, ppt: ppt ?? cam.ppt }, world);
      cameraMoved = true;
    },
    flyTo(stops, o = {}) {
      // The flat map has no flights: it shows the stop the flight would settle on.
      const s = o.loop ? stops[0] : stops[stops.length - 1];
      if (!s) return;
      cam = clampCamera({ ...cam, cx: s.col + 0.5, cy: s.row + 0.5, ppt: s.ppt }, world);
      cameraMoved = true;
    },
    settled(covered) {
      if (covered && snowFadeStart >= 0)
        snowFadeStart = Math.max(0, performance.now() - SNOW_FADE_MS);
      wake();
      return settling.wait(covered);
    },
    attachMinimap(c) {
      if (c === minimap) return;
      if (minimap) {
        minimap.removeEventListener('pointerdown', minimapDown);
        minimap.removeEventListener('pointermove', minimapMove);
        minimap.removeEventListener('pointerup', minimapUp);
      }
      minimap = c;
      // The world image is made once and kept, however often the canvas is re-attached (speed pass
      // 5: from the pieces of the far level, which are painted already).
      if (c && !minimapBase)
        minimapBase = drawMinimapBase(
          map,
          (wx, cy) => cached(wx, cy, 'far')!.source.resource as HTMLCanvasElement,
        );
      if (c) {
        c.addEventListener('pointerdown', minimapDown);
        c.addEventListener('pointermove', minimapMove);
        c.addEventListener('pointerup', minimapUp);
      }
      redo('minimap');
    },
    getStats() {
      return {
        avgFps: frameTotalMs > 0 ? Math.round((frameCount * 1000) / frameTotalMs) : 0,
        worstFrameMs: Math.round(worstFrameMs),
        frames: frameCount,
      };
    },
    resetStats() {
      frameCount = 0;
      frameTotalMs = 0;
      worstFrameMs = 0;
      lastFrame = performance.now();
    },
    screenPositionOf(id) {
      for (const p of placed) {
        if (p.id !== id) continue;
        const s = screenOf(p);
        if (s.x >= 0 && s.x <= cam.screenW && s.y >= 0 && s.y <= cam.screenH) return s;
      }
      return null;
    },
    screenPositionOfArmy(id) {
      for (const p of armyPlaced) {
        if (p.id !== id) continue;
        const s = screenOf(p);
        if (s.x >= 0 && s.x <= cam.screenW && s.y >= 0 && s.y <= cam.screenH) return s;
      }
      return null;
    },
    alerts() {
      const now = performance.now();
      return {
        siege: markers.filter((m) => m.besieged).map((m) => m.id),
        content: markers.filter((m) => !m.besieged && m.mood === 'content').map((m) => m.id),
        riot: markers.filter((m) => !m.besieged && m.mood === 'riot').map((m) => m.id),
        flash: markers
          .filter((m) => m.flash && now - (flashStart.get(m.id) ?? now) < FLASH_MS)
          .map((m) => m.id),
      };
    },
    screenPositionOfTile(col, row) {
      let x = (col + 0.5 - viewLeft(cam)) * cam.ppt;
      const span = map.cols * cam.ppt;
      while (x < 0) x += span;
      while (x > span) x -= span;
      return { x, y: (row + 0.5 - viewTop(cam)) * cam.ppt };
    },
    getCamera() {
      return cam;
    },
    destroy() {
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      // (The small map stays on the page, and would hold on to this one for good.)
      view.attachMinimap(null);
      if (warming) window.cancelIdleCallback(warming);
      chart.destroy();
      names.destroy();
      app.destroy(true, { children: true });
      for (const t of textures.values()) t.destroy(true);
      for (const c of dotContexts.values()) c.destroy();
      for (const c of armyContexts.values()) c.destroy();
      for (const c of agentContexts.values()) c.destroy();
      for (const c of alertContexts.values()) c.destroy();
      fogTexture?.destroy(true);
      for (const t of snowTextures.values()) t?.destroy(true);
      tints.clear();
      lights.clear();
    },
  };
  return view;
}
