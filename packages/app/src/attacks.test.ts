import { describe, expect, it } from 'vitest';
import type { BattleRecord } from '@anno/sim';
import { attacksOn } from './military.ts';

const battle = (over: Partial<BattleRecord>): BattleRecord => ({
  type: 'Battle',
  tile: 1000,
  attacker: 'bulgaria',
  defender: 'byzantium',
  attackerArmy: 'a1',
  defenderArmy: 'a2',
  settlement: null,
  kind: 'field',
  winner: 'defender',
  decisive: false,
  rounds: 3,
  attackerUnits: [{ unit: 'x', men: 1000, lost: 340 }],
  defenderUnits: [
    { unit: 'y', men: 500, lost: 70 },
    { unit: 'z', men: 300, lost: 50 },
  ],
  strength: [],
  events: [],
  outcome: 'retreat',
  ...over,
});

describe('attacks on the player (owner request)', () => {
  it('reports battles the player defended, with the outcome and both sides’ losses', () => {
    const [a] = attacksOn([battle({})], 'byzantium');
    expect(a!.won).toBe(true);
    expect(a!.outcome).toBe('You held. The attackers fell back.');
    expect(a!.losses).toBe('You lost 120 of 800 men; they lost 340 of 1,000.');
    expect(a!.report).toBeTruthy();
  });
  it('names a fallen town or a siege when the player lost', () => {
    const fell = attacksOn(
      [battle({ winner: 'attacker', outcome: 'captured-settlement', settlement: 'thessaloniki' })],
      'byzantium',
    );
    expect(fell[0]!.won).toBe(false);
    expect(fell[0]!.outcome).toMatch(/has fallen\.$/);
    expect(fell[0]!.settlement).toBe('thessaloniki');
    const siege = attacksOn(
      [battle({ winner: 'attacker', outcome: 'siege-begun', settlement: 'thessaloniki' })],
      'byzantium',
    );
    expect(siege[0]!.outcome).toMatch(/is now under siege\.$/);
  });
  it('ignores battles the player started and other realms’ battles', () => {
    expect(
      attacksOn([battle({ attacker: 'byzantium', defender: 'bulgaria' })], 'byzantium'),
    ).toEqual([]);
    expect(attacksOn([battle({ defender: 'fatimids' })], 'byzantium')).toEqual([]);
    expect(attacksOn([battle({})], null)).toEqual([]);
  });
});
