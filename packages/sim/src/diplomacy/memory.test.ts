import { describe, expect, it } from 'vitest';
import { testGame, testWorld } from '../testing/fixtures.ts';
import type { World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { attitude } from './attitude.ts';
import {
  DEFAULT_MEMORY_RULES,
  fadeMemories,
  forget,
  giftGratitude,
  memoriesOf,
  memoryParts,
  newRulerForgets,
  remember,
  temperamentOf,
} from './memory.ts';

const base = testWorld();
/** A world whose rulers can be cruel (vengeful), merciful (forgiving) or generous (loyal). */
const world: World = {
  ...base,
  traits: {
    ...base.traits,
    cruel: { ...(base.traits['cruel'] ?? {}), id: 'cruel', temperament: { grudge: -1 } },
    merciful: { ...(base.traits['merciful'] ?? {}), id: 'merciful', temperament: { grudge: 1 } },
    generous: {
      ...(base.traits['generous'] ?? {}),
      id: 'generous',
      temperament: { grudge: 1, gratitude: 1 },
    },
  } as World['traits'],
};
const game = () => testGame(world);
/** Gives the realm's ruler exactly these traits. */
function withTraits(s: GameState, faction: string, traits: string[]): GameState {
  const id = s.courts[faction]!.ruler!;
  const c = s.characters[id]!;
  return {
    ...s,
    characters: {
      ...s.characters,
      [id]: { ...c, traits: Object.fromEntries(traits.map((t) => [t, 1])) },
    },
  };
}
const R = DEFAULT_MEMORY_RULES;

describe('rulers with memory (Phase 15a)', () => {
  it('a memory keeps its kind, sign, turn and place; attitude names it', () => {
    let s = remember(world, game(), 'beta', 'alpha', 'landTaken', R.landTaken, 'bb');
    s = remember(world, s, 'beta', 'alpha', 'defended', R.defended);
    expect(memoriesOf(s, 'beta', 'alpha')).toEqual([
      { kind: 'landTaken', amount: -15, turn: s.meta.turn, place: 'bb' },
      { kind: 'defended', amount: 25, turn: s.meta.turn },
    ]);
    // Only beta remembers: alpha's view of beta is unchanged.
    expect(memoriesOf(s, 'alpha', 'beta')).toEqual([]);
    const parts = attitude(world, s, 'beta', 'alpha').parts;
    expect(parts).toContainEqual({ key: 'memory.landTaken', value: -15 });
    expect(parts).toContainEqual({ key: 'memory.defended', value: 25 });
  });

  it('ignores the independents, oneself and nothing at all', () => {
    const s = game();
    expect(remember(world, s, 'beta', 'beta', 'sacked', 30)).toBe(s);
    expect(remember(world, s, 'beta', 'independent', 'sacked', 30)).toBe(s);
    expect(remember(world, s, 'beta', 'alpha', 'sacked', 0)).toBe(s);
  });

  it('a town won back puts right the memory of losing it', () => {
    let s = remember(world, game(), 'beta', 'alpha', 'landTaken', 15, 'bb');
    s = remember(world, s, 'beta', 'alpha', 'landTaken', 15, 'cc');
    s = forget(s, 'beta', 'alpha', 'landTaken', 'bb');
    expect(memoriesOf(s, 'beta', 'alpha').map((m) => m.place)).toEqual(['cc']);
  });

  it('keeps at most maxPerPair memories, dropping the weakest', () => {
    let s = game();
    for (let i = 0; i < R.maxPerPair; i++) s = remember(world, s, 'beta', 'alpha', 'event', 10);
    s = remember(world, s, 'beta', 'alpha', 'event', 3);
    s = remember(world, s, 'beta', 'alpha', 'sacked', 30);
    const list = memoriesOf(s, 'beta', 'alpha');
    expect(list).toHaveLength(R.maxPerPair);
    expect(list.some((m) => m.amount === -3)).toBe(false);
    expect(list.some((m) => m.kind === 'sacked')).toBe(true);
  });

  it('grudges count at most the cap', () => {
    let s = game();
    for (let i = 0; i < 6; i++) s = remember(world, s, 'beta', 'alpha', 'sacked', 30, `x${i}`);
    const total = memoryParts(world, s, 'beta', 'alpha').reduce((t, p) => t + p.value, 0);
    expect(total).toBe(-R.cap);
  });

  it('temperament comes from the ruler’s traits', () => {
    const s = game();
    expect(temperamentOf(world, withTraits(s, 'beta', ['cruel']), 'beta').grudges).toBe('vengeful');
    expect(temperamentOf(world, withTraits(s, 'beta', ['merciful']), 'beta').grudges).toBe(
      'forgiving',
    );
    expect(temperamentOf(world, withTraits(s, 'beta', ['cruel', 'merciful']), 'beta')).toEqual({
      grudges: 'steady',
      gratitude: 'steady',
    });
    expect(temperamentOf(world, withTraits(s, 'beta', ['generous']), 'beta').gratitude).toBe(
      'loyal',
    );
  });

  it('a vengeful ruler’s grudges fade at half speed, a forgiving one’s twice as fast', () => {
    const after = (traits: string[]) => {
      let s = withTraits(game(), 'beta', traits);
      s = remember(world, s, 'beta', 'alpha', 'sacked', 30);
      return memoriesOf(fadeMemories(world, s), 'beta', 'alpha')[0]?.amount;
    };
    expect(after([])).toBe(-30 + R.grudgeDecay);
    expect(after(['cruel'])).toBe(-30 + Math.trunc((R.grudgeDecay * R.hardPct) / 100));
    expect(after(['merciful'])).toBe(-30 + Math.trunc((R.grudgeDecay * R.softPct) / 100));
  });

  it('memories fade away entirely in time', () => {
    let s = remember(world, game(), 'beta', 'alpha', 'landTaken', 15);
    for (let y = 0; y < 3; y++) s = fadeMemories(world, s);
    expect(memoriesOf(s, 'beta', 'alpha')).toEqual([]);
  });

  it('a new ruler lets part of every memory go', () => {
    let s = remember(world, game(), 'beta', 'alpha', 'sacked', 30);
    s = remember(world, s, 'beta', 'alpha', 'defended', 20);
    s = newRulerForgets(world, s, 'beta');
    expect(memoriesOf(s, 'beta', 'alpha').map((m) => m.amount)).toEqual([
      -30 + Math.trunc((30 * R.successionForgetPct) / 100),
      20 - Math.trunc((20 * R.successionForgetPct) / 100),
    ]);
  });

  it('a gift is remembered by how many turns of income it is worth, up to a cap', () => {
    expect(giftGratitude(world, 1000, 1000)).toBe(R.giftPerTurnIncome);
    expect(giftGratitude(world, 2000, 1000)).toBe(2 * R.giftPerTurnIncome);
    expect(giftGratitude(world, 1_000_000, 1000)).toBe(R.giftCap);
    // A tiny income still counts as at least 100 coin a turn.
    expect(giftGratitude(world, 100, 0)).toBe(R.giftPerTurnIncome);
  });
});
