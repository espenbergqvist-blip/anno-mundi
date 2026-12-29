/**
 * A save as bytes, worked out in pieces (speed pass 4, December 2026): the fingerprint, the text
 * and the packing of a late game take up to a third of a second together, and the page's questions
 * after a turn used to wait for all of it. The file is the same as before: `JSON.stringify` of the
 * save, gzipped.
 */
import { Gzip, strToU8 } from 'fflate';
import type { Steps } from '@anno/sim';

/** Texts are packed in lots of about this many characters. */
const LOT = 64 * 1024;
/** Records and lists longer than this are written a few entries at a time. */
const MANY = 32;

/**
 * `JSON.stringify(value)` as a row of texts that, joined, are exactly the same characters. Records
 * and lists of plain data only (what saves are made of): long ones are cut `depth` levels down.
 */
export function* jsonPieces(value: unknown, depth = 3): Generator<string, void, void> {
  if (typeof value !== 'object' || value === null || depth <= 0) {
    yield JSON.stringify(value) ?? 'null';
    return;
  }
  if (Array.isArray(value)) {
    yield '[';
    if (value.length <= MANY)
      // A short list may hold long ones (the orders of the last turns).
      for (let i = 0; i < value.length; i++) {
        if (i > 0) yield ',';
        yield* jsonPieces(value[i], depth - 1);
      }
    else
      for (let i = 0; i < value.length; i += MANY) {
        // (The lot's own text without its brackets.)
        const text = JSON.stringify(value.slice(i, i + MANY));
        yield (i > 0 ? ',' : '') + text.slice(1, -1);
      }
    yield ']';
    return;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  yield '{';
  let first = true;
  for (const key of keys) {
    const v = record[key];
    if (v === undefined) continue;
    yield `${first ? '' : ','}${JSON.stringify(key)}:`;
    first = false;
    yield* jsonPieces(v, depth - 1);
  }
  yield '}';
}

/** The gzipped JSON of `value`, in pieces. */
export function* packedJson(value: unknown, level: 1 | 2 | 3 | 4 | 5 | 6): Steps<Uint8Array> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const gzip = new Gzip({ level }, (part) => {
    parts.push(part);
    size += part.length;
  });
  let lot: string[] = [];
  let length = 0;
  for (const text of jsonPieces(value)) {
    lot.push(text);
    length += text.length;
    if (length >= LOT) {
      gzip.push(strToU8(lot.join('')));
      lot = [];
      length = 0;
      yield;
    }
  }
  gzip.push(strToU8(lot.join('')), true);
  yield;
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
