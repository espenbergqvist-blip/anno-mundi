/**
 * Historical world events (Phase 7; brief §5.12). Conditional forces, never scripts: each event
 * has a year window, a chance per year (spread over the year's turns) and a condition on the
 * state of the world; when it fires, its effects follow a fixed rule. Three kinds:
 * - spawn: an emergent power arises (Seljuks, Almoravids, Norman Italy, Mongols, Mali,
 *   Ottoman beylik, Timurids) where its preconditions hold; it is computer-run;
 * - fixed: the Schism of 1054, the Little Ice Age, treasure fleets, Atlantic contact,
 *   the Black Death (which then spreads along trade routes), Polynesian settlement;
 * - diffusion: technologies (tech/tech.ts).
 * `fireWorldEvent` applies an event without the roll or the condition (for the test harness).
 */
import { learnArea, realmsInArea } from '../knowledge.ts';
import { dateOfTurn, turnsForYears, yearlyPerTurn } from '../calendar.ts';
import { generateFamily, type LifeState } from '../characters/life.ts';
import type { World } from '../economy/world.ts';
import { startWar } from '../military/war.ts';
import { launchShip } from '../military/fleets.ts';
import { bankTiles } from '../military/riverCourses.ts';
import { IMPASSABLE, bridgeOpen, bridgeTiles, enterCost, tileOf } from '../military/movement.ts';
import { rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { startingTechs } from '../tech/tech.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import { inCulture } from '../culture.ts';
import { pilgrimLinks } from '../religion/faith.ts';
import { crisisOfEvent, plagueCare } from './crises.ts';
import { religionOf } from '../religion/realmReligion.ts';

export interface WorldEventDef {
  id: string;
  kind:
    | 'spawn'
    | 'schism'
    | 'littleIceAge'
    | 'blackDeath'
    | 'treasureFleets'
    | 'atlanticContact'
    | 'polynesian'
    | 'mongolSplit'
    | 'bridgeBreach'
    | 'riverShift';
  title: string;
  text: string;
  yearFrom: number;
  yearTo: number;
  chancePerYearBp: number;
  /** Kind-specific parameters (see each handler). */
  params: Record<string, unknown>;
}

export interface HistoryState {
  /** Fired events and standing world conditions (e.g. "schism"). */
  flags: string[];
  /** Settlements suffering the plague: until which turn, and immune until which turn. */
  plague: Record<string, { untilTurn: number; immuneUntilTurn: number }>;
}
export const EMPTY_HISTORY: HistoryState = { flags: [], plague: {} };

export type WorldEventLog =
  | { type: 'WorldEvent'; event: string; faction: string | null; settlement: string | null }
  | { type: 'PlagueSpread'; settlementId: string; owner: string }
  /** Phase 17c-1 (J1): a town on a river's new course was flooded; `dead` people were lost. */
  | { type: 'RiverFlood'; settlementId: string; owner: string; dead: number };

const history = (s: GameState): HistoryState => s.history ?? EMPTY_HISTORY;
const hasFlag = (s: GameState, f: string) => history(s).flags.includes(f);
const withFlag = (s: GameState, f: string): GameState =>
  hasFlag(s, f) ? s : { ...s, history: { ...history(s), flags: [...history(s).flags, f].sort() } };
const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
const held = (s: GameState, f: string) =>
  stableIds(s.settlements).filter((id) => s.settlements[id]!.owner === f);
const str = (p: Record<string, unknown>, k: string) => p[k] as string;
const list = (p: Record<string, unknown>, k: string) => (p[k] as string[] | undefined) ?? [];
const num = (p: Record<string, unknown>, k: string, d = 0) => (p[k] as number | undefined) ?? d;

// ---------------------------------------------------------------------------------------------
// Conditions

const NO_ONE: ReadonlySet<string> = new Set();

/** Where a spawn would take place now, or null: the first candidate whose owner is weak. */
function spawnSite(
  world: World,
  s: GameState,
  def: WorldEventDef,
  avoid: ReadonlySet<string> = NO_ONE,
): string | null {
  const faction = str(def.params, 'faction');
  if (s.factions[faction] || hasFlag(s, `spawned:${faction}`)) return null;
  // A strong realm can stop the rise (e.g. Mali only if Ghana is weak).
  for (const b of (def.params['blockedBy'] as { faction: string; minHeld: number }[] | undefined) ??
    [])
    if (s.factions[b.faction] && held(s, b.faction).length >= b.minHeld) return null;
  const maxHeld = num(def.params, 'weakAt', 99);
  for (const sid of list(def.params, 'candidates')) {
    const st = s.settlements[sid];
    if (!st || st.dormant || avoid.has(st.owner)) continue;
    if (st.owner === 'independent') return sid;
    const atWar = s.wars.some((w) => w.split('|').includes(st.owner));
    if (held(s, st.owner).length <= maxHeld || (def.params['orAtWar'] && atWar)) return sid;
  }
  return null;
}

export function worldEventEligible(world: World, s: GameState, def: WorldEventDef): boolean {
  const year = yearOf(s);
  if (year < def.yearFrom || year > def.yearTo || hasFlag(s, `fired:${def.id}`)) return false;
  switch (def.kind) {
    case 'spawn':
      return spawnSite(world, s, def) !== null;
    case 'schism':
      // Phase 18d (R10): the break comes from the strain between the churches (religion/rulings).
      return false;
    case 'littleIceAge':
      return true;
    case 'blackDeath':
      return list(def.params, 'origins').some((id) => !!s.settlements[id]);
    case 'treasureFleets':
      return treasurePower(world, s, def) !== null;
    case 'atlanticContact':
      return atlanticPower(world, s, def) !== null;
    case 'polynesian':
      // Phase 17c-2 (J4): only a real voyage settles the island, so voyagers must exist.
      return (
        !!s.settlements[str(def.params, 'settlement')]?.dormant && voyagersOf(world, s) !== null
      );
    case 'mongolSplit':
      return mongolSplitDue(s, def);
    case 'bridgeBreach':
    case 'riverShift':
      return true;
  }
}

function treasurePower(world: World, s: GameState, def: WorldEventDef): string | null {
  const ports = list(def.params, 'ports');
  for (const f of sortedIds(s.factions)) {
    if (!inCulture(world, world.factions[f]?.culture ?? '', 'east_asia')) continue;
    if (held(s, f).length < num(def.params, 'minSettlements', 10)) continue;
    if (ports.some((p) => s.settlements[p]?.owner === f)) return f;
  }
  return null;
}

/**
 * The realm that brings Atlantic contact (Phase 17c-2, J4): the first whose fleet really crossed the
 * open Atlantic; failing that, from `aiFromYear`, a computer realm with Ocean navigation and an
 * Atlantic port (its own expedition). Human realms must sail across themselves.
 */
function atlanticPower(world: World, s: GameState, def: WorldEventDef): string | null {
  const crossed = history(s).flags.find((f) => f.startsWith('crossed:atlantic:'));
  if (crossed) return crossed.split(':')[2] ?? null;
  if (yearOf(s) < num(def.params, 'aiFromYear', 1450)) return null;
  const humans = new Set(s.players.map((p) => p.factionId));
  const ports = list(def.params, 'ports');
  for (const f of sortedIds(s.factions))
    if (
      !humans.has(f) &&
      (s.factions[f]!.techs ?? []).includes('ocean_navigation') &&
      ports.some((p) => s.settlements[p]?.owner === f)
    )
      return f;
  return null;
}

/** The Polynesian voyagers who settle new islands: the first Polynesian realm still standing. */
function voyagersOf(world: World, s: GameState): string | null {
  return (
    sortedIds(s.factions).find(
      (f) =>
        religionOf(world, s, f) === 'polynesian_oceanic' &&
        inCulture(world, world.factions[f]?.culture ?? '', 'americas_oceania'),
    ) ?? null
  );
}

/** Chance per turn: a real crossing of the Atlantic brings contact at once. */
function perTurnChance(s: GameState, def: WorldEventDef): number {
  if (def.chancePerYearBp >= 10000) return 10000;
  if (
    def.kind === 'atlanticContact' &&
    history(s).flags.some((f) => f.startsWith('crossed:atlantic:'))
  )
    return 10000;
  return Math.max(1, yearlyPerTurn(def.chancePerYearBp, s.meta.pacing));
}

function mongolSplitDue(s: GameState, def: WorldEventDef): boolean {
  const f = str(def.params, 'faction');
  if (!s.factions[f] || held(s, f).length < num(def.params, 'minSettlements', 8)) return false;
  const founder = history(s)
    .flags.find((x) => x.startsWith(`founder:${f}:`))
    ?.split(':')[2];
  const ruler = s.courts[f]?.ruler;
  if (!founder || !ruler || ruler === founder) return false;
  // A weak heir (Influence below the threshold) cannot hold the empire together.
  const c = s.characters[ruler];
  return !!c && c.attrs.influence < num(def.params, 'heirInfluenceBelow', 7);
}

// ---------------------------------------------------------------------------------------------
// Effects

/** A new realm takes a settlement, with a treasury, an army, a ruling family and its wars. */
export function emerge(
  world: World,
  sIn: GameState,
  faction: string,
  site: string,
  units: readonly string[],
  treasury: number,
  rngIn: RngState,
  extraWars: readonly string[] = [],
): { state: GameState; rng: RngState } {
  let s = sIn;
  const st = s.settlements[site]!;
  const before = st.owner;
  const culture = world.factions[faction]?.culture ?? '';
  // Technologies: its culture's, plus what the land it takes already knew.
  const techs = [
    ...new Set([...startingTechs(world, faction), ...(s.factions[before]?.techs ?? [])]),
  ].sort();
  s = {
    ...s,
    factions: {
      ...s.factions,
      [faction]: {
        treasury,
        negativeTurns: 0,
        bankrupt: false,
        lastIncome: 0,
        lastExpenses: 0,
        techs,
      },
    },
    settlements: {
      ...s.settlements,
      [site]: {
        ...st,
        owner: faction,
        independentName: null,
        siege: null,
        buildQueue: [],
        recruitQueue: [],
        garrison: units
          .filter((u) => world.units[u])
          .map((u) => ({ unit: u, men: world.units[u]!.men })),
      },
    },
  };
  // A ruling family.
  const year = yearOf(s);
  const life: LifeState = {
    characters: { ...s.characters },
    courts: { ...s.courts },
    factions: s.factions,
    settlements: s.settlements,
    armies: s.armies,
    wars: s.wars,
    players: s.players,
    nextCharacterId: s.meta.nextCharacterId,
  };
  const rng = generateFamily(world, life, faction, year, rngIn);
  s = {
    ...s,
    characters: life.characters,
    courts: life.courts,
    meta: { ...s.meta, nextCharacterId: life.nextCharacterId },
  };
  const founder = s.courts[faction]?.ruler;
  if (founder) s = withFlag(s, `founder:${faction}:${founder}`);
  // Wars: the realm it took from, and any named rivals of the moment.
  for (const enemy of [before, ...extraWars])
    if (enemy !== 'independent' && enemy !== faction && s.factions[enemy])
      s = startWar(s, faction, enemy);
  void culture;
  return { state: withFlag(s, `spawned:${faction}`), rng };
}

const PLAGUE_KEY = 'plague';

export function fireWorldEvent(
  world: World,
  sIn: GameState,
  def: WorldEventDef,
  rngIn: RngState,
  /** Phase 15a: realms whose towns a new power passes by (they fortified against a crisis). */
  avoid: ReadonlySet<string> = NO_ONE,
): { state: GameState; events: WorldEventLog[]; rng: RngState } {
  let s = withFlag(sIn, `fired:${def.id}`);
  let rng = rngIn;
  const events: WorldEventLog[] = [];
  const p = def.params;
  switch (def.kind) {
    case 'spawn': {
      const faction = str(p, 'faction');
      const site =
        spawnSite(world, s, def, avoid) ??
        list(p, 'candidates').find(
          (c) =>
            s.settlements[c] && !s.settlements[c]!.dormant && !avoid.has(s.settlements[c]!.owner),
        ) ??
        list(p, 'candidates').find((c) => s.settlements[c] && !s.settlements[c]!.dormant);
      if (!site || s.factions[faction]) break;
      const r = emerge(world, s, faction, site, list(p, 'units'), num(p, 'treasury', 3000), rng);
      s = r.state;
      rng = r.rng;
      events.push({ type: 'WorldEvent', event: def.id, faction, settlement: site });
      break;
    }
    case 'schism':
      s = withFlag(s, 'schism');
      events.push({ type: 'WorldEvent', event: def.id, faction: null, settlement: null });
      break;
    case 'littleIceAge': {
      const weights = p['winterSeverityBp'] as number[];
      s = withFlag({ ...s, rules: { ...s.rules, winterSeverityBp: [...weights] } }, 'littleIceAge');
      events.push({ type: 'WorldEvent', event: def.id, faction: null, settlement: null });
      break;
    }
    case 'blackDeath': {
      const origin = list(p, 'origins').find((id) => !!s.settlements[id])!;
      s = infect(s, origin, num(p, 'years', 3));
      s = withFlag(s, PLAGUE_KEY);
      events.push({ type: 'WorldEvent', event: def.id, faction: null, settlement: origin });
      break;
    }
    case 'treasureFleets': {
      const f =
        treasurePower(world, s, def) ??
        sortedIds(s.factions).find((x) =>
          inCulture(world, world.factions[x]?.culture ?? '', 'east_asia'),
        );
      if (!f) break;
      const port =
        list(p, 'ports').find((x) => s.settlements[x]?.owner === f) ?? list(p, 'ports')[0]!;
      for (const ship of list(p, 'ships')) s = launchShip(world, s, port, ship);
      s = withFlag(s, `treasureFleets:${f}`);
      events.push({ type: 'WorldEvent', event: def.id, faction: f, settlement: port });
      break;
    }
    case 'atlanticContact': {
      const f = atlanticPower(world, s, def);
      // New crops for the Atlantic power (they then spread as a technology).
      if (f) {
        const fs = s.factions[f]!;
        s = {
          ...s,
          factions: {
            ...s.factions,
            [f]: { ...fs, techs: [...new Set([...(fs.techs ?? []), 'new_world_crops'])].sort() },
          },
        };
      }
      // Severe epidemics in the Americas: populations fall sharply.
      const settlements = { ...s.settlements };
      const loss = num(p, 'americasLossPct', 35);
      for (const sid of stableIds(settlements)) {
        const st = settlements[sid]!;
        if (!world.settlements[sid] || world.settlements[sid]!.lon > -30) continue;
        if (st.dormant) continue;
        settlements[sid] = {
          ...st,
          population: Math.max(50, st.population - Math.trunc((st.population * loss) / 100)),
        };
      }
      s = { ...s, settlements };
      // Phase 17c-3 (J3): with starting maps, the voyagers learn the lands they reached, and the
      // peoples there learn where the strangers came from.
      const area = p['learnArea'];
      if (f && typeof area === 'string' && s.knowledge) {
        s = learnArea(world, s, f, area);
        const home = list(p, 'ports').find((x) => s.settlements[x]?.owner === f);
        const homeTile = home ? world.settlementTile[home] : undefined;
        const told = [...new Set([area, ...list(p, 'toldAreas')])];
        const hearers = [...new Set(told.flatMap((a) => realmsInArea(world, s, a)))].sort();
        if (homeTile !== undefined)
          for (const r of hearers) if (r !== f) s = learnArea(world, s, r, null, [homeTile]);
      }
      events.push({ type: 'WorldEvent', event: def.id, faction: f, settlement: null });
      break;
    }
    case 'polynesian': {
      const sid = str(p, 'settlement');
      const st = s.settlements[sid];
      if (!st) break;
      const voyagers = voyagersOf(world, s);
      const unit = list(p, 'units')[0];
      s = {
        ...s,
        settlements: {
          ...s.settlements,
          [sid]: {
            ...st,
            dormant: false,
            owner: voyagers ?? 'independent',
            independentName: voyagers ? null : str(p, 'polity'),
            population: num(p, 'population', 400),
            garrison: unit && world.units[unit] ? [{ unit, men: world.units[unit]!.men }] : [],
          },
        },
      };
      events.push({
        type: 'WorldEvent',
        event: def.id,
        faction: voyagers ?? null,
        settlement: sid,
      });
      break;
    }
    case 'mongolSplit': {
      const f = str(p, 'faction');
      const shares = p['successors'] as {
        faction: string;
        minLon?: number;
        maxLon?: number;
        minLat?: number;
        maxLat?: number;
      }[];
      const ofSite = (sid: string) => {
        const st = world.settlements[sid]!;
        return (
          shares.find(
            (x) =>
              st.lon >= (x.minLon ?? -999) &&
              st.lon < (x.maxLon ?? 999) &&
              st.lat >= (x.minLat ?? -999) &&
              st.lat < (x.maxLat ?? 999),
          )?.faction ?? shares[shares.length - 1]!.faction
        );
      };
      const mine = held(s, f);
      const treasury = Math.trunc((s.factions[f]?.treasury ?? 0) / Math.max(1, shares.length));
      const wars = s.wars
        .filter((w) => w.split('|').includes(f))
        .map((w) => w.split('|').find((x) => x !== f)!);
      for (const succ of shares.map((x) => x.faction)) {
        const sites = mine.filter((sid) => ofSite(sid) === succ);
        if (!sites.length || s.factions[succ]) continue;
        const r = emerge(world, s, succ, sites[0]!, [], treasury, rng, wars);
        s = r.state;
        rng = r.rng;
        const settlements = { ...s.settlements };
        for (const sid of sites.slice(1)) settlements[sid] = { ...settlements[sid]!, owner: succ };
        s = { ...s, settlements };
        events.push({ type: 'WorldEvent', event: def.id, faction: succ, settlement: sites[0]! });
      }
      break;
    }
    case 'riverShift': {
      // Phase 17c-1 (J1): the river runs its new course from this year (movement and both maps read
      // the year); towns along the new stretch are flooded unless the change was a closing of breaches.
      if (p['flood'] !== false) {
        const r = riverFlood(world, s, str(p, 'river'), str(p, 'course'));
        s = r.state;
        events.push(...r.events);
      }
      events.unshift({
        type: 'WorldEvent',
        event: def.id,
        faction: null,
        settlement: (p['settlement'] as string | undefined) ?? null,
      });
      break;
    }
    case 'bridgeBreach': {
      // Phase 17a (M5): the land bridge is sea from this year (movement reads the year); an army
      // standing on it wades to the nearest free shore.
      s = offBridges(world, s);
      events.push({
        type: 'WorldEvent',
        event: def.id,
        faction: null,
        settlement: (p['settlement'] as string | undefined) ?? null,
      });
      break;
    }
  }
  return { state: s, events, rng };
}

/**
 * Floods the towns near the stretch of a river's course that is new compared with the course before:
 * a share of the people die, and order and growth suffer for some years (Phase 17c-1, J1).
 */
export function riverFlood(
  world: World,
  s: GameState,
  riverId: string,
  courseId: string,
): { state: GameState; events: WorldEventLog[] } {
  const events: WorldEventLog[] = [];
  const map = world.map;
  const river = map?.movingRivers?.find((r) => r.id === riverId);
  const at = river ? river.courses.findIndex((c) => c.id === courseId) : -1;
  if (!map || !river || at <= 0) return { state: s, events };
  const r = world.rules;
  const before = new Set(river.courses[at - 1]!.edges);
  const fresh = river.courses[at]!.edges.filter((e) => !before.has(e));
  const banks = bankTiles(fresh, map.cols, map.flags.length);
  const reach = r.floodReachTiles ?? 0;
  const near = (tile: number) => {
    const c = tile % map.cols;
    const row = Math.floor(tile / map.cols);
    return banks.some((b) => {
      const dc = Math.abs((b % map.cols) - c);
      return (
        Math.min(dc, map.cols - dc) <= reach && Math.abs(Math.floor(b / map.cols) - row) <= reach
      );
    });
  };
  const turns = Math.max(1, turnsForYears(r.floodYears ?? 0, s.meta.pacing));
  let settlements = s.settlements;
  for (const id of stableIds(s.settlements)) {
    const st = s.settlements[id]!;
    const tile = world.settlementTile[id];
    if (st.dormant || tile === undefined || !near(tile)) continue;
    const dead = Math.trunc((st.population * (r.floodDeathsBp ?? 0)) / 10000);
    settlements = {
      ...settlements,
      [id]: {
        ...st,
        population: Math.max(1, st.population - dead),
        flood: {
          turnsLeft: turns,
          totalTurns: turns,
          orderBp: r.floodOrderBp ?? 0,
          growthBp: r.floodGrowthBp ?? 0,
        },
      },
    };
    events.push({ type: 'RiverFlood', settlementId: id, owner: st.owner, dead });
  }
  return { state: settlements === s.settlements ? s : { ...s, settlements }, events };
}

/** Armies on a closed land bridge move to the nearest free land tile (ties: lowest tile index). */
function offBridges(world: World, s: GameState): GameState {
  const map = world.map;
  if (!map) return s;
  const bridges = bridgeTiles(map);
  const year = yearOf(s);
  const taken = new Set(stableIds(s.armies).map((id) => s.armies[id]!.tile));
  let armies = s.armies;
  for (const id of stableIds(s.armies)) {
    const a = s.armies[id]!;
    if (!bridges.has(a.tile) || bridgeOpen(map, a.tile, year)) continue;
    const c = a.tile % map.cols;
    const r = Math.floor(a.tile / map.cols);
    let to: number | null = null;
    for (let d = 1; d <= 6 && to === null; d++) {
      const ring: number[] = [];
      for (let dr = -d; dr <= d; dr++)
        for (let dc = -d; dc <= d; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== d) continue;
          if (r + dr < 0 || r + dr >= map.rows) continue;
          const t = tileOf(map, c + dc, r + dr);
          if (!taken.has(t) && !bridges.has(t) && enterCost(world, t) !== IMPASSABLE) ring.push(t);
        }
      ring.sort((x, y) => x - y);
      to = ring[0] ?? null;
    }
    if (to === null) continue;
    taken.delete(a.tile);
    taken.add(to);
    armies = { ...armies, [id]: { ...a, tile: to } };
  }
  return armies === s.armies ? s : { ...s, armies };
}

