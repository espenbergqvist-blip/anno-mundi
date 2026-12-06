/**
 * npm run measure-pan — builds nothing; serves dist/ and measures frame times
 * during 10-second keyboard pans (brief §10.1: ≥ 50 fps average, no frame
 * over 50 ms). Run `npm run build` first. Use --cpu-throttle 4 to slow the CPU
 * as a rough stand-in for an older laptop (the GPU cannot be throttled), and
 * --60hz to cap frames at 60 per second like an ordinary display (headless
 * Chrome otherwise renders as fast as it can, which overloads the GPU queue).
 * The 60 Hz numbers are the ones reported against brief §10.1. In uncapped mode
 * with a slowed CPU, the browser's first key event in a fresh page can stall
 * for about a second; that disappears with any earlier key press and never
 * appears at 60 Hz, so it is a test-harness effect, not game code.
 *
 * Phase 16a device checks: --engine firefox|webkit measures in Playwright's Firefox or WebKit
 * (Safari's engine) instead of Chromium; --tier high|medium|low fixes the 3D graphics level.
 * CPU throttling and the first-load check need Chromium and are skipped in the others.
 */
import { chromium, firefox, webkit } from '@playwright/test';
import { preview } from 'vite';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const throttleArg = process.argv.indexOf('--cpu-throttle');
const throttle = throttleArg > 0 ? Number(process.argv[throttleArg + 1]) : 1;
const headed = process.argv.includes('--headed');
const cap60 = process.argv.includes('--60hz');
// Phase 12b: --colour-blind measures with colour-blind mode on (patterns on the political map);
// --2d measures the 2D map instead of the 3D one; --political pans over the political map.
const political = process.argv.includes('--political');
// --shot <file.png>: a picture of the map after the first pan, to check what was measured.
const shotArg = process.argv.indexOf('--shot');
const shot = shotArg > 0 ? process.argv[shotArg + 1] : undefined;
const colourBlind = process.argv.includes('--colour-blind');
const map2d = process.argv.includes('--2d');
const engineArg = process.argv.indexOf('--engine');
const engine = engineArg > 0 ? process.argv[engineArg + 1]! : 'chromium';
const tierArg = process.argv.indexOf('--tier');
const tier = tierArg > 0 ? process.argv[tierArg + 1]! : null;
const isChromium = engine === 'chromium';

const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4174, strictPort: true },
});
const browser = isChromium
  ? await chromium.launch({
      headless: !headed,
      channel: headed ? undefined : 'chromium',
      args: [
        '--enable-gpu',
        '--ignore-gpu-blocklist',
        '--disable-frame-rate-limit',
        '--disable-gpu-vsync',
      ],
    })
  : await (engine === 'firefox' ? firefox : webkit).launch({ headless: !headed });
const results: string[] = [];
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const consoleErrors: string[] = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(e.message));
if (colourBlind || map2d || tier) {
  await page.addInitScript(
    (v) => window.localStorage.setItem('anno-mundi.settings', v),
    JSON.stringify({ colourBlind, map: map2d ? '2d' : '3d', ...(tier ? { graphics: tier } : {}) }),
  );
}
if (throttle > 1 && isChromium) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
}
await page.goto(`http://localhost:4174/?notitle=1${cap60 ? '&maxfps=60' : ''}`);
await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
// Start the sound first, as a player's first click on the title screen does. Starting the
// browser's audio device costs one long frame (about 90 ms) once per page; it belongs to that
// click, not to panning.
await page.evaluate(() =>
  (window as unknown as { __annoAudio: { unlock(): void } }).__annoAudio.unlock(),
);
await page.waitForTimeout(3000);
if (political) {
  // Close the New game window over the opening game, then switch the political view on.
  await page.getByTestId('start-game').click();
  await page.waitForSelector('[data-testid="start-game"]', { state: 'detached' });
  await page.waitForTimeout(3000);
  await page.locator('canvas[aria-label="World map"]').focus();
  await page.keyboard.press('p');
  await page.waitForTimeout(1500);
}
const renderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown';
});

