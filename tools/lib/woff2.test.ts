/** Speed pass 5: the packed typefaces are the originals, table by table. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { packWoff2, readFont, unpackWoff2 } from './woff2.ts';

const FONTS = join(import.meta.dirname, '../../packages/app/src/fonts');
const names = readdirSync(FONTS)
  .filter((f) => f.endsWith('.ttf'))
  .map((f) => f.slice(0, -4));

describe('the packed typefaces', () => {
  it.each(names)('%s: every table of the .woff2 is that of the .ttf', (name) => {
    const plain = readFont(readFileSync(join(FONTS, `${name}.ttf`)));
    const packed = unpackWoff2(readFileSync(join(FONTS, `${name}.woff2`)));
    expect(packed.flavor).toBe(plain.flavor);
    // The signature is left out, and it was an empty one: no names signed.
    expect(plain.tables.get('DSIG')?.readUInt16BE(4)).toBe(0);
    expect([...packed.tables.keys()].sort()).toEqual(
      [...plain.tables.keys()].filter((t) => t !== 'DSIG').sort(),
    );
    for (const [tag, bytes] of packed.tables)
      expect(bytes.equals(plain.tables.get(tag)!), tag).toBe(true);
  });

  it('there is a packed one for each, and the page asks only for those', () => {
    const css = readFileSync(join(FONTS, '../global.css'), 'utf8');
    const asked = [...css.matchAll(/url\('\.\/fonts\/([^']+)'\)/g)].map((m) => m[1]);
    expect(asked.sort()).toEqual(names.map((n) => `${n}.woff2`).sort());
  });

  it('keeps tables of every length, named ones too, with the index after the outlines', () => {
    const font = {
      flavor: 0x00010000,
      tables: new Map([
        ['DSIG', Buffer.alloc(8)],
        ['HVAR', Buffer.alloc(127, 1)],
        ['cvt ', Buffer.alloc(0)],
        ['glyf', Buffer.alloc(20_000, 2)],
        ['gvar', Buffer.alloc(128, 3)],
        ['head', Buffer.alloc(54, 4)],
        ['loca', Buffer.alloc(16_384, 5)],
      ]),
    };
    const file = packWoff2(font);
    expect(file.length % 4).toBe(0);
    const back = unpackWoff2(file);
    expect([...back.tables.keys()]).toEqual(['HVAR', 'cvt ', 'glyf', 'loca', 'gvar', 'head']);
    for (const [tag, bytes] of back.tables) expect(bytes.equals(font.tables.get(tag)!)).toBe(true);
  });
});
