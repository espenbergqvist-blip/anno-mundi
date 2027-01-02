/**
 * The 3D map (Phase 10), the only one since 1 January 2027: what the game's screens ask of it is in
 * packages/render/src/mapView.ts. The world is a flat campaign map one unit per tile that wraps
 * east–west; the camera looks at a target point from a distance, a pitch and a yaw.
 */
import * as THREE from 'three';
import type {
  AgentMarker,
  ArmyMarker,
  MapClick,
  MapInput,
  MapView,
  MapViewOptions,
  Marker,
  PathPreview,
  PlacedName,
  SnowLevels,
  TradeRouteView,
  RoadView,
} from '@anno/render';
import {
  beastGrid,
  defaultCameraKey,
  drawMinimapBase,
  HeldKeys,
  knownField,
  pacer,
  paintUnknown,
  sameBytes,
  sameUnknown,
  Settling,
  Landings,
  type Landing,
} from '@anno/render';
import { groundAt, heightAt, heightSteps, setRivers, type HeightField } from './heights.ts';
import {
  buildChunkGeometry,
  CHUNK,
  chunkSteps,
  CLOSE,
  groundDepth,
  NEAR_STEP,
  SETTLE,
  ruggedChunk,
  makeOverlays,
  makeTerrainMaterial,
} from './terrain.ts';
import { makeDepthTexture, makeWater, waveTexture } from './water.ts';
import { fineShoreSteps } from './landform.ts';
import { makeLandTextures, refreshLandTextures } from './shore.ts';
import { startFineAtlas } from './fineAtlas.ts';
import { reliefSteps } from './relief.ts';
import { loadGroundTextures } from './groundTextures.ts';
import { linkTownSeasons, setTownSurfaces } from './townSurfaces.ts';
import { Marches, type Ground, type MarchPoint } from './marching.ts';
import { fxTime, weatherTime } from './seasons.ts';
import {
  campCrew,
  CREW_DIST,
  CREW_SCALE,
  campSample,
  siegeCamp,
  siegeStage,
  type CampSpots,
} from './siegeCamp.ts';
import { Precipitation, setSquallScale } from './weatherFx.ts';
import { townMood } from './townMood.ts';
import { makePost } from './post.ts';
import { Rhythm, Turns, wakeOnCalls, workTime } from './rhythm.ts';
import { Sharpness } from './sharpness.ts';
import { makeSky } from './sky.ts';
import { swayTime, wholeWorldBall } from './geometry.ts';
import { buildSmoke, smokeScale, smokeShow, smokeTime } from './smoke.ts';
import { borderLift, borderSteps, borderWidth, buildBorders } from './borders.ts';
import { MapNames } from './names3d.ts';
import { RoadNetwork, roadLift, roadShow, roadWidth } from './roads.ts';
import { Bridges } from './bridges.ts';
import { signRole, signShare, TownSigns, type SignRole } from './townSigns.ts';
import { Traffic } from './merchants.ts';
import { Wildlife } from './wildlife.ts';
import { askShaders, laterShaders } from './warmup.ts';
import { calmOver, cloudShade, cloudShow, cloudTime, makeClouds, paperMix } from './clouds.ts';
import { siegeRing } from './townModel.ts';
import { townCovering, townRadius } from './townSize.ts';
import { Towns, type Town } from './towns.ts';
import { builderFile, builderOf, keepBuilder } from './townMaker.ts';
import { cutLand, landBase } from './landPiece.ts';
import townWorkerUrl from './townWorker.ts?worker&url';
import { PILGRIM_TOWNS } from './pilgrimTowns.ts';
import { Wayfarers, type Way } from './wayfarers.ts';
import { setClearings, treeEye } from './treeImpostors.ts';
import { agentLook, COMPANY_DIST, dressAgent } from './agentFigures.ts';
import { lazyArmy } from './armies.ts';
import { ArmyField, standardScale, unitScale } from './armyField.ts';
import type { Soldier } from './crowd.ts';
import type { Sign } from './standards.ts';
import { ChosenRing } from './underfoot.ts';
import { agentPlace, besideTown, clearOfWalls, takeSlots, wayOut } from './standing.ts';
import { forestFor, forestSteps, thinOut } from './forests.ts';
import { coverSteps, coverTextures, treesShown, TREES_GONE } from './landCover.ts';
import { setTone, SKY, SUN } from './tone.ts';
import { linkTreeFog, linkTreeSeasons } from './treeImpostors.ts';
import { Atmosphere } from './atmosphere.ts';
import { linkRivers, riverMesh, riverMin, riverTime } from './rivers.ts';
import { TradeLines, tradeTime, tradeWiden } from './trade.ts';

/** A river that changes its course moves the ground within so many tiles of its banks (generous). */
const RIVERSIDE = 4;

