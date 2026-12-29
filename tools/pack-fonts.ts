/**
 * npx tsx tools/pack-fonts.ts — packs the game's typefaces (speed pass 5). Reads every .ttf in
 * packages/app/src/fonts and writes a .woff2 beside it, which is what players download
 * (global.css). The .ttf files stay as the originals: fonts.test.ts and the sheets of pictures read
 * them. Run it again only when a typeface changes; tools/lib/woff2.test.ts fails until you do.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';
import { packWoff2, readFont } from './lib/woff2.ts';

const FONTS = join(ROOT, 'packages/app/src/fonts');
for (const f of readdirSync(FONTS).filter((n) => n.endsWith('.ttf'))) {
  const plain = readFileSync(join(FONTS, f));
  const packed = packWoff2(readFont(plain));
  writeFileSync(join(FONTS, f.replace(/\.ttf$/, '.woff2')), packed);
  console.log(`[fonts] ${f}: ${plain.length} bytes, packed ${packed.length}`);
}
