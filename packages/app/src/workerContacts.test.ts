/** Speed pass 4: the list of known realms kept for the screen is always the one the rules give. */
import { describe, expect, it } from 'vitest';
import { contactsOf, newGame, stableIds, type GameState } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { sameReach, shownContacts } from './workerContacts.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
const start = newGame(world, {
  scenarioId: scenario.id,
  seed: 3,
  pacing: 2,
  startYear: 1000,
  winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
  players: [{ id: 'p1', factionId: null }],
  startingTreasury: scenario.startingTreasury,
});
const me = stableIds(start.factions).find((f) => contactsOf(world, start, f).length > 2)!;
const town = stableIds(start.settlements).find((id) => start.settlements[id]!.owner === me)!;
const withTown = (s: GameState, id: string, to: Partial<GameState['settlements'][string]>) => ({
  ...s,
  settlements: { ...s.settlements, [id]: { ...s.settlements[id]!, ...to } },
});
const withRealm = (s: GameState, f: string, to: Partial<GameState['factions'][string]>) => ({
  ...s,
  factions: { ...s.factions, [f]: { ...s.factions[f]!, ...to } },
});

describe('the list of known realms on the screen', () => {
  it('is kept through a tax order, soldiers and coin', () => {
    const first = shownContacts(world, start, me);
    expect(first).toEqual(contactsOf(world, start, me));
    const taxed = withRealm(withTown(start, town, { taxRate: 3, garrison: [] }), me, {
      treasury: 5,
    });
    expect(sameReach(start, taxed)).toBe(true);
    expect(shownContacts(world, taxed, me)).toBe(first);
  });

  it('is made again when an owner, a building, an invention, a faith, a war or a treaty changes', () => {
    const other = contactsOf(world, start, me)[0]!;
    const changes: GameState[] = [
      withTown(start, town, { owner: other }),
      withTown(start, town, { buildings: { ...start.settlements[town]!.buildings, roads: 3 } }),
      withRealm(start, me, { techs: ['ocean_navigation'] }),
      withRealm(start, other, { religion: 'no_such_faith' }),
      { ...start, wars: [...start.wars] },
      { ...start, relations: { ...start.relations } },
      { ...start, players: [...start.players] },
    ];
    for (const s of changes) {
      expect(sameReach(start, s)).toBe(false);
      shownContacts(world, start, me);
      expect(shownContacts(world, s, me)).toEqual(contactsOf(world, s, me));
    }
  });
});
