/**
 * Interface sounds (Phase 11): one family of quill, parchment, seal, coin, drum, horn and bell.
 * Each event plays a recording when the game has one, otherwise a sound made in code, so no event
 * is ever silent for want of a file.
 */
import type { InstrumentId, PercId } from './instruments.ts';

export const SOUND_EVENTS = [
  'click',
  'open',
  'close',
  'select',
  'endTurn',
  'newTurn',
  'coins',
  'build',
  'recruit',
  'order',
  'war',
  'peace',
  'treaty',
  'error',
  'seal',
  'quill',
  'event',
  'siege',
  'capture',
  'victory',
  'defeat',
] as const;
export type SoundEvent = (typeof SOUND_EVENTS)[number];

/** A code-made fallback: notes on the instruments in instruments.ts. */
export interface SynthCue {
  notes: readonly {
    inst?: InstrumentId;
    perc?: PercId;
    freq?: number;
    at: number;
    len: number;
    gain: number;
  }[];
}

export interface SoundRecipe {
  /** Recording ids to try first (from recordings.json), in order. */
  recordings: readonly string[];
  /** Played when no recording is available. */
  synth: SynthCue;
  /** Relative loudness on the interface channel. */
  gain: number;
}

const bell = (f: number, at = 0, g = 0.6) => ({
  inst: 'smallBell' as const,
  freq: f,
  at,
  len: 1.5,
  gain: g,
});

export const RECIPES: Readonly<Record<SoundEvent, SoundRecipe>> = {
  click: {
    recordings: [],
    synth: { notes: [{ perc: 'click', at: 0, len: 0, gain: 0.35 }] },
    gain: 0.35,
  },
  open: {
    recordings: ['ui_page'],
    synth: { notes: [{ perc: 'rattle', at: 0, len: 0, gain: 0.3 }] },
    gain: 0.5,
  },
  close: {
    recordings: ['ui_page'],
    synth: { notes: [{ perc: 'rattle', at: 0, len: 0, gain: 0.22 }] },
    gain: 0.35,
  },
  select: {
    recordings: [],
    synth: { notes: [{ inst: 'woodblock', freq: 520, at: 0, len: 0.4, gain: 0.35 }] },
    gain: 0.35,
  },
  endTurn: {
    recordings: ['ui_handbell'],
    synth: { notes: [bell(880), bell(1320, 0.12, 0.4)] },
    gain: 0.6,
  },
  newTurn: {
    recordings: ['ui_page'],
    synth: { notes: [{ perc: 'rattle', at: 0, len: 0, gain: 0.3 }] },
    gain: 0.5,
  },
  coins: {
    recordings: ['ui_coins'],
    synth: { notes: [bell(2600, 0, 0.3), bell(3100, 0.05, 0.25), bell(2900, 0.11, 0.2)] },
    gain: 0.5,
  },
  build: {
    recordings: ['ui_stamp'],
    synth: {
      notes: [
        { inst: 'woodblock', freq: 180, at: 0, len: 0.4, gain: 0.6 },
        { inst: 'woodblock', freq: 160, at: 0.18, len: 0.4, gain: 0.5 },
      ],
    },
    gain: 0.55,
  },
  recruit: {
    recordings: ['ui_drum'],
    synth: {
      notes: [
        { perc: 'low', at: 0, len: 0, gain: 0.7 },
        { perc: 'frame', at: 0.22, len: 0, gain: 0.5 },
      ],
    },
    gain: 0.55,
  },
  order: {
    recordings: [],
    synth: { notes: [{ perc: 'frame', at: 0, len: 0, gain: 0.35 }] },
    gain: 0.4,
  },
  war: {
    recordings: ['ui_horn', 'ui_drum'],
    synth: {
      notes: [
        { perc: 'taiko', at: 0, len: 0, gain: 0.8 },
        { inst: 'horn', freq: 146.83, at: 0.15, len: 1.2, gain: 0.6 },
        { inst: 'horn', freq: 220, at: 0.9, len: 1.4, gain: 0.6 },
      ],
    },
    gain: 0.7,
  },
  peace: {
    recordings: ['ui_handbell'],
    synth: { notes: [bell(660), bell(990, 0.25, 0.5), bell(1320, 0.5, 0.4)] },
    gain: 0.55,
  },
  treaty: {
    recordings: ['ui_quill', 'ui_stamp'],
    synth: {
      notes: [
        { perc: 'rattle', at: 0, len: 0, gain: 0.25 },
        { inst: 'woodblock', freq: 200, at: 0.4, len: 0.4, gain: 0.6 },
      ],
    },
    gain: 0.55,
  },
  error: {
    recordings: [],
    synth: {
      notes: [
        { inst: 'woodblock', freq: 150, at: 0, len: 0.4, gain: 0.5 },
        { inst: 'woodblock', freq: 120, at: 0.1, len: 0.4, gain: 0.5 },
      ],
    },
    gain: 0.4,
  },
  seal: {
    recordings: ['ui_stamp'],
    synth: { notes: [{ inst: 'woodblock', freq: 170, at: 0, len: 0.5, gain: 0.7 }] },
    gain: 0.55,
  },
  quill: {
    recordings: ['ui_quill'],
    synth: {
      notes: [
        { perc: 'rattle', at: 0, len: 0, gain: 0.2 },
        { perc: 'rattle', at: 0.12, len: 0, gain: 0.15 },
      ],
    },
    gain: 0.45,
  },
  event: {
    recordings: ['ui_page'],
    synth: { notes: [bell(523, 0, 0.4), bell(784, 0.2, 0.35)] },
    gain: 0.5,
  },
  siege: {
    recordings: ['ui_drum'],
    synth: {
      notes: [
        { perc: 'taiko', at: 0, len: 0, gain: 0.8 },
        { perc: 'taiko', at: 0.45, len: 0, gain: 0.7 },
      ],
    },
    gain: 0.6,
  },
  capture: {
    recordings: ['ui_horn'],
    synth: {
      notes: [
        { inst: 'horn', freq: 196, at: 0, len: 0.6, gain: 0.6 },
        { inst: 'horn', freq: 293.66, at: 0.5, len: 1.2, gain: 0.6 },
      ],
    },
    gain: 0.65,
  },
  victory: {
    // A horn, not church bells: victory sounds the same for every faith.
    recordings: ['ui_horn'],
    synth: {
      notes: [
        { inst: 'bell', freq: 261.63, at: 0, len: 4, gain: 0.7 },
        { inst: 'bell', freq: 392, at: 0.6, len: 4, gain: 0.5 },
      ],
    },
    gain: 0.6,
  },
  defeat: {
    recordings: [],
    synth: {
      notes: [
        { inst: 'droneBow', freq: 110, at: 0, len: 3, gain: 0.5 },
        { inst: 'droneBow', freq: 116.54, at: 0.3, len: 3, gain: 0.4 },
      ],
    },
    gain: 0.55,
  },
};

