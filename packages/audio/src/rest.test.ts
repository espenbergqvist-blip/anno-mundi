/**
 * Speed pass 5: sound rests when nobody can hear it, and always comes back. The engine plays here
 * into a stand-in for the browser's sound system, whose clock is the tests' own.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Listener } from './ambience.ts';
import { createAudio, DEFAULT_AUDIO, type AudioSettings, type Recording } from './engine.ts';

// (Minutes of sound go by in a test, which takes a while on a busy computer.)
vi.setConfig({ testTimeout: 60_000 });

const LIST = [
  { id: 'amb_wind', loop: true, loudness: { 48000: [0.05, 0.5] } },
  { id: 'amb_ocean', loop: true },
  { id: 'amb_gulls', loop: true },
  { id: 'amb_tropical', loop: true },
  { id: 'ui_coins', loop: false },
].map((x) => ({ ...x, file: `rec/${x.id}.mp3` })) as unknown as Recording[];

class Param {
  value = 0;
  setTargetAtTime(v: number): void {
    this.value = v;
  }
  setValueAtTime(v: number): void {
    this.value = v;
  }
  linearRampToValueAtTime(): void {}
}
class Node {
  gain = new Param();
  pan = new Param();
  frequency = new Param();
  playbackRate = new Param();
  fftSize = 0;
  type = '';
  buffer: { of?: string; duration: number } | null = null;
  loop = false;
  playing = false;
  constructor(private readonly sound: Sound) {}
  connect(to: Node): Node {
    return to;
  }
  disconnect(): void {}
  getFloatTimeDomainData(): void {}
  start(at: number): void {
    this.playing = true;
    this.sound.started.push({ at, clock: this.sound.currentTime, node: this });
  }
  stop(): void {
    this.playing = false;
  }
}

/** The browser's sound system: its clock runs only while its state is "running". */
class Sound extends EventTarget {
  static last: Sound;
  /** How long it takes to do as it is asked (ms). */
  static lag = 40;
  /** Not allowed to run just now (a call on the phone, or it wants a click). */
  static blocked = false;
  /** Safari: what is on its way is not known; asked for what it still is, it does nothing. */
  static safari = false;
  /** How fast the clock of the sound goes beside that of the page. */
  static pace = 1;
  static rate = 48000;
  state = 'suspended';
  sampleRate = Sound.rate;
  destination = new Node(this);
  started: { at: number; clock: number; node: Node }[] = [];
  asked: string[] = [];
  private base = 0;
  private since = 0;
  constructor() {
    super();
    Sound.last = this;
    // (Made in a click, it starts by itself.)
    setTimeout(() => this.become('running'), Sound.lag);
  }
  get currentTime(): number {
    const run = this.state === 'running' ? (performance.now() - this.since) / 1000 : 0;
    return this.base + run * Sound.pace;
  }
  become(state: string): void {
    if (state === this.state) return;
    this.base = this.currentTime;
    this.since = performance.now();
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
  resume(): Promise<void> {
    this.asked.push('resume');
    if (Sound.blocked) return Promise.reject(new Error('not allowed'));
    if (!Sound.safari || this.state !== 'running')
      setTimeout(() => this.become('running'), Sound.lag);
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.asked.push('suspend');
    if (!Sound.safari || this.state === 'running')
      setTimeout(() => this.become('suspended'), Sound.lag);
    return Promise.resolve();
  }
  private node = (): Node => new Node(this);
  createGain = this.node;
  createAnalyser = this.node;
  createStereoPanner = this.node;
  createBiquadFilter = this.node;
  createBufferSource = this.node;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number) {
    const duration = length / sampleRate;
    return { numberOfChannels, length, sampleRate, duration, copyToChannel() {} };
  }
  decodeAudioData(bytes: { of: string }) {
    const { sampleRate } = this;
    const samples = new Float32Array(32).fill(0.2);
    return Promise.resolve({
      of: bytes.of,
      numberOfChannels: 1,
      length: 30 * sampleRate,
      sampleRate,
      duration: 30,
      getChannelData: () => {
        measured.push(bytes.of);
        return samples;
      },
    });
  }
}

