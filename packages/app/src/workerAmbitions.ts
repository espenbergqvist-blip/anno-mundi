/**
 * Phase 15a views for the worker: the Ambitions window, the crisis warning card (shown as a
 * realm-event card with choices), and what each realm wants (for Diplomacy).
 */
import {
  ambitionOpen,
  ambitionsOf,
  ambitionTargets,
  choicesFor,
  dateOfTurn,
  needProgress,
  sortedIds,
  stepsDone,
  type AmbitionNeed,
  type GameState,
  type World,
  halfYearsPerTurn,
} from '@anno/sim';
import { eventPictureById, settlementById } from './staticData.ts';

const townName = (id: string) => settlementById.get(id)?.name ?? id;
type Line = { key: string; params: Record<string, string | number> };

/** A need in plain words (locale key and parameters), with how far along it is. */
function needLine(world: World, s: GameState, me: string, n: AmbitionNeed) {
  const p = needProgress(world, s, me, n);
  const base = { have: p.have, want: p.want };
  let line: Line;
  switch (n.kind) {
    case 'holds':
      line = { key: 'ambition.need.holds', params: { place: townName(n.settlement) } };
      break;
    case 'holdsSome':
      line = {
        key: 'ambition.need.holdsSome',
        params: { n: n.count, places: n.settlements.map(townName).join(', ') },
      };
      break;
    case 'settlements':
    case 'settlementsPct':
      line = { key: 'ambition.need.settlements', params: { n: p.want } };
      break;
    case 'cityTier':
      line = { key: 'ambition.need.cityTier', params: { n: n.count, tier: n.tier } };
      break;
    case 'treasury':
      line = { key: 'ambition.need.treasury', params: { n: p.want } };
      break;
    case 'incomePct':
      line = { key: 'ambition.need.income', params: { n: p.want } };
      break;
    case 'alliances':
    case 'vassals':
    case 'ships':
      line = { key: `ambition.need.${n.kind}`, params: { n: n.count } };
      break;
    case 'building': {
      const b = world.buildings[n.chain];
      // Phase 19: where a wonder took the landmark's place, work on the wonder counts instead.
      const wonder = world.retiredLandmarks.has(n.chain)
        ? world.monuments.find((m) => m.replaces === n.chain)
        : undefined;
      if (wonder) {
        line = {
          key: 'ambition.need.wonder',
          params: {
            wonder: wonder.name,
            town: world.settlements[wonder.settlement]?.name ?? wonder.settlement,
          },
        };
        break;
      }
      line = {
        key: 'ambition.need.building',
        params: { n: n.count, building: b?.levels[n.level - 1]?.name ?? b?.name ?? n.chain },
      };
      break;
    }
    case 'standing':
      line = { key: 'ambition.need.standing', params: { n: n.atLeast } };
      break;
    case 'holySites':
      line = { key: 'ambition.need.holySites', params: { n: n.count } };
      break;
    case 'protected':
      line = { key: 'ambition.need.protected', params: { n: n.pct } };
      break;
    case 'tech':
      line = {
        key: 'ambition.need.tech',
        params: { tech: world.technologies[n.tech]?.name ?? n.tech },
      };
      break;
    case 'cultureLands':
      line = { key: 'ambition.need.cultureLands', params: { n: p.want } };
      break;
  }
  return { ...line, ...base, done: p.have >= p.want };
}

export interface AmbitionRow {
  id: string;
  title: string;
  text: string;
  era: string;
  open: boolean;
  /** The first year of its era, if not yet open. */
  opensYear: number;
  done: number;
  steps: {
    title: string;
    state: 'done' | 'current' | 'later';
    needs: (Line & { have: number; want: number; done: boolean })[];
  }[];
  reward: { coin: number; incomeTurns: number; reputation: number; standing: number };
  bonus: { kind: string; value: number }[];
}

/** Every ambition of the player's realm, open ones first, finished ones last. */
export function ambitionsView(world: World, s: GameState, me: string | null) {
  if (!me || !s.factions[me]) return null;
  const years = world.ambitionRules.eraYears;
  const income = Math.max(0, s.factions[me]!.lastIncome);
  const rows: AmbitionRow[] = ambitionsOf(world, s, me).map((a) => {
    const done = stepsDone(s, me, a.id);
    const open = ambitionOpen(world, s, a);
    return {
      id: a.id,
      title: a.title,
      text: a.text,
      era: a.era,
      open,
      opensYear: years[a.era === 'early' ? 0 : a.era === 'middle' ? 1 : 2] ?? 1000,
      done,
      steps: a.steps.map((st, i) => ({
        title: st.title,
        state: i < done ? 'done' : i === done && open ? 'current' : 'later',
        // Needs are measured only for the step being worked on (the others say what they ask).
        needs: st.needs.map((n) => needLine(world, s, me, n)),
      })),
      reward: {
        coin: income * (a.reward.incomeTurns ?? 0),
        incomeTurns: a.reward.incomeTurns ?? 0,
        reputation: a.reward.reputation ?? 0,
        standing: a.reward.standing ?? 0,
      },
      bonus: [...(a.reward.bonus ?? [])],
    };
  });
  const rank = (r: AmbitionRow) => (r.done >= r.steps.length ? 2 : r.open ? 0 : 1);
  rows.sort((a, b) => rank(a) - rank(b));
  const finished = rows.filter((r) => r.done >= r.steps.length).length;
  return { rows, finished };
}

/** Crises waiting for the player's choice, as realm-event cards (key `crisis:<id>`). */
export function crisisStoriesView(world: World, s: GameState, me: string | null) {
  if (!me) return [];
  const year = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
  const income = Math.max(0, s.factions[me]?.lastIncome ?? 0);
  const treasury = s.factions[me]?.treasury ?? 0;
  const out = [];
  for (const id of sortedIds(s.crises ?? {})) {
    const run = s.crises[id]!;
    const c = world.crises[id];
    if (!c || run.stage !== 'warned' || run.prepared[me]) continue;
    const choices = choicesFor(world, s, id, me);
    if (!choices.length) continue;
    const called = run.called.includes(me);
    const outbreakYear =
      year +
      Math.max(0, Math.ceil(((run.nextTurn - s.meta.turn) * halfYearsPerTurn(s.meta.pacing)) / 2));
    out.push({
      key: `crisis:${id}`,
      picture: eventPictureById.get(c.worldEvent) ?? null,
      title: c.title,
      text: c.warning,
      note: { key: called ? 'crisis.called' : 'crisis.threatened', params: { year: outbreakYear } },
      turnsLeft: Math.max(0, run.nextTurn - s.meta.turn),
      choices: choices.map((x) => {
        const cost = income * x.costIncomeTurns;
        return {
          id: x.id,
          label: x.title,
          disabled: cost > 0 && cost > treasury,
          effects: <Line[]>[
            { key: 'crisis.fx.text', params: { text: x.text } },
            cost
              ? { key: 'crisis.fx.cost', params: { n: cost } }
              : x.costIncomeTurns
                ? { key: 'crisis.fx.costTurns', params: { n: x.costIncomeTurns } }
                : { key: 'crisis.fx.free', params: {} },
          ],
        };
      }),
    });
  }
  return out;
}

/** The places a realm's ambitions ask it to take (Diplomacy: "Wants: …"). */
export function wantsOf(world: World, s: GameState, f: string): string[] {
  return ambitionTargets(world, s, f).map(townName);
}
