/**
 * npx tsx tools/portrait-sheet.ts — portrait style sample sheets for the owner (Phase 13a).
 * Writes docs/mockups/phase13a/portraits_{A,B,C}.html and renders each to PNG with
 * Playwright. Real characters come from data/characters/families_1000.json (their faction
 * gives culture and faith); a few generated characters cover regions with no named people
 * in the 1000 scenario. Display-only check of the portrait engine.
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  portraitSpec,
  portraitSvg,
  type PortraitInput,
  type PortraitStyle,
  type Rank,
} from '../packages/ui/src/portraits/portrait.ts';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'docs/mockups/phase13a');

function readArray(path: string): unknown[] {
  const j: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (Array.isArray(j)) return j;
  return (
    (Object.values(j as Record<string, unknown>).find(Array.isArray) as unknown[] | undefined) ?? []
  );
}

interface CharRow {
  id: string;
  name: string;
  faction: string;
  female: boolean;
  birthYear: number;
  traits?: { id: string }[];
}

const groupOf = new Map<string, string>();
for (const c of readArray(join(ROOT, 'data/cultures/regional.json')) as {
  id: string;
  group: string;
}[])
  groupOf.set(c.id, c.group);
const factions = new Map<string, { culture: string; religion: string; name: string }>();
for (const f of readdirSync(join(ROOT, 'data/factions')).sort())
  if (f.endsWith('.json'))
    for (const r of readArray(join(ROOT, 'data/factions', f)) as {
      id: string;
      culture: string;
      religion: string;
      name: string;
    }[])
      factions.set(r.id, r);
const chars = new Map<string, CharRow>();
for (const c of readArray(join(ROOT, 'data/characters/families_1000.json')) as CharRow[])
  chars.set(c.id, c);

interface Entry {
  input: PortraitInput;
  name: string;
  note: string;
}

function real(id: string, rank: Rank, year: number, note = ''): Entry {
  const c = chars.get(id);
  if (!c) throw new Error(`no character ${id}`);
  const f = factions.get(c.faction)!;
  const age = year - c.birthYear;
  return {
    input: {
      id,
      sex: c.female ? 'f' : 'm',
      age,
      cultureGroup: groupOf.get(f.culture) ?? f.culture,
      culture: f.culture,
      religion: f.religion,
      rank,
      year,
      traits: (c.traits ?? []).map((t) => t.id),
    },
    name: c.name,
    note: note || `${f.name} · ${rank} · age ${age} · ${year}`,
  };
}

function gen(
  id: string,
  label: string,
  sex: 'm' | 'f',
  age: number,
  culture: string,
  religion: string,
  rank: Rank,
  year: number,
): Entry {
  return {
    input: {
      id,
      sex,
      age,
      cultureGroup: groupOf.get(culture) ?? culture,
      culture,
      religion,
      rank,
      year,
    },
    name: label,
    note: `generated · ${rank} · age ${age} · ${year}`,
  };
}

const AGEING: Entry[] = [
  { ...real('basil_ii', 'heir', 978), note: 'age 20 · 978 · co-emperor' },
  { ...real('basil_ii', 'ruler', 1003), note: 'age 45 · 1003 · emperor' },
  { ...real('basil_ii', 'ruler', 1028), note: 'age 70 · 1028 · (as if he had lived)' },
];

const GRID: Entry[] = [
  real('robert_ii', 'ruler', 1000),
  real('bertha_of_burgundy', 'ruler', 1000),
  real('olof_skotkonung', 'ruler', 1000),
  real('vladimir_i', 'ruler', 1000),
  real('al_hakim', 'ruler', 1015),
  real('sitt_al_mulk', 'noble', 1010),
  real('al_mansur', 'general', 1000),
  gen('gen_persian_agent_1', 'Persian agent', 'm', 38, 'persian', 'shia_islam', 'agent', 1000),
  real('liao_xiao_chuo', 'ruler', 1000),
  real('makuria_raphael', 'ruler', 1000),
  gen('gen_mande_ruler_1', 'Mande ruler', 'm', 50, 'mande', 'sunni_islam', 'ruler', 1330),
  gen(
    'gen_swahili_noble_1',
    'Swahili noblewoman',
    'f',
    34,
    'swahili',
    'sunni_islam',
    'noble',
    1330,
  ),
  real('chola_rajaraja', 'ruler', 1000),
  real('song_zhenzong', 'ruler', 1000),
  real('japan_michinaga', 'noble', 1000),
  real('khmer_jayavarman_v', 'ruler', 1000),
  gen(
    'gen_mexica_ruler_1',
    'Mexica ruler',
    'm',
    40,
    'central_mexican',
    'mesoamerican_religion',
    'ruler',
    1450,
  ),
  gen('gen_inca_noble_1', 'Andean noblewoman', 'f', 30, 'andes', 'andean_religion', 'noble', 1460),
  gen(
    'gen_polynesian_ruler_1',
    'Polynesian chief',
    'm',
    46,
    'polynesian',
    'polynesian_oceanic',
    'ruler',
    1300,
  ),
];

const STYLE_NAME: Record<PortraitStyle, string> = {
  A: 'A · Manuscript miniature (recommended)',
  B: 'B · Painterly bust',
  C: 'C · Silhouette medallion',
};
const STYLE_NOTE: Record<PortraitStyle, string> = {
  A: 'Flat colours and fine ink outlines, like figures in an illuminated book. The ground follows each region’s own painting tradition.',
  B: 'Soft shading and a muted palette, closer to an oil portrait, in a gilt frame.',
  C: 'A profile in one dark colour on a cream roundel; only dress, headwear and hair carry identity.',
};

function groupLabel(g: string): string {
  return g.replace(/_/g, ' ');
}

function cell(e: Entry, style: PortraitStyle, size: number): string {
  const spec = portraitSpec(e.input);
  return `<figure><div class="pic">${portraitSvg(spec, style, size)}</div><figcaption><b>${e.name}</b><span>${groupLabel(spec.group)} · ${spec.culture.replace(/_/g, ' ')}</span><span>${e.note}</span></figcaption></figure>`;
}

function sheet(style: PortraitStyle): string {
  const fonts = '../../../packages/app/src/fonts';
  return `<!doctype html><html><head><meta charset="utf-8"><title>Portraits ${style}</title>
<style>
@font-face{font-family:'Cinzel Decorative';src:url('${fonts}/CinzelDecorative-Bold.ttf');font-weight:700}
@font-face{font-family:'Alegreya';src:url('${fonts}/Alegreya.ttf');font-weight:400 900}
body{margin:0;padding:22px 26px;background:linear-gradient(#221b17,#17120f);color:#eee3c8;font:13px/1.3 Alegreya,Georgia,serif;width:1348px}
h1{font-family:'Cinzel Decorative',Georgia,serif;color:#e3c35a;margin:0 0 4px;font-size:24px}
p.lead{margin:0 0 14px;color:#cdb98f;font-size:14px}
.panel{border:1px solid #b8913d;box-shadow:inset 0 0 0 3px #1b1512,inset 0 0 0 4px #4d3a18,0 14px 34px rgba(0,0,0,.6);border-radius:6px;padding:14px 16px;margin-bottom:16px;background:#1b1512}
h2{font-family:'Cinzel Decorative',Georgia,serif;color:#d9b45a;font-size:15px;margin:0 0 10px}
.ageing{display:flex;gap:26px;align-items:flex-end}
.ageing .arrow{color:#d9b45a;font-size:28px;align-self:center}
.grid{display:grid;grid-template-columns:repeat(7,1fr);gap:12px 10px}
figure{margin:0;text-align:center}
.pic{display:inline-block;line-height:0;${style === 'C' ? '' : 'box-shadow:0 4px 12px rgba(0,0,0,.55);'}}
figcaption{margin-top:5px;font-size:12px}
figcaption b{display:block;color:#eee3c8;font-size:13px}
figcaption span{display:block;color:#a8946c;font-size:11px}
.small{display:flex;gap:14px;align-items:flex-end;margin-left:auto}
.small figure figcaption{font-size:10px}
</style></head><body>
<h1>Portraits — style ${STYLE_NAME[style]}</h1>
<p class="lead">${STYLE_NOTE[style]} Every face is drawn in code from the character’s id: the same character always gets the same face, and it ages over the decades.</p>
<div class="panel"><h2>One character across a lifetime — Basil II</h2><div class="ageing">
${AGEING.map((e, i) => (i ? '<div class="arrow">→</div>' : '') + cell(e, style, 150)).join('')}
<div class="small">${[AGEING[1]!].map((e) => `<figure><div class="pic">${portraitSvg(portraitSpec(e.input), style, 64)}</div><figcaption>64 px</figcaption></figure><figure><div class="pic">${portraitSvg(portraitSpec(e.input), style, 40)}</div><figcaption>40 px</figcaption></figure>`).join('')}</div>
</div></div>
<div class="panel"><h2>Across the world</h2><div class="grid">
${GRID.map((e) => cell(e, style, 150)).join('\n')}
</div></div>
</body></html>`;
}

mkdirSync(OUT, { recursive: true });
const styles: PortraitStyle[] = ['A', 'B', 'C'];
for (const s of styles) writeFileSync(join(OUT, `portraits_${s}.html`), sheet(s));

if (!process.argv.includes('--no-png')) {
  const browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
    deviceScaleFactor: 1,
  });
  for (const s of styles) {
    await page.goto(`file://${join(OUT, `portraits_${s}.html`)}`);
    await page.waitForTimeout(150);
    await page.screenshot({ path: join(OUT, `portraits_${s}.png`), fullPage: true });
  }
  await browser.close();
}
console.log(`Wrote portrait sheets to ${OUT}`);
