/**
 * Names written across the map, as in an atlas (owner request, 31 December 2026): where the letters
 * of each realm's name and of each sea, river, range, desert and region go. Pure geometry in tiles
 * (x east, y south): the map only draws what comes out. Nothing here knows about fonts but the
 * width of each letter, given by the caller in ems.
 *
 * The work is cut into steps (generators), as it is done between two pictures while the game runs.
 */

/** A realm on the map, by the regions it holds. */
export interface RealmNames {
  /** Realm id per region index; null for no realm, or one the player has not heard of. */
  realmOf: readonly (string | null)[];
  /** What each is called: in full, and shorter where there is no room. */
  names: Readonly<Record<string, { full: string; short?: string }>>;
}

export type PlaceKind =
  'ocean' | 'sea' | 'gulf' | 'strait' | 'lake' | 'river' | 'mountains' | 'desert' | 'region';

/** A place name: `line` in tiles, from west to east (x may run past the edge of the map). */
export interface PlaceLabel {
  id: string;
  name: string;
  kind: PlaceKind;
  /** 1 is shown furthest out, 4 only close in. */
  rank: number;
  line: readonly (readonly [number, number])[];
}

export type NameStyle = 'realm' | 'water' | 'land';

/** The width of a letter in ems. */
export type Advance = (ch: string, style: NameStyle) => number;

export interface PlacedGlyph {
  ch: string;
  /** The middle of the letter, half its height above the line it stands on. */
  x: number;
  y: number;
  /** Clockwise from east, in radians. */
  angle: number;
}

/** The nearest point of a drawn river, if one is near. */
export type NearRiver = (x: number, y: number) => readonly [number, number] | null;

/** Zooms (pixels per tile) between which a name comes and goes: unseen, whole, whole, unseen. */
export type Band = readonly [number, number, number, number];

export interface PlacedName {
  id: string;
  text: string;
  style: NameStyle;
  /** Height of the letters (one em) in tiles. */
  size: number;
  band: Band;
  glyphs: PlacedGlyph[];
}

/** Half the height of a capital letter, in ems. */
const HALF_CAP = 0.35;
/** The largest and the smallest lettering of a realm (em, in tiles). */
const REALM_MAX = 8.5;
const REALM_MIN = 0.42;
/** Space between two letters of a realm's name, in ems. */
const SPACE_MIN = 0.06;
const SPACE_MAX = 0.95;
/** Room between the letters and the frontier, as a share of half a capital's height. */
const ROOM = 1.15;
/** Places are written a little larger before they come, and come quickly: few are seen half faded. */
const PLACE_PX_IN = [10, 11] as const;
/** Letters come in as they can be read, and go when they are too large to be read as a name. */
const PX_IN = [7.5, 9.5] as const;
const REALM_PX_OUT = [105, 190] as const;
/** By this zoom the towns are the picture: every realm's name has gone. */
const REALM_PPT_OUT = [16, 36] as const;

/** Letters as they are drawn: a combining mark stays with its letter. */
export function lettersOf(text: string): string[] {
  const out: string[] = [];
  for (const ch of text.normalize('NFC'))
    if (out.length && /\p{M}/u.test(ch)) out[out.length - 1] += ch;
    else out.push(ch);
  return out;
}

/** The zooms at which lettering of this size (em, in tiles) shows. */
export function bandOf(
  size: number,
  pxOut: readonly [number, number],
  pptOut: readonly [number, number] = [Infinity, Infinity],
  pxIn: readonly [number, number] = PX_IN,
): Band {
  const a = pxIn[0] / size;
  const b = pxIn[1] / size;
  const c = Math.max(b, Math.min(pptOut[0], pxOut[0] / size));
  return [a, b, c, Math.max(c * 1.2, Math.min(pptOut[1], pxOut[1] / size))];
}

