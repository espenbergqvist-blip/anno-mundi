/**
 * The game's worker as the page uses it (speed pass 4, December 2026). The next turn is worked out
 * ahead, in bites, while the player is still thinking, and the autosave is packed the same way.
 * Whatever the moment End turn is pressed, whatever is asked or ordered meanwhile, the game must
 * play out exactly as if every turn were worked out when it ends.
 */
import * as Comlink from 'comlink';
import { readFileSync } from 'node:fs';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  Budget,
  aiSettingsFrom,
  courtSettingsFrom,
  decideAgents,
  decideCourt,
  decideDiplomacy,
  decideEconomy,
  decideMilitary,
  diplomacySettingsFrom,
  militarySettingsFrom,
  planPolicies,
  playTurn,
  policySettingsFrom,
} from '@anno/ai';
import {
  applyCommands,
  contactsOf,
  findPath,
  hashState,
  isSea,
  makeSave,
  readSave,
  snowTiers,
  type Command,
  type GameState,
  type World,
} from '@anno/sim';
import { concerns } from './concern.ts';
import { loadBakedMap } from '../../../tools/lib/bakedMap.ts';
import { loadWorld } from '../../../tools/lib/world.ts';
import type { GameData } from '../../../tools/lib/loadData.ts';
import type { WorkerApi } from './worker.ts';

const ME = 'byzantium';
let worker: Comlink.Remote<WorkerApi>;
let world: World;
let data: GameData;
let ports: MessageChannel;

/**
 * A bite of the worker's background work ends when it finds, after some step, that its time is up.
 * Here the dice say how long each step took: the bites end anywhere, but always in the same places,
 * however busy this computer is. (The time limits below are long, because a test that is given up
 * goes on, and gives its orders to the worker of the next one.)
 */
let clock = 0;
let seed = 5;
/** 0 to n - 1. */
const dice = (n: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16) % n;
const step = () => [0, 0, 0, 0, 0, 0, 0, 1, 4, 9][dice(10)]!;

beforeAll(async () => {
  // The worker listens on its global scope; here that is one end of a channel.
  ports = new MessageChannel();
  const scope = globalThis as unknown as Record<string, unknown>;
  scope['name'] = 'regional_slice';
  scope['addEventListener'] = ports.port1.addEventListener.bind(ports.port1);
  scope['removeEventListener'] = ports.port1.removeEventListener.bind(ports.port1);
  scope['postMessage'] = ports.port1.postMessage.bind(ports.port1);
  ports.port1.start();
  // The worker's quiet moments come when the tests say so.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(performance, 'now').mockImplementation(() => (clock += step()));
  await import('./worker.ts');
  worker = Comlink.wrap<WorkerApi>(ports.port2);
  ({ world, data } = loadWorld('regional_slice'));
  const { layers, meta } = loadBakedMap();
  await worker.init({
    terrain: layers.terrain,
    flags: layers.flags,
    region: layers.region,
    snowTier: snowTiers(
      layers.climate,
      layers.terrain,
      meta.terrain,
      data.balance['climate.snowWobbleTiles']!.value as number,
    ),
    distLand: layers.distLand,
    openOceanTens: Math.ceil((data.balance['map.openOceanKm']!.value as number) / 10),
  });
}, 60_000);

afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  ports.port1.close();
  ports.port2.close();
});

/** Lets the worker's quiet time pass, then gives it `bites` goes at its background work. */
function quiet(bites: number): void {
  for (let i = 0; i <= bites && vi.getTimerCount() > 0; i++) vi.advanceTimersToNextTimer();
}

/** An answer worked out in the background: lets the worker's bites run until it is there. */
async function worked<T>(answer: Promise<T>): Promise<T> {
  let done = false;
  void answer.finally(() => (done = true));
  while (!done) {
    vi.advanceTimersByTime(5);
    await new Promise((resolve) => setImmediate(resolve));
  }
  return answer;
}

/** The same turn by the plain rules, all at once (as the worker did it before speed pass 4). */
function byTheRules(start: GameState, orders: readonly Command[]): GameState {
  const b = data.balance;
  const given = applyCommands(world, start, orders).state;
  const plan = planPolicies(world, given, ME, policySettingsFrom(b));
  return playTurn(
    world,
    start,
    [...orders, ...plan.commands, { type: 'EndTurn', playerId: 'p1' }],
    aiSettingsFrom(b),
    undefined,
    militarySettingsFrom(b),
    courtSettingsFrom(b),
    diplomacySettingsFrom(b),
    new Set(),
  ).state;
}

const unpack = (bytes: Uint8Array): GameState => {
  const r = readSave(JSON.parse(strFromU8(gunzipSync(bytes))));
  if (!r.ok) throw new Error(r.reason);
  return r.save.state;
};

