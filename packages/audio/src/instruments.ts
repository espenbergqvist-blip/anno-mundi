/**
 * The instrument list (Phase 11): each name renders one note with the code-made voices in
 * synth.ts. Instruments are named for the family they evoke; they are simple models, not samples.
 */
import {
  BALAFON,
  BOWED,
  CHURCH_BELL,
  FLUTE,
  GONG,
  HORN,
  ORGAN,
  REED,
  SARON,
  SMALL_BELL,
  SYNTH_RATE,
  chant,
  drum,
  pluck,
  struck,
  sustained,
  type DrumKind,
} from './synth.ts';

export type InstrumentId =
  | 'oud'
  | 'qanun'
  | 'lute'
  | 'harp'
  | 'gusli'
  | 'kora'
  | 'veena'
  | 'pipa'
  | 'guqin'
  | 'koto'
  | 'dombra'
  | 'balafon'
  | 'saron'
  | 'bonang'
  | 'gong'
  | 'bell'
  | 'smallBell'
  | 'woodblock'
  | 'vielle'
  | 'lyra'
  | 'rebab'
  | 'erhu'
  | 'horsehead'
  | 'ney'
  | 'bansuri'
  | 'dizi'
  | 'shakuhachi'
  | 'quena'
  | 'suling'
  | 'shawm'
  | 'horn'
  | 'conch'
  | 'organ'
  | 'droneBow'
  | 'chantA'
  | 'chantO'
  | 'chantU';

export type PercId = DrumKind;

/** How long a note of this instrument lasts by itself (struck and plucked) or null (held). */
export function naturalLength(id: InstrumentId): number | null {
  switch (id) {
    case 'oud':
    case 'pipa':
    case 'dombra':
      return 1.6;
    case 'lute':
    case 'gusli':
      return 2.0;
    case 'qanun':
    case 'koto':
      return 2.4;
    case 'kora':
    case 'harp':
    case 'veena':
      return 3.0;
    case 'guqin':
      return 3.6;
    case 'balafon':
    case 'woodblock':
      return 0.9;
    case 'saron':
    case 'bonang':
      return 2.4;
    case 'smallBell':
      return 1.8;
    case 'gong':
      return 7;
    case 'bell':
      return 8;
    default:
      return null;
  }
}

