import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UnitFileSchema, type Unit } from '../data/schemas.ts';
import { deriveRng, seedRng } from '../rng.ts';
import { balance } from '../testing/fixtures.ts';
import { estimateBattle, previewBattle } from './preview.ts';
import {
  battleRulesFrom,
  resolveBattle,
  type BattleSideInput,
  type Battlefield,
  type Stance,
} from './resolver.ts';

const rules = battleRulesFrom(balance);
const dir = new URL('../../../../data/units/', import.meta.url);
const units: Unit[] = readdirSync(dir).flatMap((f) =>
  UnitFileSchema.parse(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))),
);
const U = (id: string) => {
  const u = units.find((x) => x.id === id);
  if (!u) throw new Error(`no unit ${id}`);
  return u;
};
const side = (ids: string[], stance: Stance = 'balanced'): BattleSideInput => ({
  owner: 'x',
  units: ids.map((id) => ({ unit: U(id), men: U(id).men, exp: 0 })),
  command: 1,
  stance,
  homeSoil: false,
});
const plains: Battlefield = { terrain: 'plains', riverCrossing: false, wallPct: 100 };
const ARMY = [
  'bc_skoutatoi',
  'bc_skoutatoi',
  'bc_thematic_levy',
  'bc_toxotai',
  'bc_toxotai',
  'bc_kavallarioi',
  'bc_trapezitai',
];

describe('battle resolver (brief §6, §10 Phase 3)', () => {
  it('is deterministic: the same seed gives the same result', () => {
    const a = resolveBattle(rules, side(ARMY), side(ARMY), plains, seedRng(9));
    const b = resolveBattle(rules, side(ARMY), side(ARMY), plains, seedRng(9));
    expect(b).toEqual(a);
  });

  it('identical armies: each side wins 40–60% of 1,000 seeded battles', () => {
    let wins = 0;
    for (let s = 0; s < 1000; s++)
      if (resolveBattle(rules, side(ARMY), side(ARMY), plains, seedRng(s)).winner === 'attacker')
        wins++;
    expect(wins).toBeGreaterThanOrEqual(400);
    expect(wins).toBeLessThanOrEqual(600);
  });

  it('spears beat equal-cost cavalry in at least 60% of mirrored tests', () => {
    const spears = Array<string>(10).fill('bc_skoutatoi'); // 4,800 coin
    const cavalry = Array<string>(5).fill('bc_kavallarioi'); // 5,000 coin
    let spearWins = 0;
    for (let s = 0; s < 500; s++) {
      if (
        resolveBattle(rules, side(spears), side(cavalry), plains, seedRng(s)).winner === 'attacker'
      )
        spearWins++;
      if (
        resolveBattle(rules, side(cavalry), side(spears), plains, seedRng(s + 10000)).winner ===
        'defender'
      )
        spearWins++;
    }
    expect(spearWins).toBeGreaterThanOrEqual(600);
  });

  it('cavalry beats equal-cost archers on open ground', () => {
    let wins = 0;
    for (let s = 0; s < 200; s++)
      if (
        resolveBattle(
          rules,
          side(Array(5).fill('bc_kavallarioi')),
          side(Array(10).fill('bc_toxotai')),
          plains,
          seedRng(s),
        ).winner === 'attacker'
      )
        wins++;
    expect(wins).toBeGreaterThan(120);
  });

  it('walls and river crossings favour the defender', () => {
    const open = previewBattle(
      rules,
      side(ARMY),
      side(ARMY),
      plains,
      seedRng(1),
      1,
      200,
    ).attackerWinBp;
    const walls = previewBattle(
      rules,
      side(ARMY),
      side(ARMY),
      { ...plains, wallPct: 170 },
      seedRng(1),
      1,
      200,
    ).attackerWinBp;
    const river = previewBattle(
      rules,
      side(ARMY),
      side(ARMY),
      { ...plains, riverCrossing: true },
      seedRng(1),
      1,
      200,
    ).attackerWinBp;
    expect(walls).toBeLessThan(open);
    expect(river).toBeLessThan(open);
  });

  it('reports losses, routs, a strength curve and narrative events', () => {
    const r = resolveBattle(
      rules,
      side(ARMY),
      side(['bc_thematic_levy', 'bc_psiloi']),
      plains,
      seedRng(3),
    );
    expect(r.winner).toBe('attacker');
    expect(r.attackerLosses).toHaveLength(ARMY.length);
    expect(r.defenderRouted.every(Boolean)).toBe(true);
    expect(r.strength.length).toBe(r.rounds + 1);
    expect(r.events.some((e) => e.kind === 'rout')).toBe(true);
  });

  it('a 200-resolve preview takes under 50 ms and leaves the game RNG untouched', () => {
    const base = seedRng(5);
    const copy = [...base];
    // Best of five: a shared CI machine (with coverage instrumentation) adds noise to single runs.
    let ms = Infinity;
    let p = previewBattle(rules, side(ARMY), side(ARMY), plains, base, 77, 200);
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      p = previewBattle(rules, side(ARMY), side(ARMY), plains, base, 77, 200);
      ms = Math.min(ms, performance.now() - t0);
    }
    expect(ms).toBeLessThan(50);
    expect(p.resolves).toBe(200);
    expect([...base]).toEqual(copy);
  });

  it('the AI estimate agrees with the 200-resolve preview on the winner in at least 85% of 1,000 matchups', () => {
    let agree = 0;
    for (let m = 0; m < 1000; m++) {
      const pick = (salt: number, n: number) => {
        let rng = deriveRng(seedRng(m), salt);
        const ids: string[] = [];
        for (let i = 0; i < n; i++) {
          const [k, next] = [rng[0]! % units.length, deriveRng(rng, i + 1)];
          ids.push(units[k]!.id);
          rng = next;
        }
        return ids;
      };
      const a = side(pick(1, 3 + (m % 8)));
      const d = side(pick(2, 3 + ((m * 7) % 9)));
      const est = estimateBattle(rules, a, d, plains) >= 5000;
      const pv = previewBattle(rules, a, d, plains, seedRng(m), m, 200).attackerWinBp >= 5000;
      if (est === pv) agree++;
    }
    expect(agree).toBeGreaterThanOrEqual(850);
  }, 120000);
});
