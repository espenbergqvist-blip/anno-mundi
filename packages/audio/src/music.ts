/**
 * The adaptive score (Phase 11): eleven regional palettes (Oceania shares the Americas one) and a composer that writes the music
 * one bar at a time. Pure functions only, so the music is testable in Node; `engine.ts` plays it.
 *
 * Layers: base (drone or ostinato), rhythm, melody, tension and triumph. The mood sets how loud
 * each layer is; changes start on a bar line and fade over one bar. Display only: the music reads
 * the game, it never changes it.
 */
import type { InstrumentId, PercId } from './instruments.ts';

export const REGIONS = [
  'latin_europe',
  'eastern_europe',
  'byzantine',
  'islamic_west',
  'islamic_east',
  'sub_saharan_africa',
  'south_asia',
  'east_asia',
  'southeast_asia',
  'steppe',
  'americas',
  'oceania',
] as const;
export type Region = (typeof REGIONS)[number];

export const MOODS = [
  'title',
  'peace',
  'tension',
  'war',
  'siege',
  'plague',
  'victory',
  'defeat',
] as const;
export type Mood = (typeof MOODS)[number];

export const LAYERS = ['base', 'rhythm', 'melody', 'tension', 'triumph'] as const;
export type Layer = (typeof LAYERS)[number];

/** How loud each layer plays in each mood (0–1). */
export const MOOD_MIX: Readonly<Record<Mood, Readonly<Record<Layer, number>>>> = {
  title: { base: 0.8, rhythm: 0.25, melody: 0.9, tension: 0, triumph: 0.25 },
  peace: { base: 0.75, rhythm: 0.35, melody: 0.8, tension: 0, triumph: 0 },
  tension: { base: 0.75, rhythm: 0.55, melody: 0.55, tension: 0.55, triumph: 0 },
  war: { base: 0.65, rhythm: 1, melody: 0.55, tension: 0.8, triumph: 0 },
  siege: { base: 0.85, rhythm: 0.5, melody: 0.3, tension: 1, triumph: 0 },
  plague: { base: 0.7, rhythm: 0, melody: 0.35, tension: 0.35, triumph: 0 },
  victory: { base: 0.8, rhythm: 0.7, melody: 0.9, tension: 0, triumph: 1 },
  defeat: { base: 0.7, rhythm: 0, melody: 0.4, tension: 0.2, triumph: 0 },
};

/** A percussion pattern: one character per step ('.' = rest; letters map to drums). */
export interface Pattern {
  steps: string;
  kit: Readonly<Record<string, PercId>>;
}

export interface Palette {
  region: Region;
  /** Tonic in Hz (the lower octave of the melody). */
  tonic: number;
  /** Scale degrees in semitones above the tonic (fractions allowed for neutral intervals). */
  scale: readonly number[];
  bpm: number;
  /** Steps per bar (16 = four beats of semiquavers; 12 = four beats of triplets or 6/8). */
  steps: 12 | 16;
  /** Base layer: a held drone (tonic and fifth) or a repeating ostinato on a struck instrument. */
  base:
    | { kind: 'drone'; inst: InstrumentId }
    | { kind: 'ostinato'; inst: InstrumentId; degrees: readonly number[] };
  melody: readonly InstrumentId[];
  /** Melody rhythms: 'x' = a note starts, '-' = it is held, '.' = silence. */
  rhythms: readonly string[];
  /** Grace notes and slides before long notes (maqam and raga traditions). */
  ornament: boolean;
  peace: Pattern;
  war: Pattern;
  tension: InstrumentId;
  triumph: readonly InstrumentId[];
  /** Struck instrument that marks the end of each four-bar cycle (gamelan gong), if any. */
  cycle?: InstrumentId;
}

const kitMid: Record<string, PercId> = {
  D: 'low',
  T: 'darbuka',
  F: 'frame',
  R: 'rattle',
  K: 'click',
};
const kitHand: Record<string, PercId> = {
  D: 'low',
  T: 'tabla',
  F: 'frame',
  R: 'rattle',
  K: 'click',
};
const kitBig: Record<string, PercId> = {
  D: 'taiko',
  T: 'frame',
  F: 'frame',
  R: 'rattle',
  K: 'click',
};

const S = (n: number) => n;

