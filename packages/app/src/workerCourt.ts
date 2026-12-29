/**
 * Phase 4 views for the worker: families, characters, agents and the fog of
 * war. Pure functions of (world, state, player faction).
 */
import {
  AGENT_ACTIONS,
  AGENT_KINDS,
  MAP_COLS,
  agentAge,
  agentChance,
  calmBpOf,
  charactersOf,
  chebyshev,
  clericBpYear,
  clericPlaces,
  clericTaskChance,
  clericTown,
  clericWork,
  clericsFull,
  currentSnow,
  dateOfTurn,
  effectiveAttrs,
  findPath,
  sameLandMass,
  groupOf,
  isAlive,
  isEligible,
  lawOf,
  merchantIncomeYear,
  postOf,
  recruitCap,
  sortedIds,
  stableIds,
  stepCost,
  validateCommand,
  type AgentOrderKind,
  type AgentKind,
  type ClericTask,
  type AgentState,
  type CharacterState,
  type Command,
  type GameState,
  type World,
  religionOf,
} from '@anno/sim';
import { seenBy } from './workerVis.ts';
import { factionById, religionById, settlementById } from './staticData.ts';
import { factionColor } from './colors.ts';
import { turnsAlong } from './turnsAlong.ts';

const colRow = (tile: number) => ({ col: tile % MAP_COLS, row: Math.floor(tile / MAP_COLS) });
const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;
const factionName = (f: string) =>
  f === 'independent' ? 'Independent' : (factionById.get(f)?.name ?? f);
const colorOf = (f: string) => factionColor(f);

const ATTRS = ['command', 'administration', 'piety', 'influence', 'renown'] as const;
/**
 * Phase 12b: where each attribute comes from: the character's own value, then every trait level
 * and retinue member that changes it, then the limit if the sum was cut to 0–10 (Renown −5 to +5).
 */
function attributeSources(
  world: World,
  c: CharacterState,
): Record<(typeof ATTRS)[number], { label: string; value: number }[]> {
  const eff = effectiveAttrs(world, c);
  const out = {} as Record<(typeof ATTRS)[number], { label: string; value: number }[]>;
  for (const k of ATTRS) {
    const parts = [{ label: '@base', value: c.attrs[k] }];
    for (const id of sortedIds(c.traits)) {
      const lv = world.traits[id]?.levels.find((l) => l.level === c.traits[id]);
      const v = lv?.effects[k] ?? 0;
      if (v) parts.push({ label: lv!.label, value: v });
    }
    for (const id of c.retinue) {
      const r = world.retinue[id];
      const v = r?.effects[k] ?? 0;
      if (v) parts.push({ label: r!.name, value: v });
    }
    const sum = parts.reduce((n, p) => n + p.value, 0);
    if (sum !== eff[k]) parts.push({ label: '@limit', value: eff[k] - sum });
    out[k] = parts;
  }
  return out;
}

/**
 * Speed pass 4 (December 2026): everyone's children, in id order, worked out once per people record
 * (a late game keeps 17,000 people; the family window asked all of them for every relative shown).
 * Nothing edits a state's people in place once the worker holds it.
 */
const childrenByParent = new WeakMap<object, ReadonlyMap<string, readonly string[]>>();
const NO_CHILDREN: readonly string[] = Object.freeze([]);

export function childrenOf(characters: GameState['characters'], parent: string): readonly string[] {
  let index = childrenByParent.get(characters);
  if (!index) {
    const out = new Map<string, string[]>();
    const add = (p: string, id: string) => {
      const list = out.get(p);
      if (list) list.push(id);
      else out.set(p, [id]);
    };
    for (const id of stableIds(characters)) {
      const { father, mother } = characters[id]!;
      if (father) add(father, id);
      if (mother && mother !== father) add(mother, id);
    }
    index = out;
    childrenByParent.set(characters, index);
  }
  return index.get(parent) ?? NO_CHILDREN;
}

