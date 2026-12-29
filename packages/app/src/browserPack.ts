/**
 * Packing with the browser's own packer (speed pass 5): it takes well under half the processor's
 * work of the game's own packer and makes files an eighth smaller. Used by `packer.ts`; the page
 * unpacks the saves it opens with `browserUnpack`.
 */

/**
 * One text, given in parts, gzipped. The result is unpacked again before it is given out: the
 * browser compares the checksum while it does, and the length is compared here. Throws when
 * anything is wrong with it (the save is then packed by the game's own packer).
 */
export async function browserPack(
  lots: readonly Uint8Array<ArrayBuffer>[],
): Promise<Uint8Array<ArrayBuffer>> {
  const packer = new CompressionStream('gzip');
  const [packed] = await Promise.all([
    new Response(packer.readable).arrayBuffer(),
    feed(packer.writable, lots),
  ]);
  const bytes = new Uint8Array(packed);
  const unpacker = new DecompressionStream('gzip');
  const [back] = await Promise.all([lengthOf(unpacker.readable), feed(unpacker.writable, [bytes])]);
  const length = lots.reduce((n, lot) => n + lot.length, 0);
  if (back !== length) throw new Error(`packed ${length} bytes, but ${back} come out again`);
  return bytes;
}

/** With pauses, so many packed bytes are unpacked at a time (about half a megabyte of text). */
const PACKED_LOT = 64 * 1024;

/**
 * Unpacks a gzipped file; rejects when the browser cannot do that, or the file is damaged. The work
 * is done on this very thread; with a `pause`, whatever else is waiting gets its turn in between.
 */
export async function browserUnpack(
  bytes: Uint8Array,
  pause?: () => Promise<unknown>,
): Promise<Uint8Array<ArrayBuffer>> {
  const lots: Uint8Array<ArrayBuffer>[] = [];
  const size = pause ? PACKED_LOT : bytes.length || 1;
  for (let at = 0; at < bytes.length; at += size)
    lots.push(bytes.subarray(at, at + size) as Uint8Array<ArrayBuffer>);
  const unpacker = new DecompressionStream('gzip');
  const [plain] = await Promise.all([
    new Response(unpacker.readable).arrayBuffer(),
    feed(unpacker.writable, lots, pause),
  ]);
  return new Uint8Array(plain);
}

async function feed(
  into: WritableStream<BufferSource>,
  lots: readonly Uint8Array<ArrayBuffer>[],
  pause?: () => Promise<unknown>,
): Promise<void> {
  const writer = into.getWriter();
  for (const lot of lots) {
    await writer.write(lot);
    await pause?.();
  }
  await writer.close();
}

/** Reads to the end and counts, keeping nothing. */
async function lengthOf(stream: ReadableStream<Uint8Array>): Promise<number> {
  const reader = stream.getReader();
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return length;
    length += value.length;
  }
}
