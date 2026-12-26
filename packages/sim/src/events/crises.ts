/**
 * Era crises (Phase 15a; Build Prompt v3, Pillar F item 2). A crisis is a world event that comes
 * with warning, choice and aftermath, in four stages:
 * 1. **warning**: in its window, the crisis may be announced (a yearly chance). The realms that
 *    hold land in its region are threatened; for the crusades, realms of the calling faith are
 *    called. Each chooses how to prepare: computer realms at once, players with a command.
 * 2. **outbreak**, `warningYears` later: the world event fires (a new power, the crusader host,
 *    the plague, the cold) and the preparations take effect.
 * 3. **raging** for `ragingYears`: a horde is reinforced each year; the plague rages and spreads.
 * 4. **aftermath** for `aftermathYears`: the survivors' bonus, if any.
 * Owner decision: historically brutal, scaled by difficulty (`crisis.severityPct`). Preparing
 * clearly helps: fortified towns are not taken by the new power and gain defenders; a realm that
 * submits pays tribute and is left in peace; quarantine slows the plague and care lessens it.
 */
import { z } from 'zod';
import {
  dateOfTurn,
  opensYear,
  perTurnToYearly,
  turnsForYears,
  yearlyPerTurn,
} from '../calendar.ts';
import type { Crisis } from '../data/schemas.ts';
import { pairKey, withRelation } from '../diplomacy/relations.ts';
import type { World } from '../economy/world.ts';
import { settlementsOf } from '../indexes.ts';
import { startWar } from '../military/war.ts';
import { rollBp, type RngState } from '../rng.ts';
import { changeStanding } from '../religion/religion.ts';
import { DIFFICULTIES, type GameState } from '../state.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import { fireWorldEvent, type WorldEventLog } from './world.ts';

export type CrisisStage = 'warned' | 'raging' | 'aftermath' | 'over';

export interface CrisisRun {
  stage: CrisisStage;
  warnedTurn: number;
  /** The turn the next stage begins. */
  nextTurn: number;
  /** Realms threatened, and realms called (crusades), when it was announced. */
  threatened: string[];
  called: string[];
  /** Each realm's choice (a realm without one has not chosen yet). */
  prepared: Record<string, string>;
  /** The new power it raised, if any. */
  power: string | null;
}
export type CrisisState = Record<string, CrisisRun>;

export const PrepareForCrisisSchema = z
  .object({
    type: z.literal('PrepareForCrisis'),
    factionId: z.string(),
    crisis: z.string(),
    choice: z.string(),
  })
  .strict();
export type PrepareForCrisis = z.infer<typeof PrepareForCrisisSchema>;

export type CrisisEvent =
  | {
      type: 'CrisisWarning';
      crisis: string;
      threatened: string[];
      called: string[];
      outbreakYear: number;
    }
  | { type: 'CrisisPrepared'; crisis: string; faction: string; choice: string; byDefault: boolean }
  | { type: 'CrisisOutbreak'; crisis: string; power: string | null }
  | { type: 'CrisisEnded'; crisis: string };

export interface CrisisRules {
  /** Severity by difficulty (easy, normal, hard, very hard), percent. */
  severityPct: readonly number[];
  /** Plague: loss multiplier for a realm that cares for the sick, and spread multiplier for one in quarantine, percent. */
  carePct: number;
  quarantinePct: number;
  /** Fortify: extra defending units per town in the region. */
  fortifyUnits: number;
  /** Submit: yearly tribute to the new power, percent of the realm's yearly income, and for how many years. */
  tributePct: number;
  tributeYears: number;
  /** Crusade: units the host gains per realm that answers the call, and the standing it earns or loses. */
  answerUnits: number;
  answerStanding: number;
  stayStanding: number;
}
export const DEFAULT_CRISIS_RULES: CrisisRules = {
  severityPct: [60, 100, 115, 130],
  carePct: 60,
  quarantinePct: 30,
  fortifyUnits: 2,
  tributePct: 20,
  tributeYears: 10,
  answerUnits: 2,
  answerStanding: 10,
  stayStanding: 3,
};
export function crisisRulesFrom(balance: Record<string, { value: unknown }>): CrisisRules {
  const out = { ...DEFAULT_CRISIS_RULES } as Record<string, unknown>;
  for (const k of sortedIds(DEFAULT_CRISIS_RULES as unknown as Record<string, unknown>)) {
    const e = balance[`crisis.${k}`];
    if (!e) throw new Error(`balance.json is missing "crisis.${k}"`);
    out[k] = e.value;
  }
  return out as unknown as CrisisRules;
}

