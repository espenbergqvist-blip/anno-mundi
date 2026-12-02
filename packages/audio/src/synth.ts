/**
 * Instruments made in code (Phase 11). Every function returns a mono sample array, so the music
 * needs no downloads and can be tested in Node. Display only: nothing here touches the game.
 *
 * The voices are simple physical and additive models:
 * - plucked strings (oud, kora, pipa, harp, koto) by the Karplus–Strong method;
 * - bowed strings and reed pipes from band-limited harmonics with a slow attack and vibrato;
 * - flutes from a few soft harmonics plus breath noise;
 * - chant from a glottal pulse through three vowel formants;
 * - bells, gongs and metallophones from inharmonic partials;
 * - drums from a falling pitch plus filtered noise.
 */

export const SYNTH_RATE = 32000;

/** Small seeded generator so a note always sounds the same (display only; not the game's RNG). */
export function noiseGen(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

const TAU = Math.PI * 2;

function envelope(n: number, attack: number, release: number, rate: number): Float32Array {
  const env = new Float32Array(n);
  const a = Math.max(1, Math.floor(attack * rate));
  const r = Math.max(1, Math.floor(release * rate));
  for (let i = 0; i < n; i++) {
    const up = i < a ? i / a : 1;
    const down = i > n - r ? (n - i) / r : 1;
    env[i] = up * down;
  }
  return env;
}

/** A one-pole low-pass filter, in place. */
function lowpass(x: Float32Array, cutoff: number, rate: number): void {
  const k = 1 - Math.exp((-TAU * cutoff) / rate);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    y += k * (x[i]! - y);
    x[i] = y;
  }
}

/** A resonant band-pass (biquad, constant skirt gain), returning a new array. */
function bandpass(x: Float32Array, freq: number, q: number, rate: number): Float32Array {
  const w = (TAU * freq) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const b0 = alpha;
  const a0 = 1 + alpha;
  const a1 = -2 * Math.cos(w);
  const a2 = 1 - alpha;
  const out = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i]!;
    const y = (b0 * xi - b0 * x2 - a1 * y1 - a2 * y2) / a0;
    out[i] = y;
    x2 = x1;
    x1 = xi;
    y2 = y1;
    y1 = y;
  }
  return out;
}

function normalise(x: Float32Array, peak = 0.9): Float32Array {
  let m = 0;
  for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]!));
  if (m > 0) {
    const k = peak / m;
    for (let i = 0; i < x.length; i++) x[i] = x[i]! * k;
  }
  return x;
}

export interface PluckOptions {
  /** 0 = dark and woody (oud), 1 = bright and ringing (kora, harp). */
  bright?: number;
  /** Seconds for the string to fade by about 60 dB. */
  decay?: number;
  seed?: number;
}

/** Plucked string (Karplus–Strong with a fractional delay and decay tuned to the pitch). */
export function pluck(
  freq: number,
  sec: number,
  o: PluckOptions = {},
  rate = SYNTH_RATE,
): Float32Array {
  const n = Math.floor(sec * rate);
  const out = new Float32Array(n);
  // Loop delay = L samples + 0.5 (the two-point average) + d (an all-pass for the fraction).
  const period = rate / freq;
  const L = Math.max(2, Math.floor(period - 0.6));
  const d = period - 0.5 - L;
  const C = (1 - d) / (1 + d);
  const rnd = noiseGen(o.seed ?? Math.round(freq * 7));
  const bright = o.bright ?? 0.5;
  // Per-sample loss so the note dies away in about `decay` seconds whatever the pitch.
  const decay = o.decay ?? 2.5;
  const loss = Math.pow(10, -3 / (decay * freq));
  const size = L + 2;
  const ring = new Float32Array(size);
  let exc = 0;
  let apX = 0;
  let apY = 0;
  for (let i = 0; i < n; i++) {
    // Excitation: one period of noise, softened for darker strings.
    let x = 0;
    if (i < L) {
      exc += (0.2 + bright * 0.8) * (rnd() - exc);
      x = exc;
    }
    const a = i >= L ? ring[(i - L) % size]! : 0;
    const b = i >= L + 1 ? ring[(i - L - 1) % size]! : 0;
    const avg = loss * 0.5 * (a + b);
    const ap = C * avg + apX - C * apY;
    apX = avg;
    apY = ap;
    const y = x + ap;
    ring[i % size] = y;
    out[i] = y;
  }
  // Soft attack so the pluck does not click; a short release at the end.
  const env = envelope(n, 0.002, 0.05, rate);
  for (let i = 0; i < n; i++) out[i] = out[i]! * env[i]!;
  return normalise(out, 0.8);
}

/** A sine table for fast additive voices. */
const TABLE_SIZE = 4096;
const SINE = (() => {
  const t = new Float32Array(TABLE_SIZE + 1);
  for (let i = 0; i <= TABLE_SIZE; i++) t[i] = Math.sin((TAU * i) / TABLE_SIZE);
  return t;
})();
function sineAt(phase: number): number {
  const p = (phase - Math.floor(phase)) * TABLE_SIZE;
  const i = Math.floor(p);
  const f = p - i;
  return SINE[i]! + (SINE[i + 1]! - SINE[i]!) * f;
}

