/**
 * Religion (brief §5.11): yearly conversion pressure, standing with the
 * religious authority of a faction's faith, and Sanctioned Wars.
 */
import { z } from 'zod';
import { dateOfTurn, turnsForYears } from '../calendar.ts';
import { convert } from '../agents/agents.ts';
import { effectiveAttrs } from '../characters/traits.ts';
import type { Balance } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { capitalOf, effect, majorityReligion } from '../economy/formulas.ts';
import { rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import { startWar } from '../military/war.ts';
import type { SanctionedWar } from './state.ts';

export interface ReligionRules {
  /** Conversion per year (bp) per level of a place of worship, towards its faith. */
  worshipPerLevelBp: number;
  /**
   * Conversion per year (bp) from each neighbouring settlement, scaled by its majority faith's
   * share. Owner request (23 December 2026): by the neighbour's size: villages and towns, large
   * towns and cities, great cities and metropolises (castles count as small).
   */
  neighbourSmallBp: number;
  neighbourMiddleBp: number;
  neighbourGreatBp: number;
  /**
   * Owner request (23 December 2026): a place of worship's order, in percent of its listed value,
   * for the share of the people who follow its faith, and the order it costs among the rest.
   */
  worshipFollowerOrderPct: number;
  worshipOtherOrderPct: number;
  /** Conversion per year (bp) per point of a governor's Piety, towards the faction's faith. */
  governorPietyBp: number;
  /** Conversion per year (bp) per trade partner of another majority faith. */
  tradeBp: number;
  /** Most of a settlement's people that can change faith in one year (bp). */
  maxYearBp: number;
  /** Share of a building's own conversion effect (`conversionBp`) that applies, percent. */
  buildingConversionPct: number;
  /** Standing: yearly change per point of the ruler's Piety above 5. */
  standingPerPiety: number;
  /** Standing drifts back towards 0 by this much each year. */
  standingDecay: number;
  /** Standing lost for declaring war on a realm of the same faith. */
  standingAttackFaith: number;
  /** Standing gained for joining a Sanctioned War / lost for turning back. */
  standingJoin: number;
  /** Order per point of standing (bp). */
  standingOrderBp: number;
  /** At or below this standing, the authority may declare a Sanctioned War against the realm. */
  badStanding: number;
  /** Yearly chance (bp) that an authority calls a Sanctioned War when it has a target. */
  sanctionedChanceBp: number;
  sanctionedYears: number;
  /** Piety a ruler needs to call one where the faith has no authority. */
  rulerPietyToCall: number;
  /** Joiners: morale points in battles against the target's owner. */
  joinMorale: number;
  /** Joiners: recruitment cost reduction (percent). */
  joinRecruitPct: number;
  /** Men lost by a joiner who turns back (bp of every army). */
  desertionBp: number;
  /** Coin to the joiner who takes the target; others get a quarter. */
  rewardCoin: number;
}

export const DEFAULT_RELIGION_RULES: ReligionRules = {
  worshipPerLevelBp: 40,
  neighbourSmallBp: 10,
  neighbourMiddleBp: 20,
  neighbourGreatBp: 30,
  worshipFollowerOrderPct: 300,
  worshipOtherOrderPct: 100,
  governorPietyBp: 5,
  tradeBp: 3,
  maxYearBp: 300,
  buildingConversionPct: 20,
  standingPerPiety: 3,
  standingDecay: 2,
  standingAttackFaith: 20,
  standingJoin: 20,
  standingOrderBp: 10,
  badStanding: -50,
  sanctionedChanceBp: 400,
  sanctionedYears: 6,
  rulerPietyToCall: 7,
  joinMorale: 1,
  joinRecruitPct: 20,
  desertionBp: 1500,
  rewardCoin: 3000,
};

export const RELIGION_KEYS: readonly (keyof ReligionRules)[] = [
  'worshipPerLevelBp',
  'neighbourSmallBp',
  'neighbourMiddleBp',
  'neighbourGreatBp',
  'worshipFollowerOrderPct',
  'worshipOtherOrderPct',
  'governorPietyBp',
  'tradeBp',
  'maxYearBp',
  'buildingConversionPct',
  'standingPerPiety',
  'standingDecay',
  'standingAttackFaith',
  'standingJoin',
  'standingOrderBp',
  'badStanding',
  'sanctionedChanceBp',
  'sanctionedYears',
  'rulerPietyToCall',
  'joinMorale',
  'joinRecruitPct',
  'desertionBp',
  'rewardCoin',
];

export function religionRulesFrom(balance: Balance): ReligionRules {
  const out = { ...DEFAULT_RELIGION_RULES };
  for (const k of RELIGION_KEYS) {
    const v = balance[`religion.${k}`]?.value;
    if (typeof v !== 'number') throw new Error(`balance.json is missing religion.${k}`);
    out[k] = v;
  }
  return out;
}

const yearOf = (s: GameState) => dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year;

/**
 * Owner request (23 December 2026): how strongly a neighbour pulls towards its faith, by its size
 * (city tiers 1–2, 3–4, 5–6; castles count as small).
 */
export function neighbourPullBp(r: ReligionRules, ns: { type: string; tier: number }): number {
  if (ns.type !== 'city' || ns.tier <= 2) return r.neighbourSmallBp;
  return ns.tier <= 4 ? r.neighbourMiddleBp : r.neighbourGreatBp;
}

/** Faith pressure on one settlement this year: bp towards each faith, with the reasons. */
export function faithPressure(
  world: World,
  s: GameState,
  id: string,
): { faith: string; bp: number; source: string }[] {
  const r = world.religion;
  const st = s.settlements[id]!;
  const out: { faith: string; bp: number; source: string }[] = [];
  for (const chain of sortedIds(st.buildings)) {
    const b = world.buildings[chain];
    if (b?.category === 'religion' && b.requiresReligion)
      out.push({
        faith: b.requiresReligion,
        bp: st.buildings[chain]! * r.worshipPerLevelBp,
        source: 'worship',
      });
  }
  // Design review (14 December 2026): the conversion effect of monasteries, schools and the like
  // (in the data and the encyclopedia, but never applied) pulls towards the owner's faith.
  const ownerFaith = world.factions[st.owner]?.religion;
  const built = Math.trunc((effect(world, st, 'conversionBp') * r.buildingConversionPct) / 100);
  if (ownerFaith && built > 0) out.push({ faith: ownerFaith, bp: built, source: 'building' });
  for (const n of world.neighbours[id] ?? []) {
    const ns = s.settlements[n];
    if (!ns) continue;
    const faith = majorityReligion(ns.religion);
    const share = ns.religion[faith] ?? 0;
    out.push({
      faith,
      bp: Math.trunc((neighbourPullBp(r, ns) * share) / 10000),
      source: 'neighbour',
    });
  }
  const gov = st.governor ? s.characters[st.governor] : undefined;
  const faith = world.factions[st.owner]?.religion;
  if (gov && faith && gov.deathYear === null)
    out.push({
      faith,
      bp: effectiveAttrs(world, gov).piety * r.governorPietyBp,
      source: 'governor',
    });
  for (const link of world.tradeLinks[id] ?? []) {
    const other = s.settlements[link.to];
    if (!other) continue;
    const f = majorityReligion(other.religion);
    if (f !== majorityReligion(st.religion)) out.push({ faith: f, bp: r.tradeBp, source: 'trade' });
  }
  return out.filter((p) => p.bp > 0);
}

/** One year of conversion in every settlement; shares stay whole and sum to 10000. */
export function yearlyConversion(world: World, s: GameState): GameState {
  const settlements = { ...s.settlements };
  for (const id of stableIds(s.settlements)) {
    const pressure = faithPressure(world, s, id);
    const byFaith: Record<string, number> = {};
    for (const p of pressure) byFaith[p.faith] = (byFaith[p.faith] ?? 0) + p.bp;
    // Only the net push matters: the strongest faith gains at the expense of the rest, capped.
    const faiths = sortedIds(byFaith).sort((a, b) => byFaith[b]! - byFaith[a]! || (a < b ? -1 : 1));
    const top = faiths[0];
    if (!top) continue;
    const net = Math.min(world.religion.maxYearBp, byFaith[top]! - (byFaith[faiths[1] ?? ''] ?? 0));
    if (net <= 0) continue;
    settlements[id] = {
      ...settlements[id]!,
      religion: convert(settlements[id]!.religion, top, net),
    };
  }
  return { ...s, settlements };
}

/** The authority of a faith, if it has one. */
export function authorityOf(world: World, religion: string) {
  return world.authorities.find((a) => a.religion === religion) ?? null;
}

/** Yearly standing: the ruler's Piety, places of worship, drift towards 0. */
export function yearlyStanding(world: World, s: GameState): GameState {
  const r = world.religion;
  const factions = { ...s.factions };
  for (const f of sortedIds(factions)) {
    const religion = world.factions[f]?.religion;
    if (!religion || !authorityOf(world, religion)) continue;
    const ruler = s.courts[f]?.ruler ? s.characters[s.courts[f]!.ruler!] : undefined;
    const piety = ruler ? effectiveAttrs(world, ruler).piety : 5;
    let worship = 0;
    for (const id of stableIds(s.settlements)) {
      const st = s.settlements[id]!;
      if (st.owner !== f) continue;
      for (const chain of sortedIds(st.buildings))
        if (world.buildings[chain]?.requiresReligion === religion) worship += st.buildings[chain]!;
    }
    const now = factions[f]!.standing ?? 0;
    const drift = now > 0 ? -r.standingDecay : now < 0 ? r.standingDecay : 0;
    const next =
      now + (piety - 5) * r.standingPerPiety + Math.min(5, Math.trunc(worship / 2)) + drift;
    factions[f] = { ...factions[f]!, standing: Math.max(-100, Math.min(100, next)) };
  }
  return { ...s, factions };
}

export function changeStanding(s: GameState, f: string, delta: number): GameState {
  const fs = s.factions[f];
  if (!fs) return s;
  return {
    ...s,
    factions: {
      ...s.factions,
      [f]: { ...fs, standing: Math.max(-100, Math.min(100, (fs.standing ?? 0) + delta)) },
    },
  };
}

// ---- Sanctioned Wars ----

const Id = z.string().min(1);
export const DeclareSanctionedWarSchema = z
  .object({ type: z.literal('DeclareSanctionedWar'), factionId: Id, settlementId: Id })
  .strict();
export const JoinSanctionedWarSchema = z
  .object({ type: z.literal('JoinSanctionedWar'), factionId: Id, warId: Id })
  .strict();
export const LeaveSanctionedWarSchema = z
  .object({ type: z.literal('LeaveSanctionedWar'), factionId: Id, warId: Id })
  .strict();
export const RELIGION_COMMAND_SCHEMAS = [
  DeclareSanctionedWarSchema,
  JoinSanctionedWarSchema,
  LeaveSanctionedWarSchema,
] as const;
export type ReligionCommand =
  | z.infer<typeof DeclareSanctionedWarSchema>
  | z.infer<typeof JoinSanctionedWarSchema>
  | z.infer<typeof LeaveSanctionedWarSchema>;
const TYPES = new Set(['DeclareSanctionedWar', 'JoinSanctionedWar', 'LeaveSanctionedWar']);
export function isReligionCommand(cmd: { type: string }): cmd is ReligionCommand {
  return TYPES.has(cmd.type);
}

export type ReligionEvent =
  | {
      type: 'SanctionedWarDeclared';
      warId: string;
      by: string;
      religion: string;
      target: string;
      targetOwner: string;
    }
  | { type: 'SanctionedWarJoined'; warId: string; faction: string }
  | { type: 'SanctionedWarLeft'; warId: string; faction: string; deserted: number }
  | { type: 'SanctionedWarEnded'; warId: string; success: boolean; winner: string | null };

/** A legal target: held by another faith, or by a realm of this faith in bad standing. */
export function isSanctionedTarget(
  world: World,
  s: GameState,
  religion: string,
  settlementId: string,
): boolean {
  const st = s.settlements[settlementId];
  if (!st) return false;
  const ownerFaith =
    st.owner === 'independent' ? majorityReligion(st.religion) : world.factions[st.owner]?.religion;
  if (ownerFaith !== religion) return true;
  return (
    st.owner !== 'independent' &&
    (s.factions[st.owner]?.standing ?? 0) <= world.religion.badStanding
  );
}

export function activeSanctionedWarAgainst(
  s: GameState,
  joiner: string,
  owner: string,
): SanctionedWar | null {
  return (
    s.sanctionedWars.find(
      (w) => w.joiners.includes(joiner) && w.targetOwner === owner && w.endsTurn >= s.meta.turn,
    ) ?? null
  );
}

export function validateReligionCommand(
  world: World,
  s: GameState,
  cmd: ReligionCommand,
): string | null {
  const fd = world.factions[cmd.factionId];
  if (!fd || !s.factions[cmd.factionId]) return 'unknown faction';
  if (cmd.type === 'DeclareSanctionedWar') {
    if (authorityOf(world, fd.religion)) return 'your faith has its own authority to call one';
    const ruler = s.courts[cmd.factionId]?.ruler
      ? s.characters[s.courts[cmd.factionId]!.ruler!]
      : undefined;
    if (!ruler || effectiveAttrs(world, ruler).piety < world.religion.rulerPietyToCall)
      return `your ruler needs Piety ${world.religion.rulerPietyToCall}`;
    if (!isSanctionedTarget(world, s, fd.religion, cmd.settlementId)) return 'not a lawful target';
    return s.settlements[cmd.settlementId]?.owner === cmd.factionId ? 'that is yours' : null;
  }
  const war = s.sanctionedWars.find((w) => w.id === cmd.warId);
  if (!war || war.endsTurn < s.meta.turn) return 'no such Sanctioned War';
  if (cmd.type === 'JoinSanctionedWar') {
    if (fd.religion !== war.religion) return 'only realms of that faith may join';
    if (war.joiners.includes(cmd.factionId) || war.left.includes(cmd.factionId))
      return 'already answered';
    return war.targetOwner === cmd.factionId ? 'you are its target' : null;
  }
  return war.joiners.includes(cmd.factionId) ? null : 'you have not joined';
}

export function declareSanctionedWar(
  world: World,
  s: GameState,
  by: string,
  religion: string,
  target: string,
): { state: GameState; event: ReligionEvent } {
  const id = `sw_${s.meta.nextDealId}`;
  const owner = s.settlements[target]!.owner;
  const war: SanctionedWar = {
    id,
    by,
    religion,
    target,
    targetOwner: owner,
    declaredTurn: s.meta.turn,
    endsTurn: s.meta.turn + turnsForYears(world.religion.sanctionedYears, s.meta.pacing),
    joiners: [],
    left: [],
  };
  return {
    state: {
      ...s,
      meta: { ...s.meta, nextDealId: s.meta.nextDealId + 1 },
      sanctionedWars: [...s.sanctionedWars, war],
    },
    event: { type: 'SanctionedWarDeclared', warId: id, by, religion, target, targetOwner: owner },
  };
}

export function applyReligionCommand(
  world: World,
  s0: GameState,
  cmd: ReligionCommand,
): { state: GameState; events: ReligionEvent[] } {
  let s = s0;
  if (cmd.type === 'DeclareSanctionedWar') {
    const r = declareSanctionedWar(
      world,
      s,
      cmd.factionId,
      world.factions[cmd.factionId]!.religion,
      cmd.settlementId,
    );
    const joined = joinWar(world, r.state, r.state.sanctionedWars.at(-1)!.id, cmd.factionId);
    return { state: joined.state, events: [r.event, joined.event] };
  }
  if (cmd.type === 'JoinSanctionedWar') {
    const j = joinWar(world, s, cmd.warId, cmd.factionId);
    return { state: j.state, events: [j.event] };
  }
  // Turning back: men desert and standing falls.
  const war = s.sanctionedWars.find((w) => w.id === cmd.warId)!;
  let deserted = 0;
  const armies = { ...s.armies };
  for (const aid of sortedIds(armies)) {
    const a = armies[aid]!;
    if (a.owner !== cmd.factionId) continue;
    armies[aid] = {
      ...a,
      units: a.units.map((u) => {
        const lost = Math.trunc((u.men * world.religion.desertionBp) / 10000);
        deserted += lost;
        return { ...u, men: Math.max(1, u.men - lost) };
      }),
    };
  }
  s = {
    ...s,
    armies,
    sanctionedWars: s.sanctionedWars.map((w) =>
      w.id === war.id
        ? {
            ...w,
            joiners: w.joiners.filter((j) => j !== cmd.factionId),
            left: [...w.left, cmd.factionId],
          }
        : w,
    ),
  };
  s = changeStanding(s, cmd.factionId, -world.religion.standingJoin);
  return {
    state: s,
    events: [{ type: 'SanctionedWarLeft', warId: war.id, faction: cmd.factionId, deserted }],
  };
}

function joinWar(
  world: World,
  s0: GameState,
  warId: string,
  f: string,
): { state: GameState; event: ReligionEvent } {
  const war = s0.sanctionedWars.find((w) => w.id === warId)!;
  let s: GameState = {
    ...s0,
    sanctionedWars: s0.sanctionedWars.map((w) =>
      w.id === warId ? { ...w, joiners: [...w.joiners, f].sort() } : w,
    ),
  };
  if (war.targetOwner !== 'independent') s = startWar(s, f, war.targetOwner);
  s = changeStanding(s, f, world.religion.standingJoin);
  return { state: s, event: { type: 'SanctionedWarJoined', warId, faction: f } };
}

/**
 * Every turn: Sanctioned Wars end in success when the target falls to a
 * realm of the faith (rewards: coin and the ruler's Piety), or run out.
 * Every year: authorities may call new ones.
 */
export function resolveSanctionedWars(
  world: World,
  s0: GameState,
  newYear: boolean,
  rngIn: RngState,
): { state: GameState; events: ReligionEvent[]; rng: RngState } {
  let s = s0;
  let rng = rngIn;
  const events: ReligionEvent[] = [];
  const keep: SanctionedWar[] = [];
  for (const war of s.sanctionedWars) {
    const owner = s.settlements[war.target]?.owner;
    const ownerFaith = owner ? world.factions[owner]?.religion : undefined;
    if (owner && ownerFaith === war.religion && owner !== war.targetOwner) {
      const winner = owner;
      const factions = { ...s.factions };
      for (const j of war.joiners) {
        if (!factions[j]) continue;
        const coin =
          j === winner ? world.religion.rewardCoin : Math.trunc(world.religion.rewardCoin / 4);
        factions[j] = { ...factions[j]!, treasury: factions[j]!.treasury + coin };
      }
      s = { ...s, factions };
      // The victor's ruler gains Piety.
      const rid = s.courts[winner]?.ruler;
      if (rid && s.characters[rid]) {
        const c = s.characters[rid]!;
        s = {
          ...s,
          characters: {
            ...s.characters,
            [rid]: { ...c, attrs: { ...c.attrs, piety: Math.min(10, c.attrs.piety + 1) } },
          },
        };
      }
      events.push({ type: 'SanctionedWarEnded', warId: war.id, success: true, winner });
      continue;
    }
    if (war.endsTurn < s.meta.turn) {
      events.push({ type: 'SanctionedWarEnded', warId: war.id, success: false, winner: null });
      continue;
    }
    keep.push(war);
  }
  s = { ...s, sanctionedWars: keep };
  if (!newYear) return { state: s, events, rng };
  // Authorities call new Sanctioned Wars.
  for (const auth of world.authorities) {
    if (s.sanctionedWars.some((w) => w.religion === auth.religion)) continue;
    const target = chooseTarget(world, s, auth.religion);
    if (!target) continue;
    const [go, r1] = rollBp(rng, world.religion.sanctionedChanceBp);
    rng = r1;
    if (!go) continue;
    const d = declareSanctionedWar(world, s, auth.id, auth.religion, target);
    s = d.state;
    events.push(d.event);
  }
  void yearOf;
  return { state: s, events, rng };
}

/** The most populous lawful target next to the faith's lands, or a bad-standing realm's capital. */
export function chooseTarget(world: World, s: GameState, religion: string): string | null {
  const faithful = stableIds(s.settlements).filter((id) => {
    const o = s.settlements[id]!.owner;
    return o !== 'independent' && world.factions[o]?.religion === religion;
  });
  if (!faithful.length) return null;
  const candidates = new Set<string>();
  for (const id of faithful)
    for (const n of world.neighbours[id] ?? [])
      if (isSanctionedTarget(world, s, religion, n)) candidates.add(n);
  for (const f of sortedIds(s.factions))
    if (
      world.factions[f]?.religion === religion &&
      (s.factions[f]!.standing ?? 0) <= world.religion.badStanding
    ) {
      const cap = capitalOf(world, s.factions, f);
      if (cap && s.settlements[cap]?.owner === f) candidates.add(cap);
    }
  return (
    [...candidates].sort(
      (a, b) => s.settlements[b]!.population - s.settlements[a]!.population || (a < b ? -1 : 1),
    )[0] ?? null
  );
}