/** How much of a name shows at a zoom, 0 to 1 (names3d.ts eases the same band in its shader). */
export function shownAt(b: Band, ppt: number): number {
  const up = Math.min(1, Math.max(0, (ppt - b[0]) / (b[1] - b[0])));
  const down = Math.min(1, Math.max(0, (b[3] - ppt) / (b[3] - b[2])));
  return Math.min(up, down);
}

type Pt = readonly [number, number];

/** A line with its length at each point, to walk along. */
class Track {
  readonly at: number[] = [0];
  readonly pts: readonly Pt[];
  constructor(pts: readonly Pt[]) {
    this.pts = pts;
    for (let i = 1; i < pts.length; i++)
      this.at.push(
        this.at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]),
      );
  }
  get length(): number {
    return this.at[this.at.length - 1]!;
  }
  /** The point so far along; beyond its ends the line goes straight on. */
  point(s: number): [number, number] {
    let i = 1;
    while (i < this.at.length - 1 && this.at[i]! < s) i++;
    const [a, b] = [this.pts[i - 1]!, this.pts[i]!];
    const t = (s - this.at[i - 1]!) / (this.at[i]! - this.at[i - 1]! || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
}

/** Sets letters along a line, the middle of the text at `mid`. */
function setAlong(
  letters: readonly string[],
  widths: readonly number[],
  size: number,
  space: number,
  track: Track,
  mid: number,
): PlacedGlyph[] {
  const total = widths.reduce((a, b) => a + b, 0) + space * (letters.length - 1);
  let s = mid - (total * size) / 2;
  const out: PlacedGlyph[] = [];
  letters.forEach((ch, i) => {
    const half = (widths[i]! * size) / 2;
    const c = s + half;
    // (The direction over a little more than the letter: neighbours turn together.)
    const reach = Math.max(half, size * 0.5);
    const [x0, y0] = track.point(c - reach);
    const [x1, y1] = track.point(c + reach);
    const [x, y] = track.point(c);
    if (ch.trim()) out.push({ ch, x, y, angle: Math.atan2(y1 - y0, x1 - x0) });
    s = c + half + space * size;
  });
  return out;
}

/** Land this near (in tiles) belongs together: islands and both shores of a strait. */
const REACH = 3;

/** A piece of land that one realm holds. */
export interface Piece {
  /** Its tiles: column (may run past the edge of the map), row, column, row, … */
  tiles: number[];
  /** Names the land itself: the same when neither its shape nor what is known of it has changed. */
  key: string;
}

/**
 * The land of each realm in connected pieces, the largest first. Narrow straits do not
 * part them. Ground that was never known (2 in `sight`) does not count.
 */
export function* realmPieces(
  map: { cols: number; rows: number; region: Uint16Array },
  realmOf: readonly (string | null)[],
  sight: Uint8Array | null,
): Generator<void, Map<string, Piece[]>, void> {
  const { cols, rows, region } = map;
  const ids = [...new Set(realmOf.filter((r): r is string => r !== null))].sort();
  const num = new Map(ids.map((id, i) => [id, i + 1]));
  const ofRegion = Uint16Array.from(realmOf, (r) => (r === null ? 0 : num.get(r)!));
  const owner = new Uint16Array(cols * rows);
  for (let i = 0; i < owner.length; i++) if (sight?.[i] !== 2) owner[i] = ofRegion[region[i]!] ?? 0;
  yield;
  const out = new Map<string, Piece[]>(ids.map((id) => [id, []]));
  let steps = 0;
  for (let i = 0; i < owner.length; i++) {
    const o = owner[i]!;
    if (!o) continue;
    const tiles = [i % cols, Math.floor(i / cols)];
    owner[i] = 0;
    let hash = 0;
    for (let k = 0; k < tiles.length; k += 2) {
      if (++steps % 6000 === 0) yield;
      const x = tiles[k]!;
      const y = tiles[k + 1]!;
      hash = (Math.imul(hash, 31) + y * cols + x) | 0;
      for (let dy = -REACH; dy <= REACH; dy++) {
        const r = y + dy;
        if (r < 0 || r >= rows) continue;
        for (let dx = -REACH; dx <= REACH; dx++) {
          const j = r * cols + ((((x + dx) % cols) + cols) % cols);
          if (owner[j] !== o) continue;
          owner[j] = 0;
          tiles.push(x + dx, r);
        }
      }
    }
    const id = ids[o - 1]!;
    out.get(id)!.push({ tiles, key: `${tiles[0]},${tiles[1]},${tiles.length},${hash}` });
  }
  for (const list of out.values()) list.sort((a, b) => b.tiles.length - a.tiles.length);
  return out;
}

/** The land of a piece as a grid, with the distance of each cell from the frontier. */
interface Room {
  /** Cells per row and rows, and tiles per cell. */
  w: number;
  h: number;
  cell: number;
  x0: number;
  y0: number;
  /** Distance to the nearest ground outside, in tiles. */
  far: Float32Array;
}

function roomOf(p: Piece): Room {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let k = 0; k < p.tiles.length; k += 2) {
    x0 = Math.min(x0, p.tiles[k]!);
    x1 = Math.max(x1, p.tiles[k]!);
    y0 = Math.min(y0, p.tiles[k + 1]!);
    y1 = Math.max(y1, p.tiles[k + 1]!);
  }
  // (Large realms are measured in cells of several tiles; a border of open cells all round.)
  const n = p.tiles.length / 2;
  const cell = n > 9000 ? 3 : n > 2500 ? 2 : 1;
  const w = Math.ceil((x1 - x0 + 1) / cell) + 4;
  const h = Math.ceil((y1 - y0 + 1) / cell) + 4;
  const count = new Uint8Array(w * h);
  for (let k = 0; k < p.tiles.length; k += 2)
    count[
      (Math.floor((p.tiles[k + 1]! - y0) / cell) + 2) * w +
        Math.floor((p.tiles[k]! - x0) / cell) +
        2
    ]!++;
  const own = (i: number) => count[i]! * 2 >= cell * cell;
  // Narrow water and gaps between its own land count as its own: a name may cross a strait or a bay.
  const inside = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      inside[i] =
        own(i) ||
        (own(i - 1) && own(i + 1)) ||
        (own(i - w) && own(i + w)) ||
        (own(i - w - 1) && own(i + w + 1)) ||
        (own(i - w + 1) && own(i + w - 1))
          ? 1
          : 0;
    }
  const far = new Float32Array(w * h);
  const D = Math.SQRT2;
  for (let i = 0; i < far.length; i++) far[i] = inside[i] ? 1e6 : 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (far[i])
        far[i] = Math.min(
          far[i - 1]! + 1,
          far[i - w]! + 1,
          far[i - w - 1]! + D,
          far[i - w + 1]! + D,
        );
    }
  for (let y = h - 2; y > 0; y--)
    for (let x = w - 2; x > 0; x--) {
      const i = y * w + x;
      if (far[i])
        far[i] = Math.min(
          far[i]!,
          far[i + 1]! + 1,
          far[i + w]! + 1,
          far[i + w + 1]! + D,
          far[i + w - 1]! + D,
        );
    }
  // From the middle of the cell to the edge of the ground outside.
  for (let i = 0; i < far.length; i++) far[i] = Math.max(0, far[i]! - 0.5) * cell;
  return { w, h, cell, x0: x0 - 2 * cell, y0: y0 - 2 * cell, far };
}

