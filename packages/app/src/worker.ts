/// <reference lib="webworker" />
import * as Comlink from 'comlink';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import { aiSettingsFrom, playTurn } from '@anno/ai';
import {
  FLAG,
  MAP_COLS,
  MAP_ROWS,
  applyCommands,
  buildOptions,
  checkRecruit,
  dateOfTurn,
  garrisonUpkeepYear,
  growthBpYear,
  hashState,
  makeSave,
  newGame,
  orderBreakdown,
  perTurn,
  readSave,
  settlementIncomeYear,
  sortedIds,
  unitsOfCulture,
  type Command,
  type GameEvent,
  type GameState,
  type Pacing,
} from '@anno/sim';
import {
  balance,
  balanceArray,
  balanceNumber,
  buildGameWorld,
  buildingById,
  factionById,
  mapMeta,
  regionSettlement,
  religionById,
  scenario,
  settlementById,
  unitById,
} from './staticData.ts';

/** Game-wide view sent to the screen after every change. */
export interface WorkerGameView {
  turn: number;
  year: number;
  season: 'summer' | 'winter' | null;
  pacing: Pacing;
  seed: number;
  stateHash: string;
  winterSeverity: number;
  playerFactionId: string | null;
  factions: Record<string, { treasury: number; incomePerTurn: number; expensesPerTurn: number }>;
  owners: Record<string, string>;
  independentNames: Record<string, string | null>;
}

let world = buildGameWorld();
const aiSettings = aiSettingsFrom(balance);
const PLAYER = 'p1';

/** State at the start of the current turn, the player's commands so far, and the result of applying them. */
let turnStart: GameState | null = null;
let pending: Command[] = [];
let current: GameState | null = null;
/** Full command logs of past turns (players + AI + EndTurn), for saves and replay checks. */
let log: Command[][] = [];

function game(): GameState {
  if (!current) throw new Error('no game running');
  return current;
}

function playerFaction(): string | null {
  return game().players.find((p) => p.id === PLAYER)?.factionId ?? null;
}

function view(): WorkerGameView {
  const s = game();
  const d = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear);
  const owners: Record<string, string> = {};
  const independentNames: Record<string, string | null> = {};
  const income: Record<string, number> = {};
  const expenses: Record<string, number> = {};
  for (const id of sortedIds(s.settlements)) {
    const st = s.settlements[id]!;
    owners[id] = st.owner;
    independentNames[id] = st.independentName;
    if (st.owner === 'independent') continue;
    income[st.owner] =
      (income[st.owner] ?? 0) +
      perTurn(settlementIncomeYear(world, s.settlements, id).net, s.meta.pacing, s.meta.turn);
    expenses[st.owner] =
      (expenses[st.owner] ?? 0) +
      perTurn(garrisonUpkeepYear(world, st), s.meta.pacing, s.meta.turn);
  }
  const factions: WorkerGameView['factions'] = {};
  for (const f of sortedIds(s.factions)) {
    factions[f] = {
      treasury: s.factions[f]!.treasury,
      incomePerTurn: income[f] ?? 0,
      expensesPerTurn: expenses[f] ?? 0,
    };
  }
  return {
    turn: s.meta.turn,
    year: d.year,
    season: d.season,
    pacing: s.meta.pacing,
    seed: s.meta.seed,
    stateHash: hashState(s),
    winterSeverity: s.meta.winterSeverity,
    playerFactionId: playerFaction(),
    factions,
    owners,
    independentNames,
  };
}

const ORDER_PART_SIGNS: readonly [string, 1 | -1][] = [
  ['base', 1],
  ['garrison', 1],
  ['buildings', 1],
  ['faith', 1],
  ['tax', 1],
  ['squalor', -1],
  ['distance', -1],
  ['culture', -1],
  ['bankruptcy', -1],
];

