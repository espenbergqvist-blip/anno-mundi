import { describe, expect, it } from 'vitest';
import type { Command } from '../commands.ts';
import { buildWorld } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { acceptsPeace, isLosing, recordWar, startWar, yearsAtWar } from './war.ts';

const world = testWorld();
const end: Command = { type: 'EndTurn', playerId: 'p1' };

describe('war and peace (light, until Phase 5)', () => {
  it('declaring war starts a record and an event', () => {
    const r = applyCommands(world, testGame(world, 1, null), [
      { type: 'DeclareWar', factionId: 'alpha', target: 'beta' },
    ]);
    expect(r.state.wars).toEqual(['alpha|beta']);
    expect(r.state.warInfo['alpha|beta']).toMatchObject({ sinceTurn: 0 });
    expect(r.events).toContainEqual({ type: 'WarDeclared', by: 'alpha', target: 'beta' });
  });

  it('peace is refused before the minimum years, accepted once the receiver is losing or weary', () => {
    let s: GameState = startWar(testGame(world, 1, null), 'alpha', 'beta');
    expect(acceptsPeace(world.war, s, 'beta', 'alpha')).toBe(false);
    s = { ...s, meta: { ...s.meta, turn: 4 } }; // 2 years at 2 turns per year
    expect(yearsAtWar(s, 'alpha', 'beta')).toBe(2);
    expect(acceptsPeace(world.war, s, 'beta', 'alpha')).toBe(false);
    const losing = recordWar(s, 'alpha', 'beta', 100, 900, null);
    expect(isLosing(world.war, losing, 'beta', 'alpha')).toBe(true);
    expect(acceptsPeace(world.war, losing, 'beta', 'alpha')).toBe(true);
    const weary = { ...s, meta: { ...s.meta, turn: 16 } };
    expect(acceptsPeace(world.war, weary, 'alpha', 'beta')).toBe(true);
    const lostTown = recordWar(s, 'alpha', 'beta', 0, 0, 'beta');
    expect(isLosing(world.war, lostTown, 'beta', 'alpha')).toBe(true);
  });

  it('ProposePeace ends the war when accepted and reports a refusal otherwise; human factions are never asked', () => {
    let s: GameState = startWar(testGame(world, 1, null), 'alpha', 'beta');
    const refused = applyCommands(world, s, [
      { type: 'ProposePeace', factionId: 'alpha', target: 'beta' },
    ]);
    expect(refused.events).toContainEqual({ type: 'PeaceRefused', by: 'beta', target: 'alpha' });
    s = { ...s, meta: { ...s.meta, turn: 16 } };
    const made = applyCommands(world, s, [
      { type: 'ProposePeace', factionId: 'alpha', target: 'beta' },
    ]);
    expect(made.state.wars).toEqual([]);
    expect(made.events).toContainEqual({ type: 'PeaceMade', a: 'alpha', b: 'beta' });
    const human = { ...s, players: [{ id: 'p1', factionId: 'beta' }] };
    expect(acceptsPeace(world.war, human, 'beta', 'alpha')).toBe(false);
  });
});

describe('Independent bands (brief §5.5)', () => {
  it('appear next to a restless settlement, at most one per region', () => {
    const w = buildWorld({
      ...rebuildInput(),
      independent: { spawnChanceBp: 10000, maxPerRegion: 1 },
    });
    let s = testGame(w, 1, null);
    // Make bb restless: held by beta (other faith and culture, far from its capital), Very High tax, no garrison.
    s = {
      ...s,
      settlements: {
        ...s.settlements,
        bb: { ...s.settlements['bb']!, owner: 'beta', taxRate: 3, garrison: [], buildings: {} },
      },
    };
    const first = processTurn(w, s, [end], s.rng);
    expect(first.events.some((e) => e.type === 'IndependentBand' && e.settlementId === 'bb')).toBe(
      true,
    );
    const second = processTurn(w, first.state, [end], first.state.rng);
    const perRegion = new Map<number, number>();
    for (const a of Object.values(second.state.armies)) {
      if (a.owner !== 'independent') continue;
      const region = w.map!.region[a.tile]!;
      perRegion.set(region, (perRegion.get(region) ?? 0) + 1);
    }
    for (const n of perRegion.values()) expect(n).toBeLessThanOrEqual(1);
  });
});

/** The fixture world's inputs, rebuilt so a test can change one rule. */
function rebuildInput() {
  return {
    rules: world.rules,
    settlements: Object.values(world.settlements),
    buildings: Object.values(world.buildings),
    units: Object.values(world.units),
    resources: Object.values(world.resources),
    cultures: Object.values(world.cultures),
    factions: Object.values(world.factions),
    activeSettlements: world.settlementIds,
    adjacency: [
      ['aa', 'bb'],
      ['bb', 'cc'],
      ['cc', 'dd'],
    ] as [string, string][],
    seaLanes: [['aa', 'dd', 120]] as [string, string, number][],
    map: world.map,
    settlementTiles: { aa: [100, 200], bb: [110, 200], cc: [120, 200], dd: [130, 200] } as Record<
      string,
      [number, number]
    >,
    army: world.army,
    battle: world.battle,
    siege: world.siege,
    war: world.war,
  };
}
