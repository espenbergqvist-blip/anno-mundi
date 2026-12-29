import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  pluck,
  rms,
  sustained,
  struck,
  drum,
  chant,
  wellFormed,
  SYNTH_RATE,
  CHURCH_BELL,
  FLUTE,
} from './synth.ts';
import { renderNote, renderPerc, naturalLength, type InstrumentId } from './instruments.ts';
import {
  barSeconds,
  composeBar,
  degreeFreq,
  GROUP_REGION,
  LAYERS,
  MOOD_MIX,
  MOODS,
  nextBarTime,
  PALETTES,
  REGIONS,
  regionOfGroup,
  REST_BARS,
  SECTION_BARS,
} from './music.ts';
import {
  ambienceMix,
  sacredCue,
  sacredSoundOf,
  SACRED_GAP_SEC,
  type Listener,
} from './ambience.ts';
import { RECIPES, SOUND_EVENTS, stingCue } from './sfx.ts';
import { normaliseGain, measureLevels, measureLevelsInSlices, sliderGain } from './engine.ts';
import { WORLD_REGIONS } from '../../sim/src/data/schemas.ts';

/** Estimated pitch by autocorrelation over a window after the attack. */
function pitchOf(x: Float32Array, from: number, to: number): number {
  let best = -Infinity;
  let lag = 0;
  for (let l = 20; l < 1000; l++) {
    let s = 0;
    for (let i = from; i < to; i++) s += x[i]! * x[i + l]!;
    if (s > best) {
      best = s;
      lag = l;
    }
  }
  return SYNTH_RATE / lag;
}

describe('synth voices', () => {
  it('a plucked string sounds at its pitch and dies away', () => {
    const x = pluck(220, 2, { bright: 0.3, decay: 1.5 });
    expect(wellFormed(x)).toBe(true);
    for (const hz of [110, 220, 440]) {
      const y = pluck(hz, 1);
      const f = pitchOf(y, 3200, 9600);
      expect(Math.abs(f - hz) / hz, String(hz)).toBeLessThan(0.02);
    }
    expect(rms(x, 0, 6400)).toBeGreaterThan(rms(x, 51200, 64000) * 4);
  });

  it('held voices, bells, drums and chant are finite and within range', () => {
    expect(wellFormed(sustained(330, 1, { harmonics: FLUTE, noise: 0.3, vibratoDepth: 0.2 }))).toBe(
      true,
    );
    expect(wellFormed(struck(440, 2, CHURCH_BELL, { beatHz: 1 }))).toBe(true);
    for (const k of ['frame', 'low', 'tabla', 'darbuka', 'taiko', 'rattle', 'click'] as const)
      expect(wellFormed(drum(k))).toBe(true);
    expect(wellFormed(chant(146.83, 1.5, 'o'))).toBe(true);
  });

  it('the same note renders identically every time', () => {
    expect(pluck(196, 0.5)).toEqual(pluck(196, 0.5));
  });

  it('every instrument in every palette renders a sound', () => {
    const used = new Set<InstrumentId>();
    for (const r of REGIONS) {
      const p = PALETTES[r];
      used.add(p.base.inst);
      p.melody.forEach((i) => used.add(i));
      p.triumph.forEach((i) => used.add(i));
      used.add(p.tension);
      if (p.cycle) used.add(p.cycle);
    }
    for (const id of [...used].sort()) {
      const x = renderNote(id, 220, 0.6);
      expect(wellFormed(x), id).toBe(true);
      expect(rms(x), id).toBeGreaterThan(0.01);
      expect(x.length, id).toBe(Math.floor((naturalLength(id) ?? 0.6) * SYNTH_RATE));
    }
    expect(wellFormed(renderPerc('taiko'))).toBe(true);
  });
});

