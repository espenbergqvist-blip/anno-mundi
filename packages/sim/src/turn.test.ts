import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { turnsForYears } from './calendar.ts';
import type { Command } from './commands.ts';
import { hashState } from './hash.ts';
import { testGame, testWorld } from './testing/fixtures.ts';
import { applyCommands, processTurn } from './turn.ts';
import type { GameState } from './state.ts';

const world = testWorld();
const end: Command = { type: 'EndTurn', playerId: 'p1' };
const play = (s: GameState, cmds: Command[] = []) => processTurn(world, s, [...cmds, end], s.rng);

describe('commands', () => {
  it('queueing pays up front; cancelling refunds the item and the levels that depended on it', () => {
    const s = testGame(world);
    const q = applyCommands(world, s, [
      { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'farms' },
      { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'farms' },
      { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'roads' },
    ]).state;
    expect(q.factions['alpha']!.treasury).toBe(5000 - 300 - 800 - 300);
    expect(q.settlements['aa']!.buildQueue.map((b) => `${b.chain}${b.level}`)).toEqual([
      'farms1',
      'farms2',
      'roads1',
    ]);
    const c = applyCommands(world, q, [
      { type: 'CancelBuilding', factionId: 'alpha', settlementId: 'aa', index: 0 },
    ]).state;
    expect(c.settlements['aa']!.buildQueue.map((b) => `${b.chain}${b.level}`)).toEqual(['roads1']);
    expect(c.factions['alpha']!.treasury).toBe(5000 - 300);
  });

  it('tears down the top level of a building for a fifth of its cost (owner request, Phase 8)', () => {
    const s = testGame(world);
    const marketCost = world.buildings['markets']!.levels[0]!.cost;
    const r = applyCommands(world, s, [
      { type: 'DemolishBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'markets' },
    ]);
    expect(r.events.map((e) => e.type)).not.toContain('CommandRejected');
    expect(r.state.settlements['aa']!.buildings['markets']).toBeUndefined();
    expect(r.state.factions['alpha']!.treasury).toBe(5000 + Math.trunc(marketCost / 5));
    // The seat of government, unbuilt chains, other realms' cities and queued upgrades are refused.
    const refused = applyCommands(world, s, [
      {
        type: 'DemolishBuilding',
        factionId: 'alpha',
        settlementId: 'aa',
        chain: 'core_government',
      },
      { type: 'DemolishBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'farms' },
      {
        type: 'DemolishBuilding',
        factionId: 'alpha',
        settlementId: 'dd',
        chain: 'core_government',
      },
      { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'ports' },
      { type: 'DemolishBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'ports' },
    ]);
    expect(
      refused.events
        .filter((e) => e.type === 'CommandRejected')
        .map((e) => e.type === 'CommandRejected' && e.reason),
    ).toEqual([
      'the seat of government cannot be torn down',
      'not built here',
      'alpha does not hold dd',
      'cancel its queued upgrade first',
    ]);
    expect(refused.state.settlements['aa']!.buildings['ports']).toBe(1);
  });

  it('rejects commands for settlements the faction does not hold, unaffordable items and unknown players', () => {
    const s = testGame(world);
    const r = applyCommands(world, s, [
      { type: 'SetTaxRate', factionId: 'alpha', settlementId: 'dd', rate: 3 },
      { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'zz', chain: 'farms' },
      { type: 'EndTurn', playerId: 'nobody' },
      { type: 'Teleport' } as unknown as Command,
    ]);
    expect(r.events.map((e) => e.type)).toEqual([
      'CommandRejected',
      'CommandRejected',
      'CommandRejected',
      'CommandRejected',
    ]);
    const poor = {
      ...s,
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: 10 } },
    };
    expect(
      applyCommands(world, poor, [
        { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'farms' },
      ]).events[0],
    ).toMatchObject({ reason: 'not enough coin' });
  });

  it('recruitment pays, can be cancelled with a refund, and tax can be set', () => {
    let s = testGame(world);
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        aa: {
          ...s.settlements['aa']!,
          buildings: { ...s.settlements['aa']!.buildings, barracks: 1 },
        },
      },
    };
    const r = applyCommands(world, s, [
      { type: 'RecruitUnit', factionId: 'alpha', settlementId: 'aa', unit: 'lw_levy' },
      { type: 'SetTaxRate', factionId: 'alpha', settlementId: 'aa', rate: 0 },
    ]).state;
    expect(r.settlements['aa']!.recruitQueue).toHaveLength(1);
    expect(r.settlements['aa']!.taxRate).toBe(0);
    expect(r.factions['alpha']!.treasury).toBe(4800);
    const c = applyCommands(world, r, [
      { type: 'CancelRecruit', factionId: 'alpha', settlementId: 'aa', index: 0 },
    ]).state;
    expect(c.factions['alpha']!.treasury).toBe(5000);
  });
});

