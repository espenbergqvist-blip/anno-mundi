/**
 * Phase 13b: the Chronicle as a self-contained printable web page. Styles are inline, portraits
 * are data URLs, fonts fall back to the reader's serif; print rules start each reign on a new page
 * so the browser's "Save as PDF" gives a clean book.
 */
import {
  buildChronicle,
  namer,
  type ChronicleChapter,
  type ChronicleView,
} from './chronicleText.ts';
import { t } from './i18n.ts';

/** Escapes text for HTML. */
export function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CSS = `
@page { size: A4; margin: 20mm 18mm; }
* { box-sizing: border-box; }
html { background: #e9dfc6; }
body { margin: 0 auto; max-width: 46em; padding: 3em 3.5em; background: #f8f1df; color: #2b1d10;
  font-family: 'Alegreya', 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif;
  font-size: 17px; line-height: 1.6; box-shadow: 0 0 24px rgba(60, 40, 10, 0.25); }
h1, h2, h3 { font-family: 'Cinzel Decorative', 'Cinzel', 'Trajan Pro', Georgia, serif; font-weight: 700;
  color: #7a1f14; letter-spacing: 0.02em; }
h1 { text-align: center; font-size: 2.1em; margin: 0.2em 0 0.1em; }
.sub { text-align: center; font-style: italic; color: #5a3a1e; margin: 0 0 2em; }
.toc { border-top: 1px solid #b89a5a; border-bottom: 1px solid #b89a5a; padding: 0.6em 0; margin: 0 0 2em; }
.toc h2 { font-size: 1.05em; margin: 0 0 0.3em; text-align: center; }
.toc ol { margin: 0; padding-left: 1.4em; columns: 2; }
.chapter { margin-top: 2.6em; }
.chapter + .chapter { border-top: 1px solid #c8ad6e; padding-top: 2em; }
.head { display: flex; align-items: center; gap: 1em; margin-bottom: 0.8em; }
.head img { width: 84px; height: 105px; border: 2px solid #8b6b26; border-radius: 3px; }
.head h2 { margin: 0; font-size: 1.5em; }
.head .years { color: #5a3a1e; font-style: italic; }
p { margin: 0 0 0.8em; text-align: justify; hyphens: auto; }
p.first::first-letter { float: left; font-family: 'Cinzel Decorative', Georgia, serif; font-size: 3.3em;
  line-height: 0.85; padding: 0.06em 0.12em 0 0; color: #7a1f14; }
.year { font-variant: small-caps; color: #7a1f14; font-weight: 700; margin-right: 0.35em; }
.obit { margin: 1.6em 0 0.4em; padding: 1em 1.2em; border: 1px double #8b6b26; border-width: 3px;
  background: #f2e7cc; break-inside: avoid; page-break-inside: avoid; }
.obit h3 { margin: 0 0 0.4em; font-size: 1.1em; text-align: center; }
.obit .who { display: flex; gap: 1em; align-items: center; margin-bottom: 0.5em; }
.obit img { width: 64px; height: 80px; border: 1px solid #8b6b26; filter: sepia(0.35); }
.obit .name { font-weight: 700; font-size: 1.1em; }
.obit p { margin: 0 0 0.35em; text-align: left; }
.foot { margin-top: 3em; text-align: center; font-style: italic; color: #5a3a1e; font-size: 0.9em; }
@media print {
  html, body { background: #fff; }
  body { box-shadow: none; max-width: none; padding: 0; font-size: 12pt; }
  .chapter { break-before: page; page-break-before: always; border-top: none !important; padding-top: 0 !important; margin-top: 0; }
  .toc { break-after: page; }
  .obit { background: #fff; }
  a { color: inherit; text-decoration: none; }
}
`;

/** The page's HTML. `portrait(id, age)` gives a data URL (or null) for a ruler. */
export function chronicleHtml(
  v: ChronicleView,
  portrait: (personId: string, atYear: number | null) => string | null,
  chapters: readonly ChronicleChapter[] = buildChronicle(v),
): string {
  const realm = v.realms[v.realm] ?? v.realm;
  const title = t('chronicle.of', { realm: namer(v).realm(v.realm) });
  const img = (id: string | null, year: number | null, alt: string) => {
    const url = id ? portrait(id, year) : null;
    return url ? `<img src="${esc(url)}" alt="${esc(alt)}">` : '';
  };
  const parts: string[] = [];
  parts.push(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">`);
  parts.push(`<meta name="viewport" content="width=device-width, initial-scale=1">`);
  parts.push(`<title>${esc(title)}</title><style>${CSS}</style></head><body>`);
  parts.push(`<h1>${esc(title)}</h1><p class="sub">${esc(t('chronicle.sub'))}</p>`);
  if (chapters.length > 1) {
    parts.push(`<nav class="toc"><h2>${esc(t('chronicle.contents'))}</h2><ol>`);
    chapters.forEach((c, i) =>
      parts.push(`<li><a href="#reign-${i}">${esc(c.title)}</a> <i>${esc(c.years)}</i></li>`),
    );
    parts.push(`</ol></nav>`);
  }
  chapters.forEach((c, i) => {
    const startYear = v.entries.find((e) => e.kind === 'reign' && e.character === c.ruler)?.year;
    parts.push(`<section class="chapter" id="reign-${i}"><div class="head">`);
    parts.push(img(c.ruler, startYear ?? null, c.title));
    parts.push(`<div><h2>${esc(c.title)}</h2><div class="years">${esc(c.years)}</div></div></div>`);
    let first = true;
    if (c.opening) {
      parts.push(`<p class="first">${esc(c.opening)}</p>`);
      first = false;
    }
    for (const y of c.annal) {
      parts.push(
        `<p${first ? ' class="first"' : ''}>${first ? '' : `<span class="year">${y.year}</span>`}${esc(y.sentences.join(' '))}</p>`,
      );
      first = false;
    }
    const o = c.obituary;
    if (o) {
      parts.push(`<div class="obit"><h3>${esc(t('chronicle.obituary'))}</h3><div class="who">`);
      parts.push(img(c.ruler, o.person?.deathYear ?? null, o.name));
      parts.push(
        `<div><div class="name">${esc(o.name)}</div><div>${esc(o.life)}</div><div>${esc(o.reign)}</div></div></div>`,
      );
      for (const line of [o.death, o.traits, ...o.deeds, o.succession])
        if (line) parts.push(`<p>${esc(line)}</p>`);
      parts.push(`</div>`);
    }
    parts.push(`</section>`);
  });
  parts.push(
    `<p class="foot">${esc(t('chronicle.writtenTo', { year: v.year }))} ${esc(realm)}</p>`,
  );
  parts.push(`</body></html>`);
  return parts.join('\n');
}
