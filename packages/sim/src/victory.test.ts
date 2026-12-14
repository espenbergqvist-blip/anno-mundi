import { describe, expect, it } from 'vitest';
import { newGame } from './newGame.ts';
import { testWorld } from './testing/fixtures.ts';
import { processTurn } from './turn.ts';
import { checkOutcome, goalProgress, ranking, scoreOf, scoreParts } from './victory.ts';

/** Phase 7 (brief §5.14): victory and defeat trigger correctly; the final ranking scores survivors. */
describe('victory, defeat and score', () => {
  const world = testWorld();
  const start = (campaign: 'short' | 'long') =>
    newGame(world, {
      scenarioId: 'test',
      seed: 3,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId: 'alpha' }],
      startingTreasury: { alpha: 5000, beta: 3000 },
      campaign,
    });

  it('the campaign is recorded and progress is measured', () => {
    const s = start('short');
    expect(s.meta.campaign).toBe('short');
    expect(s.meta.pacing).toBe('18m');
    const g = goalProgress(world, s, 'alpha');
    expect(g).toMatchObject({ campaign: 'short', endYear: 1500, settlementsNeeded: 40 });
    expect(start('long').meta.campaign).toBe('long');
  });

  it('short campaign: eliminating the named rivals wins', () => {
    const w = {
      ...world,
      factions: { ...world.factions, alpha: { ...world.factions['alpha']!, rivals: ['beta'] } },
    };
    const s = start('short');
    const factions = { ...s.factions };
    delete factions['beta'];
    const r = checkOutcome(w, { ...s, factions }, []);
    expect(r.state.meta.outcome).toMatchObject({
      kind: 'victory',
      faction: 'alpha',
      reason: 'rivals',
    });
    // Recorded once.
    expect(checkOutcome(w, r.state, []).events).toEqual([]);
  });

  it("defeat: the player's realm loses its last settlement", () => {
    const s0 = start('long');
    const settlements = { ...s0.settlements };
    for (const id of Object.keys(settlements).sort())
      if (settlements[id]!.owner === 'alpha')
        settlements[id] = { ...settlements[id]!, owner: 'beta' };
    const r = processTurn(
      world,
      { ...s0, settlements },
      [{ type: 'EndTurn', playerId: 'p1' }],
      s0.rng,
    );
    expect(r.state.meta.outcome).toMatchObject({
      kind: 'defeat',
      faction: 'alpha',
      reason: 'destroyed',
    });
    expect(r.events.some((e) => e.type === 'CampaignOutcome')).toBe(true);
  });

  it('the campaign ends at its end year and every survivor is ranked', () => {
    const s0 = start('short');
    const late = { ...s0, meta: { ...s0.meta, startYear: 1500 } };
    const r = checkOutcome(world, late, []);
    expect(r.state.meta.outcome).toMatchObject({ kind: 'ended', reason: 'short' });
    const rank = ranking(s0);
    expect(rank.map((x) => x.faction).sort()).toEqual(['alpha', 'beta']);
    expect(rank[0]!.score).toBeGreaterThanOrEqual(rank[1]!.score);
    expect(scoreOf(s0, 'alpha')).toBeGreaterThan(0);
  });

  it('the score is the sum of its six parts; a fallen realm scores nothing', () => {
    const s0 = start('long');
    const p = scoreParts(s0, 'alpha');
    const sum = p.settlements + p.people + p.treasury + p.learning + p.standing + p.buildings;
    expect(sum).toBe(scoreOf(s0, 'alpha'));
    expect(p.settlements % 100).toBe(0);
    expect(Object.values(scoreParts(s0, 'nobody')).every((v) => v === 0)).toBe(true);
  });
});