describe('the next turn worked out while the player is thinking', () => {
  it('plays out as by the plain rules, whenever End turn comes', async () => {
    await worker.newGame(7, 2, ME, 'hard');
    let state = unpack((await worker.save('test')).bytes);
    // How much of the turn is worked out ahead before each End turn: none, some, all.
    const bites = [0, 1, 3, 400, 0, 12, 400, 2, 40, 400];
    for (const [i, ahead] of bites.entries()) {
      const orders: Command[] = [];
      const give = async (cmd: Command) => {
        const r = await worker.command(cmd);
        if (r.ok) orders.push(cmd);
        return r.ok;
      };
      quiet(ahead);
      const towns = Object.keys(state.settlements).filter(
        (id) => state.settlements[id]!.owner === ME,
      );
      const town = towns[(i * 5) % towns.length]!;
      const mine = { factionId: ME, settlementId: town };
      // An order makes what was worked out so far worthless.
      expect(await give({ type: 'SetTaxRate', ...mine, rate: i % 2 === 0 ? 2 : 0 })).toBe(true);
      if (i % 3 === 1) await give({ type: 'QueueBuilding', ...mine, chain: 'roads' });
      if (i === 2) expect(await give({ type: 'SetPolicy', ...mine, policy: 'grow' })).toBe(true);
      quiet(ahead);
      // Questions in between are answered about the game as it stands.
      const detail = await worker.settlementDetail(town);
      expect(detail?.owner).toBe(ME);
      quiet(ahead);
      const turn = state.meta.turn;
      state = byTheRules(state, orders);
      const r = await worker.endTurn();
      expect(r.view.turn).toBe(turn + 1);
      // (Saves and the worker's own fingerprint also note whose turn it is.)
      expect(await worker.stateHash()).toBe(hashState(state));
    }
  }, 600_000);
});

describe('attempts at the next turn that are thrown away', () => {
  it('leave nothing behind, whatever kinds of orders come between them', async () => {
    const b = data.balance;
    const work = () => new Budget(100_000);
    // (With starting maps: what a realm knows of the world changes when maps are traded.)
    await worker.newGame(5, 2, ME, 'hard', 'long', [], true);
    let state = unpack((await worker.save('test')).bytes);
    let given = 0;
    for (let turn = 0; turn < 8; turn++) {
      const orders: Command[] = [];
      let now = state;
      const others = contactsOf(world, now, ME);
      const target = others[(turn * 3) % Math.max(1, others.length)];
      // The orders a computer player would give in the human's place, a map trade among them.
      const kinds: (() => Command[])[] = [
        () => (target ? [mapTrade(target)] : []),
        () => decideDiplomacy(world, now, ME, diplomacySettingsFrom(b), work()),
        () => decideCourt(world, now, ME, courtSettingsFrom(b), work()),
        () =>
          decideMilitary(world, now, ME, militarySettingsFrom(b), {
            targets: work(),
            resolves: work(),
          }),
        () => decideAgents(world, now, ME, courtSettingsFrom(b), work()),
        () => (turn % 2 ? decideEconomy(world, now, ME, aiSettingsFrom(b), work()) : []),
      ];
      for (const [i, kind] of kinds.entries()) {
        for (const cmd of kind()) {
          if (!(await worker.command(cmd)).ok) continue;
          orders.push(cmd);
          now = applyCommands(world, now, [cmd]).state;
          given++;
        }
        quiet([3, 40, 400, 0][(turn + i) % 4]!);
        await worker.diplomacy();
      }
      state = byTheRules(state, orders);
      await worker.endTurn();
      expect(await worker.stateHash()).toBe(hashState(state));
    }
    expect(given).toBeGreaterThan(30);
  }, 600_000);
});

/** Maps for maps, with some coin to make it welcome. */
function mapTrade(target: string): Command {
  return {
    type: 'ProposeDeal',
    factionId: ME,
    target,
    items: [{ kind: 'mapInfo' }, { kind: 'payment', from: ME, amount: 300, years: 0 }],
  };
}

describe('the autosave packed in the background', () => {
  it('holds the turn it was asked for, even when more turns end meanwhile', async () => {
    await worker.newGame(11, 2, ME);
    const wanted: string[] = [];
    const saves: Promise<{ bytes: Uint8Array; hash: string; turn: number }>[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await worker.endTurn();
      wanted.push(await worker.stateHash());
      saves.push(worker.save('test', true));
      // Answered at once, although the save is still being packed.
      expect((await worker.playableFactions()).length).toBeGreaterThan(0);
      expect(r.view.turn).toBe(i + 1);
    }
    for (const [i, s] of (await worked(Promise.all(saves))).entries()) {
      expect(s.turn).toBe(i + 1);
      expect(s.hash).toBe(wanted[i]);
      const file = JSON.parse(strFromU8(gunzipSync(s.bytes))) as { stateHash: string };
      expect(file.stateHash).toBe(wanted[i]);
      expect(hashState(unpack(s.bytes))).toBe(wanted[i]);
    }
  }, 600_000);
});

