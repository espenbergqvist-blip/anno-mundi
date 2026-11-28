/** Builds the real scenario world in Node (tools, long runs, tests). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildWorld, economyRulesFrom, type World } from '@anno/sim';
import { DATA, loadData, type GameData } from './loadData.ts';

export function loadWorld(scenarioId = 'regional_slice'): { world: World; data: GameData } {
  const data = loadData();
  const scenario = data.scenarios.find((s) => s.id === scenarioId);
  if (!scenario) throw new Error(`no scenario ${scenarioId}`);
  const regions = JSON.parse(readFileSync(join(DATA, 'map', 'regions.json'), 'utf8')) as {
    adjacency: [string, string][];
    seaLanes: [string, string, number][];
  };
  const world = buildWorld({
    rules: economyRulesFrom(data.balance),
    settlements: data.settlements,
    buildings: data.buildings,
    units: data.units,
    resources: data.resources,
    cultures: data.cultures,
    factions: data.factions,
    activeSettlements: scenario.settlements,
    adjacency: regions.adjacency,
    seaLanes: regions.seaLanes,
  });
  return { world, data };
}