export interface SustainOptions {
  /** Harmonic amplitudes, 1-based (index 0 = fundamental). */
  harmonics: readonly number[];
  attack?: number;
  release?: number;
  vibratoHz?: number;
  /** Vibrato depth in semitones. */
  vibratoDepth?: number;
  /** Breath or bow noise mixed in (0–1). */
  noise?: number;
  /** Low-pass cutoff in Hz (after mixing). */
  cutoff?: number;
  /** Pitch glide into the note, in semitones (negative = from below). */
  scoop?: number;
  seed?: number;
}

/** Sustained additive voice: bowed strings, reeds, flutes, horns and drones. */
export function sustained(
  freq: number,
  sec: number,
  o: SustainOptions,
  rate = SYNTH_RATE,
): Float32Array {
  const n = Math.floor(sec * rate);
  const out = new Float32Array(n);
  const env = envelope(n, o.attack ?? 0.08, o.release ?? 0.25, rate);
  const rnd = noiseGen(o.seed ?? Math.round(freq * 13));
  const harm = o.harmonics.filter((_, i) => freq * (i + 1) < rate * 0.45);
  const vibHz = o.vibratoHz ?? 5;
  const vibDepth = o.vibratoDepth ?? 0;
  const scoop = o.scoop ?? 0;
  let phase = 0;
  let noiseLp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    // Vibrato grows in after the attack, as players do.
    const vibOn = Math.min(1, t / 0.35);
    const glide = scoop * Math.max(0, 1 - t / 0.08);
    const semis = glide + vibDepth * vibOn * sineAt(vibHz * t);
    phase += (freq * Math.pow(2, semis / 12)) / rate;
    let s = 0;
    for (let h = 0; h < harm.length; h++) s += harm[h]! * sineAt(phase * (h + 1));
    if (o.noise) {
      noiseLp += 0.2 * (rnd() - noiseLp);
      s += o.noise * noiseLp * (0.6 + 0.4 * sineAt(phase));
    }
    out[i] = s * env[i]!;
  }
  if (o.cutoff) lowpass(out, o.cutoff, rate);
  return normalise(out, 0.7);
}

/** Bell, gong or metallophone partials (ratios to the struck pitch) with their levels and decays. */
export interface Partial {
  ratio: number;
  level: number;
  /** Seconds to fade by about 60 dB. */
  decay: number;
}

export const CHURCH_BELL: readonly Partial[] = [
  { ratio: 0.5, level: 0.5, decay: 9 },
  { ratio: 1, level: 1, decay: 6 },
  { ratio: 1.183, level: 0.6, decay: 4 },
  { ratio: 1.506, level: 0.45, decay: 3.5 },
  { ratio: 2, level: 0.4, decay: 3 },
  { ratio: 2.514, level: 0.25, decay: 2 },
  { ratio: 2.662, level: 0.2, decay: 1.8 },
  { ratio: 3.011, level: 0.18, decay: 1.5 },
];
export const SARON: readonly Partial[] = [
  { ratio: 1, level: 1, decay: 2.4 },
  { ratio: 2.76, level: 0.35, decay: 0.9 },
  { ratio: 5.4, level: 0.15, decay: 0.4 },
];
export const GONG: readonly Partial[] = [
  { ratio: 1, level: 1, decay: 7 },
  { ratio: 1.52, level: 0.45, decay: 5 },
  { ratio: 2.03, level: 0.5, decay: 4 },
  { ratio: 2.74, level: 0.25, decay: 3 },
  { ratio: 3.42, level: 0.15, decay: 2 },
];
export const SMALL_BELL: readonly Partial[] = [
  { ratio: 1, level: 1, decay: 1.6 },
  { ratio: 2.32, level: 0.5, decay: 0.9 },
  { ratio: 4.25, level: 0.3, decay: 0.5 },
  { ratio: 6.63, level: 0.2, decay: 0.3 },
];
export const BALAFON: readonly Partial[] = [
  { ratio: 1, level: 1, decay: 0.7 },
  { ratio: 3.93, level: 0.3, decay: 0.2 },
  { ratio: 9.5, level: 0.1, decay: 0.08 },
];