describe('the newest autosave made ready behind the title (speed pass 5)', () => {
  let first: Uint8Array;
  let second: Uint8Array;
  beforeAll(async () => {
    await worker.newGame(21, 2, ME);
    const orders = { type: 'SetTaxRate', factionId: ME, rate: 2 } as const;
    const town = scenarioTown();
    await worker.command({ ...orders, settlementId: town });
    await worker.endTurn();
    // Lists outside the state belong to a save too.
    await worker.addLedger([{ turn: 1, faction: ME, kind: 'war', text: '“é” 長安', mine: true }]);
    first = (await worker.save('test')).bytes;
    await worker.endTurn();
    second = (await worker.save('test')).bytes;
  }, 600_000);
  const scenarioTown = () =>
    Object.keys(unpackedWorldTowns()).find((id) => unpackedWorldTowns()[id]!.owner1000 === ME)!;
  const unpackedWorldTowns = () => world.settlements as Record<string, { owner1000?: string }>;

  /** Everything the page gets, and how the game goes on, without the counter of changes. */
  const opened = async (load: () => Promise<Awaited<ReturnType<WorkerApi['load']>>>) => {
    const r = await load();
    if (!r.ok) return r;
    const { revision, ...view } = r.view;
    expect(revision).toBeGreaterThan(0);
    const ledger = await worker.ledgerOf(ME);
    const chronicle = await worker.chronicleOf(ME);
    const next = await worker.endTurn();
    return { ...r, view, ledger, chronicle, turn: next.view.turn, after: await worker.stateHash() };
  };
  /** The world behind the title, and the page handing over the newest autosave for it. */
  const title = () => worker.newGame(3, 2, ME, 'normal', 'long', [], false, { title: true });
  const prepare = async (file: Uint8Array) => {
    let text: Uint8Array | null = null;
    try {
      text = gunzipSync(file);
    } catch {
      // (A file that cannot be unpacked is not handed over.)
    }
    if (text) await worker.prepare(file, text);
  };
  /** How many long texts the work reads (a prepared save is not read again). */
  const texts = async (work: () => unknown): Promise<number> => {
    const parse = vi.spyOn(JSON, 'parse');
    const decode = vi.spyOn(TextDecoder.prototype, 'decode');
    try {
      await work();
      return (
        parse.mock.calls.filter(([text]) => typeof text === 'string' && text.length > 1000).length +
        decode.mock.calls.filter(([bytes]) => (bytes?.byteLength ?? 0) > 1000).length
      );
    } finally {
      parse.mockRestore();
      decode.mockRestore();
    }
  };

  it('opens exactly as a save read after the click, however far it is', async () => {
    const plain = await opened(() => worker.load(first));
    expect(plain).toMatchObject({ ok: true, migratedFrom: null });
    expect(await opened(() => worker.load(gunzipSync(first), true))).toEqual(plain);
    for (const bites of [0, 1, 4, 400]) {
      await title();
      await prepare(first);
      quiet(bites);
      expect(await opened(() => worker.load(first))).toEqual(plain);
    }
  }, 600_000);

  it('is read once: not again when the title comes back, nor by the load', async () => {
    await title();
    await prepare(first);
    expect(await texts(() => quiet(400))).toBeGreaterThan(2);
    // The world behind the title, and the same autosave handed over again, leave it as it is.
    await title();
    await prepare(first);
    expect(await texts(() => quiet(400))).toBe(0);
    expect(await texts(() => worker.load(first))).toBe(0);
    // Used once: whoever opens it again reads it again.
    expect(await texts(() => worker.load(first))).toBeGreaterThan(0);
  });

  it('is not begun once the player is in a game', async () => {
    const game = await worker.snapshot('test');
    const ways: (() => Promise<unknown>)[] = [
      () => worker.load(second),
      () => worker.newGame(3, 2, ME),
      () => worker.restore(game, 0),
    ];
    for (const way of ways) {
      await title();
      await way();
      await prepare(first);
      expect(await texts(() => quiet(5))).toBe(0);
      expect(await texts(() => worker.load(first))).toBeGreaterThan(0);
    }
    // A save that could not be opened leaves the player at the title.
    await title();
    await worker.load(new Uint8Array(5));
    await prepare(first);
    expect(await texts(() => quiet(400))).toBeGreaterThan(0);
    expect(await texts(() => worker.load(first))).toBe(0);
  }, 600_000);

  it('gives way to another save, to a new game and to an online game', async () => {
    const other = await opened(() => worker.load(second));
    await title();
    await prepare(first);
    quiet(2);
    expect(await opened(() => worker.load(second))).toEqual(other);
    const game = await worker.snapshot('test');
    const ways: (() => Promise<unknown>)[] = [
      () => worker.load(second),
      () => worker.load(new Uint8Array(5)),
      () => worker.newGame(3, 2, ME),
      () => worker.restore(game, 0),
      () => worker.restore(new Uint8Array(5), 0),
    ];
    for (const way of ways) {
      await title();
      await prepare(first);
      quiet(1);
      await way();
      // Nothing of it is worked on any more, and it is no longer there.
      expect(await texts(() => quiet(5))).toBe(0);
      expect(await texts(() => worker.load(first))).toBeGreaterThan(0);
    }
    // A newer autosave takes its place.
    await title();
    await prepare(first);
    quiet(2);
    await prepare(second);
    quiet(400);
    expect(await texts(() => worker.load(second))).toBe(0);
  }, 600_000);

  it('says the same about a damaged autosave, and the next good one opens', async () => {
    const file = () => JSON.parse(strFromU8(gunzipSync(first))) as Record<string, unknown>;
    const packed = (x: unknown) => gzipSync(strToU8(JSON.stringify(x)));
    const damaged = [
      first.slice(0, first.length / 2),
      first.slice(0, -1),
      first.map((b, i) => (i === 5000 ? b ^ 0x55 : b)),
      new Uint8Array([1, 2, 3, 4, 5]),
      new Uint8Array(0),
      packed({ ...file(), stateHash: '0123456789abcdef' }),
      packed({ ...file(), saveVersion: 99 }),
      packed({ ...file(), scars: 'none' }),
      packed([]),
      // A save of another scenario: the page opens it there.
      gzipSync(readFileSync(new URL('../../../tests/fixtures/save_v29.json', import.meta.url))),
    ];
    const reasons = new Set<string>();
    // (A save that cannot be opened leaves the player at the title.)
    await title();
    for (const bad of damaged) {
      const plain = await worker.load(bad);
      expect(plain.ok).toBe(false);
      if (!plain.ok) reasons.add(plain.reason);
      for (const bites of [0, 1, 400]) {
        await prepare(bad);
        quiet(bites);
        expect(await worker.load(bad)).toEqual(plain);
      }
    }
    expect(reasons).toContain('the file is damaged or not a save');
    expect(reasons).toContain('scenario');
    expect(reasons.size).toBeGreaterThan(4);
    expect(await worker.verifySave(second)).toMatchObject({ ok: true, turn: 2 });
    expect(await worker.load(second)).toMatchObject({ ok: true });
  }, 600_000);
});

