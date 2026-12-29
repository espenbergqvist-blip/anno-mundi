import { openDB, type IDBPDatabase } from 'idb';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSaveName, type SaveRow, type StoredSave } from './saves.ts';
import type * as SavesModule from './saves.ts';
import { browserClasses, Disk, FakeLocalStorage } from './testing/browserStore.ts';

/** Phase 17a (M14): new saves are named {year}-{season}-{realm} and never overwrite by default. */
describe('default save names', () => {
  it('names a save by year, season and realm', () => {
    expect(defaultSaveName(1043, 'Summer', 'Byzantium', [])).toBe('1043-Summer-Byzantium');
  });
  it('leaves the season out at one turn a year', () => {
    expect(defaultSaveName(1043, null, 'Byzantium', [])).toBe('1043-Byzantium');
  });
  it('adds a number when the name is taken', () => {
    const taken = ['1043-Summer-Byzantium', '1043-Summer-Byzantium-2', 'autosave'];
    expect(defaultSaveName(1043, 'Summer', 'Byzantium', taken)).toBe('1043-Summer-Byzantium-3');
  });
});

/**
 * Speed pass 5: an autosave no longer moves whole saves about, and the lists are shown from rows
 * kept beside the store. The browser's store is a stand-in here (`testing/browserStore.ts`).
 */
type Saves = typeof SavesModule;
let disk: Disk;
let beside: FakeLocalStorage;

/** The game in a tab of its own. */
async function tab(version = 'today'): Promise<Saves> {
  vi.resetModules();
  vi.stubGlobal('__GAME_VERSION__', version);
  return import('./saves.ts');
}

const minute = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString();
/** A save of this turn, made in that minute. */
const auto = (turn: number, savedAt = minute(turn)) => ({
  turn,
  year: 1000 + turn,
  season: turn % 2 ? ('winter' as const) : ('summer' as const),
  hash: `hash of turn ${turn}`,
  savedAt,
  bytes: Uint8Array.from({ length: 50 }, (_, i) => turn * i),
});
/** (Half a minute later than an autosave of the same turn.) */
const byHand = (slot: string, turn: number, savedAt = minute(turn + 0.5)): StoredSave => ({
  slot,
  ...auto(turn, savedAt),
});

const stored = () => [...disk.stores.get('saves')!.records.values()] as StoredSave[];
const latestFirst = <T extends { savedAt: string }>(all: T[]) =>
  all.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
/** The turns of the autosaves there are, latest first by their dates. */
const kept = () =>
  latestFirst(stored().filter((s) => s.slot.startsWith('autosave'))).map((s) => s.turn);
const places = () =>
  stored()
    .map((s) => `${s.slot}:${s.turn}`)
    .sort()
    .join(' ');
/** What a list must show: the saves as they are, latest first. */
const asStored = (): SaveRow[] =>
  latestFirst(stored().map(({ slot, turn, year, season, hash, savedAt }) => ({ slot, turn, year, season, hash, savedAt }))); // prettier-ignore

/** The rows kept beside the store. */
const keptBeside = (): SaveRow[] =>
  (JSON.parse(beside.getItem('anno-mundi.saves') ?? '{"rows":[]}') as { rows: SaveRow[] }).rows;
/** No row tells anything else than the store has (rows may be missing). */
const rowsAreTrue = () => expect(asStored()).toEqual(expect.arrayContaining(keptBeside()));
/** Lets this much more happen; by itself, everything that has been begun. */
const settled = async (tasks = 80) => {
  for (let i = 0; i < tasks; i++) await new Promise((resolve) => setImmediate(resolve));
};

/** How the versions before speed pass 5 stored an autosave: all five move down a place. */
const PLACES = ['autosave', 'autosave-2', 'autosave-3', 'autosave-4', 'autosave-5'];
async function asBefore(d: IDBPDatabase, save: Omit<StoredSave, 'slot'>): Promise<void> {
  const tx = d.transaction('saves', 'readwrite');
  for (let i = PLACES.length - 1; i > 0; i--) {
    const prev = (await tx.store.get(PLACES[i - 1]!)) as StoredSave | undefined;
    if (prev) await tx.store.put({ ...prev, slot: PLACES[i]! });
  }
  await tx.store.put({ ...save, slot: PLACES[0] });
  await tx.done;
}
/** An older version of the game, open in a tab of its own. */
const olderVersion = () =>
  openDB('anno-mundi', 2, {
    upgrade(d) {
      d.createObjectStore('saves', { keyPath: 'slot' });
      d.createObjectStore('hall', { keyPath: 'id' });
    },
  });