/** The room round a point (between the cells, so that nothing jumps). */
function roomAt(r: Room, x: number, y: number): number {
  const fx = (x - r.x0) / r.cell - 0.5;
  const fy = (y - r.y0) / r.cell - 0.5;
  const cx = Math.floor(fx);
  const cy = Math.floor(fy);
  if (cx < 0 || cy < 0 || cx >= r.w - 1 || cy >= r.h - 1) return 0;
  const [u, v] = [fx - cx, fy - cy];
  const i = cy * r.w + cx;
  return (
    (r.far[i]! * (1 - u) + r.far[i + 1]! * u) * (1 - v) +
    (r.far[i + r.w]! * (1 - u) + r.far[i + r.w + 1]! * u) * v
  );
}

/** A bow: a straight line through a point, bent by `sag` of its length. */
interface Bow {
  x: number;
  y: number;
  angle: number;
  sag: number;
  length: number;
}
/** A point of the bow, `t` from −½ to ½. */
function bowAt(b: Bow, t: number): [number, number] {
  const u = t * b.length;
  // (Bent about its own middle height, so the whole of it stays on the land.)
  const v = b.sag * b.length * (4 * t * t - 1 / 3);
  const [c, s] = [Math.cos(b.angle), Math.sin(b.angle)];
  return [b.x + u * c - v * s, b.y + u * s + v * c];
}

