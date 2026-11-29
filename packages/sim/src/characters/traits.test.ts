import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RetinueFileSchema, TraitFileSchema } from '../data/schemas.ts';
import { buildWorld, type World } from '../economy/world.ts';
import { seedRng } from '../rng.ts';
import { testWorld } from '../testing/fixtures.ts';
import { evalCondition, parseCondition, type Cond } from './conditions.ts';
import type { CharacterState } from './state.ts';
import {
  MAX_RETINUE,
  changeTrait,
  effectiveAttrs,
  effectiveLifespan,
  runTriggers,
} from './traits.ts';

const read = (f: string) =>
  JSON.parse(readFileSync(new URL(`../../../../data/traits/${f}`, import.meta.url), 'utf8'));
const traits = TraitFileSchema.parse(read('traits.json'));
const retinue = RetinueFileSchema.parse(read('retinue.json'));
const base = testWorld();

function worldWith(t = traits, r = retinue): World {
  return {
    ...base,
    traits: buildWorldTraits(t, r).traits,
    retinue: buildWorldTraits(t, r).retinue,
  };
}
function buildWorldTraits(t: typeof traits, r: typeof retinue) {
  return buildWorld({
    rules: base.rules,
    settlements: [],
    buildings: [],
    units: [],
    resources: [],
    cultures: [],
    factions: [],
    activeSettlements: [],
    adjacency: [],
    seaLanes: [],
    traits: t,
    retinue: r,
  });
}

function person(attrs: Partial<CharacterState['attrs']> = {}): CharacterState {
  return {
    id: 'p',
    name: 'P',
    faction: 'alpha',
    female: false,
    birthYear: 970,
    deathYear: null,
    lifespan: 60,
    father: null,
    mother: null,
    spouse: null,
    dynasty: 'alpha',
    family: true,
    attrs: { command: 5, administration: 5, piety: 5, influence: 5, renown: 0, ...attrs },
    traits: {},
    retinue: [],
    adoptable: false,
  };
}

describe('the trigger language', () => {
  it('parses and evaluates comparisons, and, or, not and brackets', () => {
    const c = parseCondition('(age >= 30 && piety > 5) || !married');
    expect(evalCondition(c, { age: 30, piety: 6, married: 1 })).toBe(1);
    expect(evalCondition(c, { age: 29, piety: 6, married: 1 })).toBe(0);
    expect(evalCondition(c, { age: 29, piety: 6, married: 0 })).toBe(1);
    expect(evalCondition(parseCondition('renown <= -2'), { renown: -3 })).toBe(1);
  });

  it('rejects unknown variables and broken expressions (never eval)', () => {
    expect(() => parseCondition('gold > 5')).toThrow(/unknown variable/);
    expect(() => parseCondition('age >=')).toThrow();
    expect(() => parseCondition('age > 5 5')).toThrow();
    expect(() => parseCondition('process.exit()')).toThrow();
  });
});

/** Variables and constants mentioned in a condition, to search for satisfying values. */
function scan(c: Cond, vars: Set<string>, nums: Set<number>): void {
  if (c.k === 'var') vars.add(c.name);
  else if (c.k === 'num') nums.add(c.v);
  else if (c.k === 'not') scan(c.a, vars, nums);
  else {
    scan(c.a, vars, nums);
    scan(c.b, vars, nums);
  }
}

const ATTRS = ['command', 'administration', 'piety', 'influence', 'renown'] as const;

/** Finds one assignment that satisfies the condition and one that does not (attributes kept in range). */
function assignments(c: Cond): {
  yes: Record<string, number> | null;
  no: Record<string, number> | null;
} {
  const vars = new Set<string>();
  const nums = new Set<number>([0, 1]);
  scan(c, vars, nums);
  const values = [...new Set([...nums].flatMap((n) => [n - 1, n, n + 1]))].sort((a, b) => a - b);
  const names = [...vars].sort();
  let yes: Record<string, number> | null = null;
  let no: Record<string, number> | null = null;
  const inRange = (name: string, v: number) =>
    name === 'renown'
      ? v >= -5 && v <= 5
      : (ATTRS as readonly string[]).includes(name)
        ? v >= 0 && v <= 10
        : v >= 0;
  const walk = (i: number, cur: Record<string, number>) => {
    if (yes && no) return;
    if (i === names.length) {
      if (evalCondition(c, cur)) yes ??= { ...cur };
      else no ??= { ...cur };
      return;
    }
    for (const v of values) if (inRange(names[i]!, v)) walk(i + 1, { ...cur, [names[i]!]: v });
  };
  walk(0, {});
  return { yes, no };
}

