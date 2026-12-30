/**
 * Generals, governors, heirs and adoption (brief §5.6): the commands that
 * place characters, the effects of a governor on a settlement and of a
 * general on a battle, and what a battle does to the generals who fought it.
 */
import { capitalOf } from '../economy/formulas.ts';
import { z } from 'zod';
import { dateOfTurn } from '../calendar.ts';
import type { Balance } from '../data/schemas.ts';
import type { GovernorBonus } from '../economy/state.ts';
import type { World } from '../economy/world.ts';
import type { BattleRecord } from '../military/combat.ts';
import { bodyguardUnit } from '../economy/eligibility.ts';
import type { RngState } from '../rng.ts';
import type { ArmyState, GameState } from '../state.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import type { CommandBatch } from '../commands.ts';
import { postsOf, withEntry, withPeople } from '../indexes.ts';
import { ageOf, isAlive, isEligible, lawOf, type LifeEvent } from './life.ts';
import type { CharacterState } from './state.ts';
import { effectSum, effectiveAttrs, runTriggers, type TraitEvent } from './traits.ts';

const Id = z.string().min(1);
export const AssignGeneralSchema = z
  .object({
    type: z.literal('AssignGeneral'),
    factionId: Id,
    armyId: Id,
    characterId: Id.nullable(),
  })
  .strict();
export const AssignGovernorSchema = z
  .object({
    type: z.literal('AssignGovernor'),
    factionId: Id,
    settlementId: Id,
    characterId: Id.nullable(),
  })
  .strict();
export const DesignateHeirSchema = z
  .object({ type: z.literal('DesignateHeir'), factionId: Id, characterId: Id })
  .strict();
export const AdoptCharacterSchema = z
  .object({ type: z.literal('AdoptCharacter'), factionId: Id, characterId: Id })
  .strict();
/** Owner request (Phase 4 playtest): a family member or captain takes the field with a small guard. */
export const TakeTheFieldSchema = z
  .object({ type: z.literal('TakeTheField'), factionId: Id, characterId: Id })
  .strict();
export const POST_COMMAND_SCHEMAS = [
  TakeTheFieldSchema,
  AssignGeneralSchema,
  AssignGovernorSchema,
  DesignateHeirSchema,
  AdoptCharacterSchema,
] as const;
export type PostCommand =
  | z.infer<typeof TakeTheFieldSchema>
  | z.infer<typeof AssignGeneralSchema>
  | z.infer<typeof AssignGovernorSchema>
  | z.infer<typeof DesignateHeirSchema>
  | z.infer<typeof AdoptCharacterSchema>;

const POST_TYPES = new Set([
  'TakeTheField',
  'AssignGeneral',
  'AssignGovernor',
  'DesignateHeir',
  'AdoptCharacter',
]);
export function isPostCommand(cmd: { type: string }): cmd is PostCommand {
  return POST_TYPES.has(cmd.type);
}

export interface GovernorRules {
  incomeBpPerAdmin: number;
  corruptionCutBpPerAdmin: number;
  /** Owner request (December 2026): order a governor brings just by being there. */
  orderBp: number;
  orderBpPerAdmin: number;
}
export function governorRulesFrom(balance: Balance): GovernorRules {
  const v = (k: string) => {
    const e = balance[k];
    if (!e || typeof e.value !== 'number') throw new Error(`balance.json is missing ${k}`);
    return e.value;
  };
  return {
    incomeBpPerAdmin: v('governor.incomeBpPerAdmin'),
    corruptionCutBpPerAdmin: v('governor.corruptionCutBpPerAdmin'),
    orderBp: v('governor.orderBp'),
    orderBpPerAdmin: v('governor.orderBpPerAdmin'),
  };
}

export const DEFAULT_GOVERNOR_RULES: GovernorRules = {
  incomeBpPerAdmin: 150,
  corruptionCutBpPerAdmin: 100,
  orderBp: 500,
  orderBpPerAdmin: 75,
};

function yearOf(state: GameState): number {
  return dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year;
}

function comingOfAge(world: World, faction: string): number {
  return world.cultures[world.factions[faction]?.culture ?? '']?.comingOfAge ?? 16;
}

