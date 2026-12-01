/**
 * Player settings (Phase 8): kept in this browser only, never in saves. Every read and write is
 * guarded: private windows or blocked storage fall back to the defaults.
 */
export interface Settings {
  /** Keyboard pan speed in percent of normal. */
  scrollPct: 50 | 100 | 200;
  /** Interface size in percent. */
  uiPct: 90 | 100 | 115 | 130;
  colourBlind: boolean;
  /** Pacing preselected in the New game window. */
  pacing: 1 | 2;
  /** Phase 10: the 3D map, or the 2D map as a fallback. */
  map: '3d' | '2d';
  /** 3D map graphics (graphics pass): automatic, or a fixed level. */
  graphics: 'auto' | 'high' | 'medium' | 'low';
}

export const DEFAULT_SETTINGS: Settings = {
  scrollPct: 100,
  uiPct: 100,
  colourBlind: false,
  pacing: 2,
  map: '3d',
  graphics: 'auto',
};
const KEY = 'anno-mundi.settings';

export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const v = JSON.parse(raw) as Partial<Settings>;
    return {
      scrollPct:
        ([50, 100, 200] as const).find((x) => x === v.scrollPct) ?? DEFAULT_SETTINGS.scrollPct,
      uiPct: ([90, 100, 115, 130] as const).find((x) => x === v.uiPct) ?? DEFAULT_SETTINGS.uiPct,
      colourBlind: v.colourBlind === true,
      pacing: v.pacing === 1 ? 1 : 2,
      map: v.map === '2d' ? '2d' : '3d',
      graphics:
        (['auto', 'high', 'medium', 'low'] as const).find((x) => x === v.graphics) ?? 'auto',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage blocked: the settings last for this visit only.
  }
}
