/** Speed pass 5: a loading picture goes when the map behind it is whole, and never stays for good. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Settling } from './settling.ts';

let hidden = false;
beforeEach(() => {
  hidden = false;
  vi.useFakeTimers();
  vi.stubGlobal('document', {
    get hidden() {
      return hidden;
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Whether a promise has settled by now. */
async function done(p: Promise<void>): Promise<boolean> {
  let yes = false;
  void p.then(() => (yes = true));
  await Promise.resolve();
  await Promise.resolve();
  return yes;
}

describe('settling', () => {
  it('waits for a whole picture', async () => {
    const s = new Settling();
    const p = s.wait(true);
    expect(s.covered).toBe(true);
    s.drawn(false);
    s.drawn(false);
    expect(await done(p)).toBe(false);
    s.drawn(true);
    expect(await done(p)).toBe(true);
    expect(s.covered).toBe(false);
  });

  it('after a while takes the next picture as it is', async () => {
    const s = new Settling();
    const p = s.wait(true);
    vi.advanceTimersByTime(10_000);
    // (No picture yet: a slow computer is still at its first one.)
    expect(await done(p)).toBe(false);
    s.drawn(false);
    expect(await done(p)).toBe(true);
  });

  it('does not wait for pictures in a hidden tab', async () => {
    const s = new Settling();
    hidden = true;
    const p = s.wait(true);
    expect(await done(p)).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(await done(p)).toBe(true);
    expect(s.covered).toBe(false);
  });

  it('is covered as long as one of several waits behind a loading picture', async () => {
    const s = new Settling();
    const soft = s.wait(false);
    expect(s.covered).toBe(false);
    vi.advanceTimersByTime(1000);
    const under = s.wait(true);
    expect(s.covered).toBe(true);
    vi.advanceTimersByTime(2000);
    s.drawn(false);
    expect(await done(soft)).toBe(true);
    expect(await done(under)).toBe(false);
    expect(s.covered).toBe(true);
    s.drawn(true);
    expect(await done(under)).toBe(true);
    // A timer left over from a wait that is long past does nothing.
    vi.advanceTimersByTime(10_000);
    expect(s.covered).toBe(false);
  });
});