/** Renders one note. `sec` is used only by held instruments. */
export function renderNote(
  id: InstrumentId,
  freq: number,
  sec: number,
  rate = SYNTH_RATE,
): Float32Array {
  const len = naturalLength(id) ?? sec;
  switch (id) {
    case 'oud':
      return pluck(freq, len, { bright: 0.22, decay: 1.3 }, rate);
    case 'qanun':
      return pluck(freq, len, { bright: 0.72, decay: 2.0 }, rate);
    case 'lute':
      return pluck(freq, len, { bright: 0.42, decay: 1.8 }, rate);
    case 'harp':
      return pluck(freq, len, { bright: 0.7, decay: 2.8 }, rate);
    case 'gusli':
      return pluck(freq, len, { bright: 0.6, decay: 2.0 }, rate);
    case 'kora':
      return pluck(freq, len, { bright: 0.82, decay: 2.6 }, rate);
    case 'veena':
      return pluck(freq, len, { bright: 0.62, decay: 2.8 }, rate);
    case 'pipa':
      return pluck(freq, len, { bright: 0.75, decay: 1.2 }, rate);
    case 'guqin':
      return pluck(freq, len, { bright: 0.28, decay: 3.4 }, rate);
    case 'koto':
      return pluck(freq, len, { bright: 0.65, decay: 2.2 }, rate);
    case 'dombra':
      return pluck(freq, len, { bright: 0.5, decay: 1.2 }, rate);
    case 'balafon':
      return struck(freq, len, BALAFON, {}, rate);
    case 'woodblock':
      return struck(freq, len, BALAFON, {}, rate);
    case 'saron':
      return struck(freq, len, SARON, { beatHz: 4 }, rate);
    case 'bonang':
      return struck(freq, len, SARON, { beatHz: 6 }, rate);
    case 'gong':
      return struck(freq, len, GONG, { beatHz: 1.5, swell: 0.4 }, rate);
    case 'bell':
      return struck(freq, len, CHURCH_BELL, { beatHz: 0.8 }, rate);
    case 'smallBell':
      return struck(freq, len, SMALL_BELL, {}, rate);
    case 'vielle':
      return sustained(
        freq,
        len,
        { harmonics: BOWED, attack: 0.12, vibratoDepth: 0.1, noise: 0.05, cutoff: 4200 },
        rate,
      );
    case 'lyra':
      return sustained(
        freq,
        len,
        { harmonics: BOWED, attack: 0.1, vibratoDepth: 0.14, noise: 0.06, cutoff: 3600 },
        rate,
      );
    case 'rebab':
      return sustained(
        freq,
        len,
        {
          harmonics: BOWED,
          attack: 0.1,
          vibratoDepth: 0.18,
          scoop: -0.4,
          noise: 0.06,
          cutoff: 3400,
        },
        rate,
      );
    case 'erhu':
      return sustained(
        freq,
        len,
        {
          harmonics: BOWED,
          attack: 0.12,
          vibratoDepth: 0.24,
          scoop: -0.7,
          noise: 0.05,
          cutoff: 3600,
        },
        rate,
      );
    case 'horsehead':
      return sustained(
        freq,
        len,
        { harmonics: BOWED, attack: 0.16, vibratoDepth: 0.12, noise: 0.1, cutoff: 2400 },
        rate,
      );
    case 'ney':
      return sustained(
        freq,
        len,
        {
          harmonics: FLUTE,
          attack: 0.14,
          vibratoDepth: 0.1,
          noise: 0.3,
          cutoff: 3200,
          scoop: -0.3,
        },
        rate,
      );
    case 'bansuri':
      return sustained(
        freq,
        len,
        {
          harmonics: FLUTE,
          attack: 0.1,
          vibratoDepth: 0.12,
          noise: 0.2,
          cutoff: 3600,
          scoop: -0.5,
        },
        rate,
      );
    case 'dizi':
      return sustained(
        freq,
        len,
        {
          harmonics: [1, 0.35, 0.15, 0.06],
          attack: 0.06,
          vibratoDepth: 0.12,
          noise: 0.15,
          cutoff: 5000,
        },
        rate,
      );
    case 'shakuhachi':
      return sustained(
        freq,
        len,
        {
          harmonics: FLUTE,
          attack: 0.2,
          vibratoDepth: 0.16,
          noise: 0.42,
          cutoff: 2600,
          scoop: -0.9,
        },
        rate,
      );
    case 'quena':
      return sustained(
        freq,
        len,
        { harmonics: FLUTE, attack: 0.08, vibratoDepth: 0.1, noise: 0.22, cutoff: 4200 },
        rate,
      );
    case 'suling':
      return sustained(
        freq,
        len,
        { harmonics: FLUTE, attack: 0.1, vibratoDepth: 0.08, noise: 0.18, cutoff: 3800 },
        rate,
      );
    case 'shawm':
      return sustained(
        freq,
        len,
        { harmonics: REED, attack: 0.05, vibratoDepth: 0.08, noise: 0.04, cutoff: 5200 },
        rate,
      );
    case 'horn':
      return sustained(
        freq,
        len,
        { harmonics: HORN, attack: 0.07, release: 0.3, vibratoDepth: 0.04, cutoff: 2600 },
        rate,
      );
    case 'conch':
      return sustained(
        freq,
        len,
        {
          harmonics: [1, 0.5, 0.2, 0.1],
          attack: 0.15,
          release: 0.4,
          noise: 0.12,
          cutoff: 1800,
          scoop: -1,
        },
        rate,
      );
    case 'organ':
      return sustained(
        freq,
        len,
        { harmonics: ORGAN, attack: 0.6, release: 1.0, cutoff: 2200 },
        rate,
      );
    case 'droneBow':
      return sustained(
        freq,
        len,
        {
          harmonics: BOWED,
          attack: 1.0,
          release: 1.2,
          vibratoDepth: 0.03,
          noise: 0.04,
          cutoff: 1600,
        },
        rate,
      );
    case 'chantA':
      return chant(freq, len, 'a', rate);
    case 'chantO':
      return chant(freq, len, 'o', rate);
    case 'chantU':
      return chant(freq, len, 'u', rate);
  }
}

export function renderPerc(id: PercId, rate = SYNTH_RATE): Float32Array {
  return drum(id, rate);
}