const AMERICAS: Palette = {
  region: 'americas',
  tonic: 164.81,
  scale: [0, 3, 5, 7, 10],
  bpm: 80,
  steps: 16,
  base: { kind: 'ostinato', inst: 'woodblock', degrees: [0, 0, 2, 0, 3, 0, 2, 0] },
  melody: ['quena', 'quena', 'harp'],
  rhythms: ['x-x-x---x-x-x---', 'x---x-xx--x-x---', 'x-xx-x--x-------'],
  ornament: false,
  peace: { steps: 'D...R...D...R...', kit: kitMid },
  war: { steps: 'D.D.R.D.D.DDR.D.', kit: kitMid },
  tension: 'droneBow',
  triumph: ['conch', 'conch'],
};

export const PALETTES: Readonly<Record<Region, Palette>> = {
  latin_europe: {
    region: 'latin_europe',
    tonic: 146.83,
    scale: [0, 2, 3, 5, 7, 9, 10],
    bpm: 78,
    steps: 12,
    base: { kind: 'drone', inst: 'organ' },
    melody: ['vielle', 'lute', 'chantA'],
    rhythms: ['x--x-xx--x--', 'x-----x--x-x', 'x--x--x--x--', 'x-x-x-x-----'],
    ornament: false,
    peace: { steps: 'F.....F..R..', kit: kitMid },
    war: { steps: 'D..F..D.DF..', kit: kitMid },
    tension: 'droneBow',
    triumph: ['horn', 'bell'],
  },
  eastern_europe: {
    region: 'eastern_europe',
    tonic: 164.81,
    scale: [0, 2, 3, 5, 7, 8, 10],
    bpm: 70,
    steps: 16,
    base: { kind: 'drone', inst: 'droneBow' },
    melody: ['gusli', 'chantO', 'vielle'],
    rhythms: ['x---x-x-x---x---', 'x-x-x---x-------', 'x---x---x-x-x---'],
    ornament: false,
    peace: { steps: 'F.......F...R...', kit: kitMid },
    war: { steps: 'D...F.D.D...F.D.', kit: kitMid },
    tension: 'droneBow',
    triumph: ['horn', 'bell'],
  },
  byzantine: {
    region: 'byzantine',
    tonic: 146.83,
    scale: [0, 1, 4, 5, 7, 8, 10],
    bpm: 60,
    steps: 16,
    base: { kind: 'drone', inst: 'chantO' },
    melody: ['chantA', 'lyra', 'chantA'],
    rhythms: ['x---x---x-------', 'x-------x---x---', 'x---x-x-x-------'],
    ornament: true,
    peace: { steps: '........K.......', kit: kitMid },
    war: { steps: 'D.......D...F...', kit: kitMid },
    tension: 'droneBow',
    triumph: ['bell', 'horn'],
  },
  islamic_west: {
    region: 'islamic_west',
    tonic: 146.83,
    scale: [0, 1, 4, 5, 7, 8, 10],
    bpm: 84,
    steps: 16,
    base: { kind: 'drone', inst: 'droneBow' },
    melody: ['oud', 'ney', 'qanun'],
    rhythms: ['x-xx-x-xx-x-x---', 'x---x-x-x-xxx---', 'x-x-x---x-x-x-x-'],
    ornament: true,
    peace: { steps: 'D..T..T.D...T...', kit: kitMid },
    war: { steps: 'D.DT..T.D.DT.TT.', kit: kitMid },
    tension: 'droneBow',
    triumph: ['shawm', 'horn'],
  },
  islamic_east: {
    region: 'islamic_east',
    tonic: 130.81,
    // Rast: neutral third and seventh (a quarter tone below the major intervals).
    scale: [0, 2, S(3.5), 5, 7, 9, S(10.5)],
    bpm: 72,
    steps: 12,
    base: { kind: 'drone', inst: 'droneBow' },
    melody: ['oud', 'ney', 'rebab'],
    rhythms: ['x--x-xx-----', 'x-xx--x--x--', 'x--x--x-x---'],
    ornament: true,
    peace: { steps: 'D..T.TD..T..', kit: kitMid },
    war: { steps: 'D.DT.TD.DTT.', kit: kitMid },
    tension: 'droneBow',
    triumph: ['horn', 'shawm'],
  },
  sub_saharan_africa: {
    region: 'sub_saharan_africa',
    tonic: 196,
    scale: [0, 2, 4, 7, 9],
    bpm: 96,
    steps: 12,
    base: { kind: 'ostinato', inst: 'balafon', degrees: [0, 2, 4, 2, 0, 3, 4, 2] },
    melody: ['kora', 'kora', 'balafon'],
    rhythms: ['x-xx-x-xx-x-', 'x-x-xx-x-xx-', 'xx-x-x-xx-x-'],
    ornament: false,
    peace: { steps: 'R.RR.R.RR.R.', kit: kitHand },
    war: { steps: 'D.FD.FD.FDF.', kit: kitHand },
    tension: 'droneBow',
    triumph: ['horn', 'balafon'],
  },
  south_asia: {
    region: 'south_asia',
    tonic: 138.59,
    scale: [0, 2, 4, 6, 7, 9, 11],
    bpm: 66,
    steps: 16,
    base: { kind: 'drone', inst: 'droneBow' },
    melody: ['veena', 'bansuri', 'veena'],
    rhythms: ['x---x-x-x-------', 'x-x-x---x---x-x-', 'x-------x-x-x---'],
    ornament: true,
    peace: { steps: 'D...T.T.D...T...', kit: kitHand },
    war: { steps: 'D.T.D.TTD.T.DDT.', kit: kitHand },
    tension: 'droneBow',
    triumph: ['shawm', 'smallBell'],
  },
  east_asia: {
    region: 'east_asia',
    tonic: 146.83,
    scale: [0, 2, 4, 7, 9],
    bpm: 62,
    steps: 16,
    base: { kind: 'drone', inst: 'droneBow' },
    melody: ['guqin', 'dizi', 'pipa', 'erhu'],
    rhythms: ['x-------x---x---', 'x---x---x-------', 'x-x-x-------x---'],
    ornament: true,
    peace: { steps: 'K.......K.......', kit: kitBig },
    war: { steps: 'D...D.D.D...DDD.', kit: kitBig },
    tension: 'droneBow',
    triumph: ['gong', 'horn'],
  },
  southeast_asia: {
    region: 'southeast_asia',
    tonic: 146.83,
    // Slendro-like: five nearly equal steps to the octave.
    scale: [0, S(2.4), S(4.8), S(7.2), S(9.6)],
    bpm: 72,
    steps: 16,
    base: { kind: 'ostinato', inst: 'saron', degrees: [0, 1, 2, 1, 3, 2, 1, 0] },
    melody: ['bonang', 'suling', 'bonang'],
    rhythms: ['x-x-x-x-x-x-x-x-', 'x---x-x-x---x-x-', 'x-x---x-x-x---x-'],
    ornament: false,
    peace: { steps: 'T.......T...T...', kit: kitMid },
    war: { steps: 'D.T.D.T.D.TTD.T.', kit: kitMid },
    tension: 'droneBow',
    triumph: ['gong', 'saron'],
    cycle: 'gong',
  },
  steppe: {
    region: 'steppe',
    tonic: 110,
    scale: [0, 3, 5, 7, 10],
    bpm: 92,
    steps: 12,
    base: { kind: 'drone', inst: 'chantU' },
    melody: ['horsehead', 'dombra', 'horsehead'],
    rhythms: ['x-xx-xx-xx--', 'x--x-xx--x--', 'x-xx-x--x---'],
    ornament: true,
    peace: { steps: 'F.FF.F......', kit: kitMid },
    war: { steps: 'D.DD.DD.DD.D', kit: kitMid },
    tension: 'droneBow',
    triumph: ['horn', 'horn'],
  },
  americas: AMERICAS,
  // Phase 17c-2 (J4): Oceania has no palette of its own yet; it reuses the Americas palette
  // (pentatonic flutes over a struck ostinato, conch calls), which suits the Pacific best of those
  // there are. A palette of its own (slit drums, nose flute, chant) is a later idea.
  oceania: { ...AMERICAS, region: 'oceania' },
};

