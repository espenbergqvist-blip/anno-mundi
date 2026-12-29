import { openDB, type IDBPDatabase } from 'idb';
import { sameBytes } from './saveBytes.ts';

export interface StoredSave {
  slot: string;
  turn: number;
  year: number;
  season: 'summer' | 'winter' | null;
  hash: string;
  savedAt: string;
  bytes: Uint8Array;
}
/** A save as the lists show it: everything but the game itself. */
export type SaveRow = Omit<StoredSave, 'bytes'>;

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

/** A transaction on the saves. (If a request fails, so does `done`: it is told once, by the first.) */
async function begin<M extends 'readonly' | 'readwrite'>(mode: M) {
  const tx = (await db()).transaction(STORE, mode);
  tx.done.catch(() => undefined);
  return tx;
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

/**
 * Speed pass 5: the rows of the lists, kept beside the store (in localStorage), so that a list need
 * not read every whole save. They are only a memory aid. A row is taken out before its save is
 * written or deleted, and put back once the store has it. A save is always loaded from the store,
 * and none is overwritten on the word of a row alone. When rows are missing, damaged, kept by
 * another version of the game or not those of the saves there are, the saves are read instead.
 */
const ROWS_KEY = 'anno-mundi.saves';

function rowsText(): string | null {
  try {
    return localStorage.getItem(ROWS_KEY);
  } catch {
    return null; // blocked
  }
}

function keptRows(): Map<string, SaveRow> {
  try {
    const v = JSON.parse(rowsText() ?? 'null') as { version?: unknown; rows?: unknown } | null;
    if (v?.version === __GAME_VERSION__ && Array.isArray(v.rows) && v.rows.every(isRow))
      return new Map(v.rows.map((r) => [r.slot, r]));
  } catch {
    // Damaged: as if there were none.
  }
  return new Map();
}

const isRow = (v: unknown): v is SaveRow => {
  const r = (v ?? {}) as Partial<SaveRow>;
  return (
    [r.slot, r.hash, r.savedAt].every((x) => typeof x === 'string') &&
    [r.turn, r.year].every((x) => typeof x === 'number')
  );
};

function keepRows(rows: readonly SaveRow[]): void {
  try {
    localStorage.setItem(ROWS_KEY, JSON.stringify({ version: __GAME_VERSION__, rows }));
  } catch {
    // Full or blocked: rows that can no longer be put right must not stay.
    try {
      localStorage.removeItem(ROWS_KEY);
    } catch {
      // (Blocked: they cannot be read either.)
    }
  }
}

function changeRows(out: readonly string[], put: readonly SaveRow[] = []): void {
  const rows = keptRows();
  for (const slot of out) rows.delete(slot);
  for (const row of put) rows.set(row.slot, row);
  keepRows([...rows.values()]);
}

const rowOf = ({ bytes: _bytes, ...row }: StoredSave): SaveRow => row;

/** One and the same save, wherever it lies. (Compared as text: a damaged save equals itself too.) */
const sameSave = (a: SaveRow, b: SaveRow): boolean =>
  (['turn', 'year', 'season', 'hash', 'savedAt'] as const).every(
    (k) => JSON.stringify(a[k]) === JSON.stringify(b[k]),
  );
const sameRow = (a: SaveRow, b: SaveRow | undefined): boolean =>
  !!b && a.slot === b.slot && sameSave(a, b);

const newestFirst = (a: SaveRow, b: SaveRow) =>
  a.savedAt === b.savedAt ? 0 : a.savedAt < b.savedAt ? 1 : -1;

/** The rows as the saves themselves have them. */
async function readRows(): Promise<SaveRow[]> {
  const before = rowsText();
  const { store } = await begin('readonly');
  const all = (await store.getAll().catch(() => null)) as StoredSave[] | null;
  // One that the browser cannot read must not hide all the others: they are read one by one.
  const rows = (all ?? (await readable(await saveNames()))).map(rowOf);
  // (A save written meanwhile, perhaps in another tab, changed them: what was read may be older.)
  if (all && rowsText() === before) keepRows(rows);
  return rows.sort(newestFirst);
}

/** The saves in these places, without any that the browser cannot read. */
async function readable(slots: readonly string[]): Promise<StoredSave[]> {
  const saves = await Promise.all(slots.map((slot) => getSave(slot).catch(() => undefined)));
  return saves.filter((s) => !!s);
}

/** Every save, newest first, without the games themselves. */
export async function listSaves(): Promise<SaveRow[]> {
  const { store } = await begin('readonly');
  const [names, newest] = await Promise.all([
    store.getAllKeys() as Promise<string[]>,
    // (Only compared: if the browser cannot read this one, the others are shown all the same.)
    (store.get(AUTOSAVE_SLOTS[0]) as Promise<StoredSave | undefined>).catch(() => undefined),
  ]);
  // (Looked at only now: the row of a save being written is out.)
  const rows = keptRows();
  const right =
    names.length === rows.size &&
    names.every((slot) => rows.has(slot)) &&
    // An older version of the game keeps no rows; if it was played meanwhile, this one differs.
    (!newest || sameRow(newest, rows.get(newest.slot)));
  return right ? [...rows.values()].sort(newestFirst) : readRows();
}

/**
 * Compares the rows shown with the saves themselves, one after the other, and gives the right rows
 * if any differs (else null). Only an older version of the game, open in another tab, can bring
 * that about: it writes a save anew without a word to the rows. Stops when `wanted` says no.
 */
export async function recheckSaves(
  shown: readonly SaveRow[],
  wanted: () => boolean,
): Promise<SaveRow[] | null> {
  for (const row of shown) {
    if (!wanted()) return null;
    // (One that the browser cannot read stays in the list: loading it says so.)
    const save = await getSave(row.slot).catch(() => row);
    if (!save || !sameRow(save, row)) return readRows();
  }
  return null;
}

/** The names of all saves. */
export async function saveNames(): Promise<string[]> {
  return (await (await begin('readonly')).store.getAllKeys()) as string[];
}

export async function getSave(slot: string): Promise<StoredSave | undefined> {
  return (await (await begin('readonly')).store.get(slot)) as StoredSave | undefined;
}

/**
 * Finds the save that a list showed as `row`, wherever it lies by now. (Storing an autosave moves
 * the one before it to the place of the oldest; an older version of the game moves them all. So
 * whoever clicked on a row a moment later got, or deleted, another save than the one shown.) Null
 * if it is gone; without `save` if the browser cannot read it.
 */
async function find(
  row: SaveRow,
): Promise<{ slot: string; save?: StoredSave; why?: unknown } | null> {
  const others = isAutosave(row.slot) ? AUTOSAVE_SLOTS.filter((slot) => slot !== row.slot) : [];
  for (const slot of [row.slot, ...others]) {
    try {
      const save = await getSave(slot);
      if (save && sameSave(save, row)) return { slot, save };
    } catch (why) {
      // Which save that is, only its row can tell.
      const kept = keptRows().get(slot);
      if (kept ? sameSave(kept, row) : slot === row.slot) return { slot, why };
    }
  }
  return null;
}

/** The save that a list showed as `row`; undefined if it is gone, an error if it is unreadable. */
export async function getListed(row: SaveRow): Promise<StoredSave | undefined> {
  const found = await find(row);
  if (found && !found.save) throw found.why;
  return found?.save;
}

/**
 * Whatever changes the saves goes one after another: two at once would each take the other's row
 * for its own, and an autosave would find the other's save when reading back.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = writing.then(work);
  writing = mine.catch(() => undefined);
  return mine;
}
let writing: Promise<unknown> = Promise.resolve();

export function putSave(save: StoredSave): Promise<void> {
  return inTurn(async () => {
    const d = await db();
    // (Over an autosave: `storeAutosave` relies on the rows of all five as long as it finds them.)
    changeRows(isAutosave(save.slot) ? AUTOSAVE_SLOTS : [save.slot]);
    await d.put(STORE, save);
    changeRows([], [rowOf(save)]);
  });
}

export function deleteSave(slot: string): Promise<void> {
  return inTurn(async () => {
    const d = await db();
    changeRows([slot]);
    await d.delete(STORE, slot);
  });
}

/** Deletes the save that a list showed as `row`, and no other: nothing if it is gone. */
export function deleteListed(row: SaveRow): Promise<void> {
  return inTurn(async () => {
    const found = await find(row);
    if (!found) return;
    const { store, done } = await begin('readwrite');
    if (found.save) {
      // (Looked at once more, now that no other tab can move it.)
      const there = (await store.get(found.slot)) as StoredSave | undefined;
      if (!there || !sameSave(there, row)) return;
    }
    changeRows([found.slot]);
    await Promise.all([store.delete(found.slot), done]);
  });
}

/**
 * Phase 16a: five rolling autosaves. 'autosave' is always the newest, so that whoever asks for it
 * by name (an older version of the game too) gets the right one. Speed pass 5: the names of the
 * other four say nothing about their age any more; that is told by their dates.
 */
export const AUTOSAVE_SLOTS = [
  'autosave',
  'autosave-2',
  'autosave-3',
  'autosave-4',
  'autosave-5',
] as const;

const isAutosave = (slot: string) => (AUTOSAVE_SLOTS as readonly string[]).includes(slot);

/** The autosaves themselves, newest first (without any that the browser cannot read). */
export async function autosaves(): Promise<StoredSave[]> {
  const rank = (s: StoredSave) => (s.slot === AUTOSAVE_SLOTS[0] ? 0 : 1);
  return (await readable(AUTOSAVE_SLOTS)).sort((a, b) => rank(a) - rank(b) || newestFirst(a, b));
}

/**
 * Writes a new autosave in one transaction; the one that was the newest takes the place of the
 * oldest of the other four. (Speed pass 5: before, every one of them moved down a place, so each
 * turn read and wrote whole saves nine times.) Then reads it back: false if what is stored is not
 * what was written.
 */
export function putAutosave(save: Omit<StoredSave, 'slot'>): Promise<boolean> {
  return inTurn(async () => {
    try {
      return await storeAutosave(save);
    } catch (e) {
      // If the browser cannot read one of those there are, it is lost: its place is free. (Before,
      // the game stored no autosave any more from then on, and said nothing.)
      const lost = await unreadable();
      if (!lost.length) throw e;
      return storeAutosave(save, lost);
    }
  });
}

/** The places of the autosaves that are there and cannot be read. */
async function unreadable(): Promise<string[]> {
  const lost: string[] = [];
  for (const slot of AUTOSAVE_SLOTS) await getSave(slot).catch(() => lost.push(slot));
  return lost;
}

async function storeAutosave(
  save: Omit<StoredSave, 'slot'>,
  lost: readonly string[] = [],
): Promise<boolean> {
  const [first, ...places] = AUTOSAVE_SLOTS;
  const { store, done } = await begin('readwrite');
  const read = (slot: string) => store.get(slot) as Promise<StoredSave | undefined>;
  const [all, last] = await Promise.all([
    store.getAllKeys() as Promise<string[]>,
    lost.includes(first) ? undefined : read(first),
  ]);
  const names = all.filter((slot) => !lost.includes(slot));
  const older = places.filter((slot) => names.includes(slot));

  // How old the others are, their rows tell, as long as the newest is the one the rows know:
  // whoever stores an autosave, in another tab or with an older version of the game, changes that
  // one. Otherwise they are looked at themselves.
  const kept = keptRows();
  let rows = older.flatMap((slot) => kept.get(slot) ?? []);
  const known = !!last && sameRow(last, kept.get(first)) && rows.length === older.length;
  if (!known) rows = (await Promise.all(older.map(read))).flatMap((s) => (s ? rowOf(s) : []));
  const place =
    places.find((slot) => !names.includes(slot)) ?? [...rows].sort(newestFirst).at(-1)!.slot;

  // The dates tell the order, so a new autosave is later than the others even if the computer's
  // clock was put back.
  const latest = [last, ...rows].reduce((d, s) => (s && s.savedAt > d ? s.savedAt : d), '');
  const newest: StoredSave = { ...save, savedAt: laterThan(latest, save.savedAt), slot: first };
  const moved = last && { ...last, slot: place };
  changeRows(moved ? [first, place] : [first]);
  await Promise.all([store.put(newest), moved && store.put(moved), done]);
  changeRows([], [...(known ? [] : rows), ...(moved ? [rowOf(moved)] : []), rowOf(newest)]);

  const back = await getSave(first);
  return !!back && sameBytes(back.bytes, save.bytes);
}

/** `date`, or just after `other` if that is not earlier (both as `toISOString` writes them). */
function laterThan(other: string, date: string): string {
  if (date > other) return date;
  const next = Date.parse(other) + 1;
  // (A damaged date is no date to go by.)
  return next < 8.64e15 ? new Date(next).toISOString() : date;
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
