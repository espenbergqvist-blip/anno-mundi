/**
 * Realm colours (Phase 8 settings). The normal palette is each faction's own colour from the
 * data. The colour-blind-safe palette uses colours that stay distinct under the common forms of
 * colour blindness (Okabe–Ito and Paul Tol's sets), assigned so that realms whose capitals are
 * near each other get different colours. Display only: never part of the game state.
 */
import { ALIKE_DELTA_E, worstDeltaE } from './colourVision.ts';
import { factionById, factions, settlementById } from './staticData.ts';
import type { Tie } from './workerDiplomacy.ts';

export const INDEPENDENT_COLOR = '#9a9a9a';

/**
 * Okabe–Ito (without black) followed by Paul Tol's "bright" and "vibrant" sets. Phase 12b: two
 * vibrant blues that were near-copies of others (#0077bb, #33bbee; ΔE under 3 and 7 even for normal
 * vision) were replaced by Tol's indigo and dark red-brown, the candidates furthest from every
 * other colour under normal, protan and deutan vision (colourVision.ts).
 */
const SAFE = [
  '#e69f00',
  '#56b4e9',
  '#009e73',
  '#f0e442',
  '#0072b2',
  '#d55e00',
  '#cc79a7',
  '#4477aa',
  '#ee6677',
  '#228833',
  '#ccbb44',
  '#66ccee',
  '#aa3377',
  '#ee7733',
  '#332288',
  '#663333',
  '#ee3377',
  '#cc3311',
  '#009988',
];

/**
 * Phase 12b: patterns drawn over the political map in colour-blind mode, so realms are told apart
 * by more than colour: rising and falling diagonals, horizontal and vertical lines, dots, a grid,
 * diamonds and large dots. The renderers draw them by number (packages/render/src/patterns.ts and
 * the 3D terrain shader); the count must match theirs.
 */
export const PATTERN_COUNT = 8;

/** A fixed hash of a realm id, for tie-breaks that do not depend on the order of the data. */
function idHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Greedy assignment over realms in id order. Each realm takes the colour that looks least like
 * those of its 8 nearest neighbours (by capital), judged under normal vision and the red–green
 * forms of colour blindness (colourVision.ts); then the pattern least used by neighbours whose
 * colours look alike, so two neighbours that a colour-blind player could confuse differ in pattern.
 */
function safeAssignment(): Map<string, Safe> {
  const pos = new Map<string, [number, number]>();
  for (const f of factions) {
    const c = settlementById.get(f.capital);
    if (c) pos.set(f.id, [c.lat, c.lon]);
  }
  return assignSafe(
    factions.map((f) => f.id),
    (a, b) => {
      const p = pos.get(a);
      const q = pos.get(b);
      return p && q ? apart(p, q) : 1e9;
    },
  );
}

/** How far apart two places are, squared, in degrees (only to tell near from far). */
function apart(p: readonly [number, number], q: readonly [number, number]): number {
  const dLon = Math.min(Math.abs(p[1] - q[1]), 360 - Math.abs(p[1] - q[1]));
  return (p[0] - q[0]) ** 2 + dLon ** 2;
}

interface Safe {
  color: string;
  pattern: number;
}

/** The same for anything that lies on the map; `dist` tells how near two of them are. */
function assignSafe(
  all: readonly string[],
  dist: (a: string, b: string) => number,
): Map<string, Safe> {
  const ids = [...all].sort();
  const alike = new Map<string, boolean>();
  const looksAlike = (a: string, b: string) => {
    const key = a < b ? `${a}${b}` : `${b}${a}`;
    let v = alike.get(key);
    if (v === undefined) {
      v = a === b || worstDeltaE(a, b) < ALIKE_DELTA_E;
      alike.set(key, v);
    }
    return v;
  };
  const out = new Map<string, Safe>();
  ids.forEach((id, i) => {
    const nearest = ids
      .filter((o) => o !== id && out.has(o))
      .sort((a, b) => dist(id, a) - dist(id, b));
    const near = nearest.slice(0, 8);
    // Colour: an identical colour counts fully, one that merely looks alike counts half.
    let best = SAFE[i % SAFE.length]!;
    let bestScore = Infinity;
    for (const c of SAFE) {
      let score = 0;
      near.forEach((o, rank) => {
        const oc = out.get(o)!.color;
        if (oc === c) score += 2 * (8 - rank);
        else if (looksAlike(oc, c)) score += 8 - rank;
      });
      if (score < bestScore) {
        best = c;
        bestScore = score;
      }
    }
    // Pattern: over the 12 nearest, neighbours whose colour looks alike weigh four times as much
    // as the others.
    const h = idHash(id);
    let pattern = h % PATTERN_COUNT;
    let patternScore = Infinity;
    for (let k = 0; k < PATTERN_COUNT; k++) {
      const p = (h + k) % PATTERN_COUNT;
      let score = 0;
      nearest.slice(0, 12).forEach((o, rank) => {
        const other = out.get(o)!;
        if (other.pattern === p) score += (12 - rank) * (looksAlike(other.color, best) ? 4 : 1);
      });
      if (score < patternScore) {
        pattern = p;
        patternScore = score;
      }
    }
    out.set(id, { color: best, pattern });
  });
  return out;
}

