/**
 * npx tsx tools/building-sheet.ts — contact sheets of the building pictures (Phase 19, W13).
 *   --out <dir>       where to write (default docs/mockups/phase19)
 *   --file <name>     file name without ending (default buildings)
 *   --only <a,b>      buildings whose id contains one of these words
 *   --setting <a,b>   art settings of the owning town (default latin; "all" for every one)
 *   --kind <k>        tiles, cards or real (tiles at 28, 34 and 68 pixels; default tiles)
 *   --top             only the highest level of each building
 *   --cols <n>        pictures per row
 *   --count           print how many designs are distinct, without drawing a sheet
 */
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildingCardSvg,
  buildingTileSvg,
  type BuildingArtInput,
} from '../packages/ui/src/buildingArt/index.ts';
import { ART_SETTINGS, type ArtSetting } from '../packages/ui/src/illustrations/settings.ts';

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const OUT = arg('--out') ?? join(import.meta.dirname, '../docs/mockups/phase19');
const only = arg('--only')?.split(',');
const kind = arg('--kind') ?? 'tiles';
const topOnly = process.argv.includes('--top');
const wanted = arg('--setting') ?? 'latin';
const settings = (wanted === 'all' ? [...ART_SETTINGS] : wanted.split(',')) as ArtSetting[];

const dir = join(import.meta.dirname, '../data/buildings');
const all: Omit<BuildingArtInput, 'setting'>[] = [];
for (const f of readdirSync(dir).sort())
  for (const b of JSON.parse(readFileSync(join(dir, f), 'utf8')) as {
    id: string;
    category: string;
    levels: { level: number; name: string }[];
  }[])
    for (const l of topOnly ? b.levels.slice(-1) : b.levels)
      all.push({ id: b.id, name: l.name, category: b.category, level: l.level });
const chosen = all.filter((b) => !only || only.some((x) => b.id.includes(x)));

const plain = (svg: string): string =>
  svg
    .replace(/(id|href|clip-path)="[^"]*"/g, '')
    .replace(/url\([^)]*\)|#[0-9a-f]{3,8}\b/gi, '')
    .replace(/<defs>.*?<\/defs>/g, '');
for (const setting of settings) {
  const tiles = chosen.map((b) => buildingTileSvg({ ...b, setting }));
  const cards = chosen.map((b) => buildingCardSvg({ ...b, setting }));
  const first = new Set(chosen.map((b, i) => (b.level === 1 ? plain(tiles[i]!) : '')));
  first.delete('');
  console.log(
    `${setting}: ${chosen.length} pictures, ${new Set(tiles.map(plain)).size} distinct tiles, ${first.size} distinct first levels; largest tile ${Math.max(...tiles.map((t) => t.length))} B, largest card ${Math.max(...cards.map((t) => t.length))} B`,
  );
}

if (!process.argv.includes('--count')) {
  const card = kind === 'cards';
  const cols = Number(arg('--cols') ?? (card ? 4 : 10));
  const w = card ? 300 : kind === 'real' ? 146 : 96;
  const cells = chosen.flatMap((b) =>
    settings.map((setting) => {
      const x = { ...b, setting };
      const svg = card
        ? buildingCardSvg(x, w)
        : kind === 'real'
          ? [28, 34, 68].map((s) => buildingTileSvg(x, s)).join(' ')
          : buildingTileSvg(x, w);
      const more = settings.length > 1 ? ` · ${setting}` : '';
      return `<figure>${svg}<figcaption>${b.id} ${b.level}${more}</figcaption></figure>`;
    }),
  );
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage({
    viewport: { width: cols * (w + 10) + 30, height: 600 },
    deviceScaleFactor: kind === 'real' ? 1 : 1.4,
  });
  const file = join(mkdtempSync(join(tmpdir(), 'buildings-')), 'sheet.html');
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#efe4cc;color:#2a1a0f;font:9px Georgia,serif}.g{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:10px}figure{margin:0;overflow-wrap:anywhere}</style><div class="g">${cells.join('')}</div>`,
  );
  await page.goto(`file://${file}`);
  const path = join(OUT, `${arg('--file') ?? 'buildings'}.png`);
  await page.screenshot({ path, fullPage: true });
  await browser.close();
  console.log(`${cells.length} pictures → ${path}`);
}
