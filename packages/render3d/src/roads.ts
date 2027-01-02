/**
 * Roads on the 3D map (owner request, December 2026). Every pair of neighbouring settlements is
 * joined by a road that finds its way over the land: around water, along valleys rather than
 * over mountains, through forest and marsh only when it must. Each route is rounded and drawn as
 * a ribbon on the ground, by the level the player knows:
 * - 0, a track: narrow, faint earth;
 * - 1, a road: wider, packed earth;
 * - 2 and up, a paved road: wide, pale stone.
 * Routes are worked out a few at a time, spread over frames, and kept: the same pair always takes
 * the same way. Trade routes over land follow these roads (`pathBetween`).
 */
import * as THREE from 'three';
import type { MapInput, RoadView } from '@anno/render';
import { wholeWorldBall } from './geometry.ts';
import { groundAt, type HeightField } from './heights.ts';
import { drawnHeight, landHeight, riverAt, shoreAt } from './landform.ts';
import { fineThere } from './fineRelief.ts';
import { vnoise } from './landCover.ts';
import { SEASON_GLSL } from './seasons.ts';
import { RoadFile, strung, type Bridge, type Part, type Way } from './roadFile.ts';
import { TownEdges, type Edge } from './roadEnds.ts';

/** Ribbon half-width in world units per unit of camera distance, and the lift above ground. */
export const roadWidth = { value: 0.002 };
export const roadLift = { value: 0.02 };
/** 0–1: roads shown (they fade on the parchment atlas and when zoomed far out). */
export const roadShow = { value: 1 };

/** Cost of entering a tile by terrain (tenths); 0 = impassable (water, high peaks). */
const COST: Record<string, number> = {
  plains: 10,
  grassland: 10,
  steppe: 11,
  desert: 16,
  tundra: 16,
  forest: 22,
  jungle: 30,
  marsh: 30,
  hills: 26,
  mountains: 70,
  ice: 60,
};

/**
 * A heap of places by what the way over them costs at least. Cost and place are one number, so that
 * nothing is made anew for each of two million places.
 */
const PLACES = 2 ** 20;
const COST_PER = 2 ** 10;
function putIn(heap: number[], cost: number, place: number): void {
  const v = Math.round(cost * COST_PER) * PLACES + place;
  let i = heap.length;
  heap.push(v);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p]! <= v) break;
    heap[i] = heap[p]!;
    i = p;
  }
  heap[i] = v;
}
function takeLeast(heap: number[]): number {
  const top = heap[0]! % PLACES;
  const last = heap.pop()!;
  const n = heap.length;
  if (!n) return top;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= n) break;
    if (c + 1 < n && heap[c + 1]! < heap[c]!) c++;
    if (heap[c]! >= last) break;
    heap[i] = heap[c]!;
    i = c;
  }
  heap[i] = last;
  return top;
}

/**
 * A stretch of road between two forks, or a whole road that shares its way with no other. Roads that
 * go the same way share a stretch, which is drawn once.
 */
interface Stretch {
  /** Points along it, close enough together to lie on the ground; world x/z without a jump. */
  pts: Way;
  /** The roads that run over it. */
  roads: string[];
}

interface Route {
  from: { col: number; row: number };
  parts: Part[];
  a: string;
  b: string;
}

/** The roads' shape, finished or being made: what is left to draw and how far it has come. */
interface RoadMesh {
  list: { on: number; pts: Way; v: number; i: number }[];
  next: number;
  P: Float32Array;
  S: Float32Array;
  C: Float32Array;
  /** How far outside the towns (see `TownEdges`). */
  T: Float32Array;
  I: Uint32Array;
  /** Where each stretch drawn so far stands: its first corner, and how many it has. */
  at: Map<number, { v: number; n: number }>;
  /** The state of the ground it lies on (see `relay`). */
  ground: number;
  /** Stretches with a new level whose part has not been sent to the graphics chip yet. */
  unsent: Set<number>;
}

/** So many roads, those nearest to the camera, are seen before all the others are laid. */
const FIRST_ROADS = 250;

/** What a step of `work` has brought. */
export interface RoadNews {
  /** A way by land or by sea has been found: whatever follows the ways is old now. */
  ways: boolean;
  /** The roads are drawn anew: the picture is old now. */
  drawn: boolean;
}

/** Linear colours (shown brighter on screen) and width: pale stone, packed earth, worn track. */
const PAVED = [0.42, 0.38, 0.31, 1.35] as const;
const ROAD = [0.34, 0.25, 0.155, 1.05] as const;
const TRACK = [0.3, 0.215, 0.13, 0.75] as const;
/** A road the realm has never heard of has no width: nothing of it is seen. */
const HIDDEN = [0, 0, 0, 0] as const;
const roadLook = (level: number | undefined) =>
  level === undefined ? HIDDEN : level >= 2 ? PAVED : level === 1 ? ROAD : TRACK;

/** What the roads read of the land, from the ground's own uniforms. */
const LAND = [
  'uSnow',
  'uNoise',
  'uCover',
  'uSnowNorth',
  'uSnowSouth',
  'uEquatorRow',
  'uCols',
  'uRows',
  'uSeasonW',
  'uWeatherTime',
  'uFxTime',
  'uWeatherShow',
] as const;
/** How well a road looks for its way through mountains. */
export interface Search {
  /** At so many places to a tile. */
  steps: number;
  /** No further than this from the way over the tiles. */
  aside: number;
}
/**
 * In the page, where somebody waits. (Only for a pair that is not in the file: `npm run bake-roads`
 * finds the ways of all roads together, tools/lib/roadWeb.ts.)
 */
const QUICK: Search = { steps: 5, aside: 1.5 };

