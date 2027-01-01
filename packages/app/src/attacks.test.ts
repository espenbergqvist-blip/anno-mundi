import { describe, expect, it } from 'vitest';
import type { BattleRecord } from '@anno/sim';
import {
  attacksOn,
  fallenRealms,
  militaryLines,
  noteLosses,
  warsOn,
  type LastLosses,
} from './military.ts';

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
  it('tells the player whose army stood with the defender of a town (owner request, January 2027)', () => {
    const joined = [{ armyId: 'j1', owner: 'georgia', side: 'defender' as const }];
    const held = battle({ kind: 'assault', settlement: 'thessaloniki', outcome: 'held', joined });
    const [a] = attacksOn([held], 'georgia');
    expect(a!.won).toBe(true);
    expect(a!.title).toMatch(/ attacked .*, where your army stood$/);
    expect(a!.outcome).toMatch(/^You held beside /);
    expect(a!.report).toMatchObject({ full: true, mineWon: true });
    const fell = { ...held, winner: 'attacker' as const, outcome: 'captured-settlement' as const };
    expect(attacksOn([fell], 'georgia')[0]!.outcome).toMatch(/has fallen\.$/);
    // An army that came up on the attackers' side was not attacked.
    const other = battle({ joined: [{ ...joined[0]!, side: 'attacker' }] });
    expect(attacksOn([other], 'georgia')).toEqual([]);
    const line = militaryLines([other], 'georgia', [])[0]!;
    expect(line.mine).toBe(true);
    expect(line.realms).toEqual(['bulgaria', 'byzantium', 'georgia']);
  });
  it('says that the siege goes on when the besieged sallied in vain', () => {
    const e = battle({ kind: 'sally', settlement: 'thessaloniki', outcome: 'held' });
    expect(attacksOn([e], 'byzantium')[0]!.outcome).toMatch(
      /^You held\. The siege of .* goes on\.$/,
    );
  });
  it('ignores battles the player started and other realms’ battles', () => {
    expect(
      attacksOn([battle({ attacker: 'byzantium', defender: 'bulgaria' })], 'byzantium'),
    ).toEqual([]);
    expect(attacksOn([battle({ defender: 'fatimids' })], 'byzantium')).toEqual([]);
    expect(attacksOn([battle({})], null)).toEqual([]);
  });
});

describe('declarations of war on the player (owner request)', () => {
  it('names the realm that declared and the player’s allies who join', () => {
    const w = warsOn(
      [
        { type: 'WarDeclared', by: 'bulgaria', target: 'byzantium' },
        { type: 'AllyJoined', ally: 'georgia', with: 'byzantium', against: 'bulgaria' },
      ],
      'byzantium',
    );
    expect(w).toHaveLength(1);
    expect(w[0]!.by).toBe('bulgaria');
    expect(w[0]!.title).toMatch(/declared war on you$/);
    expect(w[0]!.lines.join(' ')).toMatch(/Fighting at your side: /);
    expect(w[0]!.at).not.toBeNull();
  });
  it('shows the friends of a realm the player attacked who join against the player', () => {
    const w = warsOn(
      [
        { type: 'WarDeclared', by: 'byzantium', target: 'bulgaria' },
        { type: 'AllyJoined', ally: 'pechenegs', with: 'bulgaria', against: 'byzantium' },
      ],
      'byzantium',
    );
    // Phase 17a (M2): one card for the player's own declaration, naming the friends on each side.
    expect(w.map((x) => x.by)).toEqual(['bulgaria']);
    expect(w[0]!.title).toMatch(/^You have declared war on /);
    expect(w[0]!.lines.join(' ')).toMatch(/Fighting at their side: /);
  });
  it('gives the player’s own declaration a card even when nobody joins (Phase 17a, M2)', () => {
    const w = warsOn([{ type: 'WarDeclared', by: 'byzantium', target: 'bulgaria' }], 'byzantium');
    expect(w).toHaveLength(1);
    expect(w[0]!.lines.join(' ')).toMatch(/No other realm has joined/);
    expect(w[0]!.at).not.toBeNull();
  });
  it('ignores wars between other realms', () => {
    expect(
      warsOn([{ type: 'WarDeclared', by: 'fatimids', target: 'zirids' }], 'byzantium'),
    ).toEqual([]);
    expect(warsOn([{ type: 'WarDeclared', by: 'bulgaria', target: 'byzantium' }], null)).toEqual(
      [],
    );
  });
});

describe('fallen realms (Phase 17a, M8)', () => {
  it('names who took the last town, and the place to show', () => {
    const losses: LastLosses = {};
    const events = [
      {
        type: 'SettlementCaptured' as const,
        settlementId: 'preslav',
        from: 'bulgaria',
        to: 'byzantium',
        sacked: false,
        coin: 0,
      },
      { type: 'FactionDestroyed' as const, faction: 'bulgaria', reason: 'landless' as const },
    ];
    noteLosses(losses, events);
    const f = fallenRealms(events, 'byzantium', losses, []);
    expect(f).toHaveLength(1);
    expect(f[0]!.by).toBe('byzantium');
    expect(f[0]!.text).toMatch(/You took its last town/);
    expect(f[0]!.met).toBe(true);
    expect(f[0]!.at).not.toBeNull();
  });
  it('a realm never met, fallen to another, is a quiet notice', () => {
    const losses: LastLosses = { zirids: { by: 'fatimids', settlement: 'kairouan' } };
    const f = fallenRealms(
      [{ type: 'FactionDestroyed', faction: 'zirids', reason: 'landless' }],
      'byzantium',
      losses,
      [],
    );
    expect(f[0]!.met).toBe(false);
    expect(f[0]!.text).toMatch(/Fatimid|took its last town/);
  });
  it('a ruling line that died out has no conqueror, and the player’s own end is not shown', () => {
    const f = fallenRealms(
      [
        { type: 'FactionDestroyed', faction: 'georgia' },
        { type: 'FactionDestroyed', faction: 'byzantium', reason: 'landless' },
      ],
      'byzantium',
      {},
      ['georgia'],
    );
    expect(f.map((x) => x.faction)).toEqual(['georgia']);
    expect(f[0]!.by).toBeNull();
    expect(f[0]!.text).toMatch(/ruling line has died out/);
  });
});
