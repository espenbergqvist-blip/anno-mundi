import { describe, expect, it } from 'vitest';
import { newGame, sortedIds, type GameEvent, type GameState } from '@anno/sim';
import { buildChronicle } from '@anno/ui';
import { loadWorld } from '../../../tools/lib/world.ts';
import { chronicleStart, chronicleView, GREAT_BATTLE_MEN, recordChronicle } from './chronicle.ts';

/** Phase 13b: what the Chronicle records, from synthetic event lists. */
describe('the Chronicle records', () => {
  const { world, data } = loadWorld('regional_slice');
  const sc = data.scenarios.find((x) => x.id === 'regional_slice')!;
  const s0 = newGame(world, {
    scenarioId: sc.id,
    seed: 3,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 2000, 500],
    players: [{ id: 'p1', factionId: 'byzantium' }],
    startingTreasury: sc.startingTreasury,
  });
  const after: GameState = { ...s0, meta: { ...s0.meta, turn: s0.meta.turn + 1 } };
  const me = 'byzantium';
  const ruler = s0.courts[me]!.ruler!;
  const mine = sortedIds(s0.settlements).filter((id) => s0.settlements[id]!.owner === me);
  const foe = 'fatimids';
  const rec = (events: GameEvent[], b: GameState = s0, a: GameState = after) =>
    recordChronicle(world, b, a, events);

  it('opens the first chapter with the ruler at the start', () => {
    const start = chronicleStart(s0, []);
    expect(start).toEqual([
      {
        turn: s0.meta.turn,
        kind: 'reign',
        realm: me,
        character: ruler,
        name: s0.characters[ruler]!.name,
        a: 'start',
      },
    ]);
    expect(chronicleStart(s0, start)).toEqual([]);
  });

  it('records wars and peace of the realm, but not wars between others', () => {
    const out = rec([
      { type: 'WarDeclared', by: me, target: foe },
      { type: 'WarDeclared', by: 'hre', target: 'france' },
      { type: 'PeaceMade', a: foe, b: me },
    ]);
    expect(out.map((e) => [e.kind, e.realm, e.a, e.b])).toEqual([
      ['war', me, me, foe],
      ['peace', me, foe, me],
    ]);
    expect(out.every((e) => e.turn === after.meta.turn)).toBe(true);
  });

  it("records the ruler's death with its cause, then the succession", () => {
    const heir = 'someone';
    const out = rec([
      { type: 'CharacterDied', characterId: ruler, faction: me, age: 61 },
      {
        type: 'Succession',
        faction: me,
        from: ruler,
        to: heir,
        law: 'primogeniture',
        disputed: false,
      },
    ]);
    expect(out[0]).toMatchObject({ kind: 'rulerDied', character: ruler, n: 61, a: 'natural' });
    expect(out[0]!.name).toBe(s0.characters[ruler]!.name);
    expect(out[1]).toMatchObject({ kind: 'reign', character: heir, a: 'primogeniture' });
    const murdered = rec([
      {
        type: 'AgentResult',
        agentId: 'agent_1',
        owner: foe,
        action: 'assassinate',
        targetId: ruler,
        targetOwner: me,
        success: true,
        agentLost: false,
        chance: 50,
      },
      { type: 'CharacterDied', characterId: ruler, faction: me, age: 40 },
    ]);
    expect(murdered[0]).toMatchObject({ kind: 'rulerDied', a: 'assassinated' });
  });

  it('records towns won and lost, great battles only, and great cities taken by others', () => {
    const town = mine[0]!;
    const battle = (men: number): GameEvent => ({
      type: 'Battle',
      tile: 0,
      attacker: foe,
      defender: me,
      attackerArmy: null,
      defenderArmy: null,
      settlement: null,
      kind: 'field',
      winner: 'defender',
      decisive: false,
      rounds: 3,
      attackerUnits: [{ unit: 'x', men, lost: 10 }],
      defenderUnits: [{ unit: 'y', men, lost: 10 }],
      strength: [],
      events: [],
      outcome: 'retreat',
    });
    const out = rec([
      { type: 'SettlementCaptured', settlementId: town, from: me, to: foe, sacked: true, coin: 0 },
      battle(100),
      battle(GREAT_BATTLE_MEN),
      {
        type: 'SettlementCaptured',
        settlementId: 'cairo',
        from: foe,
        to: 'zirids',
        sacked: false,
        coin: 0,
      },
      {
        type: 'SettlementCaptured',
        settlementId: 'nowhere_town',
        from: 'hre',
        to: 'france',
        sacked: false,
        coin: 0,
      },
    ]);
    expect(out.map((e) => [e.kind, e.realm ?? 'world', e.settlement ?? e.c])).toEqual([
      ['captured', me, town],
      ['battle', me, me],
      ['captured', 'world', 'cairo'],
    ]);
    expect(out[0]!.n).toBe(1);
  });

  it('records world events once, plague by realm, and landmarks', () => {
    const out = rec([
      { type: 'WorldEvent', event: 'schism_1054', faction: null, settlement: null },
      { type: 'WorldEvent', event: 'schism_1054', faction: null, settlement: null },
      { type: 'PlagueSpread', settlementId: mine[0]!, owner: me },
      { type: 'PlagueSpread', settlementId: mine[1]!, owner: me },
      { type: 'PlagueSpread', settlementId: 'cairo', owner: foe },
      {
        type: 'BuildingCompleted',
        settlementId: mine[0]!,
        owner: me,
        chain: 'landmark_byzantium',
        level: 1,
      },
      { type: 'BuildingCompleted', settlementId: mine[0]!, owner: me, chain: 'farms', level: 2 },
    ]);
    expect(out.map((e) => [e.kind, e.realm ?? 'world', e.a ?? e.n])).toEqual([
      ['world', 'world', 'schism_1054'],
      ['building', me, 'landmark_byzantium'],
      ['plague', me, 2],
    ]);
  });

  it('notices a new heir and goals passed by comparing the states', () => {
    const heir = sortedIds(s0.characters).find(
      (id) => s0.characters[id]!.faction === me && id !== ruler && id !== s0.courts[me]!.heir,
    )!;
    const a2: GameState = { ...after, courts: { ...after.courts, [me]: { ruler, heir } } };
    expect(rec([], s0, a2)).toEqual([
      {
        turn: after.meta.turn,
        kind: 'heir',
        realm: me,
        character: heir,
        name: s0.characters[heir]!.name,
      },
    ]);
  });

  it('gives the window every name it needs, and the same entries give the same text', () => {
    const entries = [
      ...chronicleStart(s0, []),
      ...rec([{ type: 'WarDeclared', by: foe, target: me }]),
    ];
    const v = chronicleView(world, s0, entries, me);
    expect(v.realms[me]).toBe(world.factions[me]!.name);
    expect(v.realms[foe]).toBe(world.factions[foe]!.name);
    expect(v.people[ruler]!.name).toBe(s0.characters[ruler]!.name);
    const ch = buildChronicle(v);
    expect(ch).toHaveLength(1);
    expect(ch[0]!.title).toContain(s0.characters[ruler]!.name);
    expect(ch[0]!.annal[0]!.sentences[0]).toMatch(/Fatimid Caliphate/);
    expect(buildChronicle(chronicleView(world, s0, entries, me))).toEqual(ch);
    // Another realm's Chronicle does not see these entries.
    expect(chronicleView(world, s0, entries, foe).entries).toEqual([]);
  });
});
