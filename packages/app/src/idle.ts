import {
  buildOptions,
  fleetMovementOf,
  merchantIncomeYear,
  type AgentState,
  type FleetState,
  type GameState,
  type SettlementState,
  type World,
} from '@anno/sim';

/**
 * Phase 17a (M11): a town is idle when nothing is being built there and at least one building is
 * allowed now. Money is not counted, so a poor town that could build later still shows; a town
 * where everything is built, or where nothing is open yet (tier, technology, population), does not.
 */
export function isIdle(world: World, s: GameState, id: string): boolean {
  const st = s.settlements[id];
  if (!st || st.buildQueue.length > 0) return false;
  // (Speed pass 4: the top bar, the side list and the counsellors each ask this of every own town
  // after every order; the second and third time the answer is ready.)
  let known = asked.get(s);
  if (!known) asked.set(s, (known = new Map()));
  let idle = known.get(id);
  if (idle === undefined) known.set(id, (idle = canBuildNow(world, s, id, st)));
  return idle;
}

const asked = new WeakMap<GameState, Map<string, boolean>>();

function canBuildNow(world: World, s: GameState, id: string, st: SettlementState): boolean {
  const techs = s.factions[st.owner]?.techs ?? [];
  return buildOptions(
    world,
    st,
    id,
    s.meta.pacing,
    s.settlements,
    techs,
    s.factions[st.owner]?.religion,
  ).some((o) => o.ok);
}

/**
 * Owner request (27 December 2026): an agent is idle when it has neither moved nor acted this turn
 * and has no journey or standing work: a cleric without a task, a merchant who earns nothing where it stands.
 */
export function isIdleAgent(world: World, a: AgentState): boolean {
  if (a.movement < world.agents.movementPoints || a.plan?.length) return false;
  if (a.kind === 'cleric') return !a.task;
  if (a.kind === 'merchant') return merchantIncomeYear(world, a) === 0;
  return true;
}

/**
 * Owner request (27 December 2026): an army aboard a fleet waits for orders when the fleet has no
 * voyage planned and has not sailed this turn.
 */
export function waitsAboard(world: World, f: FleetState): boolean {
  return f.carrying !== null && !f.plan?.length && f.movement >= fleetMovementOf(world);
}
