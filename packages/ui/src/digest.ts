/**
 * Phase 13b (owner decision): "while you waited" ranks the news from elsewhere by how much it
 * matters to the player: wars on them and their friends first, then neighbours, then realms in
 * contact, then great world events, then everything else. Display only; pure and stable.
 */
import type { SummaryLineView } from './views.ts';

export interface Standing {
  enemies: readonly string[];
  friends: readonly string[];
  neighbours: readonly string[];
  contacts: readonly string[];
}

/** How much a kind of news weighs on its own. */
const KIND_WEIGHT: Partial<Record<SummaryLineView['kind'], number>> = {
  war: 30,
  capture: 28,
  succession: 22,
  peace: 18,
  siege: 16,
  revolt: 14,
  battle: 10,
  starvation: 8,
  bankruptcy: 6,
  family: 4,
  riot: 4,
  band: 2,
};

/** Who the news is about: an enemy or a friend weighs most, then a neighbour, then a contact. */
function realmWeight(realms: readonly string[], st: Standing): number {
  let w = 0;
  for (const r of realms) {
    if (st.enemies.includes(r)) w = Math.max(w, 60);
    else if (st.friends.includes(r)) w = Math.max(w, 55);
    else if (st.neighbours.includes(r)) w = Math.max(w, 35);
    else if (st.contacts.includes(r)) w = Math.max(w, 15);
  }
  return w;
}

export function digestScore(l: SummaryLineView, st: Standing): number {
  const kind = KIND_WEIGHT[l.kind] ?? 0;
  const who = l.global ? 45 : realmWeight(l.realms ?? [], st);
  return who + kind;
}

/** The lines ranked, most important first; ties keep their original order. */
export function rankDigest(lines: readonly SummaryLineView[], st: Standing): SummaryLineView[] {
  return lines
    .map((l, i) => ({ l, i, s: digestScore(l, st) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.l);
}

/** The top lines worth highlighting: at most three, and only news that touches the player. */
export const DIGEST_TOP = 3;
export const DIGEST_TOP_MIN_SCORE = 50;
