/**
 * Phase 13b: the words of the Chronicle. The game stores only compact entries (who, what, where,
 * how many); this module writes them as a sober annal in plain English when the Chronicle is shown.
 * Each kind has several phrasings in the locale file; which one is used is chosen by a hash of the
 * entry itself (turn, kind and ids), so the same game always reads the same way.
 */
import { hasKey, t } from './i18n.ts';

/** One stored entry with its date (see ChronicleEntrySchema in packages/sim/src/save.ts). */
export interface ChronicleEntryView {
  turn: number;
  year: number;
  season: 'summer' | 'winter' | null;
  kind: string;
  realm?: string | undefined;
  a?: string | undefined;
  b?: string | undefined;
  c?: string | undefined;
  settlement?: string | undefined;
  character?: string | undefined;
  name?: string | undefined;
  n?: number | undefined;
}

/** A person the Chronicle mentions, as the worker found them. */
export interface ChroniclePerson {
  id: string;
  name: string;
  female: boolean;
  birthYear: number | null;
  deathYear: number | null;
  faction: string;
  traits: { id: string; label: string }[];
}

/** Everything needed to write one realm's Chronicle (names already looked up). */
export interface ChronicleView {
  realm: string;
  /** The game's year now. */
  year: number;
  entries: ChronicleEntryView[];
  people: Record<string, ChroniclePerson>;
  realms: Record<string, string>;
  settlements: Record<string, string>;
  /** Names of buildings, technologies, world events and realm events, keyed `kind:id[:…]`. */
  labels: Record<string, string>;
}

/**
 * Phrasings per kind (and sub-kind): `chronicle.<key>.<1..n>` in the locale file. World events
 * have one line each, keyed by the event's id; unknown ones use `world.generic`.
 */
export const CHRONICLE_VARIANTS: Readonly<Record<string, number>> = {
  'reign.start': 2,
  'reign.primogeniture': 2,
  'reign.seniority': 2,
  'reign.designation': 2,
  'reign.elective': 2,
  'reign.disputed': 2,
  'rulerDied.natural': 2,
  'rulerDied.battle': 2,
  'rulerDied.assassinated': 2,
  heir: 2,
  born: 2,
  'married.ruler': 2,
  'married.heir': 2,
  war: 3,
  peace: 3,
  ally: 2,
  holyWar: 2,
  'wonder.begun': 2,
  'wonder.finished': 2,
  'wonder.repaired': 2,
  'wonder.damaged': 2,
  'wonder.taken': 2,
  'captured.plain': 3,
  'captured.sacked': 2,
  'captured.massacred': 2,
  siege: 2,
  battle: 3,
  revolt: 2,
  'plague.one': 2,
  'plague.many': 2,
  era: 2,
  tech: 2,
  building: 2,
  city: 2,
  'goal.settlements': 1,
  'goal.greatCities': 1,
  'goal.heartland': 1,
  'goal.rivals': 1,
  story: 2,
  fell: 2,
  'world.generic': 1,
  winter: 2,
  storm: 2,
  'outcome.victory': 1,
  'outcome.defeat': 1,
  'outcome.ended': 1,
  ambition: 2,
  'leader.new': 2,
  'leader.friend': 2,
  'censured.2': 2,
  'censured.3': 2,
  'holySite.taken': 2,
  'holySite.sacked': 2,
  'pilgrimage.home': 2,
  'pilgrimage.ill': 2,
  'holyWarEnd.won': 2,
  'holyWarEnd.failed': 2,
  'holyWarEnd.agreed': 2,
  'movement.came': 2,
  'movement.church': 2,
  rival: 2,
  healed: 2,
  converted: 2,
};
/** Ways of opening a year: `chronicle.firstOfYear.<1..n>` ("In the year 1006" …). */
export const YEAR_OPENERS = 3;
/** Connecting words for the second and later entries of a year ("In the same year" …). */
const JOINS = ['', 'chronicle.join.2', 'chronicle.join.3', 'chronicle.join.4'];