const rulesOf = (world: World) => world.crisisRules ?? DEFAULT_CRISIS_RULES;
const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
const runs = (s: GameState): CrisisState => s.crises ?? {};
const isHuman = (s: GameState, f: string) => s.players.some((p) => p.factionId === f);

/** Severity of crises in this game, percent (owner decision: brutal, softened on Easy). */
export function severityOf(world: World, s: GameState): number {
  const i = DIFFICULTIES.indexOf(s.rules.difficulty);
  return rulesOf(world).severityPct[i] ?? 100;
}

/** Whether a settlement lies in a crisis's region. */
export function inRegion(world: World, c: Crisis, sid: string): boolean {
  const st = world.settlements[sid];
  if (!st) return false;
  const r = c.region;
  return st.lon >= r.minLon && st.lon <= r.maxLon && st.lat >= r.minLat && st.lat <= r.maxLat;
}

/** The realms a crisis threatens and the realms it calls, as things stand. */
export function crisisRealms(
  world: World,
  s: GameState,
  c: Crisis,
): { threatened: string[]; called: string[] } {
  const threatened = new Set<string>();
  for (const sid of stableIds(s.settlements)) {
    const st = s.settlements[sid]!;
    if (st.dormant || st.owner === 'independent' || !inRegion(world, c, sid)) continue;
    const faith = world.factions[st.owner]?.religion ?? '';
    if (c.spareReligions?.includes(faith)) continue;
    threatened.add(st.owner);
  }
  const called: string[] = [];
  if (c.callReligions)
    for (const f of sortedIds(s.factions))
      if (
        f !== 'independent' &&
        !threatened.has(f) &&
        c.callReligions.includes(world.factions[f]?.religion ?? '') &&
        settlementsOf(s.settlements, f).length > 0
      )
        called.push(f);
  return { threatened: [...threatened].sort(), called };
}

/** The choices open to a realm in a running crisis, or none. */
export function choicesFor(world: World, s: GameState, crisisId: string, f: string) {
  const c = world.crises[crisisId];
  const run = runs(s)[crisisId];
  if (!c || !run || run.stage !== 'warned') return [];
  const role = run.threatened.includes(f) ? 'threatened' : run.called.includes(f) ? 'called' : null;
  return role ? c.choices.filter((x) => x.role === role) : [];
}

const costOf = (s: GameState, f: string, turns: number) =>
  Math.max(0, s.factions[f]?.lastIncome ?? 0) * turns;
/** A free choice is always open, even to a realm in debt. */
const affordable = (s: GameState, f: string, turns: number) =>
  turns === 0 || (s.factions[f]?.treasury ?? 0) >= costOf(s, f, turns);

/** Why a realm cannot make this choice now, or null. */
export function prepareProblem(world: World, s: GameState, cmd: PrepareForCrisis): string | null {
  const run = runs(s)[cmd.crisis];
  if (!run || run.stage !== 'warned') return 'that danger is not on its way';
  if (run.prepared[cmd.factionId]) return 'the realm has already chosen';
  const choice = choicesFor(world, s, cmd.crisis, cmd.factionId).find((x) => x.id === cmd.choice);
  if (!choice) return 'not a choice open to the realm';
  if (!affordable(s, cmd.factionId, choice.costIncomeTurns)) return 'not enough coin';
  return null;
}

/** Strongest unit in a town's garrison (by men), used to strengthen it. */
function bestGarrisonUnit(world: World, s: GameState, sid: string): string | null {
  let best: string | null = null;
  let men = -1;
  for (const g of s.settlements[sid]?.garrison ?? []) {
    const u = world.units[g.unit];
    if (u && u.men > men) {
      best = g.unit;
      men = u.men;
    }
  }
  return best;
}

