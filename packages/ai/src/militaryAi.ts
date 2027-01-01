/**
 * Military decisions for one AI faction (brief §5.15). Deterministic: any
 * randomness comes from a stream derived from the game RNG and the faction,
 * never from the game RNG itself; effort is capped by work-unit budgets.
 * Commands are applied to a working copy as they are chosen, so later
 * decisions see earlier moves and battles exactly as the game will.
 */
import { ambitionTargets, byLevel, humanRealm, yearsOfTurns } from '@anno/sim';
import {
  acceptsPeace,
  applyCommandsStep,
  armiesByTile,
  besiegerOf,
  canSally,
  armiesOf,
  settlementsByOwner,
  settlementsOf,
  settlementsOn,
  deriveRng,
  DIFFICULTIES,
  estimateBattle,
  fieldBattleArmies,
  findPath,
  isHostile,
  isLosing,
  newCommandBatch,
  nextInt,
  previewBattle,
  regionRouteOpen,
  runSteps,
  sameLandMass,
  stanceOf,
  wallPctOf,
  stormNeeds,
  stormWallPct,
  townBattleArmies,
  yearsAtWar,
  type BattleSideInput,
  deepLaneOpen,
  knowsSettlement,
  type Command,
  type CommandBatch,
  type GameEvent,
  type GameState,
  type Steps,
  type World,
} from '@anno/sim';
import type { Budget } from './budget.ts';

/** A planner's accepted orders, the state they arrived at, and the events on the way. */
export interface Plan {
  commands: Command[];
  state: GameState;
  events: GameEvent[];
}

export interface MilitarySettings {
  warGraceYears: number;
  declareWarChanceBp: readonly number[];
  declareWarStrengthPct: number;
  /** Phase 13a: field armies within this many tiles of the front count towards its strength. */
  frontRadiusTiles: number;
  /** Phase 13a: a target's front strength counts 100 / (100 + this per war it already fights). */
  enemyWarDiscountPct: number;
  /** Phase 13a: never declare on a realm whose whole strength exceeds ours by more than 100 / this. */
  declareWarMinTotalPct: number;
  /** Phase 13a: declare only with this many turns of expenses in the treasury and no deficit. */
  declareWarReserveTurns: number;
  /** Phase 13a: Independent targets count as this many tiles further away. */
  independentTargetPenaltyTiles: number;
  /** Phase 15a: places its ambitions name count as this many tiles nearer. */
  ambitionTargetPullTiles: number;
  /** Phase 18d: the goal of a holy war it has joined counts as this many tiles nearer. */
  holyTargetPullTiles: number;
  /** Phase 15a: a neighbour holding a place its ambitions name scores this much higher as a war target, percent. */
  ambitionWarBonusPct: number;
  /** Phase 13a: actions an army may take in one turn while it has movement left, by difficulty. */
  armyActionsPerTurn: readonly number[];
  /** Phase 13a: the military planner's own work-unit cap per realm per turn. */
  targetsCap: number;
  maxWars: number;
  /** Phase 17b-2 (N11): wars at once by difficulty (replaces `maxWars` when given). */
  maxWarsByDifficulty?: readonly number[];
  /** Win chance (bp) needed to attack, by difficulty [Easy, Normal, Hard, Very hard]. */
  attackMinBp: readonly number[];
  /** Highest wall multiplier the AI storms rather than besieges, by difficulty. */
  assaultMaxWallPct: readonly number[];
  fieldArmyPerSettlements: number;
  /** Phase 17b-2 (N11): settlements per field army by difficulty (replaces the single value). */
  fieldArmyPerSettlementsByDifficulty?: readonly number[];
  /** Phase 17a (M12): a fleet hunts weaker enemy fleets this many tiles away. */
  fleetHuntTiles: number;
  /** A fleet attacks an enemy fleet only with this much of its strength, percent. */
  fleetAttackRatioPct: number;
  pathNodes: number;
  /** Weighted A* for computer searches (`ai.pathHeuristicPct`); default 100 (exact). */
  pathHeuristicPct?: number;
  aiResolves: number;
  aiCloseCallBp: readonly number[];
}

