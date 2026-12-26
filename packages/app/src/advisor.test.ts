import { describe, expect, it } from 'vitest';
import { newGame, settlementsOf } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { advisorFacts, advisorHints, pickCounsellor, type AdvisorFacts } from './advisor.ts';

const calm: AdvisorFacts = {
  treasury: 5000,
  income: 1000,
  expenses: 800,
  restless: [],
  threats: [],
  idle: [],
  crises: [],
  nearAmbitions: [],
  hasHeir: true,
  towns: 3,
  usesPolicies: false,
  faith: [],
};

describe('advisor hints (Phase 15b)', () => {
  it('a calm realm gets no hints', () => {
    expect(advisorHints(calm)).toEqual([]);
  });

  it('money trouble: debt, or an empty treasury ahead', () => {
    expect(advisorHints({ ...calm, treasury: -300 })[0]).toMatchObject({
      id: 'debt',
      params: { coin: 300 },
    });
    expect(advisorHints({ ...calm, treasury: 1000, expenses: 1500 })[0]).toMatchObject({
      id: 'broke',
      params: { turns: 2 },
    });
    // A loss with a deep treasury is not yet worth a word.
    expect(advisorHints({ ...calm, treasury: 50_000, expenses: 1500 })).toEqual([]);
  });

  it('most urgent first: threats before riots before idle towns', () => {
    const h = advisorHints({
      ...calm,
      idle: [{ id: 'b', name: 'B' }],
      restless: [
        { id: 'r', name: 'R', rioting: true },
        { id: 'u', name: 'U', rioting: false },
      ],
      threats: [{ town: 'T', townId: 't', owner: 'Rivals' }],
      hasHeir: false,
      towns: 9,
    });
    expect(h.map((x) => x.id)).toEqual([
      'threat:t:Rivals',
      'riot:r',
      'restless:u',
      'heir',
      'idle:b',
      'policies',
    ]);
    expect(h[0]!.settlement).toBe('t');
  });

  it('a hint keeps its id while its situation lasts, and changes when it changes', () => {
    const a = advisorHints({ ...calm, idle: [{ id: 'b', name: 'B' }] })[0]!.id;
    const b = advisorHints({ ...calm, idle: [{ id: 'b', name: 'B' }] })[0]!.id;
    const c = advisorHints({
      ...calm,
      idle: [
        { id: 'b', name: 'B' },
        { id: 'c', name: 'C' },
      ],
    })[0]!.id;
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });

  it('long lists are shortened', () => {
    const idle = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: id.toUpperCase() }));
    expect(advisorHints({ ...calm, idle })[0]!.params['towns']).toBe('A, B, C +2');
  });
});

describe('the counsellor and the facts of a real game', () => {
  const { world, data } = loadWorld('regional_slice');
  const sc = data.scenarios.find((x) => x.id === 'regional_slice')!;
  const s = newGame(world, {
    scenarioId: sc.id,
    seed: 3,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 2000, 500],
    players: [{ id: 'p1', factionId: 'byzantium' }],
    startingTreasury: sc.startingTreasury,
  });

  it('the counsellor is an adult of the court, not the ruler', () => {
    const id = pickCounsellor(world, s, 'byzantium');
    expect(id).not.toBeNull();
    expect(id).not.toBe(s.courts['byzantium']!.ruler);
    expect(s.characters[id!]!.faction).toBe('byzantium');
  });

  it('gathers the realm’s facts', () => {
    const f = advisorFacts(world, s, 'byzantium')!;
    expect(f.towns).toBe(settlementsOf(s.settlements, 'byzantium').length);
    expect(f.usesPolicies).toBe(false);
    // At the start nothing is being built, and the treasury can pay for something.
    expect(f.idle.length).toBeGreaterThan(0);
    expect(advisorFacts(world, s, 'nobody')).toBeNull();
  });
});
