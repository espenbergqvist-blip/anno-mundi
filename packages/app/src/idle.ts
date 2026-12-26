import { buildOptions, type GameState, type World } from '@anno/sim';

/**
 * Phase 17a (M11): a town is idle when nothing is being built there and at least one building is
 * allowed now. Money is not counted, so a poor town that could build later still shows; a town
 * where everything is built, or where nothing is open yet (tier, technology, population), does not.
 */
export function isIdle(world: World, s: GameState, id: string): boolean {
  const st = s.settlements[id];
  if (!st || st.buildQueue.length > 0) return false;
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
