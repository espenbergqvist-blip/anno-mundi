import { describe, expect, it } from 'vitest';
import type { StoryEvent } from '../data/schemas.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import { applyCommands, processTurn } from '../turn.ts';
import { aiChoice, applyStoryEffect } from './story.ts';

const est = { status: 'invented' as const, sourceIds: [], note: 'test' };
const ev = (id: string, faction: string, over: Partial<StoryEvent> = {}): StoryEvent => ({
  id,
  faction,
  title: 'A test event',
  text: 'Something happens in the realm that needs a decision from the ruler.',
  yearFrom: 1000,
  yearTo: 1500,
  chancePerYearBp: 10000,
  once: true,
  conditions: [],
  choices: [
    { id: 'pay', label: 'Pay', effects: [{ kind: 'treasury', value: -100 }], ai: 10 },
    { id: 'gain', label: 'Gain', effects: [{ kind: 'treasury', value: 500 }], ai: 60 },
  ],
  provenance: est,
  ...over,
});

const worldWith = (stories: StoryEvent[]) => {
  const w = testWorld();
  return { ...w, stories: Object.fromEntries(stories.map((s) => [s.id, s])) };
};
const end = { type: 'EndTurn' as const, playerId: 'p1' };

describe('realm events with choices (Phase 6b)', () => {
  it('the computer takes its preferred choice at once; a human gets a pending choice', () => {
    const world = worldWith([ev('e_alpha', 'alpha'), ev('e_beta', 'beta')]);
    const s = testGame(world, 1, 'alpha');
    const r = processTurn(world, s, [end], s.rng);
    expect(r.events).toContainEqual({
      type: 'StoryResolved',
      faction: 'beta',
      event: 'e_beta',
      choice: 'gain',
      byDefault: false,
    });
    expect(r.state.story.pending.map((p) => p.event)).toEqual(['e_alpha']);
    expect(r.state.story.fired['beta']).toEqual(['e_beta']);
  });

  it('a human choice applies its effects; once-only events do not repeat', () => {
    const world = worldWith([ev('e_alpha', 'alpha')]);
    const s0 = testGame(world, 1, 'alpha');
    const s1 = processTurn(world, s0, [end], s0.rng).state;
    const key = s1.story.pending[0]!.key;
    const before = s1.factions['alpha']!.treasury;
    const chosen = applyCommands(world, s1, [
      { type: 'ChooseEvent', factionId: 'alpha', key, choice: 'pay' },
    ]).state;
    expect(chosen.factions['alpha']!.treasury).toBe(before - 100);
    expect(chosen.story.pending).toEqual([]);
    const s2 = processTurn(world, chosen, [end], chosen.rng).state;
    expect(s2.story.pending).toEqual([]);
    const bad = applyCommands(world, s1, [
      { type: 'ChooseEvent', factionId: 'beta', key, choice: 'pay' },
    ]);
    expect(bad.events[0]).toMatchObject({ type: 'CommandRejected' });
  });

  it('a recurring event comes again and is not recorded as fired (Phase 15b)', () => {
    const world = worldWith([ev('e_beta', 'beta', { once: false })]);
    let s = testGame(world, 1, 'alpha');
    let times = 0;
    for (let i = 0; i < 3; i++) {
      const r = processTurn(world, s, [end], s.rng);
      times += r.events.filter((e) => e.type === 'StoryResolved' && e.faction === 'beta').length;
      s = r.state;
    }
    expect(times).toBe(3);
    expect(s.story.fired['beta'] ?? []).toEqual([]);
  });

  it('an unanswered choice takes the first option when it expires', () => {
    const world = worldWith([ev('e_alpha', 'alpha')]);
    let s = testGame(world, 1, 'alpha');
    s = processTurn(world, s, [end], s.rng).state;
    const t0 = s.factions['alpha']!.treasury;
    let defaulted = false;
    for (let i = 0; i < 3; i++) {
      const r = processTurn(world, s, [end], s.rng);
      if (r.events.some((e) => e.type === 'StoryResolved' && e.byDefault)) defaulted = true;
      s = r.state;
    }
    expect(defaulted).toBe(true);
    expect(s.story.pending).toEqual([]);
    expect(t0).toBeGreaterThan(0);
  });

  it('conditions gate an event, and culture events reach every realm of that culture', () => {
    const world = worldWith([
      ev('e_rich', 'alpha', { conditions: [{ kind: 'treasuryAtLeast', value: 10_000_000 }] }),
      ev('e_culture', '', { faction: null, cultures: ['arab_andalusi'] }),
    ]);
    const s = testGame(world, 1, 'alpha');
    const r = processTurn(world, s, [end], s.rng);
    expect(r.state.story.pending).toEqual([]);
    expect(r.state.story.fired['beta']).toEqual(['e_culture']);
  });

  it('the AI rule picks the highest weight, the first on ties', () => {
    expect(aiChoice(ev('x', 'alpha'))).toBe('gain');
    const tie = ev('y', 'alpha');
    tie.choices[1]!.ai = 10;
    expect(aiChoice(tie)).toBe('pay');
  });

  it('effects: faith shares stay whole and sum to 10,000; population changes; units join the garrison', () => {
    const world = testWorld();
    const s = testGame(world, 1, 'alpha');
    const cap = world.factions['alpha']!.capital;
    const f = applyStoryEffect(world, s, 'alpha', {
      kind: 'faith',
      settlement: 'capital',
      religion: 'sunni_islam',
      bp: 1234,
    });
    const shares = f.settlements[cap]!.religion;
    expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBe(10000);
    expect(shares['sunni_islam']).toBeGreaterThanOrEqual(1234);
    const p = applyStoryEffect(world, s, 'alpha', {
      kind: 'population',
      settlement: 'capital',
      pct: 10,
    });
    expect(p.settlements[cap]!.population).toBeGreaterThan(s.settlements[cap]!.population);
    const unit = Object.keys(world.units).find((u) => world.units[u]!.culture === 'latin_west')!;
    const u = applyStoryEffect(world, s, 'alpha', {
      kind: 'units',
      settlement: 'capital',
      unit,
      count: 2,
    });
    expect(u.settlements[cap]!.garrison.length).toBe(s.settlements[cap]!.garrison.length + 2);
  });
});