/** Applies a choice at once: pays its cost; fortifying adds defenders in the region's towns. */
function prepare(
  world: World,
  sIn: GameState,
  c: Crisis,
  f: string,
  choiceId: string,
  byDefault: boolean,
): { state: GameState; event: CrisisEvent } {
  let s = sIn;
  const choice = c.choices.find((x) => x.id === choiceId)!;
  const cost = costOf(s, f, choice.costIncomeTurns);
  const fs = s.factions[f];
  if (fs && cost)
    s = { ...s, factions: { ...s.factions, [f]: { ...fs, treasury: fs.treasury - cost } } };
  if (choice.effect === 'fortify') {
    const settlements = { ...s.settlements };
    for (const sid of settlementsOf(s.settlements, f)) {
      if (!inRegion(world, c, sid)) continue;
      const unit = bestGarrisonUnit(world, s, sid);
      if (!unit) continue;
      const men = world.units[unit]!.men;
      const st = settlements[sid]!;
      settlements[sid] = {
        ...st,
        garrison: [
          ...st.garrison,
          ...Array.from({ length: rulesOf(world).fortifyUnits }, () => ({ unit, men })),
        ],
      };
    }
    s = { ...s, settlements };
  }
  const run = runs(s)[c.id]!;
  s = {
    ...s,
    crises: { ...runs(s), [c.id]: { ...run, prepared: { ...run.prepared, [f]: choiceId } } },
  };
  return {
    state: s,
    event: { type: 'CrisisPrepared', crisis: c.id, faction: f, choice: choiceId, byDefault },
  };
}

/** A player's choice (command). */
export function applyPrepareForCrisis(
  world: World,
  s: GameState,
  cmd: PrepareForCrisis,
): { state: GameState; events: CrisisEvent[] } {
  if (prepareProblem(world, s, cmd)) return { state: s, events: [] };
  const r = prepare(world, s, world.crises[cmd.crisis]!, cmd.factionId, cmd.choice, false);
  return { state: r.state, events: [r.event] };
}

/** A computer realm's choice: the best-liked one it can afford (submitting only if weaker). */
function aiChoice(world: World, s: GameState, c: Crisis, f: string, role: string): string {
  const open = c.choices
    .filter((x) => x.role === role)
    .filter((x) => affordable(s, f, x.costIncomeTurns));
  let best = open.find((x) => x.costIncomeTurns === 0) ?? open[0];
  // Every role has a free choice in the data; should one ever lack it, the first is taken.
  if (!best) return c.choices.find((x) => x.role === role)?.id ?? c.choices[0]!.id;
  for (const x of open) if (x.ai > best.ai) best = x;
  return best.id;
}

/** The choice a realm that never chose ends up with: the free one. */
const defaultChoice = (c: Crisis, role: string) =>
  (c.choices.find((x) => x.role === role && x.costIncomeTurns === 0) ??
    c.choices.find((x) => x.role === role)!)!.id;

const effectOf = (c: Crisis, choice: string | undefined) =>
  c.choices.find((x) => x.id === choice)?.effect ?? 'none';

/** Realms that chose an effect in a crisis. */
export function preparedWith(world: World, s: GameState, crisisId: string, effect: string) {
  const c = world.crises[crisisId];
  const run = runs(s)[crisisId];
  if (!c || !run) return [] as string[];
  return sortedIds(run.prepared).filter((f) => effectOf(c, run.prepared[f]) === effect);
}

/** The crisis that brings a world event about, if any. */
export function crisisOfEvent(world: World, eventId: string): Crisis | undefined {
  for (const id of stableIds(world.crises))
    if (world.crises[id]!.worldEvent === eventId) return world.crises[id];
  return undefined;
}

/** Plague: how a town's owner prepared (for the plague's course in world.ts). */
export function plagueCare(world: World, s: GameState, owner: string) {
  const c = stableIds(world.crises)
    .map((id) => world.crises[id]!)
    .find((x) => x.kind === 'plague');
  const rules = rulesOf(world);
  const run = c ? runs(s)[c.id] : undefined;
  const effect = c && run ? effectOf(c, run.prepared[owner]) : 'none';
  return {
    // Without a plague crisis in the data, the plague keeps its own figures.
    lossPct: c ? (effect === 'care' ? rules.carePct : 100) * severityOf(world, s) : 10000,
    spreadPct: effect === 'quarantine' ? rules.quarantinePct : 100,
    basePct: c?.plagueLossPct ?? null,
  };
}