function infect(s: GameState, sid: string, years: number): GameState {
  const h = history(s);
  const until = s.meta.turn + turnsForYears(years, s.meta.pacing);
  return {
    ...s,
    history: {
      ...h,
      plague: {
        ...h.plague,
        [sid]: { untilTurn: until, immuneUntilTurn: until + turnsForYears(30, s.meta.pacing) },
      },
    },
  };
}

/** The plague's course each turn: losses where it rages, spread along trade links and neighbours. */
function plagueTurn(world: World, sIn: GameState, def: WorldEventDef | undefined, rngIn: RngState) {
  let s = sIn;
  let rng = rngIn;
  const events: WorldEventLog[] = [];
  const h = history(s);
  const turn = s.meta.turn;
  const active = sortedIds(h.plague).filter((id) => h.plague[id]!.untilTurn > turn);
  if (!active.length || !def) return { state: s, events, rng };
  const baseLoss = num(def.params, 'yearlyLossPct', 12);
  const spreadBp = num(def.params, 'spreadBp', 2500);
  // Phase 15a: the plague crisis sets the losses (brutal, by difficulty) and each realm's
  // preparation lessens them (care) or slows the spread into its towns (quarantine).
  const care = new Map<string, ReturnType<typeof plagueCare>>();
  const careOf = (owner: string) => {
    let c = care.get(owner);
    if (!c) care.set(owner, (c = plagueCare(world, s, owner)));
    return c;
  };
  const years = num(def.params, 'years', 3);
  const settlements = { ...s.settlements };
  for (const sid of active) {
    const st = settlements[sid];
    if (!st) continue;
    const c = careOf(st.owner);
    const lossPct = c.basePct ?? baseLoss;
    // lossPct (percent) × c.lossPct (percent × percent): divide by 100 three times.
    const loss = Math.trunc(
      yearlyPerTurn(
        Math.trunc((st.population * lossPct * c.lossPct) / (100 * 100 * 100)),
        s.meta.pacing,
      ),
    );
    settlements[sid] = { ...st, population: Math.max(50, st.population - loss) };
  }
  s = { ...s, settlements };
  for (const sid of active) {
    const near = [
      ...(world.tradeLinks[sid] ?? []).map((l) => l.to),
      ...(world.neighbours[sid] ?? []),
    ];
    for (const n of [...new Set(near)].sort()) {
      const cur = history(s).plague[n];
      if (!s.settlements[n] || s.settlements[n]!.dormant) continue;
      if (cur && cur.immuneUntilTurn > turn) continue;
      const into = careOf(s.settlements[n]!.owner).spreadPct;
      const [hit, r] = rollBp(
        rng,
        yearlyPerTurn(Math.trunc((spreadBp * into) / 100), s.meta.pacing),
      );
      rng = r;
      if (!hit) continue;
      s = infect(s, n, years);
      events.push({ type: 'PlagueSpread', settlementId: n, owner: s.settlements[n]!.owner });
    }
    // Phase 18b (R5): pilgrims carry it to the holy sites they travel to.
    for (const n of pilgrimLinks(world, s, sid)) {
      const cur = history(s).plague[n];
      if (cur && cur.immuneUntilTurn > turn) continue;
      const into = careOf(s.settlements[n]!.owner).spreadPct;
      const [hit, r] = rollBp(rng, Math.trunc((world.faith.pilgrimPlagueBp * into) / 100));
      rng = r;
      if (!hit) continue;
      s = infect(s, n, years);
      events.push({ type: 'PlagueSpread', settlementId: n, owner: s.settlements[n]!.owner });
    }
  }
  return { state: s, events, rng };
}

