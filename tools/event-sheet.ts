/**
 * npx tsx tools/event-sheet.ts — contact sheets of every event picture (Phase 13a).
 * Writes docs/mockups/phase13a/events_sheet_1.png and _2.png: all realm and world events,
 * each picture at card size (420 × 200) labelled with the event title, scene and setting.
 *   --out <dir>    write somewhere else (for review)
 *   --per <n>      pictures per sheet (default 42)
 *   --only <ids>   comma-separated event ids or scene names (review a few)
 */
import { chromium } from '@playwright/test';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  eventPictureSvg,
  type EventPicture,
} from '../packages/ui/src/illustrations/illustration.ts';

const ROOT = join(import.meta.dirname, '..');

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const OUT = arg('--out') ?? join(ROOT, 'docs/mockups/phase13a');
const PER = Number(arg('--per') ?? 42);
const only = arg('--only')?.split(',') ?? null;

interface EventRow {
  id: string;
  title: string;
}
const read = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8')) as unknown;
const titles = new Map<string, { title: string; kind: string }>();
for (const e of read('data/events/realm_events.json') as EventRow[])
  titles.set(e.id, { title: e.title, kind: 'realm' });
for (const e of read('data/events/world_events.json') as EventRow[])
  titles.set(e.id, { title: e.title, kind: 'world' });
let pics = read('data/presentation/event_pictures.json') as EventPicture[];
if (only) pics = pics.filter((p) => only.includes(p.event) || only.includes(p.scene));

function page(list: EventPicture[], n: number, total: number): string {
  const cells = list
    .map((p) => {
      const t = titles.get(p.event);
      const detail = [p.scene, p.setting, p.faith, p.ship, p.motif].filter(Boolean).join(' · ');
      return `<figure>${eventPictureSvg(p, 420, t?.title ?? p.event)}<figcaption><b>${t?.title ?? p.event}</b><small>${t?.kind ?? '?'} event · ${p.event} · ${detail}</small></figcaption></figure>`;
    })
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Event pictures ${n}</title>
<style>
body{margin:0;padding:20px;background:#17120e;color:#e8dcc0;font:12px/1.3 Georgia,serif;width:1340px}
h1{font-weight:normal;color:#d9b24a;margin:0 0 4px;font-size:20px}
p{margin:0 0 14px;color:#b8a882}
.grid{display:grid;grid-template-columns:repeat(3,420px);gap:14px 18px}
figure{margin:0}
figure svg{display:block}
figcaption{margin-top:4px}
b{display:block;font-size:13px;color:#f0e2bc}
small{color:#9a8a6a;font-size:10px}
</style></head><body><h1>Event pictures — sheet ${n} of ${total}</h1>
<p>Every realm event and world event, drawn in code in the manuscript style of the portraits (style A), at card size (420 × 200 px).</p>
<div class="grid">${cells}</div></body></html>`;
}

mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'event-sheet-'));
const sheets: EventPicture[][] = [];
for (let i = 0; i < pics.length; i += PER) sheets.push(pics.slice(i, i + PER));
const browser = await chromium.launch({ channel: 'chromium' });
const pg = await browser.newPage({ viewport: { width: 1380, height: 900 }, deviceScaleFactor: 1 });
for (let i = 0; i < sheets.length; i++) {
  const html = join(tmp, `events_sheet_${i + 1}.html`);
  writeFileSync(html, page(sheets[i]!, i + 1, sheets.length));
  await pg.goto(`file://${html}`);
  await pg.screenshot({ path: join(OUT, `events_sheet_${i + 1}.png`), fullPage: true });
}
await browser.close();
console.log(`Wrote ${sheets.length} event sheet(s), ${pics.length} pictures, to ${OUT}`);
