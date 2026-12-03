import { describe, expect, it } from 'vitest';
import { applyCommands } from './turn.ts';
import { policiesOf, policyOf } from './policy.ts';
import { testGame, testWorld } from './testing/fixtures.ts';

/** Phase 15b: town policies, per town and realm-wide. */
describe('town policies', () => {
  const world = testWorld();
  const s0 = testGame(world);
  const run = (cmds: Parameters<typeof applyCommands>[2], s = s0) => applyCommands(world, s, cmds);

  it('no policy at the start; half the income to spend', () => {
    expect(policyOf(s0, 'alpha', 'aa')).toBeNull();
    expect(policiesOf(s0, 'alpha').spendPct).toBe(50);
  });

  it('a realm default covers every town; a town may have its own or none', () => {
    const s = run([
      { type: 'SetPolicy', factionId: 'alpha', settlementId: null, policy: 'grow' },
      { type: 'SetPolicy', factionId: 'alpha', settlementId: 'aa', policy: 'money' },
    ]).state;
    expect(policyOf(s, 'alpha', 'aa')).toBe('money');
    expect(policyOf(s, 'alpha', 'bb')).toBe('grow');
    const kept = run(
      [{ type: 'SetPolicy', factionId: 'alpha', settlementId: 'bb', policy: 'none' }],
      s,
    ).state;
    expect(policyOf(kept, 'alpha', 'bb')).toBeNull();
    // Clearing a town's own policy: it follows the default again.
    const cleared = run(
      [{ type: 'SetPolicy', factionId: 'alpha', settlementId: 'aa', policy: null }],
      s,
    ).state;
    expect(policyOf(cleared, 'alpha', 'aa')).toBe('grow');
  });

  it('only for your own towns; "none" is not a realm-wide policy', () => {
    const r = run([{ type: 'SetPolicy', factionId: 'alpha', settlementId: 'dd', policy: 'grow' }]);
    expect(r.events.some((e) => e.type === 'CommandRejected')).toBe(true);
    const r2 = run([{ type: 'SetPolicy', factionId: 'alpha', settlementId: null, policy: 'none' }]);
    expect(r2.events.some((e) => e.type === 'CommandRejected')).toBe(true);
  });

  it('the spending share is set from 0 to 100%', () => {
    const s = run([{ type: 'SetPolicySpend', factionId: 'alpha', pct: 80 }]).state;
    expect(policiesOf(s, 'alpha').spendPct).toBe(80);
  });
});
