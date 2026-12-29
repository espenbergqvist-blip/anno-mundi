/**
 * The sound engine (Phase 11): plays the music, the background sound and the interface sounds
 * through Web Audio. Browser only; display only (it never changes the game).
 *
 * Channels: master → music, ambience, interface and voice, each with its own volume. Browsers
 * allow sound only after the player first clicks or presses a key, so nothing plays before
 * `unlock()`.
 */
import {
  ambienceMix,
  LOOPS,
  sacredCue,
  SACRED_MAX_SEC,
  type Listener,
  type LoopId,
} from './ambience.ts';
import {
  naturalLength,
  renderNote,
  renderPerc,
  type InstrumentId,
  type PercId,
} from './instruments.ts';
import {
  barSeconds,
  composeBar,
  LAYERS,
  MOOD_MIX,
  nextBarTime,
  noteKey,
  PALETTES,
  type Layer,
  type Mood,
  type NoteEvent,
  type Region,
} from './music.ts';
import {
  RECIPES,
  stingCue,
  type SoundEvent,
  type StingOutcome,
  type StingScale,
  type SynthCue,
} from './sfx.ts';
import { SYNTH_RATE } from './synth.ts';

export interface Recording {
  id: string;
  file: string;
  title: string;
  author: string;
  source: string;
  licence: string;
  durationSec: number;
  bytes: number;
  loop: boolean;
  startSec?: number;
  playSec?: number | null;
}

export interface AudioSettings {
  /** 0–100 each. */
  master: number;
  music: number;
  ambience: number;
  ui: number;
  voice: number;
  /** Silence everything while the game's tab or window is in the background. */
  muteOnBlur: boolean;
  /** Bells and the call to prayer near towns (owner decision 5). */
  sacred: boolean;
}

export const DEFAULT_AUDIO: AudioSettings = {
  master: 80,
  music: 60,
  ambience: 70,
  ui: 70,
  voice: 80,
  muteOnBlur: true,
  sacred: true,
};

export interface AudioDebug {
  unlocked: boolean;
  region: Region | null;
  mood: Mood;
  barsScheduled: number;
  loops: Record<string, number>;
  events: string[];
  recordings: number;
  master: number;
  /** The loudest sample leaving the game in the last ~46 ms (0 = silence), for the tests. */
  outputPeak: number;
}

export interface AudioApi {
  unlock(): void;
  readonly unlocked: boolean;
  setSettings(s: AudioSettings): void;
  setMusic(region: Region | null, mood: Mood): void;
  /** `only` limits the loops (the title screen keeps to wind and sea, so it loads little). */
  updateAmbience(l: Listener | null, only?: readonly LoopId[]): void;
  play(e: SoundEvent): void;
  sting(outcome: StingOutcome, scale: StingScale): void;
  debug(): AudioDebug;
  /** The recordings the game ships (for the credits). */
  recordings(): Promise<Recording[]>;
}

/** Volume slider (0–100) → gain, on a curve that sounds even. */
export function sliderGain(v: number): number {
  const x = Math.max(0, Math.min(100, v)) / 100;
  return x * x;
}

/** Loudness target for recordings (root-mean-square), so every file plays at a similar level. */
export const TARGET_RMS = { loop: 0.1, shot: 0.16 } as const;
/** No file is lifted so far that its loudest moment passes full scale (it would distort). */
export const PEAK_CEILING = 1;
/** The most a quiet file is lifted (Phase 16b: was 6; the peak limit now guards against noise). */
export const MAX_LIFT = 20;
/**
 * Gain for a recording measured at `measured` RMS with loudest sample `peak`: towards the target,
 * but never past full scale. Phase 16b: short sounds with silence around them (coins, the seal)
 * measured "quiet" and were lifted up to 4× past full scale; soft files stopped at 6× short of it.
 */
export function normaliseGain(measured: number, kind: 'loop' | 'shot', peak = 0): number {
  if (!(measured > 0)) return 1;
  const toTarget = TARGET_RMS[kind] / measured;
  const toCeiling = peak > 0 ? PEAK_CEILING / peak : Infinity;
  return Math.min(MAX_LIFT, Math.max(0.1, Math.min(toTarget, toCeiling)));
}

