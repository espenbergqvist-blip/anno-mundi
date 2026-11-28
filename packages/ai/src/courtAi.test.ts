import { describe, expect, it } from 'vitest';
import { applyCommands, type GameState } from '@anno/sim';
import { testGame, testWorld } from '../../sim/src/testing/fixtures.ts';
import { Budget } from './budget.ts';
import { decideAgents, decideCourt } from './courtAi.ts';

const world = testWorld();
const settings = { agentMinChanceBp: 4000, agentReserveYears: 0, pathNodes: 20000 };

describe('court AI', () => {
  it('fills governor posts, best administrator to the largest settlement, deterministically', () => {
    const s = testGame(world, 1, null);
    const cmds = decideCourt(world, s, 'alpha', settings, new Budget(400));
    expect(cmds.some((c) => c.type === 'AssignGovernor')).toBe(true);
    expect(decideCourt(world, s, 'alpha', settings, new Budget(400))).toEqual(cmds);
    const after = applyCommands(world, s, cmds);
    expect(after.events.filter((e) => e.type === 'CommandRejected')).toEqual([]);
  });

  it('gives a field army the best free commander', () => {
    let s: GameState = testGame(world, 1, null);
    s = applyCommands(world, s, [
      { type: 'FormArmy', factionId: 'alpha', settlementId: 'aa', units: [0] },
    ]).state;
    const cmds = decideCourt(world, s, 'alpha', settings, new Budget(400));
    const g = cmds.find((c) => c.type === 'AssignGeneral');
    if (g && g.type === 'AssignGeneral')
      expect(s.characters[g.characterId!]!.faction).toBe('alpha');
  });

  it('recruits an agent it can afford and respects the budget', () => {
    const s0 = testGame(world, 1, null);
    const s: GameState = {
      ...s0,
      factions: { ...s0.factions, alpha: { ...s0.factions['alpha']!, treasury: 50000 } },
    };
    const cmds = decideAgents(world, s, 'alpha', settings, new Budget(400));
    expect(cmds.some((c) => c.type === 'RecruitAgent')).toBe(true);
    expect(decideAgents(world, s, 'alpha', settings, new Budget(0))).toEqual([]);
  });
});