export class RoadNetwork {
  private readonly map: MapInput;
  private readonly f: HeightField;
  private readonly cost: Uint8Array;
  /** Water tiles for sea routes (10 = sea or lake, 0 = land). */
  private readonly seaCost: Uint8Array;
  private readonly seaRoutes = new Map<string, [number, number][] | null>();
  private seaQueue: {
    a: string;
    b: string;
    from: { col: number; row: number };
    to: { col: number; row: number };
  }[] = [];
  private readonly routes = new Map<string, Route | null>();
  /** All stretches known, by number; those of the file first come first. */
  private readonly stretches: Stretch[] = [];
  private readonly ofFile = new Map<number, number>();
  /** Where the towns' walls are. */
  private readonly edges: TownEdges;
  /** The level of each road that the realm knows of now. */
  private levels = new Map<string, number>();
  private queue: RoadView[] = [];
  /** Settlement → neighbouring settlements joined by a known route. */
  private readonly graph = new Map<string, Set<string>>();
  readonly group = new THREE.Group();
  private mesh: THREE.Mesh | null = null;
  private twin: THREE.Mesh | null = null;
  /** The finished roads that `mesh` and `twin` show. */
  private shown: RoadMesh | null = null;
  private dirtyMesh = false;
  /** Counts the changes of the ground: heights asked for on an older one are not used again. */
  private ground = 0;
  /** Where the camera was when the two copies were last placed. */
  private camX = 0;
  private camZ = 0;
  private readonly material: THREE.ShaderMaterial;
  /** What the realm knows (the ground's softened field) and the fog switch; see `linkKnown`. */
  private readonly known = {
    uKnown: { value: null as THREE.Texture | null },
    uFogOn: { value: 0 },
  };
  // Search scratch (reused).
  private readonly g: Float64Array;
  private readonly from: Int32Array;
  private readonly stamp: Uint32Array;
  private gen = 0;
  /** The ways that were worked out beforehand. */
  private readonly file: RoadFile;

