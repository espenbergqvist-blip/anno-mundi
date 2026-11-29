/**
 * Culture groups (Phase 9). Each regional culture belongs to a group (one of the 16 cultures of
 * Phases 1–8). Rosters, technologies, name lists, traits, events and unique buildings defined for
 * a group apply to every culture in it; a regional culture adds its own on top.
 */
import type { World } from './economy/world.ts';

/** The group a culture belongs to (a group is its own group). */
export function groupOf(world: World, culture: string): string {
  return world.cultures[culture]?.group ?? culture;
}

/** Whether `culture` is `target`, or belongs to the group `target`. */
export function inCulture(world: World, culture: string, target: string): boolean {
  return culture === target || groupOf(world, culture) === target;
}

/** 2 = the same culture, 1 = the same group, 0 = unrelated. */
export function cultureKinship(world: World, a: string, b: string): 0 | 1 | 2 {
  if (a === b) return 2;
  return groupOf(world, a) === groupOf(world, b) ? 1 : 0;
}

/** Name lists of a culture, falling back to its group's. */
export function namesOf(
  world: World,
  culture: string,
): { male: readonly string[]; female: readonly string[] } | undefined {
  return world.names[culture] ?? world.names[groupOf(world, culture)];
}
