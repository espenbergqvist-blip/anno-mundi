import { describe, expect, it } from 'vitest';
import { newGame, resolveCrises, seedRng, type GameState } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { ambitionsView, crisisStoriesView, wantsOf } from './workerAmbitions.ts';

/** Phase 15a: the Ambitions window, the crisis cards and Diplomacy's "Wants:" line. */
describe('ambition and crisis views', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((x) => x.id === 'world_1000')!;
  const game = (me: string): GameState =>
    newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId: me }],
      startingTreasury: sc.startingTreasury,
    });

  it('a featured realm sees its own ambitions, open ones first, with steps and rewards', () => {
    const v = ambitionsView(world, game('byzantium'), 'byzantium')!;
    expect(v.rows.length).toBeGreaterThanOrEqual(3);
    expect(v.finished).toBe(0);
    expect(v.rows[0]!.open).toBe(true);
    expect(v.rows[0]!.steps[0]!.state).toBe('current');
    const ranks = v.rows.map((r) => (r.open ? 0 : 1));
    expect([...ranks].sort()).toEqual(ranks);
    for (const r of v.rows) for (const st of r.steps) expect(st.needs.length).toBeGreaterThan(0);
  });

  it('no player realm, no view', () => {
    expect(ambitionsView(world, game('byzantium'), null)).toBeNull();
  });

  it('what a realm wants is a list of town names', () => {
    const s = game('byzantium');
    const all = Object.keys(world.factions).flatMap((f) => wantsOf(world, s, f));
    expect(all.length).toBeGreaterThan(0);
    for (const n of all) expect(n).not.toMatch(/_/);
  });

  it('a warned crisis becomes a card with its choices for a threatened player', () => {
    const c = world.crises['mongol_crisis']!;
    const probe = resolveCrises(
      world,
      { ...game('byzantium'), meta: { ...game('byzantium').meta, turn: (c.yearTo - 1000) * 2 } },
      seedRng(3),
    );
    const me = probe.state.crises['mongol_crisis']!.threatened[0]!;
    const s0 = game(me);
    const r = resolveCrises(
      world,
      { ...s0, meta: { ...s0.meta, turn: (c.yearTo - 1000) * 2 } },
      seedRng(3),
    );
    const cards = crisisStoriesView(world, r.state, me);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.key).toBe('crisis:mongol_crisis');
    expect(cards[0]!.choices.map((x) => x.id)).toEqual(['wait', 'fortify', 'submit']);
    expect(cards[0]!.note?.key).toBe('crisis.threatened');
    expect(cards[0]!.turnsLeft).toBe(c.warningYears * 2);
  });
});