const SAMPLES = 14;
const SAGS = [0, -0.06, 0.06, -0.13, 0.13];

/** Large letters count most, then how much of the land they span. */
const scoreOf = (size: number, span: number) => Math.pow(size, 0.6) * Math.pow(span, 0.4);

interface Fit {
  bow: Bow;
  size: number;
  /** Space between the letters, in ems. */
  space: number;
  score: number;
}

/**
 * The best place for a name of a certain width in a piece of land: the largest letters that fit,
 * along the land's own direction, more spread out where there is room, and rather level than steep.
 */
function* bestFit(
  room: Room,
  piece: Piece,
  width: number,
  gaps: number,
): Generator<void, Fit | null, void> {
  // The land's middle and direction.
  const n = piece.tiles.length / 2;
  // (Lettering in keeping with the realm's size, so that a small one does not shout.)
  const cap = Math.min(REALM_MAX, 0.45 + 0.105 * Math.sqrt(n));
  let [mx, my] = [0, 0];
  for (let k = 0; k < piece.tiles.length; k += 2) {
    mx += piece.tiles[k]! + 0.5;
    my += piece.tiles[k + 1]! + 0.5;
  }
  mx /= n;
  my /= n;
  let [xx, yy, xy] = [1 / 12, 1 / 12, 0];
  for (let k = 0; k < piece.tiles.length; k += 2) {
    const dx = piece.tiles[k]! + 0.5 - mx;
    const dy = piece.tiles[k + 1]! + 0.5 - my;
    xx += (dx * dx) / n;
    yy += (dy * dy) / n;
    xy += (dx * dy) / n;
  }
  const axis = 0.5 * Math.atan2(2 * xy, xx - yy);
  // (Read from left to right, and never quite upright.)
  const steep = (75 * Math.PI) / 180;
  const angles = [
    ...new Set(
      [0, ...[-0.7, -0.45, -0.22, 0, 0.22, 0.45, 0.7].map((d) => axis + d)].map((a) => {
        const r = a - Math.PI * Math.round(a / Math.PI);
        return Math.round(Math.max(-steep, Math.min(steep, r)) * 100) / 100;
      }),
    ),
  ];
  // Middles to try: the roomiest cell of each patch of a coarse grid.
  const patch = Math.max(1, Math.round(Math.sqrt(n / (room.cell * room.cell)) / 8));
  const middles: [number, number, number][] = [];
  for (let y = 0; y < room.h; y += patch)
    for (let x = 0; x < room.w; x += patch) {
      let best = -1;
      let most = 0;
      for (let dy = 0; dy < patch && y + dy < room.h; dy++)
        for (let dx = 0; dx < patch && x + dx < room.w; dx++) {
          const i = (y + dy) * room.w + x + dx;
          if (room.far[i]! > most) {
            most = room.far[i]!;
            best = i;
          }
        }
      if (best >= 0)
        middles.push([
          room.x0 + ((best % room.w) + 0.5) * room.cell,
          room.y0 + (Math.floor(best / room.w) + 0.5) * room.cell,
          most,
        ]);
    }
  middles.sort((a, b) => b[2] - a[2] || a[1] - b[1] || a[0] - b[0]);
  middles.length = Math.min(middles.length, 70);
  const longest = Math.min(
    Math.hypot(room.w, room.h) * room.cell,
    cap * (width + SPACE_MAX * gaps),
  );
  let fit: Fit | null = null;
  let tries = 0;
  for (const [x, y, open] of middles) {
    // (Not even the middle has room for letters as large as those found already.)
    const widest = Math.min(cap, open / (HALF_CAP * ROOM));
    if (fit && scoreOf(widest, longest) <= fit.score) continue;
    for (const angle of angles)
      for (const sag of SAGS) {
        if (++tries % 150 === 0) yield;
        const level =
          1 - 0.3 * Math.pow(Math.abs(angle) / (Math.PI / 2), 1.5) - Math.abs(sag) * 0.7;
        for (let length = longest; length > REALM_MIN * width; length *= 0.86) {
          // The most that could come of it. Shorter ones are worth less still.
          const most = Math.min(widest, length / (width + SPACE_MIN * gaps));
          if (most < REALM_MIN) break;
          if (fit && scoreOf(most, length) * level <= fit.score) break;
          const bow = { x, y, angle, sag, length };
          // The room along it: what it is at the tightest place, but for one or two.
          let tight = Infinity;
          for (let k = 0; k <= SAMPLES && tight > 0; k++) {
            // (From the ends inwards: those are the first to leave the land.)
            const t = (k & 1 ? -1 : 1) * (0.5 - (k >> 1) / SAMPLES);
            tight = Math.min(tight, roomAt(room, ...bowAt(bow, t)));
          }
          const size = Math.min(tight / (HALF_CAP * ROOM), most);
          if (size < REALM_MIN) continue;
          const space = gaps ? Math.min(SPACE_MAX, (length / size - width) / gaps) : 0;
          const span = size * (width + space * gaps);
          const score = scoreOf(size, span) * level;
          if (!fit || score > fit.score)
            fit = { bow: { ...bow, length: span }, size, space, score };
        }
      }
  }
  return fit;
}

