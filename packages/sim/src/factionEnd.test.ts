import { describe, expect, it } from 'vitest';
import { processTurn } from './turn.ts';
import { testGame, testWorld } from './testing/fixtures.ts';

describe('a realm without settlements is destroyed (owner request, Phase 6a)', () => {
  const world = testWorld();

  it('losing the last settlement ends the faction, its armies, wars and treaties', () => {
    const s0 = testGame(world, 1, 'alpha');
    // Hand every beta settlement to alpha, and leave beta an army and a war.
    const settlements = { ...s0.settlements };
    for (const id of Object.keys(settlements))
      if (settlements[id]!.owner === 'beta')
        settlements[id] = { ...settlements[id]!, owner: 'alpha' };
    const anyArmy = Object.values(s0.armies).find((a) => a.owner === 'beta');
    const s = { ...s0, settlements, wars: ['alpha|beta'] };
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.events).toContainEqual({
      type: 'FactionDestroyed',
      faction: 'beta',
      reason: 'landless',
    });
    expect(r.state.factions['beta']).toBeUndefined();
    expect(r.state.courts['beta']).toBeUndefined();
    expect(r.state.wars).toEqual([]);
    expect(Object.keys(r.state.relations).some((k) => k.includes('beta'))).toBe(false);
    if (anyArmy) expect(r.state.armies[anyArmy.id]).toBeUndefined();
    expect(Object.values(r.state.armies).every((a) => a.owner !== 'beta')).toBe(true);
  });

  it('a human player whose realm falls becomes an observer; realms with land survive', () => {
    const s0 = testGame(world, 1, 'alpha');
    const settlements = { ...s0.settlements };
    for (const id of Object.keys(settlements))
      if (settlements[id]!.owner === 'alpha')
        settlements[id] = { ...settlements[id]!, owner: 'beta' };
    const s = { ...s0, settlements };
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
    expect(r.state.players[0]!.factionId).toBeNull();
    expect(r.state.factions['beta']).toBeDefined();
  });
});
