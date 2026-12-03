/**
 * npm run measure-startup — Phase 16a (Build Prompt v3, Pillar G item 6): how long until the
 * title screen appears, served from dist/ (run `npm run build` first). Five cold starts (a new
 * browser profile: nothing stored) and five warm starts (the same profile again: the offline
 * store is filled). Reports the first picture (the loading screen) and the title screen, in ms
 * from navigation, with the median. Target: title under 2 s on the owner's Mac.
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

async function once(page: Page): Promise<{ first: number; title: number }> {
  await page.goto('http://localhost:4175/', { waitUntil: 'commit' });
  await page.getByTestId('loading').or(page.getByTestId('title-screen')).first().waitFor();
  const first = await page.evaluate(() => performance.now());
  await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
  const title = await page.evaluate(() => performance.now());
  return { first: Math.round(first), title: Math.round(title) };
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const cold: { first: number; title: number }[] = [];
const warm: { first: number; title: number }[] = [];
for (let i = 0; i < runs; i++) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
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
  // Let the offline store fill, then start again in the same profile.
  await page.waitForTimeout(3000);
  warm.push(await once(page));
  await ctx.close();
}
const line = (name: string, xs: { first: number; title: number }[]) =>
  `${name}: first picture ${xs.map((x) => x.first).join('/')} ms (median ${median(xs.map((x) => x.first))}), title ${xs.map((x) => x.title).join('/')} ms (median ${median(xs.map((x) => x.title))})`;
console.log(`${engine}${slowNet ? ', 20 Mbit/s' : ''}, ${runs} runs`);
console.log(line('cold', cold));
console.log(line('warm', warm));
await browser.close();
await server.httpServer.close();
