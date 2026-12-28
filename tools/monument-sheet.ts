/**
 * npx tsx tools/monument-sheet.ts — contact sheets of the monument cards (Phase 19).
 *   --out <dir>   where to write (default docs/mockups/phase19)
 *   --only <ids>  comma-separated monument ids
 *   --states      each card as a plan, under way, finished and damaged
 *   --cols <n>    cards per row (default 3)
 */
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MONUMENT_ART } from '../packages/ui/src/monuments/art.ts';
import {
  monumentCardSvg,
  registerMonumentArt,
  type CardState,
  type MonumentRank,
} from '../packages/ui/src/monuments/card.ts';

const arg = (n: string): string | undefined => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const OUT = arg('--out') ?? join(import.meta.dirname, '../docs/mockups/phase19');
const only = arg('--only')?.split(',');
const states = process.argv.includes('--states');
const cols = states ? 6 : Number(arg('--cols') ?? 3);
const RANK = new Map<string, MonumentRank>();
const dir = join(import.meta.dirname, '../data/monuments');
for (const f of readdirSync(dir))
  for (const m of JSON.parse(readFileSync(join(dir, f), 'utf8')) as {
    id: string;
    rank: MonumentRank;
  }[])
    RANK.set(m.id, m.rank);
registerMonumentArt(MONUMENT_ART);
const ids = Object.keys(MONUMENT_ART).filter((x) => !only || only.includes(x));
const STATES: CardState[] = [
  { stage: 0 },
  { stage: 1 },
  { stage: 2 },
  { stage: 3 },
  { stage: 3, damaged: true },
  { stage: 1, old: true, busy: true },
];
const w = states ? 320 : 440;
const cells = ids.flatMap((id) => {
  const rank = RANK.get(id)!;
  return (states ? STATES : [STATES[3]!]).map(
    (s) => `<figure>${monumentCardSvg(id, rank, s, w)}<figcaption>${id}</figcaption></figure>`,
  );
});
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium' });
const pg = await browser.newPage({
  viewport: { width: cols * (w + 14) + 30, height: 800 },
  deviceScaleFactor: 1.4,
});
const file = join(mkdtempSync(join(tmpdir(), 'monuments-')), 'sheet.html');
writeFileSync(
  file,
  `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:15px;background:#17120e;color:#e8dcc0;font:13px Georgia,serif}.g{display:grid;grid-template-columns:repeat(${cols},${w}px);gap:14px}figure{margin:0}svg{display:block}</style><div class="g">${cells.join('')}</div>`,
);
await pg.goto(`file://${file}`);
await pg.screenshot({ path: join(OUT, states ? 'card_states.png' : 'cards.png'), fullPage: true });
await browser.close();
console.log(`${ids.length} monuments → ${OUT}`);
