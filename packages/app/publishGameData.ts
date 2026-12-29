import type { GameData } from './src/gameData.ts';

/** Throws when JSON cannot hold `v` exactly as it is, so that nothing changes on the way. */
function mustFit(v: unknown, at: string): void {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
  if (typeof v === 'number' && Number.isFinite(v) && !Object.is(v, -0)) return;
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) mustFit(v[i], `${at}[${i}]`);
    return;
  }
  if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    for (const [k, x] of Object.entries(v)) mustFit(x, `${at}.${k}`);
    return;
  }
  throw new Error(`game data: ${at} (${String(v)}) cannot be written as JSON`);
}

/**
 * Speed pass 5: the checked data as the published game reads it: `shared` by the page and the
 * worker, `rules` by the worker alone (neighbours and sea lanes, the bulk of the region bake).
 * Everything is as the checkers give it, in the same order, except the source notes per field of
 * each town (`fieldProvenance`, a fifth of it all): they are for the project's own reports, and no
 * window shows them. The town's own note and the list of sources stay.
 */
export function publishGameData(data: GameData): { shared: string; rules: string } {
  const { adjacency, seaLanes } = data.regions;
  const shared = {
    ...data,
    settlements: data.settlements.map(({ fieldProvenance: _, ...town }) => town),
    regions: { ...data.regions, adjacency: null, seaLanes: null },
  };
  const rules = { adjacency, seaLanes };
  mustFit(shared, 'shared');
  mustFit(rules, 'rules');
  return { shared: JSON.stringify(shared), rules: JSON.stringify(rules) };
}
