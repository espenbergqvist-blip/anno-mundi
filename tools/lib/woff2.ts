/**
 * Speed pass 5: the game's typefaces as WOFF2, the web's packed font format: less than half the
 * download of the plain TrueType files. The format packs a font's tables one after another into one
 * Brotli stream. It may rearrange the outlines first to save some more, but it also allows every
 * table to be stored as it is; that is what this packer does, so Node's own Brotli is all it needs,
 * and unpacking gives back the very same tables (woff2.test.ts).
 */
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';

const SIGNATURE = 0x774f4632; // 'wOF2'
const HEADER = 48;
/** Tables the format knows by number, in its order; any other (63) carries its name. */
const KNOWN = [
  ...['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf'],
  ...['loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT'],
  ...['VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT'],
  ...['CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar'],
  ...['fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd'],
  ...['prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'],
];
const NAMED = 63;
/** "Stored as it is" is number 3 for the outlines and their index, and 0 for every other table. */
const asItIs = (tag: string): number => (tag === 'glyf' || tag === 'loca' ? 3 : 0);

export interface Font {
  /** The kind of outlines (0x00010000: TrueType). */
  flavor: number;
  tables: Map<string, Buffer>;
}

/** The tables of a TrueType or OpenType file. */
export function readFont(file: Buffer): Font {
  const tables = new Map<string, Buffer>();
  for (let i = 0; i < file.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    const start = file.readUInt32BE(at + 8);
    const length = file.readUInt32BE(at + 12);
    if (start + length > file.length) throw new Error('a table runs past the end of the font');
    tables.set(file.toString('latin1', at, at + 4), file.subarray(start, start + length));
  }
  return { flavor: file.readUInt32BE(0), tables };
}

/** A length in the format's own way: seven bits in each byte, the highest first. */
function writeLength(n: number): number[] {
  const out = [n & 127];
  for (let rest = n >>> 7; rest; rest >>>= 7) out.unshift((rest & 127) | 128);
  return out;
}

const pad4 = (n: number): number => (n + 3) & ~3;

export function packWoff2(font: Font): Buffer {
  // A signature speaks of the unpacked file's bytes; packed fonts carry none (in ours it is empty).
  const names = [...font.tables.keys()].filter((t) => t !== 'DSIG').sort();
  // The outlines' index comes straight after the outlines: the format asks for it.
  if (names.includes('glyf') && names.includes('loca')) {
    names.splice(names.indexOf('loca'), 1);
    names.splice(names.indexOf('glyf') + 1, 0, 'loca');
  }
  const list: number[] = [];
  let unpacked = 12 + names.length * 16;
  for (const tag of names) {
    const known = KNOWN.indexOf(tag);
    list.push((asItIs(tag) << 6) | (known < 0 ? NAMED : known));
    if (known < 0) list.push(...Buffer.from(tag, 'latin1'));
    const { length } = font.tables.get(tag)!;
    list.push(...writeLength(length));
    unpacked += pad4(length);
  }
  const plain = Buffer.concat(names.map((t) => font.tables.get(t)!));
  const packed = brotliCompressSync(plain, {
    params: {
      [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT,
      [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
      [constants.BROTLI_PARAM_LGWIN]: constants.BROTLI_MAX_WINDOW_BITS,
      [constants.BROTLI_PARAM_SIZE_HINT]: plain.length,
    },
  });
  const file = Buffer.alloc(pad4(HEADER + list.length + packed.length));
  file.writeUInt32BE(SIGNATURE, 0);
  file.writeUInt32BE(font.flavor, 4);
  file.writeUInt32BE(file.length, 8);
  file.writeUInt16BE(names.length, 12);
  file.writeUInt32BE(unpacked, 16);
  file.writeUInt32BE(packed.length, 20);
  file.writeUInt16BE(1, 24); // our own version number, 1.0; the rest (notes) stays empty
  file.set(list, HEADER);
  file.set(packed, HEADER + list.length);
  return file;
}

/** The way back, for the test: only what packWoff2 writes is understood. */
export function unpackWoff2(file: Buffer): Font {
  if (file.readUInt32BE(0) !== SIGNATURE) throw new Error('not a WOFF2 file');
  if (file.readUInt32BE(8) !== file.length) throw new Error('the length in the header is wrong');
  let at = HEADER;
  const list: { tag: string; length: number }[] = [];
  for (let i = 0; i < file.readUInt16BE(12); i++) {
    const flags = file.readUInt8(at++);
    const number = flags & 63;
    const tag = number === NAMED ? file.toString('latin1', at, (at += 4)) : KNOWN[number]!;
    if (flags >> 6 !== asItIs(tag)) throw new Error(`${tag}: rearranged tables are not read here`);
    let length = 0;
    let byte: number;
    do {
      byte = file.readUInt8(at++);
      length = length * 128 + (byte & 127);
    } while (byte & 128);
    list.push({ tag, length });
  }
  const end = at + file.readUInt32BE(20);
  if (pad4(end) !== file.length) throw new Error('something follows the packed tables');
  const plain = brotliDecompressSync(file.subarray(at, end));
  const tables = new Map<string, Buffer>();
  let start = 0;
  for (const { tag, length } of list) {
    tables.set(tag, plain.subarray(start, start + length));
    start += length;
  }
  if (start !== plain.length) throw new Error('the tables do not add up to what was packed');
  const unpacked = list.reduce((sum, t) => sum + pad4(t.length), 12 + list.length * 16);
  if (file.readUInt32BE(16) !== unpacked) throw new Error('the unpacked length is wrong');
  return { flavor: file.readUInt32BE(4), tables };
}