const PERSONALITY_ORDER = [
  'expansionist',
  'opportunist',
  'mercantile',
  'devout',
  'defensive',
] as const;

function strengthOf(world: World, units: readonly { unit: string; men: number }[]): number {
  let s = 0;
  for (const u of units) {
    const d = world.units[u.unit];
    if (d) s += u.men * (d.attack + d.defence + d.armour + d.missile + 1);
  }
  return s;
}

/** Total military strength of a faction (garrisons and armies). */
export function factionStrength(world: World, state: GameState, faction: string): number {
  let s = 0;
  for (const id of settlementsOf(state.settlements, faction))
    s += strengthOf(world, state.settlements[id]!.garrison);
  for (const id of armiesOf(state.armies, faction)) s += strengthOf(world, state.armies[id]!.units);
  return s;
}

/**
 * Strength of two realms at their shared front (Phase 13a): each side's garrisons in the
 * settlements that border the other realm, plus each side's field armies within `radius` tiles
 * of any of those settlements. A realm with no settlement bordering the other has nothing there.
 */
export function frontStrength(
  world: World,
  state: GameState,
  me: string,
  them: string,
  radius: number,
): { mine: number; theirs: number } {
  const tiles: number[] = [];
  let mine = 0;
  let theirs = 0;
  const borders = (owner: string, other: string) => {
    for (const id of settlementsOf(state.settlements, owner)) {
      const touches = (world.neighbours[id] ?? []).some(
        (n) => state.settlements[n]?.owner === other,
      );
      if (!touches) continue;
      const g = strengthOf(world, state.settlements[id]!.garrison);
      if (owner === me) mine += g;
      else theirs += g;
      const tile = world.settlementTile[id];
      if (tile !== undefined) tiles.push(tile);
    }
  };
  borders(me, them);
  borders(them, me);
  if (tiles.length === 0) return { mine, theirs };
  const near = (tile: number) => tiles.some((t) => cheb(world, t, tile) <= radius);
  for (const id of armiesOf(state.armies, me)) {
    const a = state.armies[id]!;
    if (near(a.tile)) mine += strengthOf(world, a.units);
  }
  for (const id of armiesOf(state.armies, them)) {
    const a = state.armies[id]!;
    if (near(a.tile)) theirs += strengthOf(world, a.units);
  }
  return { mine, theirs };
}

/** A per-difficulty balance value [Easy, Normal, Hard, Very hard]; Normal when unknown (Phase 13a). */
export function byDifficulty(list: readonly number[], difficulty: string | undefined): number {
  const level = DIFFICULTIES.indexOf((difficulty ?? 'normal') as (typeof DIFFICULTIES)[number]);
  return list[level < 0 ? 1 : level] ?? list[1] ?? 0;
}

/** Actions an army may take in one turn at a difficulty (Phase 13a). */
export function armyActionsFor(settings: MilitarySettings, difficulty: string | undefined): number {
  return Math.max(1, byDifficulty(settings.armyActionsPerTurn, difficulty));
}

function side(
  world: World,
  owner: string,
  units: readonly { unit: string; men: number; exp?: number }[],
): BattleSideInput {
  return {
    owner,
    units: units
      .filter((u) => world.units[u.unit])
      .map((u) => ({ unit: world.units[u.unit]!, men: u.men, exp: u.exp ?? 0 })),
    command: 1,
    stance: 'balanced',
    homeSoil: false,
  };
}

/** Several id-ordered lists as one id-ordered list (each id is in one list only). */
function mergeInIdOrder(lists: readonly (readonly string[])[]): string[] {
  if (lists.length === 0) return [];
  // The longest list (the Independents' hundreds of settlements) is merged with the rest, which
  // are short, in one pass; sorting everything together would cost more than the old scan.
  let longest = 0;
  for (let i = 1; i < lists.length; i++) if (lists[i]!.length > lists[longest]!.length) longest = i;
  const rest: string[] = [];
  lists.forEach((list, i) => {
    if (i !== longest) for (const id of list) rest.push(id);
  });
  rest.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const main = lists[longest]!;
  const out: string[] = [];
  let i = 0;
  let j = 0;
  while (i < main.length && j < rest.length)
    out.push(main[i]! < rest[j]! ? main[i++]! : rest[j++]!);
  while (i < main.length) out.push(main[i++]!);
  while (j < rest.length) out.push(rest[j++]!);
  return out;
}

