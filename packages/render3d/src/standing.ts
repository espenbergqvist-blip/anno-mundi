/**
 * Where an army or fleet at a town is drawn (Phase 18a): beside the walls, on dry ground for an
 * army and afloat for a fleet, whichever side of the town the sea lies on. Display only: the
 * tile it stands on is the town's.
 */
import type { HeightField } from './heights.ts';
import { shoreAt } from './landform.ts';

/** Directions tried in turn, from the south-east (nearest the viewer, not hidden by the town). */
const TURNS = [1, 0, 2, -1, 3, -2, 4, -3].map((k) => (k * Math.PI) / 4);

/** How much room a company or ship needs around its middle, in tiles. */
const ROOM = 0.42;

/** How far dry (or afloat, for a fleet) a place is: its worst point, above 0 when all of it is. */
function roomAt(f: HeightField, x: number, z: number, fleet: boolean): number {
  if (!f.form) return 1;
  let worst = 1;
  for (let i = 0; i < 9; i++) {
    const r = i === 0 ? 0 : ROOM;
    const s = shoreAt(
      f.form,
      x + r * Math.cos((i * Math.PI) / 4),
      z + r * Math.sin((i * Math.PI) / 4),
    );
    worst = Math.min(worst, fleet ? -s : s);
  }
  return worst;
}

/** The place beside a town (middle x, z; walls at `walls` tiles) for an army or fleet. */
export function besideTown(
  f: HeightField,
  x: number,
  z: number,
  walls: number,
  fleet: boolean,
): { x: number; z: number } {
  let best = { x, z };
  let most = -Infinity;
  for (const out of fleet ? [0.45, 0.8, 1.15] : [0.35, 0.65])
    for (const a of TURNS) {
      const px = x + (walls + out) * Math.cos(a);
      const pz = z + (walls + out) * Math.sin(a);
      const room = roomAt(f, px, pz, fleet);
      if (room > 0.04) return { x: px, z: pz };
      if (room > most) {
        most = room;
        best = { x: px, z: pz };
      }
    }
  return best;
}

/**
 * Where troops come out of a town they have stood in (owner request, 30 December 2026): at the
 * walls, on the side their way leads to. `way`: the places they walk over, the town's middle first.
 * `next`: the first of these to walk to from there (those before it lie inside the walls).
 */
export function wayOut(
  way: readonly { x: number; z: number }[],
  walls: number,
): { x: number; z: number; next: number } {
  const town = way[0]!;
  const far = (p: { x: number; z: number }) => Math.hypot(p.x - town.x, p.z - town.z);
  let next = 1;
  while (next < way.length - 1 && far(way[next]!) <= walls) next++;
  const to = way[next]!;
  const k = Math.min(1, walls / Math.max(1e-6, far(to)));
  return { x: town.x + (to.x - town.x) * k, z: town.z + (to.z - town.z) * k, next };
}

/**
 * A place on open ground or sea, moved straight out from any town whose walls reach over it (a
 * great city is wider than its own tile), as long as it stays afloat or ashore as it was.
 */
export function clearOfWalls(
  f: HeightField,
  x: number,
  z: number,
  fleet: boolean,
  towns: readonly { x: number; z: number; walls: number }[],
): { x: number; z: number } {
  for (const t of towns) {
    const dx = x - t.x;
    const dz = z - t.z;
    const d = Math.hypot(dx, dz);
    const need = t.walls + (fleet ? 0.4 : 0.3);
    if (d >= need || d < 0.01) continue;
    const px = t.x + (dx / d) * need;
    const pz = t.z + (dz / d) * need;
    if (!f.form || shoreAt(f.form, px, pz) > 0 !== fleet) return { x: px, z: pz };
  }
  return { x, z };
}

/** Directions for agents beside a town, clear of the south-east, where armies stand. */
const AGENT_TURNS = [2, 0, 3, -1, 4, -2, -3].map((k) => (k * Math.PI) / 4);
/** Places for agents on open ground, round the middle of the tile (an army stands in it). */
const OPEN: readonly (readonly [number, number])[] = [
  [0.28, -0.22],
  [-0.28, 0.24],
  [-0.28, -0.24],
  [0.28, 0.26],
];

/**
 * Where an agent stands (owner request, 27 December 2026): beside the walls when at a town (`walls`
 * above 0), or near the middle of its tile, always on dry ground, and each `slot` in a place of its
 * own while there is room.
 */
export function agentPlace(
  f: HeightField,
  x: number,
  z: number,
  walls: number,
  slot: number,
): { x: number; z: number } {
  const free: { x: number; z: number }[] = [];
  const dry = (px: number, pz: number) => !f.form || shoreAt(f.form, px, pz) > 0.06;
  if (walls > 0)
    for (const out of [0.32, 0.72])
      for (const a of AGENT_TURNS) {
        const px = x + (walls + out) * Math.cos(a);
        const pz = z + (walls + out) * Math.sin(a);
        if (dry(px, pz)) free.push({ x: px, z: pz });
      }
  else for (const [dx, dz] of OPEN) if (dry(x + dx, z + dz)) free.push({ x: x + dx, z: z + dz });
  return free[slot % Math.max(1, free.length)] ?? besideTown(f, x, z, walls, false);
}

/**
 * Which place on its tile each agent has: those who were there keep theirs, newcomers take the
 * first one free. `held` is kept by the caller from one call to the next.
 */
export function takeSlots(
  held: Map<string, { tile: string; slot: number }>,
  list: readonly { id: string; col: number; row: number }[],
): void {
  const at = new Map(list.map((a) => [a.id, `${a.col},${a.row}`]));
  for (const [id, h] of [...held]) if (at.get(id) !== h.tile) held.delete(id);
  const taken = new Map<string, Set<number>>();
  const on = (tile: string) => {
    const t = taken.get(tile) ?? new Set<number>();
    taken.set(tile, t);
    return t;
  };
  for (const h of held.values()) on(h.tile).add(h.slot);
  for (const [id, tile] of at) {
    if (held.has(id)) continue;
    let slot = 0;
    while (on(tile).has(slot)) slot++;
    on(tile).add(slot);
    held.set(id, { tile, slot });
  }
}