/** Where a character currently serves. */
export function postOf(
  state: GameState,
  id: string,
): { kind: 'general'; armyId: string } | { kind: 'governor'; settlementId: string } | null {
  // (Speed pass: looked up in a table built once per state, not by walking every army and town.)
  return postsOf(state.armies, state.settlements).get(id) ?? null;
}

/** A governor's effect on a settlement: presence and Administration raise order; Administration raises income and cuts corruption; traits add the rest. */
export function governorBonusOf(world: World, c: CharacterState): GovernorBonus {
  const a = effectiveAttrs(world, c);
  return {
    incomeBp:
      a.administration * world.governor.incomeBpPerAdmin + effectSum(world, c, 'governorIncomeBp'),
    orderBp:
      world.governor.orderBp +
      a.administration * world.governor.orderBpPerAdmin +
      effectSum(world, c, 'governorOrderBp'),
    corruptionCutBp: a.administration * world.governor.corruptionCutBpPerAdmin,
  };
}

/**
 * What an army's leader brings to battle: morale points (Command ÷ 3, like an
 * unnamed captain's 1–3, plus trait morale) and extra damage of
 * battle.leaderPctPerCommand per point of Command. An unnamed captain counts
 * as Command 2 per point of his 1–3.
 */
export function leadershipOf(
  world: World,
  state: GameState,
  army: ArmyState,
): { command: number; morale: number; leaderPct: number } {
  const g = army.general ? state.characters[army.general] : undefined;
  const per = world.battle.leaderPctPerCommand;
  if (!g || !isAlive(g))
    return { command: army.captain.command, morale: 0, leaderPct: army.captain.command * 2 * per };
  const cmd = effectiveAttrs(world, g).command;
  return {
    command: Math.min(3, Math.trunc(cmd / 3)),
    morale: effectSum(world, g, 'morale'),
    leaderPct: cmd * per,
  };
}

function canServe(
  world: World,
  state: GameState,
  c: CharacterState | undefined,
  faction: string,
): string | null {
  if (!c || !isAlive(c)) return 'no such living character';
  if (c.faction !== faction) return 'that character serves another faction';
  if (ageOf(c, yearOf(state)) < comingOfAge(world, faction)) return 'too young to serve';
  return null;
}

/** Where a character who takes the field gathers a guard: the settlement they govern, else the capital, else any held settlement. */
export function fieldSettlement(world: World, state: GameState, c: CharacterState): string | null {
  const post = postOf(state, c.id);
  if (post?.kind === 'governor') return post.settlementId;
  const capital = capitalOf(world, state.factions, c.faction);
  if (
    capital &&
    state.settlements[capital]?.owner === c.faction &&
    world.settlementTile[capital] !== undefined
  )
    return capital;
  return (
    stableIds(state.settlements).find(
      (id) => state.settlements[id]!.owner === c.faction && world.settlementTile[id] !== undefined,
    ) ?? null
  );
}

/** Puts a character in the field with their guard at a settlement; returns the new state or a reason. */
export function raiseGuard(
  world: World,
  state: GameState,
  characterId: string,
  settlementId: string,
): GameState | string {
  const c = state.characters[characterId];
  if (!c) return 'no such character';
  const unit = bodyguardUnit(world, world.factions[c.faction]?.culture ?? '');
  if (!unit) return 'this culture has no guard unit';
  const tile = world.settlementTile[settlementId];
  if (tile === undefined) return 'settlement is not on the map';
  const here = sortedIds(state.armies).find((a) => state.armies[a]!.tile === tile);
  const guard = { unit, men: world.units[unit]!.men, exp: 0, guardOf: characterId };
  // A governor who takes the field leaves the post.
  const settlements = { ...state.settlements };
  for (const sid of stableIds(settlements))
    if (settlements[sid]!.governor === characterId)
      settlements[sid] = { ...settlements[sid]!, governor: null, governorBonus: null };
  if (here) {
    const army = state.armies[here]!;
    if (army.owner !== c.faction) return 'another faction’s army stands there';
    if (army.general) return 'an army with a general stands there; move it out first';
    if (army.units.length >= world.army.maxUnits) return 'the army there is full';
    return {
      ...state,
      settlements,
      armies: {
        ...state.armies,
        [here]: { ...army, general: characterId, units: [...army.units, guard] },
      },
    };
  }
  const id = `army_${state.meta.nextArmyId}`;
  return {
    ...state,
    settlements,
    meta: { ...state.meta, nextArmyId: state.meta.nextArmyId + 1 },
    armies: {
      ...state.armies,
      [id]: {
        id,
        owner: c.faction,
        tile,
        units: [guard],
        captain: { command: 1 },
        general: characterId,
        landed: false,
        movement: 0,
      },
    },
  };
}

