import { describe, expect, it } from 'vitest';
import {
  portraitUrl,
  rulerName,
  rulerOf,
  setPortraitSource,
  setPortraitYear,
  setRulerSource,
} from './PortraitOf.tsx';

describe('portrait lookup for the interface', () => {
  setPortraitSource((f) =>
    f === 'byzantium'
      ? { culture: 'greek', cultureGroup: 'byzantine_caucasus', religion: 'eastern_orthodox' }
      : null,
  );
  setRulerSource((f) =>
    f === 'byzantium' ? { id: 'basil_ii', name: 'Basil II', female: false, birthYear: 958 } : null,
  );
  setPortraitYear(1000);

  it('draws a person of a known realm as a cached SVG image URL', () => {
    const p = {
      id: 'basil_ii',
      female: false,
      age: 42,
      faction: 'byzantium',
      rank: 'ruler' as const,
    };
    const a = portraitUrl(p);
    expect(a).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(decodeURIComponent(a!)).not.toMatch(/NaN|undefined/);
    // Same age band: the very same string (cached); a decade later: a different face.
    expect(portraitUrl({ ...p, age: 43 })).toBe(a);
    expect(portraitUrl({ ...p, age: 62 })).not.toBe(a);
    expect(portraitUrl(p, 'head')).not.toBe(a);
  });

  it('returns nothing for an unknown realm', () => {
    expect(
      portraitUrl({ id: 'x', female: true, age: 30, faction: 'nowhere', rank: 'noble' }),
    ).toBeNull();
  });

  it("knows a realm's ruler and works out the age from the year", () => {
    expect(rulerName('byzantium')).toBe('Basil II');
    expect(rulerOf('byzantium')).toMatchObject({ id: 'basil_ii', age: 42, rank: 'ruler' });
    expect(rulerOf('nowhere')).toBeNull();
    setPortraitYear(1010);
    expect(rulerOf('byzantium')!.age).toBe(52);
    setPortraitYear(1000);
  });
});
