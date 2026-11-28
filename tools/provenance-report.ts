/** npm run provenance-report — counts provenance statuses and lists every [U] item. */
import { loadData } from './lib/loadData.ts';

const data = loadData();
const counts: Record<string, number> = { documented: 0, estimated: 0, invented: 0 };
const uncertain: string[] = [];
const visit = (where: string, p: { status: string; note: string }) => {
  counts[p.status] = (counts[p.status] ?? 0) + 1;
  if (p.note.includes('[U]')) uncertain.push(`${where}: ${p.note}`);
};
for (const s of data.settlements) {
  visit(`settlement ${s.id}`, s.provenance);
  for (const [field, p] of Object.entries(s.fieldProvenance))
    visit(`settlement ${s.id}.${field}`, p);
}
for (const f of data.factions) visit(`faction ${f.id}`, f.provenance);

console.log('Provenance counts');
for (const [k, v] of Object.entries(counts)) console.log(`  ${k.padEnd(11)} ${v}`);
console.log(`\n[U] items (${uncertain.length}) — each needs an entry in docs/HISTORY_NOTES.md`);
for (const u of uncertain) console.log(`  - ${u}`);