type Anno = {
  view: {
    centerOn(c: number, r: number, p: number): void;
    resetStats(): void;
    getStats(): { avgFps: number; worstFrameMs: number; frames: number };
  };
};
for (const [label, ppt] of [
  ['mid zoom (10 px/tile)', 10],
  ['near zoom (24 px/tile)', 24],
] as const) {
  await page.evaluate(
    (p) => (window as unknown as { __anno: Anno }).__anno.view.centerOn(1120, 200, p),
    ppt,
  );
  await page.waitForTimeout(1500);
  await page.locator('canvas[aria-label="World map"]').focus();
  await page.evaluate(() => (window as unknown as { __anno: Anno }).__anno.view.resetStats());
  await page.keyboard.down('d');
  await page.waitForTimeout(10_000);
  await page.keyboard.up('d');
  const s = await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.view.getStats(),
  );
  if (shot && ppt === 10) await page.screenshot({ path: shot });
  const pass = s.avgFps >= 50 && s.worstFrameMs <= 50;
  results.push(
    `${pass ? 'PASS' : 'FAIL'}  ${label}: ${s.avgFps} fps average, worst frame ${s.worstFrameMs} ms, ${s.frames} frames`,
  );
}
console.log(
  `${engine}${tier ? ` · ${tier} graphics` : ''} · GPU: ${renderer} · CPU throttle ×${throttle} · ${cap60 ? 'capped at 60 fps like a 60 Hz display' : 'uncapped frame rate'} · ${map2d ? '2D' : '3D'} map${political ? ' · political view' : ''}${colourBlind ? ' · colour-blind mode' : ''}`,
);
// Measured last: closing this second page tears down its WebGL context, which can
// stall the main page if done right before a pan. First load over an emulated
// 50 Mbit/s line with an empty cache (brief §10.1: under 8 s).
if (isChromium) {
  const loadPage = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const net = await loadPage.context().newCDPSession(loadPage);
  await net.send('Network.enable');
  await net.send('Network.setCacheDisabled', { cacheDisabled: true });
  await net.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 40,
    downloadThroughput: (50 * 1024 * 1024) / 8,
    uploadThroughput: (10 * 1024 * 1024) / 8,
  });
  // Sound fetched for the title screen (brief v3 decision 4: under 3 MB).
  const urls = new Map<string, string>();
  let titleSound = 0;
  net.on('Network.responseReceived', (e: { requestId: string; response: { url: string } }) =>
    urls.set(e.requestId, e.response.url),
  );
  net.on('Network.loadingFinished', (e: { requestId: string; encodedDataLength: number }) => {
    if (/\/audio\//.test(urls.get(e.requestId) ?? '')) titleSound += e.encodedDataLength;
  });
  const t0 = Date.now();
  // Speed pass 2: a first load that never shows the title is reported, not a crash that loses
  // the pan results above.
  const shown = await loadPage
    .goto('http://localhost:4174/')
    .then(() => loadPage.waitForSelector('[data-testid="title-screen"]', { timeout: 60_000 }))
    .then(() => true)
    .catch(() => false);
  const ms = shown ? Date.now() - t0 : Infinity;
  results.push(
    `${ms < 8000 ? 'PASS' : 'FAIL'}  first load at 50 Mbit/s, empty cache: ${(ms / 1000).toFixed(2)} s until the title screen shows`,
  );
  // The first click unlocks the sound; give the title music and ambience time to load.
  await loadPage.mouse.click(5, 5);
  await loadPage.waitForTimeout(8000);
  results.push(
    `${titleSound < 3 * 1024 * 1024 ? 'PASS' : 'FAIL'}  sound loaded on the title screen: ${(titleSound / 1024 / 1024).toFixed(2)} MB (limit 3 MB)`,
  );
  await loadPage.close();
}
for (const r of results) console.log(r);
if (consoleErrors.length) {
  console.log('FAIL  console errors:', consoleErrors.slice(0, 3).join(' / '));
  process.exitCode = 1;
}
await browser.close();
server.httpServer.close();