/** Struck metal or wood: a sum of decaying partials, with a slow beat between paired tunings. */
export function struck(
  freq: number,
  sec: number,
  partials: readonly Partial[],
  o: { beatHz?: number; swell?: number; seed?: number } = {},
  rate = SYNTH_RATE,
): Float32Array {
  const n = Math.floor(sec * rate);
  const out = new Float32Array(n);
  const beat = o.beatHz ?? 0;
  const swell = o.swell ?? 0;
  for (const p of partials) {
    const f = freq * p.ratio;
    if (f > rate * 0.45) continue;
    const r = Math.exp(-Math.log(1000) / (p.decay * rate));
    let amp = p.level;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      amp *= r;
      let v = sineAt(f * t);
      // The paired instrument tuned a few hertz apart gives the shimmering beat (ombak).
      if (beat) v = 0.5 * (v + sineAt((f + beat) * t));
      out[i] = out[i]! + amp * v;
    }
  }
  // A gong swells after the strike; a mallet has a tiny noise click.
  const rnd = noiseGen(o.seed ?? 3);
  const click = Math.floor(0.004 * rate);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    if (swell) out[i] = out[i]! * (1 - swell * Math.exp(-t * 3));
    if (i < click) out[i] = out[i]! + rnd() * 0.3 * (1 - i / click);
  }
  const env = envelope(n, 0.001, 0.08, rate);
  for (let i = 0; i < n; i++) out[i] = out[i]! * env[i]!;
  return normalise(out, 0.8);
}

export type DrumKind = 'frame' | 'low' | 'tabla' | 'darbuka' | 'taiko' | 'rattle' | 'click';

/** Hand drums and percussion. */
export function drum(kind: DrumKind, rate = SYNTH_RATE, seed = 11): Float32Array {
  const spec = {
    frame: { f0: 140, f1: 90, sec: 0.35, noise: 0.35, decay: 0.25, cutoff: 3000 },
    low: { f0: 95, f1: 55, sec: 0.6, noise: 0.15, decay: 0.45, cutoff: 1200 },
    tabla: { f0: 320, f1: 260, sec: 0.5, noise: 0.08, decay: 0.4, cutoff: 5000 },
    darbuka: { f0: 230, f1: 170, sec: 0.25, noise: 0.25, decay: 0.18, cutoff: 6000 },
    taiko: { f0: 80, f1: 42, sec: 1.0, noise: 0.2, decay: 0.8, cutoff: 900 },
    rattle: { f0: 0, f1: 0, sec: 0.14, noise: 1, decay: 0.1, cutoff: 9000 },
    click: { f0: 900, f1: 700, sec: 0.06, noise: 0.5, decay: 0.04, cutoff: 8000 },
  }[kind];
  const n = Math.floor(spec.sec * rate);
  const out = new Float32Array(n);
  const rnd = noiseGen(seed);
  let phase = 0;
  const k = Math.log(1000) / spec.decay;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const f = spec.f1 + (spec.f0 - spec.f1) * Math.exp(-t * 30);
    phase += f / rate;
    const tone = spec.f0 ? sineAt(phase) : 0;
    const env = Math.exp(-k * t);
    const nenv = Math.exp(-k * 2.5 * t);
    out[i] = (tone * (1 - spec.noise) + rnd() * spec.noise * nenv) * env;
  }
  lowpass(out, spec.cutoff, rate);
  return normalise(out, 0.85);
}

/** Vowel formants (Hz) for chant: "ah", "oh" and "oo". */
const VOWELS = {
  a: [700, 1220, 2600],
  o: [450, 800, 2830],
  u: [325, 700, 2530],
} as const;

/** One chanted note: a soft glottal pulse through three formants, with a slow vibrato. */
export function chant(
  freq: number,
  sec: number,
  vowel: keyof typeof VOWELS = 'a',
  rate = SYNTH_RATE,
): Float32Array {
  const src = sustained(
    freq,
    sec,
    {
      harmonics: Array.from({ length: 24 }, (_, i) => 1 / (i + 1)),
      attack: 0.18,
      release: 0.35,
      vibratoHz: 4.6,
      vibratoDepth: 0.08,
      noise: 0.04,
    },
    rate,
  );
  const [f1, f2, f3] = VOWELS[vowel];
  const a = bandpass(src, f1, 6, rate);
  const b = bandpass(src, f2, 8, rate);
  const c = bandpass(src, f3, 10, rate);
  const out = new Float32Array(src.length);
  for (let i = 0; i < out.length; i++) out[i] = a[i]! + 0.5 * b[i]! + 0.2 * c[i]!;
  return normalise(out, 0.7);
}

/** Harmonic recipes for sustained instruments. */
export const BOWED = [1, 0.55, 0.4, 0.3, 0.22, 0.16, 0.12, 0.09, 0.07, 0.05];
export const REED = [1, 0.2, 0.6, 0.15, 0.4, 0.1, 0.25, 0.08, 0.12];
export const FLUTE = [1, 0.25, 0.08, 0.03];
export const HORN = [1, 0.7, 0.5, 0.35, 0.25, 0.15, 0.1];
export const ORGAN = [1, 0.5, 0.3, 0.12, 0.2, 0.05, 0.08];

/** True when every sample is a finite number within [-1, 1] (tests). */
export function wellFormed(x: Float32Array): boolean {
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    if (!Number.isFinite(v) || v > 1 || v < -1) return false;
  }
  return true;
}

/** Root-mean-square level of a signal (loudness checks). */
export function rms(x: Float32Array, from = 0, to = x.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / Math.max(1, to - from));
}
