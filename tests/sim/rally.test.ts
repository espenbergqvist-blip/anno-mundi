import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  findPath,
  isSea,
  makeSave,
  newGame,
  processTurn,
  readSave,
  seedRng,
  sortedIds,
  validateCommand,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Owner request (Phase 17c-3): "premove armies that you're still training, so that all soldiers
 * that come out of a settlement go to the same place". A town's rally point sends its newly
 * trained land troops marching there.
 */
describe('rally points', { timeout: 120_000 }, () => {
  const { world, data } = loadWorld('regional_slice');
  const map = world.map!;
  const sc = data.scenarios.find((s) => s.id === 'regional_slice')!;
  const base = newGame(world, {
    scenarioId: sc.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 1700, 800],
    players: [{ id: 'p1', factionId: 'byzantium' }],
    startingTreasury: sc.startingTreasury,
  });
  const home = 'constantinople';
  const homeTile = world.settlementTile[home]!;
  // A land tile some days' march away that Constantinople's troops can reach: another Byzantine town.
  const goalTown = sortedIds(base.settlements)
    .filter((sid) => sid !== home && base.settlements[sid]!.owner === 'byzantium')
    .map((sid) => ({
      sid,
      p: findPath(world, base, 'byzantium', homeTile, world.settlementTile[sid]!),
    }))
    .filter((x) => x.p && x.p.tiles.length > 6)
    .sort((a, b) => a.p!.tiles.length - b.p!.tiles.length)[0]!;
  const goal = world.settlementTile[goalTown.sid]!;
  const unit =
    base.settlements[home]!.garrison[0]?.unit ??
    sortedIds(world.units).find((u) => !world.units[u]!.tags.includes('naval'))!;

  /** Constantinople with `n` land units finishing this turn, no army in the town. */
  const training = (s: GameState, n: number): GameState => {
    const armies = { ...s.armies };
    for (const aid of sortedIds(armies)) if (armies[aid]!.tile === homeTile) delete armies[aid];
    return {
      ...s,
      armies,
      settlements: {
        ...s.settlements,
        [home]: {
          ...s.settlements[home]!,
          siege: null,
          recruitQueue: Array.from({ length: n }, () => ({ unit, turnsLeft: 1, cost: 0 })),
        },
      },
    };
  };
  const set = (s: GameState, tile: number | null, factionId = 'byzantium') =>
    applyCommand(world, s, { type: 'SetRally', factionId, settlementId: home, tile });
  const endTurn = (s: GameState) =>
    processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], seedRng(7));
  const newArmies = (before: GameState, after: GameState) =>
    sortedIds(after.armies).filter(
      (a) => !before.armies[a] && after.armies[a]!.owner === 'byzantium',
    );

  it('is set on land of an own town only', () => {
    const sea = map.terrain.findIndex((_, t) => isSea(world, t));
    const check = (tile: number | null, factionId = 'byzantium') =>
      validateCommand(world, base, { type: 'SetRally', factionId, settlementId: home, tile });
    expect(check(goal)).toBeNull();
    expect(check(null)).toBeNull();
    expect(check(sea)).not.toBeNull();
    expect(check(homeTile)).not.toBeNull();
    expect(check(goal, 'fatimids')).not.toBeNull();
    expect(set(base, goal).settlements[home]!.rally).toEqual({ tile: goal, owner: 'byzantium' });
    expect(set(set(base, goal), null).settlements[home]!.rally).toBeUndefined();
  });

  it('sends the troops trained in one turn off together, along the road to the rally point', () => {
    const s = training(set(base, goal), 2);
    const r = endTurn(s);
    const made = newArmies(s, r.state);
    expect(made).toHaveLength(1);
    const a = r.state.armies[made[0]!]!;
    expect(a.units.map((u) => u.unit)).toEqual([unit, unit]);
    // Already on the way this turn, with the rest of the road as its standing order.
    expect(a.tile).not.toBe(homeTile);
    expect(a.plan?.[a.plan.length - 1]).toBe(goal);
    expect(r.state.settlements[home]!.garrison).toEqual(s.settlements[home]!.garrison);
    const recruited = r.events.filter((e) => e.type === 'UnitRecruited' && e.settlementId === home);
    expect(recruited.map((e) => (e as { rally?: string }).rally)).toEqual(['marching', 'marching']);
    // Next turns it arrives, and as the rally point is an own town, joins its garrison.
    const before = s.settlements[goalTown.sid]!.garrison.length;
    let st = r.state;
    for (let i = 0; i < 12 && st.armies[made[0]!]; i++) st = endTurn(st).state;
    expect(st.armies[made[0]!]).toBeUndefined();
    expect(st.settlements[goalTown.sid]!.garrison.length).toBe(before + 2);
  });

  it('keeps the troops in the garrison without a rally point, or with one set by a former owner', () => {
    for (const s of [training(base, 1), training(set(base, goal), 1)]) {
      const withOld =
        s.settlements[home]!.rally === undefined
          ? s
          : {
              ...s,
              settlements: {
                ...s.settlements,
                [home]: { ...s.settlements[home]!, rally: { tile: goal, owner: 'fatimids' } },
              },
            };
      const r = endTurn(withOld);
      expect(newArmies(withOld, r.state)).toEqual([]);
      expect(r.state.settlements[home]!.garrison).toHaveLength(
        withOld.settlements[home]!.garrison.length + 1,
      );
    }
  });

  it('keeps the troops home when another army stands in the town', () => {
    const s0 = training(set(base, goal), 1);
    const army = {
      ...Object.values(base.armies).find((a) => a.owner === 'byzantium')!,
      id: 'army_parked',
      tile: homeTile,
    };
    delete army.plan;
    const s = { ...s0, armies: { ...s0.armies, army_parked: army } };
    const r = endTurn(s);
    expect(r.state.armies['army_parked']!.units).toHaveLength(army.units.length);
    expect(r.state.settlements[home]!.garrison).toHaveLength(
      s.settlements[home]!.garrison.length + 1,
    );
    const e = r.events.find((x) => x.type === 'UnitRecruited' && x.settlementId === home);
    expect((e as { rally?: string }).rally).toBe('stayed');
  });

  it('takes troops ordered into an own town into its garrison when they arrive', () => {
    const s0 = training(base, 0);
    const army = {
      ...Object.values(base.armies).find((a) => a.owner === 'byzantium')!,
      id: 'army_home',
      tile: homeTile,
    };
    delete army.plan;
    const s = { ...s0, armies: { ...s0.armies, army_home: army } };
    const path = findPath(world, s, 'byzantium', homeTile, goal)!.tiles;
    const order = { type: 'MoveArmy' as const, factionId: 'byzantium', armyId: 'army_home', path };
    expect(validateCommand(world, s, { ...order, garrison: true })).toBeNull();
    expect(
      validateCommand(world, s, { ...order, path: path.slice(0, -1), garrison: true }),
    ).not.toBeNull();
    // Without the wish it ends up standing in the town; with it, it joins the garrison.
    let plain = applyCommand(world, s, order);
    for (let i = 0; i < 12 && plain.armies['army_home']?.plan; i++) plain = endTurn(plain).state;
    expect(plain.armies['army_home']?.tile).toBe(goal);
    let st = applyCommand(world, s, { ...order, garrison: true });
    expect(st.armies['army_home']?.garrisonAt).toBe(goalTown.sid);
    for (let i = 0; i < 12 && st.armies['army_home']; i++) st = endTurn(st).state;
    expect(st.armies['army_home']).toBeUndefined();
    expect(st.settlements[goalTown.sid]!.garrison.length).toBe(
      s.settlements[goalTown.sid]!.garrison.length + army.units.length,
    );
  });

  it('is kept in the save', () => {
    const s = set(base, goal);
    const back = readSave(JSON.parse(JSON.stringify(makeSave(s, [], 'test'))));
    expect(back.ok && back.save.state.settlements[home]!.rally).toEqual({
      tile: goal,
      owner: 'byzantium',
    });
  });
});
