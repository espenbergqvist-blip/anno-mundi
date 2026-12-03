import { describe, expect, it } from 'vitest';
import { applyCommands, type Command, type GameState } from '@anno/sim';
import { balance, testGame, testWorld } from '../../sim/src/testing/fixtures.ts';
import { planPolicies, policySettingsFrom } from './policyAi.ts';

/** Phase 15b: town policies carried out by a planner that says what it did and why. */
describe('policy planner', () => {
  const world = testWorld();
  const settings = policySettingsFrom(balance);
  const rich = (s: GameState, treasury = 20_000, income = 4_000, expenses = 500): GameState => ({
    ...s,
    factions: {
      ...s.factions,
      alpha: { ...s.factions['alpha']!, treasury, lastIncome: income, lastExpenses: expenses },
    },
  });
  const withPolicy = (s: GameState, cmds: Command[]) => applyCommands(world, s, cmds).state;
  const base = rich(testGame(world));
  const plan = (s: GameState) => planPolicies(world, s, 'alpha', settings);

  it('does nothing for towns without a policy', () => {
    expect(plan(base)).toEqual({ commands: [], notes: [] });
  });

  it('make money: raises tax while order allows and builds for income, with reasons', () => {
    const s0 = withPolicy(base, [
      { type: 'SetPolicy', factionId: 'alpha', settlementId: 'aa', policy: 'money' },
    ]);
    const s = {
      ...s0,
      settlements: {
        ...s0.settlements,
        aa: { ...s0.settlements['aa']!, order: 12000, taxRate: 1 as const },
      },
    };
    const r = plan(s);
    expect(r.commands).toContainEqual({
      type: 'SetTaxRate',
      factionId: 'alpha',
      settlementId: 'aa',
      rate: 2,
    });
    expect(r.notes.map((n) => n.kind)).toContain('taxUp');
    const built = r.commands.find((c) => c.type === 'QueueBuilding');
    expect(built).toBeDefined();
    expect(r.notes.find((n) => n.kind === 'built')?.policy).toBe('money');
    // Every command is a valid one.
    expect(
      applyCommands(world, s, r.commands).events.filter((e) => e.type === 'CommandRejected'),
    ).toEqual([]);
  });

  it('when none of its own wishes can be built, a town builds something else useful', () => {
    const s = withPolicy(base, [
      { type: 'SetPolicy', factionId: 'alpha', settlementId: 'aa', policy: 'fortify' },
    ]);
    // A test world whose fortify wishes do not exist: only other buildings remain.
    const bare = {
      ...world,
      buildings: Object.fromEntries(
        Object.entries(world.buildings).filter(
          ([id, b]) =>
            !['walls', 'barracks', 'archery', 'stables', 'core_government', 'farms'].includes(id) &&
            b.category !== 'religion',
        ),
      ),
    };
    const r = planPolicies(bare, s, 'alpha', settings);
    const built = r.commands.find((c) => c.type === 'QueueBuilding');
    expect(built).toBeDefined();
    expect(r.notes.find((n) => n.kind === 'built')?.policy).toBe('fortify');
  });

  it('low order lowers the tax whatever the policy', () => {
    const s0 = withPolicy(base, [
      { type: 'SetPolicy', factionId: 'alpha', settlementId: null, policy: 'money' },
    ]);
    const s = {
      ...s0,
      settlements: {
        ...s0.settlements,
        bb: { ...s0.settlements['bb']!, order: 5000, taxRate: 2 as const },
      },
    };
    expect(plan(s).commands).toContainEqual({
      type: 'SetTaxRate',
      factionId: 'alpha',
      settlementId: 'bb',
      rate: 1,
    });
  });

  it('spends only its share of income, and never below the reserve', () => {
    const s0 = withPolicy(base, [
      { type: 'SetPolicy', factionId: 'alpha', settlementId: null, policy: 'grow' },
      { type: 'SetPolicySpend', factionId: 'alpha', pct: 0 },
    ]);
    const none = plan(s0);
    expect(
      none.commands.filter((c) => c.type === 'QueueBuilding' || c.type === 'RecruitUnit'),
    ).toEqual([]);
    expect(none.notes.map((n) => n.kind)).toContain('noMoney');
    // A full share, but the treasury is just at the reserve (5 turns × 500).
    const poor = withPolicy(rich(base, 2_500), [
      { type: 'SetPolicy', factionId: 'alpha', settlementId: null, policy: 'grow' },
      { type: 'SetPolicySpend', factionId: 'alpha', pct: 100 },
    ]);
    expect(plan(poor).commands.filter((c) => c.type === 'QueueBuilding')).toEqual([]);
  });

  it('fortify keeps a stronger garrison; a town set to none is left alone', () => {
    const s0 = withPolicy(base, [
      { type: 'SetPolicy', factionId: 'alpha', settlementId: null, policy: 'fortify' },
      { type: 'SetPolicy', factionId: 'alpha', settlementId: 'aa', policy: 'none' },
    ]);
    // bb gets barracks, so it can train troops.
    const bb = s0.settlements['bb']!;
    const s = {
      ...s0,
      settlements: {
        ...s0.settlements,
        bb: { ...bb, buildings: { ...bb.buildings, barracks: 1 } },
      },
    };
    const r = plan(s);
    expect(r.commands.some((c) => 'settlementId' in c && c.settlementId === 'aa')).toBe(false);
    expect(r.commands.some((c) => c.type === 'RecruitUnit' && c.settlementId === 'bb')).toBe(true);
  });

  it('is deterministic', () => {
    const s = withPolicy(base, [
      { type: 'SetPolicy', factionId: 'alpha', settlementId: null, policy: 'order' },
    ]);
    expect(plan(s)).toEqual(plan(s));
  });
});
