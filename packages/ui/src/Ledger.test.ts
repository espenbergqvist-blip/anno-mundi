import { describe, expect, it } from 'vitest';
import { filterLedger, type LedgerLineView } from './Ledger.tsx';

const line = (turn: number, kind: string, text: string, mine: boolean): LedgerLineView => ({
  turn,
  year: 1000 + Math.trunc(turn / 2),
  season: turn % 2 ? 'winter' : 'summer',
  kind,
  text,
  mine,
});
const lines = [
  line(1, 'income', 'Treasury +100', true),
  line(1, 'war', 'Bulgaria declares war', false),
  line(2, 'battle', 'Battle at Serdica', true),
  line(2, 'family', 'A son is born', true),
];
const base = { whose: 'all', group: 'all', query: '', newest: true } as const;

describe('ledger filter', () => {
  it('sorts newest first, keeping the order within a turn', () => {
    expect(filterLedger(lines, base).map((l) => l.text)).toEqual([
      'Battle at Serdica',
      'A son is born',
      'Treasury +100',
      'Bulgaria declares war',
    ]);
    expect(filterLedger(lines, { ...base, newest: false })[0]!.text).toBe('Treasury +100');
  });
  it('filters by whose news, kind and text', () => {
    expect(filterLedger(lines, { ...base, whose: 'world' }).map((l) => l.text)).toEqual([
      'Bulgaria declares war',
    ]);
    expect(filterLedger(lines, { ...base, group: 'war' })).toHaveLength(2);
    expect(filterLedger(lines, { ...base, group: 'court' })[0]!.text).toBe('A son is born');
    expect(filterLedger(lines, { ...base, query: 'SERDICA' })).toHaveLength(1);
  });
});
