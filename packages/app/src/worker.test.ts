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
  hashState,
  readSave,
  snowTiers,
  type Command,
  type GameState,
  type World,
} from '@anno/sim';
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
    let done = false;
    const all = Promise.all(saves).then((x) => {
      done = true;
      return x;
    });
    while (!done) {
      vi.advanceTimersByTime(5);
      await new Promise((resolve) => setImmediate(resolve));
    }
    for (const [i, s] of (await all).entries()) {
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
