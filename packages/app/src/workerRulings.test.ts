import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommands,
  beginMovement,
  declareSanctionedWar,
  faithOf,
  newGame,
  religionOf,
  settlementsOf,
  sortedIds,
  validateCommand,
  type GameState,
} from '@anno/sim';
import { hasKey, t, type RulingSectionView } from '@anno/ui';
import { loadWorld } from '../../../tools/lib/world.ts';
import { faithCardCommand, rulingCommand } from './faithCards.ts';
import { faithStoriesView, religionView } from './workerFaith.ts';
import { faithLegacy, rulingSections } from './workerRulings.ts';

/** Phase 18d: what the Religion window and its cards say and send. */
describe('rulings in the Religion window', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((x) => x.id === 'world_1000')!;
  let base: GameState;
  beforeAll(() => {
    base = newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [
        { id: 'p1', factionId: 'france' },
        { id: 'p2', factionId: 'cordoba' },
      ],
      startingTreasury: sc.startingTreasury,
    });
  });
  const section = (s: GameState, me: string, id: RulingSectionView['id']) =>
    rulingSections(world, s, me).find((x) => x.id === id)!.rows;

  /** Every text has its key and every place in it is filled. */
  const wordsHold = (s: GameState, me: string) => {
    const say = (key: string, params?: Record<string, string | number>) => {
      expect(hasKey(key), key).toBe(true);
      expect(t(key, params), key).not.toMatch(/\{\w+\}|undefined|NaN/);
    };
    for (const x of rulingSections(world, s, me)) {
      say(`rulings.${x.id}`);
      say(`rulings.${x.id}.text`);
      for (const r of x.rows) {
        say(r.title.key, r.title.params);
        for (const l of r.lines) say(l.key, l.params);
        for (const c of r.choices) {
          say(c.label.key, c.label.params);
          if (c.hint) say(c.hint.key, c.hint.params);
        }
      }
    }
    for (const card of faithStoriesView(world, s, me)) {
      if (card.title.startsWith('@')) say(card.title.slice(1), card.params);
      if (card.text.startsWith('@')) say(card.text.slice(1), card.params);
      if (card.note) say(card.note.key, card.note.params);
      for (const c of card.choices) {
        if (c.label.startsWith('@')) say(c.label.slice(1), card.params);
        for (const e of c.effects) say(e.key, e.params);
      }
    }
  };
  const called = (call: string | null = null) =>
    declareSanctionedWar(
      world,
      base,
      'papacy_office',
      'latin_christianity',
      call ? 'jerusalem' : 'zaragoza',
      undefined,
      call,
    ).state;

  it('says everything in words, for every realm at the start', () => {
    for (const f of sortedIds(base.factions).filter(
      (x, i) => i % 6 === 0 && settlementsOf(base.settlements, x).length > 0,
    ))
      wordsHold(base, f);
    expect(religionView(world, base, 'france')!.rulings.length).toBe(6);
  });

  it('a call is a card for realms of the faith only, and its buttons are lawful orders', () => {
    const s = called();
    wordsHold(s, 'france');
    const card = faithStoriesView(world, s, 'france').find((c) => c.key.startsWith('faith:call:'))!;
    expect(card.weight).toBe('mine');
    expect(card.choices.map((c) => c.id)).toEqual(['join', 'pay', 'promise', 'refuse']);
    for (const c of card.choices) {
      const cmd = faithCardCommand(card.key, c.id, 'france')!;
      expect(validateCommand(world, s, cmd) === null, c.id).toBe(!c.disabled);
    }
    const answered = applyCommands(world, s, [faithCardCommand(card.key, 'refuse', 'france')!]);
    expect(faithStoriesView(world, answered.state, 'france').some((c) => c.key === card.key)).toBe(
      false,
    );
    wordsHold(answered.state, 'france');
    expect(faithStoriesView(world, s, 'chola').some((c) => c.key.startsWith('faith:call:'))).toBe(
      false,
    );
    wordsHold(called('crusade_first'), 'france');
  });

  it('the realm it is aimed at sees its own card, never the attackers’ answers to give', () => {
    const s = called();
    const target = s.sanctionedWars[0]!.targetOwner;
    wordsHold(s, target);
    const card = faithStoriesView(world, s, target).find((c) => c.key.startsWith('faith:defend:'))!;
    expect(card.choices.some((c) => c.id === 'fortify')).toBe(true);
    expect(card.choices.some((c) => c.id === 'join')).toBe(false);
    const row = section(s, target, 'wars').find((r) => r.id === s.sanctionedWars[0]!.id)!;
    expect(row.choices.every((c) => c.ruling === 'defend')).toBe(true);
  });

  it('the victor is asked what becomes of the town', () => {
    const s0 = called('crusade_first');
    const s: GameState = {
      ...s0,
      settlements: {
        ...s0.settlements,
        jerusalem: { ...s0.settlements['jerusalem']!, owner: 'france' },
      },
      sanctionedWars: s0.sanctionedWars.map((w) => ({
        ...w,
        spoils: { winner: 'france', formerOwner: 'fatimids', untilTurn: 4 },
      })),
    };
    wordsHold(s, 'france');
    const card = faithStoriesView(world, s, 'france').find((c) =>
      c.key.startsWith('faith:spoils:'),
    )!;
    expect(card.choices.map((c) => c.id)).toEqual(['keep', 'newRealm', 'return']);
    const give = section(s, 'france', 'wars')[0]!.choices.find((c) => c.choice === 'give')!;
    expect(give.pick!.what).toBe('other');
    const cmd = rulingCommand(
      { ruling: give.ruling, target: give.target, choice: 'give', other: 'hre' },
      'france',
    );
    expect(validateCommand(world, s, cmd)).toBeNull();
  });

  it('a movement and a claimant ask for an answer once', () => {
    const town = settlementsOf(base.settlements, 'france')[0]!;
    let s = beginMovement(base, 'poor_of_lyon', town, 40);
    wordsHold(s, 'france');
    const card = faithStoriesView(world, s, 'france').find((c) =>
      c.key.startsWith('faith:movement:'),
    )!;
    expect(card.choices).toHaveLength(5);
    s = applyCommands(world, s, [faithCardCommand(card.key, 'tolerate', 'france')!]).state;
    expect(faithStoriesView(world, s, 'france').some((c) => c.key === card.key)).toBe(false);
    // Córdoba's own caliph is there from the start: a row to change one's mind in, but no card.
    const row = section(base, 'cordoba', 'claimants')[0]!;
    expect(row.choices.filter((c) => c.on)).toHaveLength(1);
    expect(
      faithStoriesView(world, base, 'cordoba').some((c) => c.key.startsWith('faith:rival:')),
    ).toBe(false);
    wordsHold(base, 'cordoba');
    expect(faithCardCommand('faith:rival:papacy_office:x', 'x', 'france')).toMatchObject({
      ruling: 'recognise',
      target: 'papacy_office',
      choice: 'x',
    });
    expect(faithCardCommand('crisis:x', 'wait', 'france')).toBeNull();
  });

  it('policies show the one in force, and the cooldown by year', () => {
    const me = 'cordoba';
    const [row] = section(base, me, 'policies');
    expect(row).toBeDefined();
    expect(row!.choices.find((c) => c.on)!.choice).toBe('tolerated');
    const s = applyCommands(world, base, [
      rulingCommand({ ruling: 'policy', target: row!.id, choice: 'protected', other: null }, me),
    ]).state;
    const after = section(s, me, 'policies').find((r) => r.id === row!.id)!;
    expect(after.choices.find((c) => c.on)!.choice).toBe('protected');
    expect(after.choices.find((c) => c.choice === 'taxed')!.readyYear).toBe(1005);
    wordsHold(s, me);
  });

  it('sums up the realm’s religious life at the end', () => {
    expect(faithLegacy(world, base, 'chola')).toBeNull();
    const [row] = section(base, 'cordoba', 'policies');
    const s = applyCommands(world, base, [
      rulingCommand(
        { ruling: 'policy', target: row!.id, choice: 'protected', other: null },
        'cordoba',
      ),
    ]).state;
    const said = faithLegacy(world, s, 'cordoba')!;
    expect(hasKey(said.key)).toBe(true);
    const left: GameState = {
      ...s,
      faith: {
        ...faithOf(s),
        realms: {
          ...faithOf(s).realms,
          cordoba: {
            ...faithOf(s).realms['cordoba']!,
            converted: { from: religionOf(world, s, 'cordoba')!, turn: 0 },
          },
        },
      },
    };
    expect(faithLegacy(world, left, 'cordoba')!.key).toBe('end.legacy.converted');
  });
});
