/** The fleet an army came ashore from, and the square that lay on then. */
export interface Landing {
  fleet: string;
  col: number;
  row: number;
}

/**
 * Owner report (1 January 2027): troops put ashore showed on the map while their ship was still
 * sailing there. Who has just landed waits, unseen, until the ship has come to that place. Display only:
 * in the game they are already ashore.
 */
export class Landings {
  /** Who waits, and for what. */
  private readonly waiting = new Map<string, Landing>();
  /** Landings already taken note of, as long as the game still tells of them. */
  private readonly seen = new Set<string>();

  /**
   * A new list of who is on the map, after the ships in it have set off. `first`: the map has just
   * opened, and everyone is simply there. `onWay`: whether the ship is still being shown on its way there.
   */
  told(
    list: readonly { id: string; ashore?: Landing }[],
    first: boolean,
    onWay: (ship: Landing) => boolean,
  ): void {
    const landed = new Set(list.filter((a) => a.ashore !== undefined).map((a) => a.id));
    for (const id of [...this.seen]) if (!landed.has(id)) this.seen.delete(id);
    const here = new Set(list.map((a) => a.id));
    for (const id of [...this.waiting.keys()]) if (!here.has(id)) this.waiting.delete(id);
    for (const a of list) {
      if (a.ashore === undefined || this.seen.has(a.id)) continue;
      this.seen.add(a.id);
      if (!first && onWay(a.ashore)) this.waiting.set(a.id, a.ashore);
    }
  }

  /** Whether an army is still kept from view; once its ship has arrived it no longer is. */
  waits(id: string, onWay: (ship: Landing) => boolean): boolean {
    const ship = this.waiting.get(id);
    if (!ship) return false;
    if (onWay(ship)) return true;
    this.waiting.delete(id);
    return false;
  }

  /** Who is waiting. */
  ids(): string[] {
    return [...this.waiting.keys()];
  }

  /** Another game. */
  forget(): void {
    this.waiting.clear();
    this.seen.clear();
  }
}
