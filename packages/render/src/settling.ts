/** A map is not waited for longer than this (ms); on a slow computer the rest follows in view. */
const LIMIT_MS = 2500;

/**
 * Speed pass 5: who waits for a picture of the map in which nothing is missing any more
 * (`MapView.settled`). A map says after each picture whether it was whole, and builds in bigger
 * pieces while it is `covered`.
 */
export class Settling {
  /** Someone waits behind a loading picture: nobody sees the map being built. */
  covered = false;
  private waiting: { covered: boolean; late: boolean; go: () => void }[] = [];

  wait(covered: boolean): Promise<void> {
    return new Promise((go) => {
      const one = { covered, late: false, go };
      this.waiting.push(one);
      this.covered ||= covered;
      setTimeout(() => {
        // From now on any picture will do; but none is drawn in a tab that nobody looks at.
        one.late = true;
        if (document.hidden) this.leave((w) => w === one);
      }, LIMIT_MS);
    });
  }

  /** Someone waits: the map is not to rest until it is whole. */
  get waited(): boolean {
    return this.waiting.length > 0;
  }

  /** A picture has been drawn since `wait`; `whole`: with nothing left to build in it. */
  drawn(whole: boolean): void {
    if (this.waiting.length) this.leave((w) => whole || w.late);
  }

  private leave(goes: (w: { late: boolean }) => boolean): void {
    const going = this.waiting.filter(goes);
    this.waiting = this.waiting.filter((w) => !going.includes(w));
    this.covered = this.waiting.some((w) => w.covered);
    for (const w of going) w.go();
  }
}
