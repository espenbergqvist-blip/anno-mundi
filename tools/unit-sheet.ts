/**
 * npx tsx tools/unit-sheet.ts — contact sheets of the unit pictures (Phase 19, W13).
 *   --out <dir>     where to write (default docs/mockups/phase19)
 *   --only <text>   only units whose id, culture or tag contains one of these (comma-separated)
 *   --cards         the wide cards instead of the tiles
 *   --size <px>     size of a tile (default 96) or card (default 300)
 *   --real          tiles at 28 and 34 pixels, as in the game's windows
 *   --from/--count  a part of the list
 *   --name <file>   file name without ending
 * Prints how many designs differ when ids and colours are left out, and the sizes.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { designOf, unitCardSvg, unitTileSvg } from '../packages/ui/src/unitArt/index.ts';
import { lookProblems, type UnitLike } from '../packages/ui/src/unitArt/look.ts';

const arg = (n: string): string | undefined => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const flag = (n: string) => process.argv.includes(n);
const OUT = arg('--out') ?? join(import.meta.dirname, '../docs/mockups/phase19');
const cards = flag('--cards');
const real = flag('--real');
const size = Number(arg('--size') ?? (cards ? 300 : 96));
const dir = join(import.meta.dirname, '../data/units');
const all = readdirSync(dir)
  .filter((x) => x.endsWith('.json'))
  .sort()
  .flatMap((x) => JSON.parse(readFileSync(join(dir, x), 'utf8')) as UnitLike[]);

const problems = all.flatMap(lookProblems);
if (problems.length) console.log(problems.join('\n'));
const tiles = all.map((u) => unitTileSvg(u, 32));
const wide = all.map((u) => unitCardSvg(u, 240));
const stat = (xs: string[]) => {
  const n = xs.map((x) => x.length).sort((a, b) => a - b);
  return `distinct ${new Set(xs.map(designOf)).size} of ${xs.length}; characters: middle ${n[n.length >> 1]}, largest ${n[n.length - 1]}`;
};
console.log(`tiles: ${stat(tiles)}\ncards: ${stat(wide)}`);

const only = arg('--only')?.split(',');
const from = Number(arg('--from') ?? 0);
const list = all
  .filter(
    (u) => !only || only.some((o) => u.id.includes(o) || u.culture === o || u.tags.includes(o)),
  )
  .slice(from, from + Number(arg('--count') ?? 999));
if (!flag('--stat')) {
  const cell = (u: UnitLike): string =>
    cards
      ? `<figure>${unitCardSvg(u, size)}<figcaption>${u.id}</figcaption></figure>`
      : real
        ? `<figure>${unitTileSvg(u, 28)} ${unitTileSvg({ ...u, id: u.id }, 34)}</figure>`
        : `<figure>${unitTileSvg(u, size)}<figcaption>${u.id}</figcaption></figure>`;
  const w = cards ? size : real ? 70 : size;
  const cols = Number(arg('--cols') ?? (cards ? 4 : real ? 16 : 12));
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chromium' });
  const pg = await browser.newPage({
    viewport: { width: cols * (w + 8) + 24, height: 600 },
    deviceScaleFactor: real ? 2 : 1,
  });
  const file = join(mkdtempSync(join(tmpdir(), 'units-')), 'sheet.html');
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#221b17;color:#e8dcc0;font:9px/1.1 Arial}.g{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px}figure{margin:0;overflow:hidden}svg{${real ? '' : 'display:block'}}</style><div class="g">${list.map(cell).join('')}</div>`,
  );
  await pg.goto(`file://${file}`);
  const name = arg('--name') ?? (cards ? 'unit_cards' : real ? 'unit_tiles_real' : 'unit_tiles');
  await pg.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
  await browser.close();
  console.log(`${list.length} units → ${join(OUT, `${name}.png`)}`);
}
