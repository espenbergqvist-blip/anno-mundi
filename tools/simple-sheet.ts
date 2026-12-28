/**
 * npx tsx tools/simple-sheet.ts <folder> — the plain card pictures: buildings.png (every level of
 * every chain) and soldiers-1.png … (every soldier), large and at the size of the town window.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { CHAINS } from '../packages/ui/src/simpleArt/chains.ts';
import { FAITHS } from '../packages/ui/src/simpleArt/faiths.ts';
import { REGIONS } from '../packages/ui/src/simpleArt/regions.ts';
import { chosen, soldierPicture } from '../packages/ui/src/simpleArt/soldiers.ts';
import { ARM, unitKind } from '../packages/ui/src/unitKind.ts';

const out = process.argv[2] ?? '.';
const svg = (d: string, n: number) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="currentColor">${d}</svg>`;
const disc = (d: string, n: number, c: string) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${c}"/><circle cx="12" cy="12" r="11.1" fill="none" stroke="rgba(255,255,255,.35)" stroke-width=".9"/><g transform="translate(12 12) scale(.72) translate(-12 -12)" fill="#fff" style="color:#fff;--icon-accent:rgba(255,255,255,.66);--icon-ground:${c}">${d}</g></svg>`;
const CSS =
  'body{background:#1d1712;color:#e3c27a;--icon-accent:#b98a4a;--icon-ground:#1d1712;font:11px sans-serif;display:grid;gap:8px;margin:12px;align-content:start;grid-auto-rows:max-content}.r{border:1px solid #4a3a28;border-radius:6px;padding:6px}.c{margin:3px}.t{display:inline-flex;width:34px;height:34px;align-items:center;justify-content:center;border:1px solid #5a4830;background:#2a2119;border-radius:4px;margin:2px}.u{text-align:center;overflow:hidden}';
const rows = (all: Record<string, readonly string[]>) =>
  Object.entries(all)
    .map(
      ([id, lv]) =>
        `<div class="r"><b>${id}</b><div>${lv.map((d) => `<span class="c">${svg(d, 76)}</span>`).join('')}</div><div>${lv.map((d) => `<span class="t">${svg(d, 26)}</span>`).join('')}</div></div>`,
    )
    .join('');
const pages: [string, string, number][] = [
  ['buildings', rows(CHAINS), 3],
  ['faiths', rows(FAITHS), 5],
  ['regions', rows(REGIONS), 6],
];
type U = { id: string; name: string; tags: string[] };
const units = readdirSync('data/units')
  .sort()
  .flatMap((f) => JSON.parse(readFileSync(`data/units/${f}`, 'utf8')) as U[]);
const per = 120;
for (let i = 0; i < units.length; i += per)
  pages.push([
    `soldiers-${i / per + 1}`,
    units
      .slice(i, i + per)
      .map((u) => {
        const [d, c] = [soldierPicture(u.id) ?? '', ARM[unitKind(u.tags)]];
        return `<div class="u">${disc(d, 84, c)}${disc(d, 26, c)}<br>${u.name}</div>`;
      })
      .join(''),
    12,
  ]);
const b = await chromium.launch();
await Promise.all(
  pages.map(async ([name, html, cols]) => {
    const p = await b.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1.3 });
    await p.setContent(
      `<style>${CSS}body{grid-template-columns:repeat(${cols},minmax(0,1fr))}</style>${html}`,
    );
    await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  }),
);
// Pairs in the same colour that look nearly alike at the size of a card (28 px).
const page = await b.newPage();
const pairs = await page.evaluate(
  async (all: { id: string; c: string; src: string }[]) => {
    const px: { id: string; c: string; v: Float32Array }[] = [];
    for (const { id, c, src } of all) {
      const im = new Image();
      im.src = `data:image/svg+xml;utf8,${encodeURIComponent(src)}`;
      await im.decode();
      const cv = new OffscreenCanvas(28, 28).getContext('2d', { willReadFrequently: true })!;
      cv.drawImage(im, 0, 0, 28, 28);
      const d = cv.getImageData(0, 0, 28, 28).data;
      px.push({ id, c, v: Float32Array.from({ length: 784 }, (_, i) => d[i * 4 + 1]! / 255) });
    }
    const out: [number, string, string][] = [];
    for (let i = 0; i < px.length; i++)
      for (let j = i + 1; j < px.length; j++) {
        if (px[i]!.c !== px[j]!.c) continue;
        let s = 0;
        for (let q = 0; q < 784; q++) s += Math.abs(px[i]!.v[q]! - px[j]!.v[q]!);
        out.push([Math.round(s * 10) / 10, px[i]!.id, px[j]!.id]);
      }
    return out.sort((x, y) => x[0] - y[0]).slice(0, 45);
  },
  units.map((u) => {
    const c = ARM[unitKind(u.tags)];
    const src = disc(soldierPicture(u.id) ?? '', 28, c)
      .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
      .replaceAll('var(--icon-accent,currentColor)', 'rgba(255,255,255,.66)')
      .replaceAll(/var\(--icon-ground,[^)]*\)/g, c);
    return { id: u.id, c, src };
  }),
);
for (const [d, x, y] of pairs) console.log(d, x, chosen.get(x), '|', y, chosen.get(y));
await b.close();
