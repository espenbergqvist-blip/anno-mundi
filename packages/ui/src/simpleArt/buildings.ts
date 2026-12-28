/** The plain picture of every building in the game, one for each level. */
import { CHAINS } from './chains.ts';
import { FAITHS } from './faiths.ts';
import { REGIONS } from './regions.ts';

export const BUILDINGS: Record<string, readonly string[]> = { ...CHAINS, ...FAITHS, ...REGIONS };

/** The plain picture of a building at a level, or undefined for one nobody has drawn yet. */
export function buildingPicture(chain: string, level = 1): string | undefined {
  const levels = BUILDINGS[chain];
  return levels?.[Math.min(Math.max(level, 1), levels.length) - 1];
}
