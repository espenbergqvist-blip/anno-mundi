/**
 * A stand-in for the browser's stores, for tests (speed pass 5): IndexedDB as far as `idb` and the
 * saves use it, and localStorage. It keeps the rules that matter to saves:
 * - a transaction changes nothing until it is complete, and completes by itself as soon as it is
 *   asked nothing more; whoever asks it later is refused;
 * - transactions follow one another in the order in which they were begun;
 * - a request that fails undoes its whole transaction;
 * - a tab that is closed hears of nothing more, and what it had not completed never happened.
 */

/** Everything already promised happens before the next thing (as between two tasks of a browser). */
const nextTask = () => new Promise<void>((resolve) => setImmediate(resolve));

type Records = Map<string, unknown>;

/** What is left of a save whose file the browser has lost: it is there, and cannot be read. */
const LOST = {};
const readable = (record: unknown): unknown => {
  if (record === LOST)
    throw new DOMException('Failed to read large IndexedDB value', 'UnknownError');
  return structuredClone(record);
};
type Work = (records: Records, keyPath: string) => unknown;

class FakeRequest extends EventTarget {
  result: unknown = undefined;
  error: DOMException | null = null;
  transaction: FakeTransaction | null = null;
}

class FakeObjectStore {
  constructor(
    private readonly tx: FakeTransaction,
    readonly name: string,
  ) {}
  get(key: string) {
    return this.tx.ask('get', this.name, (records) => readable(records.get(key)));
  }
  getAll() {
    return this.tx.ask('getAll', this.name, (records) =>
      [...records.keys()].sort().map((key) => readable(records.get(key))),
    );
  }
  getAllKeys() {
    return this.tx.ask('getAllKeys', this.name, (records) => [...records.keys()].sort());
  }
  put(value: Record<string, unknown>) {
    const copy = structuredClone(value);
    return this.tx.ask('put', this.name, (records, keyPath) => {
      const key = copy[keyPath] as string;
      records.set(key, copy);
      return key;
    });
  }
  delete(key: string) {
    return this.tx.ask('delete', this.name, (records) => void records.delete(key));
  }
}

class FakeTransaction extends EventTarget {
  error: DOMException | null = null;
  private readonly asked: { what: string; store: string; request: FakeRequest; work: Work }[] = [];
  /** It listens only while its own answers are dealt with, and in the task that began it. */
  private listening = true;

  constructor(
    private readonly tab: FakeDatabase,
    readonly objectStoreNames: readonly string[],
    readonly mode: 'readonly' | 'readwrite',
  ) {
    super();
    void nextTask().then(() => (this.listening = false));
  }

  objectStore(name: string): FakeObjectStore {
    return new FakeObjectStore(this, name);
  }

  ask(what: string, store: string, work: Work): FakeRequest {
    if (!this.listening) throw new DOMException('It is over.', 'TransactionInactiveError');
    if (this.mode === 'readonly' && (what === 'put' || what === 'delete'))
      throw new DOMException('It only reads.', 'ReadOnlyError');
    const request = new FakeRequest();
    this.asked.push({ what, store, request, work });
    return request;
  }

  async run(): Promise<void> {
    const { disk } = this.tab;
    await nextTask();
    const mine = new Map(
      this.objectStoreNames.map((name) => [name, new Map(disk.stores.get(name)!.records)]),
    );
    for (let next = this.asked.shift(); next; next = this.asked.shift()) {
      const { what, store, request, work } = next;
      try {
        disk.log.push(what);
        disk.fails(what);
        request.result = work(mine.get(store)!, disk.stores.get(store)!.keyPath);
      } catch (e) {
        request.error = this.error = e as DOMException;
        if (await this.tab.hear(() => request.dispatchEvent(new Event('error'))))
          await this.tab.hear(() => this.dispatchEvent(new Event('abort')));
        return;
      }
      const heard = await this.tab.hear(() => {
        this.listening = true;
        request.dispatchEvent(new Event('success'));
      });
      this.listening = false;
      if (!heard) return;
    }
    if (!this.tab.open) return;
    try {
      if (this.mode === 'readwrite') disk.fails('complete');
    } catch (e) {
      this.error = e as DOMException;
      await this.tab.hear(() => this.dispatchEvent(new Event('abort')));
      return;
    }
    if (this.mode === 'readwrite')
      for (const [name, records] of mine) disk.stores.get(name)!.records = records;
    await this.tab.hear(() => this.dispatchEvent(new Event('complete')));
  }
}

