/**
 * Speed pass 5: the wonder pictures that were seen last are kept as they were drawn. One is a text
 * of 50,000 to 550,000 letters, and the Wonders window and every town with a wonder drew theirs
 * anew each time they were opened. A picture depends on the wonder, its rank and its state alone
 * (`stateMark`), so a kept one never grows old; only how many are kept is limited.
 */
import { monumentCardSvg, stateMark, type CardState, type MonumentRank } from './card.ts';

/** As many as the Wonders window shows at once on a large screen (about 32), and a town's own. */
export const WONDERS_KEPT = 40;
/** And together no more than this many letters (one byte each); 40 usual ones take 4.5 million. */
export const WONDER_LETTERS = 6_000_000;

/** By wonder, rank and state; the one seen last stands last. */
const kept = new Map<string, string>();
let letters = 0;

const keyOf = (id: string, rank: MonumentRank, state: CardState) =>
  `${id}|${rank}|${stateMark(state)}`;

/** The picture as an image address if it is still kept, else null. */
export function keptWonder(id: string, rank: MonumentRank, state: CardState): string | null {
  const key = keyOf(id, rank, state);
  const url = kept.get(key);
  if (url === undefined) return null;
  kept.delete(key);
  kept.set(key, url);
  return url;
}

/** The picture as an image address, drawn if it is not kept; null while its art is not loaded. */
export function wonderPicture(id: string, rank: MonumentRank, state: CardState): string | null {
  const old = keptWonder(id, rank, state);
  if (old) return old;
  const svg = monumentCardSvg(id, rank, state);
  if (!svg) return null;
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  kept.set(keyOf(id, rank, state), url);
  letters += url.length;
  // Those seen longest ago go first; the new one always stays.
  for (const [key, u] of kept) {
    if (kept.size === 1 || (kept.size <= WONDERS_KEPT && letters <= WONDER_LETTERS)) break;
    kept.delete(key);
    letters -= u.length;
  }
  return url;
}

/** For the tests: how many are kept, and their letters together. */
export const wondersKept = (): { count: number; letters: number } => ({
  count: kept.size,
  letters,
});
