/**
 * Technology and eras (Phase 7; brief §5.13). There is no research tree: each realm starts with
 * what its culture group had in 1000; inventions appear in their origin cultures in their year;
 * every year a realm may pick up a technology it lacks with
 *   chance = base + per trading partner holding it + if a neighbour holds it
 *          + its own learning (schools, learning effects) + if at war with a holder.
 * Technologies add settlement effects (farming, trade, tax), unlock units and building levels,
 * and Ocean Navigation grants deep-water skill. Eras need both the year and that era's
 * technologies.
 */
import { faithBonus, townFaithBonus } from '../religion/faith.ts';
import { ambitionBonus } from '../events/ambitions.ts';
import { crisisBonus } from '../events/crises.ts';
import type { Technology } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import type { SettlementState } from '../economy/state.ts';
import { sameEntries, sameKeysAs, sortedIds, stableIds } from '../util/sortedIds.ts';
import { runSteps, type Steps } from '../util/steps.ts';
import { contactsOf } from '../diplomacy/reach.ts';
import { inCulture } from '../culture.ts';
import { settlementsOf } from '../indexes.ts';
import { effect } from '../economy/formulas.ts';
import { rulingBonus } from '../religion/rulings.ts';

export interface TechRules {
  baseBp: number;
  perPartnerBp: number;
  borderBp: number;
  warBp: number;
  learningPerLevelBp: number;
  learningCapBp: number;
  /** Share of buildings' own learning effect (`techDiffusionBp`) that applies, percent (inside the cap). */
  buildingDiffusionPct: number;
  /** Technologies of an era a realm needs (with the year) to enter that era. */
  eraTechs: number;
}
export const DEFAULT_TECH_RULES: TechRules = {
  baseBp: 50,
  perPartnerBp: 300,
  borderBp: 500,
  warBp: 300,
  learningPerLevelBp: 100,
  learningCapBp: 600,
  buildingDiffusionPct: 25,
  eraTechs: 2,
};
export const TECH_KEYS: readonly (keyof TechRules)[] = [
  'baseBp',
  'perPartnerBp',
  'borderBp',
  'warBp',
  'learningPerLevelBp',
  'learningCapBp',
  'buildingDiffusionPct',
  'eraTechs',
];

export type TechEvent = {
  type: 'TechAcquired';
  faction: string;
  tech: string;
  how: 'invented' | 'spread';
};

export const ERAS = [
  { id: 'early', from: 1000 },
  { id: 'high', from: 1150 },
  { id: 'late', from: 1300 },
  { id: 'gunpowder', from: 1400 },
] as const;
export type Era = (typeof ERAS)[number]['id'];

export function techsOf(state: GameState, faction: string): readonly string[] {
  return state.factions[faction]?.techs ?? [];
}
export function hasTech(state: GameState, faction: string, tech: string): boolean {
  return techsOf(state, faction).includes(tech);
}

/** What a culture group knew in 1000. */
export function startingTechs(world: World, faction: string): string[] {
  const culture = world.factions[faction]?.culture ?? '';
  return stableIds(world.technologies).filter((id) =>
    world.technologies[id]!.holders1000.some((c) => inCulture(world, culture, c)),
  );
}

/** A realm's era: the latest whose year has come and of whose technologies it holds enough. */
export function eraOf(world: World, state: GameState, faction: string, year: number): Era {
  const held = techsOf(state, faction);
  let era: Era = 'early';
  for (const e of ERAS) {
    if (e.id === 'early' || year < e.from) continue;
    const ofEra = stableIds(world.technologies).filter(
      (id) => world.technologies[id]!.era === e.id,
    );
    const have = ofEra.filter((id) => held.includes(id)).length;
    if (have >= Math.min(world.tech.eraTechs, ofEra.length)) era = e.id;
    else break;
  }
  return era;
}

/** A realm's contacts for diffusion, computed once per year (partners, neighbours, war, schools). */
export interface TechContext {
  partners: Set<string>;
  neighbours: Set<string>;
  enemies: Set<string>;
  reach: Set<string>;
  learningLevels: number;
  /** Design review (14 December 2026): the realm's summed `techDiffusionBp` building effects. */
  diffusionBp: number;
  /**
   * Speed pass: every realm holding each technology (in id order), worked out once for the state
   * by the yearly spread, which asks about every realm and technology in turn.
   */
  holders?: ReadonlyMap<string, readonly string[]>;
}