/** One tab's connection to the database. */
class FakeDatabase extends EventTarget {
  open = true;
  /** The tab is closed after it has heard this many events more. */
  closesAfter = Infinity;

  constructor(readonly disk: Disk) {
    super();
  }
  transaction(stores: string | string[], mode: 'readonly' | 'readwrite' = 'readonly') {
    const tx = new FakeTransaction(this, [stores].flat(), mode);
    this.disk.queue(tx);
    return tx;
  }
  createObjectStore(name: string, { keyPath }: { keyPath: string }) {
    this.disk.stores.set(name, { keyPath, records: new Map() });
  }
  /** Tells the tab something and lets it answer; false when it is closed. */
  async hear(tell: () => void): Promise<boolean> {
    if (this.closesAfter-- <= 0) this.open = false;
    if (!this.open) return false;
    tell();
    await nextTask();
    return this.open;
  }
}

/** What all tabs have in common. */
export class Disk {
  version = 0;
  readonly stores = new Map<string, { keyPath: string; records: Records }>();
  /** The tabs, in the order in which they opened the database. */
  readonly tabs: FakeDatabase[] = [];
  /** Everything that was asked of the stores (`get`, `put` …). */
  log: string[] = [];
  /** A test's way to let a request, or the completing of a transaction, fail (by throwing). */
  fails: (what: string) => void = () => undefined;
  private readonly waiting: FakeTransaction[] = [];
  private busy = false;

  /** The browser loses what it had stored under this key. */
  lose(store: string, key: string): void {
    this.stores.get(store)!.records.set(key, LOST);
  }

  /** What the browser calls `indexedDB`. */
  readonly indexedDB = {
    open: (_name: string, version: number) => {
      const request = new FakeRequest();
      const tab = new FakeDatabase(this);
      this.tabs.push(tab);
      void nextTask().then(() => {
        if (this.version > version) {
          request.error = new DOMException('A newer version.', 'VersionError');
          return request.dispatchEvent(new Event('error'));
        }
        request.result = tab;
        if (this.version < version) {
          const upgrade = Object.assign(new Event('upgradeneeded'), {
            oldVersion: this.version,
            newVersion: version,
          });
          this.version = version;
          request.dispatchEvent(upgrade);
        }
        return request.dispatchEvent(new Event('success'));
      });
      return request;
    },
  };

  queue(tx: FakeTransaction): void {
    this.waiting.push(tx);
    if (!this.busy) void this.runAll();
  }
  private async runAll(): Promise<void> {
    this.busy = true;
    for (let tx = this.waiting.shift(); tx; tx = this.waiting.shift()) await tx.run();
    this.busy = false;
  }
}

/** localStorage: `refuses` makes it full (`'write'`) or blocked altogether (`'all'`). */
export class FakeLocalStorage {
  readonly items = new Map<string, string>();
  refuses: 'write' | 'all' | null = null;

  getItem(key: string): string | null {
    this.check(false);
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.check(true);
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.check(false);
    this.items.delete(key);
  }
  private check(writing: boolean): void {
    if (this.refuses === 'all') throw new DOMException('Blocked.', 'SecurityError');
    if (writing && this.refuses) throw new DOMException('Full.', 'QuotaExceededError');
  }
}

/** The classes by which `idb` knows what it has before it. */
export const browserClasses = {
  IDBRequest: FakeRequest,
  IDBDatabase: FakeDatabase,
  IDBTransaction: FakeTransaction,
  IDBObjectStore: FakeObjectStore,
  IDBIndex: class {},
  IDBCursor: class {},
};