function newBrowser(): void {
  disk = new Disk();
  beside = new FakeLocalStorage();
  vi.stubGlobal('indexedDB', disk.indexedDB);
  vi.stubGlobal('localStorage', beside);
}
beforeAll(() => {
  for (const [name, value] of Object.entries(browserClasses)) vi.stubGlobal(name, value);
});
beforeEach(newBrowser);
afterAll(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('five rolling autosaves without moving them all', () => {
  it('keeps the same five as before, however many there were', async () => {
    for (let there = 0; there <= 5; there++) {
      newBrowser();
      const old = await olderVersion();
      for (let turn = 1; turn <= there; turn++) await asBefore(old, auto(turn));
      const wanted = kept();
      expect(wanted).toHaveLength(there);
      const saves = await tab();
      for (let turn = there + 1; turn <= there + 12; turn++) {
        expect(await saves.putAutosave(auto(turn))).toBe(true);
        wanted.unshift(turn);
        expect(kept()).toEqual(wanted.slice(0, 5));
        // Whoever asks for the newest by its name gets it, whole.
        expect(await saves.getSave('autosave')).toEqual({ ...auto(turn), slot: 'autosave' });
        expect((await saves.autosaves()).map((s) => s.turn)).toEqual(wanted.slice(0, 5));
        for (const s of stored()) expect(s).toEqual({ ...auto(s.turn), slot: s.slot });
        expect(await saves.listSaves()).toEqual(asStored());
      }
    }
  });

  it('fills the free places first, then takes that of the oldest', async () => {
    const saves = await tab();
    const seen: string[] = [];
    for (let turn = 1; turn <= 10; turn++) {
      await saves.putAutosave(auto(turn));
      seen.push(places());
    }
    expect(seen[4]).toBe('autosave-2:1 autosave-3:2 autosave-4:3 autosave-5:4 autosave:5');
    expect(seen[5]).toBe('autosave-2:5 autosave-3:2 autosave-4:3 autosave-5:4 autosave:6');
    expect(seen[9]).toBe('autosave-2:9 autosave-3:6 autosave-4:7 autosave-5:8 autosave:10');
    await saves.deleteSave('autosave-4');
    await saves.putAutosave(auto(11));
    expect(places()).toBe('autosave-2:9 autosave-3:6 autosave-4:10 autosave-5:8 autosave:11');
    // Without a newest there is nothing to move, and nothing falls off.
    await saves.deleteSave('autosave');
    await saves.putAutosave(auto(12));
    expect(places()).toBe('autosave-2:9 autosave-3:6 autosave-4:10 autosave-5:8 autosave:12');
  });

  it('reads one save and writes two', async () => {
    const old = await olderVersion();
    for (let turn = 1; turn <= 5; turn++) await asBefore(old, auto(turn));
    const saves = await tab();
    // The first time it has to look how old the others are; then their rows tell.
    await saves.putAutosave(auto(6));
    for (let turn = 7; turn <= 12; turn++) {
      disk.log = [];
      await saves.putAutosave(auto(turn));
      // (The last is the reading back.)
      expect(disk.log).toEqual(['getAllKeys', 'get', 'put', 'put', 'get']);
    }
  });

  it('leaves a store that yesterday\u2019s version of the game goes on with', async () => {
    const saves = await tab();
    await saves.putSave(byHand('by hand', 3));
    for (let turn = 1; turn <= 7; turn++) await saves.putAutosave(auto(turn));
    expect(disk.version).toBe(2);
    for (const s of stored())
      expect(Object.keys(s).sort()).toEqual(
        ['bytes', 'hash', 'savedAt', 'season', 'slot', 'turn', 'year'], // prettier-ignore
      );
    const old = await olderVersion();
    for (let turn = 8; turn <= 12; turn++) await asBefore(old, auto(turn));
    expect(kept()).toEqual([12, 11, 10, 9, 8]);
  });

  it('finds the oldest when an older version has moved them meanwhile', async () => {
    const saves = await tab();
    const old = await olderVersion();
    let wanted: number[] = [];
    let turn = 0;
    // (Each figure: so many autosaves by the older version after one by this one.)
    for (const between of [0, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 1, 1, 3, 0, 5, 0, 0, 0, 0, 0, 0]) {
      await saves.putAutosave(auto(++turn));
      // The newest is always added, and only the oldest of the others ever falls off.
      wanted = [turn, ...wanted].slice(0, 5);
      expect(kept()).toEqual(wanted);
      for (let i = 0; i < between; i++) await asBefore(old, auto(++turn));
      // (That one lets go of whatever stands in the last place.)
      wanted = kept();
      expect(wanted).toHaveLength(Math.min(5, turn));
      expect(wanted[0]).toBe(turn);
      expect((await saves.getSave('autosave'))?.turn).toBe(turn);
    }
    // Nor do its rows mislead when the newest was deleted since.
    await asBefore(old, auto(++turn));
    await saves.deleteSave('autosave');
    wanted = kept();
    for (let i = 0; i < 4; i++) {
      await saves.putAutosave(auto(++turn));
      wanted = [turn, ...wanted].slice(0, 5);
      expect(kept()).toEqual(wanted);
    }
  });

  it('keeps them in order when the clock was put back', async () => {
    const saves = await tab();
    const old = await olderVersion();
    for (let turn = 1; turn <= 4; turn++) await saves.putAutosave(auto(turn, minute(500 + turn)));
    for (let turn = 5; turn <= 6; turn++) await saves.putAutosave(auto(turn, minute(turn)));
    expect(kept()).toEqual([6, 5, 4, 3, 2]);
    // An older version writes the date as the clock has it; the next one is later than all.
    await asBefore(old, auto(7, minute(7)));
    await saves.putAutosave(auto(8, minute(8)));
    expect(kept()[0]).toBe(8);
    for (let turn = 9; turn <= 13; turn++) await saves.putAutosave(auto(turn, minute(turn)));
    expect(kept()).toEqual([13, 12, 11, 10, 9]);
    // A date that is none does not stop the autosaves.
    await saves.putSave(byHand('autosave', 20, 'what?'));
    expect(await saves.putAutosave(auto(21))).toBe(true);
    expect(await saves.putAutosave(auto(22))).toBe(true);
    expect((await saves.getSave('autosave'))?.turn).toBe(22);
  });

  it('a save by hand under the name of an autosave counts by its date', async () => {
    const saves = await tab();
    for (let turn = 1; turn <= 6; turn++) await saves.putAutosave(auto(turn));
    const [oldest] = latestFirst(stored()).slice(-1);
    await saves.putSave(byHand(oldest!.slot, 7));
    for (let turn = 8; turn <= 10; turn++) await saves.putAutosave(auto(turn));
    expect(kept()).toEqual([10, 9, 8, 7, 6]);
    expect(await saves.listSaves()).toEqual(asStored());
  });

  it('is all or nothing when the store is full', async () => {
    const saves = await tab();
    await saves.putSave(byHand('by hand', 3));
    for (let turn = 1; turn <= 7; turn++) await saves.putAutosave(auto(turn));
    const before = places();
    for (const [what, times] of [
      ['put', 1],
      ['put', 2],
      ['complete', 1],
    ] as const) {
      let n = 0;
      disk.fails = (asked) => {
        if (asked === what && ++n === times) throw new DOMException('Full.', 'QuotaExceededError');
      };
      await expect(saves.putAutosave(auto(8))).rejects.toThrow('Full.');
      n = times - 1;
      await expect(saves.putSave(byHand('by hand', 9))).rejects.toThrow('Full.');
      disk.fails = () => undefined;
      expect(places()).toBe(before);
      expect(await saves.listSaves()).toEqual(asStored());
      expect((await saves.autosaves()).map((s) => s.turn)).toEqual([7, 6, 5, 4, 3]);
    }
    await saves.putAutosave(auto(8));
    expect(kept()).toEqual([8, 7, 6, 5, 4]);
    expect(await saves.listSaves()).toEqual(asStored());
  });

  it('is all or nothing when the tab is closed, whatever the moment', async () => {
    const seen = new Set<string>();
    for (let events = 0; ; events++) {
      newBrowser();
      const old = await olderVersion();
      for (let turn = 1; turn <= 5; turn++) await asBefore(old, auto(turn));
      const closing = await tab();
      for (let turn = 6; turn <= 7; turn++) await closing.putAutosave(auto(turn));
      let done = false;
      const mine = disk.tabs.at(-1)!;
      mine.closesAfter = events;
      void closing.putAutosave(auto(8)).then(() => (done = true));
      await settled();
      rowsAreTrue();

      const saves = await tab();
      expect(kept()).toEqual(expect.arrayContaining([7, 6, 5, 4]));
      expect([3, 8]).toContain(kept().find((turn) => turn < 4 || turn > 7));
      expect(kept()).toHaveLength(5);
      seen.add(`${kept()[0]}`);
      expect(await saves.listSaves()).toEqual(asStored());
      await saves.putAutosave(auto(9));
      expect(kept().slice(0, 4)).toEqual(kept().includes(8) ? [9, 8, 7, 6] : [9, 7, 6, 5]);
      expect(await saves.listSaves()).toEqual(asStored());
      if (done) break;
    }
    expect([...seen].sort()).toEqual(['7', '8']);
  });

  it('two at once, from one tab or two, both count', async () => {
    const [one, two] = [await tab(), await tab()];
    const three = [one, one, one].map((saves, i) => saves.putAutosave(auto(i + 1)));
    expect(await Promise.all(three)).toEqual([true, true, true]);
    expect(kept()).toEqual([3, 2, 1]);
    for (let turn = 4; turn < 40; turn += 2) {
      await Promise.all([one.putAutosave(auto(turn)), two.putAutosave(auto(turn + 1))]);
      const five = kept();
      expect(new Set(five.slice(0, 2))).toEqual(new Set([turn, turn + 1]));
      expect([...five].sort((a, b) => b - a)).toEqual(
        Array.from({ length: Math.min(5, turn + 1) }, (_, i) => turn + 1 - i),
      );
      expect(await one.listSaves()).toEqual(asStored());
      expect(await two.listSaves()).toEqual(asStored());
    }
  });

  it('says so when what is stored is not what was written', async () => {
    const saves = await tab();
    await saves.putAutosave(auto(1));
    const records = () => disk.stores.get('saves')!.records;
    disk.fails = (what) => {
      if (what === 'get' && records().size > 1) (records().get('autosave') as StoredSave).bytes[7] = 99; // prettier-ignore
    };
    expect(await saves.putAutosave(auto(2))).toBe(false);
    disk.fails = () => undefined;
    expect(await saves.putAutosave(auto(3))).toBe(true);
  });
});

describe('the list of saves without reading them', () => {
  it('shows what a full reading would, after every kind of change', async () => {
    const saves = await tab();
    expect(await saves.listSaves()).toEqual([]);
    let turn = 0;
    const overAutosave = () => saves.putSave(byHand('autosave', ++turn));
    const steps: (() => Promise<unknown>)[] = [
      () => saves.putAutosave(auto(++turn)),
      () => saves.putSave(byHand('1043-Summer-Byzantium', ++turn)),
      () => saves.putAutosave(auto(++turn)),
      () => saves.putSave(byHand('another \u201cname\u201d', ++turn)),
      () => saves.putSave(byHand('1043-Summer-Byzantium', ++turn)),
      ...Array.from({ length: 7 }, () => () => saves.putAutosave(auto(++turn))),
      () => saves.deleteSave('another \u201cname\u201d'),
      () => saves.deleteSave('autosave-3'),
      () => saves.putAutosave(auto(++turn)),
      () => saves.deleteSave('autosave'),
      overAutosave,
      () => saves.putAutosave(auto(++turn)),
      () => saves.deleteSave('no such save'),
    ];
    for (const step of steps) {
      await step();
      disk.log = [];
      expect(await saves.listSaves()).toEqual(asStored());
      expect(await saves.recheckSaves(await saves.listSaves(), () => true)).toBeNull();
      // (After that one the ages of the others are looked up again.)
      expect(disk.log.includes('getAll')).toBe(step === overAutosave);
    }
    // Only the newest autosave is looked at, and for the names none at all.
    disk.log = [];
    await saves.listSaves();
    expect(disk.log).toEqual(['getAllKeys', 'get']);
    disk.log = [];
    expect((await saves.saveNames()).sort()).toEqual(asStored().map((s) => s.slot).sort()); // prettier-ignore
    expect(disk.log).toEqual(['getAllKeys']);
  });

  it('reads everything when the rows are missing or not to be trusted, and makes them anew', async () => {
    const old = await olderVersion();
    for (let turn = 1; turn <= 5; turn++) await asBefore(old, auto(turn));
    await old.put('saves', byHand('by hand', 3));
    const saves = await tab();
    const KEY = 'anno-mundi.saves';
    const full = async (game = saves) => {
      disk.log = [];
      expect(await game.listSaves()).toEqual(asStored());
      return disk.log.includes('getAll');
    };
    expect(await full()).toBe(true); // a store by an older version
    expect(await full()).toBe(false);
    const good = beside.getItem(KEY)!;
    const { version, rows } = JSON.parse(good) as { version: string; rows: SaveRow[] };
    for (const bad of [
      null,
      '',
      'null',
      '[]',
      '{"version":"today"}',
      good.slice(0, -7),
      JSON.stringify({ version: 'yesterday', rows }),
      JSON.stringify({ version, rows: rows.slice(1) }),
      JSON.stringify({ version, rows: [...rows, { ...rows[0], slot: 'gone' }] }),
      JSON.stringify({ version, rows: [...rows.slice(0, -1), { ...rows.at(-1), slot: 'x' }] }),
      JSON.stringify({ version, rows: [...rows.slice(0, -1), { ...rows.at(-1), turn: '3' }] }),
      JSON.stringify({ version, rows: [...rows.slice(1), null] }),
      JSON.stringify({ version, rows: rows.map((r) => ({ ...r, turn: r.turn - 1 })) }),
    ]) {
      if (bad === null) beside.removeItem(KEY);
      else beside.setItem(KEY, bad);
      expect(await full(), String(bad)).toBe(true);
      expect(await full()).toBe(false);
    }
    // Another version of the game does not go by the rows of this one, nor this one by its rows.
    const next = await tab('tomorrow');
    expect(await full(next)).toBe(true);
    expect(await full(next)).toBe(false);
    vi.stubGlobal('__GAME_VERSION__', 'today');
    expect(await full(saves)).toBe(true);
    // Where nothing can be kept beside the store it is as before.
    for (const [i, refuses] of (['write', 'all'] as const).entries()) {
      beside.refuses = refuses;
      await saves.putSave(byHand('by hand', 4 + i));
      expect(await full()).toBe(true);
      await saves.putAutosave(auto(10 + i));
      expect(await full()).toBe(true);
      expect(await full()).toBe(true);
      beside.refuses = null;
      expect(await full()).toBe(true);
      expect(await full()).toBe(false);
    }
  });

  it('sees what an older version of the game wrote in between', async () => {
    const saves = await tab();
    const old = await olderVersion();
    for (let turn = 1; turn <= 6; turn++) await saves.putAutosave(auto(turn));
    await saves.putSave(byHand('by hand', 3));
    expect(await saves.listSaves()).toEqual(asStored());
    // An autosave, a new save and a deleted one are seen at once.
    await asBefore(old, auto(7));
    expect(await saves.listSaves()).toEqual(asStored());
    await old.put('saves', byHand('new by hand', 8));
    expect(await saves.listSaves()).toEqual(asStored());
    await old.delete('saves', 'autosave-4');
    expect(await saves.listSaves()).toEqual(asStored());
    // One written anew under its old name cannot be: it is found by reading them all, one by one.
    await old.put('saves', byHand('by hand', 9));
    const shown = await saves.listSaves();
    expect(shown.find((s) => s.slot === 'by hand')?.turn).toBe(3);
    expect(await saves.recheckSaves(shown, () => false)).toBeNull();
    expect(await saves.recheckSaves(shown, () => true)).toEqual(asStored());
    expect(await saves.listSaves()).toEqual(asStored());
    // Nor does a save that is gone meanwhile stay in the list.
    const before = await saves.listSaves();
    await old.delete('saves', 'by hand');
    expect(await saves.recheckSaves(before, () => true)).toEqual(asStored());
  });

  it('is right however a reading and a writing meet', async () => {
    const [one, two] = [await tab(), await tab()];
    for (const [i, slot] of ['a', 'b', 'c'].entries()) await one.putSave(byHand(slot, i));
    let turn = 3;
    for (const writer of [one, two])
      for (const missing of [false, true])
        for (const first of ['reading', 'writing']) {
          if (missing) beside.removeItem('anno-mundi.saves');
          const before = asStored();
          const read = () => one.listSaves();
          const write = () => writer.putSave(byHand('b', ++turn));
          const [a, b] = first === 'reading' ? [read(), write()] : [write(), read()];
          const list = (await (first === 'reading' ? a : b)) as SaveRow[];
          await Promise.all([a, b]);
          // (It shows the store as it was before the writing or after it, never a mixture.)
          expect([before, asStored()]).toContainEqual(list);
          if (first === 'writing') expect(list).toEqual(asStored());
          rowsAreTrue();
          expect(await one.listSaves()).toEqual(asStored());
        }
  });

  it('keeps no row that another tab made untrue before it was closed', async () => {
    // (Closed after 0 to 3 more events, the writing begun at any moment of the reading.)
    for (let moment = 0; moment < 12; moment++)
      for (let events = 0; events < 4; events++) {
        newBrowser();
        const [one, two] = [await tab(), await tab()];
        for (const [i, slot] of ['a', 'b', 'c'].entries()) await two.putSave(byHand(slot, i));
        await one.listSaves();
        beside.removeItem('anno-mundi.saves');
        const list = one.listSaves();
        await settled(moment);
        disk.tabs[0]!.closesAfter = events;
        void two.putSave(byHand('b', 9));
        await settled();
        await list;
        rowsAreTrue();
        expect(await one.listSaves()).toEqual(asStored());
      }
  });

  it('is shown even if the browser cannot read the newest autosave', async () => {
    const saves = await tab();
    for (let turn = 1; turn <= 6; turn++) await saves.putAutosave(auto(turn));
    const shown = asStored();
    let n = 0;
    disk.fails = (what) => {
      if (what === 'get' && ++n % 5 === 1) throw new DOMException('Too large.', 'DataError');
    };
    expect(await saves.listSaves()).toEqual(shown);
    // Nor does it keep the others from being tried when a good one is looked for.
    n = 0;
    expect((await saves.autosaves()).map((s) => s.turn)).toEqual([5, 4, 3, 2]);
  });
});

/** Found by the review of speed pass 5: a list may be older than the store when it is clicked. */
describe('a row stands for the save it showed', () => {
  const lost = (before: number[]) => before.filter((turn) => !kept().includes(turn));

  it('is deleted and loaded itself, at every moment round the storing of an autosave', async () => {
    const seen = new Set<string>();
    for (let wait = 0; wait <= 40; wait++) {
      for (const row of [0, 2, 4]) {
        newBrowser();
        const saves = await tab();
        for (let turn = 1; turn <= 7; turn++) await saves.putAutosave(auto(turn));
        const shown = await saves.listSaves();
        expect(shown.map((r) => r.turn)).toEqual([7, 6, 5, 4, 3]);
        const mine = shown[row]!;
        let over = false;
        const writing = saves.putAutosave(auto(8)).then(() => (over = true));
        await settled(wait);
        seen.add(over ? 'after' : 'during');
        // The oldest has gone by itself when the new one is there; all others are found.
        const loaded = await saves.getListed(mine);
        if (mine.turn > 3) expect(loaded?.turn).toBe(mine.turn);
        else expect([3, undefined]).toContain(loaded?.turn);
        await saves.deleteListed(mine);
        await writing;
        expect(kept()[0]).toBe(8);
        expect(new Set([3, ...lost([7, 6, 5, 4])])).toEqual(new Set([3, mine.turn]));
        expect(await saves.listSaves()).toEqual(asStored());
      }
    }
    expect([...seen].sort()).toEqual(['after', 'during']);
  });

  it('is found where an older version of the game has moved it', async () => {
    const saves = await tab();
    for (let turn = 1; turn <= 6; turn++) await saves.putAutosave(auto(turn));
    const shown = await saves.listSaves();
    const old = await olderVersion();
    await asBefore(old, auto(7));
    // (It lets the one in the last place fall off, whichever that is.)
    const there = kept();
    expect(there).toEqual(expect.arrayContaining([7, 6, 5]));
    for (const row of shown)
      expect((await saves.getListed(row))?.turn).toBe(
        there.includes(row.turn) ? row.turn : undefined,
      );
    await saves.deleteListed(shown[1]!);
    expect(kept()).toEqual(there.filter((turn) => turn !== 5));
  });

  it('is left alone when another save has taken its name', async () => {
    const [here, there] = [await tab(), await tab()];
    await here.putSave(byHand('mine', 3));
    await here.putSave(byHand('other', 4));
    const row = (await here.listSaves()).find((r) => r.slot === 'mine')!;
    await there.putSave(byHand('mine', 9));
    expect(await here.getListed(row)).toBeUndefined();
    await here.deleteListed(row);
    expect(places()).toBe('mine:9 other:4');
    const now = (await here.listSaves()).find((r) => r.slot === 'mine')!;
    await here.deleteListed(now);
    expect(places()).toBe('other:4');
    expect(await here.listSaves()).toEqual(asStored());
  });
});

/** Also from that review: "Failed to read large IndexedDB value", a save's file lost on the disk. */
describe('a save that the browser can no longer read', () => {
  /** The turns of the autosaves that can be read. */
  const good = async (saves: Saves) => (await saves.autosaves()).map((s) => s.turn);

  it('does not keep later autosaves from being stored, whichever it is', async () => {
    for (const slot of ['autosave', 'autosave-2', 'autosave-3', 'autosave-4', 'autosave-5']) {
      newBrowser();
      const saves = await tab();
      for (let turn = 1; turn <= 5; turn++) await saves.putAutosave(auto(turn));
      const turn = (await saves.getSave(slot))!.turn;
      disk.lose('saves', slot);
      const left = [5, 4, 3, 2, 1].filter((x) => x !== turn);
      expect(await good(saves)).toEqual(left);
      // A new one takes its place if it was the newest; otherwise that of the oldest, as always.
      expect(await saves.putAutosave(auto(6))).toBe(true);
      expect(await good(saves)).toEqual([6, ...(turn === 5 ? left : left.filter((x) => x > 1))]);
      // Five turns later all five are good again.
      for (let next = 7; next <= 10; next++) expect(await saves.putAutosave(auto(next))).toBe(true);
      expect(await good(saves)).toEqual([10, 9, 8, 7, 6]);
      expect(await saves.listSaves()).toEqual(asStored());
    }
  });

  it('is told as such when it is loaded, and can be deleted', async () => {
    const saves = await tab();
    for (let turn = 1; turn <= 5; turn++) await saves.putAutosave(auto(turn));
    const shown = await saves.listSaves();
    disk.lose('saves', 'autosave');
    expect(await saves.recheckSaves(shown, () => true)).toBeNull();
    await expect(saves.getListed(shown[0]!)).rejects.toThrow('Failed to read');
    expect((await saves.getListed(shown[1]!))?.turn).toBe(4);
    await saves.deleteListed(shown[0]!);
    expect((await saves.listSaves()).map((r) => r.turn)).toEqual([4, 3, 2, 1]);
    expect(await good(saves)).toEqual([4, 3, 2, 1]);
  });

  it('does not hide the others from a newer version of the game', async () => {
    const saves = await tab();
    await saves.putSave(byHand('by hand', 3));
    for (let turn = 1; turn <= 5; turn++) await saves.putAutosave(auto(turn));
    disk.lose('saves', 'autosave');
    const newer = await tab('tomorrow');
    expect((await newer.listSaves()).map((r) => r.turn)).toEqual([4, 3, 3, 2, 1]);
    expect(await newer.putAutosave(auto(6))).toBe(true);
    expect(await newer.listSaves()).toEqual(asStored());
  });
});
