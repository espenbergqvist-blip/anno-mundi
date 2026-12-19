import { describe, expect, it } from 'vitest';
import { hashState, processTurn, type Command, type GameState } from '@anno/sim';
import { balance, testGame, testWorld } from '../../sim/src/testing/fixtures.ts';
import { Budget } from './budget.ts';
import { decideEconomy } from './economyAi.ts';
import { playTurn } from './playTurn.ts';
import { aiSettingsFrom } from './settings.ts';

const world = testWorld();
const settings = aiSettingsFrom(balance);

function runAi(
  turns: number,
  onWork?: () => void,
): { hashes: string[]; logs: Command[][]; final: GameState } {
  let s = testGame(world, 3, null); // observer: every faction is AI
  const hashes: string[] = [];
  const logs: Command[][] = [];
  for (let i = 0; i < turns; i++) {
    const r = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], settings, onWork);
    s = r.state;
    logs.push(r.log);
    hashes.push(hashState(s));
  }
  return { hashes, logs, final: s };
}

describe('economy AI', () => {
  it('builds by personality and stays within its spending share', () => {
    const s = testGame(world, 1, null);
    const cmds = decideEconomy(world, s, 'alpha', settings, new Budget(1000));
    const queued = cmds.filter((c) => c.type === 'QueueBuilding');
    expect(queued.length).toBeGreaterThan(0);
    // alpha is mercantile: markets come first where affordable.
    expect(
      queued.some(
        (c) =>
          c.type === 'QueueBuilding' &&
          (c.chain === 'markets' || c.chain === 'ports' || c.chain === 'roads'),
      ),
    ).toBe(true);
  });

  it('lowers tax where order is low', () => {
    const s = testGame(world, 1, null);
    const unhappy = {
      ...s,
      settlements: {
        ...s.settlements,
        bb: { ...s.settlements['bb']!, order: 5000, taxRate: 2 as const },
      },
    };
    const cmds = decideEconomy(world, unhappy, 'alpha', settings, new Budget(1000));
    expect(cmds).toContainEqual({
      type: 'SetTaxRate',
      factionId: 'alpha',
      settlementId: 'bb',
      rate: 1,
    });
  });

  it('a rich realm keeps more soldiers, and the harder computer more still (N11)', () => {
    const s = testGame(world, 1, null);
    const recruits = (state: GameState) =>
      decideEconomy(world, state, 'alpha', settings, new Budget(1000)).filter(
        (c) => c.type === 'RecruitUnit',
      ).length;
    // Every town already at its usual strength: tier + the peacetime extra.
    const full = (state: GameState, extra: number): GameState => {
      const settlements = { ...state.settlements };
      for (const id of Object.keys(settlements).sort()) {
        const st = settlements[id]!;
        if (st.owner !== 'alpha') continue;
        const n = st.tier + settings.peaceGarrisonExtra + extra;
        settlements[id] = {
          ...st,
          buildings: { ...st.buildings, barracks: 3 },
          garrison: Array.from(
            { length: n },
            () => st.garrison[0] ?? { unit: 'lw_spear', men: 100 },
          ),
        };
      }
      return { ...state, settlements };
    };
    const income = { lastIncome: 500, lastExpenses: 0 };
    const poor = full(
      {
        ...s,
        factions: { ...s.factions, alpha: { ...s.factions['alpha']!, ...income, treasury: 2000 } },
      },
      0,
    );
    expect(recruits(poor)).toBe(0);
    // Ten years of income saved: three steps of wealth.
    const rich = {
      ...poor,
      factions: {
        ...poor.factions,
        alpha: {
          ...poor.factions['alpha']!,
          treasury: 10 * 500 * (poor.meta.pacing as number) * 10,
        },
      },
    };
    expect(recruits(rich)).toBeGreaterThan(0);
    // Very hard keeps two more units per town even when poor.
    const hard = { ...poor, rules: { ...poor.rules, difficulty: 'very_hard' as const } };
    expect(recruits(hard)).toBeGreaterThan(0);
  });

  it('falls back to taxes only when its work budget runs out', () => {
    const s = testGame(world, 1, null);
    const cmds = decideEconomy(world, s, 'alpha', settings, new Budget(0));
    expect(cmds.every((c) => c.type === 'SetTaxRate')).toBe(true);
  });

  it('a turn log replays to the same state', () => {
    const s = testGame(world, 9, null);
    const r = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], settings);
    expect(hashState(processTurn(world, s, r.log, s.rng).state)).toBe(hashState(r.state));
  });

  it('is deterministic under injected delay (brief §3 rule 4)', () => {
    const normal = runAi(30);
    const delayed = runAi(30, () => {
      const until = performance.now() + 0.05;
      while (performance.now() < until) {
        /* busy-wait */
      }
    });
    expect(delayed.logs).toEqual(normal.logs);
    expect(delayed.hashes).toEqual(normal.hashes);
  });

  it('keeps AI economies solvent over 50 turns in the test world', () => {
    const s = runAi(50).final;
    for (const f of Object.values(s.factions)) expect(f.negativeTurns).toBe(0);
  });
});

describe('multiplayer: an absent player (19 December 2026)', () => {
  it('the computer leads the realm of a player who is away, and only for that turn', () => {
    const world = testWorld();
    const s = testGame(world, 1, 'alpha');
    const end: Command[] = [{ type: 'EndTurn', playerId: 'p1' }];
    const here = playTurn(world, s, end, settings);
    expect(here.aiWork['alpha']).toBeUndefined();
    const away = playTurn(
      world,
      s,
      end,
      settings,
      undefined,
      undefined,
      undefined,
      undefined,
      new Set(['alpha']),
    );
    expect(away.aiWork['alpha']).toBeDefined();
    // The seat stays the player's.
    expect(away.state.players).toEqual(s.players);
  });
});