export function validatePostCommand(
  world: World,
  state: GameState,
  cmd: PostCommand,
): string | null {
  if (!state.factions[cmd.factionId]) return 'unknown faction';
  const c = cmd.characterId ? state.characters[cmd.characterId] : undefined;
  switch (cmd.type) {
    case 'TakeTheField': {
      const why = canServe(world, state, c, cmd.factionId);
      if (why) return why;
      if (postOf(state, cmd.characterId)?.kind === 'general') return 'already in the field';
      const at = fieldSettlement(world, state, c!);
      if (!at) return 'no settlement to gather a guard in';
      const r = raiseGuard(world, state, cmd.characterId, at);
      return typeof r === 'string' ? r : null;
    }
    case 'AssignGeneral': {
      const army = state.armies[cmd.armyId];
      if (!army || army.owner !== cmd.factionId) return 'not your army';
      if (cmd.characterId === null) return null;
      const why = canServe(world, state, c, cmd.factionId);
      if (why) return why;
      const post = postOf(state, cmd.characterId);
      if (post?.kind === 'general' && post.armyId !== cmd.armyId)
        return 'already leads another army';
      return null;
    }
    case 'AssignGovernor': {
      const st = state.settlements[cmd.settlementId];
      if (!st || st.owner !== cmd.factionId) return 'not your settlement';
      if (cmd.characterId === null) return null;
      const why = canServe(world, state, c, cmd.factionId);
      if (why) return why;
      if (postOf(state, cmd.characterId)?.kind === 'general')
        return 'leads an army; relieve them first';
      return null;
    }
    case 'DesignateHeir': {
      if (lawOf(world, cmd.factionId) !== 'designation')
        return 'only realms with designated succession name their heir';
      if (!c || cmd.characterId === state.courts[cmd.factionId]?.ruler)
        return 'not a possible heir';
      return isEligible(world, c, cmd.factionId, 'designation', yearOf(state))
        ? null
        : 'cannot inherit';
    }
    case 'AdoptCharacter': {
      if (!c || !isAlive(c) || c.faction !== cmd.factionId) return 'no such living character';
      if (c.family) return 'already of the family';
      return c.adoptable ? null : 'only a captain who has won a major battle can be adopted';
    }
  }
}

export function applyPostCommand(
  world: World,
  state: GameState,
  cmd: PostCommand,
  /** The caller's batch (see CommandBatch): a governor is written into its own copy of the towns. */
  batch?: CommandBatch,
): GameState {
  switch (cmd.type) {
    case 'TakeTheField': {
      const c = state.characters[cmd.characterId]!;
      return raiseGuard(world, state, c.id, fieldSettlement(world, state, c)!) as GameState;
    }
    case 'AssignGeneral':
      return {
        ...state,
        armies: withEntry(state.armies, cmd.armyId, {
          ...state.armies[cmd.armyId]!,
          general: cmd.characterId,
        }),
      };
    case 'AssignGovernor': {
      // (Speed pass 4: a copy for each town changed, so that what is known of the others stays.)
      let settlements = state.settlements;
      const change = (sid: string, to: Partial<GameState['settlements'][string]>) => {
        settlements = withEntry(settlements, sid, { ...settlements[sid]!, ...to }, batch);
      };
      // A governor holds one settlement at a time.
      if (cmd.characterId)
        for (const sid of stableIds(state.settlements))
          if (state.settlements[sid]!.governor === cmd.characterId)
            change(sid, { governor: null, governorBonus: null });
      const c = cmd.characterId ? state.characters[cmd.characterId]! : null;
      change(cmd.settlementId, {
        governor: cmd.characterId,
        governorBonus: c ? governorBonusOf(world, c) : null,
      });
      // (Written into the batch's own record: the state holds the change already.)
      return settlements === state.settlements ? state : { ...state, settlements };
    }
    case 'DesignateHeir':
      return {
        ...state,
        courts: {
          ...state.courts,
          [cmd.factionId]: { ...state.courts[cmd.factionId]!, heir: cmd.characterId },
        },
      };
    case 'AdoptCharacter': {
      const c = state.characters[cmd.characterId]!;
      const ruler = state.courts[cmd.factionId]?.ruler ?? null;
      const rulerC = ruler ? state.characters[ruler] : undefined;
      return {
        ...state,
        characters: withPeople(state.characters, {
          [c.id]: {
            ...c,
            family: true,
            adoptable: false,
            dynasty: cmd.factionId,
            father: rulerC && !rulerC.female ? rulerC.id : c.father,
            mother: rulerC?.female ? rulerC.id : c.mother,
          },
        }),
      };
    }
  }
}

