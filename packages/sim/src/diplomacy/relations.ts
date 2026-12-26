/**
 * Diplomatic relations (brief §5.10). War is recorded in `state.wars` (as
 * since Phase 3); every other stance and every treaty item lives in
 * `state.relations`, one record per pair of factions (key "a|b", a < b).
 */
import type { GameState } from '../state.ts';
import type { Memory } from './memory.ts';
import { sortedIds } from '../util/sortedIds.ts';
import { derivedCache, remembered, sameList } from '../util/verify.ts';

export type DiplomaticStance =
  'war' | 'neutral' | 'ceasefire' | 'peace' | 'alliance' | 'overlordship';

export interface AnnualPayment {
  from: string;
  to: string;
  /** Coin per year. */
  amount: number;
  /** Last year paid; null = until cancelled. */
  untilYear: number | null;
}

export interface Relation {
  /** Peace-time stance; war overrides it while the pair is in `state.wars`. */
  stance: Exclude<DiplomaticStance, 'war'>;
  sinceTurn: number;
  /** Ceasefire: the turn it lapses back to neutral. */
  ceasefireUntil: number | null;
  /** Overlordship: which side is the overlord (the other is the vassal). */
  overlord: string | null;
  tradeRights: boolean;
  /** Factions that grant the other military access. */
  access: string[];
  /** Shared sight (fog of war). */
  mapInfo: boolean;
  payments: AnnualPayment[];
  /** Marriages between the two houses (each adds attitude). */
  marriages: number;
  /** What each side remembers about the other (Phase 15a; replaced the single grievance). */
  memories: Record<string, Memory[]>;
  /** The turn their last war ended (recent wars sour attitude). */
  lastWarTurn: number | null;
}

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function emptyRelation(turn: number): Relation {
  return {
    stance: 'neutral',
    sinceTurn: turn,
    ceasefireUntil: null,
    overlord: null,
    tradeRights: false,
    access: [],
    mapInfo: false,
    payments: [],
    marriages: 0,
    memories: {},
    lastWarTurn: null,
  };
}

export function relationOf(state: GameState, a: string, b: string): Relation {
  return state.relations[pairKey(a, b)] ?? emptyRelation(0);
}

export function withRelation(
  state: GameState,
  a: string,
  b: string,
  change: (r: Relation) => Relation,
): GameState {
  const key = pairKey(a, b);
  return {
    ...state,
    relations: {
      ...state.relations,
      [key]: change(state.relations[key] ?? emptyRelation(state.meta.turn)),
    },
  };
}

export function stanceOf(state: GameState, a: string, b: string): DiplomaticStance {
  if (state.wars.includes(pairKey(a, b))) return 'war';
  return relationOf(state, a, b).stance;
}

/** The overlord of a vassal, if any. */
export function overlordOf(state: GameState, vassal: string): string | null {
  for (const key of sortedIds(state.relations)) {
    const r = state.relations[key]!;
    if (r.stance !== 'overlordship' || !r.overlord) continue;
    const [a, b] = key.split('|') as [string, string];
    const other = r.overlord === a ? b : a;
    if (other === vassal) return r.overlord;
  }
  return null;
}

export function vassalsOf(state: GameState, overlord: string): string[] {
  const out: string[] = [];
  for (const key of sortedIds(state.relations)) {
    const r = state.relations[key]!;
    if (r.stance !== 'overlordship' || r.overlord !== overlord) continue;
    const [a, b] = key.split('|') as [string, string];
    out.push(a === overlord ? b : a);
  }
  return out;
}

export function alliesOf(state: GameState, f: string): readonly string[] {
  return alliances(state).get(f) ?? NO_ALLIES;
}

const NO_ALLIES: readonly string[] = Object.freeze([]);
const allianceMaps = derivedCache<object, WeakMap<object, Map<string, readonly string[]>>>();

/**
 * Every realm's allies, each list in the order of the relation keys (as the old one-realm scan
 * gave them). Speed pass 3: worked out once per relations record and wars list, instead of a
 * scan of every pair of realms, splitting each key, for every question.
 */
function alliances(state: GameState): ReadonlyMap<string, readonly string[]> {
  let byWars = allianceMaps.get(state.relations);
  if (!byWars) allianceMaps.set(state.relations, (byWars = new WeakMap()));
  return remembered(
    byWars,
    state.wars,
    () => {
      const out = new Map<string, string[]>();
      const add = (f: string, ally: string) => {
        const list = out.get(f);
        if (list) list.push(ally);
        else out.set(f, [ally]);
      };
      for (const key of sortedIds(state.relations)) {
        if (state.relations[key]!.stance !== 'alliance' || state.wars.includes(key)) continue;
        const [a, b] = key.split('|') as [string, string];
        add(a, b);
        add(b, a);
      }
      for (const list of out.values()) Object.freeze(list);
      return out as Map<string, readonly string[]>;
    },
    (x, y) => x.size === y.size && [...x].every(([k, v]) => sameList(v, y.get(k) ?? [])),
    'alliances',
  );
}

/** May `mover`'s armies enter `owner`'s land without being at war? */
export function mayEnter(state: GameState, mover: string, owner: string): boolean {
  if (mover === owner || owner === 'independent') return true;
  const key = pairKey(mover, owner);
  if (state.wars.includes(key)) return true;
  // Phase 18d (R8): realms that march, pay or have promised let a holy war's armies pass.
  if (
    state.sanctionedWars.length &&
    state.sanctionedWars.some(
      (w) =>
        !w.spoils &&
        w.joiners.includes(mover) &&
        ['join', 'pay', 'promise'].includes(w.answers[owner] ?? ''),
    )
  )
    return true;
  const r = state.relations[key];
  if (!r) return false;
  return r.stance === 'alliance' || r.stance === 'overlordship' || r.access.includes(owner);
}

export function tradeAllowed(state: GameState, a: string, b: string): boolean {
  if (a === b) return true;
  if (a === 'independent' || b === 'independent') return true;
  const key = pairKey(a, b);
  if (state.wars.includes(key)) return false;
  const r = state.relations[key];
  return !!r && (r.tradeRights || r.stance === 'alliance' || r.stance === 'overlordship');
}

export function sharesMap(state: GameState, a: string, b: string): boolean {
  const r = state.relations[pairKey(a, b)];
  return !!r && !state.wars.includes(pairKey(a, b)) && (r.mapInfo || r.stance === 'alliance');
}

export type ReputationLabel =
  'untrustworthy' | 'dubious' | 'neutral' | 'reliable' | 'trustworthy' | 'exemplary';

/** Reputation −100 … +100 in words (brief §5.10: Untrustworthy … Exemplary). */
export function reputationLabel(rep: number): ReputationLabel {
  if (rep <= -60) return 'untrustworthy';
  if (rep <= -20) return 'dubious';
  if (rep < 20) return 'neutral';
  if (rep < 50) return 'reliable';
  if (rep < 80) return 'trustworthy';
  return 'exemplary';
}

export function changeReputation(state: GameState, f: string, delta: number): GameState {
  const now = state.reputation[f] ?? 0;
  return {
    ...state,
    reputation: { ...state.reputation, [f]: Math.max(-100, Math.min(100, now + delta)) },
  };
}