/** Loudness (every 16th value of the first channel) and the loudest sample of any channel. */
export function measureLevels(buf: {
  numberOfChannels: number;
  getChannelData(c: number): Float32Array;
}): { rms: number; peak: number } {
  const ch = buf.getChannelData(0);
  let s = 0;
  let n = 0;
  for (let i = 0; i < ch.length; i += 16) {
    s += ch[i]! * ch[i]!;
    n++;
  }
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]!);
      if (a > peak) peak = a;
    }
  }
  return { rms: Math.sqrt(s / Math.max(1, n)), peak };
}

/**
 * `measureLevels`, a slice at a time (speed pass 2): a long recording is a few million samples,
 * which in one go held up a frame of the map. The same sums in the same order, so the same answer.
 */
export async function measureLevelsInSlices(
  buf: { numberOfChannels: number; getChannelData(c: number): Float32Array },
  slice = 1 << 18,
): Promise<{ rms: number; peak: number }> {
  const pause = () => new Promise<void>((done) => setTimeout(done, 0));
  const ch = buf.getChannelData(0);
  let s = 0;
  let n = 0;
  for (let from = 0; from < ch.length; from += slice) {
    const to = Math.min(ch.length, from + slice);
    // Every 16th value from the start, as `measureLevels` (slices are a multiple of 16).
    for (let i = from; i < to; i += 16) {
      s += ch[i]! * ch[i]!;
      n++;
    }
    if (to < ch.length) await pause();
  }
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let from = 0; from < d.length; from += slice) {
      const to = Math.min(d.length, from + slice);
      for (let i = from; i < to; i++) {
        const a = Math.abs(d[i]!);
        if (a > peak) peak = a;
      }
      await pause();
    }
  }
  return { rms: Math.sqrt(s / Math.max(1, n)), peak };
}

interface MusicPlayer {
  region: Region;
  bus: GainNode;
  layers: Record<Layer, GainNode>;
  start: number;
  bar: number;
  nextAt: number;
  seed: number;
  stopped: boolean;
}

interface LoopVoice {
  src: AudioBufferSourceNode | null;
  gain: GainNode;
  pan: StereoPannerNode;
  norm: number;
  loading: boolean;
  quietSince: number;
}

/** How much decoded sound is kept for the next time, in bytes. */
const KEPT_SOUND_BYTES = 96 * 1024 * 1024;