/** Where a realm's name goes on one piece of its land; null when there is no room for it. */
export function* fitRealmName(
  id: string,
  name: { full: string; short?: string },
  piece: Piece,
  advance: Advance,
): Generator<void, PlacedName | null, void> {
  const room = roomOf(piece);
  let best: { fit: Fit; letters: string[]; widths: number[]; text: string } | null = null;
  for (const text of [name.full, ...(name.short && name.short !== name.full ? [name.short] : [])]) {
    const letters = lettersOf(text);
    const widths = letters.map((ch) => advance(ch, 'realm'));
    const width = widths.reduce((a, b) => a + b, 0);
    const fit = yield* bestFit(room, piece, width, letters.length - 1);
    if (!fit) continue;
    // The full name where it can be nearly as large as the short one, or is large anyway.
    if (best && best.fit.size >= Math.min(2.4, fit.size * 0.66)) break;
    best = { fit, letters, widths, text };
  }
  if (!best) return null;
  const { bow, size, space } = best.fit;
  const track = new Track(Array.from({ length: 33 }, (_, i) => bowAt(bow, i / 32 - 0.5)));
  return {
    id,
    text: best.text,
    style: 'realm',
    size,
    band: bandOf(size, REALM_PX_OUT, REALM_PPT_OUT),
    glyphs: setAlong(best.letters, best.widths, size, space, track, track.length / 2),
  };
}

/** Other pieces of a realm's land get its name too when they are as large as this. */
const PIECE_TILES = 70;
/** Fewer tiles than this are a dot on the map, which has its town's name. */
const SPECK = 6;
const PIECE_SHARE = 0.12;
const PIECE_SIZE = 0.75;

/** Fits already found, by realm, name and land: most orders change none, a conquest only a few. */
export type FitCache = Map<string, PlacedName | null>;