function settlementDetail(id: string) {
  const s = game();
  const st = s.settlements[id];
  if (!st) return null;
  const mine = st.owner === playerFaction();
  const pacing = s.meta.pacing;
  const turn = s.meta.turn;
  const ob = orderBreakdown(world, s.settlements, s.factions, id) as unknown as Record<
    string,
    number
  >;
  const inc = settlementIncomeYear(world, s.settlements, id);
  const upkeep = garrisonUpkeepYear(world, st);
  const pt = (y: number) => perTurn(y, pacing, turn);
  const owner = factionById.get(st.owner);
  const chainName = (c: string) =>
    buildingById.get(c)?.nameByCulture[owner?.culture ?? ''] ?? buildingById.get(c)?.name ?? c;
  const levelName = (c: string, l: number) =>
    buildingById.get(c)?.levels[l - 1]?.name ?? `${c} ${l}`;
  const roster = owner ? unitsOfCulture(world, owner.culture) : [];
  return {
    id,
    owner: st.owner,
    ownerName: owner?.name ?? 'Independent',
    ownerColor: owner?.color ?? '#8a8a8a',
    independentName: st.independentName,
    isMine: mine,
    type: st.type,
    tier: st.tier,
    population: st.population,
    growthBpYear: growthBpYear(world, st),
    taxRate: st.taxRate,
    rioting: st.rioting,
    order: {
      total: ob['total']!,
      parts: ORDER_PART_SIGNS.map(([key, sign]) => ({ key, value: sign * (ob[key] ?? 0) })).filter(
        (p) => p.value !== 0,
      ),
    },
    income: {
      tax: pt(inc.tax),
      trade: pt(inc.trade),
      farming: pt(inc.farming),
      mining: pt(inc.mining),
      corruption: pt(inc.corruption),
      upkeep: pt(upkeep),
      net: pt(inc.net) - pt(upkeep),
    },
    religions: sortedIds(st.religion)
      .map((r) => ({ id: r, name: religionById.get(r)?.name ?? r, bp: st.religion[r]! }))
      .sort((a, b) => b.bp - a.bp),
    buildings: sortedIds(st.buildings).map((c) => ({
      chain: c,
      name: chainName(c),
      level: st.buildings[c]!,
      levelName: levelName(c, st.buildings[c]!),
    })),
    buildQueue: st.buildQueue.map((q) => ({
      chain: q.chain,
      name: chainName(q.chain),
      level: q.level,
      levelName: levelName(q.chain, q.level),
      turnsLeft: q.turnsLeft,
      cost: q.cost,
    })),
    buildOptions: mine
      ? buildOptions(world, st, id, pacing)
          .filter(
            (o) =>
              o.ok ||
              (o.reason !== 'fully built' &&
                o.reason !== 'belongs to another culture' &&
                o.reason !== 'that faith is not present'),
          )
          .map((o) => ({
            chain: o.chain,
            name: chainName(o.chain),
            levelName: levelName(o.chain, o.level),
            level: o.level,
            category: buildingById.get(o.chain)?.category ?? 'economy',
            ok: o.ok && s.factions[st.owner]!.treasury >= o.cost,
            cost: o.ok ? o.cost : (buildingById.get(o.chain)?.levels[o.level - 1]?.cost ?? 0),
            turns: o.ok ? o.turns : 0,
            reason: o.ok
              ? s.factions[st.owner]!.treasury >= o.cost
                ? null
                : 'not enough coin'
              : o.reason,
          }))
      : [],
    garrison: st.garrison.map((g) => ({
      unit: g.unit,
      name: unitById.get(g.unit)?.name ?? g.unit,
      men: g.men,
    })),
    recruitQueue: st.recruitQueue.map((q) => ({
      unit: q.unit,
      name: unitById.get(q.unit)?.name ?? q.unit,
      turnsLeft: q.turnsLeft,
      cost: q.cost,
    })),
    recruitOptions: mine
      ? roster.map((u) => {
          const check = checkRecruit(world, st, u.id);
          const affordable = s.factions[st.owner]!.treasury >= u.cost;
          return {
            unit: u.id,
            name: u.name,
            men: u.men,
            cost: u.cost,
            upkeep: u.upkeep,
            turns: u.turns,
            tags: [...u.tags],
            ok: check.ok && affordable,
            reason: check.ok ? (affordable ? null : 'not enough coin') : check.reason,
          };
        })
      : [],
  };
}