/** Culture group (data/cultures) → musical region. */
export const GROUP_REGION: Readonly<Record<string, Region>> = {
  americas_oceania: 'americas',
  mesoamerica: 'americas',
  arab_andalusi: 'islamic_west',
  byzantine_caucasus: 'byzantine',
  east_asia: 'east_asia',
  latin_west: 'latin_europe',
  norse_gaelic: 'latin_europe',
  nile_horn: 'sub_saharan_africa',
  persianate_turkic: 'islamic_east',
  sahelian: 'sub_saharan_africa',
  slavic_carpathian: 'eastern_europe',
  south_asia: 'south_asia',
  southeast_asia: 'southeast_asia',
  steppe: 'steppe',
  swahili_southern: 'sub_saharan_africa',
};

export function regionOfGroup(group: string): Region {
  return GROUP_REGION[group] ?? 'latin_europe';
}

/** Seconds per bar for a palette (4 beats). */
export function barSeconds(p: Palette): number {
  return (4 * 60) / p.bpm;
}

/** The next bar line at or after `now`, for a piece that started at `start`. */
export function nextBarTime(now: number, start: number, barSec: number): number {
  if (now <= start) return start;
  return start + Math.ceil((now - start) / barSec - 1e-9) * barSec;
}

/** Frequency of a scale degree; degrees past the scale length climb into higher octaves. */
export function degreeFreq(p: Palette, degree: number): number {
  const n = p.scale.length;
  const oct = Math.floor(degree / n);
  const idx = ((degree % n) + n) % n;
  return p.tonic * Math.pow(2, oct + p.scale[idx]! / 12);
}