const MIN_DIST = 2.2;
const MAX_DIST = 420;
const FOV = 38;
const PAN_SPEED = 0.9; // screen heights per second
/** Time between two shadow pictures while only walkers, carts and ships move (every third picture). */
const SHADOW_MS = 48;
/** Near detail for chunks closer than this (world units); far detail beyond. */
const NEAR_LOD = 70;
/** The finest mesh, in the mountains only, for chunks whose edge is closer than this. */
const CLOSE_LOD = SETTLE[1];
/** Settlement models and trees show from this camera distance in; dots beyond. */
const MODEL_DIST = 90;
/** The signs grow out of their towns from here on, and are full size a little past MODEL_DIST. */
const SIGN_DIST = 72;
/** Undergrowth and stones show only this close (they are many and small). */
const SMALL_DIST = 16;
/** Pilgrims and market carts are looked after from this distance in. */
const WAYS_DIST = 45;
/** The first picture waits no longer than this for its shaders (ms). */
const SHADERS_LIMIT_MS = 6000;
/** A graphics chip that the browser has taken away is waited for so long (ms). */
const LOST_LIMIT_MS = 4000;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function isWebGL2Available(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    // (Its place on the graphics chip is given back: a browser has few, and takes the oldest away.)
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

interface Chunk {
  cx: number;
  cy: number;
  far: THREE.Mesh;
  near: THREE.Mesh | null;
  /** In the mountains, close in: a finer mesh that follows every ridge. */
  close: THREE.Mesh | null;
  rugged: boolean;
  /** The one of the two that is being made, some rows of corners at a time. */
  shaping: { close: boolean; steps: Generator<void, THREE.BufferGeometry> } | null;
  trees: THREE.Object3D | null;
  /** The woods while they are being planted, a row of tiles at a time. */
  planting: Generator<void, THREE.Group> | null;
  under: THREE.Object3D | null;
  rivers: THREE.Object3D | null;
}

/**
 * Speed pass 4: three.js works out the place of everything on the map again in every picture. Land,
 * woods and towns stand still, so theirs are worked out once (`still`), and again only when they
 * move to another copy of the world (`moveTo`).
 */
function still(o: THREE.Object3D): void {
  o.traverse((k) => {
    k.updateMatrix();
    k.matrixAutoUpdate = false;
  });
}
function moveTo(o: THREE.Object3D, x: number): void {
  if (o.position.x === x) return;
  o.position.x = x;
  o.updateMatrix();
}

/** True when the browser says it draws on the processor (no usable graphics chip). */
function softwareDrawn(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

export async function createMapView3D(host: HTMLElement, opts: MapViewOptions): Promise<MapView> {
  // (Speed pass 5: a map can be given up, or fail, while it is still being built. What it holds by
  // then beside the page and on the graphics chip has to be let go: `undo`, the newest first.)
  const undo: (() => void)[] = [];
  try {
    return await buildMapView3D(host, opts, undo);
  } catch (err) {
    for (const letGo of undo.reverse()) letGo();
    throw err;
  }
}

async function buildMapView3D(
  host: HTMLElement,
  opts: MapViewOptions,
  undo: (() => void)[],
): Promise<MapView> {
  const map: MapInput = opts.map;
  const cols = map.cols;
  const rows = map.rows;
  // Speed pass 5: the long work is done in steps, with pauses (`breathe`) in which the page paints
  // the title and answers clicks. All of them come before the map enters the page and listens to
  // anything (see "in the page" below); from there on it is one piece.
  const { breathe, inSteps } = pacer(opts.stopped);
  const field: HeightField = await inSteps(heightSteps(map));
  // (Beside the page, while the page goes on with the rest.)
  const atlas =
    !opts.light && field.form!.fine ? startFineAtlas(field.form!.fine, inSteps) : undefined;
  if (atlas) undo.push(atlas.stop);
  await inSteps(fineShoreSteps(map, field.form!));

  // ---- renderer, scene, lights ----
  const renderer = new THREE.WebGLRenderer({
    // (Speed pass 5: only Low draws the scene on the canvas itself; see post.ts.)
    antialias: opts.graphics === 'low',
    depth: opts.graphics === 'low',
    powerPreference: 'high-performance',
  });
  undo.push(() => {
    renderer.dispose();
    renderer.forceContextLoss();
  });
  const coarse = opts.light ? 0.25 : 1; // (light: browser tests only)
  const noChip = softwareDrawn(renderer.getContext());
  /**
   * No graphics chip, or a test that asks for little work: every picture takes long here. The ground
   * and the sea go without their finest drawing (`PLAIN` in the shaders) and without photographs, the
   * mountains without their finest mesh, nothing is made ready that may not be needed, and each
   * picture builds more. (Who asks for High or Medium all the same gets it whole.)
   */
  const isSoft = (level = opts.graphics) =>
    opts.light === true || (noChip && level !== 'high' && level !== 'medium');
  let soft = isSoft();
  // (The page's own slow movements stand still then: frontdoor.module.css.)
  const tellPage = () => document.documentElement.toggleAttribute('data-no-chip', soft);
  tellPage();
  const untellPage = () => document.documentElement.removeAttribute('data-no-chip');
  undo.push(untellPage);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * coarse);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  setTone(renderer);
  renderer.shadowMap.enabled = true;
  // (Not the soft kind: three.js no longer has it and takes this one from its first picture on, so
  // every shader with shadows that had been prepared for the soft one was made a second time in play.)
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.setAttribute('aria-label', 'World map');
  canvas.tabIndex = 0;
  // The host is positioned by the app (absolute, full window); labels sit on top of it.
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

  const scene = new THREE.Scene();
  const haze = new THREE.Color(0xb4c9d8);
  scene.background = new THREE.Color(0x8fb2cf);
  scene.fog = new THREE.Fog(haze, 200, 900);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 3000);
  const hemi = new THREE.HemisphereLight(SKY.above, SKY.below, SKY.strength);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(SUN.colour, SUN.strength);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.autoUpdate = false; // (drawn when `frame` asks for it)
  scene.add(sun, sun.target);
  const post = makePost(renderer, scene, camera, 'high');
  // Render scale (image pixels per screen pixel) for the 3D image. It starts at up to 1.5 on sharp
  // screens and follows the frame rate: down when frames run long, back up when they are quick,
  // so panning stays smooth on any machine (graphics pass).
  const deviceScale = Math.max(1, window.devicePixelRatio || 1);
  const maxScale = Math.min(2, deviceScale);
  const minScale = 0.7;
  const sharpness = new Sharpness(minScale, maxScale, Math.min(maxScale, 1.5));
  /** How long the page worked on the last picture. */
  let lastWork = 0;
  /** Which refreshes of the screen get a picture (`?maxfps=`, tests: at most so many a second). */
  const rhythm = new Rhythm(
    opts.maxFps ? 1000 / opts.maxFps : opts.light ? 200 : 0,
    opts.light ? 1000 : 0,
  );
  const turns = new Turns(renderer.getContext() as WebGL2RenderingContext);
  const sunDir = SUN.dir.clone();
  // The shadow camera's own right and up (as three.js aims it), to move it by whole pixels.
  const shadowU = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize();
  const shadowV = new THREE.Vector3().crossVectors(sunDir, shadowU).normalize();
  const shadowAt = new THREE.Vector3();
  await breathe();

  // ---- towns ----
  // Speed pass 5: they are built in a worker, which is started here so that it is ready when the
  // land is; without one the page loads the very same file and builds them itself.
  /** Something near the camera has yet to be put on the map. (The towns' worker may say so early.) */
  let dirty = true;
  const towns = new Towns({
    start: () => new Worker(builderFile(townWorkerUrl), { type: 'module' }),
    load: () => builderOf(townWorkerUrl),
    // (Without it a later map asks for the file again, as ever.)
    started: () => void keepBuilder(townWorkerUrl).catch(() => {}),
    base: () => landBase(field),
    ground: (x, z) => groundAt(field, x, z),
    order: ({ town, far }) => {
      const { id, col, row, color, major, look } = town.obj.userData['marker'] as Marker;
      return {
        mark: {
          id,
          col,
          row,
          color,
          major,
          look: look && {
            ...look,
            ...(debugRuins === null ? {} : { sackedYearsAgo: debugRuins }),
            ...(debugProsperity === null ? {} : { prosperity: debugProsperity }),
          },
        },
        x: town.x,
        z: town.z,
        setting: { year: debugYear ?? year, roads: roadsOf.get(id), low: isLow(), far },
        land: cutLand(field, col, row),
      };
    },
    ready: () => {
      dirty = true;
    },
  });
  undo.push(() => towns.dispose());

  // ---- terrain ----
  const overlays = makeOverlays(map);
  await breathe();
  // (Without a graphics chip the processor sends and shrinks these pictures itself: the two biggest,
  // the real ridges and the finer shoreline, held the whole browser up for many seconds.)
  let landWhole = !soft;
  if (soft) atlas?.stop();
  const landTex = makeLandTextures(
    field.form!,
    map.mountains,
    soft ? undefined : atlas && (await atlas.ready()),
    !soft,
  );
  /** Fetches them after all: the player has chosen a level that shows them. */
  async function wholeLand(): Promise<void> {
    landWhole = true;
    const form = field.form!;
    const late = form.fine && startFineAtlas(form.fine, inSteps);
    if (late) undo.push(late.stop);
    const fine = late && (await late.ready());
    if (gone.signal.aborted) return fine?.dispose();
    const next = makeLandTextures(form, map.mountains, fine);
    for (const k of ['uCoast', 'uFine'] as const) {
      landTex[k].value.dispose();
      landTex[k].value = next[k].value;
    }
    dirty = true;
  }
  await breathe();
  const relief = await inSteps(reliefSteps(field));
  const cover = coverTextures(await inSteps(coverSteps(map, field)));
  const terrain = makeTerrainMaterial(map, overlays, relief, landTex, cover);
  const closeDepth = groundDepth();
  linkTreeFog(terrain.uniforms.uFog, terrain.uniforms.uFogOn, map.cols, map.rows, overlays.known);
  linkRivers({
    known: overlays.known,
    sight: overlays.fog,
    fogOn: terrain.uniforms.uFogOn,
    waves: waveTexture(terrain.uniforms.uNoise.value),
    sun: sunDir,
    cols: map.cols,
    rows: map.rows,
    equatorRow: map.equatorRow,
  });
  linkTreeSeasons(terrain.uniforms);
  linkTownSeasons(terrain.uniforms as unknown as Record<string, unknown>);
  // The photographed ground materials arrive after the map is shown (art upgrade, step 1). (Used
  // further below, once the map is there; a fault is told there too.)
  const groundTextures = soft ? null : loadGroundTextures();
  groundTextures?.catch(() => {});
  // Photographed building surfaces for the towns (Phase 14a): after the ground, and not on Low.
  const townSurfaces = (on: boolean): Promise<void> =>
    setTownSurfaces(on)
      .then(() => {
        dirty = true;
      })
      .catch((e: unknown) => console.warn('town surfaces not loaded', e));
  const chunkRoot = new THREE.Group();
  scene.add(chunkRoot);
  const chunks: Chunk[] = [];
  const ncx = Math.ceil(cols / CHUNK);
  const ncy = Math.ceil(rows / CHUNK);
  for (let cy = 0; cy < ncy; cy++)
    for (let cx = 0; cx < ncx; cx++) {
      await breathe();
      const far = new THREE.Mesh(buildChunkGeometry(map, field, cx, cy, 4), terrain.material);
      far.receiveShadow = true;
      still(far);
      chunkRoot.add(far);
      chunks.push({
        cx,
        cy,
        far,
        near: null,
        close: null,
        rugged: ruggedChunk(field, cx, cy),
        shaping: null,
        trees: null,
        planting: null,
        under: null,
        rivers: null,
      });
    }
  const nearCache: Chunk[] = [];
  const closeCache: Chunk[] = [];
  /** Takes a chunk's finer mesh away. (Its list of triangles belongs to all: it stays.) */
  function dropMesh(c: Chunk, which: 'near' | 'close'): void {
    const mesh = c[which];
    if (!mesh) return;
    chunkRoot.remove(mesh);
    mesh.geometry.setIndex(null);
    mesh.geometry.dispose();
    c[which] = null;
  }
  const treeCache: Chunk[] = [];
  /** Removes a chunk's plants and frees their buffers (their shared shapes stay). */
  function freeWoods(g: THREE.Object3D): void {
    chunkRoot.remove(g);
    g.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Mesh && o.geometry.getAttribute('aLook')) o.geometry.dispose();
    });
  }

  // ---- water ----
  await breathe();
  const depthTex = makeDepthTexture(field);
  await breathe();
  const water = makeWater(
    map,
    depthTex,
    overlays,
    terrain.uniforms.uNoise.value,
    landTex,
    field.form!.shore,
  );
  water.uniforms.uSun.value.copy(sunDir);
  terrain.uniforms.uSunDir.value.copy(sunDir);
  const clouds = makeClouds(terrain.uniforms.uNoise.value, sunDir);
  const cloudGroup = new THREE.Group();
  cloudGroup.add(clouds);
  scene.add(cloudGroup);
  const sky = makeSky(haze, sunDir);
  scene.add(sky);
  // Phase 14a: snow and season blends, weather, mist, heat haze, northern lights.
  const atmosphere = new Atmosphere(
    { north: terrain.uniforms.uSnowNorth, south: terrain.uniforms.uSnowSouth },
    terrain.uniforms.uNoise.value,
    rows,
    map.equatorRow,
  );
  scene.add(atmosphere.group);
  scene.add(water.mesh);

  // ---- layers for markers ----
  const settlementRoot = new THREE.Group();
  const armyRoot = new THREE.Group();
  const agentRoot = new THREE.Group();
  const fxRoot = new THREE.Group();
  scene.add(settlementRoot, armyRoot, agentRoot, fxRoot);
  // January 2027: the soldiers of all armies in sight are drawn together.
  // (With their standards, and the shade at their feet.)
  const armyField = new ArmyField();
  armyRoot.add(armyField.group);
  // (Never moved themselves: otherwise all they hold would be placed again in every picture.)
  for (const o of [scene, chunkRoot, settlementRoot, armyRoot, agentRoot, fxRoot])
    o.matrixAutoUpdate = false;
  const labelLayer = document.createElement('div');
  labelLayer.style.cssText =
    'position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:Georgia,serif;';

  // Far-zoom settlement signs: a shape for each size and kind (owner request, December 2026).
  const signs = new TownSigns();
  fxRoot.add(signs.group);
  let dots: TownSigns | null = null;
  /** What each town is to the thinning of the signs far out. */
  let roles = new Map<string, SignRole>();

  // ---- state ----
  let markers: Marker[] = [];
  const markerObjs = new Map<string, Town>();
  let armies: ArmyMarker[] = [];
  /** The clouds thin out over whoever stands on the map now (clouds.ts). */
  let calmFor = '';
  const calmClouds = () => {
    const at = [...markers, ...armies].map((m) => ({ col: m.col, row: m.row }));
    const key = at.map((m) => m.row * map.cols + m.col).join();
    if (key === calmFor) return;
    calmFor = key;
    calmOver(at, map.cols, map.rows);
  };
  const armyObjs = new Map<string, { obj: THREE.Object3D; x: number; z: number; y: number }>();
  /** The map has been told of armies before (a map just opened shows them all in place). */
  let armiesTold = false;
  /** Troops whose walk out of their town has been shown, as long as the game still tells of it. */
  const walkedOut = new Set<string>();
  /** Troops kept from view until their ship has sailed in. */
  const landings = new Landings();
  /** Whether the ship they came on is still sailing in (it may sail on afterwards). */
  const sailingIn = (s: Landing) =>
    marches.ahead(s.fleet, performance.now() / 1000).some((p) => p.tile === s.row * cols + s.col);
  let agents: AgentMarker[] = [];
  const agentObjs = new Map<string, { obj: THREE.Object3D; x: number; z: number; y: number }>();
  /** Each agent's place on its tile, so that several at a town do not stand in one another. */
  const agentSlots = new Map<string, { tile: string; slot: number }>();
  let selected: string | null = null;
  let selectedArmy: string | null = null;
  let selectedAgent: string | null = null;
  const selRing = new ChosenRing();
  fxRoot.add(selRing.group);
  let pathObj: THREE.Object3D | null = null;
  /** Phase 17a (M5): land bridges that still stand. */
  let causewayObj: THREE.Object3D | null = null;
  let causewayKey = '';
  let borderMeshes: THREE.Mesh[] = [];
  let borderWork: ReturnType<typeof borderSteps> | null = null;
  function showBorders(mesh: THREE.Mesh | null): void {
    for (const m of borderMeshes) fxRoot.remove(m);
    borderMeshes[0]?.geometry.dispose();
    (borderMeshes[0]?.material as THREE.Material | undefined)?.dispose();
    borderMeshes = [];
    if (!mesh) return;
    // Two copies, one each side of the date line, placed by the camera.
    const twin = new THREE.Mesh(mesh.geometry, mesh.material);
    twin.renderOrder = mesh.renderOrder;
    for (const m of [mesh, twin]) wholeWorldBall(m, cols, rows);
    borderMeshes = [mesh, twin];
    fxRoot.add(mesh, twin);
    mesh.visible = twin.visible = !cinematic;
  }
  // The names of realms, seas, rivers, ranges and regions (owner request, 31 December 2026).
  const names = new MapNames(map, field, () => {
    dirty = true;
  });
  fxRoot.add(names.group);
  // Roads and the travellers on the trade routes (owner request).
  await breathe();
  const roads = new RoadNetwork(map, field);
  // Roads stop where never-known ground begins, like the rivers (owner request, 6 December 2026).
  roads.linkKnown(overlays.known, terrain.uniforms.uFogOn);
  roads.linkLand({
    ...terrain.uniforms,
    uSnow: terrain.uniforms.uRegion,
  } as unknown as Readonly<Record<string, unknown>>);
  fxRoot.add(roads.group);
  const bridges = new Bridges(roads.bridges, field, cols, (b) => roads.bridgeLook(b), {});
  // (In the roads' group: where no roads are shown there are no bridges.)
  roads.group.add(bridges.mesh);
  let tradeList: readonly TradeRouteView[] | null = null;
  const tradeLines = new TradeLines(field, cols, (a, b) => roads.pathBetween(a, b));
  still(tradeLines.group);
  fxRoot.add(tradeLines.group);
  /**
   * Speed pass 4: what fades away with the distance is not drawn at all once it has gone (it used to
   * be sent to the graphics chip, whole, to colour nothing). Each is drawn once at first, so that the
   * chip is ready for it when it fades in.
   */
  const fading: {
    o: THREE.Object3D;
    show: { readonly value: number };
    /** Nothing is painted at or below this. */
    least: number;
    drawn: boolean;
  }[] = [
    { o: roads.group, show: roadShow, least: 0, drawn: false },
    { o: cloudGroup, show: cloudShow, least: 0.0099, drawn: false },
  ];
  const traffic = new Traffic(field, cols);
  fxRoot.add(traffic.group);
  // Phase 14b: armies and fleets walk the route they took, raising dust or marking the snow.
  let snowNow = { north: -1, south: -1 };
  let seasonNow: string = 'summer';
  const DUSTY = new Set(['desert', 'steppe']);
  const DUSTY_IN_SUMMER = new Set(['plains', 'grassland', 'hills']);
  const marchGround = (tile: number): Ground => {
    const t = map.snowTier[tile]!;
    const level = Math.floor(tile / cols) >= map.equatorRow ? snowNow.south : snowNow.north;
    if (t !== map.noSnow && t <= level) return 2;
    const key = map.terrainKeys[map.terrain[tile]!] ?? '';
    if (DUSTY.has(key)) return 1;
    if (seasonNow === 'summer' && DUSTY_IN_SUMMER.has(key)) return 1;
    return 0;
  };
  const marches = new Marches(map, field, marchGround);
  fxRoot.add(marches.group);
  // Phase 18e: rain and snow falling under the weather fronts, close in.
  const falling = new Precipitation(
    terrain.uniforms.uNoise.value,
    cols,
    map.rows,
    terrain.uniforms.uEquatorRow.value,
  );
  fxRoot.add(falling.mesh);
  // Birds, herds and fishing boats, close in (Phase 14b).
  await breathe();
  const wildlife = new Wildlife(
    map,
    field,
    overlays.fog.image.data as Uint8Array,
    terrain.uniforms.uFogOn,
  );
  fxRoot.add(wildlife.group);
  // Phase 18c: pilgrims and market carts on the roads near towns.
  const wayfarers = new Wayfarers(field, cols);
  fxRoot.add(wayfarers.group);
  let roadList: readonly RoadView[] = [];
  let waysStale = false;
  let waysBuilt = 0;
  function rebuildWays(): void {
    waysStale = false;
    const byId = new Map(markers.map((m) => [m.id, m]));
    const now = debugYear ?? year;
    const list: Way[] = [];
    roadList.forEach((r, i) => {
      for (const [from, to] of [
        [r.a, r.b],
        [r.b, r.a],
      ] as const) {
        const m = byId.get(to);
        if (!m || m.besieged || byId.get(from)?.besieged) continue;
        const holy = (PILGRIM_TOWNS[to] ?? Infinity) <= now;
        const market = m.look?.buildings?.['markets'] ?? 0;
        if (!holy && !market) continue;
        // (No road yet: `roads.work` says so when one has been found.)
        const pts = roads.pathBetween(from, to);
        if (!pts) continue;
        const gate = townRadius(m.look?.tier ?? 2) * 0.96;
        const seed = (i * 0.377) % 1;
        if (holy) list.push({ pts, kind: 'pilgrims', count: 2, gate, seed });
        if (market)
          list.push({ pts, kind: 'market', count: market >= 3 ? 2 : 1, gate, seed: seed + 0.31 });
      }
    });
    wayfarers.setWays(list);
  }
  /** Phase 18c: the player's system asks for less motion: life on the map stands still. */
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let trafficRoutes: readonly TradeRouteView[] = [];
  let trafficStale = false;
  let trafficBuilt = 0;
  function rebuildTraffic(): void {
    trafficStale = false;
    const groupOf = new Map(markers.map((m) => [m.id, m.look?.group]));
    const list = trafficRoutes.flatMap((r, i) => {
      if (!r.fromId || !r.toId) return [];
      const pts =
        r.kind === 'land'
          ? roads.pathBetween(r.fromId, r.toId)
          : roads.seaPath(r.fromId, r.toId, r.from, r.to);
      // Routes still being worked out are picked up when `roads.work` has found them. (Speed pass 4:
      // some can never be found, and the whole list was made again every 0.7 s for ever.)
      if (!pts) return [];
      const group = groupOf.get(r.fromId);
      return [{ pts, sea: r.kind === 'sea', value: r.value, seed: (i * 0.137) % 1, group }];
    });
    traffic.setPaths(list);
  }
  let politicalOn = false;
  let borderKey = '';
  /** The armies last told of (a siege camp's people dress like its army). */
  let told: readonly ArmyMarker[] = [];
  const alertObjs = new Map<
    string,
    { obj: THREE.Object3D; kind: 'siege' | 'flash'; start: number; color?: string }
  >();
  /** Phase 17b-2 (N10): content towns' bunting and rioting towns' fires (and a pulsing ring). */
  const moodObjs = new Map<string, { obj: THREE.Object3D; mood: 'content' | 'riot' }>();
  let scrollPct = 100;
  let minimap: HTMLCanvasElement | null = null;
  let minimapBase: HTMLCanvasElement | null = null;
  /** Phase 17c-3: never-known land, blank on the minimap. */
  let minimapUnknown: HTMLCanvasElement | null = null;
  /** What the map was last told is in sight (speed pass 4; undefined: tell it again). */
  let fogNow: Uint8Array | null | undefined;

  // ---- camera state ----
  const cam = { tx: cols / 2, tz: rows / 2, dist: 40, yaw: 0, tilt: 0 };
  if (opts.start) {
    cam.tx = opts.start.col + 0.5;
    cam.tz = opts.start.row + 0.5;
    cam.dist = distForPpt(opts.start.ppt);
  }
  let width = 1;
  let height = 1;
  function pitch(): number {
    // Close in: a low, cinematic angle; far out: looking down on the map.
    const t = Math.min(
      1,
      Math.max(0, (Math.log(cam.dist) - Math.log(4)) / (Math.log(260) - Math.log(4))),
    );
    const base = 0.72 + t * 0.62;
    return Math.min(1.5, Math.max(0.42, base + cam.tilt));
  }
  function distForPpt(ppt: number): number {
    const h = host.clientHeight || 800;
    return Math.min(MAX_DIST, Math.max(MIN_DIST, h / (2 * ppt * Math.tan((FOV * Math.PI) / 360))));
  }
  function ppt(): number {
    return height / (2 * cam.dist * Math.tan((FOV * Math.PI) / 360));
  }
  // Phase 11: the title screen shows the land and its towns only (no names, signs, borders or armies).
  let cinematic: 'title' | 'tour' | null = null;
  function applyCinematic(): void {
    labelLayer.style.visibility = cinematic ? 'hidden' : '';
    signs.group.visible = !cinematic;
    names.setHidden(cinematic !== null);
    // The title shows the bare land; the tour keeps the towns themselves.
    settlementRoot.visible = cinematic !== 'title';
    armyRoot.visible = !cinematic;
    agentRoot.visible = !cinematic;
    for (const m of borderMeshes) m.visible = !cinematic;
    dirty = true;
  }
  // ---- camera flights (Phase 11: the title screen, realm choice and the tour of a realm) ----
  interface Stop {
    tx: number;
    tz: number;
    dist: number;
    yaw: number;
  }
  let flight: {
    stops: Stop[];
    leg: number;
    from: Stop;
    t0: number;
    sec: number;
    loop: boolean;
    locked: boolean;
  } | null = null;
  function ease(k: number): number {
    return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  }
  function stepFlight(now: number): void {
    const f = flight;
    if (!f) return;
    const to = f.stops[f.leg]!;
    const k = Math.min(1, (now - f.t0) / (f.sec * 1000));
    const e = ease(k);
    // The shortest way round the wrapped world.
    let dx = to.tx - f.from.tx;
    dx -= Math.round(dx / cols) * cols;
    const dz = to.tz - f.from.tz;
    const travel = Math.hypot(dx, dz);
    // Long journeys rise up and come down again, like a bird's flight.
    const arc = Math.min(1.6, travel / 120);
    const logD = Math.log(f.from.dist) + (Math.log(to.dist) - Math.log(f.from.dist)) * e;
    cam.tx = f.from.tx + dx * e;
    cam.tz = f.from.tz + dz * e;
    cam.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, Math.exp(logD) * (1 + arc * 4 * e * (1 - e))));
    cam.yaw = f.from.yaw + (to.yaw - f.from.yaw) * e;
    updateCamera();
    if (k < 1) return;
    f.leg++;
    if (f.leg >= f.stops.length) {
      if (!f.loop) {
        flight = null;
        return;
      }
      f.leg = 0;
    }
    f.from = { tx: cam.tx, tz: cam.tz, dist: cam.dist, yaw: cam.yaw };
    f.t0 = now;
  }
  function cancelFlight(): void {
    if (flight && !flight.locked) flight = null;
  }
  function wrapX(x: number): number {
    return x + Math.round((cam.tx - x) / cols) * cols;
  }
  const spot = new THREE.Vector3();
  /** Speed pass 5: a place on the ground is in the picture as it is now, or close beside it. */
  function inSight(x: number, z: number): boolean {
    spot.set(wrapX(x), 0, z).project(camera);
    return Math.abs(spot.x) < 1.2 && Math.abs(spot.y) < 1.2 && spot.z < 1;
  }
  let pendingHover: { x: number; y: number } | null = null;
  /** Where the pointer is: the map may move, or armies come, under it while it rests. */
  let resting: { x: number; y: number } | null = null;
  function updateCamera(): void {
    pendingHover ??= resting;
    cam.tz = Math.min(rows - 2, Math.max(2, cam.tz));
    cam.tx = ((cam.tx % cols) + cols) % cols;
    const p = pitch();
    // The world's northern edge never takes more than a strip at the top of the picture. (Looking
    // north; the edge lies where the line of sight at four fifths of the half picture meets it.)
    const up = p - Math.atan(0.8 * Math.tan((FOV * Math.PI) / 360));
    const ahead = (Math.sin(p) / Math.tan(Math.max(0.25, up)) - Math.cos(p)) * cam.dist;
    cam.tz = Math.max(cam.tz, Math.min(rows / 3, ahead * Math.max(0, Math.cos(cam.yaw))));
    const ty = groundAt(field, cam.tx, cam.tz);
    const horiz = Math.cos(p) * cam.dist;
    camera.position.set(
      cam.tx + Math.sin(cam.yaw) * horiz,
      ty + Math.sin(p) * cam.dist,
      cam.tz + Math.cos(cam.yaw) * horiz,
    );
    // Depth precision follows the zoom (the sea surface must never show through low land).
    camera.near = Math.max(0.02, cam.dist * 0.04);
    camera.far = cam.dist * 8 + 400;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tx, ty, cam.tz);
    // Keep the matrices current: picking and labels project with them before the next render.
    camera.updateMatrixWorld();
    // Shadows follow the view at close range.
    const span = 2 ** (Math.ceil(Math.log2(Math.min(64, cam.dist * 1.25)) * 2) / 2);
    // The shadow picture moves in whole pixels of its own, so shadow edges stay still while panning.
    const cell = (2 * span) / sun.shadow.mapSize.x;
    shadowAt.set(cam.tx, ty, cam.tz);
    const u = Math.round(shadowAt.dot(shadowU) / cell) * cell;
    const v = Math.round(shadowAt.dot(shadowV) / cell) * cell;
    const n = shadowAt.dot(sunDir);
    shadowAt
      .set(0, 0, 0)
      .addScaledVector(shadowU, u)
      .addScaledVector(shadowV, v)
      .addScaledVector(sunDir, n);
    sun.position.copy(shadowAt).addScaledVector(sunDir, 80);
    sun.target.position.copy(shadowAt);
    const sc = sun.shadow.camera;
    sc.left = -span;
    sc.right = span;
    sc.top = span;
    sc.bottom = -span;
    sc.near = 1;
    sc.far = 220;
    sc.updateProjectionMatrix();
    // (Shadows fade out with the distance. They used to be switched off at 60, and every shader of the
    // map was made anew for it: a fifth of a second, in the middle of a zoom.)
    // (Without a graphics chip there are none: making the big shaders again for them, in the middle
    // of the game, can hold such a computer up for a minute and more.)
    sun.castShadow = !soft;
    sun.shadow.intensity = 1 - THREE.MathUtils.smoothstep(cam.dist, 48, 60);
    // (Out there every place lies outside the shadows' picture, so that none is looked up in it. It
    // gets its real place back with the next shadows drawn.)
    if (cam.dist >= 60) sun.shadow.matrix.makeScale(0, 0, 0).setPosition(9, 9, 9);
    (scene.fog as THREE.Fog).near = cam.dist * 2.2;
    (scene.fog as THREE.Fog).far = cam.dist * 6 + 200;
    water.uniforms.uHazeNear.value = cam.dist * 2.2;
    water.uniforms.uHazeFar.value = cam.dist * 6 + 200;
    water.uniforms.uCam.value.copy(camera.position);
    treeEye.value.copy(camera.position);
    water.mesh.position.x = cam.tx;
    post.setDistance(cam.dist);
    // Border ribbons keep about the same width on screen at every zoom.
    borderWidth.value = Math.max(0.09, cam.dist * 0.0075);
    // Realm patterns (colour-blind mode): about a dozen pixels a period, doubling in steps so the
    // pattern zooms with the land between steps.
    terrain.uniforms.uPatternTiles.value =
      2 ** Math.round(Math.log2(Math.max(0.25, cam.dist * 0.012)));
    borderLift.value = 0.015 + cam.dist * 0.004;
    riverMin.value = cam.dist * 0.0011;
    names.look(ppt());
    roadWidth.value = Math.min(0.15, Math.max(0.024, cam.dist * 0.00115));
    roadLift.value = 0.01 + cam.dist * 0.003;
    sky.position.copy(camera.position);
    sky.scale.setScalar(camera.far * 0.9);
    smokeShow.value = 1 - smoothstep(18, 42, cam.dist);
    clouds.position.x = cam.tx;
    clouds.position.z = cam.tz;
    // Clouds from the middle zoom outward; thin enough far out to read the map through them.
    // Far out the map becomes the parchment atlas; the clouds clear away for it.
    // (Over a long stretch, so that it is never the whole picture that changes at once.)
    paperMix.value = smoothstep(165, 335, cam.dist);
    // (In the coloured views they are a faint hint: the realms and their names come first.)
    roadShow.value = (1 - smoothstep(90, 180, cam.dist)) * (politicalOn ? 0.45 : 1);
    cloudShow.value = politicalOn
      ? 0
      : smoothstep(33, 66, cam.dist) * (1 - smoothstep(110, 240, cam.dist));
    cloudShade.value = politicalOn || isLow() ? 0 : 1;
    for (const f of fading) f.o.visible = !f.drawn || f.show.value > f.least;
    dirty = true;
  }

  // ---- in the page ----
  await breathe();
  host.append(canvas, labelLayer);
  /** Speed pass 5: who waits for a finished picture, and whether a loading picture hides the map. */
  const settling = new Settling();
  /** The photographs of the ground and of the houses are there, or will not come. */
  let photosThere = true;
  let photosAsked = false;
  function showPhotos(photos: ReturnType<typeof loadGroundTextures>): void {
    photosAsked = true;
    photosThere = false;
    void photos
      .then((g) => {
        terrain.uniforms.uGroundA.value = g.albedo;
        terrain.uniforms.uGroundN.value = g.normal;
        terrain.uniforms.uGroundMean.value = g.means;
        terrain.uniforms.uGroundOn.value = 1;
        dirty = true;
        return isLow() ? undefined : townSurfaces(true);
      })
      .catch((e: unknown) => console.warn('ground textures not loaded', e))
      .finally(() => {
        photosThere = true;
        dirty = true;
      });
  }
  if (groundTextures) showPhotos(groundTextures);

  // ---- resizing ----
  function resize(): void {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    setSharpness();
    dirty = true;
    // (The canvas is empty now: the next refresh is not one to be left out.)
    rhythm.call();
  }
  /** Gives the image the size that goes with its sharpness. */
  function setSharpness(): void {
    post.setSize(width, height, sharpness.value * coarse);
    smokeScale.value = (height * sharpness.value) / (2 * Math.tan((FOV * Math.PI) / 360));
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // ---- picking ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function groundPoint(px: number, py: number): THREE.Vector3 | null {
    ndc.set((px / width) * 2 - 1, -(py / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const o = raycaster.ray.origin;
    const d = raycaster.ray.direction;
    if (d.y >= 0) return null;
    // March along the ray until it passes below the ground (or the water).
    let t = 0;
    let prev = o.clone();
    const step = Math.max(0.05, cam.dist / 300);
    for (let i = 0; i < 4000; i++) {
      t += step;
      const p = o.clone().addScaledVector(d, t);
      const g = Math.max(0, heightAt(field, p.x, p.z));
      if (p.y <= g) {
        // Refine between prev and p.
        let a = prev;
        let b = p;
        for (let k = 0; k < 8; k++) {
          const m = a.clone().lerp(b, 0.5);
          if (m.y <= Math.max(0, heightAt(field, m.x, m.z))) b = m;
          else a = m;
        }
        return b;
      }
      prev = p;
    }
    return null;
  }
  function tileOfPoint(p: THREE.Vector3): { col: number; row: number } {
    const col = ((Math.floor(p.x) % cols) + cols) % cols;
    const row = Math.min(rows - 1, Math.max(0, Math.floor(p.z)));
    return { col, row };
  }
  const tmp = new THREE.Vector3();
  function project(x: number, y: number, z: number): { x: number; y: number; on: boolean } {
    tmp.set(wrapX(x), y, z).project(camera);
    return {
      x: ((tmp.x + 1) / 2) * width,
      y: ((1 - tmp.y) / 2) * height,
      on: tmp.z < 1 && tmp.x > -1.2 && tmp.x < 1.2 && tmp.y > -1.2 && tmp.y < 1.2,
    };
  }
  function pick(
    px: number,
    py: number,
    button: number,
    ground = () => groundPoint(px, py),
  ): MapClick | null {
    // The nearest thing under the pointer wins (armies and agents slightly preferred, since they
    // stand on top of towns); a plain tile otherwise.
    // Review 8a (14 December 2026): a town's name plate counts as the town (it wins over an army
    // standing on the town, so the town can always be clicked or targeted by its name).
    for (const b of labelBoxes) {
      if (px >= b.x0 && px <= b.x1 && py >= b.y0 && py <= b.y1) {
        const m = markers.find((x) => x.id === b.id);
        const g = ground();
        const under = g ? tileOfPoint(g) : null;
        if (m)
          return {
            kind: 'settlement',
            id: m.id,
            col: m.col,
            row: m.row,
            button,
            ...(under ? { under: { col: under.col, row: under.row } } : {}),
          };
      }
    }
    let best: { kind: 'army' | 'agent' | 'settlement'; id: string; d: number } | null = null;
    const radius = Math.max(14, Math.min(40, ppt() * 0.6));
    const scan = (
      kind: 'army' | 'agent' | 'settlement',
      objs: Map<string, { x: number; z: number; y: number; obj: THREE.Object3D }>,
      weight: number,
      lift: number,
    ) => {
      for (const [id, o] of objs) {
        // A merged army walking to the one it joined cannot be picked (Phase 17a).
        // (Nor can troops still aboard the ship that is sailing in.)
        if (o.obj.userData['ghost'] || (kind === 'army' && !o.obj.visible)) continue;
        if (kind === 'settlement' && thinnedOut(id)) continue;
        const s = project(o.x, o.y + lift * o.obj.scale.y, o.z);
        if (!s.on) continue;
        const d = Math.hypot(s.x - px, s.y - py) * weight;
        if (d < radius && (!best || d < best.d)) best = { kind, id, d };
      }
    };
    scan('army', armyObjs, 0.85, 0.08);
    scan('agent', agentObjs, 0.9, 0.06);
    scan('settlement', markerObjs, 1, 0.1);
    const hit = best as { kind: 'army' | 'agent' | 'settlement'; id: string; d: number } | null;
    // A flag or a number chooses its army, also where it hides other armies; but a town or an agent
    // (who has no flag) behind it keeps its middle. (Only to choose: an order to march goes to what lies behind the flag.)
    const flag = button === 0 ? armyField.flagAt(px, py, project) : null;
    if (flag && (!hit || hit.kind === 'army' || (flag.plate && hit.d > radius / 2)))
      for (const [id, o] of armyObjs) {
        if (o.obj !== flag.o) continue;
        const a = armies.find((x) => x.id === id);
        if (a) return { kind: 'army', id, col: a.col, row: a.row, button };
      }
    if (hit) {
      const src =
        hit.kind === 'army'
          ? armies.find((x) => x.id === hit.id)
          : hit.kind === 'agent'
            ? agents.find((x) => x.id === hit.id)
            : markers.find((x) => x.id === hit.id);
      if (src) return { kind: hit.kind, id: hit.id, col: src.col, row: src.row, button };
    }
    const p = ground();
    if (!p) return null;
    const tile = tileOfPoint(p);
    const town = townCovering(markers, p.x, p.z, cols);
    return {
      kind: 'tile',
      id: null,
      col: tile.col,
      row: tile.row,
      button,
      ...(town ? { town } : {}),
    };
  }

  // ---- input ----
  let drag: {
    x: number;
    y: number;
    moved: boolean;
    button: number;
    mode: 'pan' | 'orbit';
    ground: THREE.Vector3 | null;
  } | null = null;
  const keys = new HeldKeys();
  /** Listens to the canvas for as long as there is this map (see `destroy`). */
  const gone = new AbortController();
  const listen = <K extends keyof HTMLElementEventMap>(
    kind: K,
    f: (e: HTMLElementEventMap[K]) => void,
    how: AddEventListenerOptions = {},
  ) => canvas.addEventListener(kind, f, { ...how, signal: gone.signal });
  listen('contextmenu', (e) => e.preventDefault());
  listen('pointerdown', (e) => {
    canvas.focus();
    cancelFlight();
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const orbit = e.button === 1 || (e.button === 0 && (e.shiftKey || e.altKey));
    drag = {
      x,
      y,
      moved: false,
      button: e.button,
      mode: orbit ? 'orbit' : 'pan',
      ground: groundPoint(x, y),
    };
    canvas.setPointerCapture(e.pointerId);
  });
  listen('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (drag) {
      const dx = x - drag.x;
      const dy = y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 4) drag.moved = true;
      if (drag.moved && drag.mode === 'orbit') {
        cam.yaw -= dx * 0.006;
        cam.tilt = Math.min(0.6, Math.max(-0.4, cam.tilt + dy * 0.004));
        drag.x = x;
        drag.y = y;
        updateCamera();
      } else if (drag.moved && drag.button === 0 && drag.ground) {
        // Keep the grabbed point of the map under the pointer.
        const now = groundPoint(x, y);
        if (now) {
          cam.tx -= now.x - drag.ground.x;
          cam.tz -= now.z - drag.ground.z;
          updateCamera();
        }
      }
    }
    pendingHover = resting = { x, y };
  });
  listen('pointerup', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const d = drag;
    drag = null;
    if (!d || d.moved) return;
    const hit = pick(x, y, e.button);
    if (!hit) return;
    if (opts.onClick) opts.onClick(hit);
    else if (e.button === 0) opts.onSelect?.(hit.kind === 'settlement' ? hit.id : null);
  });
  listen('pointerleave', () => {
    pendingHover = resting = null;
    // (Coming back to the same square counts as a new one.)
    lastHoverKey = '';
    opts.onHover?.(null);
  });
  listen(
    'wheel',
    (e) => {
      e.preventDefault();
      if (flight?.locked) return;
      cancelFlight();
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const before = groundPoint(x, y);
      const factor = Math.exp(Math.sign(e.deltaY) * Math.min(0.35, Math.abs(e.deltaY) * 0.0018));
      cam.dist = Math.min(MAX_DIST, Math.max(MIN_DIST, cam.dist * factor));
      updateCamera();
      // Zoom towards the point under the pointer.
      const after = groundPoint(x, y);
      if (before && after) {
        cam.tx += before.x - after.x;
        cam.tz += before.z - after.z;
        updateCamera();
      }
    },
    { passive: false },
  );
  const cameraKey = opts.cameraKey ?? defaultCameraKey;
  const onKeyDown = (e: KeyboardEvent) => {
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'SELECT' || tgt.tagName === 'TEXTAREA'))
      return;
    const k = cameraKey(e);
    const scrolls = k !== null && (e.key.startsWith('Arrow') || e.key.startsWith('Page'));
    // (Shortcuts of the browser. But AltGr, which some keyboards need for "[", counts as Ctrl and Alt.)
    if (e.metaKey || (e.ctrlKey && !e.altKey)) {
      // (With an arrow, Command leads back to the page before, and out of the game: not from the map.)
      if (scrolls) e.preventDefault();
      return;
    }
    if (k === 'zoomIn') {
      cam.dist = Math.max(MIN_DIST, cam.dist / 1.25);
      updateCamera();
    } else if (k === 'zoomOut') {
      cam.dist = Math.min(MAX_DIST, cam.dist * 1.25);
      updateCamera();
    } else if (k) {
      if (flight?.locked) return;
      cancelFlight();
      keys.down(e, k);
      if (scrolls) e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.up(e);
  // A key let go while another window is in front is never heard of: the map would run on for good.
  const onBlur = () => keys.clear();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  for (const hand of ['pointerdown', 'pointermove', 'pointerup', 'wheel'] as const)
    listen(hand, () => rhythm.touch(), { passive: true });
  let lastHoverKey = '';

  // ---- chunk detail management ----
  /** Builds per frame (detail, rivers, trees, towns): spreading the work keeps panning smooth. */
  const BUILDS_PER_FRAME = 2;
  /**
   * Speed pass 4: after this many milliseconds of building, the rest waits for the next picture
   * (one thing is always built, so the work never stands still).
   */
  const BUILD_MS = 6;
  /** Speed pass 5: behind a loading picture nobody sees the map stand still. */
  const COVERED_MS = 40;
  /** Without a graphics chip a share of the picture's own time (see `workTime`). */
  let buildMs = BUILD_MS;
  let buildBegan = 0;
  let built = 0;
  const timeToBuild = (): boolean =>
    built === 0 || performance.now() - buildBegan < (settling.covered ? COVERED_MS : buildMs);
  function manageChunks(): void {
    const camPos = camera.position;
    const most = settling.covered || soft ? 40 : BUILDS_PER_FRAME;
    let budget = most;
    buildBegan = performance.now();
    built = 0;
    // (Further out more land is in sight, and no river may end in the middle of it. On the atlas,
    // where they have faded away, none are wanted.)
    const riverDist = paperMix.value >= 1 ? 0 : Math.max(NEAR_LOD * 1.8, cam.dist * 1.75);
    const banksShown = cam.dist < 110;
    for (const c of chunks) {
      const centerX = wrapX(c.cx * CHUNK + CHUNK / 2);
      const centerZ = c.cy * CHUNK + CHUNK / 2;
      const offset = centerX - (c.cx * CHUNK + CHUNK / 2);
      const d = Math.hypot(camPos.x - centerX, (camPos.y - 0) * 0.6, camPos.z - centerZ);
      const wantNear = d < NEAR_LOD + CHUNK * 0.7;
      // (How near the camera is to the chunk's own edge.)
      const nearest = Math.hypot(
        Math.max(0, Math.abs(camPos.x - centerX) - CHUNK / 2),
        Math.max(0, camPos.y - 1.5),
        Math.max(0, Math.abs(camPos.z - centerZ) - CHUNK / 2),
      );
      // (Low does without the finest mountains, as it did before them: they are its heaviest part.)
      const wantClose = !soft && !isLow() && c.rugged && nearest < CLOSE_LOD;
      const lacking = wantClose && !c.close ? 'close' : wantNear && !c.near ? 'near' : null;
      // (The finer mesh waits for the near one, or the land would stand without ridges meanwhile.)
      const make = lacking === 'close' && !c.near ? 'near' : lacking;
      if (c.shaping && c.shaping.close !== (make === 'close')) c.shaping = null;
      if (make && timeToBuild() && budget-- > 0) {
        built++;
        // Twice the samples, with smooth curves between them: rounded coasts, islands and ridges.
        c.shaping ??= {
          close: make === 'close',
          steps: chunkSteps(
            map,
            field,
            c.cx,
            c.cy,
            // (Without a graphics chip every corner is worked out by the processor: the mountains
            // are as coarse there as they were before the real ones came.)
            make === 'close' ? CLOSE : soft || (isLow() && !c.rugged) ? 1 : NEAR_STEP,
          ),
        };
        let step = c.shaping.steps.next();
        while (!step.done && timeToBuild()) step = c.shaping.steps.next();
        if (step.done) {
          c.shaping = null;
          const mesh = new THREE.Mesh(step.value, terrain.material);
          mesh.receiveShadow = true;
          mesh.castShadow = !isLow();
          if (make === 'close') mesh.customDepthMaterial = closeDepth;
          still(mesh);
          chunkRoot.add(mesh);
          c[make] = mesh;
          const cache = make === 'close' ? closeCache : nearCache;
          cache.push(c);
          if (cache.length > (make === 'close' ? 14 : 40)) {
            const i = cache.findIndex((k) => k !== c && !k[make]?.visible);
            if (i >= 0) dropMesh(cache.splice(i, 1)[0]!, make);
          }
        }
      }
      if (!c.rivers && d < riverDist && timeToBuild() && budget > 0) {
        budget--;
        built++;
        // An empty group marks a chunk without rivers, so it is not checked again.
        c.rivers = riverMesh(field, c.cx, c.cy, CHUNK) ?? new THREE.Group();
        still(c.rivers);
        chunkRoot.add(c.rivers);
      }
      // (Trees come and go one by one with their own distance from the camera: a whole piece of the
      // land is left out only when none of its trees would be seen.)
      const wantTrees = !treesOff && nearest < TREES_GONE;
      if (wantTrees && !c.trees && timeToBuild() && budget-- > 0) {
        built++;
        c.planting ??= forestSteps(map, field, c.cx, c.cy, CHUNK, false, isLow());
        let step = c.planting.next();
        while (!step.done && timeToBuild()) step = c.planting.next();
        if (step.done) {
          c.planting = null;
          c.trees = step.value;
          still(c.trees);
          chunkRoot.add(c.trees);
          treeCache.push(c);
        }
        // Woods left far behind are let go (Phase 18a), so a long journey never fills the memory.
        for (let i = 0; treeCache.length > 48 && i < treeCache.length; i++) {
          const old = treeCache[i]!;
          if (old === c || old.trees?.visible) continue;
          if (old.trees) freeWoods(old.trees);
          if (old.under) freeWoods(old.under);
          old.trees = null;
          old.under = null;
          treeCache.splice(i--, 1);
        }
      }
      if (!wantTrees) c.planting = null;
      if (c.trees) {
        c.trees.visible = wantTrees;
        if (wantTrees) thinOut(c.trees, treesShown(nearest));
      }
      const wantUnder = !isLow() && d < SMALL_DIST + CHUNK * 0.6;
      if (wantUnder && !c.under && budget === most) {
        budget = 0; // undergrowth builds alone in its frame
        built++;
        c.under = forestFor(map, field, c.cx, c.cy, CHUNK, true);
        still(c.under);
        chunkRoot.add(c.under);
      }
      if (c.under) c.under.visible = wantUnder;
      if (
        (wantNear && !c.near) ||
        (wantClose && !c.close) ||
        (wantTrees && !c.trees) ||
        (wantUnder && !c.under) ||
        (!c.rivers && d < riverDist)
      )
        dirty = true; // more to build next frame
      moveTo(c.far, offset);
      c.far.visible = !(wantNear && c.near);
      if (c.near) {
        moveTo(c.near, offset);
        c.near.visible = wantNear && !(wantClose && c.close);
      }
      if (c.close) {
        moveTo(c.close, offset);
        c.close.visible = wantClose;
      }
      if (c.rivers) {
        moveTo(c.rivers, offset);
        c.rivers.visible = d < riverDist;
        // (Their banks are thinner than a picture point from far off.)
        if (c.rivers.children[0]) c.rivers.children[0].visible = banksShown && !soft;
      }
      if (c.trees) moveTo(c.trees, offset);
      if (c.under) moveTo(c.under, offset);
    }
  }

  // ---- markers ----
  /** Screenshots only (debugGfx): every town shown as sacked this many years ago. */
  let debugRuins: number | null = null;
  /** Measuring only (debugGfx): draw no trees. */
  let treesOff = opts.light === true;
  /** Pictures only (debugGfx): the second at which all that moves by itself stands still. */
  let stillAt: number | null = null;
  let debugProsperity: number | null = null;
  let debugSiege: string | null = null;
  let debugWorks = 60;
  /** Screenshots: towns shown content or rioting whatever their order. */
  let debugMoods: Record<string, 'content' | 'riot'> = {};
  let realMarkers: readonly Marker[] = [];
  /** Phase 18c: the game year (famous buildings stand only in their time). */
  let year = 1000;
  let debugYear: number | null = null;
  /** Phase 18c: the directions of each town's roads, for its gates. */
  const roadsOf = new Map<string, number[]>();
  /** Takes something off the map and gives its shapes back (speed pass 4: they were kept for good). */
  function takeOff(o: THREE.Object3D): void {
    o.removeFromParent();
    o.traverse((k) => {
      if (k instanceof THREE.InstancedMesh) k.dispose();
      if (k instanceof THREE.Mesh) (k.geometry as THREE.BufferGeometry).dispose();
    });
  }
  /** Takes an army off the map and frees its figures (their materials are shared). */
  function dropArmy(obj: THREE.Object3D): void {
    armyRoot.remove(obj);
    obj.traverse((k) => {
      if (k instanceof THREE.Mesh) (k.geometry as THREE.BufferGeometry).dispose();
    });
  }
  // If the browser takes the graphics chip away (a sleeping laptop), towns are made afresh after.
  // It mostly gives it back at once (three.js asks for that, and fills it again). If it does not, the
  // page is told, or the player would look at a map that stands still for good.
  let lostWait: ReturnType<typeof setTimeout> | undefined;
  let toldLost = false;
  const waitForChip = () => {
    clearTimeout(lostWait);
    lostWait = setTimeout(() => {
      // (It may come back only once somebody looks at the page again.)
      if (document.hidden) return waitForChip();
      toldLost = true;
      opts.onLost?.(true);
    }, LOST_LIMIT_MS);
  };
  const onLost = () => {
    for (const [, o] of markerObjs) towns.drop(o);
    dirty = true;
    waitForChip();
  };
  const onRestored = () => {
    clearTimeout(lostWait);
    rhythm.call();
    if (toldLost) opts.onLost?.(false);
    toldLost = false;
  };
  canvas.addEventListener('webglcontextlost', onLost, { signal: gone.signal });
  canvas.addEventListener('webglcontextrestored', onRestored, { signal: gone.signal });
  gone.signal.addEventListener('abort', () => clearTimeout(lostWait));
  // (It may have gone while the map was being built, before anybody listened.)
  if (renderer.getContext().isContextLost()) waitForChip();
  /** Shows famous buildings as they stood in the year now shown. */
  function restage(before: number): void {
    const now = debugYear ?? year;
    if (now === before) return;
    waysStale = true;
    towns.yearIs(markerObjs.values(), now);
    dirty = true;
  }
  /** Signs keep about the same size on screen at any zoom. */
  const signScale = () => {
    const t = Math.min(1, Math.max(0, (cam.dist - SIGN_DIST) / 26));
    return Math.max(1.1, cam.dist * 0.0175) * (towns.lacking ? 1 : t * t * (3 - 2 * t));
  };
  /** Signs stand on the map in place of the towns. (Near by too while nobody can build the towns.) */
  const signsShow = () => dots !== null && (cam.dist > SIGN_DIST || towns.lacking);
  /** A town's sign has been left out at this zoom (see townSigns.ts): it cannot be picked either. */
  const thinnedOut = (id: string) =>
    cam.dist >= MODEL_DIST &&
    id !== selected &&
    signShare(roles.get(id) ?? 'urgent', cam.dist) === 0;
  /** Rings round a town grow with its sign, or they would vanish under it far out. */
  const ringScale = () => Math.max(1, cam.dist * 0.0131);
  function placeAll(): void {
    const showModels = cam.dist < MODEL_DIST;
    built += towns.place(markerObjs.values(), {
      models: showModels,
      tx: cam.tx,
      tz: cam.tz,
      dist: cam.dist,
      eye: camera.position,
      points: ppt() * cam.dist,
      selected: selected === null ? null : markerObjs.get(selected),
      fine: ppt() > 36,
      wrapX,
      timeToBuild,
      hidden: settling.covered,
    });
    if (towns.more) dirty = true;
    if (dots) {
      const asSigns = signsShow();
      dots.visible = asSigns && !cinematic;
      if (asSigns) {
        dots.place(
          (i) => {
            const o = markerObjs.get(markers[i]!.id);
            return o ? [wrapX(o.x), o.y, o.z] : null;
          },
          signScale(),
          cam.dist,
          selected === null ? -1 : markers.findIndex((m) => m.id === selected),
        );
      }
    }
    // Armies, fleets and agents grow when zoomed out so they stay readable.
    // Phase 18e: armies build themselves as they come into view: one in each picture, and more only
    // while there is time (a dozen at once held a picture up for over 50 ms).
    let builds = 0;
    const armiesBegan = performance.now();
    for (const [, o] of armyObjs) {
      o.obj.position.x = wrapX(o.x);
      const build = o.obj.userData['build'] as ((low: boolean) => void) | undefined;
      // (Speed pass 4: not while they are hidden behind the title, whose camera sees nearly all.
      // Speed pass 5: a loading picture waits only for those that will be seen when it goes.)
      if (
        build &&
        armyRoot.visible &&
        (settling.covered
          ? inSight(o.x, o.z)
          : Math.hypot(o.obj.position.x - cam.tx, o.z - cam.tz) < cam.dist * 2.2 + 8)
      ) {
        const ms = settling.covered ? COVERED_MS : 3;
        if (builds === 0 ? timeToBuild() : performance.now() - armiesBegan < ms) {
          builds++;
          built++;
          build(isLow());
        } else dirty = true;
      }
    }
    // The soldiers, standards and shade of all in reach (January 2027: armyField.ts).
    armyField.place(armyRoot.visible ? armyObjs.values() : [], {
      dist: cam.dist,
      tx: cam.tx,
      tz: cam.tz,
      low: isLow(),
      plain: opts.light === true,
      ground: (x, z) => groundAt(field, x, z),
      spare: settling.covered ? COVERED_MS : 3,
      camera,
      chosen: selectedArmy ? armyObjs.get(selectedArmy)?.obj : undefined,
    });
    // (Soldiers, January 2027: agents and those about them are drawn with the crowd.)
    for (const [, o] of agentObjs) {
      o.obj.position.x = wrapX(o.x);
      o.obj.scale.setScalar(unitScale(cam.dist));
      (o.obj.userData['near'] as (on: boolean) => void)(cam.dist < COMPANY_DIST);
      if (
        agentRoot.visible &&
        o.obj.visible &&
        Math.hypot(o.obj.position.x - cam.tx, o.z - cam.tz) < cam.dist * 2.2 + 8
      )
        armyField.crowd.army(
          o.obj,
          (o.obj.userData['men'] as readonly Soldier[] | undefined) ?? [],
        );
    }
    if (cam.dist < CREW_DIST)
      for (const [, o] of alertObjs) if (o.obj.userData['camp']) placeCrew(o.obj);
    built += armyField.finish();
    if (armyField.more) dirty = true;
    for (const [, a] of alertObjs) a.obj.position.x = wrapX(a.obj.userData['x'] as number);
    // (A town's festival or riot never shows before the town itself.)
    for (const [id, a] of moodObjs) {
      a.obj.position.x = wrapX(a.obj.userData['x'] as number);
      const near = markerObjs.get(id)?.obj.visible ?? false;
      // (Far out a riot's ring lies round the town's sign.)
      a.obj.visible = near || (a.mood === 'riot' && signsShow() && !cinematic);
      if (near) (a.obj.userData['dress'] as (() => void) | undefined)?.();
    }
    if (pathObj) {
      pathObj.position.x =
        wrapX(pathObj.userData['x'] as number) - (pathObj.userData['x'] as number);
      // Owner report (26 December 2026): the line keeps its thickness on screen when zoomed out (it
      // thinned to nothing just where long voyages are planned).
      const thick = Math.min(12, Math.max(1, cam.dist / PATH_DIST));
      if (pathObj.userData['thick'] !== thick) {
        pathObj.userData['thick'] = thick;
        for (const o of pathObj.children)
          if (o.userData['bar']) o.scale.set(thick, o.scale.y, thick);
          else o.scale.setScalar(thick);
      }
    }
    if (causewayObj)
      causewayObj.position.x =
        wrapX(causewayObj.userData['x'] as number) - (causewayObj.userData['x'] as number);
    if (tradeList) tradeLines.place(tradeWiden(cam.dist), wrapX);
    if (smokeMeshes.length === 2) {
      const near = Math.round((cam.tx - cols / 2) / cols) * cols;
      smokeMeshes[0]!.position.x = near;
      smokeMeshes[1]!.position.x = near + (cam.tx - near > cols / 2 ? cols : -cols);
    }
    roads.place(cam.tx, cam.tz);
    // (Without a graphics chip there are none: the rivers run over the roads.)
    if (soft) bridges.mesh.visible = false;
    else bridges.place(cam.tx, cam.tz, cam.dist);
    names.place(cam.tx);
    if (borderMeshes.length === 2) {
      // The copy nearest the camera, and the next one on the side the camera looks toward.
      const near = Math.round((cam.tx - cols / 2) / cols) * cols;
      borderMeshes[0]!.position.x = near;
      borderMeshes[1]!.position.x = near + (cam.tx - near > cols / 2 ? cols : -cols);
    }
    // Selection ring.
    const selObj = selectedArmy
      ? armyObjs.get(selectedArmy)
      : selectedAgent
        ? agentObjs.get(selectedAgent)
        : selected
          ? markerObjs.get(selected)
          : undefined;
    // (None round troops still aboard.)
    if (!selObj || (selectedArmy && !selObj.obj.visible)) selRing.hide();
    else {
      // (January 2027: as wide as the army it goes round, and never thinner than can be seen.)
      const wide = Math.max(0.045, cam.dist * 0.0042);
      const radius = selectedArmy
        ? Math.max(ArmyField.reach(selObj.obj), 0.15 * standardScale(cam.dist)) + wide
        : selectedAgent
          ? 0.085 * unitScale(cam.dist) + wide * 2
          : 0.95 * ringScale();
      const flat = selObj.y + 0.02;
      selRing.show(
        wrapX(selObj.x),
        selObj.z,
        radius,
        wide,
        selectedArmy || selectedAgent ? (x, z) => Math.max(0, groundAt(field, x, z)) : () => flat,
      );
    }
  }

  /** The people of a siege camp, drawn with the soldiers. They dress like the nearest army of its realm. */
  interface Camp {
    spots: CampSpots;
    color: string;
    seed: number;
    crew?: THREE.Object3D;
  }
  function placeCrew(ring: THREE.Object3D): void {
    const x = ring.userData['x'] as number;
    const z = ring.position.z;
    if (Math.hypot(wrapX(x) - cam.tx, z - cam.tz) > cam.dist * 1.6 + 3) return;
    const camp = ring.userData['camp'] as Camp;
    if (!camp.crew) {
      let best: ArmyMarker | null = null;
      let near = 4;
      for (const a of told) {
        // (An army at the walls that flies other colours counts as further away.)
        const d = Math.hypot(a.col + 0.5 - x, a.row + 0.5 - z);
        const far = d + (a.color === camp.color ? 0 : 2);
        if (!a.fleet && !a.ghost && far < near) [best, near] = [a, far];
      }
      // (The camp may be told of before its army.)
      if (!best) return;
      camp.crew = new THREE.Object3D();
      camp.crew.scale.setScalar(CREW_SCALE);
      camp.crew.userData['men'] = campCrew(
        camp.spots,
        best.group ?? 'latin_west',
        best.culture,
        best.year ?? 1000,
        camp.color,
        camp.seed,
      );
    }
    camp.crew.position.set(wrapX(x), 0, z);
    armyField.crowd.army(camp.crew, camp.crew.userData['men'] as readonly Soldier[]);
  }

  /** No tree hides an agent at work near the camera: a clearing opens where one stands. */
  let cleared = 0;
  function clearWoods(since: number): void {
    if (cam.dist >= COMPANY_DIST) {
      if (cleared) setClearings([]);
      cleared = 0;
      return;
    }
    const spots: { x: number; z: number; r: number; d: number }[] = [];
    // (January 2027: and no tree stands in an army's ranks. Its clearing closes as the camera goes up.)
    const fade = Math.min(1, (COMPANY_DIST - cam.dist) / (COMPANY_DIST * 0.3));
    for (const [id, o] of [...agentObjs, ...armyObjs]) {
      const u = o.obj.userData;
      const army = u['men'] !== undefined && armyObjs.get(id) === o;
      if (!army && !agentObjs.has(id)) continue; // (a fleet)
      if (army && (u['ghost'] || !o.obj.visible)) continue;
      const d = Math.hypot(wrapX(o.x) - cam.tx, o.z - cam.tz);
      if (d > cam.dist) {
        u['clear'] = 1;
        continue;
      }
      // Opening and closing over about half a second. (Speed pass 5: by the clock, for a map at rest
      // is drawn less often; 0.12 of the way in a sixtieth of a second, as before.)
      const was = (u['clear'] as number | undefined) ?? 0;
      const goal = u['walking'] === true || (army && u['going']) ? 0 : 1;
      const left = (goal - was) * 0.88 ** (since * 60);
      const open = Math.abs(left) < 0.004 ? goal : goal - left;
      u['clear'] = open;
      const s = o.obj.scale.x;
      // (A little nearer to the viewer than the agent: that is where a tree would hide them.)
      const r = (army ? ArmyField.reach(o.obj) * fade : 0.15 * s) * open;
      if (open > 0.03) spots.push({ x: wrapX(o.x) + 0.03 * s, z: o.z + 0.05 * s, r, d });
    }
    spots.sort((a, b) => a.d - b.d);
    setClearings(spots);
    cleared = spots.length;
  }

  // ---- labels ----
  const plateCache = new Map<string, { bg: string; fg: string; shadow: string }>();
  function plateColours(color: string): { bg: string; fg: string; shadow: string } {
    let p = plateCache.get(color);
    if (!p) {
      const hex = `#${new THREE.Color(color).getHexString()}`;
      const v = parseInt(hex.slice(1), 16);
      // Perceived brightness (sRGB): light plates get dark text, dark plates light text.
      const lum = (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
      p =
        lum > 0.6
          ? { bg: `${hex}e6`, fg: '#151515', shadow: 'none' }
          : { bg: `${hex}e6`, fg: '#ffffff', shadow: '0 1px 1px rgba(0,0,0,0.6)' };
      plateCache.set(color, p);
    }
    return p;
  }
  const labelPool: HTMLSpanElement[] = [];
  /**
   * Speed pass 3: what each pooled label currently shows, kept here so a frame touches the page
   * only where something changed (reading `dataset` and rewriting styles for hundreds of labels
   * every frame was a third of a pan frame's work on a slow processor).
   */
  const labelState: { t: string; k: string; x: number; y: number; on: boolean }[] = [];
  /** Review 8a: where each shown name plate is on screen, for picking. */
  let labelBoxes: { id: string; x0: number; y0: number; x1: number; y1: number }[] = [];
  function layoutLabels(): void {
    const show = ppt() >= 9;
    const wanted: { m: Marker; x: number; y: number; prio: number }[] = [];
    if (show || selected)
      for (const m of markers) {
        const o = markerObjs.get(m.id);
        if (!o) continue;
        // (Far out only the chosen town has its plate: those of all capitals hid the realms' names.)
        if (!show && m.id !== selected) continue;
        // Phase 18e: close in, the name stands clear of the town, below its near edge.
        const below = cam.dist < MODEL_DIST ? townRadius(m.look?.tier ?? 2) * 1.04 : 0;
        const s = project(
          o.x + Math.sin(cam.yaw) * below,
          o.y + (below ? 0 : 0.1),
          o.z + Math.cos(cam.yaw) * below,
        );
        if (!s.on || s.x < -60 || s.x > width + 60 || s.y < -20 || s.y > height + 20) continue;
        wanted.push({
          m,
          x: s.x,
          y: s.y + (below ? 3 : 8),
          prio: (m.id === selected ? 1000 : 0) + (m.major ? 100 : 0) + (m.rank ?? 0),
        });
      }
    wanted.sort((a, b) => b.prio - a.prio);
    const boxes: { id: string; x0: number; y0: number; x1: number; y1: number }[] = [];
    let n = 0;
    for (const w of wanted) {
      if (n >= 220) break;
      const wpx = w.m.label.length * 7 + 14 + (w.m.emblem ? 18 : 0) + (w.m.wonder ? 13 : 0);
      const box = { id: w.m.id, x0: w.x - wpx / 2, y0: w.y, x1: w.x + wpx / 2, y1: w.y + 18 };
      if (boxes.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0))
        continue;
      boxes.push(box);
      let el = labelPool[n];
      if (!el) {
        el = document.createElement('span');
        el.style.cssText =
          'position:absolute;left:0;top:0;white-space:nowrap;font-size:12px;line-height:15px;padding:0 5px;border-radius:3px;border:1px solid rgba(0,0,0,0.55);';
        labelLayer.appendChild(el);
        labelPool.push(el);
        labelState.push({ t: '', k: '', x: NaN, y: NaN, on: true });
      }
      const st = labelState[n]!;
      // Phase 12a: capitals carry their realm's emblem on the name plate.
      const mark = w.m.wonder;
      const want = `${w.m.emblem ?? ''}|${w.m.label}|${mark ? `${mark.rank}${mark.done}` : ''}`;
      if (st.t !== want) {
        st.t = want;
        el.textContent = '';
        if (w.m.emblem) {
          const img = document.createElement('img');
          img.src = w.m.emblem;
          img.alt = '';
          img.style.cssText = 'width:16px;height:16px;vertical-align:-3px;margin:0 4px 0 -2px;';
          el.appendChild(img);
        }
        el.appendChild(document.createTextNode(w.m.label));
        // Phase 19: a small gem for its wonder, filled once it is finished; the colour is its reach.
        if (mark) {
          const gem = document.createElement('i');
          const col = ['#c08a5a', '#cfd8e0', '#f0c84a'][mark.rank - 1]!;
          gem.style.cssText = `display:inline-block;width:6px;height:6px;margin:0 1px 1px 6px;transform:rotate(45deg);border:1.5px solid ${col};box-shadow:0 0 0 1px rgba(0,0,0,0.55);background:${mark.done ? col : 'rgba(0,0,0,0.45)'};`;
          el.appendChild(gem);
        }
      }
      const x = Math.round(w.x);
      const y = Math.round(w.y);
      if (st.x !== x || st.y !== y) {
        st.x = x;
        st.y = y;
        // Speed pass 5: moved by `transform` alone; with `left` and `top` the browser laid the page
        // out again for every picture of a moving map. (No layer for each plate: there are 220.)
        el.style.transform = `translate(calc(${x}px - 50%), ${y}px)`;
      }
      // A nameplate in the owner's colour, so who holds a town is clear at every zoom.
      // (Styles change only when the label's owner, selection or rank changes: rewriting them
      // every frame for hundreds of labels costs frames.)
      const key = `${w.m.color}|${w.m.id === selected ? 1 : 0}|${w.m.major ? 1 : 0}`;
      if (st.k !== key) {
        st.k = key;
        const plate = plateColours(w.m.color);
        el.style.background = plate.bg;
        el.style.color = plate.fg;
        el.style.textShadow = plate.shadow;
        el.style.outline = w.m.id === selected ? '2px solid #ffd76a' : 'none';
        el.style.fontWeight = w.m.major ? 'bold' : 'normal';
      }
      if (!st.on) {
        st.on = true;
        el.style.display = 'block';
      }
      n++;
    }
    for (let k = n; k < labelPool.length; k++)
      if (labelState[k]!.on) {
        labelState[k]!.on = false;
        labelPool[k]!.style.display = 'none';
      }
    labelBoxes = boxes;
  }

  // ---- minimap ----
  const minimapDown = (e: PointerEvent) => {
    if (!minimap) return;
    const r = minimap.getBoundingClientRect();
    cam.tx = ((e.clientX - r.left) / r.width) * cols;
    cam.tz = ((e.clientY - r.top) / r.height) * rows;
    updateCamera();
  };
  function drawMinimap(): void {
    if (!minimap) return;
    const ctx = minimap.getContext('2d');
    if (!ctx) return;
    minimapBase ??= drawMinimapBase(map);
    ctx.drawImage(minimapBase, 0, 0, minimap.width, minimap.height);
    if (minimapUnknown) ctx.drawImage(minimapUnknown, 0, 0, minimap.width, minimap.height);
    // The view's footprint: where the screen corners meet the ground.
    const corners = [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ].map(
      ([x, y]) =>
        groundPoint(x!, y!) ?? groundPoint(x!, height * 0.35 + (y! > 0 ? height * 0.65 : 0)),
    );
    const sx = minimap.width / cols;
    const sy = minimap.height / rows;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let ok = true;
    corners.forEach((p, i) => {
      if (!p) {
        ok = false;
        return;
      }
      const x = (((p.x % cols) + cols) % cols) * sx;
      const y = p.z * sy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (ok) {
      ctx.closePath();
      ctx.stroke();
    } else {
      const s = Math.max(4, (cam.dist / 2) * sx);
      ctx.strokeRect(cam.tx * sx - s, cam.tz * sy - s, s * 2, s * 2);
    }
  }

  // ---- frame loop ----
  let raf = 0;
  let last = performance.now();
  /** The last refresh of the screen, with a picture or without. */
  let refreshed = last;
  let frames = 0;
  let worst = 0;
  let statStart = performance.now();
  let lastMinimap = 0;
  /** How long the last picture spent on work that is spread over pictures (ms). */
  let workedMs = 0;
  let lastShadows = 0;
  /** Roads were being worked out in the last picture: there may be more to do. */
  let roadsBusy = false;
  let autoScale = true;
  /** Speed pass 5: the last picture was built behind a loading picture. */
  let wasCovered = false;
  // Graphics level (Settings): 'auto' is the full look with the render scale following the frame
  // rate; the fixed levels trade detail for speed.
  let graphics: 'auto' | 'high' | 'medium' | 'low' = opts.graphics ?? 'auto';
  /**
   * Phase 18a: on a computer that cannot keep up at all, 'auto' turns to the Low picture by
   * itself: at once when the browser draws without a graphics chip, else after two groups of
   * slow frames in a row (not for a single stall while something loads).
   */
  let struggling = noChip;
  let groupFrames = 0;
  let groupSlow = 0;
  let slowGroups = 0;
  const isLow = () => graphics === 'low' || (graphics === 'auto' && struggling);
  function watchSpeed(frameMs: number): void {
    if (graphics !== 'auto' || struggling) return;
    groupFrames++;
    if (frameMs > 120) groupSlow++;
    if (groupFrames < 8) return;
    slowGroups = groupSlow >= 4 ? slowGroups + 1 : 0;
    groupFrames = groupSlow = 0;
    if (slowGroups < 2) return;
    struggling = true;
    applyGraphics();
  }
  /** The lighter shaders of the Low level (and back). */
  function setLite(on: boolean): void {
    for (const m of [terrain.material, water.mesh.material, clouds.material] as THREE.Material[]) {
      m.defines ??= {};
      for (const [name, want] of [
        ['LITE', on],
        ['PLAIN', soft],
      ] as const) {
        if (name in m.defines === want) continue;
        if (want) m.defines[name] = 1;
        else delete m.defines[name];
        m.needsUpdate = true;
      }
    }
    for (const c of chunks) for (const m of [c.near, c.close]) if (m) m.castShadow = !on;
  }
  let townsLow: boolean | null = null;
  function applyGraphics(): void {
    const low = isLow();
    const wasSoft = soft;
    soft = isSoft(graphics);
    tellPage();
    if (!soft && !landWhole)
      wholeLand().catch((e: unknown) => console.warn('the finer land did not come', e));
    // (The mountains were built coarsely: they are made again as finely as this level has them.)
    if (wasSoft && !soft)
      for (const c of chunks) {
        if (!c.rugged) continue;
        if (c.shaping && !c.shaping.close) c.shaping = null;
        if (!c.near) continue;
        dropMesh(c, 'near');
        nearCache.splice(nearCache.indexOf(c), 1);
      }
    // (At once, not with the camera's next move: the shaders would be made a second time then.)
    sun.castShadow = !soft;
    if (!soft) buildMs = BUILD_MS;
    setLite(low);
    if (!soft && !photosAsked) showPhotos(loadGroundTextures());
    // Towns are plainer on Low: those already built are made again (Phase 18c).
    if (townsLow !== null && townsLow !== low) for (const [, o] of markerObjs) towns.renew(o);
    townsLow = low;
    post.setQuality(low ? 'low' : 'high');
    clouds.visible = !low;
    cloudShade.value = low ? 0 : 1;
    atmosphere.setLow(low);
    wildlife.setLow(low);
    traffic.wakes.group.visible = !low;
    // Frame and download budget on Low (Phase 14a): no building photographs, no undergrowth.
    if (low) void townSurfaces(false);
    else if (terrain.uniforms.uGroundOn.value) void townSurfaces(true);
    for (const p of smokeMeshes) p.visible = !low;
    sun.shadow.mapSize.set(
      graphics === 'medium' || low ? 1024 : 2048,
      graphics === 'medium' || low ? 1024 : 2048,
    );
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    autoScale = graphics === 'auto';
    sharpness.reset(
      graphics === 'high'
        ? maxScale
        : graphics === 'medium'
          ? Math.min(maxScale, 1.25)
          : low
            ? struggling
              ? minScale
              : 1
            : Math.min(maxScale, 1.5),
    );
    resize();
  }
  function frame(now: number): void {
    raf = requestAnimationFrame(frame);
    const gap = now - refreshed;
    refreshed = now;
    // Speed pass 5: the screen is asked for its own pace now and then (a few pictures are left out,
    // unless the app has just changed something: that is shown at once). Low does not depend on it.
    const judged = autoScale && !isLow();
    if (autoScale && sharpness.refresh(gap, rhythm.resting)) setSharpness();
    if (sharpness.listening) {
      if (judged && !rhythm.called) return rhythm.passOver();
      if (sharpness.unheard()) setSharpness();
    }
    // Speed pass 5: at rest most refreshes pass by without a picture. What is still to be built and
    // what moves the whole view must be named here; all other changes wake the map by themselves.
    if (keys.size) rhythm.touch();
    // (What is out of sight was left for later while a loading picture was in front.)
    if (wasCovered && !settling.covered) dirty = true;
    const working =
      settling.waited ||
      dirty ||
      roadsBusy ||
      borderWork !== null ||
      names.busy ||
      trafficStale ||
      (waysStale && cam.dist < WAYS_DIST);
    const moving =
      flight !== null ||
      cinematic !== null ||
      marches.active ||
      atmosphere.blending ||
      (judged && rhythm.covered === 'no' && sharpness.settling);
    rhythm.notBefore = soft ? (turns.next(now) ?? rhythm.notBefore) : -Infinity;
    if (!rhythm.draws(now, working, moving)) return;
    const since = now - last;
    last = now;
    // (After a rest the keys move the map on from now, not from the last picture.)
    const passed = rhythm.steady ? since : gap;
    const dt = Math.min(0.1, passed / 1000);
    // What a picture takes without such work of its own, or each would make the next one longer.
    const pictureMs = Math.max(0, passed - workedMs);
    workedMs = 0;
    if (soft) buildMs = workTime(pictureMs, 0.25);
    /** Does work that is spread over pictures, for its share of the time. */
    const spread = <T>(
      work: (until: number) => T,
      share: number,
      ms = settling.covered ? COVERED_MS : workTime(pictureMs, share),
    ): T => {
      const from = performance.now();
      const done = work(from + ms);
      workedMs += performance.now() - from;
      return done;
    };
    // Pictures left out on purpose say nothing about the computer, nor do those that are built in
    // big pieces behind a loading picture.
    if (rhythm.steady) worst = Math.max(worst, since);
    const measured = rhythm.steady && !settling.covered && !wasCovered;
    wasCovered = settling.covered;
    if (measured) {
      watchSpeed(since);
      if (autoScale && !rhythm.resting && sharpness.picture(since, lastWork)) setSharpness();
    }
    const began = performance.now();
    frames++;
    if (flight) stepFlight(now);
    // Keyboard panning, rotation and tilt.
    if (keys.size) {
      const step = ((PAN_SPEED * scrollPct) / 100) * dt * cam.dist * 0.8;
      let fx = 0;
      let fz = 0;
      if (keys.has('panUp')) fz -= 1;
      if (keys.has('panDown')) fz += 1;
      if (keys.has('panLeft')) fx -= 1;
      if (keys.has('panRight')) fx += 1;
      const c = Math.cos(cam.yaw);
      const s = Math.sin(cam.yaw);
      cam.tx += (fx * c + fz * s) * step;
      cam.tz += (-fx * s + fz * c) * step;
      if (keys.has('rotateLeft')) cam.yaw += dt * 1.2;
      if (keys.has('rotateRight')) cam.yaw -= dt * 1.2;
      if (keys.has('tiltUp')) cam.tilt = Math.min(0.6, cam.tilt + dt * 0.8);
      if (keys.has('tiltDown')) cam.tilt = Math.max(-0.4, cam.tilt - dt * 0.8);
      updateCamera();
    }
    if (pendingHover && opts.onHover) {
      const p = groundPoint(pendingHover.x, pendingHover.y);
      const t = p ? tileOfPoint(p) : null;
      const click = t && pick(pendingHover.x, pendingHover.y, 2, () => p);
      const hover = click ? { ...t, click } : null;
      const key = hover ? JSON.stringify(hover) : '';
      if (key !== lastHoverKey) {
        lastHoverKey = key;
        opts.onHover(hover);
      }
      pendingHover = null;
    }
    const clock = stillAt ?? now / 1000;
    water.uniforms.uTime.value = clock;
    riverTime.value = clock;
    cloudTime.value = clock;
    const lifeT = calm?.matches ? 40 : clock;
    swayTime.value = lifeT;
    smokeTime.value = lifeT;
    if (marches.active || marches.dusty) {
      // (What the last march has stirred up settles by itself: nothing else has to be placed for it.)
      if (marches.active) dirty = true;
      marches.update(now / 1000, smokeScale.value);
      marches.group.position.x = Math.round((cam.tx - cols / 2) / cols) * cols;
    }
    // Troops whose ship has just come in step ashore.
    for (const id of landings.ids()) {
      if (landings.waits(id, sailingIn)) continue;
      const o = armyObjs.get(id);
      if (o) o.obj.visible = true;
      dirty = true;
    }
    if (settling.covered) atmosphere.finish(now);
    atmosphere.update(
      now,
      cam.tx,
      cam.tz,
      cam.dist,
      politicalOn || cinematic ? 0 : 1 - paperMix.value,
    );
    if (stillAt !== null) weatherTime.value = fxTime.value = stillAt;
    const under =
      Math.min(map.rows - 1, Math.max(0, Math.floor(cam.tz))) * cols +
      (((Math.floor(cam.tx) % cols) + cols) % cols);
    falling.update(
      now / 1000,
      { x: cam.tx, y: groundAt(field, cam.tx, cam.tz), z: cam.tz },
      cam.dist,
      marchGround(under),
      !isLow() && !calm?.matches && !politicalOn && !cinematic && stillAt === null,
    );
    setSquallScale(smokeScale.value);
    // Roads are routed a few at a time; travellers walk their routes close in. (Speed pass 5: their
    // ways are old only when one has been found, not in every step of drawing the roads. A loading
    // picture waits for the first roads in sight, and all others wait for it to go.)
    const roadNews = !settling.covered
      ? roads.work(3)
      : roadShow.value > 0.05
        ? roads.hurry(inSight, COVERED_MS)
        : null;
    roadsBusy = roadNews !== null;
    if (roadNews?.ways) trafficStale = waysStale = true;
    if (roadNews?.drawn) dirty = true;
    if (borderWork) {
      // (More of a slow computer's long pictures, or its borders would lag seconds behind.)
      const work = borderWork;
      const step = spread((until) => {
        let s = work.next();
        while (!s.done && performance.now() < until) s = work.next();
        return s;
      }, 0.25);
      if (step.done) {
        borderWork = null;
        showBorders(step.value);
        dirty = true;
      }
    }
    // (After the borders: a new frontier shows before the names move.)
    if (
      names.busy &&
      !borderWork &&
      spread((until) => names.step(until), names.missing ? 0.3 : 0.15)
    )
      dirty = true;
    // (These are not waited for behind a loading picture.)
    if (spread((until) => tradeLines.work(until), 0.25, workTime(pictureMs, 0.25))) dirty = true;
    if (trafficStale && now - trafficBuilt > 700) {
      trafficBuilt = now;
      rebuildTraffic();
      tradeLines.roadsChanged();
      roadsBusy = true; // (New sea routes may have been asked for.)
    }
    if (waysStale && cam.dist < WAYS_DIST && now - waysBuilt > 900) {
      waysBuilt = now;
      rebuildWays();
    }
    traffic.update(lifeT, cam.tx, cam.tz, Math.max(14, cam.dist * 1.3), cam.dist < 75);
    wayfarers.update(lifeT, cam.tx, cam.tz, Math.max(8, cam.dist), cam.dist < 38, isLow());
    wildlife.setStill(calm?.matches === true);
    wildlife.update(lifeT, cam.tx, cam.tz, cam.dist, !politicalOn);
    tradeTime.value = clock;
    clearWoods(since / 1000);
    const pulse = (Math.sin(now / 260) + 1) / 2;
    for (const [, a] of alertObjs) {
      if (a.kind === 'siege') {
        const ring = a.obj.children[0] as THREE.Mesh | undefined;
        if (ring) {
          ring.scale.setScalar((1 + pulse * 0.6) * ringScale());
          // Phase 14b: close in, the camp shows the siege; the warning ring steps back.
          const close = Math.min(
            1,
            Math.max(0, (cam.dist - MODEL_DIST * 0.35) / (MODEL_DIST * 0.5)),
          );
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.18 + close * 0.67;
        }
      } else if (now - a.start > 4000) a.obj.visible = false;
      else a.obj.scale.setScalar(ringScale());
    }
    // A rioting town's ring pulses more slowly than a siege's, and steps back close in.
    for (const [, a] of moodObjs) {
      if (a.mood !== 'riot') continue;
      const ring = a.obj.children[0] as THREE.Mesh | undefined;
      if (!ring) continue;
      ring.scale.setScalar((1 + ((Math.sin(now / 420) + 1) / 2) * 0.35) * ringScale());
      const close = Math.min(1, Math.max(0, (cam.dist - MODEL_DIST * 0.35) / (MODEL_DIST * 0.5)));
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.15 + close * 0.6;
    }
    // Speed pass 5: the sun's shadows are drawn again whenever anything has changed. While only
    // walkers, carts and ships move, fewer do, but not while the sharpness is being judged: lighter
    // pictures now and then would mislead it.
    if (
      dirty ||
      !rhythm.still ||
      (judged && !rhythm.resting && !sharpness.proved) ||
      now - lastShadows > SHADOW_MS ||
      !sun.shadow.map
    ) {
      lastShadows = now;
      // (Beyond that nothing of them is seen, see `updateCamera`.)
      sun.shadow.needsUpdate = cam.dist < 60 || !sun.shadow.map;
    }
    if (dirty) {
      // Cleared first: the steps below may ask for another pass (work spread over frames).
      dirty = false;
      manageChunks();
      placeAll();
      layoutLabels();
    }
    post.render();
    if (soft) turns.ordered(now);
    for (const f of fading)
      if (!f.drawn && f.o.visible && f.o.children.some((o) => o.visible)) f.drawn = true;
    // (While the player looks on, roads and towns come when they are ready, as they always did. A
    // town that its worker still builds is missing too.)
    const whole =
      !dirty &&
      !borderWork &&
      !names.busy &&
      photosThere &&
      !roadsBusy &&
      towns.count.waiting === 0;
    if (now - lastMinimap > 250 || (whole && settling.covered)) {
      lastMinimap = now;
      drawMinimap();
    }
    lastWork = performance.now() - began;
    settling.drawn(whole);
  }
  updateCamera();
  /**
   * Speed pass 5: the first picture waits for its shaders, which the browser makes beside the page
   * (asked for at once, they held the page up, for seconds on some computers).
   */
  let begun = false;
  function beginDrawing(): void {
    if (begun) return;
    begun = true;
    last = refreshed = performance.now();
    raf = requestAnimationFrame(frame);
  }

  /** Phase 12b: realm pattern per region index (colour-blind mode), kept across palette fills. */
  let regionPatterns: readonly (number | null)[] | null = null;
  function fillPalette(regionColors: readonly (string | null)[]): void {
    const data = overlays.palette.image.data as Uint8Array;
    const w = overlays.palette.image.width;
    data.fill(0);
    const c = new THREE.Color();
    regionColors.forEach((css, i) => {
      if (!css || i >= w) return;
      c.set(css);
      data[i * 4] = Math.round(c.r * 255);
      data[i * 4 + 1] = Math.round(c.g * 255);
      data[i * 4 + 2] = Math.round(c.b * 255);
      data[i * 4 + 3] = 255;
    });
    // Second row: the pattern number, or 255 for none.
    for (let i = 0; i < w; i++) data[(w + i) * 4] = regionPatterns?.[i] ?? 255;
    writeRealms();
  }
  /** Which realm holds each region, and the numbers the shader knows the realms by (1, 2, …). */
  let regionRealms: readonly (string | null)[] = [];
  const realmNos = new Map<string, number>();
  let litRealm: string | null = null;
  function writeRealms(): void {
    const data = overlays.palette.image.data as Uint8Array;
    const w = overlays.palette.image.width;
    for (let i = 0; i < w; i++) {
      const no = realmNos.get(regionRealms[i] ?? '') ?? 0;
      data[(w + i) * 4 + 1] = no & 255;
      data[(w + i) * 4 + 2] = no >> 8;
    }
    overlays.palette.needsUpdate = true;
  }
  function lightRealm(): void {
    terrain.uniforms.uPoliticalLit.value = realmNos.get(litRealm ?? '') ?? 0;
  }

  // Smoke over the towns (two copies, one each side of the date line, like the borders).
  let smokeMeshes: THREE.Points[] = [];
  const smokeGroup = new THREE.Group();
  fxRoot.add(smokeGroup);
  fading.push({ o: smokeGroup, show: smokeShow, least: 0, drawn: false });
  let smokeKey = '';
  function rebuildSmoke(list: readonly Marker[]): void {
    const sources = list
      .filter((m) => (m.look?.tier ?? (m.major ? 4 : 2)) >= 2)
      .map((m, i) => ({
        x: m.col + 0.5,
        y: 0,
        z: m.row + 0.5,
        // A freshly sacked town (Phase 14a) still smoulders: more smoke for a year and a half.
        count:
          Math.min(7, Math.max(1, Math.round(((m.look?.tier ?? 2) - 1) * 1.4))) +
          ((m.look?.sackedYearsAgo ?? 99) < 1.5 ? 4 : 0),
        seed: i * 131 + m.col * 7 + m.row,
        spread: townRadius(m.look?.tier ?? 2) * 0.8,
      }));
    const key = sources.map((s) => `${s.x},${s.z},${s.count}`).join(';');
    if (key === smokeKey) return;
    smokeKey = key;
    for (const s of sources) s.y = groundAt(field, s.x, s.z);
    for (const p of smokeMeshes) smokeGroup.remove(p);
    smokeMeshes[0]?.geometry.dispose();
    (smokeMeshes[0]?.material as THREE.Material | undefined)?.dispose();
    smokeMeshes = [];
    const pts = buildSmoke(sources);
    if (!pts) return;
    const twin = new THREE.Points(pts.geometry, pts.material);
    twin.renderOrder = pts.renderOrder;
    for (const p of [pts, twin]) wholeWorldBall(p, cols, rows);
    smokeMeshes = [pts, twin];
    smokeGroup.add(pts, twin);
  }

  // ---- the MapView interface ----
  const view: MapView & {
    tileAt(x: number, y: number): { col: number; row: number } | null;
    debugPath(): number;
    debugTrade(): number;
    debugNames(): readonly PlacedName[];
    debugSigns(): ({ id: string } & Sign)[];
    debugArmies(): { id: string; x: number; z: number }[];
    debugAgents(): { id: string; x: number; z: number; walking: boolean }[];
    debugMarches(): number;
    debugTowns(): { waiting: number; standing: number };
    debugPuffs(): number;
    debugGfx(o: {
      dpr?: number;
      post?: boolean;
      clouds?: boolean;
      samples?: number;
      borders?: boolean;
      names?: boolean;
      water?: boolean;
      terrain?: boolean;
      trees?: boolean;
      shadows?: boolean;
      fog?: boolean;
      /**
       * Screenshots: clouds, water, ships and all else that moves by itself as at this second, and no
       * rain or snow in the air (null: moving).
       */
      still?: number | null;
      /** Screenshots: all towns whole, or all in the plain form for far away (null: by distance). */
      towns?: 'whole' | 'plain' | null;
      /** Screenshots: famous buildings as they stood in this year (null: the game's year). */
      year?: number | null;
      /** Screenshots: show every town as sacked this many years ago (null: as they are). */
      ruins?: number | null;
      prosperity?: number | null;
      /** Screenshots: show this town under siege (null: as it is). */
      siege?: string | null;
      siegeWorks?: number;
      /** Screenshots: show these towns content or rioting. */
      moods?: Record<string, 'content' | 'riot'>;
    }): void;
  } = {
    /** Tests and measuring: switch parts of the graphics on and off. */
    debugGfx(o) {
      if (o.dpr !== undefined) {
        // A fixed render scale (the automatic one is switched off while measuring).
        autoScale = false;
        sharpness.reset(o.dpr);
        resize();
      }
      if (o.post !== undefined) post.setQuality(o.post ? 'high' : 'low');
      if (o.clouds !== undefined) {
        clouds.visible = o.clouds;
        // (Their shadows too, until the camera moves.)
        cloudShade.value = o.clouds && !politicalOn && !isLow() ? 1 : 0;
      }
      if (o.still !== undefined) stillAt = o.still;
      if (o.samples !== undefined) post.setSamples(o.samples);
      if (o.names !== undefined) names.setHidden(!o.names);
      if (o.borders !== undefined) for (const m of borderMeshes) m.visible = o.borders;
      if (o.water !== undefined) water.mesh.visible = o.water;
      if (o.terrain !== undefined) chunkRoot.visible = o.terrain;
      if (o.trees !== undefined) treesOff = !o.trees;
      if (o.towns !== undefined) towns.only = o.towns;
      if (o.shadows !== undefined) sun.castShadow = o.shadows;
      if (o.fog === false) {
        terrain.uniforms.uFogOn.value = 0;
        water.uniforms.uFogOn.value = 0;
        fogNow = undefined;
      }
      if (o.siege !== undefined || o.moods !== undefined) {
        if (o.siege !== undefined) debugSiege = o.siege;
        if (o.siegeWorks !== undefined) debugWorks = o.siegeWorks;
        if (o.moods !== undefined) debugMoods = o.moods;
        view.setMarkers(realMarkers);
      }
      if (o.ruins !== undefined || o.prosperity !== undefined) {
        if (o.ruins !== undefined) debugRuins = o.ruins;
        if (o.prosperity !== undefined) debugProsperity = o.prosperity;
        // Build every town again with (or without) the ruins.
        for (const [, mo] of markerObjs) towns.drop(mo);
      }
      if (o.year !== undefined) {
        const before = debugYear ?? year;
        debugYear = o.year;
        restage(before);
      }
      dirty = true;
    },
    /** Tests: how many armies and fleets are marching now (Phase 14b). */
    debugMarches() {
      return marches.count;
    },
    /** Tests and screenshots: towns in view still to be built, and town models standing. */
    debugTowns() {
      return towns.count;
    },
    /** Tests: dust puffs and snow marks made so far (Phase 14b). */
    debugPuffs() {
      return marches.puffsMade;
    },
    /** Tests and screenshots: where the armies stand (world x/z). */
    debugArmies() {
      return [...armyObjs].map(([id, o]) => ({ id, x: o.x, z: o.z }));
    },
    /** Tests and screenshots: where the agents are drawn, and whether they are walking. */
    debugAgents() {
      return [...agentObjs].map(([id, o]) => ({
        id,
        x: o.x,
        z: o.z,
        walking: o.obj.userData['walking'] === true,
      }));
    },
    /** Tests: where in the picture the flags and plates of armies and fleets are. */
    debugSigns() {
      return armyField
        .signs(project)
        .flatMap(({ o, sign }) =>
          [...armyObjs].filter(([, x]) => x.obj === o).map(([id]) => ({ id, ...sign })),
        );
    },
    /** Tests and pictures: the names now written on the map. */
    debugNames() {
      return names.group.visible ? names.placed : [];
    },
    /** Tests: how many trade routes are drawn. */
    debugTrade() {
      return tradeList ? tradeList.length : 0;
    },
    /** Tests: whether a route preview is drawn, and with how many points. */
    debugPath() {
      return pathObj ? pathObj.children.length : 0;
    },
    /** Tests and tools: the tile under a screen point. */
    tileAt(x, y) {
      const p = groundPoint(x, y);
      return p ? tileOfPoint(p) : null;
    },
    setMarkers(given) {
      realMarkers = given;
      // Screenshots only (debugGfx siege): one town shown under siege.
      const sieged = debugSiege
        ? given.map((m) =>
            m.id === debugSiege
              ? {
                  ...m,
                  besieged: true,
                  siegeColor: '#8c2d22',
                  siegeWorks: debugWorks,
                  ...(m.look ? { siegeGroup: m.look.group } : {}),
                }
              : m,
          )
        : given;
      const list = Object.keys(debugMoods).length
        ? sieged.map((m) => (debugMoods[m.id] ? { ...m, mood: debugMoods[m.id] } : m))
        : sieged;
      rebuildSmoke(list);
      roads.setTowns(list.map((m) => ({ col: m.col, row: m.row, tier: m.look?.tier })));
      wildlife.setTowns(list);
      markers = [...list];
      calmClouds();
      waysStale = true;
      const keep = new Set(list.map((m) => m.id));
      for (const [id, o] of markerObjs)
        if (!keep.has(id)) {
          towns.drop(o);
          settlementRoot.remove(o.obj);
          markerObjs.delete(id);
        }
      for (const m of list) {
        const old = markerObjs.get(m.id);
        const key = `${m.color}|${JSON.stringify(m.look ?? null)}|${m.major}`;
        if (old && old.obj.userData['key'] === key) continue;
        const x = m.col + 0.5;
        const z = m.row + 0.5;
        const y = groundAt(field, x, z);
        if (old && old.x === x && old.z === z && old.y === y) {
          old.obj.userData['key'] = key;
          old.obj.userData['marker'] = m;
          towns.renew(old);
          continue;
        }
        if (old) {
          towns.drop(old);
          settlementRoot.remove(old.obj);
        }
        // The model itself is built when the camera comes near (see towns.ts).
        const obj = new THREE.Group();
        obj.userData['key'] = key;
        obj.userData['marker'] = m;
        obj.position.set(x, y, z);
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
        settlementRoot.add(obj);
        markerObjs.set(m.id, towns.add(obj, x, y, z));
      }
      // Sieges and captures (owner request, Phase 7).
      for (const m of list) {
        const o = markerObjs.get(m.id)!;
        const has = alertObjs.get(m.id);
        const stage = siegeStage(m.siegeWorks ?? 60);
        if (m.besieged && (!has || has.kind !== 'siege' || has.obj.userData['works'] !== stage)) {
          if (has) takeOff(has.obj);
          const ring = siegeRing(0xff4a2e);
          ring.position.set(o.x, o.y + 0.08, o.z);
          ring.userData['x'] = o.x;
          // Phase 14b: the besiegers' camp (tents, engines, campfires) around the town.
          let seed = 0;
          for (const ch of m.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
          const camp = siegeCamp(
            field,
            o.x,
            o.z,
            townRadius(m.look?.tier ?? 2),
            m.siegeColor ?? '#7a2a22',
            seed,
            m.siegeWorks,
            m.siegeGroup,
          );
          ring.userData['works'] = stage;
          // (Soldiers, January 2027: who is in the camp, `placeCrew`.)
          ring.userData['camp'] = {
            spots: camp.userData['spots'] as CampSpots,
            color: m.siegeColor ?? '#7a2a22',
            seed,
          } satisfies Camp;
          camp.position.set(-o.x, -(o.y + 0.08), -o.z);
          ring.add(camp);
          fxRoot.add(ring);
          alertObjs.set(m.id, { obj: ring, kind: 'siege', start: performance.now() });
        } else if (!m.besieged && m.flash && has?.color !== m.flash) {
          // (Another colour: it has fallen again, with no other news between.)
          if (has) takeOff(has.obj);
          const ring = siegeRing(new THREE.Color(m.flash).getHex());
          ring.position.set(o.x, o.y + 0.08, o.z);
          ring.userData['x'] = o.x;
          fxRoot.add(ring);
          const start = performance.now();
          alertObjs.set(m.id, { obj: ring, kind: 'flash', start, color: m.flash });
        } else if (!m.besieged && !m.flash && has) {
          takeOff(has.obj);
          alertObjs.delete(m.id);
        }
      }
      // Phase 17b-2 (N10): content and rioting towns (a siege's camp takes the place of the mood).
      for (const m of list) {
        const o = markerObjs.get(m.id)!;
        const want = m.besieged ? undefined : m.mood;
        const has = moodObjs.get(m.id);
        if (has && has.mood === want) continue;
        if (has) {
          takeOff(has.obj);
          moodObjs.delete(m.id);
        }
        if (!want) continue;
        let seed = 7;
        for (const ch of m.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
        const holder = want === 'riot' ? siegeRing(0xff9a2e) : new THREE.Group();
        holder.position.set(o.x, o.y + 0.08, o.z);
        holder.userData['x'] = o.x;
        // (Speed pass 4: made when the town itself is first shown, not for the whole world at once.)
        const radius = townRadius(m.look?.tier ?? 2);
        holder.userData['dress'] = () => {
          delete holder.userData['dress'];
          const dress = townMood(field, o.x, o.z, radius, want, seed);
          dress.position.set(-o.x, -(o.y + 0.08), -o.z);
          holder.add(dress);
        };
        fxRoot.add(holder);
        moodObjs.set(m.id, { obj: holder, mood: want });
      }
      for (const [id, a] of moodObjs)
        if (!markerObjs.has(id)) {
          takeOff(a.obj);
          moodObjs.delete(id);
        }
      signs.set(list);
      roles = new Map(list.map((m) => [m.id, signRole(m)]));
      dots = signs;
      dirty = true;
    },
    setSelected(id) {
      selected = id;
      dirty = true;
    },
    setArmies(list) {
      told = list;
      pendingHover ??= resting;
      armies = [...list];
      calmClouds();
      const now = performance.now() / 1000;
      const keep = new Set(list.map((a) => a.id));
      for (const [id, o] of armyObjs) {
        // (Who walks into a town or to another army does so to the end, whatever is ordered meanwhile.)
        if (keep.has(id) || (o.obj.userData['ghost'] && marches.ahead(id, now).length)) continue;
        marches.stop(id);
        dropArmy(o.obj);
        armyObjs.delete(id);
      }
      // Armies in a town are drawn on dry ground beside its walls, fleets afloat beside them.
      const towns = new Map(markers.map((m) => [`${m.col},${m.row}`, m]));
      const wallsAt = (col: number, row: number) =>
        townRadius(towns.get(`${col},${row}`)?.look?.tier ?? 2);
      const placeOf = (a: ArmyMarker) =>
        towns.has(`${a.col},${a.row}`)
          ? besideTown(field, a.col + 0.5, a.row + 0.5, wallsAt(a.col, a.row), a.fleet ?? false)
          : clearOfWalls(
              field,
              a.col + 0.5,
              a.row + 0.5,
              a.fleet ?? false,
              [-1, 0, 1].flatMap((dr) =>
                [-1, 0, 1].flatMap((dc) => {
                  const m = towns.get(`${a.col + dc},${a.row + dr}`);
                  return m
                    ? [{ x: m.col + 0.5, z: m.row + 0.5, walls: wallsAt(m.col, m.row) }]
                    : [];
                }),
              ),
            );
      /** Where a walk ends: who joins a garrison goes into the town. */
      const endOf = (a: ArmyMarker) =>
        a.ghost && towns.has(`${a.col},${a.row}`) ? { x: a.col + 0.5, z: a.row + 0.5 } : placeOf(a);
      /** Adds the next place of a walk, unwrapped across the east–west seam (the short way). */
      const goOn = (pts: MarchPoint[], x: number, z: number, t: { col: number; row: number }) =>
        pts.push({
          x: x + Math.round((pts.at(-1)!.x - x) / cols) * cols,
          z,
          tile: t.row * cols + t.col,
        });
      /** The way of an army along its trail, from where its figures are now to `end`. */
      const wayFrom = (
        id: string,
        old: { obj: THREE.Object3D; x: number; z: number },
        trail: readonly { col: number; row: number }[],
        end: { x: number; z: number },
      ) => {
        // Still on the way of the last order: on from there, by way of what is left of it.
        const left = marches.ahead(id, now);
        const from = left.length ? tileOfPoint(new THREE.Vector3(old.x, 0, old.z)) : trail[0]!;
        const pts: MarchPoint[] = [{ x: old.x, z: old.z, tile: from.row * cols + from.col }];
        pts.push(...left);
        // (Troops new from a garrison begin at the walls: squares inside them are behind them.)
        const next = (old.obj.userData['next'] as number | undefined) ?? 1;
        delete old.obj.userData['next'];
        for (const t of trail.slice(next, -1)) goOn(pts, t.col + 0.5, t.row + 0.5, t);
        goOn(pts, end.x, end.z, trail.at(-1)!);
        return pts;
      };
      // Speed pass 4: figures that would look the same are moved, not made again.
      const looksOf = (a: ArmyMarker) =>
        `${isLow()}|${JSON.stringify({
          ...a,
          col: 0,
          row: 0,
          trail: undefined,
          setOut: undefined,
          ashore: undefined,
          emblem: undefined,
        })}`;
      // Owner request (30 December 2026): troops new from a garrison come out of their town, at the
      // walls on the side of their way. Once only: a band that has already gone into the next town
      // is not seen again, and a map just opened shows everyone in their place.
      const leaving = new Set(list.filter((a) => a.setOut).map((a) => a.id));
      for (const id of [...walkedOut]) if (!leaving.has(id)) walkedOut.delete(id);
      for (const a of list) {
        const trail = a.setOut ? a.trail : undefined;
        if (!trail || trail.length < 2 || walkedOut.has(a.id)) continue;
        walkedOut.add(a.id);
        if (!armiesTold || armyObjs.has(a.id)) continue;
        const t = trail[0]!;
        const way: MarchPoint[] = [{ x: t.col + 0.5, z: t.row + 0.5, tile: -1 }];
        for (const p of trail.slice(1, -1)) goOn(way, p.col + 0.5, p.row + 0.5, p);
        const end = endOf(a);
        goOn(way, end.x, end.z, a);
        const at = wayOut(way, wallsAt(t.col, t.row));
        const obj = lazyArmy(a);
        const y = groundAt(field, at.x, at.z);
        obj.userData['looks'] = looksOf(a);
        obj.userData['emblem'] = a.emblem;
        obj.userData['tile'] = `${t.col},${t.row}`;
        obj.userData['next'] = at.next;
        obj.position.set(at.x, y, at.z);
        armyRoot.add(obj);
        armyObjs.set(a.id, { obj, x: at.x, z: at.z, y });
      }
      const first = !armiesTold;
      armiesTold = true;
      for (const a of list) {
        const old = armyObjs.get(a.id);
        const trail = a.trail;
        const from = old?.obj.userData['tile'] as string | undefined;
        const follows =
          !!trail && trail.length >= 2 && from === `${trail[0]!.col},${trail[0]!.row}`;
        // Phase 17a (M3): an army that merged into another walks there, then leaves the map.
        if (a.ghost) {
          if (!old || old.obj.userData['ghost']) continue;
          const gone = () => {
            dropArmy(old.obj);
            if (armyObjs.get(a.id) === old) armyObjs.delete(a.id);
            dirty = true;
          };
          old.obj.userData['ghost'] = true;
          if (!follows) {
            marches.stop(a.id);
            gone();
            continue;
          }
          const here = { x: old.x, z: old.z, y: old.y };
          const pts = wayFrom(a.id, old, trail, endOf(a));
          marches.stop(a.id);
          Object.assign(old, here);
          marches.start(a.id, old.obj, old, pts, false, now, gone);
          continue;
        }
        const key = JSON.stringify(a);
        if (old && old.obj.userData['key'] === key) continue;
        const tile = `${a.col},${a.row}`;
        const looks = looksOf(a);
        const same =
          !!old &&
          !old.obj.userData['ghost'] &&
          old.obj.userData['looks'] === looks &&
          old.obj.userData['emblem'] === a.emblem;
        const note = (obj: THREE.Object3D) =>
          Object.assign(obj.userData, { key, looks, tile, emblem: a.emblem });
        // An order to somebody else, or the next turn, does not end a walk under way: it goes on.
        if (old && !old.obj.userData['ghost'] && from === tile && marches.ahead(a.id, now).length) {
          if (!same) {
            const obj = lazyArmy(a);
            obj.position.copy(old.obj.position);
            armyRoot.add(obj);
            marches.dress(a.id, obj, now);
            dropArmy(old.obj);
            old.obj = obj;
          }
          note(old.obj);
          continue;
        }
        const { x, z } = placeOf(a);
        const y = groundAt(field, x, z);
        // Phase 14b: a route that starts where the army was drawn is walked, not jumped.
        const end = trail?.at(-1);
        const pts =
          old && follows && end!.col === a.col && end!.row === a.row
            ? wayFrom(a.id, old, trail, { x, z })
            : null;
        const start = old ? { x: old.x, z: old.z, y: old.y } : null;
        if (old) {
          marches.stop(a.id);
          if (!same) dropArmy(old.obj);
        }
        const obj = same ? old.obj : lazyArmy(a);
        // (Soldiers go on facing the way they came.)
        if (old && !same && !a.fleet) obj.rotation.y = old.obj.rotation.y;
        note(obj);
        obj.position.set(x, y, z);
        armyRoot.add(obj);
        const entry = { obj, x, z, y };
        armyObjs.set(a.id, entry);
        if (pts && start) {
          Object.assign(entry, start);
          obj.position.set(start.x, start.y, start.z);
          marches.start(a.id, obj, entry, pts, !!a.fleet, now);
        }
      }
      // (After the ships have set off: who came off one waits for it.)
      landings.told(list, first, sailingIn);
      for (const [id, o] of armyObjs) o.obj.visible = !landings.waits(id, sailingIn);
      dirty = true;
    },
    forgetWalks() {
      // (Who is only there while they walk is taken off the map at the end of the walk.)
      for (const id of [...armyObjs.keys(), ...agentObjs.keys()]) marches.stop(id);
      walkedOut.clear();
      landings.forget();
      for (const o of armyObjs.values()) o.obj.visible = true;
      // (The next list is the first of its game: whoever is in it is already there.)
      armiesTold = false;
      dirty = true;
    },
    setSelectedArmy(id) {
      selectedArmy = id;
      dirty = true;
    },
    refreshRivers(tiles) {
      // Phase 17c-1 (J1): rebuilt from the map's flags as chunks come near again; since Phase 18a
      // the valleys move with the rivers, so the ground near the camera is built again too.
      if (!setRivers(map, field)) return;
      refreshLandTextures(landTex, field.form!);
      for (const c of chunks) {
        c.planting = null;
        // (A mesh half built, and the finest one of the mountains, know only the old valleys.)
        c.shaping = null;
        dropMesh(c, 'near');
        dropMesh(c, 'close');
        for (const k of ['rivers', 'trees', 'under'] as const) {
          const o = c[k];
          if (!o) continue;
          chunkRoot.remove(o);
          if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
          else if (k === 'trees' || k === 'under') freeWoods(o);
          c[k] = null;
        }
      }
      nearCache.length = 0;
      closeCache.length = 0;
      wildlife.forgetTowns();
      wildlife.setTowns(markers);
      roads.relay();
      bridges.renew(true);
      tradeLines.groundChanged();
      names.landChanged();
      // Speed pass 4: the map shows sooner than it did, so towns beside such a river may already
      // stand on the ground as it was; they are built again.
      const beside = new Set<number>();
      for (const t of tiles)
        for (let dr = -RIVERSIDE; dr <= RIVERSIDE; dr++)
          for (let dc = -RIVERSIDE; dc <= RIVERSIDE; dc++) beside.add(t + dr * cols + dc);
      for (const [, o] of markerObjs) {
        const mk = o.obj.userData['marker'] as Marker;
        if (beside.has(mk.row * cols + mk.col)) towns.renew(o);
      }
      dirty = true;
    },
    setYear(now) {
      const before = debugYear ?? year;
      year = now;
      restage(before);
    },
    setCauseways(list) {
      const key = JSON.stringify(list);
      if (key === causewayKey) return;
      causewayKey = key;
      if (causewayObj) {
        takeOff(causewayObj);
        causewayObj = null;
      }
      if (list.length) {
        causewayObj = causewayMesh(list, field);
        fxRoot.add(causewayObj);
      }
      dirty = true;
    },
    setPathPreview(path: PathPreview | null) {
      if (pathObj) {
        fxRoot.remove(pathObj);
        pathObj = null;
      }
      if (path && path.tiles.length) {
        pathObj = pathMesh(path, field, cols);
        fxRoot.add(pathObj);
      }
      dirty = true;
    },
    setAgents(list) {
      agents = [...list];
      const keep = new Set(list.map((a) => a.id));
      for (const [id, o] of agentObjs)
        if (!keep.has(id)) {
          marches.stop(id);
          agentRoot.remove(o.obj);
          agentObjs.delete(id);
        }
      takeSlots(agentSlots, list);
      const towns = new Map(markers.map((m) => [`${m.col},${m.row}`, m]));
      const now = performance.now() / 1000;
      for (const a of list) {
        const tile = `${a.col},${a.row}`;
        const town = towns.get(tile);
        const spot = agentPlace(
          field,
          a.col + 0.5,
          a.row + 0.5,
          town ? townRadius(town.look?.tier ?? 2) : 0,
          agentSlots.get(a.id)!.slot,
        );
        let o = agentObjs.get(a.id);
        const from = o?.obj.userData['tile'] as string | undefined;
        if (!o) {
          const obj = new THREE.Group();
          agentRoot.add(obj);
          o = { obj, x: spot.x, z: spot.z, y: 0 };
          agentObjs.set(a.id, o);
        }
        // The same figure throughout, so that nothing but a new place ends a walk under way.
        if (o.obj.userData['look'] !== agentLook(a)) dressAgent(o.obj, a);
        o.obj.userData['tile'] = tile;
        if (from === tile && marches.ahead(a.id, now).length) continue;
        const trail = a.trail;
        const walks =
          from !== undefined &&
          from !== tile &&
          trail &&
          trail.length >= 2 &&
          from === `${trail[0]!.col},${trail[0]!.row}`;
        if (!walks) {
          marches.stop(a.id);
          const y = groundAt(field, spot.x, spot.z);
          Object.assign(o, { x: spot.x, z: spot.z, y });
          o.obj.position.set(spot.x, y, spot.z);
          continue;
        }
        // Owner request (27 December 2026): agents walk their route like an army. One still on the
        // way goes on from where they are, by way of what is left of the last order.
        const pts: MarchPoint[] = [
          { x: o.x, z: o.z, tile: trail[0]!.row * cols + trail[0]!.col },
          ...marches.ahead(a.id, now),
        ];
        const go = (x: number, z: number, t: { col: number; row: number }) => {
          // Unwrapped across the east–west seam, so the walk takes the short way.
          const prev = pts[pts.length - 1]!.x;
          pts.push({
            x: x + Math.round((prev - x) / cols) * cols,
            z,
            tile: t.row * cols + t.col,
          });
        };
        for (const t of trail.slice(1, -1)) go(t.col + 0.5, t.row + 0.5, t);
        go(spot.x, spot.z, a);
        const here = { x: o.x, z: o.z, y: o.y };
        marches.stop(a.id);
        Object.assign(o, here);
        marches.start(a.id, o.obj, o, pts, false, now, undefined, true);
      }
      dirty = true;
    },
    setSelectedAgent(id) {
      selectedAgent = id;
      dirty = true;
    },
    setFog(visible) {
      // Speed pass 4: most orders change nothing in sight, and nearly none what is known at all.
      const before = fogNow;
      if (
        before !== undefined &&
        (before && visible ? sameBytes(before, visible) : before === visible)
      )
        return;
      fogNow = visible;
      const sameLand = !!before && !!visible && sameUnknown(before, visible);
      if (!sameLand) {
        minimapUnknown = paintUnknown(visible, cols, rows);
        names.setSight(visible);
      }
      if (!visible) {
        terrain.uniforms.uFogOn.value = 0;
        water.uniforms.uFogOn.value = 0;
      } else {
        const img = overlays.fog.image.data as Uint8Array;
        // 255 in sight, 100 known but out of sight, 0 never known (Phase 17c-3).
        for (let i = 0; i < visible.length; i++)
          img[i] = visible[i] === 1 ? 255 : visible[i] === 2 ? 0 : 100;
        overlays.fog.needsUpdate = true;
        if (!sameLand) {
          // The old-chart look of never-known ground (owner request, 6 December 2026).
          (overlays.known.image.data as Uint8Array).set(knownField(visible, cols, rows));
          overlays.known.needsUpdate = true;
          const grid = beastGrid(visible, cols, rows);
          (overlays.beastGrid.image.data as Uint8Array).set(grid.data);
          overlays.beastGrid.needsUpdate = true;
        }
        terrain.uniforms.uFogOn.value = 1;
        water.uniforms.uFogOn.value = 1;
      }
      dirty = true;
    },
    screenPositionOfAgent(id) {
      const o = agentObjs.get(id);
      if (!o) return null;
      const s = project(o.x, o.y + 0.06 * o.obj.scale.y, o.z);
      return s.on ? { x: s.x, y: s.y } : null;
    },
    flyTo(stops, o = {}) {
      if (!stops.length) {
        flight = null;
        return;
      }
      flight = {
        stops: stops.map((x) => ({
          tx: x.col + 0.5,
          tz: x.row + 0.5,
          dist: distForPpt(x.ppt),
          yaw: x.yaw ?? 0,
        })),
        leg: 0,
        from: { tx: cam.tx, tz: cam.tz, dist: cam.dist, yaw: cam.yaw },
        t0: performance.now(),
        sec: o.sec ?? 3,
        loop: o.loop ?? false,
        locked: o.locked ?? false,
      };
    },
    stopFlight() {
      flight = null;
    },
    settled(covered) {
      return settling.wait(covered);
    },
    setCinematic(mode) {
      cinematic = mode;
      applyCinematic();
    },
    flying() {
      return flight !== null;
    },
    centerOn(col, row, p) {
      flight = null;
      cam.tx = col + 0.5;
      cam.tz = row + 0.5;
      if (p) cam.dist = distForPpt(p);
      updateCamera();
    },
    attachMinimap(c) {
      minimap?.removeEventListener('pointerdown', minimapDown);
      minimap = c;
      c?.addEventListener('pointerdown', minimapDown);
    },
    setSnow(levels: SnowLevels) {
      snowNow = { north: levels.north, south: levels.south };
      // Blends over a few seconds in the frame loop (atmosphere.ts).
      atmosphere.setSnow(levels.north, levels.south, performance.now());
    },
    setSeason(season) {
      seasonNow = season ?? 'summer';
      atmosphere.setSeason(season, performance.now());
    },
    setPolitical(regionColors, patterns, strong) {
      // The political map is a view of the realms: the clouds clear away for it.
      politicalOn = !!regionColors;
      regionPatterns = patterns ?? null;
      updateCamera();
      if (!regionColors) {
        terrain.uniforms.uPolitical.value = 0;
      } else {
        fillPalette(regionColors);
        terrain.uniforms.uPolitical.value = 1;
        terrain.uniforms.uPoliticalCover.value = strong ? 0.72 : 0.55;
      }
      dirty = true;
    },
    setRealms(realms) {
      if (realms.join() === regionRealms.join()) return;
      regionRealms = [...realms];
      realmNos.clear();
      for (const r of regionRealms)
        if (r !== null && !realmNos.has(r)) realmNos.set(r, realmNos.size + 1);
      writeRealms();
      lightRealm();
    },
    setLitRealm(realm) {
      litRealm = realm;
      lightRealm();
    },
    debugLit() {
      return terrain.uniforms.uPoliticalLit.value > 0 ? litRealm : null;
    },
    setRealmColors(regionColors) {
      fillPalette(regionColors);
      const key = regionColors.join(',');
      if (key !== borderKey) {
        borderKey = key;
        borderWork = null;
        // Speed pass 4: once there are borders, new ones are traced a little in each picture (see
        // `frame`), and the old ones stay until they are ready.
        if (borderMeshes.length) borderWork = borderSteps(map, field, [...regionColors]);
        else showBorders(buildBorders(map, field, regionColors));
      }
      dirty = true;
    },
    setRoads(list) {
      roads.setRoads(list);
      bridges.renew();
      roadList = list;
      waysStale = true;
      // Phase 18c: a town's gates open towards its neighbours.
      const at = new Map<string, Set<number>>();
      for (const v of list) {
        let dx = v.to.col - v.from.col;
        if (dx > cols / 2) dx -= cols;
        if (dx < -cols / 2) dx += cols;
        // (Towards the road as it runs, if it has been found already.)
        const a =
          Math.round((roads.leaves(v.a, v.b) ?? Math.atan2(v.to.row - v.from.row, dx)) * 50) / 50;
        const b =
          Math.round((roads.leaves(v.b, v.a) ?? Math.atan2(v.from.row - v.to.row, -dx)) * 50) / 50;
        for (const [id, t] of [
          [v.a, a],
          [v.b, b],
        ] as const)
          at.set(id, (at.get(id) ?? new Set<number>()).add(t));
      }
      for (const [id, set] of at) {
        const next = [...set].sort((p, q) => p - q);
        if (roadsOf.get(id)?.join() === next.join()) continue;
        roadsOf.set(id, next);
        const o = markerObjs.get(id);
        if (o) towns.renew(o);
      }
      dirty = true;
    },
    setNames(realms, places) {
      names.set(realms, places);
    },
    setNamesShown(on) {
      names.setOn(on);
    },
    setTradeTraffic(routes) {
      trafficRoutes = routes;
      trafficStale = true;
    },
    setTradeRoutes(routes) {
      const first = !tradeList;
      tradeList = routes && routes.length ? routes : null;
      tradeLines.set(tradeList, cam.tx, cam.tz);
      // Those in view at once, the others in the next pictures.
      if (first && tradeList) tradeLines.work(performance.now() + 25);
      dirty = true;
    },
    setGraphics(level) {
      graphics = level;
      applyGraphics();
    },
    setCovered(by) {
      rhythm.covered = by;
      lastMinimap = 0;
    },
    setScrollSpeed(pct) {
      scrollPct = Math.max(10, Math.min(400, pct));
    },
    getStats() {
      const secs = (performance.now() - statStart) / 1000;
      return { avgFps: frames / Math.max(0.001, secs), worstFrameMs: worst, frames };
    },
    resetStats() {
      frames = 0;
      worst = 0;
      statStart = performance.now();
    },
    screenPositionOf(id) {
      const o = markerObjs.get(id);
      if (!o) return null;
      const s = project(o.x, o.y + 0.1, o.z);
      return s.on ? { x: s.x, y: s.y } : null;
    },
    screenPositionOfArmy(id) {
      const o = armyObjs.get(id);
      if (!o?.obj.visible) return null;
      const s = project(o.x, o.y + 0.08 * o.obj.scale.y, o.z);
      return s.on ? { x: s.x, y: s.y } : null;
    },
    screenPositionOfTile(col, row) {
      const x = col + 0.5;
      const z = row + 0.5;
      const s = project(x, groundAt(field, x, z), z);
      return { x: s.x, y: s.y };
    },
    alerts() {
      const siege: string[] = [];
      const flash: string[] = [];
      for (const [id, a] of alertObjs) (a.kind === 'siege' ? siege : flash).push(id);
      const content: string[] = [];
      const riot: string[] = [];
      for (const [id, a] of moodObjs) (a.mood === 'riot' ? riot : content).push(id);
      return {
        siege: siege.sort(),
        flash: flash.sort(),
        content: content.sort(),
        riot: riot.sort(),
      };
    },
    getCamera() {
      return { cx: cam.tx, cy: cam.tz, ppt: ppt(), screenW: width, screenH: height };
    },
    destroy() {
      untellPage();
      begun = true;
      cancelAnimationFrame(raf);
      towns.dispose();
      atmosphere.dispose();
      falling.dispose();
      names.dispose();
      wildlife.dispose();
      wayfarers.dispose();
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      // Speed pass 5: the small map stays on the page and held on to this one. So did the shapes that all
      // maps share: they know every chip they were drawn on, and that its canvas. This map kept its
      // memory for good, and its place on the graphics chip.
      minimap?.removeEventListener('pointerdown', minimapDown);
      minimap = null;
      gone.abort();
      post.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      labelLayer.remove();
    },
  };
  // Speed pass 5: every call wakes the map but these, which only ask it something.
  wakeOnCalls(
    view,
    [
      'screenPositionOf',
      'screenPositionOfArmy',
      'screenPositionOfAgent',
      'screenPositionOfTile',
      'tileAt',
      'alerts',
      'flying',
      'getCamera',
      'getStats',
      'resetStats',
      'debugPath',
      'debugTrade',
      'debugNames',
      'debugSigns',
      'debugLit',
      'debugArmies',
      'debugAgents',
      'debugMarches',
      'debugPuffs',
    ],
    () => rhythm.call(),
  );
  // (The level is known from the start, so that the first shaders are the right ones.)
  applyGraphics();
  setTimeout(beginDrawing, SHADERS_LIMIT_MS);
  // (With those of what comes later: asked for in the middle of the game they held it up, warmup.ts.)
  // Without a graphics chip the map would only come later for it: it has to show first.
  const first = [
    chunks[0]!.far,
    water.mesh,
    sky,
    // (`samples`: the soldiers and their standards.)
    ...(soft ? [] : [laterShaders(), ...armyField.samples(), campSample()]),
    ...(isLow() ? [] : [cloudGroup]),
  ];
  void post
    .prepare(first)
    .then(() => {
      if (!gone.signal.aborted) askShaders(renderer, first);
    })
    .catch((e: unknown) => console.warn('shaders not prepared', e))
    .then(beginDrawing)
    .then(() => {
      if (!soft || gone.signal.aborted) return;
      // (There the soldiers' follow behind the map that shows already, with the one of the lines of
      // a march: made when it was first needed, it held the page up for five seconds.)
      const line = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false });
      const men = [...armyField.samples(), new THREE.Mesh(DOT, line)];
      return post.prepare(men).then(() => {
        if (!gone.signal.aborted) askShaders(renderer, men);
      });
    })
    .catch((e: unknown) => console.warn('soldiers not prepared', e));
  return view;
}

/**
 * Phase 17a (M5), redrawn at the owner's request: Adam's Bridge as a broken chain of low sand
 * shoals in pale shallow water, not a built causeway. Shapes vary by a fixed hash (display only).
 */
function causewayMesh(
  segments: readonly (readonly [number, number, number, number])[],
  f: HeightField,
): THREE.Object3D {
  const group = new THREE.Group();
  const shallows = new THREE.MeshStandardMaterial({
    color: 0xa8cdb8,
    roughness: 0.4,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const wet = new THREE.MeshStandardMaterial({ color: 0xbca983, roughness: 0.9 });
  const dry = new THREE.MeshStandardMaterial({ color: 0xe6d6ac, roughness: 1 });
  const hash = (seed: number, i: number) =>
    ((((seed * 9301 + i * 49297 + 233) % 233280) + 233280) % 233280) / 233280;
  const blob = new THREE.SphereGeometry(1, 16, 8);
  // A flat disc whose edge fades out, for the shallows.
  const disc = new THREE.CircleGeometry(1, 28);
  disc.rotateX(-Math.PI / 2);
  for (const [x1, z1, x2, z2] of segments) {
    const y = (x: number, z: number) => Math.max(0, heightAt(f, x, z));
    const a = new THREE.Vector3(x1, y(x1, z1), z1);
    const b = new THREE.Vector3(x2, y(x2, z2), z2);
    const seg = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.001, seg.length());
    const angle = Math.atan2(seg.x, seg.z);
    const seed = Math.abs(Math.round(x1 * 73 + z1 * 151 + x2 * 37 + z2 * 89));
    const along = (t: number, off: number) => {
      const c = new THREE.Vector3().copy(a).addScaledVector(seg, t);
      c.x += (off * seg.z) / len;
      c.z += (-off * seg.x) / len;
      return c;
    };
    // The shallows: overlapping pale patches that fade into the sea (no hard edge).
    for (let i = 0; i < 7; i++) {
      const c = along((i + 0.5) / 7, (hash(seed, i + 51) - 0.5) * 0.12);
      const patch = new THREE.Mesh(disc, shallows);
      patch.scale.set(
        0.42 + 0.14 * hash(seed, i + 61),
        1,
        (len / 7) * (1.6 + 0.6 * hash(seed, i + 71)),
      );
      patch.rotation.y = angle;
      patch.position.set(c.x, 0.008 + i * 0.0004, c.z);
      patch.renderOrder = 2;
      group.add(patch);
    }
    // Long, thin sand bars with gaps between them, as on the real Adam's Bridge.
    for (let i = 0; i < 7; i++) {
      const c = along((i + 0.25 + 0.5 * hash(seed, i)) / 7, (hash(seed, i + 11) - 0.5) * 0.14);
      const rx = (len / 7) * (0.35 + 0.55 * hash(seed, i + 23));
      const rz = 0.035 + 0.05 * hash(seed, i + 37);
      const turn = (hash(seed, i + 43) - 0.5) * 0.5;
      for (const [mat, grow, lift] of [
        [wet, 1.25, 0.012],
        [dry, 1, 0.02],
      ] as const) {
        const shoal = new THREE.Mesh(blob, mat);
        // Long along the chain, narrow across it, and barely above the sea.
        shoal.scale.set(rz * grow, 0.012, rx * grow);
        shoal.rotation.y = angle + turn;
        shoal.position.set(c.x, lift, c.z);
        group.add(shoal);
      }
    }
  }
  group.userData['x'] = segments[0]?.[0] ?? 0;
  return group;
}

/** Camera distance up to which a route is drawn at its plain thickness. */
const PATH_DIST = 45;

/** The route line's few shapes and colours (speed pass 4: new ones were made for every square). */
const DOT = new THREE.SphereGeometry(0.12, 10, 8);
const END_DOT = new THREE.SphereGeometry(0.22, 10, 8);
const BAR = new THREE.CylinderGeometry(0.05, 0.05, 1, 6);
const pathColours = new Map<string, THREE.MeshBasicMaterial>();
function pathColour(color: number, opacity: number): THREE.MeshBasicMaterial {
  const key = `${color}|${opacity}`;
  let m = pathColours.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity });
    pathColours.set(key, m);
  }
  return m;
}

