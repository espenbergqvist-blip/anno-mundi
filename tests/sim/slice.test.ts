/**
 * Brief §10 Phase 2 and §10.1 acceptance on the real regional slice:
 * 50 AI turns without errors, economy invariants, AI time, save size and
 * reload, and AI determinism under injected delay (100-turn determinism: sliceTwin.test.ts).
 */
import { gzipSync, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { playTurn } from '@anno/ai';
import { hashState, makeSave, readSave, setVerifyCaches } from '@anno/sim';
import { court, diplomacy, military, run, scenario, settings, start, world } from './sliceGame.ts';

describe('regional slice', () => {
  // This run's turn times are held to the brief's limit below, so it runs as the game does,
  // without the test suite's extra checks on remembered lookups (they cost several times the
  // turn itself). Every other run in this file keeps them on.
  setVerifyCaches(false);
  const fifty = run(1, 50);
  setVerifyCaches(true);

  // Phase 9 (owner request): the world has about 4× the settlements; the slice about 3×.
  it('has about 250 settlements and 10 playable factions; each settled region has one settlement', () => {
    expect(scenario.settlements.length).toBeGreaterThanOrEqual(200);
    expect(scenario.settlements.length).toBeLessThanOrEqual(320);
    expect(scenario.playableFactions).toHaveLength(10);
    expect(new Set(scenario.settlements).size).toBe(scenario.settlements.length);
  });

  it('plays 50 AI turns with economy invariants intact', () => {
    const s = fifty.final;
    expect(s.meta.turn).toBe(50);
    for (const [id, st] of Object.entries(s.settlements)) {
      expect(st.population, id).toBeGreaterThan(0);
      expect(Number.isSafeInteger(st.population)).toBe(true);
      expect(Object.values(st.religion).reduce((a, b) => a + b, 0)).toBe(10000);
      expect(st.order).toBeGreaterThanOrEqual(0);
      expect(st.owner === 'independent' || s.factions[st.owner] !== undefined).toBe(true);
    }
    for (const f of Object.values(s.factions)) expect(Number.isSafeInteger(f.treasury)).toBe(true);
    // The AI should keep most of its economies solvent and building.
    const built = Object.values(s.settlements).reduce(
      (n, st) => n + Object.keys(st.buildings).length,
      0,
    );
    const builtAtStart = Object.values(start(1).settlements).reduce(
      (n, st) => n + Object.keys(st.buildings).length,
      0,
    );
    expect(built).toBeGreaterThan(builtAtStart);
  });

  it('AI turn processing stays under 3 s (brief §10 Phase 2)', () => {
    // CI measures this under coverage instrumentation (about 3× slower): the limit scales with it.
    const limit = process.env['COVERAGE_RUN'] ? 9000 : 3000;
    expect(fifty.worstAiMs).toBeLessThan(limit);
  });

  it('a 50-turn save is under 1 MB gzipped and reloads identically', () => {
    const save = makeSave(fifty.final, fifty.logs, 'test');
    const bytes = gzipSync(strToU8(JSON.stringify(save)), { level: 6 });
    expect(bytes.length).toBeLessThan(1024 * 1024);
    const loaded = readSave(JSON.parse(JSON.stringify(save)));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) expect(hashState(loaded.save.state)).toBe(hashState(fifty.final));
  });

  it('the AI captures at least one settlement within 60 turns in at least 80% of seeded runs (brief §10 Phase 3)', () => {
    let captured = 0;
    const seeds = [11, 12, 13, 14, 15];
    for (const seed of seeds) {
      let s = start(seed);
      for (let t = 0; t < 60; t++) {
        const r = playTurn(
          world,
          s,
          [{ type: 'EndTurn', playerId: 'p1' }],
          settings,
          undefined,
          military,
          court,
          diplomacy,
        );
        s = r.state;
        if (r.events.some((e) => e.type === 'SettlementCaptured')) {
          captured++;
          break;
        }
      }
    }
    expect(captured * 100).toBeGreaterThanOrEqual(seeds.length * 80);
  }, 300000);

  it('AI commands are identical under injected delay (brief §3 rule 4)', () => {
    const normal = run(3, 12);
    const delayed = run(3, 12, () => {
      const until = performance.now() + 0.02;
      while (performance.now() < until) {
        /* busy-wait */
      }
    });
    expect(delayed.logs).toEqual(normal.logs);
  }, 120000);
});
