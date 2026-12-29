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
/** Phase 16b: the Hall of Chronicles (database version 2; version 1 had only the saves). */
const HALL = 'hall';
let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  dbPromise ??= openDB(DB_NAME, 2, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) d.createObjectStore(STORE, { keyPath: 'slot' });
      if (oldVersion < 2) d.createObjectStore(HALL, { keyPath: 'id' });
    },
  });
  return dbPromise;
}

/** One finished (or placed) campaign in the Hall of Chronicles. */
export interface HallEntry {
  /** One entry per game and realm: placing the same game again updates it. */
  id: string;
  realm: string;
  realmName: string;
  outcome: 'victory' | 'defeat' | 'ended' | 'unfinished';
  difficulty: string;
  scenario: string;
  seed: number;
  startYear: number;
  endYear: number;
  turns: number;
  towns: number;
  treasury: number;
  ambitionsDone: number;
  /** Place and score in the final ranking, when the campaign ended. */
  rank: number | null;
  score: number | null;
  /** A small picture of the world with the realm's towns marked (JPEG data URL). */
  picture: string;
  /** The exported Chronicle (a whole HTML page). */
  chronicleHtml: string;
  placedAt: string;
}

export async function putHall(entry: HallEntry): Promise<void> {
  await (await db()).put(HALL, entry);
}

/** Every entry, newest first, without the Chronicle pages (the list needs only the summaries). */
export async function listHall(): Promise<Omit<HallEntry, 'chronicleHtml'>[]> {
  const all = (await (await db()).getAll(HALL)) as HallEntry[];
  return all
    .map(({ chronicleHtml: _html, ...rest }) => rest)
    .sort((a, b) => (a.placedAt < b.placedAt ? 1 : -1));
}

export async function getHall(id: string): Promise<HallEntry | undefined> {
  return (await (await db()).get(HALL, id)) as HallEntry | undefined;
}

export async function deleteHall(id: string): Promise<void> {
  await (await db()).delete(HALL, id);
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
export function putAutosave(save: Omit<StoredSave, 'slot'>): Promise<boolean> {
  // One after another: two at once would each find the other's save when reading back.
  const mine = writing.then(() => storeAutosave(save));
  writing = mine.catch(() => undefined);
  return mine;
}
let writing: Promise<unknown> = Promise.resolve();

async function storeAutosave(save: Omit<StoredSave, 'slot'>): Promise<boolean> {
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

/**
 * Phase 17a (M14): the default name for a new save, `{year}-{season}-{realm}` (for example
 * `1043-Summer-Byzantium`); at one turn a year there is no season, so `1043-Byzantium`. If that
 * name is taken, `-2`, `-3` … is added, so a save is never overwritten by accident.
 */
export function defaultSaveName(
  year: number,
  season: string | null,
  realm: string | null,
  taken: readonly string[],
): string {
  const base = [String(year), season, realm].filter((x): x is string => !!x).join('-');
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}
