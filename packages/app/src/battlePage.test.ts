import { describe, expect, it } from 'vitest';
import type { BattleEventKind, BattleRecord } from '@anno/sim';
import { hasKey, t } from '@anno/ui';
import { battleName, battleProse, battleSeed, eventCaption, variants } from './battlePage.ts';
import { battleReport } from './military.ts';

const KINDS: BattleEventKind[] = [
  'wallArchers',
  'volleys',
  'charge',
  'spearsHeld',
  'elephantsScaredHorse',
  'camelsScaredHorse',
  'rodeDown',
  'flanked',
  'wallsHeld',
  'riverHeld',
  'rout',
  'pursuit',
  'stalemate',
];

const battle = (over: Partial<BattleRecord> = {}): BattleRecord => ({
  type: 'Battle',
  tile: 1000,
  attacker: 'bulgaria',
  defender: 'byzantium',
  attackerArmy: 'a1',
  defenderArmy: 'a2',
  settlement: null,
  kind: 'field',
  winner: 'attacker',
  decisive: true,
  rounds: 4,
  attackerUnits: [{ unit: 'x', men: 1200, lost: 300 }],
  defenderUnits: [{ unit: 'y', men: 900, lost: 610 }],
  strength: [
    { attacker: 100, defender: 90 },
    { attacker: 90, defender: 70 },
    { attacker: 82, defender: 50 },
    { attacker: 76, defender: 30 },
    { attacker: 70, defender: 0 },
  ],
  events: [
    { kind: 'charge', side: 'attacker', round: 1 },
    { kind: 'rout', side: 'defender', round: 4 },
    { kind: 'pursuit', side: 'attacker', round: 4 },
  ],
  outcome: 'retreat',
  ...over,
});

const words = (seed: number, over: Partial<Parameters<typeof battleName>[1]> = {}) => ({
  place: 'Serres',
  attacker: 'Bulgaria',
  defender: 'Byzantium',
  nameOf: (id: string) => id,
  terrain: 'plains',
  river: false,
  seed,
  ...over,
});

describe('battle names (Phase 13b)', () => {
  it('are deterministic for the same turn and tile', () => {
    const s = battleSeed(12, 4040);
    expect(battleSeed(12, 4040)).toBe(s);
    expect(battleName(battle(), words(s))).toBe(battleName(battle(), words(s)));
  });
  it('vary among sober patterns across battles', () => {
    const names = new Set<string>();
    for (let turn = 0; turn < 40; turn++)
      names.add(battleName(battle(), words(battleSeed(turn, 777))));
    expect(names.size).toBeGreaterThan(1);
    for (const n of names) expect(n).toContain('Serres');
  });
  it('name fords, walls, sallies, reliefs and the ground', () => {
    const s = battleSeed(3, 5);
    expect(battleName(battle(), words(s, { river: true }))).toMatch(/Ford|River/);
    expect(battleName(battle({ kind: 'assault' }), words(s))).toMatch(
      /Siege-Assault|Storming|Assault/,
    );
    expect(battleName(battle({ kind: 'sally' }), words(s))).toMatch(/Sally|Sortie/);
    expect(battleName(battle({ kind: 'relief' }), words(s))).toMatch(/Relie|Lifting/);
    expect(battleName(battle(), words(s, { terrain: 'hills' }))).toMatch(/Heights|Hills|Slopes/);
    expect(battleName(battle(), words(s, { terrain: 'forest' }))).toMatch(/Woods|Forest/);
  });
  it('every naming family has at least two variants', () => {
    for (const f of [
      'field',
      'ford',
      'hills',
      'mountains',
      'forest',
      'marsh',
      'desert',
      'steppe',
      'cold',
      'assault',
      'assaultHeld',
      'sally',
      'relief',
      'reliefFailed',
    ])
      expect(variants(`bpage.name.${f}`), f).toBeGreaterThanOrEqual(2);
  });
});

