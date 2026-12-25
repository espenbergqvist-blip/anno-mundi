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
