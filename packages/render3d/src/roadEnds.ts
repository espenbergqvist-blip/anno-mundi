/**
 * Where roads end (landscape round 4, January 2027): at the edge of a town, not in the middle of its
 * roofs. Also over a river, which covers a road that has no bridge there.
 */
import { townRadius } from './townSize.ts';

/** A town for the roads: where it is and how large. */
export interface Edge {
  col: number;
  row: number;
  tier?: number | undefined;
}

/** How far the walls stand from the middle against the whole town (see `tight` in townPlan.ts). */
const WALLS = [0.78, 0.78, 0.84, 0.91, 0.96, 1];
/** What is further from a town than this (tiles) has nothing to do with it. */
export const FAR = 2;

export class TownEdges {
  private at_ = new Map<number, number>();

  constructor(
    private readonly cols: number,
    towns: readonly Edge[],
  ) {
    this.set(towns);
  }

  /** Takes the towns as they are now; false when nothing has changed. */
  set(towns: readonly Edge[]): boolean {
    const now = new Map<number, number>();
    for (const t of towns) {
      const tier = Math.min(6, Math.max(1, t.tier ?? 2));
      now.set(t.row * this.cols + t.col, townRadius(tier) * WALLS[tier - 1]! * 0.97);
    }
    const same =
      now.size === this.at_.size && [...now].every(([tile, r]) => this.at_.get(tile) === r);
    this.at_ = now;
    return !same;
  }

  /** How far a place lies outside the nearest town's walls (tiles; below 0 within them). */
  at(x: number, z: number): number {
    let least = FAR;
    const [c, r] = [Math.floor(x), Math.floor(z)];
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const col = (((c + dc) % this.cols) + this.cols) % this.cols;
        const wide = this.at_.get((r + dr) * this.cols + col);
        if (wide === undefined) continue;
        least = Math.min(least, Math.hypot(x - c - dc - 0.5, z - r - dr - 0.5) - wide);
      }
    return least;
  }
}
