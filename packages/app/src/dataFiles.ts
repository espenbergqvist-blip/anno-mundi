/**
 * The names of the published data files (speed pass 5), beside the scripts, and the text shown
 * when they cannot be read. The build fills this in (gameDataPlugin.ts). In development and in the
 * tests there are none: gameData.ts reads the files of /data itself.
 */
export const DATA_FILES: {
  /** For the page and the worker. */
  shared: string;
  /** For the worker alone: neighbours and sea lanes. */
  rules: string;
  /** `app.loadFailed`: the page needs it before its texts are there. */
  failed: string;
} | null = null;
