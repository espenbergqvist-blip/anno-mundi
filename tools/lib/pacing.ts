/**
 * Pacing measures for the long runs (Phase 15b; Build Prompt v3, Pillar F item 6):
 * - **quiet turns**: for each realm a player can choose, the share of turns in which nothing
 *   notable touched it (no war or peace, battle, siege, capture, riot or revolt, new ruler, realm
 *   event, offer, ambition step, crisis, technology, town growing, plague, famine or bankruptcy);
 *   and the longest quiet stretch;
 * - **collapses**: realms that held at least `COLLAPSE_MIN` towns and then lost half of their peak
 *   within `COLLAPSE_WINDOW` turns (overextension spirals);
 * - **the largest realm's share of all towns** at a given year (snowballing; plan: under 25% by 1350).
 */
import { sortedIds, type GameEvent, type GameState } from '@anno/sim';

/** Events that count as something happening to a realm (routine ones such as a finished building do not). */
export const NOTABLE = new Set([
  'WarDeclared',
  'PeaceMade',
  'SettlementCaptured',
  'Battle',
  'SiegeBegun',
  'Revolt',
  'Riot',
  'Succession',
  'StoryOffered',
  'OfferReceived',
  'AllyCalled',
  'AmbitionStep',
  'CrisisWarning',
  'TechAcquired',
  'TierUp',
  'PlagueSpread',
  'Starvation',
  'Bankruptcy',
  'SanctionedWarDeclared',
  'WorldEvent',
]);
/**
 * Whether an event counts. A realm event the computer answers at once (`StoryResolved`, not by
 * default) is what a player would see as a choice offered, so it counts too.
 */
export const notable = (e: GameEvent): boolean =>
  NOTABLE.has(e.type) ||
  (e.type === 'StoryResolved' && !(e as unknown as { byDefault: boolean }).byDefault);

/** Event fields that may name a realm. */
const FIELDS = [
  'faction',
  'owner',
  'attacker',
  'defender',
  'by',
  'target',
  'from',
  'to',
  'a',
  'b',
  'winner',
  'newOwner',
  'oldOwner',
  'factionId',
  'threatened',
  'called',
];

/** The realms an event touches. */
export function realmsOf(e: GameEvent): string[] {
  const out: string[] = [];
  const rec = e as unknown as Record<string, unknown>;
  for (const k of FIELDS) {
    const v = rec[k];
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) for (const x of v) if (typeof x === 'string') out.push(x);
  }
  return out;
}

export const COLLAPSE_MIN = 8;
export const COLLAPSE_WINDOW = 50;
/** Towns held are sampled every this many turns for the collapse check. */
const SAMPLE = 5;

export interface PacingResult {
  /** Quiet share of realm-turns, percent, per 100 turns. */
  quietPctPer100: number[];
  /** Median over the watched realms of their longest quiet stretch (turns). */
  medianLongestQuiet: number;
  /** Realms that lost half their peak within the window, with the turn it happened. */
  collapses: string[];
  /** Largest realm's share of all towns at `shareYear`, percent, and who. */
  shareAtYear: { year: number; pct: number; realm: string } | null;
}

export class PacingTracker {
  private quiet: number[] = [];
  private watched: number[] = [];
  private stretch = new Map<string, number>();
  private longest = new Map<string, number>();
  private history = new Map<string, { turn: number; n: number }[]>();
  private collapsed = new Set<string>();
  readonly collapses: string[] = [];
  private share: PacingResult['shareAtYear'] = null;

  constructor(
    private readonly realms: readonly string[],
    private readonly shareYear: number,
  ) {}

  /** After each turn: the state it ended in, its year, and its events. */
  observe(turn: number, year: number, s: GameState, events: readonly GameEvent[]) {
    const touched = new Set<string>();
    for (const e of events) if (notable(e)) for (const f of realmsOf(e)) touched.add(f);
    const block = Math.floor((turn - 1) / 100);
    for (const f of this.realms) {
      if (!s.factions[f]) continue;
      this.watched[block] = (this.watched[block] ?? 0) + 1;
      if (touched.has(f)) {
        this.stretch.set(f, 0);
        continue;
      }
      this.quiet[block] = (this.quiet[block] ?? 0) + 1;
      const run = (this.stretch.get(f) ?? 0) + 1;
      this.stretch.set(f, run);
      if (run > (this.longest.get(f) ?? 0)) this.longest.set(f, run);
    }
    if (turn % SAMPLE === 0) {
      const count: Record<string, number> = {};
      for (const id of sortedIds(s.settlements)) {
        const o = s.settlements[id]!.owner;
        if (o !== 'independent') count[o] = (count[o] ?? 0) + 1;
      }
      for (const f of sortedIds(s.factions)) {
        const list = this.history.get(f) ?? [];
        list.push({ turn, n: count[f] ?? 0 });
        while (list.length && list[0]!.turn < turn - COLLAPSE_WINDOW) list.shift();
        this.history.set(f, list);
        if (this.collapsed.has(f)) continue;
        const peak = list.reduce((m, x) => Math.max(m, x.n), 0);
        if (peak >= COLLAPSE_MIN && (count[f] ?? 0) * 2 <= peak) {
          this.collapsed.add(f);
          this.collapses.push(`${f}@${turn} (${peak}→${count[f] ?? 0})`);
        }
      }
    }
    if (this.share === null && year >= this.shareYear) {
      const count: Record<string, number> = {};
      let total = 0;
      for (const id of sortedIds(s.settlements)) {
        const st = s.settlements[id]!;
        if (st.dormant) continue;
        total++;
        if (st.owner !== 'independent') count[st.owner] = (count[st.owner] ?? 0) + 1;
      }
      let best = { pct: 0, realm: '—' };
      for (const f of sortedIds(count)) {
        const pct = Math.round((count[f]! * 100) / Math.max(1, total));
        if (pct > best.pct) best = { pct, realm: f };
      }
      this.share = { year, ...best };
    }
  }

  result(): PacingResult {
    const longest = this.realms.map((f) => this.longest.get(f) ?? 0).sort((a, b) => a - b);
    return {
      quietPctPer100: this.watched.map((w, i) =>
        Math.round(((this.quiet[i] ?? 0) * 100) / Math.max(1, w)),
      ),
      medianLongestQuiet: longest[Math.floor(longest.length / 2)] ?? 0,
      collapses: [...this.collapses],
      shareAtYear: this.share,
    };
  }
}
