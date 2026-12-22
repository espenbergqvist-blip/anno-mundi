/**
 * Traits and retinue (brief §5.6): effective attributes, effect bonuses and
 * trigger checks. Triggers are checked at fixed moments ('yearly',
 * 'governor', 'battle') with a set of named integer variables.
 */
import type { CharacterEffects } from '../data/schemas.ts';
import type { World } from '../economy/world.ts';
import { rollBp, type RngState } from '../rng.ts';
import { sortedIds, stableIds } from '../util/sortedIds.ts';
import { evalCondition } from './conditions.ts';
import type { Attributes, CharacterState } from './state.ts';
import { inCulture } from '../culture.ts';

export const MAX_RETINUE = 8;

export type TraitEvent =
  | { type: 'TraitChanged'; characterId: string; faction: string; trait: string; level: number }
  | { type: 'RetinueJoined'; characterId: string; faction: string; retinue: string };

/** Every active effect of a character: trait levels and retinue members. */
function activeEffects(world: World, c: CharacterState): CharacterEffects[] {
  const out: CharacterEffects[] = [];
  for (const id of sortedIds(c.traits)) {
    const level = c.traits[id]!;
    const t = world.traits[id];
    const l = t?.levels.find((x) => x.level === level);
    if (l) out.push(l.effects);
  }
  for (const id of c.retinue) {
    const r = world.retinue[id];
    if (r) out.push(r.effects);
  }
  return out;
}

/** Sum of one effect over traits and retinue. */
export function effectSum(world: World, c: CharacterState, key: keyof CharacterEffects): number {
  let total = 0;
  for (const e of activeEffects(world, c)) total += e[key] ?? 0;
  return total;
}

/** Attributes after traits and retinue, clamped to 0–10 (Renown −5 to +5). */
export function effectiveAttrs(world: World, c: CharacterState): Attributes {
  const a = { ...c.attrs };
  for (const e of activeEffects(world, c)) {
    a.command += e.command ?? 0;
    a.administration += e.administration ?? 0;
    a.piety += e.piety ?? 0;
    a.influence += e.influence ?? 0;
    a.renown += e.renown ?? 0;
  }
  const clamp = (n: number) => Math.max(0, Math.min(10, n));
  return {
    command: clamp(a.command),
    administration: clamp(a.administration),
    piety: clamp(a.piety),
    influence: clamp(a.influence),
    renown: Math.max(-5, Math.min(5, a.renown)),
  };
}

/** Natural lifespan after health traits and retinue. */
export function effectiveLifespan(world: World, c: CharacterState): number {
  return Math.max(1, c.lifespan + effectSum(world, c, 'lifespan'));
}

/** May this character gain the trait? Culture and realm traits are limited to their own (Phase 6b). */
export function traitAllowed(
  world: World,
  t: { cultures?: readonly string[] | undefined; factions?: readonly string[] | undefined },
  c: CharacterState,
): boolean {
  if (t.factions && !t.factions.includes(c.faction)) return false;
  const culture = world.factions[c.faction]?.culture ?? '';
  if (t.cultures && !t.cultures.some((x) => inCulture(world, culture, x))) return false;
  return true;
}

type Compiled = World['traits'][string]['compiled'][number];
const triggerLists = new WeakMap<World, Map<string, { id: string; triggers: Compiled[] }[]>>();

/** The traits (in id order) with a trigger for `when`, each with those triggers in order. */
function triggersFor(world: World, when: string): readonly { id: string; triggers: Compiled[] }[] {
  let byWhen = triggerLists.get(world);
  if (!byWhen) triggerLists.set(world, (byWhen = new Map()));
  let list = byWhen.get(when);
  if (!list) {
    list = [];
    for (const id of stableIds(world.traits)) {
      const triggers = world.traits[id]!.compiled.filter((t) => t.when === when);
      if (triggers.length) list.push({ id, triggers });
    }
    byWhen.set(when, list);
  }
  return list;
}

const allowedCache = new WeakMap<World, Map<string, boolean>>();