export function createAudio(baseUrl: string): AudioApi {
  let ctx: AudioContext | null = null;
  let settings: AudioSettings = { ...DEFAULT_AUDIO };
  let master: GainNode | null = null;
  let meter: AnalyserNode | null = null;
  const bus: Partial<Record<'music' | 'ambience' | 'ui' | 'voice', GainNode>> = {};
  let duck: GainNode | null = null;
  let blurred = false;
  const events: string[] = [];
  let barsScheduled = 0;

  // ---- recordings ----
  let manifest: Promise<Map<string, Recording>> | null = null;
  const buffers = new Map<string, Promise<{ buf: AudioBuffer; norm: number } | null>>();
  function recordingsMap(): Promise<Map<string, Recording>> {
    manifest ??= fetch(`${baseUrl}recordings.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Recording[]>) : []))
      .then((list) => new Map(list.map((x) => [x.id, x])))
      .catch(() => new Map<string, Recording>());
    return manifest;
  }
  let known = new Map<string, Recording>();
  void recordingsMap().then((m) => (known = m));
  /** A recording or one of its alternates (`id_2`, `id_3`…), chosen at random each time. */
  function variant(id: string): string {
    const ids = [id];
    for (let n = 2; known.has(`${id}_${n}`); n++) ids.push(`${id}_${n}`);
    return ids[Math.floor(Math.random() * ids.length)]!;
  }
  const norms = new Map<string, number>();
  const sizes = new Map<string, number>();
  /**
   * Speed pass 4: a decoded recording is large (a minute of sea takes 22 MB) and none was ever let
   * go, up to some 300 MB in a long game. The ones heard last are kept; an older one is read again
   * from the browser's store when it is next needed. (What is playing is never cut off.)
   */
  function letGoOfOldest(newest: string): void {
    let total = 0;
    for (const n of sizes.values()) total += n;
    for (const id of [...buffers.keys()]) {
      if (total <= KEPT_SOUND_BYTES) return;
      const size = sizes.get(id);
      if (id === newest || size === undefined) continue;
      buffers.delete(id);
      sizes.delete(id);
      total -= size;
    }
  }
  function loadRecording(id: string): Promise<{ buf: AudioBuffer; norm: number } | null> {
    const hit = buffers.get(id);
    if (hit) {
      // The map's order is the order of last use.
      buffers.delete(id);
      buffers.set(id, hit);
      return hit;
    }
    const p = recordingsMap().then(async (m) => {
      const rec = m.get(id);
      if (!rec || !ctx) return null;
      try {
        const res = await fetch(`${baseUrl}${rec.file}`);
        if (!res.ok) return null;
        const buf = await ctx.decodeAudioData(await res.arrayBuffer());
        let norm = norms.get(id);
        if (norm === undefined) {
          const { rms, peak } = await measureLevelsInSlices(buf);
          norm = normaliseGain(rms, rec.loop ? 'loop' : 'shot', peak);
          norms.set(id, norm);
        }
        sizes.set(id, buf.length * buf.numberOfChannels * 4);
        letGoOfOldest(id);
        return { buf, norm };
      } catch {
        return null;
      }
    });
    buffers.set(id, p);
    return p;
  }

  // ---- code-made notes ----
  const notes = new Map<string, AudioBuffer>();
  function toBuffer(x: Float32Array): AudioBuffer {
    const b = ctx!.createBuffer(1, x.length, SYNTH_RATE);
    b.copyToChannel(x as Float32Array<ArrayBuffer>, 0);
    return b;
  }
  function noteBuffer(inst: InstrumentId, freq: number, len: number): AudioBuffer {
    const l = naturalLength(inst) ?? len;
    const key = noteKey(inst, freq, l);
    let b = notes.get(key);
    if (!b) {
      b = toBuffer(renderNote(inst, freq, l));
      notes.set(key, b);
    }
    return b;
  }
  function percBuffer(id: PercId): AudioBuffer {
    const key = `perc:${id}`;
    let b = notes.get(key);
    if (!b) {
      b = toBuffer(renderPerc(id));
      notes.set(key, b);
    }
    return b;
  }

  function playBuffer(
    buf: AudioBuffer,
    dest: AudioNode,
    at: number,
    gain: number,
    pan = 0,
    offset = 0,
    duration?: number,
  ): AudioBufferSourceNode {
    const c = ctx!;
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = gain;
    let node: AudioNode = g;
    if (pan) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      node = p;
    }
    src.connect(g);
    node.connect(dest);
    // Fade the last moments so a recording cut short (or trimmed on disk) never ends in a click.
    const len = Math.min(duration ?? Infinity, buf.duration - offset);
    const fade = Math.min(0.6, len / 4);
    g.gain.setValueAtTime(gain, at + len - fade);
    g.gain.linearRampToValueAtTime(0, at + len);
    if (duration !== undefined) src.start(at, offset, duration);
    else src.start(at, offset);
    return src;
  }

  function playCue(cue: SynthCue, dest: AudioNode, gain: number): void {
    const t0 = ctx!.currentTime + 0.02;
    for (const n of cue.notes) {
      const buf = n.perc ? percBuffer(n.perc) : noteBuffer(n.inst!, n.freq!, n.len);
      playBuffer(buf, dest, t0 + n.at, n.gain * gain);
    }
  }

  function outputPeak(): number {
    if (!meter) return 0;
    const d = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(d);
    let p = 0;
    for (const x of d) p = Math.max(p, Math.abs(x));
    return p;
  }

  // ---- channels ----
  function applyLevels(): void {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const m = blurred && settings.muteOnBlur ? 0 : sliderGain(settings.master);
    master.gain.setTargetAtTime(m, t, 0.15);
    bus.music?.gain.setTargetAtTime(sliderGain(settings.music) * 0.7, t, 0.1);
    bus.ambience?.gain.setTargetAtTime(sliderGain(settings.ambience), t, 0.1);
    bus.ui?.gain.setTargetAtTime(sliderGain(settings.ui), t, 0.05);
    bus.voice?.gain.setTargetAtTime(sliderGain(settings.voice), t, 0.05);
  }
  function onVisibility(): void {
    blurred = document.visibilityState === 'hidden' || !document.hasFocus();
    applyLevels();
  }

  // ---- music ----
  let musicRegion: Region | null = null;
  let mood: Mood = 'title';
  let player: MusicPlayer | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  const prerender: { inst: InstrumentId; freq: number; len: number }[] = [];
  let prerendering = false;

  function startPlayer(region: Region): MusicPlayer {
    const c = ctx!;
    const b = c.createGain();
    b.gain.value = 0;
    b.connect(duck!);
    const layers = {} as Record<Layer, GainNode>;
    for (const l of LAYERS) {
      const g = c.createGain();
      g.gain.value = MOOD_MIX[mood][l];
      g.connect(b);
      layers[l] = g;
    }
    // Start a moment later and make the first two bars' notes ahead, a few at a time, so the
    // music starting never stalls a frame of the map.
    const start = c.currentTime + 1.5;
    b.gain.setTargetAtTime(1, start, 1.2);
    // Each listening session gets its own phrases; the palette's character stays.
    const seed = Math.floor(Math.random() * 1e9);
    const p = PALETTES[region];
    queuePrerender([...composeBar(p, 0, mood, seed), ...composeBar(p, 1, mood, seed)]);
    return { region, bus: b, layers, start, bar: 0, nextAt: start, seed, stopped: false };
  }
  function stopPlayer(p: MusicPlayer): void {
    if (!ctx) return;
    p.stopped = true;
    p.bus.gain.setTargetAtTime(0, ctx.currentTime, 1.0);
    setTimeout(() => p.bus.disconnect(), 6000);
  }
  // Speed pass 2: notes made ahead are made in a worker when the browser has one (the same code,
  // so the same samples); a note needed at once is still made here.
  let synth: Worker | null | undefined;
  const asked = new Map<string, { inst: InstrumentId; freq: number; len: number }>();
  function synthWorker(): Worker | null {
    if (synth !== undefined) return synth;
    try {
      synth = new Worker(new URL('./noteWorker.ts', import.meta.url), { type: 'module' });
      synth.onmessage = (e: MessageEvent<{ key: string; samples: Float32Array }>) => {
        asked.delete(e.data.key);
        if (ctx && !notes.has(e.data.key)) notes.set(e.data.key, toBuffer(e.data.samples));
      };
      synth.onerror = () => {
        // Without the worker, notes are made here as before.
        synth?.terminate();
        synth = null;
        for (const job of asked.values()) prerender.push(job);
        asked.clear();
        if (!prerendering) setTimeout(pumpPrerender, 0);
      };
    } catch {
      synth = null;
    }
    return synth;
  }
  function queuePrerender(evs: NoteEvent[]): void {
    const w = typeof Worker === 'undefined' ? null : synthWorker();
    for (const e of evs)
      if (e.inst && e.freq) {
        const l = naturalLength(e.inst) ?? e.len;
        const key = noteKey(e.inst, e.freq, l);
        if (notes.has(key) || asked.has(key)) continue;
        if (w) {
          asked.set(key, { inst: e.inst, freq: e.freq, len: e.len });
          w.postMessage({ key, inst: e.inst, freq: e.freq, len: l });
        } else prerender.push({ inst: e.inst, freq: e.freq, len: e.len });
      }
    if (!prerendering && prerender.length) {
      // Never inside the click or frame that asked: the music starts later anyway.
      prerendering = true;
      setTimeout(pumpPrerender, 0);
    }
  }
  function pumpPrerender(): void {
    const next = prerender.shift();
    if (!next || !ctx) {
      prerendering = false;
      return;
    }
    prerendering = true;
    noteBuffer(next.inst, next.freq, next.len);
    setTimeout(pumpPrerender, 0);
  }
  function scheduleMusic(): void {
    if (!ctx || !player || player.stopped) return;
    const p = PALETTES[player.region];
    const barSec = barSeconds(p);
    while (player.nextAt < ctx.currentTime + 0.8) {
      const evs = composeBar(p, player.bar, mood, player.seed);
      const mix = MOOD_MIX[mood];
      for (const e of evs) {
        if (mix[e.layer] <= 0 && player.layers[e.layer].gain.value <= 0.001) continue;
        const buf = e.perc ? percBuffer(e.perc) : noteBuffer(e.inst!, e.freq!, e.len);
        playBuffer(buf, player.layers[e.layer], player.nextAt + e.at, e.gain, e.pan);
      }
      barsScheduled++;
      player.bar++;
      player.nextAt = player.start + player.bar * barSec;
      // Make the next bar's notes now, a few at a time, so playing them never stalls a frame.
      queuePrerender(composeBar(p, player.bar, mood, player.seed));
    }
  }
  function setMood(next: Mood): void {
    if (next === mood) return;
    mood = next;
    if (!ctx || !player) return;
    const p = PALETTES[player.region];
    const barSec = barSeconds(p);
    const at = nextBarTime(ctx.currentTime, player.start, barSec);
    for (const l of LAYERS)
      player.layers[l].gain.setTargetAtTime(MOOD_MIX[mood][l], at, barSec / 3);
  }
  function setRegion(region: Region | null): void {
    if (region === musicRegion) return;
    musicRegion = region;
    if (!ctx) return;
    if (player) stopPlayer(player);
    player = region ? startPlayer(region) : null;
  }

  // ---- ambience ----
  const loops = new Map<LoopId, LoopVoice>();
  let lastSacred = -1e9;
  let raining = false;
  let weatherAt = 0;
  const LOOP_STAND_IN: Partial<Record<LoopId, string>> = {
    amb_desert_wind: 'amb_wind',
    // Phase 17b-2 (N10): the crowd recording, livelier for a content town and deeper for a riot.
    amb_cheer: 'amb_market',
    amb_riot: 'amb_market',
    amb_fire: 'amb_campfire',
  };
  /** Playback speed of a borrowed loop (pitch and pace with it). */
  const LOOP_RATE: Partial<Record<LoopId, number>> = { amb_cheer: 1.1, amb_riot: 0.82 };
  function loopVoice(id: LoopId): LoopVoice {
    let v = loops.get(id);
    if (!v) {
      const c = ctx!;
      const gain = c.createGain();
      gain.gain.value = 0;
      const pan = c.createStereoPanner();
      gain.connect(pan);
      pan.connect(bus.ambience!);
      v = { src: null, gain, pan, norm: 1, loading: false, quietSince: 0 };
      loops.set(id, v);
    }
    return v;
  }
  function updateAmbience(l: Listener | null, only?: readonly LoopId[]): void {
    if (!ctx || !bus.ambience) return;
    const now = ctx.currentTime;
    // Display weather: now and then a spell of rain over land that has rain.
    if (l && now > weatherAt) {
      const wet = l.land.forest + l.land.jungle + l.land.farm + l.land.grass + l.land.marsh;
      raining = Math.random() < 0.3 * Math.min(1, wet * 1.5);
      weatherAt = now + 90 + Math.random() * 150;
    }
    const full = l ? ambienceMix({ ...l, raining }) : {};
    const mix = only
      ? Object.fromEntries(only.flatMap((k) => (full[k] ? [[k, full[k]]] : [])))
      : full;
    for (const id of LOOPS) {
      const target = mix[id];
      if (!target && !loops.has(id)) continue;
      const v = loopVoice(id);
      // A riot surges: its roar swells and falls every few seconds (display only).
      const surge = id === 'amb_riot' ? 0.7 + 0.3 * Math.sin((now * Math.PI * 2) / 5.5) : 1;
      const g = (target?.gain ?? 0) * surge;
      v.gain.gain.setTargetAtTime(g * v.norm, now, id === 'amb_riot' ? 0.6 : 1.2);
      v.pan.pan.setTargetAtTime(target?.pan ?? 0, now, 0.8);
      if (g > 0) {
        v.quietSince = 0;
        // A loop without its own recording borrows a close one (desert wind → wind).
        const recId = known.has(id) ? id : LOOP_STAND_IN[id];
        if (!v.src && !v.loading && recId && known.has(recId)) {
          v.loading = true;
          void loadRecording(variant(recId)).then((r) => {
            v.loading = false;
            if (!r || !ctx || v.src) return;
            v.norm = r.norm;
            const src = ctx.createBufferSource();
            src.buffer = r.buf;
            src.loop = true;
            src.playbackRate.value = LOOP_RATE[id] ?? 1;
            src.connect(v.gain);
            // Start somewhere inside the loop so repeats do not line up.
            src.start(ctx.currentTime, Math.random() * r.buf.duration);
            v.src = src;
          });
        }
      } else if (v.src) {
        if (!v.quietSince) v.quietSince = now;
        else if (now - v.quietSince > 8) {
          v.src.stop();
          v.src.disconnect();
          v.src = null;
        }
      }
    }
    // Thunder now and then in the rain: about once every two minutes (this runs twice a second).
    if (raining && l && Math.random() < 0.004 && known.has('amb_thunder'))
      void loadRecording('amb_thunder').then((r) => {
        if (r && ctx && bus.ambience)
          playBuffer(r.buf, bus.ambience, ctx.currentTime + 0.1, r.norm * 0.5, Math.random() - 0.5);
      });
    // Bells and the call to prayer: real recordings, short and distant (owner decision 5).
    const cue = l ? sacredCue(l, now, lastSacred, settings.sacred) : null;
    if (cue && known.has(cue.id)) {
      lastSacred = now;
      const id = variant(cue.id);
      const rec = known.get(id)!;
      void loadRecording(id).then((r) => {
        if (!r || !ctx || !bus.ambience) return;
        const c = ctx;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2200;
        const g = c.createGain();
        const t = c.currentTime + 0.05;
        const len = Math.min(SACRED_MAX_SEC, rec.playSec ?? r.buf.duration);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(cue.gain * r.norm, t + 1.2);
        g.gain.setValueAtTime(cue.gain * r.norm, t + len - 2.5);
        g.gain.linearRampToValueAtTime(0, t + len);
        const p = c.createStereoPanner();
        p.pan.value = cue.pan;
        const src = c.createBufferSource();
        src.buffer = r.buf;
        src.connect(lp).connect(g).connect(p).connect(bus.ambience);
        src.start(t, rec.startSec ?? 0, len);
        events.push(`sacred:${id}`);
      });
    }
  }

  function note(e: string): void {
    events.push(e);
    if (events.length > 40) events.shift();
  }

  const lastPlayed = new Map<SoundEvent, number>();
  const api: AudioApi = {
    get unlocked() {
      return ctx !== null;
    },
    unlock() {
      if (ctx) {
        if (ctx.state === 'suspended') void ctx.resume();
        return;
      }
      const C =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      ctx = new C();
      master = ctx.createGain();
      master.connect(ctx.destination);
      meter = ctx.createAnalyser();
      meter.fftSize = 2048;
      master.connect(meter);
      duck = ctx.createGain();
      for (const k of ['music', 'ambience', 'ui', 'voice'] as const) {
        const g = ctx.createGain();
        g.connect(master);
        bus[k] = g;
      }
      duck.connect(bus.music!);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('blur', onVisibility);
      window.addEventListener('focus', onVisibility);
      applyLevels();
      note('unlock');
      const region = musicRegion;
      musicRegion = null;
      setRegion(region);
      timer = setInterval(scheduleMusic, 200);
      void timer;
    },
    setSettings(s) {
      settings = { ...s };
      applyLevels();
    },
    setMusic(region, m) {
      setMood(m);
      setRegion(region);
    },
    updateAmbience,
    play(e) {
      note(e);
      if (!ctx || !bus.ui) return;
      const now = ctx.currentTime;
      if (now - (lastPlayed.get(e) ?? -1) < 0.08) return;
      lastPlayed.set(e, now);
      const r = RECIPES[e];
      const found = r.recordings.find((id) => known.has(id));
      const rec = found ? variant(found) : undefined;
      if (rec) {
        const info = known.get(rec)!;
        void loadRecording(rec).then((x) => {
          if (!x || !ctx || !bus.ui) return;
          playBuffer(
            x.buf,
            bus.ui,
            ctx.currentTime + 0.01,
            x.norm * r.gain,
            0,
            info.startSec ?? 0,
            info.playSec ?? Math.min(4, x.buf.duration),
          );
        });
      } else playCue(r.synth, bus.ui, r.gain);
    },
    sting(outcome, scale) {
      note(`sting:${outcome}:${scale}`);
      if (!ctx || !bus.ui || !duck) return;
      const t = ctx.currentTime;
      // Music steps back while the cue plays.
      duck.gain.setTargetAtTime(0.25, t, 0.1);
      duck.gain.setTargetAtTime(1, t + 3.5, 0.8);
      playCue(stingCue(outcome, scale), bus.ui, 0.8);
    },
    debug() {
      const loopGains: Record<string, number> = {};
      for (const [id, v] of loops)
        if (v.src) loopGains[id] = Math.round(v.gain.gain.value * 1000) / 1000;
      return {
        unlocked: ctx !== null,
        region: musicRegion,
        mood,
        barsScheduled,
        loops: loopGains,
        events: [...events],
        recordings: known.size,
        master: master ? master.gain.value : 0,
        outputPeak: outputPeak(),
      };
    },
    recordings: () => recordingsMap().then((m) => [...m.values()]),
  };
  return api;
}
