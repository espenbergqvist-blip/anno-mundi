import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../../../locales/en.json';
import {
  annalYears,
  buildChronicle,
  CHRONICLE_VARIANTS,
  entryClause,
  realmPhrase,
  variantKey,
  YEAR_OPENERS,
  type ChronicleEntryView,
  type ChronicleView,
} from './chronicleText.ts';
import { chronicleHtml } from './chronicleExport.ts';

const strings: Record<string, string> = en;
const worldEvents = JSON.parse(
  readFileSync(new URL('../../../data/events/world_events.json', import.meta.url), 'utf8'),
) as { id: string }[];

const at = (turn: number, e: Omit<ChronicleEntryView, 'turn' | 'year' | 'season'>) => ({
  turn,
  year: 1000 + Math.floor(turn / 2),
  season: null,
  ...e,
});

/** A small reign history: Basil reigns, wars, a death, a successor, a world event. */
function view(entries: ChronicleEntryView[]): ChronicleView {
  return {
    realm: 'byz',
    year: 1030,
    entries,
    people: {
      c1: {
        id: 'c1',
        name: 'Basil',
        female: false,
        birthYear: 958,
        deathYear: 1025,
        faction: 'byz',
        traits: [{ id: 'bold', label: 'Bold' }],
      },
      c2: {
        id: 'c2',
        name: 'Constantine',
        female: false,
        birthYear: 960,
        deathYear: null,
        faction: 'byz',
        traits: [],
      },
    },
    realms: { byz: 'Byzantine Empire', bul: 'Bulgarian Tsardom', ven: 'Venice' },
    settlements: { serres: 'Serres', ohrid: 'Ohrid' },
    labels: {
      'world:schism_1054': 'The Schism of 1054',
      'building:landmark_byzantium:1': 'Great palace workshops',
    },
  };
}

const history: ChronicleEntryView[] = [
  at(0, { kind: 'reign', realm: 'byz', character: 'c1', name: 'Basil', a: 'start' }),
  at(2, { kind: 'war', realm: 'byz', a: 'byz', b: 'bul' }),
  at(3, { kind: 'captured', realm: 'byz', a: 'bul', b: 'byz', settlement: 'serres', n: 0 }),
  at(3, { kind: 'battle', realm: 'byz', a: 'byz', b: 'bul', c: 'byz', n: 9000 }),
  at(5, { kind: 'captured', realm: 'byz', a: 'byz', b: 'bul', settlement: 'ohrid', n: 1 }),
  at(6, { kind: 'world', a: 'schism_1054' }),
  at(8, {
    kind: 'building',
    realm: 'byz',
    a: 'landmark_byzantium',
    n: 1,
    settlement: 'ohrid',
  }),
  at(50, { kind: 'rulerDied', realm: 'byz', character: 'c1', name: 'Basil', n: 67, a: 'natural' }),
  at(50, {
    kind: 'reign',
    realm: 'byz',
    character: 'c2',
    name: 'Constantine',
    a: 'primogeniture',
  }),
  at(52, { kind: 'peace', realm: 'byz', a: 'bul', b: 'byz' }),
];

