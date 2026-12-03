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

/**
 * Phase 16a: rolling autosaves, newest first. 'autosave' keeps its old name, so saves from earlier
 * versions are still the newest autosave.
 */
export const AUTOSAVE_SLOTS = [
  'autosave',
  'autosave-2',
  'autosave-3',
  'autosave-4',
  'autosave-5',
] as const;

export const isAutosave = (slot: string) => (AUTOSAVE_SLOTS as readonly string[]).includes(slot);

const sameBytes = (a: Uint8Array, b: Uint8Array) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/**
 * Writes a new autosave, moving the older ones down a place (the oldest falls off), in one
 * transaction. Then reads it back: false if what is stored is not what was written.
 */
export async function putAutosave(save: Omit<StoredSave, 'slot'>): Promise<boolean> {
  const d = await db();
  const tx = d.transaction(STORE, 'readwrite');
  for (let i = AUTOSAVE_SLOTS.length - 1; i > 0; i--) {
    const prev = (await tx.store.get(AUTOSAVE_SLOTS[i - 1]!)) as StoredSave | undefined;
    if (prev) await tx.store.put({ ...prev, slot: AUTOSAVE_SLOTS[i]! });
  }
  await tx.store.put({ ...save, slot: AUTOSAVE_SLOTS[0] });
  await tx.done;
  const back = await getSave(AUTOSAVE_SLOTS[0]);
  return !!back && sameBytes(back.bytes, save.bytes);
}
