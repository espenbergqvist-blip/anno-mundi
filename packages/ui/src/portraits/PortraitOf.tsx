/**
 * Phase 13a: portraits wherever the interface shows a person. Like the realm emblems, the app
 * tells this module how to describe a realm (`setPortraitSource`: culture, culture group, faith),
 * who rules each realm (`setRulerSource`) and what year it is (`setPortraitYear`). Each portrait
 * is drawn once as an SVG image URL and cached per person, rank, age band, decade and traits, so
 * a window with dozens of faces costs a few map lookups on every render.
 */
import { portraitSpec, portraitSvg, type PortraitCrop, type Rank } from './portrait.ts';
import type { CharacterView } from '../views.ts';
import styles from '../ui.module.css';

/** What the interface knows about a person, enough to draw them. */
export interface PortraitPerson {
  id: string;
  female: boolean;
  age: number;
  faction: string;
  rank: Rank;
  traits?: readonly string[] | undefined;
  /** Faded, for the dead in the family tree. */
  dead?: boolean | undefined;
}

/** A realm's ruler as the app knows it (age is worked out from the year). */
export interface RulerInfo {
  id: string;
  name?: string | undefined;
  female: boolean;
  birthYear: number;
  traits?: readonly string[] | undefined;
}

type FactionSource = (
  factionId: string,
) => { culture: string; cultureGroup: string | null; religion: string } | null;
type RulerSource = (factionId: string) => RulerInfo | null;

let factionSource: FactionSource | null = null;
let rulerSource: RulerSource | null = null;
let year = 1000;
const cache = new Map<string, string | null>();
/** Faces kept drawn (speed pass 4: people age, and in a long game every age of everyone stayed). */
const FACES_KEPT = 1000;

export function setPortraitSource(s: FactionSource): void {
  factionSource = s;
  cache.clear();
}
/** Who rules each realm now (the app refreshes this after every turn). */
export function setRulerSource(s: RulerSource): void {
  rulerSource = s;
}
/** The game's year: dress follows the era. */
export function setPortraitYear(y: number): void {
  year = y;
}

/** Ages in bands so the face only changes every few years (and cache entries stay few). */
function ageBand(age: number): number {
  const a = Math.max(0, Math.round(age));
  return a < 22 ? a : a - (a % 4);
}

/** The portrait of a person as an image URL, or null if their realm is unknown. */
export function portraitUrl(p: PortraitPerson, crop: PortraitCrop = 'bust'): string | null {
  if (!factionSource) return null;
  const age = ageBand(p.age);
  const decade = year - (year % 10);
  const traits = p.traits ? [...p.traits].sort() : [];
  const key = `${p.id}|${p.faction}|${p.rank}|${p.female ? 'f' : 'm'}|${age}|${decade}|${traits.join(',')}|${crop}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const f = factionSource(p.faction);
  let url: string | null = null;
  if (f) {
    const spec = portraitSpec({
      id: p.id,
      sex: p.female ? 'f' : 'm',
      age,
      cultureGroup: f.cultureGroup ?? f.culture,
      culture: f.culture,
      religion: f.religion,
      rank: p.rank,
      year: decade,
      traits,
    });
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(portraitSvg(spec, 120, crop))}`;
  }
  if (cache.size >= FACES_KEPT) cache.delete(cache.keys().next().value!);
  cache.set(key, url);
  return url;
}

/** A person's rank for their dress, from what a character card knows. */
export function rankOf(c: CharacterView): Rank {
  if (c.isRuler) return 'ruler';
  if (c.isHeir) return 'heir';
  if (!c.family || c.post?.kind === 'general') return 'general';
  return 'noble';
}

/** The person behind a character card. */
export function personOf(c: CharacterView): PortraitPerson {
  return {
    id: c.id,
    female: c.female,
    age: c.alive ? c.age : c.deathYear !== null ? c.deathYear - c.birthYear : c.age,
    faction: c.faction,
    rank: rankOf(c),
    traits: c.traits.map((t) => t.id),
    dead: !c.alive,
  };
}

/** The ruler of a realm now, as a person to draw, or null if unknown. */
export function rulerOf(factionId: string | null | undefined): PortraitPerson | null {
  if (!factionId || !rulerSource) return null;
  const r = rulerSource(factionId);
  if (!r) return null;
  return {
    id: r.id,
    female: r.female,
    age: year - r.birthYear,
    faction: factionId,
    rank: 'ruler',
    traits: r.traits,
  };
}

/** The name of a realm's ruler now, if known. */
export function rulerName(factionId: string | null | undefined): string | null {
  if (!factionId || !rulerSource) return null;
  return rulerSource(factionId)?.name ?? null;
}

/**
 * A portrait. `crop="head"` is a square head-and-shoulders for small places (tree nodes, the top
 * bar); "bust" is the framed miniature for cards. Falls back to nothing if the realm is unknown.
 */
export function Portrait({
  p,
  size = 40,
  crop = 'head',
  title,
}: {
  p: PortraitPerson;
  size?: number;
  crop?: PortraitCrop;
  title?: string | undefined;
}) {
  const url = portraitUrl(p, crop);
  if (!url) return null;
  const h = crop === 'bust' ? Math.round(size * 1.25) : size;
  return (
    <img
      className={p.dead ? styles.portraitDead : styles.portrait}
      src={url}
      width={size}
      height={h}
      alt={title ?? ''}
      title={title}
      draggable={false}
      data-testid={`portrait-${p.id}`}
    />
  );
}

/** The portrait of the person on a character card. */
export function CharacterPortrait({
  c,
  size = 40,
  crop = 'head',
}: {
  c: CharacterView;
  size?: number;
  crop?: PortraitCrop;
}) {
  return <Portrait p={personOf(c)} size={size} crop={crop} />;
}

/** The portrait of a realm's ruler (Diplomacy, the top bar, the war card). */
export function RulerPortrait({
  faction,
  size = 40,
  crop = 'head',
  title,
}: {
  faction: string | null | undefined;
  size?: number;
  crop?: PortraitCrop;
  title?: string | undefined;
}) {
  const p = rulerOf(faction);
  return p ? <Portrait p={p} size={size} crop={crop} title={title} /> : null;
}