export function characterView(world: World, s: GameState, c: CharacterState, me: string | null) {
  const year = yearOf(s);
  const court = s.courts[c.faction];
  const post = postOf(s, c.id);
  const law = lawOf(world, c.faction);
  const kids = childrenOf(s.characters, c.id).slice();
  const mine = c.faction === me;
  return {
    id: c.id,
    name: c.name,
    female: c.female,
    faction: c.faction,
    factionName: factionName(c.faction),
    color: colorOf(c.faction),
    age: (c.deathYear ?? year) - c.birthYear,
    birthYear: c.birthYear,
    deathYear: c.deathYear,
    alive: isAlive(c),
    attrs: effectiveAttrs(world, c),
    attrParts: attributeSources(world, c),
    traits: sortedIds(c.traits).map((id) => {
      const t = world.traits[id];
      const level = c.traits[id]!;
      return {
        id,
        level,
        label: t?.levels.find((l) => l.level === level)?.label ?? id,
        category: t?.category ?? 'personal',
      };
    }),
    retinue: c.retinue.map((id) => ({ id, name: world.retinue[id]?.name ?? id })),
    post: post
      ? post.kind === 'general'
        ? { kind: 'general' as const, id: post.armyId, name: '' }
        : {
            kind: 'governor' as const,
            id: post.settlementId,
            name: settlementById.get(post.settlementId)?.name ?? post.settlementId,
          }
      : null,
    isRuler: court?.ruler === c.id,
    isHeir: court?.heir === c.id,
    family: c.family,
    ofDynasty: c.dynasty === c.faction,
    generated: c.id.startsWith('ch_'),
    spouseId: c.spouse,
    fatherId: c.father,
    motherId: c.mother,
    childIds: kids,
    adoptable: c.adoptable,
    canDesignate:
      mine &&
      law === 'designation' &&
      court?.ruler !== c.id &&
      court?.heir !== c.id &&
      isEligible(world, c, c.faction, law, year),
    canAdopt: mine && c.adoptable && !c.family && isAlive(c),
    canTakeField:
      mine &&
      isAlive(c) &&
      (c.deathYear ?? year) - c.birthYear >=
        (world.cultures[world.factions[c.faction]?.culture ?? '']?.comingOfAge ?? 16) &&
      post?.kind !== 'general',
  };
}
export type CharacterView = ReturnType<typeof characterView>;

/**
 * The family of a faction as generations around the ruler: grandparents (−2)
 * to great-grandchildren (+3), spouses beside their partners, plus captains.
 */
export function courtView(world: World, s: GameState, faction: string, me: string | null) {
  const court = s.courts[faction];
  if (!court?.ruler) return null;
  const gen = new Map<string, number>();
  const queue: string[] = [court.ruler];
  gen.set(court.ruler, 0);
  while (queue.length) {
    const id = queue.shift()!;
    const g = gen.get(id)!;
    const c = s.characters[id];
    if (!c) continue;
    const link = (other: string | null | undefined, d: number) => {
      if (!other || gen.has(other) || !s.characters[other]) return;
      const ng = g + d;
      if (ng < -2 || ng > 3) return;
      gen.set(other, ng);
      queue.push(other);
    };
    link(c.father, -1);
    link(c.mother, -1);
    for (const k of childrenOf(s.characters, id)) link(k, 1);
    if (c.spouse && !gen.has(c.spouse) && s.characters[c.spouse]) gen.set(c.spouse, g);
  }
  const people = [...gen.entries()]
    .sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))
    .map(([id, g]) => ({ ...characterView(world, s, s.characters[id]!, me), gen: g }));
  const captains = charactersOf(s.characters, faction)
    .map((id) => s.characters[id]!)
    .filter((c) => !c.family && isAlive(c))
    .map((c) => characterView(world, s, c, me));
  return {
    faction,
    factionName: factionName(faction),
    color: colorOf(faction),
    law: lawOf(world, faction),
    femaleRulers: world.factions[faction]?.femaleRulersAllowed ?? false,
    rulerId: court.ruler,
    heirId: court.heir,
    people,
    captains,
  };
}
export type CourtView = NonNullable<ReturnType<typeof courtView>>;

