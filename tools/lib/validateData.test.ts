import { describe, expect, it } from 'vitest';
import { bannedTermHits, crossReferenceProblems, validateAll } from './validateData.ts';
import { loadData } from './loadData.ts';

describe('validate-data', () => {
  // Reads every data file and the baked map: slow when the whole suite runs in parallel.
  it('the committed data passes every check', () => {
    expect(validateAll().problems).toEqual([]);
  }, 60_000);

  it('flags banned terms but allows marked quotations', () => {
    expect(bannedTermHits('A pagan shrine')).toEqual(['pagan']);
    expect(bannedTermHits('Tribes of the north')).toEqual(['tribe']);
    expect(bannedTermHits('«quote»the barbarians«/quote», wrote the chronicler')).toEqual([]);
    expect(bannedTermHits('Tributary states')).toEqual([]);
  });

  it('finds broken cross-references', () => {
    const data = loadData();
    const broken = {
      ...data,
      settlements: [...data.settlements, { ...data.settlements[0]!, owner1000: 'atlantis' }],
      factions: [...data.factions, { ...data.factions[0]!, id: 'ghost', capital: 'nowhere' }],
    };
    const problems = crossReferenceProblems(broken).join('\n');
    expect(problems).toMatch(/duplicate settlement/);
    expect(problems).toMatch(/atlantis/);
    expect(problems).toMatch(/nowhere/);
  });
});
