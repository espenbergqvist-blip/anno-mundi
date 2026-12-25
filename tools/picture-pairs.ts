/**
 * Before/after picture pairs for the phase reports (Phase 18):
 *   npx tsx tools/picture-pairs.ts <before folder> <after folder> <output folder>
 * Every picture found in both folders becomes one JPEG, before on top and after below.
 */
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [before, after, out] = process.argv.slice(2).map((p) => resolve(p));
if (!before || !after || !out) throw new Error('Give three folders: before, after, output.');
mkdirSync(out, { recursive: true });
const names = readdirSync(before).filter(
  (n) => n.endsWith('.png') && readdirSync(after).includes(n),
);
const data = (p: string) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 1360 } });
for (const n of names) {
  await page.setContent(
    `<style>body{margin:0;background:#111;color:#eee;font:16px sans-serif}
     p{margin:0;padding:0 8px;line-height:5px;height:5px} img{display:block;width:1200px}
     b{position:absolute;left:10px;background:#000a;padding:4px 10px}</style>
     <b style="top:10px">Before</b><img src="${data(join(before, n))}"><p></p>
     <b style="top:690px">After</b><img src="${data(join(after, n))}">`,
  );
  await page.screenshot({
    path: join(out, n.replace('.png', '.jpg')),
    type: 'jpeg',
    quality: 82,
  });
}
await browser.close();
console.log(`${names.length} pairs in ${out}`);
