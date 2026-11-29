/**
 * Realm colours (Phase 8 settings). The normal palette is each faction's own colour from the
 * data. The colour-blind-safe palette uses colours that stay distinct under the common forms of
 * colour blindness (Okabe–Ito and Paul Tol's sets), assigned so that realms whose capitals are
 * near each other get different colours. Display only: never part of the game state.
 */
import { factionById, factions, settlementById } from './staticData.ts';

export const INDEPENDENT_COLOR = '#9a9a9a';

/** Okabe–Ito (without black) followed by Paul Tol's "bright" and "vibrant" sets. */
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
  '#0077bb',
  '#33bbee',
  '#ee3377',
  '#cc3311',
  '#009988',
];

/** Greedy assignment: each realm takes the colour least used by its 8 nearest neighbours. */
function safeAssignment(): Map<string, string> {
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
  const out = new Map<string, string>();
  ids.forEach((id, i) => {
    const near = ids
      .filter((o) => o !== id && out.has(o))
      .sort((a, b) => dist(id, a) - dist(id, b))
      .slice(0, 8);
    const used = new Map<string, number>();
    near.forEach((o, rank) => {
      const c = out.get(o)!;
      used.set(c, (used.get(c) ?? 0) + (8 - rank));
    });
    let best = SAFE[i % SAFE.length]!;
    let bestScore = Infinity;
    for (const c of SAFE) {
      const score = used.get(c) ?? 0;
      if (score < bestScore) {
        best = c;
        bestScore = score;
      }
    }
    out.set(id, best);
  });
  return out;
}

let safe: Map<string, string> | null = null;
let colourBlind = false;

export function setColourBlind(on: boolean): void {
  colourBlind = on;
}

/** The colour a realm is drawn in, under the current palette. */
export function factionColor(id: string | null | undefined): string {
  if (!id) return INDEPENDENT_COLOR;
  if (colourBlind) {
    safe ??= safeAssignment();
    return safe.get(id) ?? INDEPENDENT_COLOR;
  }
  return factionById.get(id)?.color ?? INDEPENDENT_COLOR;
}
