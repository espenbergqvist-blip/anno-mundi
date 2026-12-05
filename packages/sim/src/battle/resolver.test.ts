import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UnitFileSchema, type Unit } from '../data/schemas.ts';
import { deriveRng, seedRng } from '../rng.ts';
import { balance } from '../testing/fixtures.ts';
import { estimateBattle, previewBattle } from './preview.ts';
import {
  battleRulesFrom,
  matchups,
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

  describe('troop matchups (Phase 17b, N2)', () => {
    /** Total losses of one side over 40 seeds, with the matchup table changed at one place. */
    const losses = (
      a: string[],
      d: string[],
      who: 'attacker' | 'defender',
      change: Partial<typeof rules> = {},
    ) => {
      let n = 0;
      for (let seed = 0; seed < 40; seed++) {
        const r = resolveBattle({ ...rules, ...change }, side(a), side(d), plains, seedRng(seed));
        n += (who === 'attacker' ? r.attackerLosses : r.defenderLosses).reduce((t, x) => t + x, 0);
      }
      return n;
    };
    const table = (i: number, v: number) => {
      const m = [...rules.matchupPct];
      m[i] = v;
      return { matchupPct: m };
    };
    const cav = Array<string>(4).fill('bc_kavallarioi');
    const peasants = Array<string>(4).fill('bc_peasants');

    it('a charge rides down light foot', () => {
      expect(rules.matchupPct[4]).toBeGreaterThan(100);
      // A small troop of light horse: its charge alone does not destroy the company it hits.
      const troop: BattleSideInput = {
        ...side(['bc_trapezitai']),
        units: [{ unit: U('bc_trapezitai'), men: 20, exp: 0 }],
      };
      const firstClash = (change: Partial<typeof rules>) =>
        resolveBattle({ ...rules, ...change }, troop, side(peasants), plains, seedRng(3))
          .strength[1]!.defender;
      // The peasants have less strength left after the first round when the charge rides them down.
      expect(firstClash({})).toBeLessThan(firstClash(table(4, 100)));
      const r = resolveBattle(rules, side(cav), side(peasants), plains, seedRng(1));
      expect(r.events.some((e) => e.kind === 'rodeDown' && e.side === 'attacker')).toBe(true);
    });

    it('missiles tell most on unarmoured foot', () => {
      const archers = Array<string>(4).fill('bc_toxotai');
      expect(rules.matchupPct[5]).toBeGreaterThan(100);
      expect(losses(archers, peasants, 'defender')).toBeGreaterThan(
        losses(archers, peasants, 'defender', table(5, 100)),
      );
      // Armoured foot are not affected.
      const armoured = Array<string>(4).fill('bc_skoutatoi');
      expect(U('bc_skoutatoi').armour).toBeGreaterThan(rules.unarmouredMaxArmour);
      expect(losses(archers, armoured, 'defender')).toBe(
        losses(archers, armoured, 'defender', table(5, 100)),
      );
    });

    it('camels and elephants unsettle horses', () => {
      const camels = Array<string>(4).fill('aa_camel_riders');
      const horse = Array<string>(4).fill('bc_trapezitai');
      expect(losses(camels, horse, 'attacker')).toBeLessThan(
        losses(camels, horse, 'attacker', { fearMorale: [rules.fearMorale[0]!, 0] }),
      );
      const r = resolveBattle(rules, side(camels), side(horse), plains, seedRng(2));
      expect(r.events).toContainEqual({ kind: 'camelsScaredHorse', side: 'attacker', round: 1 });
      expect(rules.fearMorale[0]).toBeGreaterThan(2);
    });

    it('names the main matchups for the preview, each once per side', () => {
      const a = side(['bc_skoutatoi', 'bc_kavallarioi', 'bc_toxotai']);
      const d = side(['bc_peasants', 'bc_trapezitai', 'aa_camel_riders']);
      const m = matchups(rules, a, d, plains);
      expect(m).toContainEqual({ kind: 'spearsVsHorse', side: 'attacker' });
      expect(m).toContainEqual({ kind: 'chargeVsLight', side: 'attacker' });
      expect(m).toContainEqual({ kind: 'missilesVsUnarmoured', side: 'attacker' });
      expect(m).toContainEqual({ kind: 'horseVsArchers', side: 'defender' });
      expect(m).toContainEqual({ kind: 'camelsVsHorse', side: 'defender' });
      expect(m).not.toContainEqual({ kind: 'archersOnWalls', side: 'defender' });
      const keys = m.map((x) => `${x.kind}/${x.side}`);
      expect(new Set(keys).size).toBe(keys.length);
      const walls = matchups(rules, a, side(['bc_toxotai']), {
        ...plains,
        wallPct: 140,
        wallLevel: 2,
      });
      expect(walls).toContainEqual({ kind: 'archersOnWalls', side: 'defender' });
    });
  });

  describe('companies face each other, and blows carry over (Phase 17b-2)', () => {
    const horse = Array<string>(2).fill('bc_kavallarioi');
    const holdWith = (change: Partial<typeof rules>) => {
      for (let k = 1; k <= 30; k++) {
        let wins = 0;
        for (let s = 0; s < 60; s++)
          if (
            resolveBattle(
              { ...rules, ...change },
              side(horse),
              side(Array<string>(k).fill('bc_peasants')),
              plains,
              seedRng(s),
            ).winner === 'attacker'
          )
            wins++;
        if (wins <= 30) return k;
      }
      return 31;
    };

    it('more peasants are needed to stop heavy horse than under the old rule', () => {
      expect(holdWith({})).toBeGreaterThan(holdWith({ faceOpposite: 0, carryOverPct: 0 }));
    });

    it('a company destroyed by the first blows passes the rest on to the next one', () => {
      // Twelve companies of heavy foot against one weak company in front of a second one.
      const big = side(Array<string>(12).fill('bc_skoutatoi'));
      const two: BattleSideInput = {
        ...side(['bc_peasants', 'bc_peasants']),
        units: [
          { unit: U('bc_peasants'), men: 5, exp: 0 },
          { unit: U('bc_peasants'), men: 160, exp: 0 },
        ],
      };
      const second = (carryOverPct: number) =>
        resolveBattle({ ...rules, faceOpposite: 0, carryOverPct }, big, two, plains, seedRng(4))
          .strength[1]!.defender;
      // Less strength left after the first round: the surplus reached the second company.
      expect(second(75)).toBeLessThan(second(0));
    });

    it('stays deterministic', () => {
      const a = resolveBattle(rules, side(ARMY), side(ARMY.slice(0, 5)), plains, seedRng(12));
      const b = resolveBattle(rules, side(ARMY), side(ARMY.slice(0, 5)), plains, seedRng(12));
      expect(b).toEqual(a);
    });
  });

  it('archers on higher walls shoot down more of the attackers (Phase 17b, N3)', () => {
    const attackers = side(Array<string>(8).fill('bc_skoutatoi'));
    const archers = side(Array<string>(4).fill('bc_toxotai'));
    const lost = (wallLevel: number) => {
      let n = 0;
      for (let s = 0; s < 50; s++) {
        const r = resolveBattle(
          rules,
          attackers,
          archers,
          { ...plains, wallPct: 140, wallLevel },
          seedRng(s),
        );
        // The attackers' strength after the first exchange (later rounds blur it).
        n += r.strength[1]!.attacker;
      }
      return n;
    };
    expect(rules.wallMissilePct[0]).toBe(0);
    // Less strength left is more harm done; higher walls never help less.
    expect(lost(5)).toBeLessThan(lost(0));
    expect(lost(5)).toBeLessThanOrEqual(lost(3));
    expect(lost(3)).toBeLessThanOrEqual(lost(1));
    expect(lost(1)).toBeLessThanOrEqual(lost(0));
    const r = resolveBattle(
      rules,
      attackers,
      archers,
      { ...plains, wallPct: 140, wallLevel: 2 },
      seedRng(1),
    );
    expect(r.events).toContainEqual({ kind: 'wallArchers', side: 'defender', round: 1 });
    // Without walls there is no bonus, whatever the level says.
    const field = resolveBattle(rules, attackers, archers, { ...plains, wallLevel: 3 }, seedRng(1));
    expect(field.events.some((e) => e.kind === 'wallArchers')).toBe(false);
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
