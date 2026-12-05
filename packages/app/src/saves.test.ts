import { describe, expect, it } from 'vitest';
import { defaultSaveName } from './saves.ts';

/** Phase 17a (M14): new saves are named {year}-{season}-{realm} and never overwrite by default. */
describe('default save names', () => {
  it('names a save by year, season and realm', () => {
    expect(defaultSaveName(1043, 'Summer', 'Byzantium', [])).toBe('1043-Summer-Byzantium');
  });
  it('leaves the season out at one turn a year', () => {
    expect(defaultSaveName(1043, null, 'Byzantium', [])).toBe('1043-Byzantium');
  });
  it('adds a number when the name is taken', () => {
    const taken = ['1043-Summer-Byzantium', '1043-Summer-Byzantium-2', 'autosave'];
    expect(defaultSaveName(1043, 'Summer', 'Byzantium', taken)).toBe('1043-Summer-Byzantium-3');
  });
});
