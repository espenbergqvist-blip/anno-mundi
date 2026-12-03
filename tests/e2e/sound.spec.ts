import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import {
  MAX_LIFT,
  normaliseGain,
  PEAK_CEILING,
  TARGET_RMS,
} from '../../packages/audio/src/engine.ts';

/**
 * Phase 16b: sound checks.
 * - Every recording is decoded in the test browser and measured. After the game's loudness
 *   matching each must reach its target level, or be as loud as it can be without distorting
 *   (its loudest moment at full scale), and none may go past full scale.
 * - With the main volume at 0 nothing at all leaves the game, and sound returns when it goes up.
 */

interface Measured {
  id: string;
  loop: boolean;
  rms: number;
  peak: number;
  seconds: number;
}

test('every recording decodes and can be matched to its loudness without clipping', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto('/?notitle=1');
  const measured = await page.evaluate(async () => {
    const base = new URL('audio/', document.baseURI).href;
    const list = (await (await fetch(`${base}recordings.json`)).json()) as {
      id: string;
      file: string;
      loop: boolean;
    }[];
    const ctx = new OfflineAudioContext(1, 1, 44_100);
    const out: Measured[] = [];
    for (const r of list) {
      const buf = await ctx.decodeAudioData(await (await fetch(`${base}${r.file}`)).arrayBuffer());
      const ch = buf.getChannelData(0);
      // The same sampling as the game's own measurement (every 16th value of the first channel).
      let s = 0;
      let n = 0;
      for (let i = 0; i < ch.length; i += 16) {
        s += ch[i]! * ch[i]!;
        n++;
      }
      let peak = 0;
      for (let c = 0; c < buf.numberOfChannels; c++)
        for (const x of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(x));
      out.push({ id: r.id, loop: r.loop, rms: Math.sqrt(s / n), peak, seconds: buf.duration });
    }
    return out;
  });

  const rows = measured.map((m) => {
    const lift = normaliseGain(m.rms, m.loop ? 'loop' : 'shot', m.peak);
    const target = TARGET_RMS[m.loop ? 'loop' : 'shot'];
    const rmsAfter = m.rms * lift;
    const peakAfter = m.peak * lift;
    return {
      ...m,
      lift: Math.round(lift * 100) / 100,
      rmsAfter: Math.round(rmsAfter * 1000) / 1000,
      peakAfter: Math.round(peakAfter * 1000) / 1000,
      // At its target level, or held back only by its peaks, and never at the lift limit short of both.
      fullLevel: rmsAfter >= target * 0.999 || peakAfter >= PEAK_CEILING * 0.999,
      atLimit: lift >= MAX_LIFT,
    };
  });
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/loudness.json', JSON.stringify(rows, null, 2));

  expect(rows.length).toBeGreaterThan(30);
  expect(rows.filter((r) => !(r.seconds > 0)).map((r) => r.id)).toEqual([]);
  expect(rows.filter((r) => !r.fullLevel).map((r) => `${r.id} rms ${r.rms}`)).toEqual([]);
  expect(rows.filter((r) => r.peakAfter > PEAK_CEILING).map((r) => r.id)).toEqual([]);
});

interface AudioDebug {
  unlocked: boolean;
  master: number;
  outputPeak: number;
  events: string[];
}
const audioState = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __annoAudio: { debug(): AudioDebug } }).__annoAudio.debug(),
  );

test('with the main volume at 0 nothing is heard; turning it up brings sound back', async ({
  page,
}) => {
  test.setTimeout(180_000);
  // A test browser window never has focus, and the game mutes when it loses focus; turn that off.
  await page.addInitScript(() => {
    if (!localStorage.getItem('anno-mundi.audio'))
      localStorage.setItem(
        'anno-mundi.audio',
        JSON.stringify({
          master: 80,
          music: 80,
          ambience: 80,
          ui: 80,
          voice: 80,
          muteOnBlur: false,
        }),
      );
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('end-turn')).toBeVisible({ timeout: 60_000 });
  // The first click unlocks sound; music and the sea and wind begin.
  await page.getByTestId('settings-button').click();
  await expect.poll(async () => (await audioState(page)).unlocked).toBe(true);
  await expect
    .poll(async () => (await audioState(page)).outputPeak, { timeout: 20_000 })
    .toBeGreaterThan(0.001);

  // Main volume to 0: the channel settles at 0 and the output falls silent.
  await page.getByTestId('snd-master').fill('0');
  await expect
    .poll(async () => (await audioState(page)).master, { timeout: 5_000 })
    .toBeLessThan(0.0005);
  await page.getByTestId('settings-done').click();
  // Buttons, a new turn and its sounds: still nothing leaves the game.
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('end-turn')).toBeEnabled({ timeout: 60_000 });
  const heard: number[] = [];
  for (let i = 0; i < 10; i++) {
    heard.push((await audioState(page)).outputPeak);
    await page.waitForTimeout(100);
  }
  expect((await audioState(page)).events).toEqual(expect.arrayContaining(['endTurn']));
  expect(Math.max(...heard)).toBeLessThan(0.0005);

  // Up again: sound returns.
  await page.getByTestId('settings-button').click();
  await page.getByTestId('snd-master').fill('60');
  await expect
    .poll(async () => (await audioState(page)).outputPeak, { timeout: 20_000 })
    .toBeGreaterThan(0.001);
});