function migrationContext() {
  return { world, scenarioId: scenario.id, startingTreasury: scenario.startingTreasury };
}

const api = {
  /** Receives the decoded map from the main thread (sent once, before the first game). */
  init(parts: {
    terrain: Uint8Array;
    flags: Uint8Array;
    region: Uint16Array;
    snowTier: Uint8Array;
  }): void {
    world = buildGameWorld({
      cols: MAP_COLS,
      rows: MAP_ROWS,
      terrain: parts.terrain,
      flags: parts.flags,
      region: parts.region,
      terrainKeys: mapMeta.terrain,
      rowWidthPct: mapMeta.rowWidthPct,
      snowTier: parts.snowTier,
      regionSettlement,
      riverEastFlag: FLAG.riverEast,
      riverSouthFlag: FLAG.riverSouth,
    });
  },
  playableFactions(): { id: string; settlements: number }[] {
    return scenario.playableFactions.map((id) => ({
      id,
      settlements: scenario.settlements.filter((s) => settlementById.get(s)?.owner1000 === id)
        .length,
    }));
  },
  newGame(seed: number, pacing: Pacing, factionId: string | null): WorkerGameView {
    turnStart = newGame(world, {
      scenarioId: scenario.id,
      seed,
      pacing,
      startYear: balanceNumber('calendar.startYear'),
      winterSeverityBp: balanceArray('climate.winterSeverityBp'),
      players: [{ id: PLAYER, factionId }],
      startingTreasury: scenario.startingTreasury,
    });
    current = turnStart;
    pending = [];
    log = [];
    return view();
  },
  view,
  settlementDetail,
  /** Applies one player command immediately (so the screen updates) and keeps it for the turn's log. */
  command(cmd: Command): { ok: true; view: WorkerGameView } | { ok: false; reason: string } {
    const r = applyCommands(world, game(), [cmd]);
    const rejected = r.events.find((e) => e.type === 'CommandRejected');
    if (rejected && rejected.type === 'CommandRejected')
      return { ok: false, reason: rejected.reason };
    pending.push(cmd);
    current = r.state;
    return { ok: true, view: view() };
  },
  endTurn(): { view: WorkerGameView; events: GameEvent[]; aiWork: Record<string, number> } {
    if (!turnStart) throw new Error('no game running');
    const r = playTurn(
      world,
      turnStart,
      [...pending, { type: 'EndTurn', playerId: PLAYER }],
      aiSettings,
    );
    turnStart = r.state;
    current = r.state;
    pending = [];
    log.push(r.log);
    return { view: view(), events: r.events, aiWork: r.aiWork };
  },
  /**
   * Gzipped save bytes of the current state, including commands given this
   * turn (they are already applied); transferred, not copied.
   */
  save(gameVersion: string): Uint8Array {
    const bytes = gzipSync(strToU8(JSON.stringify(makeSave(game(), log, gameVersion))), {
      level: 6,
    });
    return Comlink.transfer(bytes, [bytes.buffer as ArrayBuffer]);
  },
  load(
    bytes: Uint8Array,
  ):
    | { ok: true; view: WorkerGameView; savedHash: string; migratedFrom: number | null }
    | { ok: false; reason: string } {
    let raw: unknown;
    try {
      raw = JSON.parse(strFromU8(gunzipSync(bytes)));
    } catch {
      return { ok: false, reason: 'the file is damaged or not a save' };
    }
    const r = readSave(raw, migrationContext());
    if (!r.ok) return r;
    for (const id of Object.keys(r.save.state.settlements)) {
      if (!world.settlements[id])
        return { ok: false, reason: `this save refers to an unknown settlement (${id})` };
    }
    turnStart = r.save.state;
    current = turnStart;
    pending = [];
    log = r.save.recentLog;
    return { ok: true, view: view(), savedHash: r.save.stateHash, migratedFrom: r.migratedFrom };
  },
};

export type WorkerApi = typeof api;
export type SettlementDetail = NonNullable<ReturnType<typeof settlementDetail>>;
Comlink.expose(api);
