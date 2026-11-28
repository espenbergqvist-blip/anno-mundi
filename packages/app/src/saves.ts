import { openDB, type IDBPDatabase } from 'idb';

export interface StoredSave {
  slot: string;
  turn: number;
  year: number;
  season: 'summer' | 'winter' | null;
  hash: string;
  savedAt: string;
  bytes: Uint8Array;
}

const DB_NAME = 'anno-mundi';
const STORE = 'saves';
let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, 1, {
    upgrade(d) {
      d.createObjectStore(STORE, { keyPath: 'slot' });
    },
  });
  return dbPromise;
}

export async function putSave(save: StoredSave): Promise<void> {
  await (await db()).put(STORE, save);
}

export async function getSave(slot: string): Promise<StoredSave | undefined> {
  return (await (await db()).get(STORE, slot)) as StoredSave | undefined;
}

export async function listSaves(): Promise<Omit<StoredSave, 'bytes'>[]> {
  const all = (await (await db()).getAll(STORE)) as StoredSave[];
  return all
    .map(({ bytes: _bytes, ...rest }) => rest)
    .sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
}

export async function deleteSave(slot: string): Promise<void> {
  await (await db()).delete(STORE, slot);
}
