/**
 * The text of a save back into data, in pieces (speed pass 5, December 2026): the newest autosave
 * is made ready while the title is shown, and a click there must not wait for the whole of it. The
 * results are those of `TextDecoder` and `JSON.parse`; whatever is wrong is found by them.
 */
import type { Steps } from '@anno/sim';

/** So many bytes are made into text at a time. */
const BYTES = 512 * 1024;
/** Texts are read in lots of about this many characters. */
const LOT = 64 * 1024;

/** The text that these bytes are (UTF-8). */
export function* textIn(bytes: Uint8Array): Steps<string> {
  const decoder = new TextDecoder();
  const texts: string[] = [];
  for (let at = 0; at < bytes.length; at += BYTES) {
    texts.push(decoder.decode(bytes.subarray(at, at + BYTES), { stream: true }));
    yield;
  }
  texts.push(decoder.decode());
  return texts.join('');
}

/**
 * `JSON.parse(text)` in pieces. Long records and lists are cut between their entries, and each lot
 * of entries is read by `JSON.parse` itself. Anything out of the ordinary: the whole text is read
 * in one go, so that the answer, or the error, is always that of `JSON.parse`.
 */
export function* parsedJson(text: string, lot = LOT): Steps<unknown> {
  if (text.length > lot)
    try {
      const { value, end } = yield* longValue(text, space(text, 0), lot);
      if (space(text, end) === text.length) return value;
    } catch {
      // (Read again below, by whoever knows best what is wrong with it.)
    }
  return JSON.parse(text) as unknown;
}

/** Reads the record or list that begins at `at`: its value, and the place after it. */
function* longValue(text: string, at: number, lot: number): Steps<{ value: unknown; end: number }> {
  const isList = text[at] === '[';
  const [open, close] = isList ? '[]' : '{}';
  if (text[at] !== open) throw odd();
  const list: unknown[] = [];
  const record: Record<string, unknown> = {};
  at = space(text, at + 1);
  if (text[at] === close) return { value: isList ? list : record, end: at + 1 };
  /** The entries from here up to `to` are not read yet. */
  let from = at;
  let to = at;
  const readLot = (): void => {
    if (to === from) return;
    const read = JSON.parse(open + text.slice(from, to) + close) as unknown;
    if (isList) for (const v of read as unknown[]) list.push(v);
    else {
      // (To `JSON.parse` that is a name like any other, but not where fields are set one by one.)
      if (Object.hasOwn(read as object, '__proto__')) throw odd();
      Object.assign(record, read);
    }
  };
  for (;;) {
    const entry = at;
    if (!isList) {
      at = space(text, stringEnd(text, at));
      if (text[at] !== ':') throw odd();
      at = space(text, at + 1);
    }
    const end = valueEnd(text, at, lot);
    if (end >= 0) at = end;
    else {
      // A long record or list: first what stands before it, then itself, in lots of its own.
      readLot();
      yield;
      const inner = yield* longValue(text, at, lot);
      if (isList) list.push(inner.value);
      else {
        const name = JSON.parse(text.slice(entry, stringEnd(text, entry))) as string;
        if (name === '__proto__') throw odd();
        record[name] = inner.value;
      }
      at = inner.end;
      from = at;
    }
    to = at;
    at = space(text, at);
    const last = text[at] === close;
    if (!last && text[at] !== ',') throw odd();
    if (last || to - from >= lot || end < 0) {
      readLot();
      yield;
      if (last) return { value: isList ? list : record, end: at + 1 };
      from = to = space(text, at + 1);
    }
    at = space(text, at + 1);
  }
}

const odd = () => new SyntaxError('not the text of a save');

/** The first place from `at` on that is not empty space. */
function space(text: string, at: number): number {
  for (;;) {
    const c = text.charCodeAt(at);
    if (c !== 0x20 && c !== 0x0a && c !== 0x0d && c !== 0x09) return at;
    at++;
  }
}

/** The place after the string that begins at `at`. */
function stringEnd(text: string, at: number): number {
  if (text.charCodeAt(at) !== 0x22) throw odd();
  for (;;) {
    at = text.indexOf('"', at + 1);
    if (at < 0) throw odd();
    // A quotation mark after an odd number of backslashes belongs to the string.
    let slashes = 0;
    while (text.charCodeAt(at - 1 - slashes) === 0x5c) slashes++;
    if (slashes % 2 === 0) return at + 1;
  }
}

/** The place after the value that begins at `at`; -1 for a record or list longer than `lot`. */
function valueEnd(text: string, at: number, lot: number): number {
  const start = at;
  const first = text.charCodeAt(at);
  if (first === 0x22) return stringEnd(text, at);
  if (first !== 0x7b && first !== 0x5b) {
    // A number or a word: up to the next comma, bracket or space.
    while (at < text.length && !' \n\r\t,]}'.includes(text[at]!)) at++;
    if (at === start) throw odd();
    return at;
  }
  let depth = 0;
  do {
    const c = text.charCodeAt(at);
    if (Number.isNaN(c)) throw odd();
    if (c === 0x22) at = stringEnd(text, at);
    else {
      if (c === 0x7b || c === 0x5b) depth++;
      else if (c === 0x7d || c === 0x5d) depth--;
      at++;
    }
    if (at - start > lot) return -1;
  } while (depth > 0);
  return at;
}