export interface NoteEvent {
  layer: Layer;
  /** Instrument for pitched notes; percussion uses `perc`. */
  inst?: InstrumentId;
  perc?: PercId;
  freq?: number;
  /** Start within the bar, in seconds. */
  at: number;
  /** Held length in seconds (held instruments only). */
  len: number;
  gain: number;
  /** -1 (left) … 1 (right). */
  pan: number;
}

/** A tiny seeded generator for phrase shapes (display only). */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(...xs: number[]): number {
  let h = 2166136261;
  for (const x of xs) {
    h ^= x;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Bars per section; the last bars of each section rest the melody and drums so the music breathes. */
export const SECTION_BARS = 28;
export const REST_BARS = 4;

/** Held lengths are rounded to these many steps so notes can be rendered once and reused. */
export const HOLD_STEPS = [1, 2, 3, 4, 6, 8, 12, 16] as const;
function roundHold(steps: number): number {
  let best: number = HOLD_STEPS[0];
  for (const h of HOLD_STEPS) if (Math.abs(h - steps) < Math.abs(best - steps)) best = h;
  return best;
}

/**
 * Writes one bar. The same palette, seed and bar number always give the same notes, so a phrase
 * comes back when the section repeats (form A A′ B A).
 */
export function composeBar(p: Palette, bar: number, mood: Mood, seed = 1): NoteEvent[] {
  const out: NoteEvent[] = [];
  const barSec = barSeconds(p);
  const step = barSec / p.steps;
  const inSection = bar % SECTION_BARS;
  const resting = inSection >= SECTION_BARS - REST_BARS;
  const section = Math.floor(bar / SECTION_BARS);
  const mix = MOOD_MIX[mood];

  // Base: a drone every two bars (tonic and fifth), or a struck ostinato every bar.
  if (p.base.kind === 'drone') {
    if (bar % 2 === 0) {
      out.push({
        layer: 'base',
        inst: p.base.inst,
        freq: degreeFreq(p, 0) / 2,
        at: 0,
        len: barSec * 2 + 0.6,
        gain: 0.55,
        pan: -0.15,
      });
      const fifth = p.scale.indexOf(7);
      if (fifth >= 0)
        out.push({
          layer: 'base',
          inst: p.base.inst,
          freq: degreeFreq(p, fifth) / 2,
          at: 0.05,
          len: barSec * 2 + 0.6,
          gain: 0.3,
          pan: 0.15,
        });
    }
  } else {
    const degs = p.base.degrees;
    const every = p.steps / degs.length;
    degs.forEach((d, i) => {
      out.push({
        layer: 'base',
        inst: p.base.inst,
        freq: degreeFreq(p, d),
        at: i * every * step,
        len: step * every,
        gain: 0.32,
        pan: -0.25,
      });
    });
  }
  if (p.cycle && bar % 4 === 3)
    out.push({
      layer: 'base',
      inst: p.cycle,
      freq: degreeFreq(p, 0) / 2,
      at: (p.steps - 1) * step,
      len: 6,
      gain: 0.5,
      pan: 0,
    });

  // Rhythm: the war pattern when the mood is tense.
  if (!resting) {
    const warlike = mood === 'war' || mood === 'siege' || mood === 'tension';
    const pat = warlike ? p.war : p.peace;
    for (let i = 0; i < pat.steps.length && i < p.steps; i++) {
      const c = pat.steps[i]!;
      const perc = pat.kit[c];
      if (!perc) continue;
      const accent = i === 0 ? 1 : i % (p.steps / 4) === 0 ? 0.8 : 0.6;
      out.push({
        layer: 'rhythm',
        perc,
        at: i * step,
        len: 0,
        gain: 0.5 * accent,
        pan: c === 'D' ? 0 : 0.3,
      });
    }
  }

  // Melody: four-bar phrases; phrase A comes back in the section's third quarter.
  if (!resting && mix.melody > 0) {
    const phrase = Math.floor(inSection / 4);
    const form = [0, 0, 1, 0, 2, 2, 0][phrase] ?? 0;
    const rnd = mulberry(hash(seed, section, form, p.tonic | 0));
    const inBar = inSection % 4;
    // Walk the whole phrase from its start so each bar continues the previous one.
    let deg = p.scale.length; // the octave above the tonic
    const inst = p.melody[(section + form) % p.melody.length]!;
    const sparse = mood === 'plague' || mood === 'defeat';
    for (let b = 0; b <= inBar; b++) {
      const rhythm = p.rhythms[Math.floor(rnd() * p.rhythms.length)]!;
      for (let i = 0; i < rhythm.length; i++) {
        if (rhythm[i] !== 'x') continue;
        let hold = 1;
        while (i + hold < rhythm.length && rhythm[i + hold] === '-') hold++;
        // Mostly steps, sometimes a leap; drift back towards the middle of the range.
        const r = rnd();
        const move = r < 0.35 ? -1 : r < 0.7 ? 1 : r < 0.8 ? -2 : r < 0.9 ? 2 : r < 0.95 ? 3 : -3;
        deg = Math.max(2, Math.min(p.scale.length * 2 - 1, deg + move));
        // The last note of the phrase comes home to the tonic or the fifth.
        const last = b === 3 && rhythm.slice(i + 1).indexOf('x') < 0;
        if (last)
          deg = rnd() < 0.6 ? p.scale.length : Math.max(0, p.scale.indexOf(7)) + p.scale.length;
        const skip = sparse && rnd() < 0.5;
        if (b !== inBar || skip) continue;
        const at = i * step;
        const len = roundHold(hold) * step;
        const freq = degreeFreq(p, deg);
        if (p.ornament && hold >= 3 && i > 0) {
          // A grace note from the degree above, just before the beat.
          out.push({
            layer: 'melody',
            inst,
            freq: degreeFreq(p, deg + 1),
            at: Math.max(0, at - step * 0.5),
            len: step * 0.5,
            gain: 0.28,
            pan: 0.1,
          });
        }
        out.push({ layer: 'melody', inst, freq, at, len, gain: 0.5, pan: 0.1 });
      }
    }
  }

  // Tension: a low pulse and a held semitone rub every second bar.
  out.push({ layer: 'tension', perc: 'low', at: 0, len: 0, gain: 0.55, pan: 0 });
  out.push({ layer: 'tension', perc: 'low', at: barSec / 2, len: 0, gain: 0.4, pan: 0 });
  if (bar % 2 === 0)
    out.push({
      layer: 'tension',
      inst: p.tension,
      freq: (degreeFreq(p, 0) / 2) * Math.pow(2, 1 / 12),
      at: 0,
      len: barSec * 2,
      gain: 0.25,
      pan: 0.3,
    });

  // Triumph: a call on tonic, fifth and octave every second bar, answered by a bell.
  if (bar % 2 === 0) {
    const [call, answer] = p.triumph;
    const fifth = Math.max(0, p.scale.indexOf(7));
    [0, fifth, p.scale.length].forEach((d, i) => {
      out.push({
        layer: 'triumph',
        inst: call!,
        freq: degreeFreq(p, d),
        at: i * (barSec / 6),
        len: barSec / 4,
        gain: 0.4,
        pan: -0.2,
      });
    });
    if (answer)
      out.push({
        layer: 'triumph',
        inst: answer,
        freq: degreeFreq(p, p.scale.length),
        at: barSec / 2,
        len: barSec / 2,
        gain: 0.35,
        pan: 0.2,
      });
  }
  return out;
}

/** Every (instrument, frequency, length) a palette can ask for, so notes can be made in advance. */
export function noteSet(p: Palette): { inst: InstrumentId; freq: number; len: number }[] {
  const seen = new Map<string, { inst: InstrumentId; freq: number; len: number }>();
  for (const mood of MOODS)
    for (let bar = 0; bar < SECTION_BARS; bar++)
      for (const e of composeBar(p, bar, mood))
        if (e.inst && e.freq) {
          const key = noteKey(e.inst, e.freq, e.len);
          if (!seen.has(key)) seen.set(key, { inst: e.inst, freq: e.freq, len: e.len });
        }
  return [...seen.values()];
}

export function noteKey(inst: InstrumentId, freq: number, len: number): string {
  return `${inst}:${freq.toFixed(2)}:${len.toFixed(2)}`;
}