function cheb(world: World, a: number, b: number): number {
  const cols = world.map!.cols;
  const dcRaw = Math.abs((a % cols) - (b % cols));
  return Math.max(
    Math.min(dcRaw, cols - dcRaw),
    Math.abs(Math.floor(a / cols) - Math.floor(b / cols)),
  );
}

/**
 * The first hostile army, in id order, on one of the eight tiles around `tile` (columns wrap).
 * Speed pass 3: looked up by tile instead of testing every army in the world; the answer is the
 * one that test gave (the smallest id among the hostile armies at distance 1).
 */
function adjacentFoeOf(
  world: World,
  s: GameState,
  faction: string,
  tile: number,
): string | undefined {
  const map = world.map!;
  const byTile = armiesByTile(s.armies);
  const col = tile % map.cols;
  const row = Math.floor(tile / map.cols);
  let best: string | undefined;
  for (let dr = -1; dr <= 1; dr++) {
    if (row + dr < 0 || row + dr >= map.rows) continue;
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const t = (row + dr) * map.cols + ((((col + dc) % map.cols) + map.cols) % map.cols);
      for (const oid of byTile.get(t) ?? []) {
        if (best !== undefined && oid >= best) break;
        const o = s.armies[oid]!;
        if (o.owner !== faction && isHostile(s, faction, o.owner)) {
          best = oid;
          break;
        }
      }
    }
  }
  return best;
}

/** Win chance: analytic estimate, refined with a few real resolves only for close calls (brief §5.15). */
function winChance(
  world: World,
  s: GameState,
  settings: MilitarySettings,
  resolves: Budget,
  a: BattleSideInput,
  d: BattleSideInput,
  wallPct: number,
  salt: number,
): number {
  const field = { terrain: 'plains', riverCrossing: false, wallPct };
  const est = estimateBattle(world.battle, a, d, field);
  const [lo = 4000, hi = 7500] = settings.aiCloseCallBp;
  if (est < lo || est > hi || !resolves.spend(settings.aiResolves)) return est;
  return previewBattle(world.battle, a, d, field, s.rng, salt, settings.aiResolves).attackerWinBp;
}

/** Treaties the AI keeps: never allies, overlord, vassals or a ceasefire; peace only for the aggressive. */
function willingToAttack(s: GameState, f: string, other: string, personality: string): boolean {
  const st = stanceOf(s, f, other);
  if (st === 'alliance' || st === 'overlordship' || st === 'ceasefire') return false;
  if (st === 'peace') return personality === 'expansionist' || personality === 'opportunist';
  return true;
}

export function decideMilitary(
  world: World,
  state: GameState,
  faction: string,
  settings: MilitarySettings,
  budgets: { targets: Budget; resolves: Budget },
): Command[] {
  return planMilitary(world, state, faction, settings, budgets).commands;
}

/**
 * `decideMilitary`, also returning the state its orders arrived at and what happened on the way
 * (speed pass): every order is tried on a working copy as it is chosen, so the turn can take that
 * result instead of applying the orders again.
 */
export function planMilitary(
  world: World,
  state: GameState,
  faction: string,
  settings: MilitarySettings,
  budgets: { targets: Budget; resolves: Budget },
): Plan {
  return runSteps(planMilitarySteps(world, state, faction, settings, budgets));
}

