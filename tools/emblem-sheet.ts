/**
 * npx tsx tools/emblem-sheet.ts — contact sheets of every realm's emblem.
 * Writes docs/mockups/phase12a/emblems_<year>.html for 1000 and 1200 (plus
 * 1450 as HTML only) and renders the first two to PNG with Playwright.
 * Display-only check of the emblem engine; reads the faction and culture data.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMBLEM_GROUP_REGION, emblemSpec, emblemSvg } from '../packages/ui/src/emblems/emblem.ts';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'docs/mockups/phase12a');

interface FactionRow {
  id: string;
  name: string;
  culture: string;
  religion: string;
  color: string;
  tier: string;
}

function readArray(path: string): unknown[] {
  const j: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (Array.isArray(j)) return j;
  const inner = Object.values(j as Record<string, unknown>).find(Array.isArray);
  return (inner as unknown[] | undefined) ?? [];
}

export function loadEmblemRows(): Array<
  FactionRow & { group: string | null; region: string | null }
> {
  const groups = new Map<string, string>();
  for (const c of readArray(join(ROOT, 'data/cultures/regional.json')) as Array<{
    id: string;
    group: string;
  }>) {
    groups.set(c.id, c.group);
  }
  const rows: Array<FactionRow & { group: string | null; region: string | null }> = [];
  const dir = join(ROOT, 'data/factions');
  for (const f of readdirSync(dir).sort()) {
    if (!f.endsWith('.json')) continue;
    for (const raw of readArray(join(dir, f)) as FactionRow[]) {
      const group =
        groups.get(raw.culture) ?? (EMBLEM_GROUP_REGION[raw.culture] ? raw.culture : null);
      rows.push({ ...raw, group, region: group ? (EMBLEM_GROUP_REGION[group] ?? null) : null });
    }
  }
  return rows;
}

const REGION_ORDER = [
  'latin_europe',
  'eastern_europe',
  'byzantine',
  'islamic_west',
  'islamic_east',
  'steppe',
  'sub_saharan_africa',
  'south_asia',
  'southeast_asia',
  'east_asia',
  'americas',
];

function sheet(year: number): string {
  const rows = loadEmblemRows().sort((a, b) => {
    const ra = REGION_ORDER.indexOf(a.region ?? '');
    const rb = REGION_ORDER.indexOf(b.region ?? '');
    return ra - rb || a.name.localeCompare(b.name);
  });
  const cells = rows
    .map((r) => {
      const spec = emblemSpec({
        id: r.id,
        color: r.color,
        cultureGroup: r.group,
        region: r.region,
        religion: r.religion,
        year,
        culture: r.culture,
      });
      return `<figure title="${spec.label.replace(/"/g, '&quot;')}">
  <div class="big">${emblemSvg(spec, 72)}</div>
  <div class="small">${emblemSvg(spec, 24)}</div>
  <figcaption>${r.name}<small>${spec.system} · ${r.region ?? '?'}</small></figcaption>
</figure>`;
    })
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Emblems ${year}</title>
<style>
body{margin:0;padding:20px;background:#17120e;color:#e8dcc0;font:12px/1.3 Georgia,serif}
h1{font-weight:normal;color:#d9b24a;margin:0 0 14px;font-size:20px}
.grid{display:grid;grid-template-columns:repeat(12,1fr);gap:8px}
figure{margin:0;padding:6px 4px;background:#221b15;border:1px solid #4a3a22;border-radius:4px;text-align:center;position:relative}
.small{position:absolute;top:4px;right:4px}
figcaption{font-size:10.5px;margin-top:2px;min-height:26px}
small{display:block;color:#9a8a6a;font-size:9px}
</style></head><body><h1>Realm emblems, year ${year} (72 px, with the 24 px version top right)</h1>
<div class="grid">${cells}</div></body></html>`;
}

mkdirSync(OUT, { recursive: true });
const years = [1000, 1200, 1450];
for (const y of years) writeFileSync(join(OUT, `emblems_${y}.html`), sheet(y));

if (!process.argv.includes('--no-png')) {
  const browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage({
    viewport: { width: 1500, height: 900 },
    deviceScaleFactor: 1,
  });
  for (const y of [1000, 1200]) {
    await page.goto(`file://${join(OUT, `emblems_${y}.html`)}`);
    await page.screenshot({ path: join(OUT, `emblems_${y}.png`), fullPage: true });
  }
  await browser.close();
}
console.log(`Wrote emblem sheets to ${OUT}`);
