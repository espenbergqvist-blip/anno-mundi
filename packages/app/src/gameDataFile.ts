/**
 * Speed pass 5: what the published game has in the place of gameData.ts (gameDataPlugin.ts): the
 * same lists, checked when the game was built, read from a file by the page's and the worker's
 * first script (entry.ts, workerEntry.ts) before anything that needs them runs.
 */
import type { GameData } from './gameData.ts';
import { takeGameData } from './loadGameData.ts';

export const gameData: GameData = takeGameData();
