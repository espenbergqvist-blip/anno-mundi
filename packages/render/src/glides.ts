/**
 * Phase 17a (M3): armies and agents on the 2D map glide along the way they have gone, instead of
 * jumping to their new square. Display only: in the game they are already there.
 */

export interface Place {
  col: number;
  row: number;
}

interface Glide {
  /** The squares of the way; the first is the one they left last. */
  way: Place[];
  /** When it began, and how long it takes (milliseconds). */
  t0: number;
  ms: number;
  /** The way it was started with. */
  key: string;
}

export class Glides {
  private readonly under = new Map<string, Glide>();

  /** `cols`: the width of the map, which goes on round the world. */
  constructor(private readonly cols: number) {}

  /** Where someone who glides is now (parts of a square), or null for who stands. */
  at(id: string, now: number): Place | null {
    const g = this.under.get(id);
    if (!g) return null;
    if (now - g.t0 >= g.ms) {
      this.under.delete(id);
      return null;
    }
    const f = this.gone(g, now);
    const i = Math.min(g.way.length - 2, Math.floor(f));
    const [a, b] = [g.way[i]!, g.way[i + 1]!];
    let dc = b.col - a.col;
    if (dc > this.cols / 2) dc -= this.cols;
    if (dc < -this.cols / 2) dc += this.cols;
    return { col: a.col + dc * (f - i), row: a.row + (b.row - a.row) * (f - i) };
  }

  /** Whether somebody is on the way. */
  on(id: string, now: number): boolean {
    return this.at(id, now) !== null;
  }

  /** Whether somebody on the way has yet to come to this square. */
  nears(id: string, to: Place, now: number): boolean {
    if (!this.on(id, now)) return false;
    const g = this.under.get(id)!;
    const f = this.gone(g, now);
    return g.way.some((p, i) => i > f && p.col === to.col && p.row === to.row);
  }

  /**
   * Sets someone gliding along `trail`, if that starts where they were last told to be (`was`).
   * Who is still on the way there goes on from where they are, and is not put at its end first.
   */
  start(
    id: string,
    was: Place | undefined,
    trail: readonly Place[] | undefined,
    now: number,
  ): void {
    const from = trail?.[0];
    if (!from || trail.length < 2 || was?.col !== from.col || was.row !== from.row) return;
    const key = JSON.stringify(trail);
    const g = this.on(id, now) ? this.under.get(id)! : null;
    if (g?.key === key) return;
    const end = g?.way.at(-1);
    const goesOn = g !== null && end?.col === from.col && end.row === from.row;
    const f = goesOn ? this.gone(g, now) : 0;
    const left = goesOn ? g.way.slice(Math.floor(f), -1) : [];
    const way = [...left, ...trail.map((p) => ({ col: p.col, row: p.row }))];
    const steps = way.length - 1;
    const ms = Math.min(2500, Math.max(600, steps * 250));
    this.under.set(id, { way, ms, key, t0: now - ((f % 1) / steps) * ms });
  }

  drop(id: string): void {
    this.under.delete(id);
  }

  clear(): void {
    this.under.clear();
  }

  /** How many steps of the way are done. */
  private gone(g: Glide, now: number): number {
    return Math.min(1, Math.max(0, (now - g.t0) / g.ms)) * (g.way.length - 1);
  }
}
