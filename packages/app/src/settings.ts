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
  /** Phase 10: the 3D map, or the 2D map as a fallback. */
  map: '3d' | '2d';
  /** Map graphics (graphics pass): automatic, or a fixed level; the 2D map knows only "low". */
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
  map: '3d',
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
    const v = JSON.parse(raw) as Partial<Settings>;
    return {
      scrollPct:
        ([50, 100, 200] as const).find((x) => x === v.scrollPct) ?? DEFAULT_SETTINGS.scrollPct,
      uiPct: UI_SIZES.find((x) => x === v.uiPct) ?? DEFAULT_SETTINGS.uiPct,
      colourBlind: v.colourBlind === true,
      readableFont: v.readableFont === true,
      pacing: v.pacing === 1 ? 1 : 2,
      map: v.map === '2d' ? '2d' : '3d',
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
