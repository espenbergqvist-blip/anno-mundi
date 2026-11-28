import { describe, expect, it } from 'vitest';
import type { Command } from './commands.ts';
import { newGame } from './newGame.ts';
import { processTurn } from './turn.ts';

const base = () =>
  newGame({
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2000, 4500, 2500, 1000],
    players: [{ id: 'p1', factionId: null }],
    owners: [
      { id: 'venice', owner: 'venice' },
      { id: 'cairo', owner: 'fatimids' },
    ],
  });

describe('processTurn', () => {
  it('advances the turn when every player ends it, without mutating input', () => {
    const s = base();
    const frozen = JSON.stringify(s);
    const r = processTurn(s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(JSON.stringify(s)).toBe(frozen);
    expect(r.state.meta.turn).toBe(1);
    expect(r.events).toMatchObject([
      { type: 'TurnStarted', turn: 1, year: 1000, season: 'winter' },
    ]);
    expect(r.state.meta.winterSeverity).toBe(
      (r.events[0] as { winterSeverity: number }).winterSeverity,
    );
    expect(r.rng).not.toEqual(s.rng);
  });

  it('waits until all players have ended the turn (hot-seat ready)', () => {
    const s = {
      ...base(),
      players: [
        { id: 'p1', factionId: null },
        { id: 'p2', factionId: null },
      ],
    };
    const half = processTurn(s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(half.state).toBe(s);
    const full = processTurn(
      s,
      [
        { type: 'EndTurn', playerId: 'p1' },
        { type: 'EndTurn', playerId: 'p2' },
      ],
      s.rng,
    );
    expect(full.state.meta.turn).toBe(1);
  });

  it('rejects unknown players and malformed commands without applying them', () => {
    const s = base();
    const r = processTurn(
      s,
      [{ type: 'EndTurn', playerId: 'nobody' }, { type: 'Teleport' } as unknown as Command],
      s.rng,
    );
    expect(r.state).toBe(s);
    expect(r.events.map((e) => e.type)).toEqual(['CommandRejected', 'CommandRejected']);
  });
});