describe('Chronicle text (Phase 13b)', () => {
  it('has every phrasing of every kind in the locale file, and a line for every world event', () => {
    for (const [key, n] of Object.entries(CHRONICLE_VARIANTS))
      for (let i = 1; i <= n; i++)
        expect(strings[`chronicle.${key}.${i}`], `${key}.${i}`).toBeTruthy();
    for (let i = 1; i <= YEAR_OPENERS; i++)
      expect(strings[`chronicle.firstOfYear.${i}`]).toBeTruthy();
    for (const w of worldEvents) expect(strings[`chronicle.world.${w.id}.1`], w.id).toBeTruthy();
  });

  it('writes a clause for every recorded kind, with no placeholder left over', () => {
    const kinds = [
      'reign',
      'rulerDied',
      'heir',
      'born',
      'married',
      'war',
      'peace',
      'ally',
      'holyWar',
      'captured',
      'siege',
      'battle',
      'revolt',
      'plague',
      'era',
      'tech',
      'building',
      'city',
      'goal',
      'story',
      'fell',
      'world',
      'winter',
      'outcome',
      'ambition',
      'holyWarEnd',
      'movement',
      'rival',
      'healed',
      'converted',
      'wonder',
    ];
    const v = view([]);
    for (const kind of kinds) {
      const e = at(4, {
        kind,
        realm: 'byz',
        a: 'byz',
        b: 'bul',
        c: 'ven',
        settlement: 'serres',
        character: 'c1',
        n: 2,
        ...(kind === 'era' ? { a: 'high' } : {}),
        ...(kind === 'goal' ? { b: '50' } : {}),
        ...(kind === 'wonder' ? { b: 'leaning_tower', c: 'taken' } : {}),
      });
      expect(variantKey(e).startsWith(kind)).toBe(true);
      const text = entryClause(e, v);
      expect(text, kind).not.toMatch(/[{}]|chronicle\./);
    }
  });

  it('gives the same text for the same entries, and varies phrasing between entries', () => {
    const a = annalYears(history, view(history));
    expect(annalYears(history, view(history))).toEqual(a);
    const wars = Array.from({ length: 12 }, (_, i) =>
      entryClause(at(i, { kind: 'war', realm: 'byz', a: 'byz', b: 'bul' }), view([])),
    );
    expect(new Set(wars).size).toBeGreaterThan(1);
  });

  it('names realms as they read in a sentence', () => {
    expect(realmPhrase('Byzantine Empire')).toBe('the Byzantine Empire');
    expect(realmPhrase('Kingdom of France')).toBe('the Kingdom of France');
    expect(realmPhrase('Almoravids')).toBe('the Almoravids');
    expect(realmPhrase('Zirids of Ifriqiya')).toBe('the Zirids of Ifriqiya');
    expect(realmPhrase('Venice')).toBe('Venice');
    expect(realmPhrase('Goryeo')).toBe('Goryeo');
    expect(realmPhrase('Japan (Heian court)')).toBe('Japan (Heian court)');
    expect(realmPhrase("Kievan Rus'")).toBe("Kievan Rus'");
  });

  it('writes the annal by year, the first sentence of a year naming the year', () => {
    const years = annalYears(history.slice(1, 5), view(history));
    expect(years.map((y) => y.year)).toEqual([1001, 1002]);
    expect(years[0]!.sentences[0]).toMatch(/1001/);
    expect(years[0]!.sentences[0]).toMatch(/the Byzantine Empire .*the Bulgarian Tsardom/);
    for (const y of years) for (const s of y.sentences) expect(s).toMatch(/^[A-Z].*\.$/);
  });

  it('builds chapters by reign, with an obituary from the deeds of the reign', () => {
    const ch = buildChronicle(view(history));
    expect(ch.map((c) => c.title)).toEqual(['The reign of Basil', 'The reign of Constantine']);
    expect(ch[0]!.years).toBe('1000–1025');
    const o = ch[0]!.obituary!;
    expect(o.name).toBe('Basil');
    expect(o.life).toBe('Born 958, died 1025');
    expect(o.death).toMatch(/1025.*67/);
    expect(o.traits).toMatch(/Bold/);
    const deeds = o.deeds.join(' ');
    expect(deeds).toMatch(/declared one war/);
    expect(deeds).toMatch(/One great battle was fought, and it was won/);
    expect(deeds).toMatch(/Towns won: Ohrid/);
    expect(deeds).toMatch(/Towns lost: Serres/);
    expect(deeds).toMatch(/Great palace workshops/);
    expect(deeds).toMatch(/The Schism of 1054/);
    expect(o.succession).toMatch(/Constantine.*inheritance/);
    // The reign still running has no obituary yet.
    expect(ch[1]!.obituary).toBeNull();
    expect(ch[1]!.annal[0]!.sentences.join(' ')).toMatch(/peace/);
  });

  it('exports a self-contained printable page', () => {
    const html = chronicleHtml(view(history), (id) => `data:image/svg+xml,${id}`);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('The Chronicle of the Byzantine Empire');
    expect(html).toContain('The reign of Basil');
    expect(html).toContain('data:image/svg+xml,c1');
    expect(html).toContain('@media print');
    expect(html).not.toMatch(/<script|<link|src="http/);
    expect(chronicleHtml(view([]), () => null)).toContain('</html>');
  });
});