/** The names of all realms, each on its own land. */
export function* realmNames(
  map: { cols: number; rows: number; region: Uint16Array },
  realms: RealmNames,
  sight: Uint8Array | null,
  advance: Advance,
  cache: FitCache = new Map(),
): Generator<void, PlacedName[], void> {
  const pieces = yield* realmPieces(map, realms.realmOf, sight);
  const out: PlacedName[] = [];
  const used: FitCache = new Map();
  for (const [id, list] of pieces) {
    const name = realms.names[id];
    if (!name) continue;
    for (const [i, piece] of list.entries()) {
      const n = piece.tiles.length;
      if (n < SPECK * 2) break;
      if (i > 0 && (n < PIECE_TILES * 2 || n < list[0]!.tiles.length * PIECE_SHARE)) break;
      const key = `${id}|${name.full}|${name.short ?? ''}|${piece.key}`;
      let fit = cache.get(key);
      if (fit === undefined) {
        fit = yield* fitRealmName(id, name, piece, advance);
        // (At once: should this work be begun anew before it is done, nothing is fitted twice.)
        cache.set(key, fit);
      }
      used.set(key, fit);
      if (fit && (i === 0 || fit.size >= PIECE_SIZE)) out.push(fit);
    }
  }
  // (Only what the map shows now is kept.)
  cache.clear();
  for (const [k, v] of used) cache.set(k, v);
  return out;
}

/** Lettering of places by rank (em, in tiles): furthest out first. */
const PLACE_SIZE: Readonly<Record<'wide' | 'river', readonly number[]>> = {
  wide: [5.4, 2.3, 1.15, 0.72],
  river: [1.05, 0.8, 0.6, 0.46],
};
const PLACE_PX_OUT = [46, 80] as const;
const RIVER_PX_OUT = [40, 66] as const;
const LAND = new Set<PlaceKind>(['mountains', 'desert', 'region']);
export const isWater = (k: PlaceKind) => !LAND.has(k);
/** The most space between two letters, in ems. */
const PLACE_SPACE: Readonly<Record<PlaceKind, number>> = {
  ocean: 0.9,
  sea: 0.45,
  gulf: 0.3,
  strait: 0.3,
  lake: 0.15,
  river: 0.22,
  mountains: 0.7,
  desert: 0.6,
  region: 0.6,
};