describe('battle prose (Phase 13b)', () => {
  it('every event kind has prose and a diagram caption', () => {
    for (const k of KINDS) {
      expect(variants(`bpage.p.ev.${k}`), k).toBeGreaterThanOrEqual(2);
      expect(hasKey(`bpage.ev.${k}`), k).toBe(true);
      expect(eventCaption({ kind: k, side: 'attacker', round: 2 }, 'A', 'B')).not.toContain('{');
    }
    for (const o of ['retreat', 'destroyed', 'captured-settlement', 'held', 'siege-begun'])
      expect(variants(`bpage.p.out.${o}`), o).toBeGreaterThanOrEqual(2);
    for (const k of ['field', 'assault', 'sally', 'relief'])
      expect(variants(`bpage.p.open.${k}`), k).toBeGreaterThanOrEqual(2);
  });
  it('has 3 to 6 sentences with the men and the losses stated plainly', () => {
    const p = battleProse(battle(), words(battleSeed(1, 1)));
    expect(p.length).toBeGreaterThanOrEqual(3);
    expect(p.length).toBeLessThanOrEqual(6);
    const text = p.join(' ');
    expect(text).toContain('1,200');
    expect(text).toContain('610');
    expect(text).not.toMatch(/\{\w+\}/);
  });
  it('names the armies that joined each side, and never says that a beaten sally held the town', () => {
    const sally = battle({
      kind: 'sally',
      winner: 'defender',
      outcome: 'held',
      joined: [
        { armyId: 'j1', owner: 'georgia', side: 'attacker' },
        { armyId: 'j2', owner: 'pechenegs', side: 'defender' },
      ],
    });
    for (let k = 0; k < 20; k++) {
      const text = battleProse(sally, words(k * 7919)).join(' ');
      expect(text).toMatch(/georgia (with|to stand with) Bulgaria, pechenegs with Byzantium/);
      expect(text).toMatch(/The siege of Serres (goes on|continues)\./);
      expect(text).not.toMatch(/in the hands of|defenders of Serres held|\{\w+\}/);
    }
  });
  it('stays within six sentences with joined armies and every event at once', () => {
    const p = battleProse(
      battle({
        events: KINDS.map((kind, i) => ({
          kind,
          side: i % 2 ? 'defender' : 'attacker',
          round: 1 + (i % 4),
        })),
        joined: [
          { armyId: 'j1', owner: 'pechenegs', side: 'attacker' },
          { armyId: 'j2', owner: 'pechenegs', side: 'attacker' },
        ],
      }),
      words(battleSeed(2, 2)),
    );
    expect(p.length).toBeLessThanOrEqual(6);
    expect(p.join(' ')).toContain('pechenegs (2)');
  });
  it('is the same for the same battle and varies across battles', () => {
    const a = battleProse(battle(), words(battleSeed(5, 9))).join(' ');
    expect(battleProse(battle(), words(battleSeed(5, 9))).join(' ')).toBe(a);
    const all = new Set<string>();
    for (let turn = 0; turn < 30; turn++)
      all.add(battleProse(battle(), words(battleSeed(turn, 9))).join(' '));
    expect(all.size).toBeGreaterThan(3);
  });
  it('tells every event kind in the prose when it is the only event', () => {
    for (const kind of KINDS) {
      const p = battleProse(battle({ events: [{ kind, side: 'defender', round: 2 }] }), words(7));
      const params = { side: 'Byzantium', foe: 'Bulgaria', round: 2 };
      const options = Array.from({ length: variants(`bpage.p.ev.${kind}`) }, (_, i) =>
        t(`bpage.p.ev.${kind}.${i}`, params),
      );
      expect(
        p.some((line) => options.includes(line)),
        kind,
      ).toBe(true);
    }
  });
});

describe('the battle page view (Phase 13b)', () => {
  it('carries the record for the diagram, and a name', () => {
    const v = battleReport(battle(), 'bulgaria', 7);
    expect(v.rounds).toBe(4);
    expect(v.events).toHaveLength(3);
    expect(v.events![0]!.caption).toBe('Bulgarian Tsardom charges');
    expect(v.strength).toHaveLength(5);
    expect(v.attackerArmy).toBe('a1');
    expect(v.title.length).toBeGreaterThan(5);
    expect(v.mineWon).toBe(true);
    expect(battleReport(battle(), 'bulgaria', 7)).toEqual(v);
  });
  it('gives the full page only to the player’s own battles (owner decision)', () => {
    expect(battleReport(battle(), 'bulgaria').full).toBe(true);
    expect(battleReport(battle(), 'byzantium').full).toBe(true);
    expect(battleReport(battle(), 'fatimids').full).toBe(false);
    expect(battleReport(battle(), null).full).toBe(false);
    const joined = battle({ joined: [{ armyId: 'j', owner: 'fatimids', side: 'attacker' }] });
    expect(battleReport(joined, 'fatimids').full).toBe(true);
  });
});
