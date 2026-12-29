/**
 * Clerics at work and the years of an agent (owner requests, 26 December 2026).
 *
 * A cleric wins people over for its realm's faith in the town whose land it stands on (it used to
 * have to stand on the town's own square): `clericConversionBp` a year for every
 * `clericSkillStep` points of skill, added to whatever else pulls on the town's faith. A town has
 * room for one cleric of a faith, and one more for each level of that faith's place of worship, up
 * to `clericsPerTownMax`; the most skilled work first.
 *
 * Every agent has a year of birth and a natural lifespan, and dies of old age on a New Year.
 */
import { religionOf } from '../religion/realmReligion.ts';
import { dateOfTurn } from '../calendar.ts';
import { deriveRng, nextInt, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { compareIds, sortedIds, stableIds } from '../util/sortedIds.ts';
import type { SettlementState } from '../economy/state.ts';
import type { World } from '../economy/world.ts';
import { settlementsOn } from '../military/movement.ts';
import type { AgentKind, AgentRules, AgentState } from './agents.ts';

const worshipChains = new WeakMap<World, Map<string | undefined, string | undefined>>();

/**
 * The building chain that is a faith's own place of worship. (Speed pass 4: looked up once per
 * faith; the 228 kinds of building were searched again for every town of the realm, each time.)
 */
function worshipChain(world: World, faith: string | undefined): string | undefined {
  let byFaith = worshipChains.get(world);
  if (!byFaith) worshipChains.set(world, (byFaith = new Map()));
  if (!byFaith.has(faith))
    byFaith.set(
      faith,
      stableIds(world.buildings).find(
        (b) =>
          world.buildings[b]!.category === 'religion' &&
          world.buildings[b]!.requiresReligion === faith,
      ),
    );
  return byFaith.get(faith);
}

/** The level of a faith's own place of worship in a town (0 = none). */
export function worshipLevel(
  world: World,
  st: Pick<SettlementState, 'buildings'>,
  faith: string | undefined,
): number {
  const chain = worshipChain(world, faith);
  return chain === undefined ? 0 : (st.buildings[chain] ?? 0);
}

/** How many clerics of a faith can work in a town at once. */
export function clericPlaces(
  world: World,
  st: Pick<SettlementState, 'buildings'>,
  faith: string,
): number {
  return Math.min(world.agents.clericsPerTownMax, 1 + worshipLevel(world, st, faith));
}

/** The town a cleric on this square works in: the one on it, or the one whose land it is. */
export function clericTown(
  world: World,
  s: Pick<GameState, 'settlements'>,
  tile: number,
): string | null {
  const id =
    settlementsOn(world, tile)[0] ??
    world.map?.regionSettlement[world.map.region[tile] ?? 0] ??
    null;
  return id !== null && s.settlements[id] && !s.settlements[id].dormant ? id : null;
}

/**
 * People a cleric wins over in a year, in basis points of the town: by its skill, and twice as many
 * when its task is to spread the faith (owner request, 27 December 2026).
 */
export function clericBpYear(r: AgentRules, a: Pick<AgentState, 'skill' | 'task'>): number {
  const usual = Math.trunc(a.skill / Math.max(1, r.clericSkillStep)) * r.clericConversionBp;
  return a.task === 'spread' ? Math.trunc((usual * r.clericSpreadPct) / 100) : usual;
}

export interface ClericWork {
  town: string;
  faith: string;
  /** Basis points of the town's people a year, all of them together. */
  bp: number;
  /** The clerics at work, the most skilled first. */
  working: string[];
  /** Those for whom the town has no room. */
  idle: string[];
}

/** The clerics' work in every town (or in one), sorted by town, then faith. */
export function clericWork(
  world: World,
  s: Pick<GameState, 'settlements' | 'agents' | 'factions'>,
  only?: string,
): ClericWork[] {
  const here: Record<string, Record<string, string[]>> = {};
  for (const id of sortedIds(s.agents)) {
    const a = s.agents[id]!;
    if (a.kind !== 'cleric') continue;
    const town = clericTown(world, s, a.tile);
    if (town === null || (only !== undefined && town !== only)) continue;
    const faith = religionOf(world, s, a.owner);
    if (!faith) continue;
    ((here[town] ??= {})[faith] ??= []).push(id);
  }
  const out: ClericWork[] = [];
  for (const town of sortedIds(here))
    for (const faith of sortedIds(here[town]!)) {
      const ids = here[town]![faith]!.sort(
        (a, b) => s.agents[b]!.skill - s.agents[a]!.skill || compareIds(a, b),
      );
      const places = clericPlaces(world, s.settlements[town]!, faith);
      const working = ids.slice(0, places);
      out.push({
        town,
        faith,
        bp: working.reduce((n, id) => n + clericBpYear(world.agents, s.agents[id]!), 0),
        working,
        idle: ids.slice(places),
      });
    }
  return out;
}

/** A new agent's year of birth and natural lifespan (its own roll: the game's stream is untouched). */
export function agentYears(
  r: AgentRules,
  rng: RngState,
  n: number,
  year: number,
): { birthYear: number; lifespan: number } {
  const [ageFrom = 25, ageTo = 40] = r.recruitAge;
  const [lifeFrom = 50, lifeTo = 75] = r.lifespan;
  const [age, r1] = nextInt(deriveRng(rng, 7919 * n + 13), ageTo - ageFrom + 1);
  const [life] = nextInt(r1, lifeTo - lifeFrom + 1);
  return { birthYear: year - (ageFrom + age), lifespan: lifeFrom + life };
}

export interface AgentDiedEvent {
  type: 'AgentDied';
  agentId: string;
  owner: string;
  kind: AgentKind;
  name: string;
  age: number;
}

/** New Year: agents who have reached the end of their natural lives die. */
export function agentDeaths(
  s: GameState,
  year: number,
): { state: GameState; events: AgentDiedEvent[] } {
  const events: AgentDiedEvent[] = [];
  const agents: Record<string, AgentState> = {};
  for (const id of sortedIds(s.agents)) {
    const a = s.agents[id]!;
    const age = year - a.birthYear;
    if (age < a.lifespan) agents[id] = a;
    else
      events.push({
        type: 'AgentDied',
        agentId: id,
        owner: a.owner,
        kind: a.kind,
        name: a.name,
        age,
      });
  }
  return events.length ? { state: { ...s, agents }, events } : { state: s, events };
}

/** An agent's age in the current year. */
export function agentAge(s: Pick<GameState, 'meta'>, a: Pick<AgentState, 'birthYear'>): number {
  return dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year - a.birthYear;
}