/** A flowing line through the points (Catmull–Rom). */
function flowing(pts: readonly Pt[], per = 8): Pt[] {
  if (pts.length < 3) return [...pts];
  const at = (i: number) => pts[Math.min(pts.length - 1, Math.max(0, i))]!;
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const f = (q: 0 | 1) =>
        0.5 *
        (2 * b[q] +
          (c[q] - a[q]) * t +
          (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
          (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  out.push(at(pts.length - 1));
  return out;
}

/** A long river has its name written again after so many tiles. */
const RIVER_REPEAT = 32;

/**
 * The river as it is drawn, near a line that only sketches its course: the line is drawn to the
 * nearest water and evened out, so that the letters bend with the river and not with each meander.
 */
function follow(line: readonly Pt[], near: NearRiver): Pt[] {
  const track = new Track(line);
  const n = Math.max(2, Math.round(track.length * 1.5));
  let pts = Array.from({ length: n + 1 }, (_, i): Pt => {
    const p = track.point((i / n) * track.length);
    return near(p[0], p[1]) ?? p;
  });
  for (let pass = 0; pass < 5; pass++)
    pts = pts.map((p, i) => {
      const a = pts[i - 1] ?? p;
      const b = pts[i + 1] ?? p;
      return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
    });
  return pts;
}

/** The letters with the gaps between them filled: no name may run through another's spaces. */
function closed(glyphs: readonly PlacedGlyph[], size: number): { x: number; y: number }[] {
  return glyphs.flatMap((g, i) => {
    const b = glyphs[i + 1];
    if (!b) return [g];
    const n = Math.max(1, Math.round(Math.hypot(b.x - g.x, b.y - g.y) / size));
    return Array.from({ length: n }, (_, k) => ({
      x: g.x + ((b.x - g.x) * k) / n,
      y: g.y + ((b.y - g.y) * k) / n,
    }));
  });
}

/** Words that say nothing about which land is meant. */
const COMMON = new Set(['land', 'lands', 'kingdom', 'empire', 'plain', 'coast', 'west']);
/** Whether a region is called like the realm it lies in ("Land of Rus'" in Kievan Rus'). */
function alike(place: string, realm: string): boolean {
  const words = (s: string) =>
    s
      .toLowerCase()
      .split(/[^\p{L}\p{M}]+/u)
      .filter((w) => w.length > 2 && !COMMON.has(w));
  const theirs = new Set(words(realm));
  return words(place).some((w) => theirs.has(w));
}

const WATERS = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);

/** Letters already on the map, found by where they are (columns wrap east to west). */
interface Letter {
  x: number;
  y: number;
  r: number;
  n: PlacedName;
  /** A sea, a range or a region: another one beside it keeps its distance. */
  wide: boolean;
}
class Taken {
  private readonly cells = new Map<number, Letter[]>();
  private readonly cols: number;
  constructor(cols: number) {
    this.cols = cols;
  }
  private key(x: number, y: number): number {
    const c = Math.floor((((x % this.cols) + this.cols) % this.cols) / 8);
    return Math.floor(y / 8) * 4096 + c;
  }
  add(n: PlacedName, wide = false): void {
    for (const g of closed(n.glyphs, n.size)) {
      const k = this.key(g.x, g.y);
      const it = { x: g.x, y: g.y, r: n.size * 0.55, n, wide };
      const there = this.cells.get(k);
      if (there) there.push(it);
      else this.cells.set(k, [it]);
    }
  }
  /** The names whose letters these letters would touch. */
  touched(glyphs: readonly PlacedGlyph[], size: number, wide = false): Set<PlacedName> {
    const out = new Set<PlacedName>();
    for (const g of closed(glyphs, size))
      for (let dy = -8; dy <= 8; dy += 8)
        for (let dx = -8; dx <= 8; dx += 8)
          for (const o of this.cells.get(this.key(g.x + dx, g.y + dy)) ?? []) {
            let d = Math.abs(o.x - g.x) % this.cols;
            if (d > this.cols / 2) d = this.cols - d;
            // (Two such names close beside each other would read as one.)
            const apart = wide && o.wide ? size * 0.8 : 0;
            if (Math.hypot(d, o.y - g.y) < o.r + size * 0.62 + apart) out.add(o.n);
          }
    return out;
  }
}

/** Whether two names are ever seen together. */
const meet = (a: Band, b: Band) => a[0] < b[3] * 0.92 && b[0] < a[3] * 0.92;

/**
 * The names of places. A place gives way to the realms and to places of a higher rank: it moves
 * aside where it can, or else shows only once the player is so near that the other name has gone.
 */
export function placeNames(
  map: {
    cols: number;
    rows: number;
    terrain?: Uint8Array;
    terrainKeys?: readonly string[];
  },
  places: readonly PlaceLabel[],
  realms: readonly PlacedName[],
  sight: Uint8Array | null,
  advance: Advance,
  nearRiver?: NearRiver,
): PlacedName[] {
  const taken = new Taken(map.cols);
  for (const r of realms) taken.add(r);
  const tile = (x: number, y: number) =>
    Math.min(map.rows - 1, Math.max(0, Math.floor(y))) * map.cols +
    (((Math.floor(x) % map.cols) + map.cols) % map.cols);
  // (The whole of each letter: no name runs over the edge of the known world.)
  const known = (glyphs: readonly PlacedGlyph[], size: number) =>
    !sight ||
    glyphs.every((g) =>
      [-0.5, 0, 0.5].every((d) => {
        const [x, y] = [Math.cos(g.angle) * size * d, Math.sin(g.angle) * size * d];
        return (
          sight[tile(g.x + x - y, g.y + y + x)] !== 2 && sight[tile(g.x + x + y, g.y + y - x)] !== 2
        );
      }),
    );
  const { terrain, terrainKeys } = map;
  const water = terrainKeys?.map((k) => WATERS.has(k));
  /** How many letters of a land's name lie in the water, or of a sea's on land. */
  const astray = (glyphs: readonly PlacedGlyph[], style: NameStyle) =>
    terrain && water
      ? glyphs.filter((g) => water[terrain[tile(g.x, g.y)]!] !== (style === 'water')).length
      : 0;
  const out: PlacedName[] = [];
  const order = [...places].sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1));
  for (const p of order) {
    const style: NameStyle = isWater(p.kind) ? 'water' : 'land';
    const letters = lettersOf(p.name);
    const widths = letters.map((ch) => advance(ch, style));
    const width = widths.reduce((a, b) => a + b, 0);
    const gaps = letters.length - 1;
    const river = p.kind === 'river';
    const course = flowing(p.line);
    const track = new Track(river && nearRiver ? follow(course, nearRiver) : course);
    // No longer than its own feature, or only a little; a small feature has small letters.
    const most = PLACE_SIZE[river ? 'river' : 'wide'][p.rank - 1]!;
    const size = Math.max(most * 0.5, Math.min(most, (track.length * 1.15) / width));
    const space = Math.max(
      0.02,
      Math.min(PLACE_SPACE[p.kind], (track.length / size - width) / gaps),
    );
    const band = bandOf(size, river ? RIVER_PX_OUT : PLACE_PX_OUT, undefined, PLACE_PX_IN);
    const copies = river ? Math.min(5, Math.max(1, Math.round(track.length / RIVER_REPEAT))) : 1;
    for (let copy = 0; copy < copies; copy++) {
      const middle = (track.length * (copy + 0.5)) / copies;
      const set = (across: number, along: number) => {
        const glyphs = setAlong(letters, widths, size, space, track, middle + along * size);
        // (Straight across the middle of the text, so that the letters keep together.)
        const mid = glyphs[glyphs.length >> 1]!;
        const [nx, ny] = [-Math.sin(mid.angle), Math.cos(mid.angle)];
        return glyphs.map((g) => ({
          ...g,
          x: g.x + nx * across * size,
          y: g.y + ny * across * size,
        }));
      };
      // A river's name stands beside the water, not in it.
      const tries: readonly (readonly [number, number])[] = river
        ? [
            [-0.75, 0],
            [0.75, 0],
            [-0.75, -3],
            [-0.75, 3],
            [0.75, -3],
            [0.75, 3],
          ]
        : [
            [0, 0],
            [-1.4, 0],
            [1.4, 0],
            [0, -2.5],
            [0, 2.5],
            [-2.6, 0],
            [2.6, 0],
            [0, -5],
            [0, 5],
          ];
      // (Some are written over water on purpose, as Polynesia.)
      const strays = river ? Infinity : astray(set(0, 0), style);
      // Nobody needs the name twice: a land called like its realm waits until the realm's name has gone.
      const twin = realms.filter((r) => p.kind === 'region' && alike(p.name, r.text));
      let last: { glyphs: PlacedGlyph[]; from: number } | null = null;
      for (const [across, along] of tries) {
        const glyphs = set(across, along);
        if (!known(glyphs, size) || astray(glyphs, style) > strays) continue;
        let from = 0;
        for (const o of [...taken.touched(glyphs, size, !river), ...twin])
          if (meet(o.band, band)) from = Math.max(from, o.band[3] * 0.92);
        if (!last || from < last.from) last = { glyphs, from };
        if (!from) break;
      }
      if (!last) continue;
      const up = Math.max(band[0], last.from);
      // (Nothing worth showing is left of it.)
      if (up > band[2] * 0.85) continue;
      const name: PlacedName = {
        id: p.id,
        text: p.name,
        style,
        size,
        band: [up, Math.max(band[1], up * 1.25), Math.max(band[2], up * 1.25), band[3]],
        glyphs: last.glyphs,
      };
      taken.add(name, !river);
      out.push(name);
    }
  }
  return out;
}
