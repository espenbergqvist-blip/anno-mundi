/**
 * npx tsx tools/portrait-sheet.ts — the portrait sheet (Phase 13a, manuscript style chosen by
 * the owner). Writes docs/mockups/phase13a/portraits_final.html and renders it to PNG with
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
  type Rank,
} from '../packages/ui/src/portraits/portrait.ts';

const ROOT = join(import.meta.dirname, '..');
const OUT = process.argv[2] ?? join(ROOT, 'docs/mockups/phase13a');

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
  traits: string[] = [],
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
      traits,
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
  real('otto_iii', 'ruler', 1000),
  real('aethelred_ii', 'ruler', 1000),
  real('olof_skotkonung', 'ruler', 1000),
  real('sweyn_forkbeard', 'ruler', 1000),
  real('vladimir_i', 'ruler', 1000),
  real('stephen_i', 'ruler', 1000),
  real('zoe_porphyrogenita', 'noble', 1000),
  real('gagik_i', 'ruler', 1000),
  real('al_hakim', 'ruler', 1015),
  real('sitt_al_mulk', 'noble', 1010),
  real('al_mansur', 'general', 1000),
  real('ghaz_mahmud', 'ruler', 1000),
  real('liao_xiao_chuo', 'ruler', 1000),
  real('makuria_raphael', 'ruler', 1000),
  gen('gen_mande_ruler_1', 'Mande ruler', 'm', 50, 'mande', 'sunni_islam', 'ruler', 1330),
  gen(
    'gen_yoruba_noble_1',
    'Yoruba noblewoman',
    'f',
    38,
    'yoruba',
    'west_african_traditional',
    'noble',
    1300,
  ),
  gen('gen_swahili_agent_1', 'Swahili envoy', 'm', 41, 'swahili', 'sunni_islam', 'agent', 1330, [
    'eloquent',
  ]),
  real('chola_rajaraja', 'ruler', 1000),
  real('chola_kundavai', 'noble', 1000),
  real('song_zhenzong', 'ruler', 1000),
  gen(
    'gen_ming_official_1',
    'Ming official',
    'm',
    52,
    'chinese',
    'chinese_religion',
    'noble',
    1420,
    ['learned'],
  ),
  real('japan_michinaga', 'noble', 1000),
  real('japan_shoshi', 'noble', 1008),
  real('goryeo_cheonchu', 'ruler', 1000),
  real('khmer_jayavarman_v', 'ruler', 1000),
  real('dcv_le_hoan', 'ruler', 1000),
  gen(
    'gen_mexica_general_1',
    'Mexica commander',
    'm',
    36,
    'central_mexican',
    'mesoamerican_religion',
    'general',
    1450,
    ['scarred'],
  ),
  gen('gen_inca_ruler_1', 'Inca ruler', 'm', 55, 'andes', 'andean_religion', 'ruler', 1460),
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
  gen('gen_latin_knight_1', 'Knight', 'm', 33, 'english', 'latin_christianity', 'general', 1340, [
    'veteran',
  ]),
  gen('gen_latin_lady_1', 'Noblewoman', 'f', 64, 'italian', 'latin_christianity', 'noble', 1420, [
    'frail',
  ]),
  gen(
    'gen_steppe_noble_1',
    'Steppe noble',
    'm',
    29,
    'turkic_steppe',
    'tengri_steppe',
    'noble',
    1100,
    ['fond_of_wine'],
  ),
  gen(
    'gen_north_am_ruler_1',
    'Mississippian chief',
    'm',
    58,
    'north_american',
    'north_american_traditions',
    'ruler',
    1150,
    ['glutton'],
  ),
];

function groupLabel(g: string): string {
  return g.replace(/_/g, ' ');
}

function cell(e: Entry, size: number): string {
  const spec = portraitSpec(e.input);
  return `<figure><div class="pic">${portraitSvg(spec, size)}</div><figcaption><b>${e.name}</b><span>${groupLabel(spec.group)} · ${spec.culture.replace(/_/g, ' ')}</span><span>${e.note}</span></figcaption></figure>`;
}

function sheet(): string {
  const fonts = '../../../packages/app/src/fonts';
  return `<!doctype html><html><head><meta charset="utf-8"><title>Portraits</title>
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
.pic{display:inline-block;line-height:0;box-shadow:0 4px 12px rgba(0,0,0,.55);}
figcaption{margin-top:5px;font-size:12px}
figcaption b{display:block;color:#eee3c8;font-size:13px}
figcaption span{display:block;color:#a8946c;font-size:11px}
.small{display:flex;gap:14px;align-items:flex-end;margin-left:auto}
.small figure figcaption{font-size:10px}
</style></head><body>
<h1>Portraits — manuscript miniature</h1>
<p class="lead">Flat colours and fine ink outlines, like figures in an illuminated book; the ground follows each region’s own painting tradition. Every face is drawn in code from the character’s id: the same character always gets the same face, and it ages over the decades.</p>
<div class="panel"><h2>One character across a lifetime — Basil II</h2><div class="ageing">
${AGEING.map((e, i) => (i ? '<div class="arrow">→</div>' : '') + cell(e, 150)).join('')}
<div class="small">${[AGEING[1]!].map((e) => `<figure><div class="pic">${portraitSvg(portraitSpec(e.input), 64)}</div><figcaption>64 px</figcaption></figure><figure><div class="pic">${portraitSvg(portraitSpec(e.input), 48, 'head')}</div><figcaption>48 px head</figcaption></figure><figure><div class="pic">${portraitSvg(portraitSpec(e.input), 28, 'head')}</div><figcaption>28 px</figcaption></figure>`).join('')}</div>
</div></div>
<div class="panel"><h2>Across the world</h2><div class="grid">
${GRID.map((e) => cell(e, 150)).join('\n')}
</div></div>
</body></html>`;
}

mkdirSync(OUT, { recursive: true });
const html = join(OUT, 'portraits_final.html');
writeFileSync(html, sheet());

if (!process.argv.includes('--no-png')) {
  const browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
    deviceScaleFactor: 1,
  });
  await page.goto(`file://${html}`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(OUT, 'portraits_final.png'), fullPage: true });
  await browser.close();
}
console.log(`Wrote the portrait sheet to ${OUT}`);