describe('traits trigger as defined (brief §10 Phase 4)', () => {
  for (const t of traits) {
    t.triggers.forEach((trig, k) => {
      it(`${t.id} #${k + 1}: "${trig.if}" (${trig.when})`, () => {
        // A copy of the trait with only this trigger, at a 100% chance.
        const only = { ...t, opposes: [], triggers: [{ ...trig, chanceBp: 10000 }] };
        const w = worldWith([only], []);
        const { yes, no } = assignments(parseCondition(trig.if));
        expect(yes, 'some values must satisfy the condition').not.toBeNull();
        const start = (vals: Record<string, number>) => {
          const p = person(
            Object.fromEntries(ATTRS.filter((a) => a in vals).map((a) => [a, vals[a]!])),
          );
          // A losing trigger needs the trait to be present first.
          return trig.gain === -1 ? { ...p, traits: { [t.id]: 1 } } : p;
        };
        const fired = runTriggers(w, start(yes!), trig.when, yes!, seedRng(1)).character;
        expect(fired.traits[t.id] ?? 0).toBe(trig.gain === 1 ? 1 : 0);
        if (no) {
          const quiet = runTriggers(w, start(no), trig.when, no, seedRng(1)).character;
          expect(quiet.traits[t.id] ?? 0).toBe(trig.gain === 1 ? 0 : 1);
        }
      });
    });
  }
});

describe('trait levels, opposites and effects', () => {
  const w = worldWith();

  it('levels rise to the maximum and fall away', () => {
    let p = person();
    for (let i = 0; i < 5; i++) p = changeTrait(w, p, 'skilled_commander', 1).character;
    expect(p.traits['skilled_commander']).toBe(3);
    expect(effectiveAttrs(w, p).command).toBe(8);
    for (let i = 0; i < 3; i++) p = changeTrait(w, p, 'skilled_commander', -1).character;
    expect(p.traits['skilled_commander']).toBeUndefined();
  });

  it('gaining a trait wears down its opposite first', () => {
    let p: CharacterState = { ...person(), traits: { coward: 2 } };
    p = changeTrait(w, p, 'skilled_commander', 1).character;
    expect(p.traits).toEqual({ coward: 1 });
    p = changeTrait(w, p, 'skilled_commander', 1).character;
    expect(p.traits).toEqual({});
    p = changeTrait(w, p, 'skilled_commander', 1).character;
    expect(p.traits).toEqual({ skilled_commander: 1 });
  });

  it('attributes stay within 0–10 and lifespan follows health traits and retinue', () => {
    const p = { ...person({ command: 9 }), traits: { skilled_commander: 3, fond_of_wine: 2 } };
    expect(effectiveAttrs(w, p).command).toBe(10);
    expect(effectiveLifespan(w, p)).toBe(55);
    expect(effectiveLifespan(w, { ...p, retinue: ['physician'] })).toBe(59);
  });

  it('a retinue holds at most 8 members', () => {
    const full = { ...person(), retinue: retinue.slice(0, MAX_RETINUE).map((r) => r.id) };
    const always = retinue.map((r) => ({
      ...r,
      gainedBy: r.gainedBy.map((g) => ({ ...g, chanceBp: 10000 })),
    }));
    const res = runTriggers(
      worldWith([], always),
      full,
      'yearly',
      { age: 50, ruler: 1, atWar: 1 },
      seedRng(1),
    );
    expect(res.character.retinue).toHaveLength(MAX_RETINUE);
    const empty = runTriggers(
      worldWith([], always),
      person(),
      'yearly',
      { age: 50, ruler: 1, atWar: 1 },
      seedRng(1),
    );
    expect(empty.character.retinue.length).toBe(1);
  });
});

describe('culture and realm traits (Phase 6b)', () => {
  it('only characters of the listed culture or realm may gain them', async () => {
    const { traitAllowed } = await import('./traits.ts');
    const { testGame, testWorld } = await import('../testing/fixtures.ts');
    const world = testWorld();
    const s = testGame(world);
    const alpha = Object.values(s.characters).find((c) => c.faction === 'alpha')!;
    expect(traitAllowed(world, {}, alpha)).toBe(true);
    expect(traitAllowed(world, { factions: ['alpha'] }, alpha)).toBe(true);
    expect(traitAllowed(world, { factions: ['beta'] }, alpha)).toBe(false);
    expect(traitAllowed(world, { cultures: ['latin_west'] }, alpha)).toBe(true);
    expect(traitAllowed(world, { cultures: ['arab_andalusi'] }, alpha)).toBe(false);
  });
});
