import { DATA_FILES } from './dataFiles.ts';
import type { GameData, RegionsFile } from './gameData.ts';

let held: GameData | null = null;

/** The files lie beside this script, so page and worker ask for the same address (one download). */
async function read<T>(name: string): Promise<T> {
  const res = await fetch(new URL(name, import.meta.url));
  if (!res.ok) throw new Error(`HTTP ${res.status} for game data`);
  return (await res.json()) as T;
}

/**
 * Reads the published data (speed pass 5), to be done before staticData.ts is first used. The
 * worker's rules also need the neighbours and sea lanes; the page's copy has null there, so that
 * any use of them on the page would fail at once. In development there is nothing to do.
 */
export async function loadGameData(forRules: boolean): Promise<void> {
  if (!DATA_FILES) return;
  const [data, lanes] = await Promise.all([
    read<GameData>(DATA_FILES.shared),
    forRules ? read<Pick<RegionsFile, 'adjacency' | 'seaLanes'>>(DATA_FILES.rules) : null,
  ]);
  if (lanes) {
    data.regions.adjacency = lanes.adjacency;
    data.regions.seaLanes = lanes.seaLanes;
  }
  held = data;
}

export function takeGameData(): GameData {
  if (!held) throw new Error('the game data was asked for before it was read');
  return held;
}
