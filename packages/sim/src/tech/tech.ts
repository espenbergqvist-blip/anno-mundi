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
import type { Technology } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { rollBp, type RngState } from '../rng.ts';
import type { GameState } from '../state.ts';
import { sortedIds } from '../util/sortedIds.ts';

export interface TechRules {
  baseBp: number;
  perPartnerBp: number;
  borderBp: number;
  warBp: number;
  learningPerLevelBp: number;
  learningCapBp: number;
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
  eraTechs: 2,
};
export const TECH_KEYS: readonly (keyof TechRules)[] = [
  'baseBp',
  'perPartnerBp',
  'borderBp',
  'warBp',
  'learningPerLevelBp',
  'learningCapBp',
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
  return sortedIds(world.technologies).filter((id) =>
    world.technologies[id]!.holders1000.includes(culture),
  );
}

/** A realm's era: the latest whose year has come and of whose technologies it holds enough. */
export function eraOf(world: World, state: GameState, faction: string, year: number): Era {
  const held = techsOf(state, faction);
  let era: Era = 'early';
  for (const e of ERAS) {
    if (e.id === 'early' || year < e.from) continue;
    const ofEra = sortedIds(world.technologies).filter(
      (id) => world.technologies[id]!.era === e.id,
    );
    const have = ofEra.filter((id) => held.includes(id)).length;
    if (have >= Math.min(world.tech.eraTechs, ofEra.length)) era = e.id;
    else break;
  }
  return era;
}

/** The chance (bp per year) that `faction` picks up `tech` now, and why. */
export function diffusionChance(
  world: World,
  state: GameState,
  faction: string,
  tech: string,
): { bp: number; partners: number; border: boolean; war: boolean; learning: number } {
  const r = world.tech;
  const holders = new Set(
    sortedIds(state.factions).filter((f) => f !== faction && hasTech(state, f, tech)),
  );
  if (!holders.size) return { bp: 0, partners: 0, border: false, war: false, learning: 0 };
  const partners = new Set<string>();
  let border = false;
  let learningLevels = 0;
  for (const sid of sortedIds(state.settlements)) {
    const st = state.settlements[sid]!;
    if (st.owner !== faction) continue;
    learningLevels += st.buildings['learning'] ?? 0;
    for (const link of world.tradeLinks[sid] ?? []) {
      const o = state.settlements[link.to]?.owner;
      if (o && holders.has(o)) partners.add(o);
    }
    if (!border)
      for (const n of world.neighbours[sid] ?? []) {
        const o = state.settlements[n]?.owner;
        if (o && holders.has(o)) border = true;
      }
  }
  const war = state.wars.some((w) => {
    const [a, b] = w.split('|');
    return (a === faction && holders.has(b!)) || (b === faction && holders.has(a!));
  });
  const learning = Math.min(r.learningCapBp, learningLevels * r.learningPerLevelBp);
  const bp =
    r.baseBp +
    partners.size * r.perPartnerBp +
    (border ? r.borderBp : 0) +
    (war ? r.warBp : 0) +
    learning;
  return { bp: Math.min(10000, bp), partners: partners.size, border, war, learning };
}

/** Once a year: inventions in their origin cultures, then diffusion. */
export function yearlyTech(
  world: World,
  stateIn: GameState,
  year: number,
  rngIn: RngState,
): { state: GameState; events: TechEvent[]; rng: RngState } {
  let rng = rngIn;
  const events: TechEvent[] = [];
  const factions = { ...stateIn.factions };
  const gain = (f: string, t: string, how: 'invented' | 'spread') => {
    const fs = factions[f]!;
    factions[f] = { ...fs, techs: [...(fs.techs ?? []), t].sort() };
    events.push({ type: 'TechAcquired', faction: f, tech: t, how });
  };
  // Inventions: realms of the origin culture gain the technology from its year.
  for (const t of sortedIds(world.technologies)) {
    const tech = world.technologies[t]!;
    for (const f of sortedIds(factions)) {
      if ((factions[f]!.techs ?? []).includes(t)) continue;
      const culture = world.factions[f]?.culture ?? '';
      if (tech.origins.some((o) => o.culture === culture && o.year <= year)) gain(f, t, 'invented');
    }
  }
  // Diffusion, judged on the state at the start of the year (deterministic order).
  const before: GameState = { ...stateIn, factions: { ...factions } };
  for (const f of sortedIds(factions)) {
    for (const t of sortedIds(world.technologies)) {
      if ((factions[f]!.techs ?? []).includes(t)) continue;
      const { bp } = diffusionChance(world, before, f, t);
      if (bp <= 0) continue;
      const [hit, r] = rollBp(rng, bp);
      rng = r;
      if (hit) gain(f, t, 'spread');
    }
  }
  return { state: { ...stateIn, factions }, events, rng };
}

/** Caches the owner's technology effects on each settlement (read by `effect`). */
export function refreshTechBonus(world: World, state: GameState): GameState {
  const settlements = { ...state.settlements };
  let changed = false;
  for (const sid of sortedIds(settlements)) {
    const st = settlements[sid]!;
    const bonus: Record<string, number> = {};
    for (const t of techsOf(state, st.owner)) {
      const tech: Technology | undefined = world.technologies[t];
      for (const e of tech?.effects ?? []) bonus[e.kind] = (bonus[e.kind] ?? 0) + e.value;
    }
    const empty = sortedIds(bonus).length === 0;
    const same = JSON.stringify(st.techBonus ?? {}) === JSON.stringify(empty ? {} : bonus);
    if (same) continue;
    changed = true;
    if (empty) {
      const copy = { ...st };
      delete copy.techBonus;
      settlements[sid] = copy;
    } else settlements[sid] = { ...st, techBonus: bonus };
  }
  return changed ? { ...state, settlements } : state;
}