let safe: Map<string, Safe> | null = null;
let colourBlind = false;

export function setColourBlind(on: boolean): void {
  colourBlind = on;
}

/** The colour a realm is drawn in, under the current palette. */
export function factionColor(id: string | null | undefined): string {
  if (!id) return INDEPENDENT_COLOR;
  if (colourBlind) {
    safe ??= safeAssignment();
    return safe.get(id)?.color ?? INDEPENDENT_COLOR;
  }
  return factionById.get(id)?.color ?? INDEPENDENT_COLOR;
}

/**
 * Phase 12b: the pattern a realm is drawn with on the political map in colour-blind mode
 * (0–7), or null outside colour-blind mode and for land no realm holds.
 */
export function factionPattern(id: string | null | undefined): number | null {
  if (!colourBlind || !id) return null;
  safe ??= safeAssignment();
  return safe.get(id)?.pattern ?? null;
}

/** Tests: the colour-blind assignment for every realm. */
export function colourBlindAssignment(): ReadonlyMap<string, Safe> {
  safe ??= safeAssignment();
  return safe;
}

/**
 * Phase 18b: the faith map. Related faiths have related colours; none stands for good or bad.
 * In colour-blind mode each faith also carries a pattern (its place in this list).
 */
const FAITH_COLOR: Readonly<Record<string, string>> = {
  latin_christianity: '#d9b13b',
  reformed_church: '#a3a06b',
  eastern_orthodox: '#a8502e',
  miaphysite: '#7a3b52',
  church_of_the_east: '#c98a6a',
  sunni_islam: '#3f8f58',
  shia_islam: '#1f6d6a',
  ibadi_islam: '#86ad4d',
  judaism: '#4a6fb5',
  zoroastrianism: '#d8662f',
  hinduism: '#e0893a',
  jainism: '#e6cf8a',
  buddhism: '#b8483e',
  chinese_religion: '#c7a15c',
  shinto_buddhist: '#d47a8d',
  tengri_steppe: '#6fa8c9',
  norse_traditional: '#5a7088',
  slavic_baltic_traditions: '#7d9a6b',
  uralic_traditions: '#94b3ac',
  west_african_traditional: '#8c5fa3',
  bantu_traditions: '#b18ac0',
  mesoamerican_religion: '#2f9aa0',
  andean_religion: '#5f4c9a',
  north_american_traditions: '#a37b4c',
  polynesian_oceanic: '#3c7fc0',
  aboriginal_traditions: '#c4562f',
  south_american_lowland_traditions: '#5d8a34',
};
const FAITH_IDS = Object.keys(FAITH_COLOR).sort();
export const faithColor = (id: string): string => FAITH_COLOR[id] ?? INDEPENDENT_COLOR;
export function faithPattern(id: string): number {
  return Math.max(0, FAITH_IDS.indexOf(id)) % PATTERN_COUNT;
}

/**
 * The map of cultures (owner request, 31 December 2026): cultures of one group have related colours,
 * those that live side by side differ. None stands for good or bad.
 */
