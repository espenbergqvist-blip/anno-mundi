/**
 * Phase 16a: draws the app icons (PNG) from packages/app/public/icons/icon.svg, for the web app
 * manifest and Apple devices. Uses the test browser already installed for Playwright.
 *   npx tsx tools/make-icons.ts
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const dir = 'packages/app/public/icons';
const svg = readFileSync(`${dir}/icon.svg`, 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [512, 192, 180]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
  );
  const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`;
  await page.screenshot({ path: `${dir}/${name}`, omitBackground: true });
}
await browser.close();
console.log('icons written');