describe('a laptop in an online game (speed pass 5)', () => {
  const REALMS = [ME, 'bulgaria', 'fatimids'];
  const online = (seat: number) =>
    worker.newGame(9, 2, REALMS[0]!, 'normal', 'long', REALMS.slice(1), false, {
      session: { mode: 'online', turnLimitSec: 0 },
      seat,
    });
  /** The game this laptop holds, its turn's beginning and its orders, as it would send them. */
  const packed = async () => {
    const bytes = await worker.snapshot('test');
    const raw = JSON.parse(strFromU8(gunzipSync(bytes))) as {
      save: { stateHash: string };
      pending: Command[];
    };
    const save = readSave(raw.save);
    if (!save.ok) throw new Error(save.reason);
    return { bytes, start: save.save.state, orders: raw.pending, hash: raw.save.stateHash };
  };
  const tax = (realm: string, state: GameState, i: number): Command => {
    const towns = Object.keys(state.settlements).filter(
      (id) => state.settlements[id]!.owner === realm,
    );
    const settlementId = towns[i % towns.length]!;
    return { type: 'SetTaxRate', factionId: realm, settlementId, rate: i % 2 ? 3 : 1 };
  };

  it('ends in the same view after twenty quick orders of others as after one view for each', async () => {
    const first = await online(0);
    const { start } = await packed();
    const b = data.balance;
    const work = () => new Budget(100_000);
    let state = start;
    let given = 0;
    let atOnce = 0;
    for (const [i, realm] of REALMS.slice(1).entries()) {
      const orders = [
        ...Array.from({ length: 6 }, (_, k) => tax(realm, start, k)),
        ...decideEconomy(world, state, realm, aiSettingsFrom(b), work()),
        ...decideMilitary(world, state, realm, militarySettingsFrom(b), {
          targets: work(),
          resolves: work(),
        }),
      ];
      for (const cmd of orders) {
        const r = await worker.follow(cmd, `p${i + 2}`);
        if (!r.ok) continue;
        const after = applyCommands(world, state, [cmd]).state;
        expect(r.now).toBe(concerns(state, after, ME));
        if (r.now) atOnce++;
        state = after;
        given++;
      }
    }
    expect(given).toBeGreaterThanOrEqual(20);
    expect(atOnce).toBeLessThan(given / 4); // (most of it is their own affair)
    const shown = await worker.viewSince(first.revision);
    expect(shown).toEqual(await worker.view());
    expect(shown!.revision).toBe(first.revision + given);
    expect(await worker.viewSince(shown!.revision)).toBeNull(); // nothing new since
    expect(await worker.sharedHash()).toBe(hashState(state));

    // The same rules as for the player's own orders; and what concerns the player says so.
    expect(await worker.follow(tax(ME, start, 0), 'p2')).toEqual({
      ok: false,
      reason: 'not your realm',
    });
    const offer: Command = {
      type: 'ProposeDeal',
      factionId: 'fatimids',
      target: ME,
      items: [{ kind: 'payment', from: 'fatimids', amount: 5, years: 0 }],
    };
    expect(await worker.follow(offer, 'p3')).toEqual({ ok: true, now: true });
  }, 60_000);

  it('adds up what armies walk until the map has drawn it', async () => {
    // (This laptop is Bulgaria's, so that it sees the armies; the orders come in as from others.)
    await online(1);
    const { start } = await packed();
    const [a, b] = Object.values(start.armies).filter((x) => x.owner === 'bulgaria');
    const col = (tile: number) => ({
      col: tile % world.map!.cols,
      row: Math.floor(tile / world.map!.cols),
    });
    const walk = (armyId: string, path: number[]) =>
      worker.follow({ type: 'MoveArmy', factionId: 'bulgaria', armyId, path }, 'p2');
    /** The map asks, and says when it has drawn. */
    const map = async (drawn: boolean) => {
      const list = await worker.armies();
      await worker.agents();
      if (drawn) await worker.mapShown();
      return Object.fromEntries(list.map((m) => [m.id, m]));
    };
    await map(true);
    const route = findPath(world, start, 'bulgaria', a!.tile, b!.tile)!.tiles;
    expect(route).toHaveLength(2);
    // The first step; the map asks, but is refreshed again before it has drawn the answer.
    expect((await walk(a!.id, route.slice(0, 1))).ok).toBe(true);
    expect((await map(false))[a!.id]!.trail).toEqual([a!.tile, route[0]!].map(col));
    // An order about something else, and the second step, which joins the other army: one walk of
    // the whole way, by an army that is kept until it has been drawn.
    expect((await worker.follow(tax('fatimids', start, 1), 'p3')).ok).toBe(true);
    expect((await map(false))[a!.id]!.trail).toEqual([a!.tile, route[0]!].map(col));
    expect((await walk(a!.id, route.slice(1))).ok).toBe(true);
    const whole = [a!.tile, ...route].map(col);
    expect((await map(true))[a!.id]).toMatchObject({ ghost: true, ...col(b!.tile), trail: whole });
    // Asked again with nothing new, the answer is the same; after the next order all that is over.
    expect((await map(true))[a!.id]!.trail).toEqual(whole);
    expect((await worker.follow(tax('fatimids', start, 2), 'p3')).ok).toBe(true);
    expect((await map(true))[a!.id]).toBeUndefined();
  }, 60_000);

  it('says where it stands, and what another laptop has missed', async () => {
    await online(0);
    const { start } = await packed();
    const at0 = await worked(worker.standing());
    expect(at0).toMatchObject({ turn: 0, orders: 0, start: hashState(start) });
    expect((await worker.command(tax(ME, start, 1))).ok).toBe(true);
    const at1 = await worked(worker.standing());
    expect((await worker.follow(tax('fatimids', start, 1), 'p3')).ok).toBe(true);
    // The fingerprint the laptops compare is the turn's beginning, whatever is ordered meanwhile.
    expect(await worked(worker.turnHash())).toBe(hashState(start));
    expect(await worker.seats()).toMatchObject({ turn: 0, orders: 2 });
    expect(await worked(worker.missing(at1))).toEqual([
      { player: 'p3', cmd: tax('fatimids', start, 1) },
    ]);
    expect((await worked(worker.missing(at0)))?.map((x) => x.player)).toEqual(['p1', 'p3']);
    expect(await worked(worker.missing({ ...at1, start: '0'.repeat(16) }))).toBeNull();
    expect(await worked(worker.missing({ ...at1, turn: 1 }))).toBeNull();

    // Packed and taken on in another seat, it is the same game at the same place.
    const here = await worked(worker.standing());
    const game = await packed();
    expect(game.hash).toBe(hashState(start));
    expect(game.orders).toHaveLength(2);
    const now = await worker.sharedHash();
    await online(0);
    const r = await worker.restore(game.bytes, 2);
    expect(r.ok && r.view.playerFactionId).toBe('fatimids');
    expect(await worked(worker.standing())).toEqual(here);
    expect(await worker.sharedHash()).toBe(now);
  }, 120_000);

  it('begins the turn at once when it is told that this player was the last', async () => {
    const away = ['bulgaria'];
    const given = (start: GameState): [Command, string][] => [
      [tax(ME, start, 1), 'p1'],
      [tax('fatimids', start, 1), 'p3'],
    ];
    /** A turn with the same orders; `told` when in it, and for which realms. */
    const play = async (told: { after: number; away: string[] } | null) => {
      await online(0);
      const { start } = await packed();
      for (const [i, [cmd, by]] of given(start).entries()) {
        expect((await worker.follow(cmd, by)).ok).toBe(true);
        if (told?.after !== i + 1) continue;
        await worker.prepareOnline(told.away);
        // Worked out to its end within the quiet time that others' orders need (2.5 seconds).
        for (let ms = 0; ms < 2400 && vi.getTimerCount() > 0; ms++) vi.advanceTimersByTime(1);
        expect(vi.getTimerCount()).toBe(0);
        await worker.prepareOnline(told.away); // (told twice, it does nothing twice)
        expect(vi.getTimerCount()).toBe(0);
      }
      const r = await worker.resolveOnline(away);
      return { hash: await worker.sharedHash(), turn: r.view.turn, aiWork: r.aiWork };
    };
    const plain = await play(null);
    expect(await play({ after: 2, away })).toEqual(plain);
    // An order that comes after all, or others away than expected: worked out anew, never wrong.
    expect(await play({ after: 1, away })).toEqual(plain);
    expect(await play({ after: 2, away: [] })).toEqual(plain);
  }, 120_000);
});

