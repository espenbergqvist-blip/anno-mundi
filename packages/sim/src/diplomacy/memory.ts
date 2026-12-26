/**
 * Rulers with memory (Phase 15a; Build Prompt v3, Pillar F item 3). Each realm remembers what
 * another realm did to it: grudges (a war declared, a town taken or sacked, a treaty broken, an
 * assassination) and gratitude (defended in war, a gift, a town given). Every memory keeps its
 * reason, its place and its turn, so Diplomacy can say "remembers that you took Antioch".
 * Memories fade every year, at a speed set by the ruler's temperament (from their traits), and
 * a new ruler lets part of the old quarrels go. They are integers and kept in sorted order.
 */
import type { World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { sortedIds } from '../util/sortedIds.ts';
import { pairKey, withRelation } from './relations.ts';

export const GRUDGE_KINDS = [
  'warDeclared',
  'treatyBroken',
  'landTaken',
  'sacked',
  'assassination',
  'event',
  'holySite',
  'quarrel',
  'leftFaith',
  'old',
] as const;
export const GRATITUDE_KINDS = ['defended', 'gift', 'landGiven'] as const;
export type MemoryKind = (typeof GRUDGE_KINDS)[number] | (typeof GRATITUDE_KINDS)[number];

export interface Memory {
  kind: MemoryKind;
  /** Signed: below zero a grudge, above zero gratitude (attitude points). */
  amount: number;
  /** The turn it happened. */
  turn: number;
  /** The settlement concerned, if any. */
  place?: string;
}

export interface MemoryRules {
  /** Attitude points per kind (grudges as positive numbers; the sign comes from the kind). */
  warDeclared: number;
  treatyBroken: number;
  landTaken: number;
  sacked: number;
  /** Owner request (23 December 2026): a town's people massacred (stored as a `sacked` memory). */
  massacred: number;
  /** A ruler or general killed by the other's assassin; an assassin caught trying. */
  assassination: number;
  assassinCaught: number;
  defended: number;
  landGiven: number;
  /** Gratitude for a gift: points per turn of the receiver's income given. */
  giftPerTurnIncome: number;
  giftCap: number;
  /** Points a grudge and a kindness fade each year, for a steady temperament. */
  grudgeDecay: number;
  gratitudeDecay: number;
  /** Fading speed, percent of the steady speed, for [forgiving or loyal, vengeful or fickle]. */
  softPct: number;
  hardPct: number;
  /** Share of every memory a new ruler lets go, percent. */
  successionForgetPct: number;
  /** Most memories one realm keeps about another (the weakest go first). */
  maxPerPair: number;
  /** Total grudges and total gratitude are each capped at this many attitude points. */
  cap: number;
}

export const DEFAULT_MEMORY_RULES: MemoryRules = {
  warDeclared: 25,
  treatyBroken: 15,
  landTaken: 15,
  sacked: 30,
  massacred: 80,
  assassination: 30,
  assassinCaught: 20,
  defended: 25,
  landGiven: 20,
  giftPerTurnIncome: 5,
  giftCap: 30,
  grudgeDecay: 5,
  gratitudeDecay: 4,
  softPct: 200,
  hardPct: 50,
  successionForgetPct: 30,
  maxPerPair: 12,
  cap: 100,
};

const GRUDGE = new Set<string>(GRUDGE_KINDS);
export const isGrudge = (k: MemoryKind) => GRUDGE.has(k);

/** How a realm's ruler holds grudges and remembers kindness, from their traits. */
export interface Temperament {
  grudges: 'forgiving' | 'steady' | 'vengeful';
  gratitude: 'loyal' | 'steady' | 'fickle';
}

export function temperamentOf(world: World, s: GameState, faction: string): Temperament {
  const rulerId = s.courts[faction]?.ruler;
  const ruler = rulerId ? s.characters[rulerId] : undefined;
  let grudge = 0;
  let thanks = 0;
  if (ruler)
    for (const t of sortedIds(ruler.traits)) {
      const def = world.traits[t];
      grudge += def?.temperament?.grudge ?? 0;
      thanks += def?.temperament?.gratitude ?? 0;
    }
  return {
    grudges: grudge > 0 ? 'forgiving' : grudge < 0 ? 'vengeful' : 'steady',
    gratitude: thanks > 0 ? 'loyal' : thanks < 0 ? 'fickle' : 'steady',
  };
}

/** What `of` remembers about `toward`, most recent first. */
export function memoriesOf(s: GameState, of: string, toward: string): Memory[] {
  const r = s.relations[pairKey(of, toward)];
  return [...(r?.memories?.[of] ?? [])].sort((a, b) => b.turn - a.turn);
}

/** Adds a memory `of` keeps about `about` (amount signed by kind; zero is ignored). */
export function remember(
  world: World,
  s: GameState,
  of: string,
  about: string,
  kind: MemoryKind,
  points: number,
  place?: string,
): GameState {
  if (of === about || of === 'independent' || about === 'independent') return s;
  if (!s.factions[of] || !s.factions[about]) return s;
  const size = Math.abs(Math.trunc(points));
  if (size === 0) return s;
  const m: Memory = {
    kind,
    amount: isGrudge(kind) ? -size : size,
    turn: s.meta.turn,
    ...(place ? { place } : {}),
  };
  const max = (world.memory ?? DEFAULT_MEMORY_RULES).maxPerPair;
  return withRelation(s, of, about, (r) => {
    let list = [...(r.memories?.[of] ?? []), m];
    if (list.length > max) {
      // The weakest memory goes first; among equals, the oldest.
      let weakest = 0;
      for (let i = 1; i < list.length; i++) {
        const a = Math.abs(list[i]!.amount);
        const b = Math.abs(list[weakest]!.amount);
        if (a < b || (a === b && list[i]!.turn < list[weakest]!.turn)) weakest = i;
      }
      list = list.filter((_, i) => i !== weakest);
    }
    return { ...r, memories: { ...(r.memories ?? {}), [of]: list } };
  });
}

/** Forgets what `of` remembers about `about` of one kind at one place (a wrong put right). */
export function forget(
  s: GameState,
  of: string,
  about: string,
  kind: MemoryKind,
  place: string,
): GameState {
  const r = s.relations[pairKey(of, about)];
  const list = r?.memories?.[of];
  if (!list || !list.some((m) => m.kind === kind && m.place === place)) return s;
  return withRelation(s, of, about, (x) => ({
    ...x,
    memories: {
      ...(x.memories ?? {}),
      [of]: list.filter((m) => !(m.kind === kind && m.place === place)),
    },
  }));
}

/** Attitude from memories, one part per kind (grudges and gratitude each capped). */
export function memoryParts(
  world: World,
  s: GameState,
  of: string,
  toward: string,
): { key: string; value: number }[] {
  const cap = (world.memory ?? DEFAULT_MEMORY_RULES).cap;
  const byKind = new Map<MemoryKind, number>();
  for (const m of s.relations[pairKey(of, toward)]?.memories?.[of] ?? [])
    byKind.set(m.kind, (byKind.get(m.kind) ?? 0) + m.amount);
  let grudges = 0;
  let thanks = 0;
  const out: { key: string; value: number }[] = [];
  for (const kind of [...GRUDGE_KINDS, ...GRATITUDE_KINDS]) {
    const v = byKind.get(kind);
    if (!v) continue;
    // Each side's total stops at the cap; the last kinds give way.
    const room = v < 0 ? cap + grudges : cap - thanks;
    const take = v < 0 ? Math.max(v, -room) : Math.min(v, room);
    if (v < 0) grudges += take;
    else thanks += take;
    if (take !== 0) out.push({ key: `memory.${kind}`, value: take });
  }
  return out;
}

function fade(m: Memory, points: number): Memory | null {
  const size = Math.abs(m.amount) - points;
  if (size <= 0) return null;
  return { ...m, amount: m.amount < 0 ? -size : size };
}

/** Once a year: every memory fades by its keeper's temperament. */
export function fadeMemories(world: World, s: GameState): GameState {
  const rules = world.memory ?? DEFAULT_MEMORY_RULES;
  const speed = (base: number, soft: boolean, hard: boolean) =>
    Math.max(1, Math.trunc((base * (soft ? rules.softPct : hard ? rules.hardPct : 100)) / 100));
  const temper = new Map<string, Temperament>();
  const of = (f: string) => {
    let t = temper.get(f);
    if (!t) temper.set(f, (t = temperamentOf(world, s, f)));
    return t;
  };
  let relations = s.relations;
  for (const key of sortedIds(s.relations)) {
    const r = s.relations[key]!;
    if (!r.memories) continue;
    const next: Record<string, Memory[]> = {};
    for (const f of sortedIds(r.memories)) {
      const t = of(f);
      const grudge = speed(rules.grudgeDecay, t.grudges === 'forgiving', t.grudges === 'vengeful');
      const thanks = speed(rules.gratitudeDecay, t.gratitude === 'fickle', t.gratitude === 'loyal');
      const kept: Memory[] = [];
      for (const m of r.memories[f]!) {
        const after = fade(m, m.amount < 0 ? grudge : thanks);
        if (after) kept.push(after);
      }
      if (kept.length) next[f] = kept;
    }
    if (relations === s.relations) relations = { ...s.relations };
    relations[key] = { ...r, memories: next };
  }
  return relations === s.relations ? s : { ...s, relations };
}

/** A new ruler lets part of the realm's old memories go (quarrels and debts alike). */
export function newRulerForgets(world: World, s: GameState, faction: string): GameState {
  const pct = (world.memory ?? DEFAULT_MEMORY_RULES).successionForgetPct;
  let out = s;
  for (const key of sortedIds(s.relations)) {
    const list = s.relations[key]!.memories?.[faction];
    if (!list?.length) continue;
    const [a, b] = key.split('|') as [string, string];
    const kept = list
      .map((m) => fade(m, Math.trunc((Math.abs(m.amount) * pct) / 100)))
      .filter((m): m is Memory => m !== null);
    out = withRelation(out, a, b, (r) => ({
      ...r,
      memories: { ...(r.memories ?? {}), [faction]: kept },
    }));
  }
  return out;
}

/** Gratitude points for a gift of `amount` coin to a realm with that income per turn. */
export function giftGratitude(world: World, amount: number, incomePerTurn: number): number {
  const rules = world.memory ?? DEFAULT_MEMORY_RULES;
  const income = Math.max(100, incomePerTurn);
  return Math.min(rules.giftCap, Math.trunc((amount * rules.giftPerTurnIncome) / income));
}

export function memoryRulesFrom(balance: Record<string, { value: unknown }>): MemoryRules {
  const out = { ...DEFAULT_MEMORY_RULES };
  const keys = sortedIds(DEFAULT_MEMORY_RULES as unknown as Record<string, number>);
  for (const k of keys as (keyof MemoryRules)[]) {
    const e = balance[`memory.${k}`];
    if (!e) throw new Error(`balance.json is missing "memory.${k}"`);
    out[k] = e.value as number;
  }
  return out;
}
