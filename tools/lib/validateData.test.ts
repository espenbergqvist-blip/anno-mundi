import { describe, expect, it } from 'vitest';
import {
  bannedTermHits,
  crossReferenceProblems,
  monumentProblems,
  validateAll,
} from './validateData.ts';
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

describe('monuments (Phase 19)', () => {
  const data = loadData();
  it('are 150, one to a town, spread over the world as agreed', () => {
    expect(data.monuments).toHaveLength(150);
    expect(monumentProblems(data)).toEqual([]);
  });
  it('the check notices a second one in a town, a wrong town and a missing one', () => {
    const [a, b, ...rest] = data.monuments;
    const broken = [{ ...a!, settlement: b!.settlement }, b!, ...rest];
    expect(monumentProblems({ ...data, monuments: broken }).join()).toContain('already has');
    const lost = [{ ...a!, settlement: 'nowhere' }, b!, ...rest];
    expect(monumentProblems({ ...data, monuments: lost }).join()).toContain('no town');
    expect(monumentProblems({ ...data, monuments: rest }).join()).toContain('are agreed');
  });
});
