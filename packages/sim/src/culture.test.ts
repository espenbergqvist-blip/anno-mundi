import { describe, expect, it } from 'vitest';
import { cultureKinship, groupOf, inCulture, namesOf } from './culture.ts';
import { checkRecruit, unitsOfCulture } from './economy/eligibility.ts';
import { testGame, testWorld } from './testing/fixtures.ts';
import type { World } from './economy/world.ts';

/** A test world where alpha is of a regional culture, "frankish", in the Latin West group. */
function regionalWorld(): World {
  const w = testWorld();
  const latin = w.cultures['latin_west']!;
  return {
    ...w,
    cultures: {
      ...w.cultures,
      frankish: { ...latin, id: 'frankish', name: 'Frankish', group: 'latin_west' },
    },
    factions: { ...w.factions, alpha: { ...w.factions['alpha']!, culture: 'frankish' } },
  };
}

describe('culture groups (Phase 9)', () => {
  const w = regionalWorld();

  it('a regional culture belongs to its group; a group is its own', () => {
    expect(groupOf(w, 'frankish')).toBe('latin_west');
    expect(groupOf(w, 'latin_west')).toBe('latin_west');
    expect(inCulture(w, 'frankish', 'latin_west')).toBe(true);
    expect(inCulture(w, 'latin_west', 'frankish')).toBe(false);
    expect(inCulture(w, 'arab_andalusi', 'latin_west')).toBe(false);
  });

  it('kinship: same culture 2, same group 1, unrelated 0', () => {
    expect(cultureKinship(w, 'frankish', 'frankish')).toBe(2);
    expect(cultureKinship(w, 'frankish', 'latin_west')).toBe(1);
    expect(cultureKinship(w, 'frankish', 'arab_andalusi')).toBe(0);
  });

  it("a regional culture recruits its group's roster and uses its group's names", () => {
    const latinUnits = unitsOfCulture(w, 'latin_west').map((u) => u.id);
    expect(latinUnits.length).toBeGreaterThan(0);
    expect(unitsOfCulture(w, 'frankish').map((u) => u.id)).toEqual(latinUnits);
    const s = testGame(w);
    const aa = {
      ...s.settlements['aa']!,
      buildings: { ...s.settlements['aa']!.buildings, barracks: 3 },
    };
    const unit = latinUnits.find((id) => w.units[id]!.recruitFrom[0] === 'barracks')!;
    expect(checkRecruit(w, aa, unit).ok).toBe(true);
    expect(namesOf(w, 'frankish')).toBe(w.names['latin_west']);
  });
});