let fetched: string[] = [];
let measured: string[] = [];
/** How many notes of the music have been asked for. */
let composed = 0;
/** How long a file takes to arrive (ms). */
let network = 20;
let page: EventTarget & { visibilityState: string; focus: boolean; hasFocus(): boolean };

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'],
  });
  // The same phrases in every game (and no rain).
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  Object.assign(Sound, { lag: 40, blocked: false, safari: false, pace: 1, rate: 48000 });
  fetched = [];
  measured = [];
  composed = 0;
  network = 20;
  page = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    focus: true,
    hasFocus: () => page.focus,
  });
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', Object.assign(new EventTarget(), { AudioContext: Sound }));
  vi.stubGlobal('fetch', (url: string) => {
    if (url.endsWith('.json')) return Promise.resolve({ ok: true, json: () => LIST });
    const of = url.replace(/.*rec\/|\.mp3/g, '');
    fetched.push(of);
    return new Promise((done) =>
      setTimeout(() => done({ ok: true, arrayBuffer: () => Promise.resolve({ of }) }), network),
    );
  });
  vi.stubGlobal(
    'Worker',
    class {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      postMessage({ key }: { key: string }): void {
        composed++;
        setTimeout(() => this.onmessage?.({ data: { key, samples: new Float32Array(8) } }), 1);
      }
      terminate(): void {}
    },
  );
});
afterEach(() => {
  vi.clearAllTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** The camera far out over land and sea: it hears the wind (0.55) and the waves (0.36). */
const over = (more: Partial<Listener> = {}, land: Partial<Listener['land']> = {}): Listener => ({
  ppt: 2,
  land: {
    sea: 0.6,
    coast: 0,
    forest: 0,
    jungle: 0,
    desert: 0,
    grass: 0.4,
    farm: 0,
    mountain: 0,
    snow: 0,
    marsh: 0,
    river: 0,
    ...land,
  },
  season: null,
  north: true,
  winterSeverity: 0,
  raining: false,
  towns: [],
  armies: [],
  ...more,
});

/** A game in play: the player has clicked once, and the page looks every half second. */
async function play(settings: Partial<AudioSettings> = {}) {
  const audio = createAudio('./');
  let set: AudioSettings = { ...DEFAULT_AUDIO, ...settings };
  audio.setSettings(set);
  const look = { at: over(), region: 'byzantine' as 'byzantine' | 'east_asia', looks: 0 };
  // (As in App.tsx.)
  setInterval(() => {
    audio.setMusic(look.region, 'peace');
    if (!audio.heard.ambience) return;
    look.looks++;
    audio.updateAmbience(look.at);
  }, 500);
  await wait(600);
  audio.unlock();
  const sound = Sound.last;
  await wait(6000);
  return {
    audio,
    sound,
    look,
    set(next: Partial<AudioSettings>) {
      set = { ...set, ...next };
      audio.setSettings(set);
    },
    /** Another tab is chosen, or this one again. */
    tab(visible: boolean) {
      page.focus = visible;
      page.visibilityState = visible ? 'visible' : 'hidden';
      page.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event(visible ? 'focus' : 'blur'));
    },
    loops: () => Object.keys(audio.debug().loops).sort(),
    bars: () => audio.debug().barsScheduled,
    /** What has begun to sound after the first `n`. */
    since: (n: number) => sound.started.slice(n),
  };
}

describe('sound that nobody can hear rests (speed pass 5)', () => {
  it('in a hidden tab the sound system is paused after the fade, and nothing works on', async () => {
    const g = await play();
    expect(g.sound.state).toBe('running');
    expect(g.loops()).toEqual(['amb_ocean', 'amb_wind']);
    expect(g.bars()).toBeGreaterThan(0);
    g.tab(false);
    // The fade comes first.
    expect(g.audio.debug().master).toBe(0);
    await wait(1400);
    expect(g.sound.state).toBe('running');
    await wait(300);
    expect(g.sound.state).toBe('suspended');
    expect(g.audio.debug().state).toBe('suspended');
    // An hour in another tab: no bar, no file, no look. Only the page's own idle timer is left.
    const before = [g.sound.started.length, fetched.length, g.look.looks];
    await wait(3_600_000);
    expect([g.sound.started.length, fetched.length, g.look.looks]).toEqual(before);
    expect(vi.getTimerCount()).toBe(1);
    expect(g.audio.heard).toEqual({ music: false, ambience: false });
    expect(g.sound.asked).toEqual(['resume', 'suspend']);
  });

  it('on return it plays at once, and the music goes on where it stopped, note for note', async () => {
    /** Every note by the clock of the sound: when it is heard, and when it was written. */
    const notes = (g: Awaited<ReturnType<typeof play>>, until: number) =>
      g
        .since(0)
        .filter((x) => !x.node.loop && x.at < until)
        .map((x) => [x.at.toFixed(6), x.node.buffer!.duration, x.node.gain.value]);
    const never = await play();
    await wait(60_000);
    const g = await play();
    const loops = g.since(0).filter((x) => x.node.loop);
    expect(loops).toHaveLength(2);
    for (let i = 0; i < 4; i++) {
      g.tab(false);
      await wait(i === 2 ? 700 : 47_000);
      const clock = g.sound.currentTime;
      g.tab(true);
      await wait(50);
      expect(g.sound.state).toBe('running');
      expect(g.sound.currentTime - clock).toBeLessThan(0.06);
      expect(g.audio.debug().master).toBeGreaterThan(0.5);
      await wait(6300);
    }
    // No note is missing, late, or twice: it is the same music as in a game that was never left.
    const until = g.sound.currentTime;
    expect(until).toBeGreaterThan(30);
    expect(notes(g, until).length).toBeGreaterThan(30);
    expect(notes(g, until)).toEqual(notes(never, until));
    for (const x of g.since(0)) if (!x.node.loop) expect(x.at).toBeGreaterThan(x.clock);
    // And the wind and the sea blow on: neither was started again.
    expect(g.since(0).filter((x) => x.node.loop)).toEqual(loops);
    expect(loops.every((x) => x.node.playing)).toBe(true);
  });

  it('a short look at another window does not stop it', async () => {
    const g = await play();
    for (let i = 0; i < 20; i++) {
      g.tab(false);
      await wait(1400);
      g.tab(true);
      await wait(30);
    }
    expect(g.sound.asked).toEqual(['resume']);
    expect(g.sound.state).toBe('running');
  });

  for (const safari of [false, true]) {
    const as = safari ? 'as Safari does it' : 'as the others do it';
    it(`back while the pause is still on its way: it plays (${as})`, async () => {
      Sound.safari = safari;
      const g = await play();
      Sound.lag = 200;
      const pauses = () => g.sound.asked.filter((x) => x === 'suspend').length;
      for (const back of [0, 1, 100, 199, 200, 201, 350]) {
        g.tab(false);
        const n = pauses();
        while (pauses() === n) await wait(1);
        await wait(back);
        g.tab(true);
        // (Safari takes no notice of the return at first, so there it is half a second later.)
        await wait(safari ? 1000 : 250);
        expect(g.sound.state, `back after ${back} ms`).toBe('running');
        await wait(1000);
      }
    });
    it(`gone again while it is still starting up: it rests (${as})`, async () => {
      Sound.safari = safari;
      const g = await play();
      g.tab(false);
      await wait(3000);
      expect(g.sound.state).toBe('suspended');
      Sound.lag = 4000;
      g.tab(true);
      await wait(100);
      g.tab(false);
      await wait(30_000);
      expect(g.sound.state).toBe('suspended');
      Sound.lag = 40;
      g.tab(true);
      await wait(100);
      expect(g.sound.state).toBe('running');
    });
  }

  it('stopped by the browser itself, it goes on when that is over', async () => {
    const g = await play();
    // A call comes in on the phone, and when it ends the browser leaves the sound suspended.
    Sound.blocked = true;
    g.sound.become('interrupted');
    await wait(300_000);
    expect(g.sound.state).toBe('interrupted');
    Sound.blocked = false;
    g.sound.become('suspended');
    await wait(10_100);
    expect(g.sound.state).toBe('running');
    // The same at the next click, at once.
    Sound.blocked = true;
    g.sound.become('interrupted');
    await wait(300_000);
    Sound.blocked = false;
    g.audio.unlock();
    await wait(50);
    expect(g.sound.state).toBe('running');
  });

  it('refused on return, it comes back by itself, or at the next click', async () => {
    const g = await play();
    for (const click of [false, true]) {
      g.tab(false);
      await wait(20_000);
      Sound.blocked = true;
      g.tab(true);
      await wait(2000);
      expect(g.sound.state).toBe('suspended');
      Sound.blocked = false;
      if (click) g.audio.unlock();
      await wait(click ? 50 : 10_000);
      expect(g.sound.state).toBe('running');
    }
  });

  it('a click brings it back even if the browser has not said that the window is in front', async () => {
    const g = await play();
    g.tab(false);
    await wait(3000);
    page.focus = true;
    page.visibilityState = 'visible';
    await wait(3000);
    expect(g.sound.state).toBe('suspended');
    g.audio.unlock();
    await wait(50);
    expect(g.sound.state).toBe('running');
    expect(g.audio.debug().master).toBeGreaterThan(0.5);
  });

  it('a sound card that fails again and again is asked ever more seldom', async () => {
    const g = await play();
    const fail = () => {
      if (g.sound.state === 'running') g.sound.become('suspended');
    };
    g.sound.addEventListener('statechange', fail);
    g.sound.become('suspended');
    const n = g.sound.asked.length;
    await wait(600_000);
    expect(g.sound.asked.length - n).toBeGreaterThan(50);
    expect(g.sound.asked.length - n).toBeLessThan(75);
    // Mended, it plays again.
    g.sound.removeEventListener('statechange', fail);
    await wait(10_100);
    expect(g.sound.state).toBe('running');
  });

  it('a player who wants to hear the game in the background hears it', async () => {
    const g = await play({ muteOnBlur: false });
    const bars = g.bars();
    g.tab(false);
    await wait(120_000);
    expect(g.sound.asked).toEqual(['resume']);
    expect(g.sound.state).toBe('running');
    expect(g.audio.debug().master).toBeGreaterThan(0.5);
    expect(g.bars()).toBeGreaterThan(bars + 10);
    expect(g.loops()).toEqual(['amb_ocean', 'amb_wind']);
    const n = g.sound.started.length;
    g.audio.play('coins');
    await wait(100);
    expect(g.since(n).map((x) => x.node.buffer!.of)).toContain('ui_coins');
  });

  it('with the volume at 0 clicks do not wake it; turned up, it plays', async () => {
    const g = await play();
    for (const off of [{ master: 0 }, { music: 0, ambience: 0, ui: 0 }]) {
      const n = g.sound.asked.length;
      g.set(off);
      await wait(2000);
      expect(g.sound.state).toBe('suspended');
      for (let i = 0; i < 5; i++) {
        g.audio.unlock();
        await wait(400);
      }
      // Nor does a look at another window and back.
      g.tab(false);
      await wait(2000);
      g.tab(true);
      await wait(2000);
      expect(g.sound.state).toBe('suspended');
      expect(g.sound.asked.slice(n)).not.toContain('resume');
      g.set(DEFAULT_AUDIO);
      await wait(1100);
      expect(g.sound.state).toBe('running');
      expect(g.loops()).toEqual(['amb_ocean', 'amb_wind']);
    }
  });

  it('a player with the sound off fetches nothing, and hears it when he turns it up', async () => {
    const g = await play({ master: 0 });
    g.audio.play('coins');
    await wait(60_000);
    expect(fetched).toEqual([]);
    expect(composed).toBe(0);
    expect(g.sound.state).toBe('suspended');
    expect(g.sound.asked).toEqual(['suspend']);
    expect(g.sound.started).toEqual([]);
    g.set({ master: 80 });
    await wait(6000);
    expect(g.sound.state).toBe('running');
    expect(g.loops()).toEqual(['amb_ocean', 'amb_wind']);
    expect(g.bars()).toBeGreaterThan(0);
  });

  it('clicks and signals that come while it rests are never heard later', async () => {
    const g = await play();
    const files = (n: number) => g.since(n).map((x) => x.node.buffer!.of);
    // One is on its way (its file is slow) as the player leaves.
    network = 3000;
    g.audio.play('coins');
    await wait(10);
    g.tab(false);
    await wait(2500);
    const n = g.sound.started.length;
    for (let i = 0; i < 10; i++) {
      g.audio.play('click');
      g.audio.play('war');
      g.audio.play('coins');
      g.audio.sting('win', 'large');
      await wait(1000);
    }
    expect(g.audio.debug().events.slice(-4)).toEqual(['click', 'war', 'coins', 'sting:win:large']);
    expect(g.sound.started.length).toBe(n);
    g.tab(true);
    await wait(600);
    expect(files(n)).not.toContain('ui_coins');
    expect(g.since(n).every((x) => x.at >= x.clock)).toBe(true);
    // A click on return is heard, even if the sound system is still starting up...
    g.tab(false);
    await wait(3000);
    Sound.lag = 300;
    g.tab(true);
    await wait(10);
    const m = g.sound.started.length;
    g.audio.play('click');
    expect(g.sound.started.length).toBeGreaterThan(m);
    await wait(1000);
    // ...but while the browser holds the sound back they do not pile up.
    Sound.blocked = true;
    g.sound.become('interrupted');
    await wait(2000);
    const k = g.sound.started.length;
    for (let i = 0; i < 20; i++) {
      g.audio.unlock();
      g.audio.play('click');
      g.audio.play('coins');
      await wait(300);
    }
    expect(g.sound.started.length).toBe(k);
  });

  it('waits for the end of the fade by the clock of the sound, but not for ever', async () => {
    const g = await play();
    // A busy computer: the sound runs at a third of its pace.
    Sound.pace = 1 / 3;
    g.tab(false);
    await wait(4000);
    expect(g.sound.state).toBe('running');
    await wait(700);
    expect(g.sound.state).toBe('suspended');
    Sound.pace = 0;
    g.tab(true);
    await wait(1000);
    g.tab(false);
    await wait(4500);
    expect(g.sound.state).toBe('running');
    await wait(1000);
    expect(g.sound.state).toBe('suspended');
  });
});

describe('one part that is turned down rests alone (speed pass 5)', () => {
  it('no music is written while it is at 0; then it goes on with the next bar', async () => {
    const g = await play();
    g.set({ music: 0 });
    await wait(2000);
    const bars = g.bars();
    const n = g.sound.started.length;
    await wait(300_000);
    expect(g.bars()).toBe(bars);
    expect(g.sound.started.length).toBe(n);
    expect(g.sound.state).toBe('running');
    expect(g.loops()).toEqual(['amb_ocean', 'amb_wind']);
    expect(g.audio.heard).toEqual({ music: false, ambience: true });
    // Five minutes of bars are not caught up with: the next comes now, the others in their time.
    g.set({ music: 60 });
    await wait(700);
    expect(g.bars()).toBe(bars + 1);
    await wait(30_000);
    expect(g.bars()).toBeGreaterThan(bars + 5);
    expect(g.bars()).toBeLessThan(bars + 20);
    for (const x of g.since(n)) expect(x.at).toBeGreaterThan(x.clock);
  });

  it('meanwhile the land is only remembered, and its music begins when there is music', async () => {
    const g = await play({ music: 0 });
    expect(g.sound.started.every((x) => x.node.loop)).toBe(true);
    expect(composed).toBe(0);
    expect(g.audio.debug()).toMatchObject({ region: 'byzantine', barsScheduled: 0 });
    g.look.region = 'east_asia';
    await wait(1000);
    g.set({ music: 50 });
    await wait(5000);
    expect(g.bars()).toBeGreaterThan(0);
    // The music of East Asia, not of Byzantium: the same as in a game that began there.
    const heard = g.sound.started.filter((x) => !x.node.loop).map((x) => x.node.buffer!.duration);
    const there = createAudio('./');
    there.setMusic('east_asia', 'peace');
    there.unlock();
    await wait(5000);
    const same = Sound.last.started.map((x) => x.node.buffer!.duration);
    expect(same.length).toBeGreaterThan(3);
    expect(heard.slice(0, 4)).toEqual(same.slice(0, 4));
    // Nor is one while nothing at all is heard.
    g.set({ master: 0 });
    g.look.region = 'byzantine';
    await wait(60_000);
    g.set({ master: 80 });
    expect(g.audio.debug().region).toBe('byzantine');
    g.look.region = 'east_asia';
    await wait(1000);
    // A change of land in the moment before the music rests is not lost either.
    g.set({ music: 0 });
    g.audio.setMusic('byzantine', 'peace');
    g.set({ music: 50 });
    const n = g.sound.started.length;
    await wait(20_000);
    expect(g.since(n).length).toBeGreaterThan(0);
  });

  it('background sounds at 0 are let go and nothing is fetched; turned up, they are there', async () => {
    const g = await play();
    expect([...fetched].sort()).toEqual(['amb_ocean', 'amb_wind']);
    g.set({ ambience: 0 });
    await wait(1400);
    expect(g.loops()).toHaveLength(2);
    await wait(200);
    expect(g.loops()).toEqual([]);
    expect(g.since(0).filter((x) => x.node.loop && x.node.playing)).toEqual([]);
    // The coast has gulls; nobody hears them. The music plays on.
    g.look.at = over({ ppt: 16 }, { coast: 0.8 });
    const bars = g.bars();
    await wait(60_000);
    // (Nor if the page does not ask first whether they are heard.)
    for (let i = 0; i < 3; i++) g.audio.updateAmbience(g.look.at);
    await wait(10);
    expect(fetched).toHaveLength(2);
    expect(g.bars()).toBeGreaterThan(bars + 5);
    expect(g.audio.heard).toEqual({ music: true, ambience: false });
    g.set({ ambience: 70 });
    await wait(1200);
    expect(g.loops()).toEqual(['amb_gulls', 'amb_ocean']);
    // Turned down while a file is on its way: it does not begin, and is not fetched again.
    network = 5000;
    g.look.at = over({ ppt: 16 }, { jungle: 0.5 });
    await wait(1200);
    expect(fetched.slice(3)).toEqual(['amb_tropical']);
    g.set({ ambience: 0 });
    await wait(10_000);
    expect(g.loops()).toEqual([]);
    g.set({ ambience: 70 });
    await wait(600);
    expect(g.loops()).toContain('amb_tropical');
    expect(fetched).toHaveLength(4);
  });

  it('with the buttons at 0 their sounds are not fetched', async () => {
    const g = await play({ ui: 0 });
    g.audio.play('coins');
    g.audio.sting('loss', 'small');
    await wait(1000);
    expect(fetched).not.toContain('ui_coins');
    expect(g.loops()).toEqual(['amb_ocean', 'amb_wind']);
  });
});

describe('sounds too quiet to hear are not fetched (speed pass 5)', () => {
  /** At province zoom, over a coast whose gulls are this loud. */
  const gulls = (gain: number) => over({ ppt: 14 }, { sea: 0, coast: gain / 0.35 / 2 });
  /** At province zoom, over the sea: it is as loud as half its share of the view. */
  const sea = (gain: number) => over({ ppt: 14 }, { sea: gain * 2 });

  it('a loop is fetched from 3% on, when two looks in a row have wanted it', async () => {
    const g = await play();
    const got = () => fetched.filter((x) => x === 'amb_gulls').length;
    g.look.at = gulls(0.029);
    await wait(30_000);
    expect(got()).toBe(0);
    // Flying past: heard at one look, gone at the next.
    for (let i = 0; i < 10; i++) {
      g.look.at = gulls(0.3);
      await wait(500);
      g.look.at = gulls(0);
      await wait(500);
    }
    expect(got()).toBe(0);
    g.look.at = gulls(0.031);
    await wait(500);
    expect(got()).toBe(0);
    await wait(500);
    expect(got()).toBe(1);
    await wait(500);
    expect(g.loops()).toContain('amb_gulls');
  });

  it('one that plays fades out as before, and one still unpacked plays from 1% as before', async () => {
    const g = await play();
    const half = 0.1 / 0.2;
    for (const gain of [0.25, 0.05, 0.026, 0.012]) {
      g.look.at = sea(gain);
      await wait(20_000);
      expect(g.audio.debug().loops['amb_ocean'], `at ${gain}`).toBeCloseTo(gain * half, 3);
    }
    g.look.at = sea(0);
    await wait(7000);
    expect(g.loops()).toEqual(['amb_ocean']);
    await wait(3000);
    expect(g.loops()).toEqual([]);
    const n = fetched.length;
    g.look.at = sea(0.012);
    await wait(600);
    expect(g.loops()).toEqual(['amb_ocean']);
    expect(fetched).toHaveLength(n);
  });

  it('a stored loudness is used as it is; without one for this sound card it is measured', async () => {
    const g = await play();
    // The wind has its figures for 48,000 samples a second, the sea has none.
    expect(new Set(measured)).toEqual(new Set(['amb_ocean']));
    expect(g.audio.debug().loops['amb_wind']).toBeCloseTo((0.55 * 0.1) / 0.05, 3);
    expect(g.audio.debug().loops['amb_ocean']).toBeCloseTo((0.36 * 0.1) / 0.2, 3);
    Sound.rate = 44100;
    measured = [];
    const other = await play();
    expect(new Set(measured)).toEqual(new Set(['amb_ocean', 'amb_wind']));
    expect(other.audio.debug().loops['amb_wind']).toBeCloseTo((0.55 * 0.1) / 0.2, 3);
  });
});