/** Clears posts held by the dead or by another faction's people, and refreshes every governor's effect. */
export function refreshPosts(world: World, state: GameState): GameState {
  const settlements = { ...state.settlements };
  for (const sid of stableIds(settlements)) {
    const st = settlements[sid]!;
    if (!st.governor) continue;
    const c = state.characters[st.governor];
    settlements[sid] =
      c && isAlive(c) && c.faction === st.owner
        ? { ...st, governorBonus: governorBonusOf(world, c) }
        : { ...st, governor: null, governorBonus: null };
  }
  const armies = { ...state.armies };
  for (const aid of sortedIds(armies)) {
    const a = armies[aid]!;
    if (!a.general) continue;
    const c = state.characters[a.general];
    if (!c || !isAlive(c) || c.faction !== a.owner) armies[aid] = { ...a, general: null };
  }
  return { ...state, settlements, armies };
}

function sharePct(
  world: World,
  units: readonly { unit: string; men: number }[],
  test: (tags: readonly string[]) => boolean,
): number {
  const all = units.reduce((t, u) => t + u.men, 0);
  if (all === 0) return 0;
  const hit = units
    .filter((u) => test(world.units[u.unit]?.tags ?? []))
    .reduce((t, u) => t + u.men, 0);
  return Math.trunc((hit * 100) / all);
}

/**
 * After a battle: each general's battle traits are checked; an unnamed
 * captain who wins decisively becomes a named, adoptable captain; a general
 * whose army is destroyed falls.
 */