/** People of the player's faction free to take a post (adults, alive, not holding another post). */
export function candidates(
  world: World,
  s: GameState,
  faction: string,
  kind: 'general' | 'governor',
  /** For a governor: the settlement being chosen for (its current governor stays listed). */
  settlementId?: string,
) {
  const year = yearOf(s);
  const coa = world.cultures[world.factions[faction]?.culture ?? '']?.comingOfAge ?? 16;
  return charactersOf(s.characters, faction)
    .map((id) => s.characters[id]!)
    .filter((c) => isAlive(c) && year - c.birthYear >= coa)
    .filter((c) => {
      // Owner request: only people who are free; nobody already governing elsewhere or leading
      // an army. A settlement's own governor stays in its list.
      const p = postOf(s, c.id);
      return (
        !p || (kind === 'governor' && p.kind === 'governor' && p.settlementId === settlementId)
      );
    })
    .map((c) => {
      const a = effectiveAttrs(world, c);
      return { id: c.id, name: c.name, command: a.command, administration: a.administration };
    })
    .sort((x, y) =>
      kind === 'general' ? y.command - x.command : y.administration - x.administration,
    );
}

export function agentKindName(
  world: World,
  s: GameState,
  faction: string,
  kind: AgentKind,
): string | null {
  if (kind !== 'cleric') return null;
  const religion = religionOf(world, s, faction);
  return religion ? (religionById.get(religion)?.clericName ?? null) : null;
}

/** Agent markers the player can see (own always; others only within sight). */
export function agentMarkers(world: World, s: GameState, me: string | null) {
  const vis = me ? seenBy(world, s, me) : null;
  return sortedIds(s.agents)
    .map((id) => s.agents[id]!)
    .filter((a) => !vis || a.owner === me || vis[a.tile] === 1)
    .map((a) => ({
      id: a.id,
      owner: a.owner,
      kind: a.kind,
      ...colRow(a.tile),
      color: colorOf(a.owner),
      mine: a.owner === me,
      spent: a.movement <= 0,
      group: groupOf(world, world.factions[a.owner]?.culture ?? ''),
    }));
}

/** The town a cleric works in, the people it wins there a year (bp), and whether there is room. */
function missionOf(world: World, s: GameState, a: AgentState) {
  const town = clericTown(world, s, a.tile);
  if (town === null) return null;
  const work = clericWork(world, s, town).find(
    (w) => w.working.includes(a.id) || w.idle.includes(a.id),
  );
  if (!work) return null;
  return {
    town: settlementById.get(town)?.name ?? town,
    bp: clericBpYear(world.agents, a),
    room: work.working.includes(a.id),
    places: clericPlaces(world, s.settlements[town]!, work.faith),
    most: world.agents.clericsPerTownMax,
  };
}

/** Faiths whose word is "the word of the Lord"; the others spread the faith. */
const CHRISTIAN = new Set([
  'latin_christianity',
  'eastern_orthodox',
  'miaphysite',
  'church_of_the_east',
  'reformed_church',
]);

/** A cleric's two standing tasks where it stands: the chance each turn, or why there is no work. */
function tasksOf(world: World, s: GameState, a: AgentState) {
  const town = clericTown(world, s, a.tile);
  const at = (task: ClericTask) => {
    const est = town === null ? null : clericTaskChance(world, s, a, town, task);
    if (est === null) return { chance: null, reason: 'no town here' };
    return 'reason' in est
      ? { chance: null, reason: est.reason }
      : { chance: est.chance, reason: null };
  };
  return {
    chosen: a.task ?? null,
    lord: CHRISTIAN.has(religionOf(world, s, a.owner) ?? ''),
    calm: at('calm'),
    spread: at('spread'),
    // The townspeople who follow its faith, percent: calming works in proportion.
    followers:
      town === null
        ? 0
        : Math.round(
            (s.settlements[town]!.religion[religionOf(world, s, a.owner) ?? ''] ?? 0) / 100,
          ),
    calmNow: town === null ? 0 : calmBpOf(world.faith, s.faith.calm[town], s.meta.turn) / 100,
    calmMax: world.faith.calmMaxBp / 100,
    order: world.faith.calmOrderBp / 100,
    years: world.faith.calmYears,
    // What it wins over a year without this task, and with it.
    usual: clericBpYear(world.agents, { skill: a.skill }) / 100,
    doubled: clericBpYear(world.agents, { skill: a.skill, task: 'spread' }) / 100,
  };
}