/** A small, stable string hash (FNV-1a), for choosing phrasings. */
export function phraseSeed(...parts: readonly (string | number | undefined)[]): number {
  let h = 0x811c9dc5;
  const s = parts.map((p) => (p === undefined ? '' : String(p))).join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const seedOf = (e: ChronicleEntryView) =>
  phraseSeed(e.turn, e.kind, e.realm, e.a, e.b, e.c, e.settlement, e.character, e.n);

/** The locale key family of an entry: kind plus sub-kind where the kind has several. */
export function variantKey(e: Pick<ChronicleEntryView, 'kind' | 'a' | 'b' | 'c' | 'n'>): string {
  switch (e.kind) {
    case 'reign':
      return `reign.${e.a ?? 'start'}`;
    case 'rulerDied':
      return `rulerDied.${e.a ?? 'natural'}`;
    case 'married':
      return `married.${e.a === 'heir' ? 'heir' : 'ruler'}`;
    case 'captured':
      return e.n === 2 ? 'captured.massacred' : e.n ? 'captured.sacked' : 'captured.plain';
    case 'plague':
      return (e.n ?? 1) > 1 ? 'plague.many' : 'plague.one';
    case 'leader':
      return e.b ? 'leader.friend' : 'leader.new';
    case 'censured':
      return e.n === 3 ? 'censured.3' : 'censured.2';
    case 'holySite':
      return e.n ? 'holySite.sacked' : 'holySite.taken';
    case 'pilgrimage':
      return e.a === 'ill' ? 'pilgrimage.ill' : 'pilgrimage.home';
    case 'holyWarEnd':
      return `holyWarEnd.${e.b === 'won' || e.b === 'agreed' ? e.b : 'failed'}`;
    case 'movement':
      return e.n ? 'movement.church' : 'movement.came';
    case 'goal':
      return `goal.${e.a ?? 'settlements'}`;
    case 'outcome':
      return `outcome.${e.a ?? 'ended'}`;
    case 'world':
      return `world.${e.a ?? 'generic'}`;
    case 'wonder':
      return `wonder.${e.c ?? 'finished'}`;
    default:
      return e.kind;
  }
}

const FALLBACK: Readonly<Record<string, string>> = {
  reign: 'reign.primogeniture',
  rulerDied: 'rulerDied.natural',
  goal: 'goal.settlements',
  outcome: 'outcome.ended',
  world: 'world.generic',
  wonder: 'wonder.finished',
};

function count(key: string): number {
  if (key in CHRONICLE_VARIANTS) return CHRONICLE_VARIANTS[key]!;
  return key.startsWith('world.') && hasKey(`chronicle.${key}.1`) ? 1 : 0;
}

let articleWords: Set<string> | null = null;
/**
 * A realm's name as it reads inside a sentence: "the Kingdom of France", "the Almoravids",
 * but "Venice" and "Goryeo". English rules, with the words that take "the" in the locale file.
 */
export function realmPhrase(name: string): string {
  if (!articleWords) articleWords = new Set(t('chronicle.articleWords').split(/\s+/));
  const article = t('chronicle.article');
  if (/^the\s/i.test(name)) return name;
  const plain = name.replace(/\s*\(.*\)\s*/g, ' ').trim();
  const words = plain.split(/\s+/);
  const ofAt = words.findIndex((w) => w === 'of');
  const head = ofAt > 0 ? words.slice(0, ofAt) : words;
  const first = head[0]!.toLowerCase();
  const last = head[head.length - 1]!;
  const takes =
    articleWords.has(first) ||
    articleWords.has(last.toLowerCase()) ||
    (/^[A-ZÀ-ɏ]/.test(last) && /[a-z]s$/.test(last) && head.length <= 3);
  return takes ? `${article} ${name}` : name;
}

const capitalise = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Looks up names for the text of one realm's Chronicle. */
export function namer(v: ChronicleView) {
  const realm = (id: string | undefined): string => {
    if (!id) return '?';
    if (id === 'independent') return t('chronicle.independent');
    return realmPhrase(v.realms[id] ?? id);
  };
  const town = (id: string | undefined) => (id ? (v.settlements[id] ?? id) : t('chronicle.aTown'));
  const person = (id: string | undefined, stored?: string) =>
    (id && v.people[id]?.name) || stored || t('chronicle.someone');
  return { realm, town, person };
}

/** The clause of one entry (no capital, no full stop), e.g. "the Kingdom of France declared war on …". */
export function entryClause(e: ChronicleEntryView, v: ChronicleView): string {
  const nm = namer(v);
  const key = variantKey(e);
  let fam = key;
  let n = count(key);
  if (n === 0 && FALLBACK[e.kind]) {
    // An unknown sub-kind (from a newer or damaged save) reads as the kind's plainest phrasing.
    fam = FALLBACK[e.kind]!;
    n = count(fam);
  }
  if (n === 0) return e.kind;
  const i = (seedOf(e) % n) + 1;
  const full = `chronicle.${fam}.${i}`;
  const place = e.settlement ? t('chronicle.near', { town: nm.town(e.settlement) }) : '';
  const params: Record<string, string | number> = {
    realm: nm.realm(e.realm ?? v.realm),
    a: nm.realm(e.a),
    b: nm.realm(e.b),
    c: nm.realm(e.c),
    town: nm.town(e.settlement),
    person: nm.person(e.character, e.name),
    n: e.n ?? 0,
    more: Math.max(0, (e.n ?? 1) - 1),
    place,
  };
  switch (e.kind) {
    case 'born':
      params['child'] = t(`chronicle.word.${e.a === 'daughter' ? 'daughter' : 'son'}`);
      params['parent'] = nm.person(e.b);
      break;
    case 'married':
      params['spouse'] = nm.person(e.b);
      break;
    case 'era':
      params['era'] = t(`chronicle.eraName.${e.a ?? 'early'}`);
      break;
    case 'tech':
      params['what'] = v.labels[`tech:${e.a}`] ?? e.a ?? '';
      break;
    case 'ambition':
      params['what'] = v.labels[`ambition:${e.a}`] ?? e.a ?? '';
      break;
    case 'movement':
      params['what'] = v.labels[`movement:${e.a}`] ?? e.a ?? '';
      break;
    case 'converted':
      params['what'] = v.labels[`faith:${e.b}`] ?? e.b ?? '';
      break;
    case 'leader':
    case 'rival':
    case 'censured':
      params['office'] = v.labels[`office:${e.a}`] ?? e.a ?? '';
      break;
    case 'holySite':
    case 'pilgrimage':
      params['site'] = v.labels[`site:${e.c}`] ?? e.c ?? '';
      break;
    case 'wonder':
      params['what'] = v.labels[`wonder:${e.b}`] ?? e.b ?? '';
      break;
    case 'building':
      params['what'] = v.labels[`building:${e.a}:${e.n ?? 1}`] ?? e.a ?? '';
      break;
    case 'goal':
      params['pct'] = t(`chronicle.pct.${e.b ?? '25'}`);
      break;
    case 'story':
      params['title'] = v.labels[`story:${e.a}`] ?? e.a ?? '';
      params['choice'] = v.labels[`choice:${e.a}:${e.b ?? ''}`] ?? e.b ?? '';
      break;
    case 'world':
      params['what'] = v.labels[`world:${e.a}`] ?? e.a ?? '';
      params['place'] = e.settlement ? t('chronicle.at', { town: nm.town(e.settlement) }) : '';
      break;
    default:
      break;
  }
  return t(full, params);
}

/** A year of the annal: its entries as sentences. */
export interface AnnalYear {
  year: number;
  sentences: string[];
}

/** Writes entries as annal years: "In the year 1006 …. In this same year …." */
export function annalYears(entries: readonly ChronicleEntryView[], v: ChronicleView): AnnalYear[] {
  const out: AnnalYear[] = [];
  let lastJoin = -1;
  for (const e of entries) {
    let y = out[out.length - 1];
    const clause = entryClause(e, v);
    if (!y || y.year !== e.year) {
      lastJoin = -1;
      y = { year: e.year, sentences: [] };
      out.push(y);
      const opener = `chronicle.firstOfYear.${(phraseSeed(e.year, v.realm) % YEAR_OPENERS) + 1}`;
      y.sentences.push(`${t(opener, { year: e.year })} ${clause}.`);
      continue;
    }
    // Never the same connecting words twice running.
    let j = seedOf(e) % JOINS.length;
    if (j === lastJoin) j = (j + 1) % JOINS.length;
    lastJoin = j;
    const join = JOINS[j]!;
    y.sentences.push(join ? `${t(join)} ${clause}.` : `${capitalise(clause)}.`);
  }
  return out;
}

/** The ruler's obituary at the end of a reign. */
export interface Obituary {
  person: ChroniclePerson | null;
  name: string;
  life: string;
  reign: string;
  death: string;
  traits: string | null;
  deeds: string[];
  succession: string | null;
}

/** One reign: its opening line, its years, and its obituary once it has ended. */
export interface ChronicleChapter {
  /** The ruler's id, or null for entries before the first recorded reign. */
  ruler: string | null;
  title: string;
  years: string;
  opening: string | null;
  annal: AnnalYear[];
  obituary: Obituary | null;
}

function listOf(items: readonly string[], max = 6): string {
  const uniq = [...new Set(items)];
  if (uniq.length <= max) return uniq.join(', ');
  return t('chronicle.obit.andMore', {
    list: uniq.slice(0, max).join(', '),
    n: uniq.length - max,
  });
}

const plural = (key: string, n: number, p: Record<string, string | number> = {}) =>
  t(`${key}.${n === 1 ? 'one' : 'many'}`, { ...p, n });

/**
 * The obituary of a reign, from the entries of its span: how it ended, the ruler's traits, wars,
 * battles, towns won and lost, buildings and great events, and who came next.
 */
export function buildObituary(
  v: ChronicleView,
  reign: ChronicleEntryView,
  span: readonly ChronicleEntryView[],
  next: ChronicleEntryView | null,
): Obituary {
  const nm = namer(v);
  const me = v.realm;
  const p = reign.character ? (v.people[reign.character] ?? null) : null;
  const name = nm.person(reign.character, reign.name);
  const died = span.find((e) => e.kind === 'rulerDied' && e.character === reign.character);
  const fell = span.find((e) => e.kind === 'fell' && e.a === me);
  const endYear = next?.year ?? died?.year ?? fell?.year ?? v.year;
  const born = p?.birthYear ?? null;
  const deathYear = p?.deathYear ?? died?.year ?? null;
  const life =
    born === null
      ? ''
      : deathYear === null
        ? t('chronicle.obit.lifeAlive', { born })
        : t('chronicle.obit.life', { born, died: deathYear });
  const deeds: string[] = [];
  const of = (kind: string, f: (e: ChronicleEntryView) => boolean) =>
    span.filter((e) => e.kind === kind && f(e));
  const begun = of('war', (e) => e.a === me).length;
  const suffered = of('war', (e) => e.b === me).length;
  const peaces = of('peace', () => true).length;
  const battles = of('battle', (e) => e.a === me || e.b === me);
  const won = battles.filter((e) => e.c === me).length;
  const gained = of('captured', (e) => e.a === me).map((e) => nm.town(e.settlement));
  const lost = [...of('captured', (e) => e.b === me), ...of('revolt', (e) => e.a === me)].map((e) =>
    nm.town(e.settlement),
  );
  const built = of('building', () => true).map(
    (e) => v.labels[`building:${e.a}:${e.n ?? 1}`] ?? e.a ?? '',
  );
  const events = [
    ...span.filter((e) => e.kind === 'world').map((e) => v.labels[`world:${e.a}`] ?? e.a ?? ''),
    ...(span.some((e) => e.kind === 'plague') ? [t('chronicle.obit.plague')] : []),
  ];
  if (begun) deeds.push(plural('chronicle.obit.warsBegun', begun, { name }));
  if (suffered) deeds.push(plural('chronicle.obit.warsSuffered', suffered));
  if (peaces) deeds.push(plural('chronicle.obit.peaces', peaces));
  if (battles.length === 1) deeds.push(t(`chronicle.obit.battles.one.${won ? 'won' : 'lost'}`));
  else if (battles.length) deeds.push(t('chronicle.obit.battles.many', { n: battles.length, won }));
  if (gained.length) deeds.push(t('chronicle.obit.gained', { list: listOf(gained) }));
  if (lost.length) deeds.push(t('chronicle.obit.lost', { list: listOf(lost) }));
  if (built.length) deeds.push(t('chronicle.obit.built', { list: listOf(built) }));
  if (events.length) deeds.push(t('chronicle.obit.events', { list: listOf(events) }));
  if (deeds.length === 0) deeds.push(t('chronicle.obit.quiet'));
  const death = died
    ? t(`chronicle.obit.died.${died.a ?? 'natural'}`, { name, year: died.year, n: died.n ?? 0 })
    : t('chronicle.obit.died.none', { name, year: endYear });
  let succession: string | null = null;
  if (next)
    succession = t('chronicle.obit.succeeded', {
      next: nm.person(next.character, next.name),
      how: t(`chronicle.how.${next.a ?? 'primogeniture'}`),
    });
  else if (fell) succession = t('chronicle.obit.fell', { realm: nm.realm(me) });
  return {
    person: p,
    name,
    life,
    reign: t('chronicle.obit.reign', { realm: nm.realm(me), from: reign.year, to: endYear }),
    death,
    traits:
      p && p.traits.length
        ? t('chronicle.obit.traits', {
            list: listOf(
              p.traits.map((x) => x.label),
              8,
            ),
          })
        : null,
    deeds,
    succession,
  };
}

/**
 * The Chronicle of one realm in chapters, one per reign. A chapter opens with the reign's first
 * line, follows its years, and ends with an obituary once the next reign has begun (or the realm
 * has fallen).
 */
export function buildChronicle(v: ChronicleView): ChronicleChapter[] {
  const me = v.realm;
  const isReign = (e: ChronicleEntryView) => e.kind === 'reign' && e.realm === me;
  const chapters: ChronicleChapter[] = [];
  let reign: ChronicleEntryView | null = null;
  let span: ChronicleEntryView[] = [];
  const close = (next: ChronicleEntryView | null) => {
    if (!reign && span.length === 0) return;
    const ended = !!next || span.some((e) => e.kind === 'fell' && e.a === me);
    const name = reign ? namer(v).person(reign.character, reign.name) : '';
    const endYear = next?.year ?? null;
    chapters.push({
      ruler: reign?.character ?? null,
      title: reign ? t('chronicle.chapter', { name }) : t('chronicle.prologue'),
      years: reign
        ? endYear !== null
          ? t('chronicle.years', { from: reign.year, to: endYear })
          : t('chronicle.yearsOpen', { from: reign.year })
        : '',
      opening: reign ? `${capitalise(entryClause(reign, v))}.` : null,
      annal: annalYears(span, v),
      obituary: reign && ended ? buildObituary(v, reign, span, next) : null,
    });
  };
  for (const e of v.entries) {
    if (isReign(e)) {
      close(e);
      reign = e;
      span = [];
    } else span.push(e);
  }
  close(null);
  return chapters;
}
