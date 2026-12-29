import { beforeAll, describe, expect, it } from 'vitest';
import {
  MONUMENT_EFFECT_KINDS,
  applyCommands,
  newGame,
  refreshMonuments,
  settlementsOf,
  type GameEvent,
  type GameState,
  type SettlementState,
} from '@anno/sim';
import { hasKey, wonderCaption, type WonderView } from '@anno/ui';
import { loadWorld } from '../../../tools/lib/world.ts';
import { townWonder, wonderNews, wondersView, wonderUpkeepYear } from './workerMonuments.ts';

/** Phase 19 (W9, W12): what the town window and the Wonders window are told. */
describe('what the player sees of the wonders', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((x) => x.id === 'world_1000')!;
  const me = 'byzantium';
  const home = 'constantinople';
  const monument = (id: string) => world.monuments.find((m) => m.id === id)!;
  let base: GameState;
  beforeAll(() => {
    base = newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      winterSeverityBp: [2500, 5000, 1700, 800],
      startYear: 1000,
      players: [{ id: 'p1', factionId: me }],
      startingTreasury: { [me]: 5_000_000 },
    });
  }, 60_000);
  const texts = (w: WonderView) => {
    for (const e of [...w.effects, ...w.now]) expect(hasKey(`effect.${e.kind}`), e.kind).toBe(true);
    expect(hasKey(`wonder.region.${w.region}`), w.region).toBe(true);
    if (w.next?.why) expect(hasKey(w.next.why.key), w.next.why.key).toBe(true);
  };

  it('shows the player their own old wonder, ready to be restored', () => {
    const w = townWonder(world, base, home, me)!;
    expect(w).toMatchObject({ mine: true, standing: true, stage: 1, state: 'ready', works: null });
    expect(w.next).toMatchObject({ action: 'build', stage: 2, ok: true, why: null });
    expect(w.next!.cost).toBeGreaterThan(0);
    expect(w.now.length).toBeGreaterThan(0);
    texts(w);
    expect(wonderUpkeepYear(world, base, home)).toBeGreaterThan(0);
  });

  it('shows the work under way, that it can be taken back, and what is missing', () => {
    const order = (action: 'build' | 'undo') => ({
      type: 'WorkOnMonument' as const,
      factionId: me,
      settlementId: home,
      action,
    });
    const busy = applyCommands(world, base, [order('build')]).state;
    const w = townWonder(world, busy, home, me)!;
    expect(w).toMatchObject({ state: 'working', next: null });
    expect(w.works).toMatchObject({ kind: 'build', undo: true, halted: false });
    const back = applyCommands(world, busy, [order('undo')]).state;
    expect(back.settlements).toEqual(base.settlements);
    expect(back.factions).toEqual(base.factions);
    const poor = {
      ...base,
      factions: { ...base.factions, [me]: { ...base.factions[me]!, treasury: 1 } },
    };
    expect(townWonder(world, poor, home, me)).toMatchObject({
      state: 'waiting',
      next: { ok: false, why: { key: 'wonder.why.coin' } },
    });
    const second = settlementsOf(busy.settlements, me).find(
      (id) => id !== home && world.monumentAt[id],
    );
    if (second) {
      // Work on one wonder never holds up another (owner, 28 December 2026).
      const v = townWonder(world, busy, second, me)!;
      expect(v.next).toEqual(townWonder(world, base, second, me)!.next);
      texts(v);
    }
  });

  it('tells no news of towns out of sight', () => {
    const far = townWonder(world, base, monument('angkor_wat').settlement, me)!;
    expect(far).toMatchObject({ state: 'unknown', stage: null, works: null, next: null, now: [] });
    expect(townWonder(world, base, 'thessaloniki', me)).toBeNull();
  });

  it('lists all 150 for an observer, and hides those in unknown lands', () => {
    const all = wondersView(world, base, null);
    expect(all.rows).toHaveLength(150);
    expect(all.hidden).toEqual({});
    all.rows.forEach(texts);
    const seen = wondersView(world, base, me);
    const hidden = Object.values(seen.hidden).reduce((a, b) => a + b, 0);
    expect(seen.rows.length + hidden).toBe(150);
  });

  it('has a text for every effect and every reason', () => {
    for (const k of MONUMENT_EFFECT_KINDS) expect(hasKey(`effect.${k}`), k).toBe(true);
    for (const k of ['year', 'tech', 'fit', 'siege', 'riot', 'coin', 'damaged'])
      expect(hasKey(`wonder.why.${k}`), k).toBe(true);
  });

  it('shows a finished and a damaged wonder', () => {
    const as = (monument: { stage: 3; damaged?: true }) =>
      refreshMonuments(world, {
        ...base,
        settlements: {
          ...base.settlements,
          [home]: { ...base.settlements[home]!, monument },
        },
      });
    expect(townWonder(world, as({ stage: 3 }), home, me)).toMatchObject({
      state: 'finished',
      next: null,
    });
    const hurt = townWonder(world, as({ stage: 3, damaged: true }), home, me)!;
    expect(hurt).toMatchObject({ state: 'damaged', now: [], next: { action: 'repair', ok: true } });
  });

  describe('the news of the wonders at the start of a turn (29 December 2026)', () => {
    const at = (s: GameState, id: string, change: Partial<SettlementState>): GameState => ({
      ...s,
      settlements: { ...s.settlements, [id]: { ...s.settlements[id]!, ...change } },
    });
    const poor = (s: GameState): GameState => ({
      ...s,
      factions: { ...s.factions, [me]: { ...s.factions[me]!, treasury: 0 } },
    });
    const stageDone = (stage: number, owner = me): GameEvent => ({
      type: 'MonumentStage',
      monument: world.monumentAt[home]!.id,
      settlementId: home,
      owner,
      stage,
    });

    /** The news of the capital's wonder alone: another one waits in Athens. */
    const here = (...a: Parameters<typeof wonderNews>) =>
      wonderNews(...a).filter((n) => n.town === home);

    it('knows the wonders that could have been ordered before, and that nobody has begun them', () => {
      expect(townWonder(world, base, home, me)!.next!.ok).toBe(true);
      const list = wonderNews(world, base, base, [], me);
      expect(list.map((n) => n.town)).toContain(home);
      for (const n of list)
        expect(n).toMatchObject({ what: 'waiting', begun: false, next: { ok: true } });
      expect(wonderNews(world, poor(base), poor(base), [], me)).toEqual([]);
    });

    it('tells of a finished step with the next one, and of a finished wonder', () => {
      const [step] = here(
        world,
        base,
        at(base, home, { monument: { stage: 2 } }),
        [stageDone(2)],
        me,
      );
      expect(step).toMatchObject({ what: 'stage', town: home, stage: 2 });
      expect(step!.next).toMatchObject({ action: 'build', stage: 3, ok: true });
      const [done] = here(
        world,
        at(base, home, { monument: { stage: 2 } }),
        at(base, home, { monument: { stage: 3 } }),
        [stageDone(3)],
        me,
      );
      expect(done).toMatchObject({ what: 'finished', stage: 3, next: null });
    });

    it('tells of a finished step although the coin for the next is missing, and why', () => {
      const [step] = here(
        world,
        base,
        poor(at(base, home, { monument: { stage: 2 } })),
        [stageDone(2)],
        me,
      );
      expect(step).toMatchObject({ what: 'stage', next: { ok: false } });
      expect(step!.next!.why!.key).toBe('wonder.why.coin');
    });

    it('tells when the next step has become possible: coin, the end of a siege, a town won', () => {
      const ready = (before: GameState) => here(world, before, base, [], me);
      expect(ready(poor(base))).toMatchObject([{ what: 'ready', next: { stage: 2, ok: true } }]);
      expect(ready(at(base, home, { rioting: true }))).toMatchObject([{ what: 'ready' }]);
      expect(ready(at(base, home, { owner: 'fatimids' }))).toMatchObject([{ what: 'ready' }]);
    });

    it('reminds of a wonder that was begun and waits, and of one that lies damaged', () => {
      const begun = at(base, home, { monument: { stage: 2 } });
      expect(here(world, begun, begun, [], me)).toMatchObject([
        { what: 'waiting', begun: true, town: home, next: { stage: 3 } },
      ]);
      const hurt = at(base, home, { monument: { stage: 1, damaged: true } });
      expect(here(world, hurt, hurt, [], me)).toMatchObject([
        { what: 'waiting', begun: true, next: { action: 'repair' } },
      ]);
      const mended: GameEvent = {
        type: 'MonumentRepaired',
        monument: world.monumentAt[home]!.id,
        settlementId: home,
        owner: me,
      };
      expect(
        here(world, hurt, at(base, home, { monument: { stage: 3 } }), [mended], me),
      ).toMatchObject([{ what: 'repaired', next: null }]);
    });

    it('says nothing of work under way, nor of the wonders of others', () => {
      const busy = applyCommands(world, base, [
        { type: 'WorkOnMonument', factionId: me, settlementId: home, action: 'build' },
      ]).state;
      expect(here(world, base, busy, [], me)).toEqual([]);
      const theirs = at(base, home, { owner: 'fatimids', monument: { stage: 2 } });
      expect(here(world, base, theirs, [stageDone(2, 'fatimids')], me)).toEqual([]);
    });

    it('has words for every kind of visit, whatever the treasury holds', () => {
      const all = [
        ...wonderNews(world, poor(base), base, [], me),
        ...wonderNews(world, base, at(base, home, { monument: { stage: 2 } }), [stageDone(2)], me),
        ...wonderNews(world, base, at(base, home, { monument: { stage: 3 } }), [stageDone(3)], me),
      ];
      expect(all.length).toBeGreaterThan(3);
      for (const n of all)
        for (const coin of [0, 10_000_000]) {
          const c = wonderCaption(n, coin);
          expect(c.title).toContain(n.name);
          // A missing text shows as its key.
          expect(`${c.kicker}${c.title}${c.text}${c.order}`).not.toMatch(/wonder\.|[{}]/);
          expect(!!c.order, `${n.id} ${coin}`).toBe(!!n.next && coin > 0);
        }
    });
  });
});
