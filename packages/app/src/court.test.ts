import { describe, expect, it } from 'vitest';
import { courtLines } from './court.ts';
import type { PolicyNoteView } from './worker.ts';

const labels = (policy: PolicyNoteView[]) => ({ characters: {}, traits: {}, retinue: {}, policy });
const note = (town: string, kind: string, what?: string): PolicyNoteView => ({
  faction: 'me',
  town,
  policy: 'grow',
  kind,
  ...(what ? { what } : {}),
});

describe('policy lines in the turn summary (Phase 15b)', () => {
  it('names each town with its policy and what it did', () => {
    const lines = courtLines([], 'me', labels([note('Adana', 'built', 'Farms')]));
    expect(lines.map((l) => l.text)).toEqual(['Adana (grow): began building Farms.']);
  });

  it('gathers tax steps into one line and lists only a few towns', () => {
    const towns = Array.from({ length: 40 }, (_, i) => `T${i}`);
    const lines = courtLines(
      [],
      'me',
      labels([
        ...towns.map((x) => note(x, 'taxDown')),
        ...towns.map((x) => note(x, 'built', 'Farms')),
      ]),
    ).map((l) => l.text);
    expect(lines.length).toBe(8);
    expect(lines[6]).toContain('34 more towns acted on their policy');
    expect(lines[7]).toContain('Tax lowered for their policy or for order in 40 towns');
    expect(lines[7]).toContain('and 34 more');
  });

  it('ignores other realms and says when the money ran short', () => {
    const lines = courtLines(
      [],
      'me',
      labels([{ ...note('X', 'built', 'Farms'), faction: 'other' }, note('Y', 'noMoney')]),
    ).map((l) => l.text);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('share of income was spent');
  });
});