/** Each turn: roll every eligible world event, then run the plague's course. */
export function resolveWorldEvents(
  world: World,
  sIn: GameState,
  rngIn: RngState,
): { state: GameState; events: WorldEventLog[]; rng: RngState } {
  let s = sIn;
  let rng = rngIn;
  const events: WorldEventLog[] = [];
  for (const id of stableIds(world.worldEvents)) {
    const def = world.worldEvents[id]!;
    // Phase 15a: an event that a crisis brings about does not fire by itself.
    if (crisisOfEvent(world, id)) continue;
    // Phase 18d: nor one that only a call to holy war brings about.
    if (world.holyCalls.some((c) => c.host === id)) continue;
    if (!worldEventEligible(world, s, def)) continue;
    const [hit, r] = rollBp(rng, perTurnChance(s, def));
    rng = r;
    if (!hit) continue;
    const f = fireWorldEvent(world, s, def, rng);
    s = f.state;
    rng = f.rng;
    events.push(...f.events);
  }
  // Treasure-fleet diplomacy ends with the voyages (after 1433).
  if (yearOf(s) > 1433 && history(s).flags.some((f) => f.startsWith('treasureFleets:')))
    s = {
      ...s,
      history: {
        ...history(s),
        flags: history(s).flags.filter((f) => !f.startsWith('treasureFleets:')),
      },
    };
  const plagueDef = stableIds(world.worldEvents)
    .map((id) => world.worldEvents[id]!)
    .find((d) => d.kind === 'blackDeath');
  const pl = plagueTurn(world, s, plagueDef, rng);
  return { state: pl.state, events: [...events, ...pl.events], rng: pl.rng };
}