/** Bonuses a realm has from crises now (granaries while it rages; the aftermath after). */
export function crisisBonus(world: World, s: GameState, f: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of sortedIds(runs(s))) {
    const c = world.crises[id];
    const run = runs(s)[id]!;
    if (!c || !run.threatened.includes(f)) continue;
    const list =
      run.stage === 'raging' && effectOf(c, run.prepared[f]) === 'granaries'
        ? (c.preparedBonus ?? [])
        : run.stage === 'aftermath'
          ? (c.aftermathBonus ?? [])
          : [];
    for (const b of list) out[b.kind] = (out[b.kind] ?? 0) + b.value;
  }
  return out;
}

function outbreak(
  world: World,
  sIn: GameState,
  c: Crisis,
  rngIn: RngState,
): { state: GameState; events: (CrisisEvent | WorldEventLog)[]; rng: RngState } {
  let s = sIn;
  let rng = rngIn;
  const events: (CrisisEvent | WorldEventLog)[] = [];
  const run = runs(s)[c.id]!;
  const rules = rulesOf(world);
  // Realms that never chose take the free choice.
  for (const [list, role] of [
    [run.threatened, 'threatened'],
    [run.called, 'called'],
  ] as const)
    for (const f of list)
      if (!runs(s)[c.id]!.prepared[f] && s.factions[f]) {
        const r = prepare(world, s, c, f, defaultChoice(c, role), true);
        s = r.state;
        events.push(r.event);
      }
  const prepared = runs(s)[c.id]!.prepared;
  const def = world.worldEvents[c.worldEvent];
  let power: string | null = null;
  if (def) {
    // A new power does not take a fortified town (it looks for the next place).
    const avoid = new Set(preparedWith(world, s, c.id, 'fortify'));
    const fired = fireWorldEvent(world, s, def, rng, avoid);
    s = fired.state;
    rng = fired.rng;
    events.push(...fired.events);
    if (def.kind === 'spawn') power = (def.params['faction'] as string) ?? null;
  }
  if (power && s.factions[power]) {
    // The crusader host grows with every realm that answered the call.
    const answered = preparedWith(world, s, c.id, 'answer').length;
    const units = (def?.params['units'] as string[] | undefined) ?? [];
    const extra = Math.trunc((answered * rules.answerUnits * severityOf(world, s)) / 100);
    if (extra && units.length) s = reinforce(world, s, power, units, extra);
    // Threatened realms that did not submit face the new power; those that did pay tribute.
    for (const f of run.threatened) {
      if (!s.factions[f] || f === power) continue;
      if (effectOf(c, prepared[f]) === 'submit') {
        const yearly = Math.trunc(
          (perTurnToYearly(Math.max(0, s.factions[f]!.lastIncome), s.meta.pacing) *
            rules.tributePct) /
            100,
        );
        const year = yearOf(s);
        s = withRelation(s, f, power, (r) => ({
          ...r,
          stance: 'peace',
          sinceTurn: s.meta.turn,
          payments: [
            ...r.payments,
            {
              from: f,
              to: power!,
              amount: Math.max(1, yearly),
              untilYear: year + rules.tributeYears - 1,
            },
          ],
        }));
      } else if (!s.wars.includes(pairKey(f, power))) s = startWar(s, power, f);
    }
  }
  // Called realms: standing gained by answering, a little lost by staying home.
  for (const f of run.called) {
    if (!s.factions[f]) continue;
    const e = effectOf(c, prepared[f]);
    if (e === 'answer') s = changeStanding(s, f, rules.answerStanding, 'holyWar');
    else s = changeStanding(s, f, -rules.stayStanding, 'stayedHome');
  }
  events.push({ type: 'CrisisOutbreak', crisis: c.id, power });
  s = {
    ...s,
    crises: {
      ...runs(s),
      [c.id]: {
        ...runs(s)[c.id]!,
        stage: 'raging',
        nextTurn: s.meta.turn + turnsForYears(c.ragingYears, s.meta.pacing),
        power,
      },
    },
  };
  return { state: s, events, rng };
}

