/**
 * Realm events with choices (Phase 6b; brief §5.12 format; owner decision: 2–3 answers).
 * Each turn, every eligible event rolls its yearly chance divided by turns per year. A human
 * realm gets the event as a pending choice (answered with `ChooseEvent`; unanswered events take
 * the first choice when they expire). A computer realm takes the choice with the highest `ai`
 * weight at once. Effects come from a closed list; nothing here forces a political outcome.
 */
import { capitalOf } from '../economy/formulas.ts';
import { z } from 'zod';
import { dateOfTurn, yearlyPerTurn } from '../calendar.ts';
import type { StoryCondition, StoryEffect, StoryEvent } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { changeTrait, effectiveAttrs } from '../characters/traits.ts';
import { changeReputation } from '../diplomacy/relations.ts';
import { remember } from '../diplomacy/memory.ts';
import { changeStanding } from '../religion/religion.ts';
import { nextInt, rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import { runSteps, type Steps } from '../util/steps.ts';
import { withPeople } from '../indexes.ts';
import { inCulture } from '../culture.ts';

export interface PendingStory {
  /** `${eventId}:${faction}:${turn}` */
  key: string;
  event: string;
  faction: string;
  turn: number;
  expiresTurn: number;
}

export interface StoryState {
  /** Events each realm has had (for once-only events). */
  fired: Record<string, string[]>;
  /** Choices waiting for a human player. */
  pending: PendingStory[];
  /**
   * Design review, batch 4: the turn each human realm was last offered a decision, or was last at
   * war (a turn at war is not quiet). Absent = the start of the game.
   */
  lastOffer?: Record<string, number>;
  /** Human realms that switched the quiet-turn decisions off (Settings). */
  nudgeOff?: string[];
}

export const ChooseEventSchema = z
  .object({
    type: z.literal('ChooseEvent'),
    factionId: z.string(),
    key: z.string(),
    choice: z.string(),
  })
  .strict();
export type ChooseEvent = z.infer<typeof ChooseEventSchema>;

/** Design review, batch 4: a player switches the quiet-turn decisions on or off for their realm. */
export const SetEventNudgeSchema = z
  .object({
    type: z.literal('SetEventNudge'),
    factionId: z.string(),
    on: z.boolean(),
  })
  .strict();
export type SetEventNudge = z.infer<typeof SetEventNudgeSchema>;

export function applySetEventNudge(state: GameState, cmd: SetEventNudge): GameState {
  const story = state.story ?? EMPTY_STORY;
  const off = (story.nudgeOff ?? []).filter((f) => f !== cmd.factionId);
  if (!cmd.on) off.push(cmd.factionId);
  off.sort();
  const next: StoryState = { ...story, nudgeOff: off };
  if (!off.length) delete next.nudgeOff;
  return { ...state, story: next };
}

export type StoryEventLog =
  | { type: 'StoryOffered'; faction: string; event: string; key: string }
  | { type: 'StoryResolved'; faction: string; event: string; choice: string; byDefault: boolean };

/** Design review, batch 4: an event for at most this many culture groups counts as regional. */
const REGIONAL_GROUPS = 3;

/** Turns a human has to answer before the first choice is taken. */
const ANSWER_TURNS = 2;

export const EMPTY_STORY: StoryState = { fired: {}, pending: [] };

function placeOf(world: World, state: GameState, faction: string, place: string): string | null {
  if (place !== 'capital') return state.settlements[place]?.owner === faction ? place : null;
  const cap = capitalOf(world, state.factions, faction);
  if (cap && state.settlements[cap]?.owner === faction) return cap;
  // The capital is lost: the realm's first settlement by id stands in.
  return (
    stableIds(state.settlements).find((id) => state.settlements[id]!.owner === faction) ?? null
  );
}

function ruler(state: GameState, faction: string) {
  const id = state.courts[faction]?.ruler;
  return id ? state.characters[id] : undefined;
}

export function conditionHolds(
  world: World,
  state: GameState,
  faction: string,
  c: StoryCondition,
): boolean {
  switch (c.kind) {
    case 'holds':
      return state.settlements[c.settlement]?.owner === faction;
    case 'notHolds':
      return state.settlements[c.settlement]?.owner !== faction;
    case 'atWar':
      return state.wars.some((w) => w.split('|').includes(faction));
    case 'atPeace':
      return !state.wars.some((w) => w.split('|').includes(faction));
    case 'atWarWith':
      return state.wars.includes(
        faction < c.faction ? `${faction}|${c.faction}` : `${c.faction}|${faction}`,
      );
    case 'treasuryAtLeast':
      return (state.factions[faction]?.treasury ?? 0) >= c.value;
    case 'settlementsAtLeast':
      return (
        stableIds(state.settlements).filter((id) => state.settlements[id]!.owner === faction)
          .length >= c.value
      );
    case 'rulerAttrAtLeast': {
      const r = ruler(state, faction);
      return !!r && effectiveAttrs(world, r)[c.attr] >= c.value;
    }
    case 'building': {
      const sid = placeOf(world, state, faction, c.settlement);
      return !!sid && (state.settlements[sid]!.buildings[c.chain] ?? 0) >= c.level;
    }
  }
}

export function applyStoryEffect(
  world: World,
  state: GameState,
  faction: string,
  e: StoryEffect,
): GameState {
  switch (e.kind) {
    case 'treasury': {
      const f = state.factions[faction];
      if (!f) return state;
      return {
        ...state,
        factions: { ...state.factions, [faction]: { ...f, treasury: f.treasury + e.value } },
      };
    }
    case 'reputation':
      return changeReputation(state, faction, e.value);
    case 'standing':
      return changeStanding(state, faction, e.value);
    case 'trait': {
      const court = state.courts[faction];
      const id = e.who === 'ruler' ? court?.ruler : court?.heir;
      const c = id ? state.characters[id] : undefined;
      if (!c) return state;
      const r = changeTrait(world, c, e.trait, e.gain);
      return { ...state, characters: withPeople(state.characters, { [c.id]: r.character }) };
    }
    case 'population': {
      const sid = placeOf(world, state, faction, e.settlement);
      if (!sid) return state;
      const st = state.settlements[sid]!;
      const population = Math.max(100, st.population + Math.trunc((st.population * e.pct) / 100));
      return { ...state, settlements: { ...state.settlements, [sid]: { ...st, population } } };
    }
    case 'buildingLevel': {
      const sid = placeOf(world, state, faction, e.settlement);
      const chain = world.buildings[e.chain];
      if (!sid || !chain) return state;
      const st = state.settlements[sid]!;
      const now = st.buildings[e.chain] ?? 0;
      const next = chain.levels[now];
      if (!next || next.minTier > st.tier) return state;
      if (chain.coastal && !world.settlements[sid]?.isPort) return state;
      return {
        ...state,
        settlements: {
          ...state.settlements,
          [sid]: { ...st, buildings: { ...st.buildings, [e.chain]: now + 1 } },
        },
      };
    }
    case 'units': {
      const sid = placeOf(world, state, faction, e.settlement);
      const unit = world.units[e.unit];
      if (!sid || !unit) return state;
      const st = state.settlements[sid]!;
      const garrison = [
        ...st.garrison,
        ...Array.from({ length: e.count }, () => ({ unit: e.unit, men: unit.men })),
      ];
      return { ...state, settlements: { ...state.settlements, [sid]: { ...st, garrison } } };
    }
    case 'faith': {
      const sid = placeOf(world, state, faction, e.settlement);
      if (!sid) return state;
      const st = state.settlements[sid]!;
      // Move up to |bp| basis points toward (or away from) the faith, taken evenly from the others.
      const shares = { ...st.religion };
      const have = shares[e.religion] ?? 0;
      const delta = Math.max(-have, Math.min(10000 - have, e.bp));
      if (delta === 0) return state;
      const others = sortedIds(shares).filter((r) => r !== e.religion && shares[r]! > 0);
      if (delta > 0 && others.length === 0) return state;
      shares[e.religion] = have + delta;
      if (delta > 0) {
        let left = delta;
        const pool = others.reduce((a, r) => a + shares[r]!, 0);
        for (const r of others) {
          const take = Math.min(shares[r]!, Math.trunc((delta * shares[r]!) / pool));
          shares[r] = shares[r]! - take;
          left -= take;
        }
        for (const r of others) {
          if (left <= 0) break;
          const take = Math.min(shares[r]!, left);
          shares[r] = shares[r]! - take;
          left -= take;
        }
      } else {
        // Losing ground: the largest other faith gains it.
        const gainer = others.sort((a, b) => shares[b]! - shares[a]! || (a < b ? -1 : 1))[0];
        if (!gainer) return state;
        shares[gainer] = shares[gainer]! - delta;
      }
      for (const r of sortedIds(shares)) if (shares[r] === 0) delete shares[r];
      return {
        ...state,
        settlements: { ...state.settlements, [sid]: { ...st, religion: shares } },
      };
    }
    case 'grievance':
      return remember(world, state, e.faction, faction, 'event', e.value);
  }
}

function applyChoice(
  world: World,
  state: GameState,
  faction: string,
  ev: StoryEvent,
  choiceId: string,
): GameState {
  const choice = ev.choices.find((c) => c.id === choiceId) ?? ev.choices[0]!;
  let s = state;
  for (const e of choice.effects) s = applyStoryEffect(world, s, faction, e);
  return s;
}

/** The computer's fixed rule: the highest `ai` weight, the first choice on ties. */
export function aiChoice(ev: StoryEvent): string {
  let best = ev.choices[0]!;
  for (const c of ev.choices) if (c.ai > best.ai) best = c;
  return best.id;
}

function eligible(world: World, state: GameState, ev: StoryEvent, faction: string, year: number) {
  if (year < ev.yearFrom || year > ev.yearTo) return false;
  if (ev.faction !== null && ev.faction !== faction) return false;
  if (
    ev.faction === null &&
    !ev.cultures?.some((c) => inCulture(world, world.factions[faction]?.culture ?? '', c))
  )
    return false;
  const story = state.story ?? EMPTY_STORY;
  if (ev.once && (story.fired[faction] ?? []).includes(ev.id)) return false;
  if (story.pending.some((p) => p.event === ev.id && p.faction === faction)) return false;
  return ev.conditions.every((c) => conditionHolds(world, state, faction, c));
}

const isHuman = (state: GameState, faction: string) =>
  state.players.some((p) => p.factionId === faction);

/** Rolls this turn's events and settles expired choices. */
export function resolveStories(
  world: World,
  stateIn: GameState,
  rngIn: RngState,
): { state: GameState; events: StoryEventLog[]; rng: RngState } {
  return runSteps(resolveStoriesSteps(world, stateIn, rngIn));
}

/** `resolveStories` in pieces (speed pass 4): a pause is possible after every event. */
export function* resolveStoriesSteps(
  world: World,
  stateIn: GameState,
  rngIn: RngState,
): Steps<{ state: GameState; events: StoryEventLog[]; rng: RngState }> {
  let state = stateIn;
  let rng = rngIn;
  const events: StoryEventLog[] = [];
  const turn = state.meta.turn;
  const year = dateOfTurn(turn, state.meta.pacing, state.meta.startYear).year;
  let story: StoryState = state.story ?? EMPTY_STORY;

  // Unanswered choices take the first option when they expire.
  for (const p of story.pending.filter((x) => x.expiresTurn <= turn)) {
    const ev = world.stories[p.event];
    if (ev && state.factions[p.faction])
      state = applyChoice(world, state, p.faction, ev, ev.choices[0]!.id);
    events.push({
      type: 'StoryResolved',
      faction: p.faction,
      event: p.event,
      choice: ev?.choices[0]?.id ?? '',
      byDefault: true,
    });
  }
  story = { ...story, pending: story.pending.filter((x) => x.expiresTurn > turn) };
  state = { ...state, story };

  for (const id of stableIds(world.stories)) {
    const ev = world.stories[id]!;
    for (const faction of sortedIds(state.factions)) {
      if (!eligible(world, state, ev, faction, year)) continue;
      // Chance per turn: the yearly chance spread over the year's turns (a certain event stays certain).
      const perTurn =
        ev.chancePerYearBp >= 10000
          ? 10000
          : Math.max(1, yearlyPerTurn(ev.chancePerYearBp, state.meta.pacing));
      const [hit, r] = rollBp(rng, perTurn);
      rng = r;
      if (!hit) continue;
      // Only one-off events are remembered; recurring ones (Phase 15b) would only grow the save.
      const fired = ev.once
        ? { ...story.fired, [faction]: [...(story.fired[faction] ?? []), ev.id] }
        : story.fired;
      if (isHuman(state, faction)) {
        const key = `${ev.id}:${faction}:${turn}`;
        story = {
          ...story,
          fired,
          pending: [
            ...story.pending,
            { key, event: ev.id, faction, turn, expiresTurn: turn + ANSWER_TURNS },
          ],
        };
        story = { ...story, lastOffer: { ...story.lastOffer, [faction]: turn } };
        state = { ...state, story };
        events.push({ type: 'StoryOffered', faction, event: ev.id, key });
      } else {
        const choice = aiChoice(ev);
        story = { ...story, fired };
        state = applyChoice(world, { ...state, story }, faction, ev, choice);
        events.push({ type: 'StoryResolved', faction, event: ev.id, choice, byDefault: false });
      }
    }
    yield;
  }
  // Design review, batch 4: a human realm with nothing to decide for several quiet turns is
  // offered one small decision from its region's set.
  const quiet = world.rules.quietTurnsBeforeNudge ?? 0;
  const weight = Math.max(1, world.rules.nudgeRegionalWeight ?? 1);
  if (quiet > 0)
    for (const faction of sortedIds(state.factions)) {
      if (!isHuman(state, faction) || story.nudgeOff?.includes(faction)) continue;
      if (state.wars.some((k) => k.split('|').includes(faction))) {
        story = { ...story, lastOffer: { ...story.lastOffer, [faction]: turn } };
        continue;
      }
      if (story.pending.some((p) => p.faction === faction)) continue;
      if (turn - (story.lastOffer?.[faction] ?? 0) < quiet) continue;
      state = { ...state, story };
      // Events of the realm's own region (a few culture groups, or the realm itself) are more
      // likely than the everyday events every realm can have (`events.nudgeRegionalWeight`).
      const pool: string[] = [];
      for (const id of stableIds(world.stories)) {
        const e = world.stories[id]!;
        if (!e.nudge || !eligible(world, state, e, faction, year)) continue;
        const regional = e.faction !== null || (e.cultures?.length ?? 0) <= REGIONAL_GROUPS;
        for (let k = 0; k < (regional ? weight : 1); k++) pool.push(id);
      }
      if (pool.length === 0) continue;
      const [i, r] = nextInt(rng, pool.length);
      rng = r;
      const ev = world.stories[pool[i]!]!;
      const key = `${ev.id}:${faction}:${turn}`;
      story = {
        ...story,
        fired: ev.once
          ? { ...story.fired, [faction]: [...(story.fired[faction] ?? []), ev.id] }
          : story.fired,
        pending: [
          ...story.pending,
          { key, event: ev.id, faction, turn, expiresTurn: turn + ANSWER_TURNS },
        ],
        lastOffer: { ...story.lastOffer, [faction]: turn },
      };
      events.push({ type: 'StoryOffered', faction, event: ev.id, key });
    }
  state = { ...state, story };
  return { state, events, rng };
}

export function validateChooseEvent(
  world: World,
  state: GameState,
  cmd: ChooseEvent,
): string | null {
  const p = (state.story ?? EMPTY_STORY).pending.find((x) => x.key === cmd.key);
  if (!p) return 'no such event';
  if (p.faction !== cmd.factionId) return 'not your event';
  const ev = world.stories[p.event];
  if (!ev) return 'unknown event';
  return ev.choices.some((c) => c.id === cmd.choice) ? null : 'no such choice';
}

export function applyChooseEvent(
  world: World,
  state: GameState,
  cmd: ChooseEvent,
): { state: GameState; events: StoryEventLog[] } {
  const story = state.story ?? EMPTY_STORY;
  const p = story.pending.find((x) => x.key === cmd.key)!;
  const ev = world.stories[p.event]!;
  const s = applyChoice(world, state, p.faction, ev, cmd.choice);
  return {
    state: { ...s, story: { ...story, pending: story.pending.filter((x) => x.key !== cmd.key) } },
    events: [
      {
        type: 'StoryResolved',
        faction: p.faction,
        event: p.event,
        choice: cmd.choice,
        byDefault: false,
      },
    ],
  };
}
