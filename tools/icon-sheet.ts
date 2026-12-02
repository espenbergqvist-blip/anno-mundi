/**
 * npx tsx tools/icon-sheet.ts — the icon contact sheet (Phase 12a). Writes
 * docs/mockups/phase12a/icons.html (every glyph with its name, at 40 px and 16 px, on the
 * lacquer and vellum looks) and renders it with Playwright to icons_dark.png and icons_light.png.
 *
 * Options: --zoom <dir>  also write one large-scale sheet per group to <dir> (for close review).
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GLYPHS, GLYPH_GROUPS } from '../packages/ui/src/icons/glyphs.ts';
import { ROOT } from './lib/loadData.ts';

const OUT = join(ROOT, 'docs/mockups/phase12a');

const THEMES = {
  dark: {
    bg: '#1b1512',
    tile: '#221b17',
    frame: '#4d3a18',
    ink: '#eee3c8',
    accent: '#d9b45a',
    label: '#cdb98f',
  },
  light: {
    bg: '#f3e7c9',
    tile: '#efe0bb',
    frame: '#b8964a',
    ink: '#2b1d10',
    accent: '#9a6b12',
    label: '#5a3a1e',
  },
} as const;

const svg = (id: string, px: number): string =>
  `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${GLYPHS[id] ?? ''}</svg>`;

const themeCss = (name: keyof typeof THEMES): string => {
  const t = THEMES[name];
  return `body.${name}{--bg:${t.bg};--tile:${t.tile};--frame:${t.frame};--ink:${t.ink};--icon-accent:${t.accent};--label:${t.label}}`;
};

function page(theme: keyof typeof THEMES, big = 0, only?: string): string {
  const groups = GLYPH_GROUPS.filter(([name]) => !only || name === only)
    .map(
      ([name, ids]) =>
        `<section><h2>${name} <small>${ids.length}</small></h2><div class="grid">${ids
          .map(
            (id) =>
              `<figure><div class="tile">${svg(id, big || 40)}</div>${big ? '' : `<div class="small">${svg(id, 16)}</div>`}<figcaption>${id}</figcaption></figure>`,
          )
          .join('')}</div></section>`,
    )
    .join('');
  const total = Object.keys(GLYPHS).length;
  const cell = big ? big + 40 : 112;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Anno Mundi icons</title><style>
  ${themeCss('dark')} ${themeCss('light')}
  body{margin:0;padding:24px 28px;background:var(--bg);color:var(--ink);font:13px Georgia,serif}
  h1{font-size:22px;margin:0 0 4px;color:var(--icon-accent);letter-spacing:.04em}
  p.lede{margin:0 0 14px;color:var(--label)}
  p.lede button{font:inherit;color:inherit;background:none;border:1px solid var(--frame);border-radius:4px;cursor:pointer}
  h2{font-size:15px;margin:18px 0 8px;color:var(--icon-accent);border-bottom:1px solid var(--frame);padding-bottom:4px}
  h2 small{color:var(--label);font-weight:normal}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,${cell}px);gap:10px 8px}
  figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px}
  .tile{width:${big ? big + 16 : 54}px;height:${big ? big + 16 : 54}px;display:grid;place-items:center;background:var(--tile);border:1px solid var(--frame);border-radius:5px;box-shadow:inset 0 0 0 2px var(--bg)}
  .small{height:16px}
  figcaption{font:11px ui-monospace,Menlo,monospace;color:var(--label);text-align:center;word-break:break-all}
</style></head><body class="${theme}">
<h1>Anno Mundi — icon set</h1>
<p class="lede">${total} original glyphs, drawn in code (packages/ui/src/icons/glyphs.ts). Main ink is currentColor; the second tone is --icon-accent. Each is shown at 40 px in a tile and at 16 px below it.
<button onclick="document.body.className=document.body.className==='dark'?'light':'dark'">Switch lacquer / vellum</button></p>
${groups}
</body></html>`;
}

mkdirSync(OUT, { recursive: true });
const htmlPath = join(OUT, 'icons.html');
writeFileSync(htmlPath, page('dark'));

const browser = await chromium.launch();
const ctx = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
for (const theme of ['dark', 'light'] as const) {
  await ctx.setContent(page(theme));
  const file = join(OUT, `icons_${theme}.png`);
  await ctx.screenshot({ path: file, fullPage: true });
  console.log(`wrote ${file}`);
}
const zi = process.argv.indexOf('--zoom');
if (zi > 0) {
  const dir = process.argv[zi + 1] ?? join(ROOT, 'tools/.cache/icons');
  mkdirSync(dir, { recursive: true });
  for (const [name] of GLYPH_GROUPS) {
    for (const theme of ['dark', 'light'] as const) {
      await ctx.setContent(page(theme, 72, name));
      const file = join(dir, `${name.replace(/\W+/g, '_')}_${theme}.png`);
      await ctx.screenshot({ path: file, fullPage: true });
    }
  }
  console.log(`zoom sheets in ${dir}`);
}
await browser.close();
console.log(`contact sheet: ${pathToFileURL(htmlPath).href}`);