/** `traitAllowed` for a trait and a realm: it depends only on the character's realm. */
function allowedFor(world: World, traitId: string, faction: string): boolean {
  let m = allowedCache.get(world);
  if (!m) allowedCache.set(world, (m = new Map()));
  const key = `${traitId}|${faction}`;
  let v = m.get(key);
  if (v === undefined) {
    v = traitAllowed(world, world.traits[traitId]!, { faction } as CharacterState);
    m.set(key, v);
  }
  return v;
}

/** Gains (+1) or loses (−1) a level of a trait. Gaining a trait first wears down an opposing one. */
export function changeTrait(
  world: World,
  c: CharacterState,
  traitId: string,
  gain: 1 | -1,
): { character: CharacterState; changed: { trait: string; level: number } | null } {
  const t = world.traits[traitId];
  if (!t) return { character: c, changed: null };
  const traits = { ...c.traits };
  const max = t.levels.length;
  if (gain === -1) {
    const now = traits[traitId];
    if (!now) return { character: c, changed: null };
    if (now <= 1) delete traits[traitId];
    else traits[traitId] = now - 1;
    return { character: { ...c, traits }, changed: { trait: traitId, level: now - 1 } };
  }
  const opposing = t.opposes.filter((o) => traits[o]).sort()[0];
  if (opposing) {
    const now = traits[opposing]!;
    if (now <= 1) delete traits[opposing];
    else traits[opposing] = now - 1;
    return { character: { ...c, traits }, changed: { trait: opposing, level: now - 1 } };
  }
  const now = traits[traitId] ?? 0;
  if (now >= max) return { character: c, changed: null };
  traits[traitId] = now + 1;
  return { character: { ...c, traits }, changed: { trait: traitId, level: now + 1 } };
}

/**
 * Checks every trait trigger and retinue offer of one kind for a character.
 * `vars` holds the moment's variables; the character's own (age, attributes …)
 * are added here.
 */
export function runTriggers(
  world: World,
  c: CharacterState,
  when: 'yearly' | 'governor' | 'battle',
  vars: Readonly<Record<string, number>>,
  rngIn: RngState,
): { character: CharacterState; events: TraitEvent[]; rng: RngState } {
  let rng = rngIn;
  let ch = c;
  const events: TraitEvent[] = [];
  // (Speed pass: the character's own variables are worked out again only when the character has
  // changed, not for every trigger looked at.)
  let ownOf: CharacterState | null = null;
  let ownVars: Record<string, number> = {};
  const own = (): Record<string, number> => {
    if (ownOf !== ch) {
      ownVars = { ...vars, ...effectiveAttrs(world, ch) };
      ownOf = ch;
    }
    return ownVars;
  };
  // Speed pass 3: only the traits with a trigger for this occasion, each with those triggers (the
  // others were skipped without a roll); whether the trait is allowed is remembered per realm.
  for (const { id, triggers } of triggersFor(world, when)) {
    const allowed = allowedFor(world, id, ch.faction);
    for (const trig of triggers) {
      if (trig.gain > 0 && !allowed) continue;
      if (!evalCondition(trig.cond, own())) continue;
      const [hit, r] = rollBp(rng, trig.chanceBp);
      rng = r;
      if (!hit) continue;
      const res = changeTrait(world, ch, id, trig.gain);
      ch = res.character;
      if (res.changed)
        events.push({
          type: 'TraitChanged',
          characterId: ch.id,
          faction: ch.faction,
          trait: res.changed.trait,
          level: res.changed.level,
        });
    }
  }
  // At most one new retinue member per check.
  offers: for (const id of stableIds(world.retinue)) {
    if (ch.retinue.length >= MAX_RETINUE || ch.retinue.includes(id)) continue;
    for (const offer of world.retinue[id]!.compiled) {
      if (offer.when !== when || !evalCondition(offer.cond, own())) continue;
      const [hit, r] = rollBp(rng, offer.chanceBp);
      rng = r;
      if (!hit) continue;
      ch = { ...ch, retinue: [...ch.retinue, id] };
      events.push({ type: 'RetinueJoined', characterId: ch.id, faction: ch.faction, retinue: id });
      break offers;
    }
  }
  return { character: ch, events, rng };
}