export type StingOutcome = 'win' | 'loss' | 'draw';
export type StingScale = 'small' | 'large';

/** The short cue that opens a battle report (by outcome and size). */
export function stingCue(outcome: StingOutcome, scale: StingScale): SynthCue {
  const big = scale === 'large';
  const drums = big
    ? [
        { perc: 'taiko' as const, at: 0, len: 0, gain: 0.9 },
        { perc: 'taiko' as const, at: 0.35, len: 0, gain: 0.8 },
        { perc: 'taiko' as const, at: 0.7, len: 0, gain: 0.9 },
      ]
    : [
        { perc: 'low' as const, at: 0, len: 0, gain: 0.7 },
        { perc: 'low' as const, at: 0.4, len: 0, gain: 0.6 },
      ];
  const t = big ? 1.05 : 0.7;
  if (outcome === 'win')
    return {
      notes: [
        ...drums,
        { inst: 'horn', freq: 196, at: t, len: 0.45, gain: 0.6 },
        { inst: 'horn', freq: 293.66, at: t + 0.4, len: 0.45, gain: 0.6 },
        { inst: 'horn', freq: 392, at: t + 0.8, len: big ? 2 : 1.2, gain: 0.65 },
        ...(big ? [{ inst: 'bell' as const, freq: 392, at: t + 0.8, len: 4, gain: 0.45 }] : []),
      ],
    };
  if (outcome === 'loss')
    return {
      notes: [
        ...drums,
        { inst: 'horn', freq: 220, at: t, len: 0.8, gain: 0.5 },
        { inst: 'horn', freq: 207.65, at: t + 0.7, len: 0.8, gain: 0.45 },
        { inst: 'droneBow', freq: 110, at: t + 0.7, len: big ? 3 : 2, gain: 0.5 },
      ],
    };
  return {
    notes: [
      ...drums,
      { inst: 'horn', freq: 220, at: t, len: 0.8, gain: 0.5 },
      { inst: 'horn', freq: 220, at: t + 0.8, len: 1, gain: 0.45 },
    ],
  };
}