/** Owner request (30 December 2026): highlighted troops of a garrison march with a right-click. */
describe('troops still in a garrison', () => {
  const TOWN = 'constantinople';
  const units = [0, 2];
  /** Two units of the town, as the player sees them. */
  const troopsOf = (s: GameState) => {
    const { garrison } = s.settlements[TOWN]!;
    const seen = units.map((i) => ({ unit: garrison[i]!.unit, men: garrison[i]!.men }));
    return { town: TOWN, units, seen };
  };
  const cols = () => world.map!.cols;
  const at = (tile: number) => ({ col: tile % cols(), row: Math.floor(tile / cols()) });
  const home = () => world.settlementTile[TOWN]!;
  /** A new game, changed by `change`, open in the worker. */
  const open = async (change: (s: GameState) => GameState = (s) => s): Promise<GameState> => {
    await worker.newGame(11, 2, ME, 'normal');
    const s = change(unpack((await worker.save('test')).bytes));
    const r = await worker.load(gzipSync(strToU8(JSON.stringify(makeSave(s, 'test')))));
    if (!r.ok) throw new Error(r.reason);
    return s;
  };
  /** No army stands in the town (at the start of a game one does). */
  const empty = (s: GameState): GameState => ({
    ...s,
    armies: Object.fromEntries(Object.entries(s.armies).filter(([, a]) => a.tile !== home())),
  });
  const form = (path?: number[]): Command => ({
    type: 'FormArmy',
    factionId: ME,
    settlementId: TOWN,
    units,
    ...(path ? { path } : {}),
  });
  /** A land square two west of the town, and an enemy army on the one beside it. */
  const besieged = (s: GameState): GameState => {
    const tile = home() - 1;
    expect(isSea(world, tile)).toBe(false);
    const foe = Object.values(s.armies).find((a) => a.owner === 'bulgaria')!;
    return { ...s, armies: { ...s.armies, [foe.id]: { ...foe, tile } } };
  };

  it('have the way, the fleet and the odds of the army they would be', async () => {
    const s = await open((x) => empty(besieged(x)));
    const fleet = Object.values(s.fleets).find((f) => f.owner === ME)!;
    const foe = Object.values(s.armies).find((a) => a.owner === 'bulgaria')!;
    const goals = [home() - 9 - 3 * cols(), home() - 40, foe.tile, fleet.tile, home()].map(at);
    const attack = (armyId: string) => ({ kind: 'army', armyId, targetArmyId: foe.id }) as const;
    const troops = troopsOf(s);
    const asked = async (who: string | typeof troops) => ({
      routes: await Promise.all(goals.map((g) => worker.planRoute(who, g.col, g.row))),
      board: await worker.boardPlan(who, at(fleet.tile).col, at(fleet.tile).row),
      odds: await worker.battlePreview(
        typeof who === 'string' ? attack(who) : { ...attack(''), from: who },
      ),
    });
    const before = await worker.stateHash();
    const planned = await asked(troops);
    expect(planned.routes[0]).toMatchObject({ blocked: null, target: null });
    expect(planned.routes[2]).toMatchObject({ blocked: null, adjacentNow: true });
    expect(planned.board).toMatchObject({ kind: 'board', fleetId: fleet.id, movePath: [] });
    expect(planned.odds).not.toBeNull();
    // Nothing has happened yet: only asked about.
    expect(await worker.stateHash()).toBe(before);
    expect(await worker.armyInTown(TOWN)).toBeNull();
    expect(await worker.settlementDetail(TOWN)).toMatchObject({ armyMax: 20, armyHere: null });

    expect((await worker.command(form())).ok).toBe(true);
    const id = `army_${s.meta.nextArmyId}`;
    expect(await worker.armyInTown(TOWN)).toBe(id);
    expect(await asked(id)).toEqual(planned);
    expect((await worker.settlementDetail(TOWN))!.armyHere).toBe(2);
    // Places in the garrison that are not there (any more) are nobody, and others are not meant.
    expect(await worker.planRoute({ ...troops, units: [99] }, 822, 120)).toBeNull();
    const fewer = troops.seen.map((u) => ({ ...u, men: u.men - 1 }));
    expect(await worker.planRoute({ ...troops, seen: fewer }, 822, 120)).toBeNull();
    expect(await worker.boardPlan({ town: TOWN, units: [], seen: [] }, 822, 120)).toBeNull();
  }, 60_000);

  it('sally with the army in the town against every besieger, as the window before it says', async () => {
    const s = await open((x) => {
      const b = besieged(x);
      const foe = Object.values(b.armies).find((a) => a.owner === 'bulgaria')!;
      const beside = [1, -1]
        .map((dr) => home() - 1 + dr * cols())
        .find((t) => !isSea(world, t) && !Object.values(b.armies).some((a) => a.tile === t))!;
      const town = b.settlements[TOWN]!;
      const siege = { armyId: foe.id, by: 'bulgaria', suppliesLeft: 4, equipment: 0 };
      return {
        ...b,
        wars: [...new Set([...b.wars, 'bulgaria|byzantium'])].sort(),
        armies: { ...b.armies, second: { ...foe, id: 'second', tile: beside, general: null } },
        // No garrison: the army that stands in the town can still sally.
        settlements: { ...b.settlements, [TOWN]: { ...town, garrison: [], siege } },
      };
    });
    const inside = Object.values(s.armies).find((a) => a.tile === home())!;
    const foes = [s.settlements[TOWN]!.siege!.armyId, 'second'].map((id) => s.armies[id]!);
    const men = (units: readonly { men: number }[]) => units.reduce((n, u) => n + u.men, 0);
    expect((await worker.settlementDetail(TOWN))!.siege!.canSally).toBe(true);
    const window = (await worker.battlePreview({ kind: 'sally', settlementId: TOWN }))!;
    expect(window.reason).toBeNull();
    const leader = inside.general ? s.characters[inside.general]!.name : null;
    expect(window.attacker.leader!.name).toBe(leader);
    const r = await worker.command({
      type: 'Sally',
      factionId: ME,
      settlementId: TOWN,
      stance: 'balanced',
    });
    if (!r.ok) throw new Error(r.reason);
    const b = r.events.find((e) => e.type === 'Battle')!;
    if (b.type !== 'Battle') throw new Error(b.type);
    expect(b.attackerArmy).toBe(inside.id);
    expect(men(b.attackerUnits)).toBe(men(inside.units));
    expect(men(b.defenderUnits)).toBe(foes.reduce((n, a) => n + men(a.units), 0));
    expect(b.joined).toEqual([{ armyId: 'second', owner: 'bulgaria', side: 'defender' }]);
    expect(men(window.attacker.units)).toBe(men(b.attackerUnits));
    expect(men(window.defender.units)).toBe(men(b.defenderUnits));
  }, 60_000);

  it('go aboard from the shore beside the fleet while an army stands in the town', async () => {
    const s = await open();
    const fleet = Object.values(s.fleets).find((f) => f.owner === ME)!;
    const { col, row } = at(fleet.tile);
    expect(await worker.armyInTown(TOWN)).not.toBeNull();
    const plan = (await worker.boardPlan(troopsOf(s), col, row))!;
    if (plan.kind !== 'board') throw new Error(plan.reason);
    expect(plan.movePath.length).toBeGreaterThan(0);
    expect(plan.shore).not.toEqual(at(home()));
    expect((await worker.command(form(plan.movePath))).ok).toBe(true);
    const id = `army_${s.meta.nextArmyId}`;
    // The army is there with movement left, and the fleet beside it.
    expect(await worker.boardPlan(id, col, row)).toMatchObject({ kind: 'board', movePath: [] });
    const aboard = { type: 'EmbarkArmy', factionId: ME, armyId: id, fleetId: fleet.id } as const;
    expect((await worker.command(aboard)).ok).toBe(true);
  }, 60_000);

  it('walk out of their town, once, also when they join another army', async () => {
    const s = await open();
    const goal = at(home() - 5);
    const plan = (await worker.planRoute(troopsOf(s), goal.col, goal.row))!;
    if (plan.blocked !== null) throw new Error(plan.blocked);
    const first = await worker.command(form(plan.movePath));
    const id = `army_${s.meta.nextArmyId}`;
    expect(first).toMatchObject({
      ok: true,
      events: [{ type: 'MarchedOut', settlementId: TOWN, armyId: id, owner: ME }],
    });
    /** The map has drawn what it asked for. */
    const drawn = async () => {
      await worker.agents();
      await worker.mapShown();
    };
    const shown = async (who: string) => (await worker.armies()).find((a) => a.id === who);
    const out = (await shown(id))!;
    expect(out).toMatchObject({ setOut: true });
    expect(out.trail![0]).toEqual(at(home()));
    expect(out.trail!.at(-1)).toEqual({ col: out.col, row: out.row });
    // The next ones follow them and join: on the map they walk there as an army of their own.
    const there = out.row * cols() + out.col;
    const path = [...plan.movePath.slice(0, plan.movePath.indexOf(there) + 1)];
    await drawn();
    const next = { ...form(path), units: [0] } as Command;
    expect((await worker.command(next)).ok).toBe(true);
    const ghost = (await shown(`army_${s.meta.nextArmyId + 1}`))!;
    expect(ghost).toMatchObject({ ghost: true, setOut: true, col: out.col, row: out.row });
    expect(ghost.trail![0]).toEqual(at(home()));
    expect(await shown(id)).not.toHaveProperty('setOut');
    // After any other order nobody is on the way out any more.
    await drawn();
    const tax = { type: 'SetTaxRate', factionId: ME, settlementId: TOWN, rate: 0 } as const;
    expect((await worker.command(tax)).ok).toBe(true);
    expect((await worker.armies()).some((a) => 'setOut' in a || 'ghost' in a)).toBe(false);
  }, 60_000);
});

