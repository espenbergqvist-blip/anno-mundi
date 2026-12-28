import { describe, expect, it } from 'vitest';
import { encyclopedia } from './encyclopedia.ts';
import {
  buildings,
  cultures,
  factions,
  monuments,
  religions,
  sources,
  technologies,
  units,
} from './staticData.ts';

/** Phase 8 acceptance: the encyclopedia lists every faction, unit, building, religion and source. */
describe('encyclopedia', () => {
  const sections = encyclopedia();
  const ids = (section: string) =>
    new Set(sections.find((s) => s.id === section)!.entries.map((e) => e.id));

  it.each([
    ['realms', factions],
    ['cultures', cultures],
    ['religions', religions],
    ['units', units],
    ['buildings', buildings],
    ['wonders', monuments],
    ['technologies', technologies],
    ['sources', sources],
  ] as const)('%s: every data record has an entry', (section, records) => {
    const listed = ids(section);
    for (const r of records) expect(listed.has(r.id), `${section}: ${r.id}`).toBe(true);
    expect(listed.size).toBe(records.length);
  });

  it('every entry has a name, facts and provenance, and no untranslated label', () => {
    for (const s of sections)
      for (const e of s.entries) {
        expect(e.name.length).toBeGreaterThan(0);
        expect(['documented', 'estimated', 'invented']).toContain(e.provenance.status);
        for (const f of e.facts) {
          expect(f.label).not.toMatch(/^ency\./);
          expect(f.value).not.toMatch(/ency\.|effect\.|undefined|NaN/);
        }
        expect(e.subtitle).not.toMatch(/ency\./);
      }
  });
});
