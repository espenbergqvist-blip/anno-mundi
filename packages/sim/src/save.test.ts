import { describe, expect, it } from 'vitest';
import { newGame } from './newGame.ts';
import { makeSave, readSave, RECENT_LOG_TURNS } from './save.ts';
import { processTurn } from './turn.ts';

const start = () =>
  newGame({
    seed: 11,
    pacing: 1,
    startYear: 1000,
    players: [{ id: 'p1', factionId: null }],
    owners: [{ id: 'kyiv', owner: 'rus' }],
  });

describe('saves', () => {
  it('round-trips through JSON with a matching hash', () => {
    let s = start();
    const log = [];
    for (let i = 0; i < 25; i++) {
      const cmds = [{ type: 'EndTurn' as const, playerId: 'p1' }];
      s = processTurn(s, cmds, s.rng).state;
      log.push(cmds);
    }
    const save = makeSave(s, log, 'test');
    expect(save.recentLog).toHaveLength(RECENT_LOG_TURNS);
    const loaded = readSave(JSON.parse(JSON.stringify(save)));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(loaded.save.state).toEqual(s);
  });

  it('detects tampering through the hash', () => {
    const save = JSON.parse(JSON.stringify(makeSave(start(), [], 'test')));
    save.state.meta.turn = 99;
    const r = readSave(save);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/hash mismatch/);
  });

  it('rejects junk, future versions and broken state with a reason', () => {
    expect(readSave(null).ok).toBe(false);
    expect(readSave({}).ok).toBe(false);
    expect(readSave({ saveVersion: 999 }).ok).toBe(false);
    expect(readSave({ saveVersion: 0 }).ok).toBe(false);
    const save = JSON.parse(JSON.stringify(makeSave(start(), [], 'test')));
    save.state.rng = 'x';
    expect(readSave(save).ok).toBe(false);
    const bad = JSON.parse(JSON.stringify(makeSave(start(), [], 'test')));
    delete bad.gameVersion;
    expect(readSave(bad).ok).toBe(false);
  });
});
