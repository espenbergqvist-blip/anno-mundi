import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { loadBakedMap } from './bakedMap.ts';
import { DATA, DataError, ROOT, loadData, type GameData } from './loadData.ts';
import { runMapChecks } from './mapChecks.ts';

/** CLAUDE.md respectful-representation rule; attributed quotations go in locale text marked «quote». */
export const BANNED_TERMS = [
  'savage',
  'primitive',
  'barbarian',
  'pagan',
  'tribe',
  'tribal',
  'heathen',
  'uncivilised',
  'uncivilized',
];

export function bannedTermHits(text: string): string[] {
  const unquoted = text.replace(/«quote»[\s\S]*?«\/quote»/g, '');
  return BANNED_TERMS.filter((t) => new RegExp(`\\b${t}s?\\b`, 'i').test(unquoted));
}

export function crossReferenceProblems(data: GameData): string[] {
  const problems: string[] = [];
  const dupes = (ids: string[], kind: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) problems.push(`duplicate ${kind} id "${id}"`);
      seen.add(id);
    }
  };
  dupes(
    data.settlements.map((s) => s.id),
    'settlement',
  );
  dupes(
    data.factions.map((f) => f.id),
    'faction',
  );
  dupes(
    data.sources.map((s) => s.id),
    'source',
  );
  const factionIds = new Set(data.factions.map((f) => f.id));
  const sourceIds = new Set(data.sources.map((s) => s.id));
  const byId = new Map(data.settlements.map((s) => [s.id, s]));
  for (const s of data.settlements) {
    if (s.owner1000 !== 'independent' && !factionIds.has(s.owner1000)) {
      problems.push(`${s.file}: ${s.id} owner "${s.owner1000}" is not a faction`);
    }
    if (s.owner1000 !== 'independent' && s.localPolityName !== null) {
      problems.push(`${s.file}: ${s.id} has a localPolityName but is not independent`);
    }
    const provs = [s.provenance, ...Object.values(s.fieldProvenance)];
    for (const p of provs) {
      for (const src of p.sourceIds)
        if (!sourceIds.has(src)) problems.push(`${s.id}: unknown source "${src}"`);
    }
  }
  for (const f of data.factions) {
    const cap = byId.get(f.capital);
    if (!cap) problems.push(`faction ${f.id}: capital "${f.capital}" is not a settlement`);
    else if (cap.owner1000 !== f.id)
      problems.push(`faction ${f.id}: capital ${f.capital} is owned by ${cap.owner1000}`);
    if (!data.settlements.some((s) => s.owner1000 === f.id))
      problems.push(`faction ${f.id} owns no settlement`);
  }
  return problems;
}

function allTextFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return allTextFiles(p);
    return p.endsWith('.json') && !p.endsWith('bake_report.json') ? [p] : [];
  });
}

export interface ValidationResult {
  problems: string[];
  summary: string[];
}

export function validateAll(): ValidationResult {
  const problems: string[] = [];
  const summary: string[] = [];
  let data: GameData;
  try {
    data = loadData();
  } catch (e) {
    if (e instanceof DataError) return { problems: [e.message], summary };
    throw e;
  }
  summary.push(
    `${data.settlements.length} settlements, ${data.factions.length} factions, ${Object.keys(data.balance).length} balance entries, ${data.sources.length} sources`,
  );
  problems.push(...crossReferenceProblems(data));

  for (const file of [...allTextFiles(DATA), join(ROOT, 'locales', 'en.json')]) {
    const hits = bannedTermHits(readFileSync(file, 'utf8'));
    if (hits.length)
      problems.push(
        `${relative(ROOT, file)}: banned term(s) ${hits.join(', ')} (CLAUDE.md rule 12)`,
      );
  }
  try {
    JSON.parse(readFileSync(join(ROOT, 'locales', 'en.json'), 'utf8'));
  } catch {
    problems.push('locales/en.json is not valid JSON');
  }

  try {
    const { layers, meta } = loadBakedMap();
    const { checks } = runMapChecks(layers, meta, data);
    for (const c of checks) {
      if (!c.pass) problems.push(`map check ${c.id}: ${c.detail}`);
    }
    summary.push(`map checks: ${checks.filter((c) => c.pass).length}/${checks.length} pass`);
  } catch (e) {
    problems.push(e instanceof Error ? e.message : String(e));
  }
  return { problems, summary };
}
