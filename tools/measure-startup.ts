/**
 * npm run measure-startup — Phase 16a (Build Prompt v3, Pillar G item 6): how long until the
 * title screen appears, served from dist/ (run `npm run build` first). Five cold starts (a new
 * browser profile: nothing stored) and five warm starts (the same profile again: the offline
 * store is filled). Reports, in ms from navigation with the median: the first picture drawn (the
 * loading screen), the title screen drawn, the title ready (the page answers again), and the map
 * begins to show behind it (speed pass 5: it is built in steps after the title has been painted).
 * Target: title under 2 s on the owner's Mac.
 *   --runs 5 · --slow-net (cold starts over a throttled 20 Mbit/s line) · --engine firefox|webkit
 */
import { chromium, firefox, webkit, type Browser, type Page } from '@playwright/test';
import { preview } from 'vite';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const runs = Number(arg('runs', '5'));
const engine = arg('engine', 'chromium');
const slowNet = process.argv.includes('--slow-net');

const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4175, strictPort: true },
});
const launcher = engine === 'firefox' ? firefox : engine === 'webkit' ? webkit : chromium;
const browser: Browser = await launcher.launch(
  engine === 'chromium' ? { args: ['--enable-gpu', '--ignore-gpu-blocklist'] } : {},
);

type Times = { first: number; title: number; ready: number; map: number };

/**
 * In the page: the time (from navigation) at which the loading picture, the title screen and the
 * map were first drawn, i.e. the frame after they entered the page (or the map began to show).
 */
const WATCH_STARTUP = `(() => {
  window.__startup = {};
  const seen = (what, key) => {
    if (window.__startup[key] === undefined && document.querySelector(what)) {
      window.__startup[key] = -1;
      requestAnimationFrame(() => (window.__startup[key] = performance.now()));
    }
  };
  new MutationObserver(() => {
    seen('[data-testid="loading"]', 'first');
    seen('[data-testid="title-screen"]', 'first');
    seen('[data-testid="title-screen"]', 'title');
    seen('.mapHost[data-map]', 'map');
  }).observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-map'],
  });
})();`;

async function once(page: Page): Promise<Times> {
  const t0 = Date.now();
  await page.goto('http://localhost:4175/', { waitUntil: 'commit' });
  await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
  // "Ready": the page answers again.
  const ready = Date.now() - t0;
  await page.waitForFunction(() => {
    const t = (window as unknown as { __startup: { title?: number; map?: number } }).__startup;
    return (t.title ?? -1) > 0 && (t.map ?? -1) > 0;
  });
  const t = await page.evaluate(
    () => (window as unknown as { __startup: Record<string, number> }).__startup,
  );
  return {
    first: Math.round(t['first']!),
    title: Math.round(t['title']!),
    ready,
    map: Math.round(t['map']!),
  };
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const cold: Times[] = [];
const warm: Times[] = [];
for (let i = 0; i < runs; i++) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  // Plain text: functions passed from this tool carry a helper the page does not have.
  await ctx.addInitScript(WATCH_STARTUP);
  const page = await ctx.newPage();
  if (slowNet && engine === 'chromium') {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 40,
      downloadThroughput: (20 * 1024 * 1024) / 8,
      uploadThroughput: (5 * 1024 * 1024) / 8,
    });
  }
  cold.push(await once(page));
  // Warm means the offline store is filled: wait until the service worker is active.
  await page.waitForFunction(
    async () => (await navigator.serviceWorker.ready).active?.state === 'activated',
    undefined,
    { timeout: 120_000 },
  );
  warm.push(await once(page));
  await ctx.close();
}
const NAMES = {
  first: 'first picture',
  title: 'title shown',
  ready: 'title ready',
  map: 'map begins to show',
};
const line = (name: string, xs: Times[]) =>
  `${name}: ` +
  (['first', 'title', 'ready', 'map'] as const)
    .map(
      (k) =>
        `${NAMES[k]} ${xs.map((x) => x[k]).join('/')} ms (median ${median(xs.map((x) => x[k]))})`,
    )
    .join(', ');
console.log(`${engine}${slowNet ? ', 20 Mbit/s' : ''}, ${runs} runs`);
console.log(line('cold', cold));
console.log(line('warm', warm));
await browser.close();
await server.httpServer.close();
