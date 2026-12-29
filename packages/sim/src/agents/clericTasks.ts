/**
 * What clerics do every turn (owner request, 27 December 2026). A ruler gives a cleric a standing
 * task, and it does it at every end of turn until it dies or is told otherwise, in the town whose
 * land it stands on:
 *
 * - `calm`: a success brings a town of its own realm `faith.calmOrderBp` of order for
 *   `faith.calmYears`; its chance is in proportion to the townspeople of its faith. Successes add up, to `faith.calmMaxBp` at any one time in a town.
 * - `spread`: it wins over twice as many people as it otherwise does, in any town (`clericBpYear`). A
 *   success is an argument won: religious movements in the town lose support.
 *
 * With a success at either the cleric may grow in skill.
 *
 * Only the clerics a town has room for work (see `clericWork`).
 */
import { turnsForYears } from '../calendar.ts';
import { newCommandBatch, type CommandBatch } from '../commands.ts';
import type { SettlementState } from '../economy/state.ts';
import type { World } from '../economy/world.ts';
import { withEntry } from '../indexes.ts';
import { calmBpOf } from '../religion/faithRules.ts';
import { religionOf } from '../religion/realmReligion.ts';
import { rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { stableIds } from '../util/sortedIds.ts';
import type { AgentEvent, AgentState, ClericTask } from './agents.ts';
import { clericWork } from './clerics.ts';

/** The chance (bp, 5–95%) that a task succeeds this turn in a town, or why it can't be done there. */
export function clericTaskChance(
  world: World,
  state: GameState,
  agent: AgentState,
  town: string,
  task: ClericTask,
): { chance: number } | { reason: string } {
  const st = state.settlements[town];
  if (!st || st.dormant) return { reason: 'no such settlement' };
  const faith = religionOf(world, state, agent.owner);
  if (!faith) return { reason: 'your realm has no faith' };
  let penalty = 0;
  if (task === 'calm') {
    if (st.owner !== agent.owner) return { reason: 'only a town of your own' };
    penalty = Math.trunc(Math.max(0, 10000 - st.order) / 500);
  } else {
    for (const c of stableIds(st.buildings)) {
      const b = world.buildings[c];
      if (b?.requiresReligion && b.requiresReligion !== faith) penalty += st.buildings[c]!;
    }
  }
  const [base = 0, perSkill = 0, per = 0] =
    world.agents.formula[task === 'calm' ? 'calm' : 'debate'];
  let chance = base + agent.skill * perSkill - penalty * per;
  // Owner request (27 December 2026): only those of its own faith listen to a cleric who calms, so
  // the chance is in proportion to their share of the town.
  if (task === 'calm')
    chance = Math.trunc((Math.max(0, chance) * (st.religion[faith] ?? 0)) / 10000);
  return { chance: Math.max(500, Math.min(9500, chance)) };
}

/** End of turn, before order is worked out: every cleric at work does its standing task. */
export function clericTasks(
  world: World,
  start: GameState,
  rngIn: RngState,
): { state: GameState; events: AgentEvent[]; rng: RngState } {
  const events: AgentEvent[] = [];
  let rng = rngIn;
  let state = start;
  // Speed pass 5: one copy of the agents, and one of the towns, for all the clerics together.
  const batch = newCommandBatch();
  for (const w of clericWork(world, start))
    for (const id of w.working) {
      const agent = state.agents[id]!;
      if (!agent.task) continue;
      const est = clericTaskChance(world, state, agent, w.town, agent.task);
      if ('reason' in est) continue;
      let success: boolean;
      [success, rng] = rollBp(rng, est.chance);
      if (success) {
        state =
          agent.task === 'calm'
            ? calmed(world, state, w.town, batch)
            : preached(world, state, w.town);
        let gain: boolean;
        [gain, rng] = rollBp(rng, world.agents.skillGainBp);
        if (gain && agent.skill < 10)
          state = {
            ...state,
            agents: withEntry(state.agents, id, { ...agent, skill: agent.skill + 1 }, batch),
          };
      }
      events.push({
        type: 'AgentResult',
        agentId: id,
        owner: agent.owner,
        action: agent.task === 'calm' ? 'calm' : 'debate',
        targetId: w.town,
        targetOwner: state.settlements[w.town]!.owner,
        success,
        agentLost: false,
        chance: est.chance,
        standing: true,
      });
    }
  return { state, events, rng };
}

/** One more success on top of those still felt; the town's order follows in the same end of turn. */
function calmed(world: World, state: GameState, town: string, batch: CommandBatch): GameState {
  const turn = state.meta.turn;
  const before = state.faith.calm[town] ?? [];
  const after = [...before, turn + turnsForYears(world.faith.calmYears, state.meta.pacing)];
  const st = state.settlements[town]!;
  const more = calmBpOf(world.faith, after, turn) - calmBpOf(world.faith, before, turn);
  const eased: SettlementState = { ...st, holyOrderBp: (st.holyOrderBp ?? 0) + more };
  return {
    ...state,
    settlements: withEntry(state.settlements, town, eased, batch),
    faith: { ...state.faith, calm: { ...state.faith.calm, [town]: after } },
  };
}

/** Phase 18d (R9): religious movements in the town lose support. */
function preached(world: World, state: GameState, town: string): GameState {
  if (!state.faith.movements.some((m) => m.towns[town] !== undefined)) return state;
  const movements = state.faith.movements.map((m) => {
    const { [town]: support, ...rest } = m.towns;
    if (support === undefined) return m;
    const left = support - world.faith.clericDebate;
    return { ...m, towns: left > 0 ? { ...rest, [town]: left } : rest };
  });
  return { ...state, faith: { ...state.faith, movements } };
}
