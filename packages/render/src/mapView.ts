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
} from './camera.ts';
import { paintChunk } from './chunkPainter.ts';
import { drawMinimapBase, drawMinimapView, minimapToTile, paintUnknown } from './minimap.ts';
import { createChartLayer } from './chartLayer.ts';
import {
  NO_SNOW_LEVELS,
  paintPoliticalChunk,
  paintSnowChunk,
  paintSnowWorld,
  snowKey,
  type PoliticalPatterns,
  type SnowLevels,
} from './snow.ts';
import { patternInk } from './patterns.ts';
import { defaultCameraKey, type CameraKey } from './cameraKeys.ts';
import { pacer } from './pause.ts';
import { sameBytes, sameUnknown } from './same.ts';
import { Settling } from './settling.ts';
import type {
  AgentMarker,
  ArmyMarker,
  FrameStats,
  MapClick,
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
  /** The tile under the pointer changed (null when the pointer leaves the map). */
  onHover?:
    | ((tile: { col: number; row: number; town?: { col: number; row: number } } | null) => void)
    | undefined;
  /** Initial camera centre in tiles. */
  start?: { col: number; row: number; ppt: number } | undefined;
  /** Frame-rate cap; used by measurements to emulate a 60 Hz display. 0 = the display's own rate. */
  maxFps?: number | undefined;
  /**
   * Phase 12b: the camera action a key press stands for (the player's key map). Without it the
   * keys are WASD and the arrows, + and −, [ and ], Page Up and Page Down.
   */
  cameraKey?: ((e: KeyboardEvent) => CameraKey | null) | undefined;
  /** 3D map: the graphics level to begin with (as `setGraphics`). */
  graphics?: 'auto' | 'high' | 'medium' | 'low' | undefined;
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
  setSelectedArmy(id: string | null): void;
  /** Draws a planned route, or clears it with null. */
  setPathPreview(path: PathPreview | null): void;
  /** Tests: how much of a route preview is drawn (0 = none). */
  debugPath?(): number;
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
   * region index (patterns.ts; null = plain) drawn over the tint.
   */
  setPolitical(
    regionColors: readonly (string | null)[] | null,
    regionPatterns?: readonly (number | null)[] | null,
  ): void;
  /** Keyboard pan speed in percent of normal (Phase 8 settings). */
  setScrollSpeed(pct: number): void;
  /** 3D map (graphics pass): the graphics level; the 2D map ignores it. */
  setGraphics?(level: 'auto' | 'high' | 'medium' | 'low'): void;
  /** Phase 10b: trade routes (3D map only; the 2D map ignores them). */
  setTradeRoutes?(routes: readonly TradeRouteView[] | null): void;
  /** 3D map (Phase 10c): owner colour per region, for realm borders drawn at all times. */
  setRealmColors?(regionColors: readonly (string | null)[]): void;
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
/** Texture cache caps per level (about 50 MB of mid and 64 MB of near textures). */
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
 * How the drawing works: everything on the map lives in one PixiJS render
 * group whose position is the camera. Panning only moves that group (applied
 * on the GPU), so chunk sprites and markers are laid out again only when the
 * zoom changes or the view crosses into a new chunk.
 */
export async function createMapView(host: HTMLElement, opts: MapViewOptions): Promise<MapView> {
  const { map } = opts;
  const world = { cols: map.cols, rows: map.rows };
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: '#10243f',
    antialias: true,
    preference: 'webgl',
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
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
  const tiles = new Container();
  const markerLayer = new Container();
  // Two snow layers so a season change can cross-fade from the old snow to the new.
  const snowLayers = [new Container(), new Container()] as const;
  const politicalLayer = new Container();
  // Both snow layers sit in one group so the political view can make snow faint.
  const snowGroup = new Container();
  snowGroup.addChild(snowLayers[0], snowLayers[1]);
  const pathLayer = new Graphics();
  const causewayLayer = new Graphics();
  const armyLayer = new Container();
  const agentLayer = new Container();
  const fogLayer = new Container();
  /** Owner request (6 December 2026): never-known ground as an old chart (chartLayer.ts). */
  const chart = createChartLayer(map.cols, map.rows);
  /** Sieges and fresh captures, drawn over the city dots and animated (owner request, Phase 7). */
  const alertLayer = new Container();
  worldGroup.addChild(
    tiles,
    politicalLayer,
    snowGroup,
    causewayLayer,
    fogLayer,
    chart.container,
    alertLayer,
    markerLayer,
    pathLayer,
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
  let layoutDirty = true;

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
      // Evict least-recently-used textures, but never one that is on screen.
      for (let i = 0; order.length > CACHE_LIMIT[lod] && i < order.length;) {
        const old = order[i]!;
        const oldTex = textures.get(old);
        if (oldTex && inUse.has(oldTex)) {
          i++;
          continue;
        }
        order.splice(i, 1);
        oldTex?.destroy(true);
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
    app.destroy(true, { children: true });
    throw e;
  }
  const settling = new Settling();

  /**
   * Quiet-frame warm-up: builds the missing mid-detail chunk nearest the view
   * (within about two screens), so pans rarely wait. Returns false when nothing
   * nearby is missing.
   */
  function warmOne(): boolean {
    if (lruOrder.mid.length >= CACHE_LIMIT.mid - 8) return false;
    const cx = cam.cx / CHUNK;
    const cyc = cam.cy / CHUNK;
    const reach = (cam.screenW / cam.ppt / CHUNK) * 1.5 + 1;
    let best: { wx: number; cy: number; d: number } | null = null;
    for (let cy = 0; cy < chunkRows; cy++) {
      for (let wx = 0; wx < chunkCols; wx++) {
        if (textures.has(keyOf(wx, cy, 'mid'))) continue;
        const dxRaw = Math.abs(wx + 0.5 - cx);
        const dx = Math.min(dxRaw, chunkCols - dxRaw);
        const d = Math.max(dx, Math.abs(cy + 0.5 - cyc));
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
  let texturesPending = false;
  const spritePool: Sprite[] = [];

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

  function layoutTiles(range: LayoutRange): void {
    const lod = lodFor(cam.ppt);
    let budget = settling.covered ? COVERED_TEXTURES_PER_FRAME : MAX_NEW_TEXTURES_PER_FRAME;
    texturesPending = false;
    const wide: Camera = {
      ...cam,
      cx: (range.left + range.right) / 2,
      cy: (range.top + range.bottom) / 2,
      screenW: (range.right - range.left) * cam.ppt,
      screenH: (range.bottom - range.top) * cam.ppt - 1,
    };
    const chunks = visibleChunks(wide, world);
    inUse.clear();
    chunks.forEach((ch, n) => {
      let tex = cached(ch.wx, ch.cy, lod);
      if (!tex && budget > 0) {
        tex = create(ch.wx, ch.cy, lod);
        budget--;
      }
      if (!tex) {
        texturesPending = true;
        tex = cached(ch.wx, ch.cy, 'mid') ?? cached(ch.wx, ch.cy, 'far')!;
      }
      let sprite = spritePool[n];
      if (!sprite) {
        sprite = new Sprite();
        spritePool.push(sprite);
        tiles.addChild(sprite);
      }
      sprite.visible = true;
      sprite.texture = tex;
      inUse.add(tex);
      const x0 = Math.round((ch.x - originX) * cam.ppt);
      const y0 = Math.round(ch.cy * CHUNK * cam.ppt);
      const rowsInChunk = Math.min(CHUNK, map.rows - ch.cy * CHUNK);
      sprite.position.set(x0, y0);
      sprite.width = Math.round((ch.x + ch.width - originX) * cam.ppt) - x0;
      sprite.height = Math.round((ch.cy * CHUNK + rowsInChunk) * cam.ppt) - y0;
    });
    for (let n = chunks.length; n < spritePool.length; n++) spritePool[n]!.visible = false;
    // Textures replaced by refreshRivers go once no sprite shows them.
    for (let i = retired.length - 1; i >= 0; i--)
      if (!inUse.has(retired[i]!)) retired.splice(i, 1)[0]!.destroy(true);
    layoutSnow(chunks);
    layoutPolitical(chunks);
  }

  // ---- Snow ----
  const snowTextures = new Map<string, Texture | null>();
  const snowPools: [Sprite[], Sprite[]] = [[], []];
  const snowState: [SnowLevels, SnowLevels] = [NO_SNOW_LEVELS, NO_SNOW_LEVELS];
  let snowCurrent: 0 | 1 = 0;
  let snowFadeStart = -1;
  const SNOW_FADE_MS = 1400;
  let laidOutChunks: ReturnType<typeof visibleChunks> = [];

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

  function layoutSnow(chunks: ReturnType<typeof visibleChunks>): void {
    laidOutChunks = chunks;
    for (const layer of [0, 1] as const) {
      const pool = snowPools[layer];
      let n = 0;
      for (const ch of chunks) {
        const tex = snowTexture(ch.wx, ch.cy, snowState[layer]);
        if (!tex) continue;
        let sprite = pool[n];
        if (!sprite) {
          sprite = new Sprite();
          pool.push(sprite);
          snowLayers[layer].addChild(sprite);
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
  }

  // ---- Political tint ----
  let politicalRgba: (readonly [number, number, number, number] | null)[] | null = null;
  let politicalVersion = 0;
  // Phase 12b: realm patterns (colour-blind mode), painted at more pixels per tile when near.
  let politicalPatterns: PoliticalPatterns | null = null;
  const politicalTextures = new Map<string, Texture | null>();
  const politicalPool: Sprite[] = [];
  /** Pattern pixels per tile at this zoom: fine marks near, tile-sized marks far out. */
  const patternScale = () => (cam.ppt >= 12 ? 4 : cam.ppt >= 4 ? 2 : 1);
  function politicalTexture(wx: number, cy: number): Texture | null {
    const key = `${politicalVersion}:${wx}:${cy}`;
    if (!politicalTextures.has(key)) {
      const canvas = politicalRgba
        ? paintPoliticalChunk(map, wx, cy, politicalRgba, politicalPatterns)
        : null;
      let tex: Texture | null = null;
      if (canvas) {
        tex = Texture.from(canvas);
        tex.source.scaleMode = 'nearest';
        app.renderer.texture.initSource(tex.source);
      }
      politicalTextures.set(key, tex);
    }
    return politicalTextures.get(key) ?? null;
  }
  function layoutPolitical(chunks: ReturnType<typeof visibleChunks>): void {
    let n = 0;
    // Patterns change resolution with the zoom: the old textures go (they repaint on demand).
    if (politicalPatterns && politicalPatterns.scale !== patternScale()) {
      for (const t of politicalTextures.values()) t?.destroy(true);
      politicalTextures.clear();
      politicalVersion++;
      politicalPatterns = { ...politicalPatterns, scale: patternScale() };
    }
    if (politicalRgba) {
      for (const ch of chunks) {
        const tex = politicalTexture(ch.wx, ch.cy);
        if (!tex) continue;
        let sprite = politicalPool[n];
        if (!sprite) {
          sprite = new Sprite();
          politicalPool.push(sprite);
          politicalLayer.addChild(sprite);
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
    }
    for (let k = n; k < politicalPool.length; k++) politicalPool[k]!.visible = false;
  }

  let minimapSnow: HTMLCanvasElement | null = null;
  function updateMinimapSnow(): void {
    const l = snowState[snowCurrent];
    minimapSnow = l.north < 0 && l.south < 0 ? null : paintSnowWorld(map, l);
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
  }
  const markerPool: MarkerSprite[] = [];
  /** Group-space positions of laid-out marker copies, for hit testing. */
  const placed: { id: string; gx: number; gy: number }[] = [];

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
    };
    ms.label.anchor.set(0.5, 0);
    ms.dot.visible = false;
    ms.label.visible = false;
    markerPool.push(ms);
    markerLayer.addChild(ms.dot, ms.label);
    return ms;
  }

  // Phase 9 (denser world): names that would overlap a more important name are hidden until the
  // player zooms in. A spatial hash of 64-pixel cells keeps this linear in the visible names.
  const wanted: { ms: MarkerSprite; prio: number; order: number }[] = [];
  const LABEL_CELL = 64;
  function placeLabels(list: typeof wanted): void {
    list.sort((a, b) => b.prio - a.prio || a.order - b.order);
    const cells = new Map<number, { x0: number; y0: number; x1: number; y1: number }[]>();
    const key = (cx: number, cy: number) => cx * 100003 + cy;
    for (const w of list) {
      const l = w.ms.label;
      const half = l.width / 2 + 2;
      const box = { x0: l.x - half, y0: l.y - 1, x1: l.x + half, y1: l.y + l.height + 1 };
      const cx0 = Math.floor(box.x0 / LABEL_CELL);
      const cx1 = Math.floor(box.x1 / LABEL_CELL);
      const cy0 = Math.floor(box.y0 / LABEL_CELL);
      const cy1 = Math.floor(box.y1 / LABEL_CELL);
      let free = true;
      for (let cx = cx0; cx <= cx1 && free; cx++)
        for (let cy = cy0; cy <= cy1 && free; cy++)
          for (const o of cells.get(key(cx, cy)) ?? [])
            if (box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0) {
              free = false;
              break;
            }
      if (!free) continue;
      l.visible = true;
      for (let cx = cx0; cx <= cx1; cx++)
        for (let cy = cy0; cy <= cy1; cy++) {
          const k = key(cx, cy);
          const arr = cells.get(k);
          if (arr) arr.push(box);
          else cells.set(k, [box]);
        }
    }
  }

  function layoutMarkers(range: LayoutRange): void {
    placed.length = 0;
    const showLabels = cam.ppt >= LABEL_MIN_PPT;
    const sizeStep = Math.min(4, Math.floor(cam.ppt / 16));
    let n = 0;
    for (const m of markers) {
      const x = m.col + 0.5;
      const first = x + Math.ceil((range.left - x) / map.cols) * map.cols;
      for (let wx = first; wx < range.right; wx += map.cols) {
        const ms = markerPool[n] ?? newMarkerSprite();
        const isSel = m.id === selected;
        const ctx = dotContext(m.color, m.major, isSel, sizeStep);
        if (ms.dot.context !== ctx) ms.dot.context = ctx;
        const gx = (wx - originX) * cam.ppt;
        const gy = (m.row + 0.5) * cam.ppt;
        ms.dot.position.set(gx, gy);
        ms.dot.visible = true;
        // Phase 19: a small gem after the name of a town with a wonder, filled once it is finished.
        const name = m.wonder ? `${m.label} ${m.wonder.done ? '◆' : '◇'}` : m.label;
        if (ms.labelText !== name) {
          ms.label.text = name;
          ms.labelText = name;
        }
        ms.label.position.set(gx, gy + (m.major ? 6 : 4.5) + sizeStep + 2);
        ms.label.visible = false;
        ms.label.tint = isSel ? 0xffe9a8 : 0xffffff;
        if (showLabels || isSel || m.major)
          wanted.push({
            ms,
            prio: (isSel ? 1000 : 0) + (m.major ? 100 : 0) + (m.rank ?? 0),
            order: n,
          });
        placed.push({ id: m.id, gx, gy });
        n++;
      }
    }
    placeLabels(wanted);
    wanted.length = 0;
    for (let k = n; k < markerPool.length; k++) {
      markerPool[k]!.dot.visible = false;
      markerPool[k]!.label.visible = false;
    }
    layoutAlerts(range, sizeStep);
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
  const siegeContexts = new Map<string, GraphicsContext>();
  function layoutAlerts(range: LayoutRange, sizeStep: number): void {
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
          if (kind === 'flash') {
            a.g
              .clear()
              .circle(0, 0, r + 2)
              .stroke({ color: m.flash!, width: 5 });
            a.g.label = m.id;
          } else {
            const key = `${kind}|${r}`;
            let ctx = siegeContexts.get(key);
            if (!ctx) {
              ctx =
                kind === 'siege'
                  ? siegeContext(r)
                  : kind === 'riot'
                    ? riotContext(r)
                    : kind === 'content'
                      ? contentContext(r)
                      : rippleContext(r);
              siegeContexts.set(key, ctx);
            }
            a.g.context = ctx;
          }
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
    if (expired) layoutDirty = true;
  }

  function frame(): void {
    const range = layoutRange();
    const key = `${lodFor(cam.ppt)}|${cam.ppt}|${range.left}|${range.right}|${range.top}|${range.bottom}`;
    if (layoutDirty || texturesPending || key !== layoutKey) {
      originX = Math.floor(range.left / map.cols) * map.cols;
      layoutTiles(range);
      layoutMarkers(range);
      layoutArmies(range);
      layoutAgents(range);
      layoutFog(range);
      layoutPath(range);
      layoutCauseways(range);
      layoutKey = key;
      layoutDirty = false;
    } else if (armiesGliding || glides.size) {
      // Phase 17a (M3): only the armies and agents move while one glides.
      layoutArmies(range);
      layoutAgents(range);
    }
    worldGroup.position.set(
      Math.round(-(viewLeft(cam) - originX) * cam.ppt),
      Math.round(-viewTop(cam) * cam.ppt),
    );
    if (minimap && minimapBase)
      drawMinimapView(minimap, minimapBase, minimapSnow, cam, world, minimapUnknown);
  }

  function screenOf(p: { gx: number; gy: number }): { x: number; y: number } {
    return { x: p.gx + worldGroup.position.x, y: p.gy + worldGroup.position.y };
  }

  /** Review 8a (14 December 2026): the town whose shown name plate is under the pointer. */
  function labelHit(x: number, y: number): string | null {
    for (let k = 0; k < placed.length; k++) {
      const l = markerPool[k]?.label;
      if (!l?.visible) continue;
      const s = screenOf({ gx: l.x, gy: l.y });
      const half = l.width / 2 + 2;
      if (x >= s.x - half && x <= s.x + half && y >= s.y - 1 && y <= s.y + l.height + 1)
        return placed[k]!.id;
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
  // Phase 17a (M3): where each army was last drawn, and the glides under way.
  const armyAt = new Map<string, { col: number; row: number }>();
  const glides = new Map<
    string,
    { pts: { col: number; row: number }[]; t0: number; ms: number; key: string }
  >();
  /** Where a gliding army is now (fractional tile), or null when it is not gliding. */
  function glideAt(id: string, now: number): { col: number; row: number } | null {
    const g = glides.get(id);
    if (!g) return null;
    const k = Math.min(1, (now - g.t0) / g.ms);
    if (k >= 1) {
      glides.delete(id);
      return null;
    }
    const f = k * (g.pts.length - 1);
    const i = Math.min(g.pts.length - 2, Math.floor(f));
    const a = g.pts[i]!;
    const b = g.pts[i + 1]!;
    let dc = b.col - a.col;
    if (dc > map.cols / 2) dc -= map.cols;
    if (dc < -map.cols / 2) dc += map.cols;
    const u = f - i;
    return { col: a.col + dc * u, row: a.row + (b.row - a.row) * u };
  }
  /** Sets an army or agent gliding along `trail`, if that starts where it was last drawn. */
  function startGlide(
    id: string,
    was: { col: number; row: number } | undefined,
    trail: readonly { col: number; row: number }[] | undefined,
  ): void {
    if (!trail || trail.length < 2 || !was) return;
    if (was.col !== trail[0]!.col || was.row !== trail[0]!.row) return;
    const key = JSON.stringify(trail);
    if (glides.get(id)?.key === key) return;
    glides.set(id, {
      pts: trail.map((p) => ({ col: p.col, row: p.row })),
      t0: performance.now(),
      ms: Math.min(2500, Math.max(600, (trail.length - 1) * 250)),
      key,
    });
  }
  let armiesGliding = false;
  const settlementTiles = new Set<string>();
  function layoutArmies(range: LayoutRange): void {
    armyPlaced.length = 0;
    settlementTiles.clear();
    for (const m of markers) settlementTiles.add(`${m.col},${m.row}`);
    const size = Math.max(12, Math.min(22, Math.round(cam.ppt * 0.9)));
    let n = 0;
    const now = performance.now();
    let gliding = false;
    for (const a of armies) {
      const g = glideAt(a.id, now);
      if (g) gliding = true;
      else if (a.ghost) continue;
      // Armies standing in a settlement are drawn up-left of its dot so both stay clickable.
      const inTown = !g && settlementTiles.has(`${a.col},${a.row}`);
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
    armiesGliding = gliding;
    for (let k = n; k < armyPool.length; k++) {
      armyPool[k]!.flag.visible = false;
      armyPool[k]!.count.visible = false;
    }
  }

  // ---- Agents ----
  let agents: readonly AgentMarker[] = [];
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
      const at = glideAt(a.id, now) ?? a;
      const x = at.col + 0.5;
      const first = x + Math.ceil((range.left - x) / map.cols) * map.cols;
      for (let wx = first; wx < range.right; wx += map.cols) {
        let g = agentPool[n];
        if (!g) {
          g = new Graphics();
          agentPool.push(g);
          agentLayer.addChild(g);
        }
        const ctx = agentContext(a.color, a.id === selectedAgent, size);
        if (g.context !== ctx) g.context = ctx;
        const gx = (wx - originX) * cam.ppt + size * 0.7;
        const gy = (at.row + 0.5) * cam.ppt + size * 0.7;
        g.position.set(gx, gy);
        g.alpha = a.spent && a.id !== selectedAgent ? 0.6 : 1;
        g.visible = true;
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
  const onMove = (e: PointerEvent) => {
    const p = local(e);
    if (dragging) {
      dragMoved += Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
      cam = panBy(cam, p.x - last.x, p.y - last.y, world);
      last = p;
      cameraMoved = true;
    } else {
      canvas.style.cursor =
        agentHit(p.x, p.y) || armyHit(p.x, p.y) || hitTest(p.x, p.y) ? 'pointer' : 'grab';
      if (opts.onHover) {
        const t = tileAt(p.x, p.y);
        const k = t ? t.row * map.cols + t.col : -1;
        if (k !== hoverKey) {
          hoverKey = k;
          opts.onHover(t);
        }
      }
    }
  };
  let hoverKey = -1;
  const onLeave = () => {
    if (hoverKey !== -1 && opts.onHover) opts.onHover(null);
    hoverKey = -1;
  };
  const onContext = (e: MouseEvent) => e.preventDefault();
  const onUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (dragMoved < 5) {
      const p = local(e);
      if (opts.onClick) {
        const t = tileAt(p.x, p.y);
        // A click right on a city dot always means the city, even with an army standing in it.
        const dot = hitTest(p.x, p.y, 7);
        const plate = dot ? null : labelHit(p.x, p.y);
        const onDot = dot ?? plate;
        const agent = onDot ? null : agentHit(p.x, p.y);
        const army = onDot || agent ? null : armyHit(p.x, p.y);
        const town = onDot ?? (agent || army ? null : hitTest(p.x, p.y));
        const target = agent
          ? agents.find((a) => a.id === agent)
          : army
            ? armies.find((a) => a.id === army)
            : town
              ? markers.find((m) => m.id === town)
              : null;
        const at = target ? { col: target.col, row: target.row } : t;
        if (at)
          opts.onClick({
            kind: agent ? 'agent' : army ? 'army' : town ? 'settlement' : 'tile',
            id: agent ?? army ?? town,
            col: at.col,
            row: at.row,
            button: e.button,
            ...(plate && t ? { under: { col: t.col, row: t.row } } : {}),
          });
      } else if (e.button === 0) opts.onSelect?.(hitTest(p.x, p.y) ?? labelHit(p.x, p.y));
    }
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = local(e);
    cam = zoomAt(cam, Math.exp(-e.deltaY * 0.0015), p.x, p.y, world);
    cameraMoved = true;
  };
  const keys = new Set<string>();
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
      keys.add(k);
      e.preventDefault();
    } else if (k === 'zoomIn') {
      cam = zoomAt(cam, 1.25, cam.screenW / 2, cam.screenH / 2, world);
      cameraMoved = true;
    } else if (k === 'zoomOut') {
      cam = zoomAt(cam, 0.8, cam.screenW / 2, cam.screenH / 2, world);
      cameraMoved = true;
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const k = cameraKey(e);
    if (k) keys.delete(k);
  };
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
    animateAlerts(now);
    if (cameraMoved || layoutDirty || texturesPending || glides.size) {
      wake();
      frame();
      cameraMoved = false;
      warmPending = true;
    } else if (warmPending) {
      warmPending = warmOne();
    }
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
      settling.drawn(!texturesPending);
    }
  });

  const view: MapView = {
    setMarkers(list) {
      const now = performance.now();
      for (const m of list) if (m.flash && !flashStart.has(m.id)) flashStart.set(m.id, now);
      for (const id of [...flashStart.keys()])
        if (!list.some((m) => m.id === id && m.flash)) flashStart.delete(id);
      markers = list;
      while (markerPool.length < list.length * 3) newMarkerSprite();
      layoutDirty = true;
    },
    setSelected(id) {
      selected = id;
      layoutDirty = true;
    },
    setArmies(list) {
      // Phase 17a (M3): armies glide along the route they walked (and merged armies walk to the
      // army they joined, then vanish), instead of jumping to their new tile.
      for (const a of list) startGlide(a.id, armyAt.get(a.id), a.trail);
      for (const a of list) if (!a.ghost) armyAt.set(a.id, { col: a.col, row: a.row });
      // A ghost is shown only while it walks.
      armies = list.filter((a) => !a.ghost || glides.has(a.id));
      // (Speed pass 4: a walk that is over, of an army that is gone, kept the map busy for good.)
      const now = performance.now();
      for (const [id, g] of glides) if (now - g.t0 > g.ms) glides.delete(id);
      layoutDirty = true;
    },
    setSelectedArmy(id) {
      selectedArmy = id;
      layoutDirty = true;
    },
    setPathPreview(p) {
      if (!p && !path) return;
      path = p;
      layoutDirty = true;
    },
    debugPath: () => path?.tiles.length ?? 0,
    setAgents(list) {
      const keep = new Set(list.map((a) => a.id));
      for (const id of [...agentAt.keys()])
        if (!keep.has(id)) {
          agentAt.delete(id);
          glides.delete(id);
        }
      for (const a of list) {
        startGlide(a.id, agentAt.get(a.id), a.trail);
        agentAt.set(a.id, { col: a.col, row: a.row });
      }
      agents = list;
      layoutDirty = true;
    },
    setSelectedAgent(id) {
      selectedAgent = id;
      layoutDirty = true;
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
        chart.setFog(vis);
      }
      if (vis && vis.length === map.cols * map.rows) {
        const c = document.createElement('canvas');
        c.width = map.cols;
        c.height = map.rows;
        const ctx = c.getContext('2d')!;
        const img = ctx.createImageData(map.cols, map.rows);
        // Out of sight: darkened. Never known: the chart layer covers it (and its smooth edge may
        // leave a sliver of a never-known tile showing, darkened like the rest).
        for (let i = 0; i < vis.length; i++) if (vis[i] !== 1) img.data[i * 4 + 3] = 95;
        ctx.putImageData(img, 0, 0);
        fogTexture = Texture.from(c);
        fogTexture.source.scaleMode = 'nearest';
      }
      layoutDirty = true;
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
      for (const t of politicalTextures.values()) t?.destroy(true);
      politicalTextures.clear();
      politicalVersion++;
      // Faint snow over the political view so owner colours stay readable.
      snowGroup.alpha = colors ? POLITICAL_SNOW_ALPHA : 1;
      politicalRgba = colors
        ? colors.map((c) => {
            if (!c) return null;
            const v = parseInt(c.slice(1), 16);
            return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 110] as const;
          })
        : null;
      const rgba = politicalRgba;
      politicalPatterns =
        rgba && patterns?.some((p) => p !== null)
          ? {
              region: [...patterns],
              ink: rgba.map((c) => (c ? patternInk(c) : null)),
              scale: patternScale(),
            }
          : null;
      layoutDirty = true;
    },
    setCauseways(list) {
      causeways = list;
      layoutDirty = true;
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
      layoutDirty = true;
    },
    setSnow(levels) {
      if (snowKey(levels) === snowKey(snowState[snowCurrent])) return;
      snowCurrent = snowCurrent === 0 ? 1 : 0;
      snowState[snowCurrent] = levels;
      snowLayers[snowCurrent].alpha = 0;
      snowFadeStart = performance.now();
      layoutSnow(laidOutChunks);
      updateMinimapSnow();
      cameraMoved = true;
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
      // The world image is painted once and kept, however often the canvas is re-attached.
      if (c && !minimapBase) minimapBase = drawMinimapBase(map);
      if (c) {
        c.addEventListener('pointerdown', minimapDown);
        c.addEventListener('pointermove', minimapMove);
        c.addEventListener('pointerup', minimapUp);
      }
      cameraMoved = true;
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
      chart.destroy();
      app.destroy(true, { children: true });
      for (const t of textures.values()) t.destroy(true);
      for (const c of dotContexts.values()) c.destroy();
      for (const c of armyContexts.values()) c.destroy();
      for (const c of agentContexts.values()) c.destroy();
      fogTexture?.destroy(true);
      for (const t of snowTextures.values()) t?.destroy(true);
    },
  };
  // Whatever the map is told, it draws.
  for (const [name, told] of Object.entries(view))
    if (/^(set|attach|refresh|centerOn|flyTo)/.test(name))
      (view as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
        wake();
        return (told as (...a: unknown[]) => unknown).apply(view, args);
      };
  return view;
}
