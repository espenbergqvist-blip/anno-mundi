import { describe, expect, it } from 'vitest';
import { newGame } from './newGame.ts';
import { commandFaction, seatsProblem, validatePlayerCommand } from './seats.ts';
import { testGame, testWorld } from './testing/fixtures.ts';

describe('multiplayer seats', () => {
  it('every realm has at most one player, and seat ids are unique', () => {
    expect(
      seatsProblem([
        { id: 'p1', factionId: 'alpha' },
        { id: 'p2', factionId: 'beta' },
      ]),
    ).toBe(null);
    expect(
      seatsProblem([
        { id: 'p1', factionId: 'alpha' },
        { id: 'p2', factionId: 'alpha' },
      ]),
    ).toMatch(/already has a player/);
    expect(
      seatsProblem([
        { id: 'p1', factionId: 'alpha' },
        { id: 'p1', factionId: 'beta' },
      ]),
    ).toMatch(/two seats/);
    // Observers (no realm) never clash.
    expect(
      seatsProblem([
        { id: 'p1', factionId: null },
        { id: 'p2', factionId: null },
      ]),
    ).toBe(null);
    expect(seatsProblem([{ id: 'p1', factionId: 'alpha', name: 'x'.repeat(25) }])).toMatch(/long/);
  });

  it('a new game refuses two players on one realm', () => {
    const world = testWorld();
    const base = testGame(world);
    expect(() =>
      newGame(world, {
        scenarioId: 'test',
        seed: 1,
        pacing: 2,
        startYear: 1000,
        winterSeverityBp: base.rules.winterSeverityBp,
        players: [
          { id: 'p1', factionId: 'alpha' },
          { id: 'p2', factionId: 'alpha' },
        ],
        startingTreasury: {},
      }),
    ).toThrow(/already has a player/);
  });

  it("a player's orders must be for the player's own realm and own seat", () => {
    const world = testWorld();
    const s0 = testGame(world, 1, 'alpha');
    const s = {
      ...s0,
      players: [
        { id: 'p1', factionId: 'alpha' },
        { id: 'p2', factionId: 'beta' },
      ],
    };
    const tax = (f: string) =>
      ({ type: 'SetTaxRate', factionId: f, settlementId: 'aa', rate: 2 }) as const;
    expect(commandFaction(s, { type: 'EndTurn', playerId: 'p2' })).toBe('beta');
    expect(commandFaction(s, tax('alpha'))).toBe('alpha');
    expect(validatePlayerCommand(world, s, 'p2', tax('alpha'))).toBe('not your realm');
    expect(validatePlayerCommand(world, s, 'p2', { type: 'EndTurn', playerId: 'p1' })).toBe(
      'not your turn to end',
    );
    expect(validatePlayerCommand(world, s, 'p3', tax('alpha'))).toMatch(/unknown player/);
    expect(validatePlayerCommand(world, s, 'p1', { type: 'EndTurn', playerId: 'p1' })).toBe(null);
    expect(validatePlayerCommand(world, s, 'p1', tax('alpha'))).toBe(null);
  });
});