describe('quiet-turn decisions (design review, batch 4)', () => {
  const quietWorld = () => {
    const w = worldWith([ev('e_nudge', 'alpha', { chancePerYearBp: 1, once: false, nudge: true })]);
    return { ...w, rules: { ...w.rules, quietTurnsBeforeNudge: 4 } };
  };
  const run = (
    world: ReturnType<typeof quietWorld>,
    s0: ReturnType<typeof testGame>,
    n: number,
  ) => {
    let s = s0;
    const offered: number[] = [];
    for (let i = 0; i < n; i++) {
      const r = processTurn(world, s, [end], s.rng);
      if (r.events.some((e) => e.type === 'StoryOffered' && e.event === 'e_nudge'))
        offered.push(r.state.meta.turn);
      s = r.state;
      // Answer at once, so the next quiet stretch can begin.
      for (const p of s.story.pending)
        s = applyCommands(world, s, [
          { type: 'ChooseEvent', factionId: 'alpha', key: p.key, choice: 'gain' },
        ]).state;
    }
    return { s, offered };
  };

  it('a human realm at peace is offered a nudge decision after 4 quiet turns', () => {
    const world = quietWorld();
    const s0 = { ...testGame(world, 1, 'alpha'), wars: [] };
    const { offered } = run(world, s0, 10);
    expect(offered[0]).toBe(4);
    expect(offered[1]).toBe(8);
  });

  it('switched off in Settings, or at war, no nudge comes', () => {
    const world = quietWorld();
    const base = { ...testGame(world, 1, 'alpha'), wars: [] };
    const off = applyCommands(world, base, [
      { type: 'SetEventNudge', factionId: 'alpha', on: false },
    ]).state;
    expect(off.story.nudgeOff).toEqual(['alpha']);
    expect(run(world, off, 10).offered).toEqual([]);
    const back = applyCommands(world, off, [
      { type: 'SetEventNudge', factionId: 'alpha', on: true },
    ]).state;
    expect(back.story.nudgeOff).toBeUndefined();
    const atWar = { ...base, wars: ['alpha|beta'] };
    expect(run(world, atWar, 6).offered).toEqual([]);
  });

  it('is off for everyone when the balance value is 0', () => {
    const w = quietWorld();
    const world = { ...w, rules: { ...w.rules, quietTurnsBeforeNudge: 0 } };
    expect(run(world, { ...testGame(world, 1, 'alpha'), wars: [] }, 8).offered).toEqual([]);
  });
});
