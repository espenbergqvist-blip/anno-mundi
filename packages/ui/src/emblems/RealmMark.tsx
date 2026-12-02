/**
 * Phase 12a: a realm's emblem wherever the interface names a realm. The app tells this module how
 * to describe a realm (`setEmblemSource`) and what year it is (`setEmblemYear`); without either, or
 * for an unknown realm, the mark falls back to the realm's colour as a small dot.
 */
import { emblemSpec, type EmblemInput, type EmblemSpec } from './emblem.ts';
import { Emblem } from './Emblem.tsx';
import styles from '../ui.module.css';

type Source = (factionId: string) => Omit<EmblemInput, 'year'> | null;
let source: Source | null = null;
let year = 1000;
const cache = new Map<string, EmblemSpec | null>();

/** Called once by the app with a lookup from realm id to its culture, faith and colour. */
export function setEmblemSource(s: Source): void {
  source = s;
  cache.clear();
}
/** The game's year: Latin realms take up coats of arms in the 12th century. */
export function setEmblemYear(y: number): void {
  if (y !== year) {
    year = y;
    cache.clear();
  }
}

/** The emblem of a realm now, or null if the realm is unknown. */
export function realmEmblem(id: string | null | undefined): EmblemSpec | null {
  if (!id || !source) return null;
  const key = `${id}@${year}`;
  if (cache.has(key)) return cache.get(key)!;
  const input = source(id);
  const spec = input ? emblemSpec({ ...input, year }) : null;
  cache.set(key, spec);
  return spec;
}

export function RealmMark({
  id,
  color,
  size = 18,
  title,
}: {
  id?: string | null;
  color?: string;
  size?: number;
  title?: string;
}) {
  // Cached per realm and year, so this is cheap on every render.
  const spec = realmEmblem(id);
  if (spec) return <Emblem spec={spec} size={size} title={title} className={styles.realmMark} />;
  return <span className={styles.swatch} style={{ background: color }} />;
}
