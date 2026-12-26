/**
 * Realm colours (Phase 8 settings). The normal palette is each faction's own colour from the
 * data. The colour-blind-safe palette uses colours that stay distinct under the common forms of
 * colour blindness (Okabe–Ito and Paul Tol's sets), assigned so that realms whose capitals are
 * near each other get different colours. Display only: never part of the game state.
 */
import { ALIKE_DELTA_E, worstDeltaE } from './colourVision.ts';
import { factionById, factions, settlementById } from './staticData.ts';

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
function safeAssignment(): Map<string, { color: string; pattern: number }> {
  const ids = factions.map((f) => f.id).sort();
  const pos = new Map<string, [number, number]>();
  for (const f of factions) {
    const c = settlementById.get(f.capital);
    if (c) pos.set(f.id, [c.lat, c.lon]);
  }
  const dist = (a: string, b: string) => {
    const p = pos.get(a);
    const q = pos.get(b);
    if (!p || !q) return 1e9;
    const dLon = Math.min(Math.abs(p[1] - q[1]), 360 - Math.abs(p[1] - q[1]));
    return (p[0] - q[0]) ** 2 + dLon ** 2;
  };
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
  const out = new Map<string, { color: string; pattern: number }>();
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

let safe: Map<string, { color: string; pattern: number }> | null = null;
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
export function colourBlindAssignment(): ReadonlyMap<string, { color: string; pattern: number }> {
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