export function afterBattle(
  world: World,
  stateIn: GameState,
  record: BattleRecord,
  sackedOrOccupied: 'sacked' | 'occupied' | null,
  armiesBefore: Readonly<Record<string, ArmyState>>,
): { state: GameState; events: (TraitEvent | LifeEvent)[] } {
  let state = stateIn;
  let rng: RngState = state.rng;
  const events: (TraitEvent | LifeEvent)[] = [];
  const year = yearOf(state);
  const menA = record.attackerUnits.reduce((t, u) => t + u.men, 0);
  const menD = record.defenderUnits.reduce((t, u) => t + u.men, 0);
  const sides = [
    {
      armyId: record.attackerArmy,
      attacker: true,
      units: record.attackerUnits,
      mine: menA,
      theirs: menD,
    },
    {
      armyId: record.defenderArmy,
      attacker: false,
      units: record.defenderUnits,
      mine: menD,
      theirs: menA,
    },
  ];
  // (Speed pass: the record of every character is copied only if this battle changes one; speed
  // pass 4: once at the end, together with what is known of it.)
  const charactersBefore = state.characters;
  const changed: Record<string, CharacterState> = {};
  const person = (id: string): CharacterState | undefined => changed[id] ?? charactersBefore[id];
  const setCharacter = (id: string, c: CharacterState) => {
    changed[id] = c;
  };
  const armies = { ...state.armies };
  for (const side of sides) {
    if (!side.armyId) continue;
    const before = armiesBefore[side.armyId];
    if (!before) continue;
    const won = (record.winner === 'attacker') === side.attacker;
    const after = armies[side.armyId];
    let generalId = before.general;
    if (generalId && !person(generalId)) generalId = null;
    // A leader whose guard is cut down falls with it.
    const hadGuard = generalId && before.units.some((u) => u.guardOf === generalId);
    const keptGuard = generalId && after?.units.some((u) => u.guardOf === generalId && u.men > 0);
    if (after && generalId && hadGuard && !keptGuard) {
      const g = person(generalId)!;
      if (isAlive(g)) {
        setCharacter(generalId, { ...g, deathYear: year });
        events.push({
          type: 'CharacterDied',
          characterId: generalId,
          faction: g.faction,
          age: ageOf(g, year),
        });
      }
      armies[side.armyId] = { ...after, general: null };
      continue;
    }
    // An army destroyed in battle loses its general (killed or lost in the rout).
    if (!after && generalId) {
      const g = person(generalId)!;
      if (isAlive(g)) {
        setCharacter(generalId, { ...g, deathYear: year });
        events.push({
          type: 'CharacterDied',
          characterId: generalId,
          faction: g.faction,
          age: ageOf(g, year),
        });
      }
      continue;
    }
    if (!after) continue;
    // A captain who wins a decisive battle is remembered by name, and may be adopted.
    if (
      !generalId &&
      won &&
      record.decisive &&
      before.owner !== 'independent' &&
      state.factions[before.owner]
    ) {
      const id = `ch_${state.meta.nextCharacterId}`;
      const culture = world.factions[before.owner]?.culture ?? '';
      const names = world.names[culture]?.male ?? ['Captain'];
      const name = names[(state.meta.nextCharacterId * 7) % names.length]!;
      setCharacter(id, {
        id,
        name,
        faction: before.owner,
        female: false,
        birthYear: year - 30,
        deathYear: null,
        lifespan: 60,
        father: null,
        mother: null,
        spouse: null,
        dynasty: null,
        family: false,
        attrs: {
          command: Math.min(10, before.captain.command * 3),
          administration: 3,
          piety: 3,
          influence: 3,
          renown: 1,
        },
        traits: {},
        retinue: [],
        adoptable: true,
      });
      state = {
        ...state,
        meta: { ...state.meta, nextCharacterId: state.meta.nextCharacterId + 1 },
      };
      armies[side.armyId] = { ...after, general: id };
      events.push({ type: 'CaptainNamed', characterId: id, faction: before.owner });
      generalId = id;
    } else if (generalId && won && record.decisive && !person(generalId)!.family) {
      setCharacter(generalId, { ...person(generalId)!, adoptable: true });
    }
    if (!generalId || !isAlive(person(generalId)!)) continue;
    const vars = {
      'battle.won': won ? 1 : 0,
      'battle.decisive': record.decisive ? 1 : 0,
      'battle.attacker': side.attacker ? 1 : 0,
      'battle.odds': Math.trunc((side.mine * 100) / Math.max(1, side.theirs)),
      'battle.siege': record.kind === 'assault' || record.kind === 'sally' ? 1 : 0,
      'battle.cavalryPct': sharePct(
        world,
        side.units,
        (t) => t.includes('cavalry') || t.includes('camel'),
      ),
      'battle.missilePct': sharePct(world, side.units, (t) => t.includes('missile')),
      'battle.sea': before.landed ? 1 : 0,
      'battle.sacked': side.attacker && won && sackedOrOccupied === 'sacked' ? 1 : 0,
      'battle.occupied': side.attacker && won && sackedOrOccupied === 'occupied' ? 1 : 0,
      age: ageOf(person(generalId)!, year),
    };
    const res = runTriggers(world, person(generalId)!, 'battle', vars, rng);
    rng = res.rng;
    if (res.character !== person(generalId)) setCharacter(generalId, res.character);
    events.push(...res.events);
  }
  const characters = sortedIds(changed).length
    ? withPeople(charactersBefore, changed)
    : charactersBefore;
  return { state: { ...state, characters, armies, rng }, events };
}