  constructor(
    map: MapInput,
    f: HeightField,
    private readonly search: Search = QUICK,
  ) {
    this.map = map;
    this.f = f;
    this.file = new RoadFile(map.roads);
    this.edges = new TownEdges(map.cols, map.sites ?? []);
    const n = map.cols * map.rows;
    this.cost = new Uint8Array(n);
    const byId = map.terrainKeys.map((k) => COST[k] ?? 0);
    for (let i = 0; i < n; i++) this.cost[i] = byId[map.terrain[i]!] ?? 0;
    const WATER = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);
    const sea = map.terrainKeys.map((k) => (k === 'deep_ocean' ? 9 : WATER.has(k) ? 10 : 0));
    this.seaCost = new Uint8Array(n);
    for (let i = 0; i < n; i++) this.seaCost[i] = sea[map.terrain[i]!] ?? 0;
    this.g = new Float64Array(n);
    this.from = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexColors: true,
      uniforms: {
        uWidth: roadWidth,
        uLift: roadLift,
        uShow: roadShow,
        uKnown: this.known.uKnown,
        uTiles: { value: new THREE.Vector2(map.cols, map.rows) },
        uFogOn: this.known.uFogOn,
        ...Object.fromEntries(LAND.map((k) => [k, { value: null }])),
      },
      vertexShader: `
attribute vec3 side;
attribute float town;
uniform float uWidth, uLift;
varying vec3 vColor;
varying float vEdge;
varying vec2 vRoadW;
varying float vGrade;
varying float vTown;
void main() {
  vTown = town;
  // A road the realm has never heard of (HIDDEN) is taken out of the picture: without a width, but
  // with its edges at their own heights, it used to show as a thin black crack in the ground.
  if (side.z <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  // side.xy: the direction across the road; side.z: this level's width factor.
  // (A third wider than the road itself: its dark edges.)
  float half_ = uWidth * side.z * 1.35;
  vec3 p = position + vec3(side.x * half_, uLift, side.y * half_);
  vColor = color;
  vGrade = side.z;
  vEdge = abs(side.x) + abs(side.y) > 0.0 ? 1.0 : 0.0;
  vRoadW = (modelMatrix * vec4(p, 1.0)).xz;
  vec4 e = modelViewMatrix * vec4(p, 1.0);
  // Drawn nearer to the camera than it lies: clear of the ground's coarser mesh, of the swell of a
  // slope and of the lowest trees beside it, so that it runs on as one line.
  e.xyz *= 1.0 - clamp(0.3 / max(1.0, -e.z), 0.0035, 0.05);
  gl_Position = projectionMatrix * e;
}`,
      fragmentShader: `
uniform sampler2D uSnow, uNoise, uCover;
uniform float uSnowNorth, uSnowSouth, uEquatorRow, uCols, uRows;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SEASON_GLSL}
uniform float uShow, uFogOn;
uniform sampler2D uKnown;
uniform vec2 uTiles;
varying vec3 vColor;
varying float vEdge;
varying vec2 vRoadW;
varying float vGrade;
varying float vTown;
void main() {
  // Trodden earth with darker edges: one even line that can be followed on meadow, rock, sand and
  // snow, and never looks like water. Still quiet (owner request, December 2026): it sits in the
  // land. Close in the verges are worn unevenly, with wheel ruts.
  vec2 tc = vec2(mod(vRoadW.x, uCols), clamp(vRoadW.y, 0.0, uRows - 0.001));
  float px = length(fwidth(vRoadW));
  float close = 1.0 - smoothstep(0.006, 0.016, px);
  float wear = vnoise(vRoadW * 21.0) * 0.6 + vnoise(vRoadW * 47.0) * 0.4;
  float e = vEdge + (wear - 0.5) * 0.7 * close;
  float w = max(0.1, fwidth(vEdge));
  float soft = max(w * 0.5, 0.17 * close);
  float bed = 1.0 - smoothstep(0.62 - soft, 0.62 + soft, e);
  float rim = 1.0 - smoothstep(0.72, 1.0, e);
  float dry = smoothstep(0.35, 0.8, texture(uCover, tc / vec2(uCols, uRows)).g);
  float snow = seasonalSnow(tc, vRoadW);
  // (Darker than sand and than snow, paler than grass.)
  vec3 earth = vColor * mix(vec3(1.16, 1.14, 1.10), mix(vec3(0.98, 0.92, 0.88), vec3(1.2, 0.98, 0.76), smoothstep(0.02, 0.06, px)), dry) * (0.9 + 0.2 * wear);
  // (Two ruts, and between them a strip that is not trodden so bare; sand and mud by turns.)
  float lane = vnoise(vRoadW * 3.1);
  earth *= 1.0 - close * 0.26 * smoothstep(0.17, 0.0, abs(vEdge - 0.3)) * (0.5 + lane);
  earth *= mix(1.0, 0.84 + 0.32 * lane, close);
  earth = mix(earth, mix(vec3(0.265, 0.235, 0.205), vec3(0.40, 0.385, 0.375), smoothstep(0.02, 0.06, px)), snow * 0.85);
  vec3 edge = mix(mix(vec3(0.085, 0.066, 0.042), mix(vec3(0.20, 0.135, 0.075), vec3(0.33, 0.215, 0.115), smoothstep(0.02, 0.06, px)), dry), vec3(0.34, 0.33, 0.33), snow * 0.8 * smoothstep(0.02, 0.06, px));
  earth = mix(edge, earth, bed);
  float a = mix(rim * mix(mix(0.58, 0.34, close), 0.66, max(dry, snow) * (1.0 - close * 0.5)), 0.8, bed) * uShow;
  a *= 1.0 - close * 0.35 * smoothstep(0.14, 0.02, vEdge) * smoothstep(0.35, 0.7, lane) * smoothstep(1.2, 0.8, vGrade);
  // From further up the roads step back behind rivers and towns, worn tracks most and paved ones
  // least: from there they were one loud web of equal lines in which the towns were lost.
  a *= mix(1.0, mix(0.64, 0.92, smoothstep(0.7, 1.35, vGrade)) * mix(1.0, 1.08, snow), smoothstep(0.025, 0.06, px));
  // Never-known ground (owner request, 6 December 2026): the road fades out just inside the
  // chart's inked edge.
  if (uFogOn > 0.0)
    a *= smoothstep(0.62, 0.75, texture2D(uKnown, vec2(mod(vRoadW.x, uTiles.x), vRoadW.y) / uTiles).r);
  // It ends at the town's gate.
  a *= smoothstep(-0.02, 0.05, vTown + (wear - 0.5) * 0.06);
  if (a < 0.01) discard;
  gl_FragColor = vec4(earth, a);
  #include <colorspace_fragment>
}`,
    });
  }

  /** Shares the land's snow, seasons, dryness and noise with the roads (the ground's own uniforms). */
  linkLand(t: Readonly<Record<string, unknown>>): void {
    for (const k of LAND) if (t[k]) this.material.uniforms[k] = t[k] as { value: unknown };
  }

  /** Shares the ground's softened knowledge field and fog switch, so roads stop where it does. */
  linkKnown(known: THREE.Texture, fogOn: { value: number }): void {
    this.known.uKnown.value = known;
    this.material.uniforms['uFogOn'] = fogOn;
  }

  private key(a: string, b: string): string {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  /** The land has changed (a river moved): the roads are laid on it again. */
  relay(): void {
    this.ground++;
    this.dirtyMesh = this.routes.size > 0;
  }

  /**
   * The roads to show: new pairs are routed over the next frames; levels update at once. Roads told
   * before that are not in the list are hidden: they belong to the world behind the title, to
   * another game or to the other player, and lead to towns this realm has never heard of. (Speed
   * pass 5, review: they used to stay on the map. Their ways are kept for the next who knows them.)
   */
  setRoads(list: readonly RoadView[]): void {
    const was = this.levels;
    this.levels = new Map(list.map((r) => [this.key(r.a, r.b), r.level]));
    for (const r of list) {
      const k = this.key(r.a, r.b);
      if (roadLook(was.get(k)) !== roadLook(r.level)) this.relevel(k);
      if (!this.routes.has(k)) {
        this.routes.set(k, null);
        const ready = this.file.parts(r.from, r.to);
        if (ready)
          this.join(
            r,
            ready.map(({ on, back }) => ({ on: this.fromFile(on), back })),
          );
        else if (ready === undefined) this.queue.push(r);
      }
    }
    for (const k of was.keys()) if (!this.levels.has(k)) this.relevel(k);
  }

  /**
   * The sea route between two ports over water (worked out later if not yet known): world points
   * from `a` to `b`, or null.
   */
  seaPath(
    a: string,
    b: string,
    from: { col: number; row: number },
    to: { col: number; row: number },
  ): [number, number][] | null {
    const k = this.key(a, b);
    if (!this.seaRoutes.has(k)) {
      this.seaRoutes.set(k, null);
      this.seaQueue.push({ a, b, from, to });
      return null;
    }
    const pts = this.seaRoutes.get(k) ?? null;
    if (!pts) return null;
    // Stored from the pair's first id: turn round when asked the other way.
    if (a < b) return pts;
    let back = this.seaBack.get(k);
    if (!back) this.seaBack.set(k, (back = [...pts].reverse()));
    return back;
  }
  /** Sea routes the other way round, once asked for. */
  private readonly seaBack = new Map<string, [number, number][]>();

  /**
   * Speed pass 5: a loading picture waits for the roads in sight (call this once a frame instead of
   * `work`). They are routed and laid before all others; what it did for them, or null for nothing.
   * Once roads lie on the map nothing is waited for: what is new may follow, as in every turn.
   */
  hurry(inSight: (x: number, z: number) => boolean, budgetMs: number): RoadNews | null {
    if (this.mesh) return null;
    const { queue, seaQueue } = this;
    const near = queue.map(
      (r) => inSight(r.from.col + 0.5, r.from.row + 0.5) || inSight(r.to.col + 0.5, r.to.row + 0.5),
    );
    this.queue = queue.filter((_, i) => near[i]);
    this.seaQueue = [];
    const news = this.work(budgetMs);
    this.queue.push(...queue.filter((_, i) => !near[i]));
    this.seaQueue = seaQueue;
    return news;
  }

  /**
   * Routes a few queued roads and draws them, a little at a time (call once a frame); null when
   * there was nothing to do. (Speed pass 5: it says what it has done. The travellers on the ways
   * used to be made anew all the while that the roads were being drawn, though no way had changed.)
   */
  work(budgetMs: number): RoadNews | null {
    if (
      !this.queue.length &&
      !this.seaQueue.length &&
      !this.dirtyMesh &&
      !this.pending &&
      !this.newWays
    )
      return null;
    const news = { ways: false, drawn: false };
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < budgetMs) {
      const r = this.queue.shift()!;
      const pts = this.route(r.from, r.to);
      if (pts) this.join(r, [{ on: this.addStretch(pts), back: false }]);
    }
    if (this.newWays) news.ways = true;
    this.newWays = false;
    while (!this.queue.length && this.seaQueue.length && performance.now() - t0 < budgetMs) {
      const r = this.seaQueue.shift()!;
      const [from, to] = r.a < r.b ? [r.from, r.to] : [r.to, r.from];
      const pts = this.route(from, to, this.seaCost, 10, 200, 40000);
      this.seaRoutes.set(this.key(r.a, r.b), pts);
      if (pts) news.ways = true;
    }
    if (this.dirtyMesh && !this.queue.length) {
      this.pending = this.startMesh();
      this.dirtyMesh = false;
    }
    const m = this.pending;
    if (m) {
      const done = this.drawSome(m, t0 + budgetMs);
      // (A map without roads shows the first ones as soon as it can: laying all the roads of the
      // world takes some seconds, a little in each picture.)
      // They are sent to the graphics chip twice, then and when all are laid, each time as a new
      // shape: written over the one that is being drawn, road by road or all at once, the chip had to
      // wait for itself, and the map with it.
      if (done || (!this.mesh && m.next >= FIRST_ROADS)) {
        this.showMesh(m);
        m.unsent.clear();
        news.drawn = true;
      }
      if (done) {
        m.list = [];
        this.pending = null;
        news.drawn = true;
      }
    }
    return news;
  }

  /** A way between two towns is known from now on. */
  private join(r: RoadView, parts: Part[]): void {
    const key = this.key(r.a, r.b);
    this.routes.set(key, { from: r.from, parts, a: r.a, b: r.b });
    for (const { on } of parts) {
      this.stretches[on]!.roads.push(key);
      // (Drawn already, for another road: now it may be a better or a broader one.)
      this.repaint(on);
    }
    if (!this.graph.has(r.a)) this.graph.set(r.a, new Set());
    if (!this.graph.has(r.b)) this.graph.set(r.b, new Set());
    this.graph.get(r.a)!.add(r.b);
    this.graph.get(r.b)!.add(r.a);
    this.ways.clear();
    this.dirtyMesh = this.newWays = true;
  }
  private newWays = false;

  /** The bridges of the roads in the file, and how the road over one looks now. */
  get bridges(): readonly Bridge[] {
    return this.file.bridges;
  }
  bridgeLook(b: Bridge): { width: number; paved: boolean } {
    const on = this.ofFile.get(b.on);
    const [r, , , width] = on === undefined ? HIDDEN : this.lookOf(on);
    return { width, paved: r === PAVED[0] || r === ROAD[0] };
  }

  private addStretch(pts: Way): number {
    return this.stretches.push({ pts, roads: [] }) - 1;
  }
  private fromFile(on: number): number {
    let n = this.ofFile.get(on);
    if (n === undefined)
      this.ofFile.set(on, (n = this.addStretch(this.laidOut(this.file.line(on)))));
    return n;
  }

  /** A stretch from the file as a smooth curve, its points close enough together to lie on the ground. */
  private laidOut(way: Way): Way {
    const fine = this.f.form?.fine;
    const long = (i: number) =>
      Math.hypot(way[i]![0] - way[i - 1]![0], way[i]![1] - way[i - 1]![1]);
    /** Which way it runs at a point: between its two neighbours, more the way of the nearer one. */
    const run = (i: number): [number, number] => {
      const [a, b] = [Math.max(1, i), Math.min(way.length - 1, i + 1)];
      const [p, q] = [long(a) || 1e-6, long(b) || 1e-6];
      const at = (k: 0 | 1) =>
        (((way[a]![k] - way[a - 1]![k]) / p) * q + ((way[b]![k] - way[b - 1]![k]) / q) * p) /
        (p + q);
      return [at(0), at(1)];
    };
    const out: Way = [way[0]!];
    let u = run(0);
    for (let i = 1; i < way.length; i++) {
      const [[ax, az], [bx, bz]] = [way[i - 1]!, way[i]!];
      const v = run(i);
      const close = fine && (fineThere(fine, ax, az) || fineThere(fine, bx, bz)) ? 0.13 : 0.3;
      const L = long(i);
      const n = Math.max(1, Math.ceil(L / close));
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const [e, g] = [t * t * (3 - 2 * t), t * (1 - t) * L];
        out.push([
          ax + (bx - ax) * e + g * (u[0] * (1 - t) - v[0] * t),
          az + (bz - az) * e + g * (u[1] * (1 - t) - v[1] * t),
        ]);
      }
      out.push(way[i]!);
      u = v;
    }
    return out;
  }

  /** Tells where the towns' walls are now: roads end there. */
  setTowns(towns: readonly Edge[]): void {
    if (!this.edges.set(towns)) return;
    for (const m of [this.pending, this.shown]) {
      if (!m) continue;
      for (let i = 0; i < m.T.length; i++) m.T[i] = this.edges.at(m.P[i * 3]!, m.P[i * 3 + 2]!);
    }
    if (this.mesh) this.mesh.geometry.getAttribute('town').needsUpdate = true;
  }

  /** The direction (radians, x east and z south) in which the road to a neighbour leaves a town. */
  leaves(a: string, b: string): number | null {
    const way = this.graph.get(a)?.has(b) ? this.pathBetween(a, b) : null;
    if (!way) return null;
    const [x, z] = way[0]!;
    const out = way.find((p) => Math.hypot(p[0] - x, p[1] - z) > 0.85) ?? way.at(-1)!;
    return Math.atan2(out[1] - z, out[0] - x);
  }

  /** The way between two towns, found now (`npm run bake-roads`). */
  find(from: { col: number; row: number }, to: { col: number; row: number }): Way | null {
    return this.route(from, to);
  }

  /** A* over the tile grid between two settlement tiles, within a box around them. */
  private route(
    a: { col: number; row: number },
    b: { col: number; row: number },
    costs: Uint8Array = this.cost,
    margin = 6,
    maxSpan = 60,
    maxExpanded = 6000,
  ): [number, number][] | null {
    const { cols, rows } = this.map;
    let bc = b.col;
    while (bc - a.col > cols / 2) bc -= cols;
    while (a.col - bc > cols / 2) bc += cols;
    const minC = Math.min(a.col, bc) - margin;
    const maxC = Math.max(a.col, bc) + margin;
    const minR = Math.max(0, Math.min(a.row, b.row) - margin);
    const maxR = Math.min(rows - 1, Math.max(a.row, b.row) + margin);
    if (maxC - minC > maxSpan || maxR - minR > maxSpan) return null;
    const idx = (c: number, r: number) => r * cols + (((c % cols) + cols) % cols);
    const start = idx(a.col, a.row);
    const goal = idx(bc, b.row);
    this.gen += 2;
    const OPEN = this.gen;
    const CLOSED = this.gen + 1;
    const heap: [number, number, number][] = [];
    const push = (f: number, t: number, c: number) => {
      heap.push([f, t, c]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p]![0] <= heap[i]![0]) break;
        [heap[p], heap[i]] = [heap[i]!, heap[p]!];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0]!;
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
          if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i]!, heap[m]!];
          i = m;
        }
      }
      return top;
    };
    const h = (c: number, r: number) => {
      const dx = Math.abs(c - bc);
      const dy = Math.abs(r - b.row);
      return (Math.max(dx, dy) + 0.41 * Math.min(dx, dy)) * 10;
    };
    this.g[start] = 0;
    this.stamp[start] = OPEN;
    this.from[start] = -1;
    push(h(a.col, a.row), start, a.col);
    let expanded = 0;
    // Column of each open tile, unwrapped (the box may cross the date line).
    const colOf = new Map<number, number>([[start, a.col]]);
    while (heap.length) {
      const [, t, c] = pop();
      if (this.stamp[t] === CLOSED) continue;
      if (t === goal) break;
      this.stamp[t] = CLOSED;
      if (++expanded > maxExpanded) return null;
      const r = Math.floor(t / cols);
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (nc < minC || nc > maxC || nr < minR || nr > maxR) continue;
          const n = idx(nc, nr);
          if (this.stamp[n] === CLOSED) continue;
          const base = n === goal ? 10 : costs[n]!;
          if (!base) continue;
          const step = base * (dr && dc ? 1.41 : 1);
          const ng = this.g[t]! + step;
          if (this.stamp[n] !== OPEN || ng < this.g[n]!) {
            this.g[n] = ng;
            this.stamp[n] = OPEN;
            this.from[n] = t;
            colOf.set(n, nc);
            push(ng + h(nc, nr), n, nc);
          }
        }
    }
    if (this.stamp[goal] !== OPEN && this.stamp[goal] !== CLOSED) return null;
    const tiles: [number, number][] = [];
    for (let t = goal; t !== -1; t = this.from[t]!) {
      tiles.push([colOf.get(t)! + 0.5, Math.floor(t / cols) + 0.5]);
      if (t === start) break;
    }
    tiles.reverse();
    const passes = costs === this.cost ? this.throughHills(tiles) : null;
    if (passes) return passes;
    // The corners of the net of tiles are worn off over some distance, wherever the land allows it.
    let even = tiles;
    if (costs === this.cost)
      for (let pass = 0; pass < 14; pass++)
        even = even.map((q, i) => {
          const [u, v] = [even[i - 1], even[i + 1]];
          if (!u || !v) return q;
          const [x, z] = [(u[0] + q[0] * 2 + v[0]) / 4, (u[1] + q[1] * 2 + v[1]) / 4];
          const here = costs[idx(Math.floor(q[0]), Math.floor(q[1]))]!;
          const there = costs[idx(Math.floor(x), Math.floor(z))]!;
          return there && there <= here * 1.3 ? [x, z] : q;
        });
    // A road never runs ruler-straight: it wanders a little with the lie of the land, then is
    // rounded (corner cutting), keeping its two ends in the towns.
    let p = even.map(([x, z], i): [number, number] => {
      const k = Math.min(1, Math.min(i, tiles.length - 1 - i) / 2) * 0.3;
      return [
        x + k * (Math.sin(z * 1.31 + x * 0.47) + 0.5 * Math.sin(z * 2.9 - x * 1.3)),
        z + k * (Math.sin(x * 1.17 - z * 0.53) + 0.5 * Math.sin(x * 2.7 + z * 1.1)),
      ];
    });
    for (let it = 0; it < 3; it++) {
      if (p.length < 3) break;
      const out: [number, number][] = [p[0]!];
      for (let i = 0; i < p.length - 1; i++) {
        const u = p[i]!;
        const v = p[i + 1]!;
        out.push([u[0] * 0.75 + v[0] * 0.25, u[1] * 0.75 + v[1] * 0.25]);
        out.push([u[0] * 0.25 + v[0] * 0.75, u[1] * 0.25 + v[1] * 0.75]);
      }
      out.push(p[p.length - 1]!);
      p = out;
    }
    return p;
  }

  /**
   * Where a road runs through mountains: a way of its own over the ground as it is drawn, along the
   * valleys, winding up to the passes instead of going straight over the summits. It keeps close to
   * the way over the tiles. Null where there are no mountains, or no such way.
   */
  private throughHills(tiles: readonly [number, number][]): [number, number][] | null {
    const form = this.f.form;
    if (!form?.fine || tiles.length < 2) return null;
    const fine = form.fine;
    const { steps: STEPS, aside: ASIDE } = this.search;
    // (Ups and downs on the way: on gentle land the way over the tiles will do.)
    let climbs = 0;
    let last = 0;
    for (const [i, [x, z]] of tiles.entries()) {
      const y = groundAt(this.f, x, z);
      if (i) climbs += Math.abs(y - last);
      last = y;
    }
    if (climbs < 0.3) return null;
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of tiles) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    // (The middles of the two towns are places of the net.)
    x0 -= 2;
    z0 -= 2;
    const w = Math.round((x1 + 2 - x0) * STEPS) + 1;
    const h = Math.round((z1 + 2 - z0) * STEPS) + 1;
    if (w * h >= PLACES) return null;
    const open = new Uint8Array(w * h);
    const r = Math.ceil(ASIDE * STEPS);
    for (const [x, z] of tiles) {
      const cx = Math.round((x - x0) * STEPS);
      const cz = Math.round((z - z0) * STEPS);
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++)
          if (dx * dx + dz * dz <= r * r) {
            const i = (cz + dz) * w + cx + dx;
            if (cz + dz >= 0 && cz + dz < h && cx + dx >= 0 && cx + dx < w) open[i] = 1;
          }
    }
    /** Height and what a step costs there, looked up once. */
    const high = new Float32Array(w * h);
    const toll = new Float32Array(w * h);
    const look = (i: number): void => {
      const x = x0 + (i % w) / STEPS;
      const z = z0 + Math.floor(i / w) / STEPS;
      // (The true curve, not the mesh over it as for what stands there: a third of the work.)
      const y = Math.max(0, landHeight(form, x, z));
      high[i] = y;
      // Dear: in the water, in a river's bed, up in the snow. Cheap, here more and there less: the
      // rest, so that the road wanders on level ground as well.
      toll[i] =
        shoreAt(form, x, z) < 0.05
          ? 60
          : 0.8 +
            1.3 * vnoise(x * 0.9 + 5, z * 0.9 + 90) +
            (riverAt(form, x, z) > 0.94 ? 2.5 : 0) +
            9 * Math.max(0, y - 0.35);
    };
    const at = ([x, z]: readonly [number, number]) =>
      Math.round((z - z0) * STEPS) * w + Math.round((x - x0) * STEPS);
    const [start, goal] = [at(tiles[0]!), at(tiles.at(-1)!)];
    const [gx, gz] = [goal % w, Math.floor(goal / w)];
    const cost = new Float32Array(w * h).fill(Infinity);
    const from = new Int32Array(w * h).fill(-1);
    const done = new Uint8Array(w * h);
    const heap: number[] = [];
    putIn(heap, 0, start);
    cost[start] = 0;
    look(start);
    while (heap.length) {
      const i = takeLeast(heap);
      if (done[i]) continue;
      done[i] = 1;
      if (i === goal) break;
      const [cx, cz] = [i % w, Math.floor(i / w)];
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, nz] = [cx + dx, cz + dz];
          if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
          const n = nz * w + nx;
          if (!open[n] || done[n]) continue;
          if (!toll[n]) look(n);
          const len = (dx && dz ? Math.SQRT2 : 1) / STEPS;
          const climb = (high[n]! - high[i]!) / len;
          const c = cost[i]! + len * (toll[n]! + 12 * climb * climb);
          if (c >= cost[n]!) continue;
          cost[n] = c;
          from[n] = i;
          putIn(heap, c + (Math.hypot(nx - gx, nz - gz) / STEPS) * 1.1, n);
        }
    }
    if (!done[goal]) return null;
    let p: [number, number][] = [];
    for (let i = goal; i !== -1; i = from[i]!)
      p.push([x0 + (i % w) / STEPS, z0 + Math.floor(i / w) / STEPS]);
    p.reverse();
    // (On level ground nothing bends it: there it wanders by itself, as every other road does.)
    p = p.map(([x, z], i): [number, number] => {
      const k = 0.13 * Math.min(1, i / 8, (p.length - 1 - i) / 8);
      if (fineThere(fine, x, z)) return [x, z];
      return [x + k * Math.sin(z * 2.3 + x * 0.9), z + k * Math.sin(x * 2.1 - z * 0.7)];
    });
    // Rounded, and then with points close enough together to lie on the slopes.
    for (let pass = 0; pass < 6; pass++)
      p = p.map((q, i) => {
        const [a, b] = [p[i - 1], p[i + 1]];
        return a && b ? [(a[0] + q[0] * 2 + b[0]) / 4, (a[1] + q[1] * 2 + b[1]) / 4] : q;
      });
    return p.flatMap((q, i): [number, number][] => {
      const b = p[i + 1];
      return b ? [q, [(q[0] + b[0]) / 2, (q[1] + b[1]) / 2]] : [q];
    });
  }

  /** Ways found so far (speed pass 4): they change only when a road has been routed. */
  private readonly ways = new Map<string, [number, number][] | null>();

  /**
   * The road route between two settlements, through up to four towns on the way (shortest by
   * number of roads), as world points from `a` to `b`; null when no road joins them yet. The same
   * list each time it is asked for: not to be changed.
   */
  pathBetween(a: string, b: string): [number, number][] | null {
    const k = `${a}>${b}`;
    let way = this.ways.get(k);
    if (way === undefined) this.ways.set(k, (way = this.findWay(a, b)));
    return way;
  }

  private findWay(a: string, b: string): [number, number][] | null {
    if (!this.graph.has(a) || !this.graph.has(b)) return null;
    const prev = new Map<string, string>([[a, a]]);
    let frontier = [a];
    for (let d = 0; d < 4 && frontier.length && !prev.has(b); d++) {
      const next: string[] = [];
      for (const s of frontier)
        for (const n of [...(this.graph.get(s) ?? [])].sort())
          if (!prev.has(n)) {
            prev.set(n, s);
            next.push(n);
          }
      frontier = next;
    }
    if (!prev.has(b)) return null;
    const chain: string[] = [b];
    while (chain[0] !== a) chain.unshift(prev.get(chain[0]!)!);
    const out: [number, number][] = [];
    for (let i = 0; i < chain.length - 1; i++) {
      const r = this.routes.get(this.key(chain[i]!, chain[i + 1]!));
      if (!r) return null;
      // Each stored route runs from its own `a`; turn it round when needed.
      let pts = strung(r.parts, (on) => this.stretches[on]!.pts, r.from, this.map.cols);
      if (r.a !== chain[i]) pts = pts.reverse();
      // Keep x continuous with what came before (routes are unwrapped from their own start).
      if (out.length) {
        const [lx] = out[out.length - 1]!;
        const shift = Math.round((lx - pts[0]![0]) / this.map.cols) * this.map.cols;
        if (shift) pts = pts.map(([x, z]) => [x + shift, z] as [number, number]);
      }
      for (const q of out.length ? pts.slice(1) : pts) out.push(q);
    }
    return out;
  }

  /** The roads' shape being made, a little in each picture (all at once held one up for 90 ms). */
  private pending: RoadMesh | null = null;

  private startMesh(): RoadMesh {
    let points = 0;
    let steps = 0;
    const there = new Set<number>();
    const list = [...this.routes.values()].flatMap((r) =>
      (r?.parts ?? []).flatMap(({ on }) => {
        if (there.has(on)) return [];
        there.add(on);
        // (Each has its place in the lists, in whatever order they are laid.)
        const { pts } = this.stretches[on]!;
        const at = { on, pts, v: points * 3, i: steps * 12 };
        points += pts.length;
        steps += Math.max(0, pts.length - 1);
        return [at];
      }),
    );
    if (!this.mesh) {
      // The nearest first: they are waited for.
      const { cols } = this.map;
      const far = ({ pts }: { pts: Way }): number =>
        Math.min(
          ...[pts[0]!, pts.at(-1)!].map(([x, z]) => {
            const dx = ((((x - this.camX) % cols) + cols * 1.5) % cols) - cols / 2;
            return Math.hypot(dx, z - this.camZ);
          }),
        );
      const way = new Map(list.map((l) => [l, far(l)]));
      list.sort((p, q) => way.get(p)! - way.get(q)!);
    }
    return {
      list,
      next: 0,
      P: new Float32Array(points * 9),
      S: new Float32Array(points * 9),
      C: new Float32Array(points * 9),
      T: new Float32Array(points * 3),
      I: new Uint32Array(steps * 12),
      at: new Map(),
      ground: this.ground,
      unsent: new Set(),
    };
  }

  /** Draws roads until `until` (ms); true when all are done. */
  private drawSome(m: RoadMesh, until: number): boolean {
    // Speed pass 5: a road that is on the map already lies as it lay, unless the ground has moved.
    const old = this.shown?.ground === m.ground ? this.shown : null;
    while (m.next < m.list.length) {
      const { on, pts, v: base, i: first } = m.list[m.next++]!;
      const count = pts.length * 3;
      const lain = old?.at.get(on);
      if (lain) {
        const [from, to] = [lain.v * 3, (lain.v + lain.n) * 3];
        m.P.set(old!.P.subarray(from, to), base * 3);
        m.S.set(old!.S.subarray(from, to), base * 3);
        m.T.set(old!.T.subarray(lain.v, lain.v + lain.n), base);
      }
      for (let i = 0; i < pts.length; i++) {
        if (!lain) this.lay(m, pts, i, base + i * 3);
        if (i > 0) {
          const p0 = base + (i - 1) * 3;
          const p1 = base + i * 3;
          for (const e of [0, 1]) {
            m.I.set(
              [p0 + e, p1 + e, p0 + e + 1, p0 + e + 1, p1 + e, p1 + e + 1],
              first + (i - 1) * 12 + e * 6,
            );
          }
        }
      }
      m.at.set(on, { v: base, n: count });
      this.paint(m, on);
      if (performance.now() >= until) break;
    }
    return m.next >= m.list.length;
  }

  private readonly slope: [number, number] = [0, 0];
  /** The three corners of a road at one of its points: where they stand and which way is aside. */
  private lay(m: RoadMesh, pts: readonly [number, number][], i: number, at: number): void {
    const [x, z] = pts[i]!;
    const u = pts[Math.max(0, i - 1)]!;
    const v = pts[Math.min(pts.length - 1, i + 1)]!;
    let dx = v[0] - u[0];
    let dz = v[1] - u[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // (How the ground rises there as well: looking up each edge by itself took three times as long.)
    const slant = this.f.form?.fine ? this.slope : undefined;
    const y = Math.max(
      0.004,
      slant ? drawnHeight(this.f.form!, x, z, slant) : groundAt(this.f, x, z),
    );
    // (Where a fjord or a cove cuts across, the road ends at the water: there a boat takes over.)
    const dry = !this.f.form || shoreAt(this.f.form, x, z) > -0.04 ? 1 : 0;
    const town = this.edges.at(x, z);
    for (const s of [1, 0, -1]) {
      m.T[at] = town;
      const o = at++ * 3;
      m.P[o] = x;
      // (Each edge half on its own ground and half cut level into the slope: the road keeps its width.)
      m.P[o + 1] = slant
        ? Math.max(0.004, y + (slant[0] * dz - slant[1] * dx) * s * 0.035 * 0.5)
        : y;
      m.P[o + 2] = z;
      m.S[o] = dz * s * dry;
      m.S[o + 1] = -dx * s * dry;
    }
  }

  /**
   * How a stretch looks now: as the best road on it that the realm knows of, and a little broader for
   * every other one.
   */
  private lookOf(on: number): readonly [r: number, g: number, b: number, width: number] {
    let best: number | undefined;
    let roads = 0;
    for (const key of this.stretches[on]!.roads) {
      const level = this.levels.get(key);
      if (level === undefined) continue;
      roads++;
      best = Math.max(best ?? 0, level);
    }
    const [r, g, b, width] = roadLook(best);
    return [r, g, b, width * (1 + 0.1 * Math.min(4, Math.max(0, roads - 1)))];
  }

  /** The width and the colour of a stretch now, over all its corners; false if it has them already. */
  private paint(m: RoadMesh, on: number): boolean {
    const { v, n } = m.at.get(on)!;
    const [r, g, b, width] = this.lookOf(on);
    const o0 = v * 3;
    const was = Math.fround(width) === m.S[o0 + 2] && Math.fround(r) === m.C[o0];
    for (let o = o0; o < o0 + n * 3; o += 3) {
      m.S[o + 2] = width;
      m.C[o] = r;
      m.C[o + 1] = g;
      m.C[o + 2] = b;
    }
    return !was;
  }

  /** A road has got better, or has come into sight or gone out of it. */
  private relevel(key: string): void {
    for (const { on } of this.routes.get(key)?.parts ?? []) this.repaint(on);
  }

  /**
   * Speed pass 5: only the part of the shape that looks different is painted anew, and only that is
   * sent to the graphics chip (all the roads of the world used to be drawn again). A stretch that has
   * not been drawn yet takes its look when it is.
   */
  private repaint(on: number): void {
    if (this.pending?.at.has(on)) this.paint(this.pending, on);
    const m = this.shown;
    const part = m?.at.get(on);
    if (!m || !part || !this.mesh || !this.paint(m, on)) return;
    const lists = (['side', 'color'] as const).map(
      (name) => this.mesh!.geometry.getAttribute(name) as THREE.BufferAttribute,
    );
    // Far out no roads are drawn and nothing is sent, for many turns perhaps: each part waits there
    // only once. (three.js empties the list of parts when it has sent them.)
    if (!lists[1]!.updateRanges.length) m.unsent.clear();
    for (const a of lists) {
      if (!m.unsent.has(on)) a.addUpdateRange(part.v * 3, part.n * 3);
      a.needsUpdate = true;
    }
    m.unsent.add(on);
  }

  private showMesh(m: RoadMesh): void {
    if (this.mesh) {
      this.group.remove(this.mesh, this.twin!);
      this.mesh.geometry.dispose();
      this.mesh = this.twin = null;
    }
    this.shown = m;
    if (!m.I.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.P, 3));
    g.setAttribute('side', new THREE.BufferAttribute(m.S, 3));
    g.setAttribute('color', new THREE.BufferAttribute(m.C, 3));
    g.setAttribute('town', new THREE.BufferAttribute(m.T, 1));
    g.setIndex(new THREE.BufferAttribute(m.I, 1));
    this.mesh = new THREE.Mesh(g, this.material);
    this.twin = new THREE.Mesh(g, this.material);
    for (const o of [this.mesh, this.twin]) {
      wholeWorldBall(o, this.map.cols, this.map.rows);
      // (Under the rivers and their banks: a river runs over a road that has no bridge.)
      o.renderOrder = 1.3;
    }
    this.group.add(this.mesh, this.twin);
    // (Both copies used to lie on the same spot until the camera next moved.)
    this.place(this.camX);
  }

  /** Places the two copies either side of the date line, nearest the camera first. */
  place(camX: number, camZ = this.camZ): void {
    this.camX = camX;
    this.camZ = camZ;
    if (!this.mesh || !this.twin) return;
    const cols = this.map.cols;
    const near = Math.round((camX - cols / 2) / cols) * cols;
    this.mesh.position.x = near;
    this.twin.position.x = near + (camX - near > cols / 2 ? cols : -cols);
  }
}