/** Everything within an agent's reach that it could act on, with the chance of each. */
export function agentDetail(world: World, s: GameState, id: string, me: string | null) {
  const a = s.agents[id];
  if (!a) return null;
  const mine = a.owner === me;
  const cols = MAP_COLS;
  const near = (t: number) => {
    const dcRaw = Math.abs((t % cols) - (a.tile % cols));
    return (
      Math.max(
        Math.min(dcRaw, cols - dcRaw),
        Math.abs(Math.floor(t / cols) - Math.floor(a.tile / cols)),
      ) <= 1
    );
  };
  const options: {
    action: AgentOrderKind;
    targetId: string;
    targetName: string;
    chain?: string;
    chance: number | null;
    cost: number;
    reason: string | null;
  }[] = [];
  const add = (action: AgentOrderKind, targetId: string, targetName: string, chain?: string) => {
    const cmd = {
      type: 'AgentAction' as const,
      factionId: a.owner,
      agentId: a.id,
      action,
      targetId,
      ...(chain ? { chain } : {}),
    };
    const est = agentChance(world, s, cmd);
    const reason = 'reason' in est ? est.reason : validateCommand(world, s, cmd);
    options.push({
      action,
      targetId,
      targetName,
      ...(chain ? { chain } : {}),
      chance: 'reason' in est ? null : est.chance,
      cost: 'reason' in est ? 0 : est.cost,
      reason: reason ?? null,
    });
  };
  if (mine) {
    const allowed = AGENT_ACTIONS[a.kind] as readonly AgentOrderKind[];
    for (const sid of sortedIds(world.settlementTile)) {
      const st = s.settlements[sid];
      if (!st || !near(world.settlementTile[sid]!)) continue;
      const name = settlementById.get(sid)?.name ?? sid;
      if (st.owner === a.owner) continue;
      if (allowed.includes('bribeSettlement')) add('bribeSettlement', sid, name);
      if (allowed.includes('infiltrate')) add('infiltrate', sid, name);
      if (allowed.includes('sabotage'))
        for (const chain of sortedIds(st.buildings))
          if (chain !== 'core_government') add('sabotage', sid, name, chain);
      if (allowed.includes('assassinate') && st.governor)
        add('assassinate', st.governor, s.characters[st.governor]?.name ?? st.governor);
    }
    for (const aid of sortedIds(s.armies)) {
      const army = s.armies[aid]!;
      if (army.owner === a.owner || !near(army.tile)) continue;
      if (allowed.includes('bribeArmy')) add('bribeArmy', aid, `${factionName(army.owner)}`);
      if (allowed.includes('assassinate') && army.general)
        add('assassinate', army.general, s.characters[army.general]?.name ?? army.general);
    }
    for (const gid of sortedIds(s.agents)) {
      const other = s.agents[gid]!;
      if (other.owner === a.owner || !near(other.tile)) continue;
      if (allowed.includes('counter'))
        add('counter', gid, `${factionName(other.owner)} ${other.kind}`);
      if (allowed.includes('buyOut') && other.kind === 'merchant')
        add('buyOut', gid, `${factionName(other.owner)} merchant`);
    }
  }
  return {
    id: a.id,
    kind: a.kind,
    clericName: agentKindName(world, s, a.owner, a.kind),
    name: a.name,
    owner: a.owner,
    ownerName: factionName(a.owner),
    ownerColor: colorOf(a.owner),
    mine,
    skill: a.skill,
    age: agentAge(s, a),
    // Owner request (26 December 2026): where a cleric works, and what it brings.
    ...(a.kind === 'cleric'
      ? {
          mission: missionOf(world, s, a),
          // Owner request (27 December 2026): its standing task, and what each of the two brings.
          tasks: tasksOf(world, s, a),
        }
      : {}),
    // Review 9 (14 December 2026): what a merchant earns where it stands, against its upkeep.
    ...(a.kind === 'merchant'
      ? {
          tradeYear: merchantIncomeYear(world, a),
          upkeepYear: world.agents.upkeepByKind[AGENT_KINDS.indexOf(a.kind)] ?? 0,
        }
      : {}),
    movement: a.movement,
    fullMovement: world.agents.movementPoints,
    // (Foreign agents keep their destination to themselves.)
    plan: mine ? journeyOf(world, s, a) : null,
    ...colRow(a.tile),
    options,
  };
}
export type AgentDetail = NonNullable<ReturnType<typeof agentDetail>>;

