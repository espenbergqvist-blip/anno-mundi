import { DEFAULT_AUDIO, type AudioSettings } from '@anno/audio';
import { UI_SIZES, type UiPct } from '@anno/ui';
import { SETTINGS_KEY as KEY, THEMES } from './look.ts';
/**
 * Player settings (Phase 8): kept in this browser only, never in saves. Every read and write is
 * guarded: private windows or blocked storage fall back to the defaults.
 */
export interface Settings {
  /** Keyboard pan speed in percent of normal. */
  scrollPct: 50 | 100 | 200;
  /** Interface size in percent (Phase 12b: 75–200; older saved choices stay valid). */
  uiPct: UiPct;
  /** Colour-blind palette, with patterns on the political map (Phase 12b). */
  colourBlind: boolean;
  /** Phase 12b: Atkinson Hyperlegible instead of the period typefaces. */
  readableFont: boolean;
  /** Pacing preselected in the New game window. */
  pacing: 1 | 2;
  /** Map graphics (graphics pass): automatic, or a fixed level. */
  graphics: 'auto' | 'high' | 'medium' | 'low';
  /** Phase 14b: the camera flies to great moments (owner decision: on by default). */
  cinematics: boolean;
  /** Phase 19: a mark on the name of every town with a wonder. */
  wonderMarks: boolean;
  /** Owner request (31 December 2026): names of realms, seas, rivers and regions on the map. */
  mapNames: boolean;
  /** Phase 12a: the look of the interface (owner decision: lacquer by default). */
  theme: (typeof THEMES)[number];
  /** Phase 15b: the advisor's hints (on by default; the tutorial game keeps its checklist). */
  advisor: boolean;
  /** Phase 18b: cards about religious life: all, important ones only, or only the player's realm. */
  faithCards: 'all' | 'important' | 'mine';
  /** Phase 16a: offer to report problems (off by default: the player must opt in). */
  offerReports: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  scrollPct: 100,
  uiPct: 100,
  colourBlind: false,
  readableFont: false,
  pacing: 2,
  graphics: 'auto',
  cinematics: true,
  wonderMarks: true,
  mapNames: true,
  theme: 'lacquer',
  advisor: true,
  faithCards: 'important',
  offerReports: false,
};

export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    // (Settings stored before 2027 may also name a kind of map, `map`: there is only one now.)
    const v = JSON.parse(raw) as Partial<Settings>;
    return {
      scrollPct:
        ([50, 100, 200] as const).find((x) => x === v.scrollPct) ?? DEFAULT_SETTINGS.scrollPct,
      uiPct: UI_SIZES.find((x) => x === v.uiPct) ?? DEFAULT_SETTINGS.uiPct,
      colourBlind: v.colourBlind === true,
      readableFont: v.readableFont === true,
      pacing: v.pacing === 1 ? 1 : 2,
      graphics:
        (['auto', 'high', 'medium', 'low'] as const).find((x) => x === v.graphics) ?? 'auto',
      cinematics: v.cinematics !== false,
      wonderMarks: v.wonderMarks !== false,
      mapNames: v.mapNames !== false,
      theme: THEMES.find((x) => x === v.theme) ?? DEFAULT_SETTINGS.theme,
      advisor: v.advisor !== false,
      faithCards:
        (['all', 'important', 'mine'] as const).find((x) => x === v.faithCards) ?? 'important',
      offerReports: v.offerReports === true,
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

/**
 * For the browser tests, and nowhere offered to players (1 January 2027): machines without a
 * graphics chip draw a big 3D picture for seconds. With `light` stored under this name the map is
 * drawn with little work (`MapViewOptions.light`); `tests/e2e/light.ts` stores it. `?maxfps=` in the
 * address sets how many pictures a second there are at most.
 */
export function testDrawing(): { maxFps: number; light: boolean } {
  let light = false;
  try {
    light = window.localStorage.getItem('anno-mundi.testDrawing') === 'light';
  } catch {
    // Storage blocked: as for everybody.
  }
  return {
    maxFps: Number(new URLSearchParams(window.location.search).get('maxfps')) || 0,
    light,
  };
}

/** Phase 11: sound settings, kept in this browser beside the others (never in saves). */
const AUDIO_KEY = 'anno-mundi.audio';
const pct = (v: unknown, d: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : d;

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = window.localStorage.getItem(AUDIO_KEY);
    if (!raw) return { ...DEFAULT_AUDIO };
    const v = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      master: pct(v.master, DEFAULT_AUDIO.master),
      music: pct(v.music, DEFAULT_AUDIO.music),
      ambience: pct(v.ambience, DEFAULT_AUDIO.ambience),
      ui: pct(v.ui, DEFAULT_AUDIO.ui),
      voice: pct(v.voice, DEFAULT_AUDIO.voice),
      muteOnBlur: v.muteOnBlur !== false,
      sacred: v.sacred !== false,
    };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
}

export function saveAudioSettings(s: AudioSettings): void {
  try {
    window.localStorage.setItem(AUDIO_KEY, JSON.stringify(s));
  } catch {
    // Storage blocked: the settings last for this visit only.
  }
}