describe('the score', () => {
  it('has a palette for every world region in the data schema, and the same list', () => {
    expect([...REGIONS].sort()).toEqual([...WORLD_REGIONS].sort());
    for (const r of REGIONS) expect(PALETTES[r].region).toBe(r);
  });

  it('every culture group in the data has a region', () => {
    const groups = new Set<string>();
    const dir = fileURLToPath(new URL('../../../data/cultures/', import.meta.url));
    for (const f of ['cultures.json', 'regional.json'])
      if (existsSync(dir + f))
        for (const c of JSON.parse(readFileSync(dir + f, 'utf8')) as { group?: string }[])
          if (c.group) groups.add(c.group);
    expect(groups.size).toBeGreaterThan(10);
    for (const g of groups) expect(GROUP_REGION[g], g).toBeDefined();
    expect(regionOfGroup('unknown')).toBe('latin_europe');
  });

  it('every mood sets a level for every layer, within 0–1', () => {
    for (const m of MOODS)
      for (const l of LAYERS) {
        expect(MOOD_MIX[m][l]).toBeGreaterThanOrEqual(0);
        expect(MOOD_MIX[m][l]).toBeLessThanOrEqual(1);
      }
    expect(MOOD_MIX.peace.tension).toBe(0);
    expect(MOOD_MIX.war.rhythm).toBe(1);
    expect(MOOD_MIX.victory.triumph).toBe(1);
  });

  it('bars stay inside the bar, use real pitches and repeat their phrase in the form A A′ B A', () => {
    for (const r of REGIONS) {
      const p = PALETTES[r];
      const barSec = barSeconds(p);
      for (let bar = 0; bar < SECTION_BARS; bar++)
        for (const e of composeBar(p, bar, 'peace', 7)) {
          expect(e.at).toBeGreaterThanOrEqual(0);
          expect(e.at).toBeLessThan(barSec + 1e-9);
          if (e.freq) {
            expect(Number.isFinite(e.freq)).toBe(true);
            expect(e.freq).toBeGreaterThan(20);
            expect(e.freq).toBeLessThan(4000);
          }
        }
      const melody = (bar: number) =>
        composeBar(p, bar, 'peace', 7).filter((e) => e.layer === 'melody');
      // Phrase 0 (bars 0–3) returns as phrase 1 (bars 4–7).
      expect(melody(4)).toEqual(melody(0));
      expect(composeBar(p, 5, 'peace', 7)).toEqual(composeBar(p, 5, 'peace', 7));
    }
  });

  it('the last bars of each section rest the melody and drums', () => {
    const p = PALETTES.latin_europe;
    const rest = composeBar(p, SECTION_BARS - REST_BARS, 'war', 3);
    expect(rest.some((e) => e.layer === 'melody' || e.layer === 'rhythm')).toBe(false);
    expect(rest.some((e) => e.layer === 'base')).toBe(true);
  });

  it('war swaps the drum pattern', () => {
    const p = PALETTES.islamic_west;
    const peace = composeBar(p, 1, 'peace').filter((e) => e.layer === 'rhythm').length;
    const war = composeBar(p, 1, 'war').filter((e) => e.layer === 'rhythm').length;
    expect(war).toBeGreaterThan(peace);
  });

  it('degrees climb by octaves and mood changes wait for the bar line', () => {
    const p = PALETTES.east_asia;
    expect(degreeFreq(p, p.scale.length)).toBeCloseTo(p.tonic * 2, 6);
    expect(nextBarTime(10.1, 10, 2)).toBeCloseTo(12, 9);
    expect(nextBarTime(12, 10, 2)).toBeCloseTo(12, 9);
    expect(nextBarTime(5, 10, 2)).toBe(10);
  });
});

const quietLand = {
  sea: 0,
  coast: 0,
  forest: 0,
  jungle: 0,
  desert: 0,
  grass: 0,
  farm: 0,
  mountain: 0,
  snow: 0,
  marsh: 0,
  river: 0,
};
function listener(over: Partial<Listener> = {}): Listener {
  return {
    ppt: 10,
    land: { ...quietLand },
    season: 'summer',
    north: true,
    winterSeverity: 0,
    raining: false,
    towns: [],
    armies: [],
    ...over,
  };
}