describe('end-of-turn resolution', () => {
  it('waits for every player (hot-seat) and never mutates its input', () => {
    const s = {
      ...testGame(world),
      players: [
        { id: 'p1', factionId: 'alpha' },
        { id: 'p2', factionId: 'beta' },
      ],
    };
    const frozen = JSON.stringify(s);
    const half = processTurn(world, s, [end], s.rng);
    expect(half.state.meta.turn).toBe(0);
    const full = processTurn(world, s, [end, { type: 'EndTurn', playerId: 'p2' }], s.rng);
    expect(full.state.meta.turn).toBe(1);
    expect(JSON.stringify(s)).toBe(frozen);
  });

  it('collects income into treasuries and reports it', () => {
    const s = testGame(world);
    const r = play(s);
    const inc = r.events.find((e) => e.type === 'FactionIncome' && e.factionId === 'alpha');
    expect(inc).toBeDefined();
    expect(r.state.factions['alpha']!.treasury).toBe(
      5000 + r.state.factions['alpha']!.lastIncome - r.state.factions['alpha']!.lastExpenses,
    );
    expect(r.state.factions['alpha']!.lastIncome).toBeGreaterThan(0);
  });

  it('completes buildings after their turns and raises the tier with a new seat of government', () => {
    let s = testGame(world);
    s = {
      ...s,
      settlements: { ...s.settlements, aa: { ...s.settlements['aa']!, population: 7000 } },
    };
    let r = play(s, [
      { type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'core_government' },
    ]);
    for (let i = 1; i < 8; i++) r = play(r.state);
    expect(r.state.settlements['aa']!.tier).toBe(4);
    expect(r.state.settlements['aa']!.buildings['core_government']).toBe(4);
  });

  it('recruited units join the garrison', () => {
    let s = testGame(world);
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        aa: {
          ...s.settlements['aa']!,
          buildings: { ...s.settlements['aa']!.buildings, barracks: 1 },
        },
      },
    };
    const before = s.settlements['aa']!.garrison.length;
    const r = play(s, [
      { type: 'RecruitUnit', factionId: 'alpha', settlementId: 'aa', unit: 'lw_levy' },
    ]);
    expect(r.state.settlements['aa']!.garrison.length).toBe(before + 1);
    expect(r.events.some((e) => e.type === 'UnitRecruited')).toBe(true);
  });

  it('bankruptcy for 3 turns makes the costliest unit desert', () => {
    let s = testGame(world);
    s = {
      ...s,
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: -100000 } },
      settlements: {
        ...s.settlements,
        bb: {
          ...s.settlements['bb']!,
          buildings: {},
          garrison: [
            { unit: 'lw_knights', men: 60 },
            { unit: 'lw_levy', men: 150 },
            { unit: 'lw_levy', men: 150 },
          ],
        },
      },
    };
    let r = play(s);
    r = play(r.state);
    r = play(r.state);
    expect(r.events.find((e) => e.type === 'Bankruptcy')).toMatchObject({
      factionId: 'alpha',
      desertedUnit: 'lw_knights',
    });
    expect(r.state.factions['alpha']!.bankrupt).toBe(true);
  });

  it('a realm with no settlements is destroyed, not reported bankrupt (owner request, Phase 6a)', () => {
    let s = testGame(world);
    const settlements = { ...s.settlements };
    for (const id of Object.keys(settlements).sort())
      if (settlements[id]!.owner === 'alpha')
        settlements[id] = { ...settlements[id]!, owner: 'beta' };
    s = {
      ...s,
      settlements,
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: -5000 } },
    };
    const r = play(s);
    expect(r.events.some((e) => e.type === 'Bankruptcy' && e.factionId === 'alpha')).toBe(false);
    expect(r.events).toContainEqual({
      type: 'FactionDestroyed',
      faction: 'alpha',
      reason: 'landless',
    });
    expect(r.state.factions['alpha']).toBeUndefined();
  });

  it('settlements in deep unrest revolt and become Independent with a name', () => {
    let s = testGame(world);
    // A foreign-faith, foreign-culture town far from a bankrupt owner's capital, Very High tax, no garrison.
    s = {
      ...s,
      factions: { ...s.factions, beta: { ...s.factions['beta']!, treasury: -1000000 } },
      settlements: {
        ...s.settlements,
        bb: {
          ...s.settlements['bb']!,
          owner: 'beta',
          taxRate: 3,
          garrison: [],
          buildings: {},
        },
      },
    };
    let revolted = false;
    let r = { state: s };
    for (let i = 0; i < 20 && !revolted; i++) {
      const next = play(
        r.state,
        [{ type: 'SetTaxRate', factionId: 'beta', settlementId: 'bb', rate: 3 }].filter(
          () => r.state.settlements['bb']!.owner === 'beta',
        ) as Command[],
      );
      revolted = next.events.some((e) => e.type === 'Revolt' && e.settlementId === 'bb');
      r = next;
    }
    expect(revolted).toBe(true);
    expect(r.state.settlements['bb']!.owner).not.toBe('beta');
  });

  // Owner request (26 December 2026).
  it('a massacred town is petrified: it never revolts for 8 years however low its order, then it can', () => {
    let revoltedLater = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let s = testGame(world, seed);
      const orderBp = world.siege.petrifiedOrderBp;
      const turns = turnsForYears(world.siege.petrifiedYears, s.meta.pacing);
      expect(turns).toBe(8 * (s.meta.pacing as number));
      // The hopeless town of the test above, massacred.
      const bb = {
        ...s.settlements['bb']!,
        owner: 'beta',
        taxRate: 3 as const,
        garrison: [],
        buildings: {},
        petrified: { turnsLeft: turns, orderBp },
      };
      const hopeless = (g: GameState): GameState => ({
        ...g,
        factions: { ...g.factions, beta: { ...g.factions['beta']!, treasury: -1000000 } },
      });
      s = hopeless({ ...s, settlements: { ...s.settlements, bb } });
      for (let i = 0; i < turns; i++) {
        expect(s.settlements['bb']!.petrified).toEqual({ turnsLeft: turns - i, orderBp });
        const next = play(s);
        expect(next.events.some((e) => e.type === 'Revolt' && e.settlementId === 'bb')).toBe(false);
        expect(next.state.settlements['bb']!.owner).toBe('beta');
        s = hopeless(next.state);
      }
      expect(s.settlements['bb']!.petrified).toBeUndefined();
      for (let i = 0; i < 20 && s.settlements['bb']!.owner === 'beta'; i++)
        s = hopeless(play(s).state);
      if (s.settlements['bb']!.owner !== 'beta') revoltedLater++;
    }
    expect(revoltedLater).toBeGreaterThan(0);
  });

  // Owner request (26 December 2026).
  it('a town held by more soldiers than it has people never revolts, however low its order', () => {
    const revolts = (men: number) => {
      let n = 0;
      for (let seed = 1; seed <= 10; seed++) {
        let s = testGame(world, seed);
        const unit = Object.keys(world.units).sort()[0]!;
        for (let i = 0; i < 12; i++) {
          // Kept hopeless and small each turn: foreign, taxed hard, with no ruler's coin.
          const bb = {
            ...s.settlements['bb']!,
            owner: 'beta',
            taxRate: 3 as const,
            buildings: {},
            population: 40,
            conquest: { turnsLeft: 2, totalTurns: 2, orderBp: 9000 },
            garrison: [{ unit, men }],
          };
          s = { ...s, settlements: { ...s.settlements, bb } };
          const next = play(s);
          n += next.events.filter((e) => e.type === 'Revolt' && e.settlementId === 'bb').length;
          s = next.state;
        }
      }
      return n;
    };
    expect(revolts(41)).toBe(0);
    expect(revolts(40)).toBeGreaterThan(0);
  });

  it('keeps invariants for any seed over 20 turns (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        let s = testGame(world, seed);
        for (let i = 0; i < 20; i++) s = play(s).state;
        for (const st of Object.values(s.settlements)) {
          expect(st.population).toBeGreaterThan(0);
          expect(Number.isInteger(st.population)).toBe(true);
          expect(Object.values(st.religion).reduce((a, b) => a + b, 0)).toBe(10000);
          expect(st.order).toBeGreaterThanOrEqual(0);
          expect(st.order).toBeLessThanOrEqual(20000);
          expect(typeof st.owner).toBe('string');
        }
        for (const f of Object.values(s.factions)) expect(Number.isInteger(f.treasury)).toBe(true);
        expect(() => hashState(s)).not.toThrow();
      }),
      { numRuns: 25 },
    );
  });
});