const CULTURE_COLOR: Readonly<Record<string, string>> = {
  frankish: '#3f66b5',
  german: '#8fa3d1',
  italian: '#4fa3c7',
  iberian: '#2b7f96',
  english: '#8a7cc9',
  norse: '#2f7d78',
  gaelic: '#6dbd8f',
  brythonic: '#b5d6a0',
  west_slavic: '#c9605a',
  east_slavic: '#9c3a48',
  south_slavic: '#e0907f',
  magyar: '#d8b04a',
  finnic: '#b9a7c9',
  baltic: '#7d5a78',
  greek: '#8b4fa0',
  caucasian: '#cf8fd2',
  andalusi: '#b3c64f',
  berber: '#7ea042',
  arab: '#2f7f45',
  persian: '#d98a33',
  turko_persian: '#a5572a',
  kurdish: '#efc07a',
  turkic_steppe: '#cdb981',
  mongolic: '#8f7a4c',
  mande: '#c65a2e',
  central_sudanic: '#e59a5c',
  songhai: '#8c3f24',
  yoruba: '#7a2f4a',
  nubian: '#5b4a8f',
  ethiopian: '#a868ba',
  swahili: '#2f8fb0',
  southern_bantu: '#6f7dc4',
  north_indian: '#e0a12f',
  dravidian: '#b84f2c',
  chinese: '#c4544a',
  japanese: '#e08aa0',
  korean: '#6f7fc4',
  tibetan: '#8a5a9c',
  mainland_sea: '#3f9a6a',
  vietic: '#b6cf5a',
  malay_javanese: '#2f8a94',
  maya: '#2f9a7a',
  central_mexican: '#d06a3a',
  andes: '#5f4c9a',
  north_american: '#a37b4c',
  caribbean_amazonian: '#5d8a34',
  polynesian: '#3c7fc0',
  americas_oceania: '#7fa6a0',
};

let safeCultures: Map<string, Safe> | null = null;
/** In colour-blind mode as for the realms: cultures are as near as their two nearest towns. */
function cultureAssignment(): Map<string, Safe> {
  if (safeCultures) return safeCultures;
  const towns = new Map<string, [number, number][]>();
  for (const s of settlementById.values()) {
    const list = towns.get(s.culture);
    if (list) list.push([s.lat, s.lon]);
    else towns.set(s.culture, [[s.lat, s.lon]]);
  }
  const known = new Map<string, number>();
  safeCultures = assignSafe([...towns.keys()], (a, b) => {
    const key = a < b ? `${a} ${b}` : `${b} ${a}`;
    let d = known.get(key);
    if (d === undefined) {
      d = Infinity;
      for (const p of towns.get(a)!) for (const q of towns.get(b)!) d = Math.min(d, apart(p, q));
      known.set(key, d);
    }
    return d;
  });
  return safeCultures;
}
export const cultureColor = (id: string): string =>
  (colourBlind ? cultureAssignment().get(id)?.color : CULTURE_COLOR[id]) ?? INDEPENDENT_COLOR;
export const culturePattern = (id: string): number | null =>
  colourBlind ? (cultureAssignment().get(id)?.pattern ?? null) : null;

/**
 * The map of relations (owner request, 31 December 2026): what a realm is to the one whose relations
 * are shown. Second colour and pattern: colour-blind mode.
 */
const TIE_LOOK: Readonly<Record<Tie, readonly [string, string, number | null]>> = {
  own: ['#f2cf52', '#f0e442', null],
  alliance: ['#2f6fd0', '#0072b2', 5],
  vassal: ['#74c0e8', '#56b4e9', 2],
  overlord: ['#7a4bb0', '#332288', 3],
  peace: ['#3f9f96', '#009e73', 4],
  ceasefire: ['#c9a0c4', '#cc79a7', 1],
  friendly: ['#7fb857', '#b2df8a', 7],
  neutral: ['#9dafbf', '#a9b4bf', null],
  hostile: ['#e8944a', '#e69f00', 0],
  war: ['#c4261d', '#b2182b', 6],
  none: ['#5f5a55', '#5c5c5c', null],
};
/** In the order of the legend. */
export const TIES = Object.keys(TIE_LOOK) as Tie[];
export const tieColor = (tie: Tie): string => TIE_LOOK[tie][colourBlind ? 1 : 0];
export const tiePattern = (tie: Tie): number | null => (colourBlind ? TIE_LOOK[tie][2] : null);