describe('ambience', () => {
  it('far out: wind and sea, no towns or birds', () => {
    const m = ambienceMix(
      listener({
        ppt: 2,
        land: { ...quietLand, sea: 0.7, forest: 0.3 },
        towns: [{ id: 'a', pan: 0, near: 1, tier: 5, port: true, faith: 'sunni_islam' }],
      }),
    );
    expect(m.amb_wind?.gain).toBeGreaterThan(0.3);
    expect(m.amb_ocean?.gain).toBeGreaterThan(0.2);
    expect(m.amb_market).toBeUndefined();
    expect(m.amb_birds_temperate).toBeUndefined();
  });

  it('close in by a town: market from its side, ship sounds at a port', () => {
    const m = ambienceMix(
      listener({
        ppt: 30,
        land: { ...quietLand, farm: 0.6, coast: 0.3 },
        towns: [{ id: 'a', pan: 0.8, near: 1, tier: 5, port: true, faith: 'latin_christianity' }],
      }),
    );
    expect(m.amb_market?.gain).toBeGreaterThan(0.3);
    expect(m.amb_market?.pan).toBeCloseTo(0.8, 5);
    expect(m.amb_ship?.pan).toBeCloseTo(0.8, 5);
  });

  it('content towns sound cheerful close in; rioting towns roar and burn, heard from further out (N10)', () => {
    const town = (id: string, pan: number, mood?: 'content' | 'riot') => ({
      id,
      pan,
      near: 1,
      tier: 4,
      port: false,
      faith: 'latin_christianity',
      ...(mood ? { mood } : {}),
    });
    const calm = ambienceMix(listener({ ppt: 30, towns: [town('a', 0)] }));
    expect(calm.amb_cheer).toBeUndefined();
    expect(calm.amb_riot).toBeUndefined();
    const happy = ambienceMix(listener({ ppt: 30, towns: [town('a', -0.6, 'content')] }));
    expect(happy.amb_cheer?.gain).toBeGreaterThan(0.2);
    expect(happy.amb_cheer?.pan).toBeCloseTo(-0.6, 5);
    const riot = ambienceMix(listener({ ppt: 30, towns: [town('a', 0.5, 'riot')] }));
    expect(riot.amb_riot?.gain).toBeGreaterThan(0.3);
    expect(riot.amb_fire?.pan).toBeCloseTo(0.5, 5);
    // At province zoom a riot is heard, a content town is not.
    const province = ambienceMix(
      listener({ ppt: 14, towns: [town('a', 0, 'riot'), town('b', 0, 'content')] }),
    );
    expect(province.amb_riot?.gain).toBeGreaterThan(0.1);
    expect(province.amb_cheer).toBeUndefined();
  });

  it('winter in the north brings the winter wind and quietens the birds; the south has summer', () => {
    const land = { ...quietLand, forest: 0.8 };
    const winter = ambienceMix(listener({ ppt: 16, season: 'winter', winterSeverity: 3, land }));
    const south = ambienceMix(listener({ ppt: 16, season: 'winter', north: false, land }));
    expect(winter.amb_winter_wind?.gain).toBeGreaterThan(0.2);
    expect(winter.amb_birds_temperate?.gain ?? 0).toBeLessThan(
      south.amb_birds_temperate?.gain ?? 0,
    );
    expect(south.amb_winter_wind).toBeUndefined();
  });

  it('every gain is within 0–1 and every pan within −1…1 for random listeners', () => {
    let s = 9;
    const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 300; i++) {
      const land = Object.fromEntries(
        Object.keys(quietLand).map((k) => [k, r()]),
      ) as Listener['land'];
      const m = ambienceMix(
        listener({
          ppt: r() * 60,
          land,
          raining: r() < 0.5,
          season: r() < 0.5 ? 'winter' : 'summer',
          winterSeverity: Math.floor(r() * 4),
          towns: [
            {
              id: 't',
              pan: r() * 2 - 1,
              near: r(),
              tier: 1 + Math.floor(r() * 6),
              port: r() < 0.5,
              faith: 'x',
            },
          ],
          armies: [{ pan: r() * 2 - 1, near: r() }],
        }),
      );
      for (const v of Object.values(m)) {
        expect(v.gain).toBeGreaterThan(0);
        expect(v.gain).toBeLessThanOrEqual(1);
        expect(Math.abs(v.pan)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('sacred sounds: by faith, close in, never too often, and switchable off', () => {
    expect(sacredSoundOf('latin_christianity')).toBe('sacred_church_bells');
    expect(sacredSoundOf('sunni_islam')).toBe('sacred_adhan');
    expect(sacredSoundOf('mahayana_buddhism')).toBe('sacred_temple_bell');
    expect(sacredSoundOf('norse_religion')).toBeNull();
    const l = listener({
      ppt: 20,
      towns: [{ id: 'cairo', pan: -0.5, near: 0.9, tier: 6, port: false, faith: 'shia_islam' }],
    });
    expect(sacredCue(l, 1000, 0, true)?.id).toBe('sacred_adhan');
    expect(sacredCue(l, 1000, 0, false)).toBeNull();
    expect(sacredCue(l, 1000, 1000 - SACRED_GAP_SEC + 1, true)).toBeNull();
    expect(sacredCue({ ...l, ppt: 5 }, 1000, 0, true)).toBeNull();
  });
});

describe('interface sounds', () => {
  it('every sound event has a recipe that can always play (a code-made fallback)', () => {
    for (const e of SOUND_EVENTS) {
      const r = RECIPES[e];
      expect(r, e).toBeDefined();
      expect(r.synth.notes.length, e).toBeGreaterThan(0);
      expect(r.gain).toBeGreaterThan(0);
    }
  });

  it('every recording a recipe asks for exists in the shipped list', () => {
    const file = fileURLToPath(new URL('../../app/public/audio/recordings.json', import.meta.url));
    if (!existsSync(file)) return;
    const list = JSON.parse(readFileSync(file, 'utf8')) as {
      id: string;
      file: string;
      licence: string;
      loop: boolean;
      loudness?: Record<string, [number, number]>;
    }[];
    const ids = new Set(list.map((x) => x.id));
    for (const x of list) {
      expect(['CC0', 'public domain']).toContain(x.licence);
      expect(
        existsSync(fileURLToPath(new URL(`../../app/public/audio/${x.file}`, import.meta.url))),
        x.file,
      ).toBe(true);
      // Speed pass 5: its loudness is stored for both usual sample rates, so that the game need not
      // measure it. (tests/e2e/sound.spec.ts unpacks the files and checks the figures.)
      const lifts = ['44100', '48000'].map((rate) => {
        const [rms, peak] = x.loudness?.[rate] ?? [0, 0];
        expect(rms, `${x.id} at ${rate}`).toBeGreaterThan(0);
        expect(peak, `${x.id} at ${rate}`).toBeGreaterThan(rms);
        expect(peak, `${x.id} at ${rate}`).toBeLessThan(1.05);
        return normaliseGain(rms, x.loop ? 'loop' : 'shot', peak);
      });
      expect(Math.abs(lifts[0]! / lifts[1]! - 1), x.id).toBeLessThan(0.25);
    }
    // A missing recording falls back to the code-made sound; but the core kit should be there.
    for (const id of ['ui_coins', 'ui_page']) expect(ids.has(id), id).toBe(true);
  });

  it('battle cues exist for every outcome and size', () => {
    for (const o of ['win', 'loss', 'draw'] as const)
      for (const s of ['small', 'large'] as const)
        expect(stingCue(o, s).notes.length).toBeGreaterThan(2);
  });

  it('volume sliders and loudness matching', () => {
    expect(sliderGain(0)).toBe(0);
    expect(sliderGain(100)).toBe(1);
    expect(sliderGain(50)).toBeCloseTo(0.25, 9);
    expect(normaliseGain(0.05, 'loop')).toBeCloseTo(2, 9);
    expect(normaliseGain(0.001, 'loop')).toBe(20);
    expect(normaliseGain(0, 'shot')).toBe(1);
    // Phase 16b: never past full scale. A short sound (quiet on average, loud at its peak) is
    // lifted only until its peak reaches full scale; a soft file goes all the way to its target.
    expect(normaliseGain(0.02, 'shot', 0.7)).toBeCloseTo(1 / 0.7, 9);
    expect(normaliseGain(0.004, 'shot', 0.05)).toBeCloseTo(20, 9);
    expect(normaliseGain(0.0075, 'loop', 0.06)).toBeCloseTo(0.1 / 0.0075, 9);
    for (const [rms, peak] of [
      [0.02, 0.95],
      [0.3, 1],
      [0.001, 0.9],
      [0.01, 0.01],
    ] as const)
      expect(normaliseGain(rms, 'shot', peak) * peak).toBeLessThanOrEqual(1 + 1e-12);
    const stereo = {
      numberOfChannels: 2,
      getChannelData: (c: number) =>
        c === 0 ? new Float32Array(64).fill(0.5) : Float32Array.from([0, -0.9, 0.2]),
    };
    const m = measureLevels(stereo);
    expect(m.rms).toBeCloseTo(0.5, 6);
    expect(m.peak).toBeCloseTo(0.9, 6);
  });

  it('measures loudness a slice at a time with exactly the same result (speed pass 2)', async () => {
    let x = 12345;
    const noise = (n: number) =>
      Float32Array.from({ length: n }, () => {
        x = (x * 1103515245 + 12345) % 2147483648;
        return x / 2147483648 - 0.5;
      });
    const left = noise(100_003);
    const right = noise(100_003);
    const buf = { numberOfChannels: 2, getChannelData: (c: number) => (c === 0 ? left : right) };
    for (const slice of [2048, 16384, 1 << 18])
      expect(await measureLevelsInSlices(buf, slice)).toEqual(measureLevels(buf));
  });
});
