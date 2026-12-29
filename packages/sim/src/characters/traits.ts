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

interface TraitTrigger {
  readonly id: string;
  readonly trig: Compiled;
}
const realmTriggers = new WeakMap<World, Map<string, Map<string, readonly TraitTrigger[]>>>();

/**
 * The triggers for `when` that can touch a realm's people, in the order they are checked. (Speed
 * pass 4: of the 185 traits looked at each New Year 160 belong to other cultures or realms, and
 * every adult was asked about each of them. Those never rolled a die; they are left out. A trigger
 * that takes a trait away stays, whoever may gain it.)
 */
export function triggersOf(world: World, when: string, faction: string): readonly TraitTrigger[] {
  let byWhen = realmTriggers.get(world);
  if (!byWhen) realmTriggers.set(world, (byWhen = new Map()));
  let byRealm = byWhen.get(when);
  if (!byRealm) byWhen.set(when, (byRealm = new Map()));
  let list = byRealm.get(faction);
  if (!list) {
    const out: TraitTrigger[] = [];
    for (const { id, triggers } of triggersFor(world, when)) {
      const allowed = traitAllowed(world, world.traits[id]!, { faction } as CharacterState);
      for (const trig of triggers) if (allowed || trig.gain < 0) out.push({ id, trig });
    }
    byRealm.set(faction, (list = out));
  }
  return list;
}

type Offer = World['retinue'][string]['compiled'][number];
const offerLists = new WeakMap<World, Map<string, { id: string; offers: Offer[] }[]>>();

/** The retinue members (in id order) who may offer their service at `when`, with those offers. */
function offersFor(world: World, when: string): readonly { id: string; offers: Offer[] }[] {
  let byWhen = offerLists.get(world);
  if (!byWhen) offerLists.set(world, (byWhen = new Map()));
  let list = byWhen.get(when);
  if (!list) {
    list = [];
    for (const id of stableIds(world.retinue)) {
      const offers = world.retinue[id]!.compiled.filter((o) => o.when === when);
      if (offers.length) list.push({ id, offers });
    }
    byWhen.set(when, list);
  }
  return list;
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
  // Only the triggers for this occasion that can touch the character's realm (speed passes 3 and
  // 4): the others were skipped without a roll.
  for (const { id, trig } of triggersOf(world, when, ch.faction)) {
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
  // At most one new retinue member per check.
  offers: for (const { id, offers } of offersFor(world, when)) {
    if (ch.retinue.length >= MAX_RETINUE || ch.retinue.includes(id)) continue;
    for (const offer of offers) {
      if (!evalCondition(offer.cond, own())) continue;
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