/** A route as a ribbon on the ground, coloured by turn; red at the end of an attack. */
function pathMesh(path: PathPreview, f: HeightField, cols: number): THREE.Object3D {
  const TURN = [0xfff1a8, 0x9fe0ff, 0xc8a8ff, 0xffb37a, 0x9cf0a6];
  const group = new THREE.Group();
  const pts = path.tiles.map((t, i) => {
    let x = t.col + 0.5;
    if (i > 0) {
      const prev = path.tiles[i - 1]!.col + 0.5;
      while (x - prev > cols / 2) x -= cols;
      while (prev - x > cols / 2) x += cols;
    }
    return new THREE.Vector3(x, 0, t.row + 0.5);
  });
  // Unwrap consecutive points so the ribbon never jumps across the world.
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[i - 1]!;
    while (p.x - q.x > cols / 2) p.x -= cols;
    while (q.x - p.x > cols / 2) p.x += cols;
  }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    p.y = Math.max(0, heightAt(f, p.x, p.z)) + 0.08;
    const turn = path.turns?.[i] ?? (i < path.reachable ? 1 : 2);
    const end = i === pts.length - 1;
    const deadly = path.dangerFrom !== undefined && i >= path.dangerFrom;
    const color =
      (end && path.attack) || deadly ? 0xff3b2f : (TURN[(turn - 1) % TURN.length] ?? 0xffffff);
    const dot = new THREE.Mesh(end ? END_DOT : DOT, pathColour(color, 0.95));
    dot.position.copy(p);
    dot.renderOrder = 6;
    group.add(dot);
    if (i > 0) {
      const a = pts[i - 1]!;
      const seg = new THREE.Vector3().subVectors(p, a);
      const len = seg.length();
      const bar = new THREE.Mesh(BAR, pathColour(color, 0.9));
      bar.scale.y = len;
      bar.position.copy(a).addScaledVector(seg, 0.5);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), seg.normalize());
      bar.renderOrder = 6;
      bar.userData['bar'] = true;
      group.add(bar);
    }
  }
  group.userData['x'] = pts[0]?.x ?? 0;
  return group;
}
