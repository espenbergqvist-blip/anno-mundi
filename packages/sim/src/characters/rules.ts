import type { Balance } from '../data/schemas.ts';

/** Character life rules from balance.json (brief §5.6). */
export interface CharacterRules {
  /** Weights (bp) of the lifespan bands. */
  lifespanBandsBp: readonly number[];
  /** [from, to] years per band, flattened: [from0, to0, from1, to1, …]. */
  lifespanBandYears: readonly number[];
  /** Yearly chance (bp) that an unmarried adult family member marries. */
  marriageChanceBp: number;
  /** Oldest age at which marriages are still arranged. */
  marriageMaxAge: number;
  /** A ruler with no heir still marries up to this age. */
  heirlessMarriageMaxAge: number;
  /** At the start, a dynasty with fewer possible heirs than this gets generated adult cousins. */
  minStartingHeirs: number;
  /** Yearly chance (bp) that a distant relative comes forward while a ruler has no possible heir. */
  distantRelativeBp: number;
  /** Yearly chance (bp) of a child for a married couple while the wife is fertile. */
  birthChanceBp: number;
  /** [first, last] fertile age for women. */
  fertileYears: readonly number[];
  /** Birth chance lost per child already born to the couple (bp). */
  birthChanceDropPerChildBp: number;
  /** Children's attributes: parents' average ± this many points. */
  inheritSpread: number;
  /** Age gap of a generated spouse: [younger by, older by] years. */
  spouseAgeGap: readonly number[];
  /** Designation: dispute chance = base − influence × perInfluence (bp), clamped 5–95% (brief §5.6). */
  designationDisputeBp: readonly number[];
}

export const DEFAULT_CHARACTER_RULES: CharacterRules = {
  lifespanBandsBp: [1500, 2500, 4000, 2000],
  lifespanBandYears: [1, 15, 16, 45, 46, 65, 66, 85],
  marriageChanceBp: 4000,
  marriageMaxAge: 40,
  heirlessMarriageMaxAge: 70,
  minStartingHeirs: 2,
  distantRelativeBp: 2500,
  birthChanceBp: 3000,
  fertileYears: [16, 42],
  birthChanceDropPerChildBp: 500,
  inheritSpread: 2,
  spouseAgeGap: [8, 6],
  designationDisputeBp: [6000, 700],
};

export function characterRulesFrom(balance: Balance): CharacterRules {
  const v = (k: string) => {
    const e = balance[k];
    if (!e) throw new Error(`balance.json is missing ${k}`);
    return e.value;
  };
  return {
    lifespanBandsBp: v('character.lifespanBandsBp') as number[],
    lifespanBandYears: v('character.lifespanBandYears') as number[],
    marriageChanceBp: v('character.marriageChanceBp') as number,
    marriageMaxAge: v('character.marriageMaxAge') as number,
    heirlessMarriageMaxAge: v('character.heirlessMarriageMaxAge') as number,
    minStartingHeirs: v('character.minStartingHeirs') as number,
    distantRelativeBp: v('character.distantRelativeBp') as number,
    birthChanceBp: v('character.birthChanceBp') as number,
    fertileYears: v('character.fertileYears') as number[],
    birthChanceDropPerChildBp: v('character.birthChanceDropPerChildBp') as number,
    inheritSpread: v('character.inheritSpread') as number,
    spouseAgeGap: v('character.spouseAgeGap') as number[],
    designationDisputeBp: v('character.designationDisputeBp') as number[],
  };
}
