/**
 * Phase 12a (brief v3 Pillar C.1): the bundled typefaces cover every character in the game's data,
 * so no name with diacritics falls back to another font. Reads each font's character map (cmap)
 * directly from the TrueType file.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../', import.meta.url).pathname;

/** Code points a TrueType font maps (cmap formats 4 and 12). */
function codePoints(file: string): Set<number> {
  const b = readFileSync(file);
  const u16 = (o: number) => b.readUInt16BE(o);
  const u32 = (o: number) => b.readUInt32BE(o);
  const tables = u16(4);
  let cmap = -1;
  for (let i = 0; i < tables; i++) {
    const rec = 12 + i * 16;
    if (b.toString('latin1', rec, rec + 4) === 'cmap') cmap = u32(rec + 8);
  }
  if (cmap < 0) throw new Error(`${file}: no cmap`);
  const out = new Set<number>();
  const n = u16(cmap + 2);
  for (let i = 0; i < n; i++) {
    const sub = cmap + u32(cmap + 4 + i * 8 + 4);
    const format = u16(sub);
    if (format === 4) {
      const segX2 = u16(sub + 6);
      const ends = sub + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const offsets = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = u16(ends + s * 2);
        const start = u16(starts + s * 2);
        const delta = u16(deltas + s * 2);
        const ro = u16(offsets + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let glyph: number;
          if (ro === 0) glyph = (c + delta) & 0xffff;
          else {
            const at = offsets + s * 2 + ro + (c - start) * 2;
            glyph = u16(at);
            if (glyph) glyph = (glyph + delta) & 0xffff;
          }
          if (glyph) out.add(c);
        }
      }
    } else if (format === 12) {
      const groups = u32(sub + 12);
      for (let g = 0; g < groups; g++) {
        const at = sub + 16 + g * 12;
        for (let c = u32(at); c <= u32(at + 4); c++) out.add(c);
      }
    }
  }
  return out;
}

/** Every string value in every JSON file under /data and /locales. */
function strings(): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) =>
      statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)],
    );
  for (const f of [...files(join(ROOT, 'data')), ...files(join(ROOT, 'locales'))])
    if (f.endsWith('.json') && !f.endsWith('.geojson') && !f.includes('bake_report'))
      walk(JSON.parse(readFileSync(f, 'utf8')));
  return out;
}

/** Characters the browser draws without a glyph: spaces, joiners, marks of direction. */
const INVISIBLE = new Set([0x09, 0x0a, 0x0d, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0xfeff]);
/**
 * Known gaps, drawn by the next font in the list (Times New Roman on macOS and Windows has them):
 * ʔ in the Makah endonym, ɣ in a Mongolian romanisation, the ring below in a Tamil one. Adding a
 * second typeface for three letters was not worth the download. Anything new fails the test.
 */
const KNOWN_GAPS = new Set([0x0294, 0x0263, 0x0325]);

/**
 * Letters in the data that Atkinson Hyperlegible does not have (see the test below): mostly macrons
 * and dots below from transliterations (ō, ḥ, ṣ, ṭ), Vietnamese tone marks, and modifier letters
 * (ʻ ʼ ʾ ʿ). Checked 2 December 2026; Atkinson Hyperlegible Next lacks the same letters but İ.
 */
const ATKINSON_GAPS = 'ĩĭİŋŌōŏũŭơưǎǐǪǫɣʔʷʹʻʼʾʿ̥ḌḍḗḤḥḷḻṃṅṇṉṓṛṟṢṣṬṭẒẓạảấầẩậằẸẹếềệịỌọốồổộớờợủứừửữựỶỹ';

describe('the typefaces cover the data', () => {
  const book = codePoints(join(ROOT, 'packages/app/src/fonts/Alegreya.ttf'));
  const all = new Map<number, string>();
  for (const s of strings())
    for (const ch of s) {
      const c = ch.codePointAt(0)!;
      if (!INVISIBLE.has(c) && !all.has(c)) all.set(c, s);
    }

  it('the book face (Alegreya) has every Latin-script character used in names and text', () => {
    // Endonyms in other scripts (Arabic, Chinese, Devanagari…) are shown by the system's fonts;
    // the check covers the Latin script with all its diacritics, plus punctuation and symbols.
    const missing = [...all.keys()]
      .filter((c) => c < 0x0370 || (c >= 0x1e00 && c <= 0x1eff) || (c >= 0x2000 && c <= 0x206f))
      .filter((c) => !book.has(c) && !KNOWN_GAPS.has(c))
      .map(
        (c) =>
          `U+${c.toString(16).toUpperCase().padStart(4, '0')} ${String.fromCodePoint(c)} in "${all.get(c)!.slice(0, 50)}"`,
      );
    expect(missing).toEqual([]);
  });

  /**
   * Phase 12b: the readable font (Atkinson Hyperlegible) covers Western European Latin only. The
   * letters it lacks are drawn by the next font in the list (Verdana or the system face), so a name
   * stays legible though some letters change shape. This list records those letters; a new one in
   * the data shows up here so it can be checked.
   */
  it('lists the letters the readable font (Atkinson Hyperlegible) leaves to the fallback face', () => {
    const readable = codePoints(
      join(ROOT, 'packages/app/src/fonts/AtkinsonHyperlegible-Regular.ttf'),
    );
    const bold = codePoints(join(ROOT, 'packages/app/src/fonts/AtkinsonHyperlegible-Bold.ttf'));
    const latin = [...all.keys()]
      .filter((c) => c < 0x0370 || (c >= 0x1e00 && c <= 0x1eff) || (c >= 0x2000 && c <= 0x206f))
      .sort((a, b) => a - b);
    const missing = latin.filter((c) => !readable.has(c));
    expect(String.fromCodePoint(...missing)).toBe(ATKINSON_GAPS);
    expect(latin.filter((c) => readable.has(c) !== bold.has(c))).toEqual([]);
    for (const ch of 'AaÄäÉéÑñ’–') expect(readable.has(ch.codePointAt(0)!)).toBe(true);
  });

  it('reads a sensible character map', () => {
    for (const ch of 'AaĀāŚśḤḥṬṭ’–') expect(book.has(ch.codePointAt(0)!)).toBe(true);
  });
});