describe('troops put ashore (owner report, 1 January 2027)', () => {
  const shown = async (id: string) => (await worker.armies()).find((a) => a.id === id);

  it('wait for their ship on the map, once, and not again as the turn ends', async () => {
    await worker.newGame(11, 2, ME, 'normal');
    const s = unpack((await worker.save('test')).bytes);
    const fleet = Object.values(s.fleets).find((f) => f.owner === ME)!;
    const { [Object.values(s.armies).find((a) => a.owner === ME)!.id]: army, ...armies } = s.armies;
    const fleets = { ...s.fleets, [fleet.id]: { ...fleet, carrying: army! } };
    const saved = makeSave({ ...s, armies, fleets }, 'test');
    expect((await worker.load(gzipSync(strToU8(JSON.stringify(saved))))).ok).toBe(true);
    // To the shore of Thrace, and ashore there, as a right-click on it orders both.
    const sail = await worker.fleetOrder(fleet.id, 829, 124);
    if (sail.kind !== 'move') throw new Error(sail.kind);
    expect(sail.landAt).toBeDefined();
    expect((await worker.command(sail.command)).ok).toBe(true);
    expect(await shown(army!.id)).toBeUndefined();
    const land = await worker.fleetOrder(fleet.id, 829, 124);
    if (land.kind !== 'land') throw new Error(land.kind);
    expect((await worker.command(land.command)).ok).toBe(true);
    // (Both orders are drawn at once: the ship is still seen sailing.)
    const ship = (await shown(fleet.id))!;
    expect(ship.trail![0]).toEqual({
      col: fleet.tile % world.map!.cols,
      row: Math.floor(fleet.tile / world.map!.cols),
    });
    expect(ship.trail!.at(-1)).toEqual({ col: ship.col, row: ship.row });
    expect(await shown(army!.id)).toHaveProperty('ashore', {
      fleet: fleet.id,
      col: ship.col,
      row: ship.row,
    });
    await worker.agents();
    await worker.mapShown();
    // Another order; then the turn ends, whose events begin with the players' own orders.
    const town = { factionId: ME, settlementId: 'constantinople' };
    expect((await worker.command({ type: 'SetTaxRate', ...town, rate: 0 })).ok).toBe(true);
    expect(await shown(army!.id)).not.toHaveProperty('ashore');
    const { events } = await worker.endTurn();
    expect(events.some((e) => e.type === 'ArmyLanded' && e.armyId === army!.id)).toBe(true);
    expect(await shown(army!.id)).toBeDefined();
    expect(await shown(army!.id)).not.toHaveProperty('ashore');
  }, 60_000);
});