export function techContext(world: World, state: GameState, faction: string): TechContext {
  const partners = new Set<string>();
  const neighbours = new Set<string>();
  let learningLevels = 0;
  let diffusionBp = 0;
  for (const sid of settlementsOf(state.settlements, faction)) {
    const st = state.settlements[sid]!;
    learningLevels += st.buildings['learning'] ?? 0;
    diffusionBp += effect(world, st, 'techDiffusionBp');
    for (const link of world.tradeLinks[sid] ?? []) {
      const o = state.settlements[link.to]?.owner;
      if (o && o !== faction && o !== 'independent') partners.add(o);
    }
    for (const n of world.neighbours[sid] ?? []) {
      const o = state.settlements[n]?.owner;
      if (o && o !== faction && o !== 'independent') neighbours.add(o);
    }
  }
  const enemies = new Set<string>();
  for (const w of state.wars) {
    const [a, b] = w.split('|');
    if (a === faction) enemies.add(b!);
    if (b === faction) enemies.add(a!);
  }
  const reach = new Set(contactsOf(world, state, faction));
  return { partners, neighbours, enemies, reach, learningLevels, diffusionBp };
}

/** The chance (bp per year) that `faction` picks up `tech` now, and why. */
export function diffusionChance(
  world: World,
  state: GameState,
  faction: string,
  tech: string,
  ctxIn?: TechContext,
): { bp: number; partners: number; border: boolean; war: boolean; learning: number } {
  const r = world.tech;
  const known = ctxIn?.holders?.get(tech);
  const holders = known
    ? known.filter((f) => f !== faction)
    : stableIds(state.factions).filter((f) => f !== faction && hasTech(state, f, tech));
  const none = { bp: 0, partners: 0, border: false, war: false, learning: 0 };
  if (!holders.length) return none;
  const ctx = ctxIn ?? techContext(world, state, faction);
  const partners = holders.filter((h) => ctx.partners.has(h)).length;
  const border = holders.some((h) => ctx.neighbours.has(h));
  const war = holders.some((h) => ctx.enemies.has(h));
  // Without any contact with a holder, a technology does not cross the world on its own.
  const contact = partners > 0 || border || war || holders.some((h) => ctx.reach.has(h));
  if (!contact) return none;
  // Design review (14 December 2026): universities, observatories and the like add their own
  // learning effect (in the data and the encyclopedia, but never applied), within the same cap.
  const learning = Math.min(
    r.learningCapBp,
    ctx.learningLevels * r.learningPerLevelBp +
      Math.trunc(((ctx.diffusionBp ?? 0) * r.buildingDiffusionPct) / 100),
  );
  const raw =
    r.baseBp +
    partners * r.perPartnerBp +
    (border ? r.borderBp : 0) +
    (war ? r.warBp : 0) +
    learning;
  // Guarded military knowledge spreads more slowly (per-technology rate).
  const pct = world.technologies[tech]?.spreadPct ?? 100;
  return { bp: Math.min(10000, Math.trunc((raw * pct) / 100)), partners, border, war, learning };
}

/** Once a year: inventions in their origin cultures, then diffusion. */
export function yearlyTech(
  world: World,
  stateIn: GameState,
  year: number,
  rngIn: RngState,
): { state: GameState; events: TechEvent[]; rng: RngState } {
  return runSteps(yearlyTechSteps(world, stateIn, year, rngIn));
}