/** `planMilitary` in pieces (speed pass 4): a pause is possible after every army. */
export function* planMilitarySteps(
  world: World,
  state: GameState,
  faction: string,
  settings: MilitarySettings,
  budgets: { targets: Budget; resolves: Budget },
  /** The batch the orders are tried in (see `planAgentsSteps` in courtAi.ts). */
  batch: CommandBatch = newCommandBatch(),
): Steps<Plan> {
  const fdata = world.factions[faction];
  if (!fdata || !world.map || !state.factions[faction]) return { commands: [], state, events: [] };
  const out: Command[] = [];
  const events: GameEvent[] = [];
  let s = state;
  const issue = (cmd: Command) => {
    const r = applyCommandsStep(world, s, [cmd], batch, true);
    if (r.events.some((e) => e.type === 'CommandRejected')) return false;
    s = r.state;
    out.push(cmd);
    for (const e of r.events) events.push(e);
    return true;
  };
  const rng = deriveRng(
    state.rng,
    (state.meta.turn * 7919 + faction.length * 104729 + faction.charCodeAt(0)) >>> 0,
  );
  const years = yearsOfTurns(state.meta.turn, state.meta.pacing);
  const myWars = s.wars
    .filter((w) => w.split('|').includes(faction))
    .map((w) => w.split('|').find((f) => f !== faction)!);

  // 1. Peace when losing or weary (the receiver decides by rule).
  for (const enemy of myWars) {
    if (
      isLosing(world.war, s, faction, enemy) ||
      yearsAtWar(s, faction, enemy) >= world.war.wearinessYears
    ) {
      if (acceptsPeace(world.war, s, enemy, faction))
        issue({ type: 'ProposePeace', factionId: faction, target: enemy });
    }
  }

  // 2. War declaration on a neighbour that is weak where the two realms meet.
  const owned = settlementsOf(s.settlements, faction);
  const wars = s.wars.filter((w) => w.split('|').includes(faction)).length;
  const aggression = s.rules.aiAggressionPct ?? 100;
  const fs = s.factions[faction]!;
  // Phase 13a: no war without a reserve, so more wars do not mean more bankruptcies.
  const solvent =
    fs.treasury >= fs.lastExpenses * settings.declareWarReserveTurns &&
    fs.lastIncome >= fs.lastExpenses;
  const maxWars = settings.maxWarsByDifficulty
    ? byDifficulty(settings.maxWarsByDifficulty, s.rules.difficulty)
    : settings.maxWars;
  if (years >= settings.warGraceYears && wars < maxWars && owned.length > 0 && solvent) {
    // Difficulty (Phase 7): aggression scales how readily computer realms declare war.
    const chance = Math.trunc(
      ((settings.declareWarChanceBp[PERSONALITY_ORDER.indexOf(fdata.personality)] ?? 0) *
        aggression) /
        100,
    );
    // Owner request (6 December 2026): by difficulty, computer realms single out a human neighbour
    // (more likely to declare war, with less of an edge, and the human realm ranked higher).
    const humanPct = byLevel(world.rules.aiTargetHumanPct, s.rules.difficulty, 100);
    const neighbours = new Set<string>();
    for (const id of owned)
      for (const n of world.neighbours[id] ?? []) {
        const o = s.settlements[n]?.owner;
        if (
          o &&
          o !== faction &&
          o !== 'independent' &&
          knowsSettlement(world, s, faction, n) &&
          !s.wars.includes(o < faction ? `${o}|${faction}` : `${faction}|${o}`) &&
          willingToAttack(s, faction, o, fdata.personality)
        )
          neighbours.add(o);
      }
    const nearHuman = [...neighbours].some((o) => humanRealm(s, o));
    const [roll] = nextInt(rng, 10000);
    if (roll < (nearHuman ? Math.trunc((chance * humanPct) / 100) : chance)) {
      const total = factionStrength(world, s, faction);
      // Phase 13a: the test is made at the shared front (brief §5.15 "near the front"), with
      // the target's strength there thinned by the other wars it fights (opportunism).
      // Owner decision (14 December 2026): the margin needed is set per level and is the same
      // against anyone: Hard is bold (attacks while weaker), Very hard is strong but attacks only
      // when ahead. Aggression and the human focus change how often and whom, not the margin.
      const margin = byLevel(
        world.rules.aiDeclareMarginPct,
        s.rules.difficulty,
        settings.declareWarStrengthPct,
      );
      let best: { f: string; score: number } | null = null;
      // Phase 15a: the realms holding what our ambitions name are the likelier targets.
      const wanted = new Set(
        ambitionTargets(world, s, faction).map((t) => s.settlements[t]?.owner),
      );
      for (const f of [...neighbours].sort()) {
        if (!budgets.targets.spend()) break;
        if (total * 100 < factionStrength(world, s, f) * settings.declareWarMinTotalPct) continue;
        const front = frontStrength(world, s, faction, f, settings.frontRadiusTiles);
        const theirWars = s.wars.filter((w) => w.split('|').includes(f)).length;
        const theirs = Math.max(
          1,
          Math.trunc((front.theirs * 100) / (100 + settings.enemyWarDiscountPct * theirWars)),
        );
        const pct = humanRealm(s, f) ? humanPct : 100;
        if (front.mine * 100 < theirs * margin) continue;
        const score = Math.trunc(
          (front.mine * (wanted.has(f) ? 100 + settings.ambitionWarBonusPct : 100) * pct) /
            (theirs * 100),
        );
        if (!best || score > best.score) best = { f, score };
      }
      if (best) issue({ type: 'DeclareWar', factionId: faction, target: best.f });
    }
  }

  yield;
  // Hostile targets: settlements of enemies at war, plus Independent settlements for expansionist or opportunist factions after the grace years.
  const aggressive = fdata.personality === 'expansionist' || fdata.personality === 'opportunist';
  // (Speed pass: taken owner by owner from the table of who holds what, not by looking at
  // every settlement in the world: the hostile owners' settlements, in id order.)
  const hostileLists: (readonly string[])[] = [];
  for (const [o, held] of settlementsByOwner(s.settlements)) {
    if (o === faction) continue;
    if (
      o === 'independent' ? aggressive && years >= settings.warGraceYears : isHostile(s, faction, o)
    )
      hostileLists.push(held);
  }
  // Phase 18d (R12): the goals of the holy wars it has joined, even where no lord holds them.
  const holyGoals = new Set(
    s.sanctionedWars.filter((w) => !w.spoils && w.joiners.includes(faction)).map((w) => w.target),
  );
  if (!(aggressive && years >= settings.warGraceYears)) {
    const free = [...holyGoals].sort().filter((t) => s.settlements[t]?.owner === 'independent');
    if (free.length) hostileLists.push(free);
  }
  // Phase 17c-3 (J3): never a town the realm doesn't know of.
  const targets = mergeInIdOrder(hostileLists).filter(
    (id) => !s.settlements[id]!.dormant && knowsSettlement(world, s, faction, id),
  );
  const placedTargets = targets.filter((t) => world.settlementTile[t] !== undefined);
  // Phase 15a: places our ambitions name (armies are drawn to them).
  const ambitionPlaces = new Set(ambitionTargets(world, s, faction));
  // Their columns and rows, for the nearest-target search below.
  const mapCols = world.map.cols;
  const targetCol = new Int32Array(placedTargets.length);
  const targetRow = new Int32Array(placedTargets.length);
  // Who held each target when the turn's plan began (Phase 13a: armies act several times, and
  // a target taken meanwhile is skipped).
  const targetOwner = placedTargets.map((t) => s.settlements[t]!.owner);
  placedTargets.forEach((t, i) => {
    const tile = world.settlementTile[t]!;
    targetCol[i] = tile % mapCols;
    targetRow[i] = Math.floor(tile / mapCols);
  });

  // 3. Field armies: form one from the strongest garrison when there are targets and too few armies.
  const armies = () => armiesOf(s.armies, faction);
  if (targets.length > 0) {
    const perArmy = settings.fieldArmyPerSettlementsByDifficulty
      ? byDifficulty(settings.fieldArmyPerSettlementsByDifficulty, s.rules.difficulty)
      : settings.fieldArmyPerSettlements;
    const wanted = Math.max(1, Math.ceil(owned.length / Math.max(1, perArmy)));
    if (armies().length < wanted) {
      const source = owned
        .filter((id) => s.settlements[id]!.garrison.length >= 3 && !s.settlements[id]!.siege)
        .sort(
          (a, b) =>
            s.settlements[b]!.garrison.length - s.settlements[a]!.garrison.length ||
            (a < b ? -1 : 1),
        )[0];
      if (source) {
        const g = s.settlements[source]!.garrison;
        const take = Array.from({ length: g.length - 1 }, (_, i) => i + 1); // keep one unit at home
        issue({ type: 'FormArmy', factionId: faction, settlementId: source, units: take });
      }
    }
  }

  // 4. Army actions. Phase 13a: an army may act again while it has movement left (march, then
  // attack; or attack again after a victory, which costs only part of its movement).
  const attackMin = byDifficulty(settings.attackMinBp, s.rules.difficulty);
  const assaultMax = byDifficulty(settings.assaultMaxWallPct, s.rules.difficulty);
  const actionsPerTurn = armyActionsFor(settings, s.rules.difficulty);
  /** One action for an army; true when it acted and may have movement left to act again. */
  const actOnce = (aid: string): boolean => {
    const army = s.armies[aid];
    if (!army || army.movement <= 0) return false;
    // Adjacent enemy armies: attack if favourable.
    // (The distance is tested first: it is the cheapest test and nearly always fails.)
    const adjacentFoe = adjacentFoeOf(world, s, faction, army.tile);
    if (adjacentFoe) {
      const foe = s.armies[adjacentFoe]!;
      // Armies next to the battle join it on both sides (owner request, December 2026).
      const sides = fieldBattleArmies(world, s, aid, adjacentFoe, world.siege.reinforceMaxArmies);
      if (
        winChance(
          world,
          s,
          settings,
          budgets.resolves,
          side(
            world,
            faction,
            sides.attackers.flatMap((x) => x.units),
          ),
          side(
            world,
            foe.owner,
            sides.defenders.flatMap((x) => x.units),
          ),
          100,
          aid.length,
        ) >= attackMin
      )
        return issue({
          type: 'AttackArmy',
          factionId: faction,
          armyId: aid,
          targetArmyId: adjacentFoe,
          stance: 'balanced',
        });
    }
    if (placedTargets.length === 0) return false;
    // Nearest targets by straight distance (cheap), then a real path. Phase 13a: Independent
    // settlements count as `independentTargetPenaltyTiles` further away, so armies go for enemy
    // realms first. The three best, best first (ties by id): picked in one pass, the same three
    // a full sort would put first.
    const ranked: { t: string; d: number; k: number }[] = [];
    const armyCol = army.tile % mapCols;
    const armyRow = Math.floor(army.tile / mapCols);
    for (let k = 0; k < placedTargets.length; k++) {
      const t = placedTargets[k]!;
      const owner = s.settlements[t]!.owner;
      // Taken earlier this turn (by us or anyone at peace with us): no longer a target.
      if (owner === faction || (owner !== targetOwner[k] && !isHostile(s, faction, owner)))
        continue;
      // The distance `cheb` gives (columns wrap), from the columns and rows worked out above.
      const dcRaw = Math.abs(armyCol - targetCol[k]!);
      const dc = Math.min(dcRaw, mapCols - dcRaw);
      const dr = Math.abs(armyRow - targetRow[k]!);
      const d = dc > dr ? dc : dr;
      let key = owner === 'independent' ? d + settings.independentTargetPenaltyTiles : d;
      if (ambitionPlaces.has(t)) key -= settings.ambitionTargetPullTiles;
      if (holyGoals.has(t)) key -= settings.holyTargetPullTiles;
      let i = ranked.length;
      if (i === 3 && (key > ranked[2]!.k || (key === ranked[2]!.k && t > ranked[2]!.t))) continue;
      while (
        i > 0 &&
        (key < ranked[i - 1]!.k || (key === ranked[i - 1]!.k && t < ranked[i - 1]!.t))
      )
        i--;
      if (i >= 3) continue;
      ranked.splice(i, 0, { t, d, k: key });
      if (ranked.length > 3) ranked.pop();
    }
    for (const { t, d } of ranked) {
      if (!budgets.targets.spend()) return false;
      const tile = world.settlementTile[t]!;
      const st = s.settlements[t]!;
      const wall = wallPctOf(world, world.siege, st);
      const onCapture = fdata.personality === 'opportunist' && st.tier >= 3 ? 'sack' : 'occupy';
      if (d === 1) {
        // Every army next to the town fights, on both sides (owner request, January 2027).
        const sides = townBattleArmies(world, s, t, aid);
        const defenders = [...st.garrison, ...sides.defenders.flatMap((x) => x.units)];
        const chance = defenders.length
          ? winChance(
              world,
              s,
              settings,
              budgets.resolves,
              side(
                world,
                faction,
                sides.besiegers.flatMap((x) => x.units),
              ),
              side(world, st.owner, defenders),
              stormWallPct(world, world.siege, s, st, faction, sides),
              t.length,
            )
          : 10000;
        const attack = (stance: 'balanced' | 'aggressive', assault: boolean) =>
          issue({
            type: 'AttackSettlement',
            factionId: faction,
            armyId: aid,
            settlementId: t,
            stance,
            assault,
            onCapture,
          });
        // Phase 17b (N5): walls can't be stormed until the siege works are ready; until then the
        // army besieges, and hunger may open the gates first (N4).
        const need = stormNeeds(world, s, aid, t);
        const ready = !need || need.turns === 0;
        if (ready && wall <= 100) return chance >= attackMin && attack('balanced', true);
        if (ready && wall <= assaultMax && chance >= attackMin) return attack('aggressive', true);
        if (!st.siege) {
          attack('balanced', false);
          return false; // a siege ends the army's turn
        }
        // Phase 13a: join a siege our side is already making (it ends the army's turn).
        const ours = st.siege.by === faction || stanceOf(s, faction, st.siege.by) === 'alliance';
        if (ours && st.siege.armyId !== aid && !(st.siege.joined ?? []).includes(aid))
          attack('balanced', false);
        return false;
      }
      // Different land masses: no land route can exist, so skip the search and try to sail.
      // Skip hopeless searches: across the sea, or through closed borders (region graph check).
      const path =
        sameLandMass(world, army.tile, tile) && regionRouteOpen(world, s, faction, army.tile, tile)
          ? findPath(
              world,
              s,
              faction,
              army.tile,
              tile,
              settings.pathNodes,
              settings.pathHeuristicPct,
            )
          : null;
      if (!path) {
        // No land route: sail from the port the army stands in to the target port, if one is in range.
        const here = settlementsOn(world, army.tile)[0];
        if (here && s.settlements[here]!.owner === faction && world.settlements[t]?.isPort) {
          const lane = (world.seaLanes[here] ?? []).find(
            (l) =>
              l.to === t &&
              l.tiles <= world.sailTilesPerTurn &&
              (!l.deep || deepLaneOpen(world, s, faction, here, t)),
          );
          if (lane && issue({ type: 'SailArmy', factionId: faction, armyId: aid, toSettlement: t }))
            return false;
        }
        continue;
      }
      // Walk up to the tile next to the target (the move stops on contact anyway).
      const steps = path.tiles.slice(0, -1);
      if (steps.length === 0) return false;
      return issue({ type: 'MoveArmy', factionId: faction, armyId: aid, path: steps });
    }
    return false;
  };
  for (const aid of armies()) {
    for (let n = 0; n < actionsPerTurn; n++) {
      const before = s.armies[aid];
      if (!actOnce(aid)) break;
      const after = s.armies[aid];
      // Stop when the army is gone or nothing about it changed (no progress to build on).
      if (!after || !before || (after.tile === before.tile && after.movement === before.movement))
        break;
      yield;
    }
    yield;
  }

  // 5. Sally from besieged settlements when those who would fight can win: the garrison, an army
  // inside and the armies next to the town, against every besieger there.
  for (const id of owned) {
    const st = s.settlements[id];
    if (!st?.siege || st.owner !== faction) continue;
    if (!canSally(world, s, id)) continue;
    const sides = townBattleArmies(world, s, id, besiegerOf(world, s, id)!.id);
    const chance = winChance(
      world,
      s,
      settings,
      budgets.resolves,
      side(world, faction, [...st.garrison, ...sides.defenders.flatMap((x) => x.units)]),
      side(
        world,
        sides.besiegers[0]!.owner,
        sides.besiegers.flatMap((x) => x.units),
      ),
      100,
      id.length,
    );
    if (chance >= attackMin)
      issue({ type: 'Sally', factionId: faction, settlementId: id, stance: 'balanced' });
  }
  return { commands: out, state: s, events };
}
