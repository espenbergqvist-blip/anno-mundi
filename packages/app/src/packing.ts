/**
 * Who packs a save (speed pass 5, December 2026). Packing a late game was two thirds of the work of
 * making a save; now a small worker of its own does it with the browser's packer (`packer.ts`), and
 * the game's worker only writes the text. Wherever that does not work (no such packer, no worker
 * within a worker, an error, no answer, a file that is not whole) the save is packed here as it was
 * before, and so are all that follow.
 *
 * However quickly the player ends turns, each autosave is ready before the next turn is worked out:
 * `finishNow` packs here, at once, whatever the small worker still has.
 */
import { runSteps, type Steps } from '@anno/sim';
import type { Background } from './background.ts';
import type { PackAnswer, PackRequest } from './packer.ts';
import { jsonLots, packedJson, packedLots } from './saveBytes.ts';

/**
 * Saves the game packs itself are gzipped at this level (speed pass: 4 instead of 6 packs a save a
 * quarter faster for a file about 7% larger, half a megabyte for the whole world at turn 60).
 */
export const SAVE_GZIP_LEVEL = 4;

/** An answer that takes longer than this never comes. */
const PATIENCE_MS = 10_000;

/** What is used of a `Worker` (the tests have a stand-in for it). */
export type PackerWorker = Pick<
  Worker,
  'postMessage' | 'terminate' | 'onmessage' | 'onerror' | 'onmessageerror'
>;

/** A save that the small worker has. */
interface Sent {
  id: number;
  value: unknown;
  /** The length of its text in bytes. */
  length: number;
  settle: (bytes: Uint8Array) => void;
  fail: (e: unknown) => void;
}

export class SavePacking {
  private worker: PackerWorker | null = null;
  /** The saves the small worker has, the oldest first. */
  private sent: Sent[] = [];
  private ids = 0;
  private patience: ReturnType<typeof setTimeout> | null = null;
  /** The last autosave was not ready in time: a player ending turn after turn. */
  private racing = false;
  /** At this moment everything has to be finished at once. */
  private hurrying = false;

  /** `open` starts the small worker; null where the browser cannot do it. */
  constructor(private open: (() => PackerWorker) | null) {}

  /**
   * The gzipped JSON of `value`, in pieces; a promise of it when the small worker packs it. Nothing
   * in `value` may be changed in place meanwhile: it is read again if the small worker fails.
   */
  *steps(value: unknown): Steps<Uint8Array | Promise<Uint8Array>> {
    // While a player ends turn after turn no answer would come in time. Packed here in pieces, a
    // good part of a save is done when the next turn is ended.
    if (this.racing || !this.start()) {
      const bytes = yield* packedJson(value, SAVE_GZIP_LEVEL);
      if (!this.hurrying) this.racing = false;
      return bytes;
    }
    const lots: Uint8Array<ArrayBuffer>[] = [];
    for (const lot of jsonLots(value)) {
      lots.push(lot);
      yield;
    }
    if (this.hurrying || !this.worker) return yield* packedLots(lots, SAVE_GZIP_LEVEL);
    return this.send(value, lots);
  }

  /** A turn is ended: every save asked for so far is ready when this returns. */
  finishNow(background: Background): void {
    if (!this.sent.length && !background.urgentWaiting) return;
    this.racing = true;
    this.hurrying = true;
    this.packHere();
    background.finishUrgent();
    this.hurrying = false;
  }

  /** The small worker is there. */
  private start(): boolean {
    if (this.worker) return true;
    if (!this.open) return false;
    try {
      const worker = this.open();
      worker.onmessage = (e: MessageEvent<PackAnswer>) => this.answered(e.data);
      worker.onmessageerror = () => this.giveUp();
      worker.onerror = (e: ErrorEvent) => {
        // (Dealt with here: not an error of the game.)
        e.preventDefault();
        this.giveUp();
      };
      this.worker = worker;
      return true;
    } catch {
      this.open = null;
      return false;
    }
  }

  private send(value: unknown, lots: Uint8Array<ArrayBuffer>[]): Promise<Uint8Array> {
    const id = ++this.ids;
    const length = lots.reduce((n, lot) => n + lot.length, 0);
    const bytes = new Promise<Uint8Array>((settle, fail) => {
      this.sent.push({ id, value, length, settle, fail });
    });
    try {
      this.worker?.postMessage(
        { id, lots } satisfies PackRequest,
        lots.map((lot) => lot.buffer),
      );
      this.watch();
    } catch {
      this.giveUp();
    }
    return bytes;
  }

  private answered(answer: PackAnswer): void {
    const save = this.sent.find((s) => s.id === answer.id);
    if (!save) return; // packed here meanwhile
    if (!('bytes' in answer) || !unpacksTo(answer.bytes, save.length)) return this.giveUp();
    this.sent = this.sent.filter((s) => s !== save);
    this.watch();
    save.settle(answer.bytes);
  }

  /** Does without the small worker from now on. */
  private giveUp(): void {
    this.open = null;
    this.worker?.terminate();
    this.worker = null;
    this.packHere();
  }

  /** Packs here, at once, the saves the small worker has (its answers come too late then). */
  private packHere(): void {
    for (const { value, settle, fail } of this.sent.splice(0))
      try {
        settle(runSteps(packedJson(value, SAVE_GZIP_LEVEL)));
      } catch (e) {
        fail(e);
      }
    this.watch();
  }

  /** Gives up when no answer comes for a long time. */
  private watch(): void {
    if (this.patience !== null) clearTimeout(this.patience);
    this.patience = this.sent.length ? setTimeout(() => this.giveUp(), PATIENCE_MS) : null;
  }
}

/** Whether these are gzipped bytes that say they unpack to `length` bytes. */
function unpacksTo(bytes: Uint8Array, length: number): boolean {
  if (bytes.length < 18 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) return false;
  return (
    new DataView(bytes.buffer, bytes.byteOffset + bytes.length - 4).getUint32(0, true) === length
  );
}