/** A route for an agent: tiles and how many are reachable this turn. */
export function planAgentRoute(
  world: World,
  s: GameState,
  id: string,
  col: number,
  row: number,
  me: string | null,
) {
  const a = s.agents[id];
  if (!a || a.owner !== me) return null;
  const goal = row * MAP_COLS + col;
  if (goal === a.tile) return null;
  // (Speed pass 4: no way leads to another land mass; the search went through the whole continent
  // to find that out, for every square of sea the pointer crossed.)
  if (!sameLandMass(world, a.tile, goal)) return null;
  const path = findPath(world, s, a.owner, a.tile, goal, undefined, 100, false);
  if (!path) return null;
  const stepTurns = turnsAlong(path.costs, a.movement, world.agents.movementPoints);
  return {
    tiles: path.tiles.map(colRow),
    reachable: stepTurns.filter((t) => t === 1).length,
    stepTurns,
    movePath: path.tiles,
  };
}

/** Per square: its nearest settlement (towns do not move, nor do they change their names). */
const nearest = new WeakMap<World, Map<number, string>>();

/** The nearest settlement to a tile. (Speed pass 4: looked for once per square.) */
export function nearestTown(world: World, tile: number): string {
  let byTile = nearest.get(world);
  if (!byTile) nearest.set(world, (byTile = new Map()));
  const known = byTile.get(tile);
  if (known !== undefined) return known;
  let near = '';
  let best = Infinity;
  for (const sid of sortedIds(world.settlementTile)) {
    const d = chebyshev(world, tile, world.settlementTile[sid]!);
    if (d < best) {
      best = d;
      near = settlementById.get(sid)?.name ?? sid;
    }
  }
  byTile.set(tile, near);
  return near;
}

/** The rest of an agent's journey: its squares, the turn each is reached, and where it ends. */
function journeyOf(world: World, s: GameState, a: AgentState) {
  if (!a.plan?.length || !world.map) return null;
  const snow = currentSnow(s);
  const costs: number[] = [];
  let prev = a.tile;
  for (const to of a.plan) {
    const c = prev % MAP_COLS;
    const r = Math.floor(prev / MAP_COLS);
    let dc = (to % MAP_COLS) - c;
    if (dc > 1) dc = -1;
    if (dc < -1) dc = 1;
    costs.push(stepCost(world, snow, c, r, dc, Math.floor(to / MAP_COLS) - r));
    prev = to;
  }
  // It walks on at the end of this turn, with its full movement.
  const stepTurns = turnsAlong(costs, 0, world.agents.movementPoints);
  return {
    tiles: a.plan.map(colRow),
    stepTurns,
    to: nearestTown(world, prev),
    turns: (stepTurns.at(-1) ?? 2) - 1,
  };
}

/** Agents the player can recruit in a settlement, with the reason when not. */
export function agentOptions(world: World, s: GameState, settlementId: string, me: string | null) {
  const st = s.settlements[settlementId];
  if (!me || !st || st.owner !== me) return [];
  // Owner request (27 December 2026): no priest symbol while the town can raise no more of them.
  const kinds = AGENT_KINDS.filter((k) => k !== 'cleric' || !clericsFull(world, s, settlementId));
  return kinds.map((kind) => {
    const cmd: Command = { type: 'RecruitAgent', factionId: me, settlementId, kind };
    const reason = validateCommand(world, s, cmd);
    return {
      kind,
      clericName: agentKindName(world, s, me, kind),
      cost: world.agents.costByKind[AGENT_KINDS.indexOf(kind)] ?? 0,
      upkeep: world.agents.upkeepByKind[AGENT_KINDS.indexOf(kind)] ?? 0,
      cap: recruitCap(world, s, me, kind),
      ok: reason === null,
      reason,
    };
  });
}

/** Armies the player may see: own always, others only within sight. */
export function visibleArmyIds(world: World, s: GameState, me: string | null): Set<string> {
  const vis = me ? seenBy(world, s, me) : null;
  return new Set(
    sortedIds(s.armies).filter(
      (id) => !vis || s.armies[id]!.owner === me || vis[s.armies[id]!.tile] === 1,
    ),
  );
}
