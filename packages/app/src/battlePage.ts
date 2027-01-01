/**
 * Phase 13b (brief v3 Pillar D.2): the words of a battle page, its name and the turning points
 * in prose, written only from the battle record. Every choice among the phrasings is seeded by
 * the battle's turn and tile, so the same battle always reads the same. The phrasings live in
 * `locales/en.json` as numbered variants (`bpage.name.ford.0`, `.1`, …); this module counts them.
 */
import type { BattleRecord } from '@anno/sim';
import { hasKey, t } from '@anno/ui';

/** A small integer hash of the battle's turn and tile (display only, not the simulation's RNG). */
export function battleSeed(turn: number, tile: number): number {
  let h = 2166136261;
  for (const n of [turn, tile]) {
    h = Math.imul(h ^ (n & 0xffff), 16777619);
    h = Math.imul(h ^ (n >>> 16), 16777619);
  }
  return h >>> 0;
}

/** How many numbered variants a locale prefix has (`prefix.0`, `prefix.1`, …). */
export function variants(prefix: string): number {
  let n = 0;
  while (hasKey(`${prefix}.${n}`)) n++;
  return n;
}

/** One of a prefix's variants, chosen by the seed and a salt (so sentences vary independently). */
function pick(prefix: string, seed: number, salt: number, params: Record<string, string | number>) {
  const n = Math.max(1, variants(prefix));
  const h = Math.imul((seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0, 2654435761) >>> 0;
  return t(`${prefix}.${(h >>> 7) % n}`, params);
}

/** The ground a field battle was fought on, as a naming family. */
export function groundOf(terrain: string | null): string {
  switch (terrain) {
    case 'hills':
      return 'hills';
    case 'mountains':
    case 'high_mountains':
      return 'mountains';
    case 'forest':
    case 'jungle':
      return 'forest';
    case 'marsh':
      return 'marsh';
    case 'desert':
      return 'desert';
    case 'steppe':
      return 'steppe';
    case 'tundra':
    case 'ice':
      return 'cold';
    default:
      return 'field';
  }
}

export interface BattleWords {
  /** The settlement's name, or the nearest place for a field battle. */
  place: string;
  attacker: string;
  defender: string;
  /** Realm names of armies that joined, by owner id. */
  nameOf: (factionId: string) => string;
  terrain: string | null;
  river: boolean;
  seed: number;
}

/** A short descriptive name: "The Battle of the Ford at Serres", "The Sally from Nicaea", … */
export function battleName(e: BattleRecord, w: BattleWords): string {
  const params = { place: w.place };
  if (e.kind === 'assault')
    return pick(
      e.winner === 'defender' ? 'bpage.name.assaultHeld' : 'bpage.name.assault',
      w.seed,
      0,
      params,
    );
  if (e.kind === 'sally') return pick('bpage.name.sally', w.seed, 0, params);
  if (e.kind === 'sea') return pick('bpage.name.sea', w.seed, 0, params);
  if (e.kind === 'relief')
    return pick(
      e.winner === 'attacker' ? 'bpage.name.relief' : 'bpage.name.reliefFailed',
      w.seed,
      0,
      params,
    );
  const river = w.river || e.events.some((x) => x.kind === 'riverHeld');
  return pick(`bpage.name.${river ? 'ford' : groundOf(w.terrain)}`, w.seed, 0, params);
}

const fmt = (n: number) => n.toLocaleString('en');
const total = (u: BattleRecord['attackerUnits'], k: 'men' | 'lost') =>
  u.reduce((n, x) => n + x[k], 0);

/** Event kinds that open the fight; told in the order they happened, as the budget allows. */
const EARLY = [
  'wallArchers',
  'flanked',
  'volleys',
  'charge',
  'elephantsScaredHorse',
  'camelsScaredHorse',
  'rodeDown',
  'spearsHeld',
] as const;

/**
 * The turning points in 3 to 6 sentences: who brought how many, who joined, the key events by
 * round, how it ended, the losses (plainly) and what followed.
 */
export function battleProse(e: BattleRecord, w: BattleWords): string[] {
  const s = w.seed;
  const nameOfSide = (side: 'attacker' | 'defender') =>
    side === 'attacker' ? w.attacker : w.defender;
  const foeOf = (side: 'attacker' | 'defender') => (side === 'attacker' ? w.defender : w.attacker);
  const winner = nameOfSide(e.winner);
  const loser = foeOf(e.winner);
  const aMen = total(e.attackerUnits, 'men');
  const dMen = total(e.defenderUnits, 'men');
  const base = {
    place: w.place,
    attacker: w.attacker,
    defender: w.defender,
    winner,
    loser,
    rounds: e.rounds,
    aMen: fmt(aMen),
    dMen: fmt(dMen),
    aLost: fmt(total(e.attackerUnits, 'lost')),
    dLost: fmt(total(e.defenderUnits, 'lost')),
  };
  const ev = (x: BattleRecord['events'][number], salt: number) =>
    pick(`bpage.p.ev.${x.kind}`, s, salt, {
      ...base,
      side: nameOfSide(x.side),
      foe: foeOf(x.side),
      round: x.round,
    });

  const open = pick(`bpage.p.open.${e.kind}`, s, 1, base);

  // Armies that joined from next to the battle, in one sentence.
  let joined: string | null = null;
  const list = e.joined ?? [];
  if (list.length) {
    const whoOn = (side: 'attacker' | 'defender') => {
      const counts = new Map<string, number>();
      for (const j of list)
        if (j.side === side) counts.set(j.owner, (counts.get(j.owner) ?? 0) + 1);
      return [...counts]
        .map(([owner, n]) => (n > 1 ? `${w.nameOf(owner)} (${n})` : w.nameOf(owner)))
        .join(', ');
    };
    const [forA, forD] = [whoOn('attacker'), whoOn('defender')];
    joined =
      forA && forD
        ? pick('bpage.p.joinedBoth', s, 2, { ...base, whoA: forA, whoD: forD, count: list.length })
        : pick(list.length > 1 ? 'bpage.p.joinedMany' : 'bpage.p.joinedOne', s, 2, {
            ...base,
            side: nameOfSide(forA ? 'attacker' : 'defender'),
            who: forA || forD,
            count: list.length,
          });
  }

  // How it ended: a rout or a stalemate (or, for records without events, a plain verdict).
  const closer =
    e.events.find((x) => x.kind === 'rout') ?? e.events.find((x) => x.kind === 'stalemate');
  const close = closer
    ? ev(closer, 3)
    : pick(e.decisive ? 'bpage.p.end.decisive' : 'bpage.p.end.close', s, 3, base);

  // What made the difference at the end: walls or a river held, or a pursuit.
  const holder =
    e.events.find((x) => x.kind === 'wallsHeld') ??
    e.events.find((x) => x.kind === 'riverHeld') ??
    e.events.find((x) => x.kind === 'pursuit');
  const hold = holder ? ev(holder, 4) : null;

  const losses = pick('bpage.p.losses', s, 5, base);
  // (A sally that is "held" was thrown back: the town's side is the attacker there.)
  const after = e.kind === 'sally' && e.outcome === 'held' ? 'siege-begun' : e.outcome;
  const out = pick(`bpage.p.out.${after}`, s, 6, base);

  // The opening events, in round order, as far as six sentences allow.
  const budget = 6 - 4 - (joined ? 1 : 0) - (hold ? 1 : 0);
  const seen = new Set<string>();
  const early: string[] = [];
  for (const x of [...e.events].sort((a, b) => a.round - b.round)) {
    if (early.length >= budget) break;
    if (!(EARLY as readonly string[]).includes(x.kind)) continue;
    const key = `${x.kind}|${x.side}`;
    if (seen.has(key)) continue;
    seen.add(key);
    early.push(ev(x, 7 + early.length));
  }

  return [open, ...(joined ? [joined] : []), ...early, close, ...(hold ? [hold] : []), losses, out];
}

/** A short line for the diagram's timeline, one per event kind. */
export function eventCaption(
  x: BattleRecord['events'][number],
  attacker: string,
  defender: string,
): string {
  const side = x.side === 'attacker' ? attacker : defender;
  const foe = x.side === 'attacker' ? defender : attacker;
  return t(`bpage.ev.${x.kind}`, { side, foe, round: x.round });
}
