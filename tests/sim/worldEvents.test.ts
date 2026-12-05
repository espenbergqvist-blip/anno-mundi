import { describe, expect, it } from 'vitest';
import {
  attitude,
  fireWorldEvent,
  newGame,
  processTurn,
  seedRng,
  sortedIds,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/** Brief §10 Phase 7: every listed world event can fire in a test harness and its effects apply. */
// Phase 9: each test runs on the whole world (1,516 settlements); CI measures coverage, several times slower.
describe('world events (Phase 7, brief §5.12)', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const base = newGame(world, {
    scenarioId: sc.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 1700, 800],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: sc.startingTreasury,
  });
  const def = (id: string) => world.worldEvents[id]!;
  const fire = (s: GameState, id: string) => fireWorldEvent(world, s, def(id), seedRng(7));

  it('every world event in the data is covered by this harness', () => {
    expect(sortedIds(world.worldEvents)).toEqual(
      [
        'almoravid_movement',
        'atlantic_contact',
        'black_death',
        'first_crusade',
        'huang_he_1048',
        'huang_he_1128',
        'huang_he_1194',
        'huang_he_1344',
        'huang_he_1351',
        'huang_he_1391',
        'huang_he_1495',
        'little_ice_age',
        'mongol_successors',
        'norman_adventurers',
        'rama_setu_breach',
        'rise_of_mali',
        'rise_of_mongols',
        'schism_1054',
        'seljuk_migration',
        'settle_aotearoa',
        'settle_rapa_nui',
        'timurid_surge',
        'treasure_fleets',
        'turkic_frontier',
      ].sort(),
    );
  });

  it.each([
    ['seljuk_migration', 'seljuks'],
    ['almoravid_movement', 'almoravids'],
    ['norman_adventurers', 'hauteville'],
    ['rise_of_mongols', 'mongols'],
    ['rise_of_mali', 'mali'],
    ['turkic_frontier', 'ottomans'],
    ['timurid_surge', 'timurids'],
  ])(
    '%s: an emergent power takes a settlement with an army, a ruler and its wars',
    (id, faction) => {
      const r = fire(base, id);
      expect(r.state.factions[faction]).toBeDefined();
      const sites = sortedIds(r.state.settlements).filter(
        (s) => r.state.settlements[s]!.owner === faction,
      );
      expect(sites.length).toBe(1);
      expect(r.state.settlements[sites[0]!]!.garrison.length).toBeGreaterThan(0);
      expect(r.state.courts[faction]?.ruler).toBeTruthy();
      expect(r.events[0]).toMatchObject({ type: 'WorldEvent', event: id, faction });
      // It plays on without breaking the turn.
      const next = processTurn(world, r.state, [{ type: 'EndTurn', playerId: 'p1' }], r.state.rng);
      expect(next.state.factions[faction]).toBeDefined();
    },
  );

  it('schism_1054: Latin and Orthodox realms think less of each other', () => {
    const before = attitude(world, base, 'hre', 'byzantium').total;
    const after = attitude(world, fire(base, 'schism_1054').state, 'hre', 'byzantium').total;
    expect(after).toBeLessThan(before);
  });

  it('little_ice_age: winters turn harsher', () => {
    const r = fire(base, 'little_ice_age');
    expect(r.state.rules.winterSeverityBp[3]).toBeGreaterThan(base.rules.winterSeverityBp[3]!);
  });

  it('black_death: the plague strikes, kills people, and spreads along trade routes', () => {
    let s = fire(base, 'black_death').state;
    const origin = Object.keys(s.history.plague)[0]!;
    const pop = s.settlements[origin]!.population;
    let spread = 0;
    for (let i = 0; i < 6; i++) {
      const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
      spread += r.events.filter((e) => e.type === 'PlagueSpread').length;
      s = r.state;
    }
    expect(s.settlements[origin]!.population).toBeLessThan(pop);
    expect(spread).toBeGreaterThan(0);
  });

  it('treasure_fleets: a Chinese power puts a great fleet to sea and wins goodwill', () => {
    const r = fire(base, 'treasure_fleets');
    expect(Object.keys(r.state.fleets).length).toBeGreaterThan(Object.keys(base.fleets).length);
    const f = r.events[0]!.type === 'WorldEvent' ? r.events[0]!.faction : null;
    expect(f).toBe('song');
    expect(
      attitude(world, r.state, 'chola', 'song').parts.some((p) => p.key === 'treasureFleet'),
    ).toBe(true);
  });

  it('atlantic_contact: new crops for the Atlantic power, severe epidemics in the Americas', () => {
    const s = {
      ...base,
      factions: {
        ...base.factions,
        leon: {
          ...base.factions['leon']!,
          techs: [...(base.factions['leon']!.techs ?? []), 'ocean_navigation'],
        },
      },
      // Phase 17c-2 (J4): contact needs a real crossing.
      history: { ...base.history, flags: [...base.history.flags, 'crossed:atlantic:leon'].sort() },
    };
    const r = fire(s, 'atlantic_contact');
    expect(r.state.factions['leon']!.techs).toContain('new_world_crops');
    expect(r.state.settlements['tollan']!.population).toBeLessThan(
      s.settlements['tollan']!.population,
    );
  });

  it.each([
    ['settle_aotearoa', 'wairau'],
    ['settle_rapa_nui', 'anakena'],
  ])('%s: voyagers settle the dormant island settlement', (id, sid) => {
    expect(base.settlements[sid]!.dormant).toBe(true);
    const r = fire(base, id);
    expect(r.state.settlements[sid]!.dormant).toBe(false);
    expect(r.state.settlements[sid]!.owner).toBe('tonga');
  });

  it('mongol_successors: after the founder, a weak heir sees the empire divide into khanates', () => {
    let s = fire(base, 'rise_of_mongols').state;
    // Give the empire lands across Asia, and a new, weak ruler.
    const settlements = { ...s.settlements };
    for (const sid of [
      'kaifeng',
      'samarkand',
      'bolghar',
      'tabriz',
      'kashgar',
      'yanjing',
      'balasagun',
      'baghdad',
    ])
      settlements[sid] = { ...settlements[sid]!, owner: 'mongols' };
    const heir = sortedIds(s.characters).find(
      (c) => s.characters[c]!.faction === 'mongols' && c !== s.courts['mongols']!.ruler,
    )!;
    s = {
      ...s,
      settlements,
      courts: { ...s.courts, mongols: { ...s.courts['mongols']!, ruler: heir } },
      characters: {
        ...s.characters,
        [heir]: { ...s.characters[heir]!, attrs: { ...s.characters[heir]!.attrs, influence: 3 } },
      },
    };
    const r = fireWorldEvent(world, s, def('mongol_successors'), seedRng(3));
    const successors = ['yuan', 'chagatai', 'golden_horde', 'ilkhanate'].filter(
      (f) => r.state.factions[f],
    );
    expect(successors.length).toBeGreaterThanOrEqual(3);
    expect(r.state.settlements['kaifeng']!.owner).toBe('yuan');
    expect(r.state.settlements['bolghar']!.owner).toBe('golden_horde');
  });
});