/** Adds `count` units (cycling through the list) to a power's capital garrison. */
function reinforce(
  world: World,
  s: GameState,
  power: string,
  units: readonly string[],
  count: number,
): GameState {
  const sid = settlementsOf(s.settlements, power)[0];
  if (!sid) return s;
  const st = s.settlements[sid]!;
  const added = Array.from({ length: count }, (_, i) => units[i % units.length]!)
    .filter((u) => world.units[u])
    .map((u) => ({ unit: u, men: world.units[u]!.men }));
  return {
    ...s,
    settlements: { ...s.settlements, [sid]: { ...st, garrison: [...st.garrison, ...added] } },
  };
}

/**
 * Announces a crisis now: the realms in its path are threatened (and the faithful called), and
 * computer realms choose at once. Used by the turn, and by a console hook for checks.
 */
export function warnCrisis(
  world: World,
  sIn: GameState,
  id: string,
): { state: GameState; events: CrisisEvent[] } {
  const c = world.crises[id];
  if (!c || runs(sIn)[id]) return { state: sIn, events: [] };
  let s = sIn;
  const events: CrisisEvent[] = [];
  const turn = s.meta.turn;
  const year = yearOf(s);
  const { threatened, called } = crisisRealms(world, s, c);
  s = {
    ...s,
    crises: {
      ...runs(s),
      [id]: {
        stage: 'warned',
        warnedTurn: turn,
        nextTurn: turn + turnsForYears(c.warningYears, s.meta.pacing),
        threatened,
        called,
        prepared: {},
        power: null,
      },
    },
  };
  events.push({
    type: 'CrisisWarning',
    crisis: id,
    threatened,
    called,
    outbreakYear: year + c.warningYears,
  });
  // Computer realms choose at once.
  for (const [list, role] of [
    [threatened, 'threatened'],
    [called, 'called'],
  ] as const)
    for (const f of list) {
      if (isHuman(s, f)) continue;
      const p = prepare(world, s, c, f, aiChoice(world, s, c, f, role), false);
      s = p.state;
      events.push(p.event);
    }
  return { state: s, events };
}

/** Each turn: announce, let computer realms choose, break out, rage, and end. */
export function resolveCrises(
  world: World,
  sIn: GameState,
  rngIn: RngState,
): { state: GameState; events: (CrisisEvent | WorldEventLog)[]; rng: RngState } {
  let s = sIn;
  let rng = rngIn;
  const events: (CrisisEvent | WorldEventLog)[] = [];
  const year = yearOf(s);
  const turn = s.meta.turn;
  const newYear = opensYear(turn, s.meta.pacing);
  for (const id of stableIds(world.crises)) {
    const c = world.crises[id]!;
    const run = runs(s)[id];
    if (!run) {
      if (year < c.yearFrom || year > c.yearTo) continue;
      const perTurn =
        c.chancePerYearBp >= 10000
          ? 10000
          : Math.max(1, yearlyPerTurn(c.chancePerYearBp, s.meta.pacing));
      // The last year of the window: the warning comes for certain.
      const [hit, r] = rollBp(rng, year === c.yearTo ? 10000 : perTurn);
      rng = r;
      if (!hit) continue;
      const w = warnCrisis(world, s, id);
      s = w.state;
      events.push(...w.events);
      continue;
    }
    if (turn < run.nextTurn) {
      // A horde is reinforced each year while it rages.
      if (run.stage === 'raging' && newYear && run.power && c.reinforce?.length) {
        const n = Math.max(1, Math.trunc((c.reinforce.length * severityOf(world, s)) / 100));
        s = reinforce(world, s, run.power, c.reinforce, n);
      }
      continue;
    }
    if (run.stage === 'warned') {
      const o = outbreak(world, s, c, rng);
      s = o.state;
      rng = o.rng;
      events.push(...o.events);
    } else if (run.stage === 'raging' || run.stage === 'aftermath') {
      const next: CrisisStage =
        run.stage === 'raging' && c.aftermathYears > 0 ? 'aftermath' : 'over';
      s = {
        ...s,
        crises: {
          ...runs(s),
          [id]: {
            ...run,
            stage: next,
            nextTurn:
              turn + (next === 'aftermath' ? turnsForYears(c.aftermathYears, s.meta.pacing) : 0),
          },
        },
      };
      if (run.stage === 'raging') events.push({ type: 'CrisisEnded', crisis: id });
    }
  }
  return { state: s, events, rng };
}
