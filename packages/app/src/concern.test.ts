import { describe, expect, it } from 'vitest';
import { applyCommands, newGame, settlementsOf, type Command, type GameState } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { concerns } from './concern.ts';

const { world, data } = loadWorld('regional_slice');
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
const ME = 'byzantium';
const THEM = 'fatimids';
const OTHER = 'venice';
const start: GameState = newGame(world, {
  scenarioId: scenario.id,
  seed: 7,
  pacing: 2,
  startYear: 1000,
  winterSeverityBp: [2500, 5000, 1700, 800],
  players: [ME, THEM, OTHER].map((factionId, i) => ({ id: `p${i + 1}`, factionId })),
  startingTreasury: scenario.startingTreasury,
});
const town = (realm: string, s = start) => settlementsOf(s.settlements, realm)[0]!;
/** Whether these orders, given one after the other, concern the player of `me` at the last one. */
function told(cmds: Command[], me: string | null = ME, from = start): boolean {
  let before = from;
  let after = from;
  for (const c of cmds) {
    before = after;
    const r = applyCommands(world, before, [c]);
    expect(r.events.filter((e) => e.type === 'CommandRejected')).toEqual([]);
    after = r.state;
  }
  return concerns(before, after, me);
}
const offer = (from: string, target: string): Command => ({
  type: 'ProposeDeal',
  factionId: from,
  target,
  items: [{ kind: 'payment', from, amount: 5, years: 0 }],
});

describe('whether an order of another player is shown at once (speed pass 5)', () => {
  it('waits for the next refresh when it is the other’s own affair', () => {
    const tax: Command = {
      type: 'SetTaxRate',
      factionId: THEM,
      settlementId: town(THEM),
      rate: 3,
    };
    expect(told([tax])).toBe(false);
    expect(told([tax], THEM)).toBe(true); // (their own towns: they would see it at once)
    expect(told([offer(THEM, OTHER)])).toBe(false);
    expect(told([{ type: 'DeclareWar', factionId: THEM, target: OTHER }])).toBe(false);
    // Someone whose realm has fallen only watches.
    expect(told([tax], null)).toBe(false);
  });

  it('shows an offer, an answer and a declaration of war at once', () => {
    expect(told([offer(THEM, ME)])).toBe(true);
    const made = applyCommands(world, start, [offer(ME, THEM)]).state;
    const answer: Command = {
      type: 'AnswerOffer',
      factionId: THEM,
      offerId: made.offers[0]!.id,
      accept: false,
    };
    expect(told([answer], ME, made)).toBe(true);
    expect(told([answer], OTHER, made)).toBe(false);
    expect(told([{ type: 'DeclareWar', factionId: THEM, target: ME }])).toBe(true);
  });

  it('shows whatever touches the realm, whichever part of the game it is in', () => {
    const mine = town(ME);
    const theirs = town(THEM);
    const army = Object.values(start.armies).find((a) => a.owner === ME)!;
    const ruler = start.courts[ME]!.ruler!;
    const agent = {
      id: 'agent_1',
      owner: ME,
      kind: 'spy' as const,
      name: 'X',
      skill: 1,
      tile: 1,
      movement: 0,
      birthYear: 970,
      lifespan: 60,
    };
    const fleet = { id: 'fleet_1', owner: ME, tile: 1, ships: [], movement: 0, carrying: null };
    const besieged = { ...start.settlements[mine]!, rioting: true };
    const cases: [string, Partial<GameState>, boolean][] = [
      ['a town', { settlements: { ...start.settlements, [mine]: besieged } }, true],
      [
        'a town lost',
        { settlements: { ...start.settlements, [mine]: { ...besieged, owner: THEM } } },
        true,
      ],
      [
        'a town between others',
        { settlements: { ...start.settlements, [theirs]: { ...besieged, owner: OTHER } } },
        false,
      ],
      ['an army struck', { armies: { ...start.armies, [army.id]: { ...army } } }, true],
      [
        'an army gone',
        { armies: Object.fromEntries(Object.entries(start.armies).filter(([k]) => k !== army.id)) },
        true,
      ],
      ['an agent', { agents: { agent_1: agent } }, true],
      ['an agent of others', { agents: { agent_1: { ...agent, owner: THEM } } }, false],
      ['a fleet', { fleets: { fleet_1: fleet } }, true],
      [
        'a person',
        { characters: { ...start.characters, [ruler]: { ...start.characters[ruler]! } } },
        true,
      ],
      ['the treasury', { factions: { ...start.factions, [ME]: { ...start.factions[ME]! } } }, true],
      ['a war with us', { wars: [...start.wars, `${ME}|${OTHER}`] }, true],
      ['a war elsewhere', { wars: [...start.wars, `${THEM}|${OTHER}`] }, false],
      [
        'an event for us',
        {
          story: {
            ...start.story,
            pending: [{ key: 'k', event: 'e', faction: ME, turn: 1, expiresTurn: 3 }],
          },
        },
        true,
      ],
      [
        'an event for others',
        {
          story: {
            ...start.story,
            pending: [{ key: 'k', event: 'e', faction: THEM, turn: 1, expiresTurn: 3 }],
          },
        },
        false,
      ],
      ['a call to a holy war', { sanctionedWars: [...start.sanctionedWars] }, true],
      [
        'faith at home',
        { faith: { ...start.faith, realms: { ...start.faith.realms, [ME]: {} as never } } },
        true,
      ],
      [
        'faith elsewhere',
        { faith: { ...start.faith, realms: { ...start.faith.realms, [THEM]: {} as never } } },
        false,
      ],
    ];
    for (const [what, change, shown] of cases)
      expect([what, concerns(start, { ...start, ...change }, ME)]).toEqual([what, shown]);
    expect(concerns(start, start, ME)).toBe(false);
  });
});
