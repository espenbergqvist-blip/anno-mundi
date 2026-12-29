/** Where this browser keeps the player's settings (settings.ts). */
export const SETTINGS_KEY = 'anno-mundi.settings';

/** Phase 12a: the looks of the interface; the first is the usual one. */
export const THEMES = ['lacquer', 'vellum', 'clean'] as const;

function chosen(): { theme?: unknown; readableFont?: unknown } {
  try {
    return (JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? 'null') ?? {}) as object;
  } catch {
    return {}; // Storage blocked or spoilt: the usual look.
  }
}

/**
 * Phase 12a: the chosen look applies before anything is drawn (12b: and the readable font).
 * Speed pass 5: in a file of its own, because the page's small first script (entry.ts) does this
 * before the rest of the game has arrived.
 */
export function applyLook(): void {
  const { theme, readableFont } = chosen();
  document.documentElement.dataset['theme'] = THEMES.find((x) => x === theme) ?? THEMES[0];
  document.documentElement.dataset['font'] = readableFont === true ? 'readable' : 'period';
}