/** `yearlyTech` in pieces (speed pass 4): a pause is possible after every realm. */
export function* yearlyTechSteps(
  world: World,
  stateIn: GameState,
  year: number,
  rngIn: RngState,
): Steps<{ state: GameState; events: TechEvent[]; rng: RngState }> {
  let rng = rngIn;
  const events: TechEvent[] = [];
  const factions = { ...stateIn.factions };
  const gain = (f: string, t: string, how: 'invented' | 'spread') => {
    const fs = factions[f]!;
    factions[f] = { ...fs, techs: [...(fs.techs ?? []), t].sort() };
    events.push({ type: 'TechAcquired', faction: f, tech: t, how });
  };
  // Inventions: realms of the origin culture gain the technology from its year.
  for (const t of stableIds(world.technologies)) {
    const tech = world.technologies[t]!;
    if (year < (tech.earliestYear ?? -Infinity)) continue;
    for (const f of sortedIds(factions)) {
      if ((factions[f]!.techs ?? []).includes(t)) continue;
      const culture = world.factions[f]?.culture ?? '';
      if (tech.origins.some((o) => inCulture(world, culture, o.culture) && o.year <= year))
        gain(f, t, 'invented');
    }
    yield;
  }
  // Diffusion, judged on the state at the start of the year (deterministic order).
  const before: GameState = { ...stateIn, factions: { ...factions } };
  const holders = new Map<string, string[]>();
  for (const t of stableIds(world.technologies)) holders.set(t, []);
  for (const f of stableIds(before.factions))
    for (const t of techsOf(before, f)) holders.get(t)?.push(f);
  for (const f of sortedIds(factions)) {
    const ctx: TechContext = { ...techContext(world, before, f), holders };
    for (const t of stableIds(world.technologies)) {
      if ((factions[f]!.techs ?? []).includes(t)) continue;
      if (year < (world.technologies[t]!.earliestYear ?? -Infinity)) continue;
      const { bp } = diffusionChance(world, before, f, t, ctx);
      if (bp <= 0) continue;
      const [hit, r] = rollBp(rng, bp);
      rng = r;
      if (hit) gain(f, t, 'spread');
    }
    yield;
  }
  return { state: { ...stateIn, factions }, events, rng };
}

/** Caches the owner's technology effects on each settlement (read by `effect`). */
export function refreshTechBonus(world: World, state: GameState): GameState {
  // Speed pass 5: what every town of a realm gets is added up once for the realm (it was added up
  // for each of its towns), the towns are copied when the first of them changes, and the lists are
  // compared entry by entry instead of as two texts.
  let settlements: Record<string, SettlementState> | null = null;
  const byOwner = new Map<string, Record<string, number>>();
  const ofRealm = (owner: string): Record<string, number> => {
    let bonus = byOwner.get(owner);
    if (bonus) return bonus;
    bonus = {};
    for (const t of techsOf(state, owner)) {
      const tech: Technology | undefined = world.technologies[t];
      for (const e of tech?.effects ?? []) bonus[e.kind] = (bonus[e.kind] ?? 0) + e.value;
    }
    // Phase 15a: the lasting bonuses of the owner's finished ambitions count the same way.
    const realm = ambitionBonus(world, state, owner);
    // Phase 15a: crises too (granaries while one rages; the survivors' aftermath).
    addTo(realm, crisisBonus(world, state, owner));
    // Phase 18b: religious orders and church lands.
    addTo(realm, faithBonus(world, state, owner));
    addTo(bonus, realm);
    byOwner.set(owner, bonus);
    return bonus;
  };
  const towns = townFaithBonus(world, state);
  const ruled = rulingBonus(world, state);
  for (const sid of stableIds(state.settlements)) {
    const st = state.settlements[sid]!;
    let bonus = ofRealm(st.owner);
    // Phase 18b: religious figures and learned pilgrims, in their own towns.
    const here = towns.get(sid);
    // Phase 18d: movements, and policy towards other faiths.
    const rule = ruled.get(sid);
    if (here || rule) {
      bonus = { ...bonus };
      if (here) addTo(bonus, here);
      if (rule) addTo(bonus, rule);
    }
    if (sameEntries(st.techBonus ?? NO_BONUS, bonus)) continue;
    settlements ??= sameKeysAs({ ...state.settlements }, state.settlements);
    if (sortedIds(bonus).length === 0) {
      const copy = { ...st };
      delete copy.techBonus;
      settlements[sid] = copy;
    } else settlements[sid] = { ...st, techBonus: { ...bonus } };
  }
  return settlements ? { ...state, settlements } : state;
}

const NO_BONUS: Readonly<Record<string, number>> = Object.freeze({});

/** Adds the values of `more` to `sum`, new kinds in id order (the order they are saved in). */
function addTo(sum: Record<string, number>, more: Readonly<Record<string, number>>): void {
  for (const k of sortedIds(more)) sum[k] = (sum[k] ?? 0) + more[k]!;
}
