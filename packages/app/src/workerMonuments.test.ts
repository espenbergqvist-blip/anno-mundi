import { beforeAll, describe, expect, it } from 'vitest';
import {
  MONUMENT_EFFECT_KINDS,
  applyCommands,
  newGame,
  refreshMonuments,
  settlementsOf,
  type GameState,
} from '@anno/sim';
import { hasKey, type WonderView } from '@anno/ui';
import { loadWorld } from '../../../tools/lib/world.ts';
import { townWonder, wondersView, wonderUpkeepYear } from './workerMonuments.ts';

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
  });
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
});
