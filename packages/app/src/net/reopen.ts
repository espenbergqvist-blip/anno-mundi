/**
 * Speed pass 5 (December 2026): one try to open a session's lost line anew.
 *
 * The relay takes one host at a time, so a host who comes back may find the place taken. Then either
 * another player carries the game on (owner request, 24 December 2026), and this laptop comes back
 * as a guest; or the relay has not noticed yet that this laptop's own old line is dead, and there is
 * nobody at all in the host's place. Before, the second was taken for the first, and the game was
 * left without a host. Now the one in the host's place is asked for a sign of life. That may be
 * this very laptop: a host with no guests has no other way to learn whether its line still works.
 */
import { connect, type Link } from './link.ts';
import { LIFE, TRY_MS, type Clock, type GuestSession, type HostSession } from './session.ts';

/** A session and what it takes to open its line again. */
export type Room<C extends { ok: boolean }, R> = { code: string } & (
  | { role: 'host'; key: string; session: HostSession<C, R> }
  | { role: 'guest'; session: GuestSession<C, R> }
);

/**
 * The new line, and what this laptop is on it; `fine` if the old line works after all; null if it
 * has to be tried again later. `failed`: how many tries have failed before this one (see TRY_MS).
 */
export async function openAgain<C extends { ok: boolean }, R>(
  url: string,
  room: Room<C, R>,
  clock: Clock,
  failed = 0,
): Promise<{ link: Link & { id: string }; role: 'host' | 'guest' } | 'fine' | null> {
  const limit = TRY_MS[Math.min(failed, TRY_MS.length - 1)];
  const open = (role: 'host' | 'guest', key?: string) =>
    connect(url, room.code, role, key, limit).catch((e: Error) => e.message);
  if (room.role === 'host') {
    const link = await open('host', room.key);
    if (typeof link !== 'string') return { link, role: 'host' };
    if (link !== 'code in use') return null;
  }
  const heard = room.role === 'host' ? room.session.heard : 0;
  const link = await open('guest');
  if (typeof link === 'string') {
    if (link === 'game full' && room.role === 'guest') {
      // The relay takes no more lines, and this laptop's own may be one of them. It is looked at
      // once more: if it works after all and only the host was slow to answer, the host would hear
      // that this player has left, and the turn could end without them.
      if (await room.session.answered()) return 'fine';
      room.session.letGo();
    }
    return null;
  }
  if (room.role === 'guest') return { link, role: 'guest' };
  const answered = await hostAnswers(link, clock);
  // (Was it this laptop itself? Then the question has come in on its own line.)
  const own = room.session.heard !== heard;
  if (answered && !own) return { link, role: 'guest' };
  link.close();
  // (The session may have given that line up while the answer was on its way.)
  if (own) return room.session.linked ? 'fine' : null;
  room.session.letGo();
  return null;
}

/** Whether there is a living host at the other end of this guest's line. */
function hostAnswers(link: Link, clock: Clock): Promise<boolean> {
  return new Promise((done) => {
    const answer = (yes: boolean) => {
      clock.cancel(timer);
      done(yes);
    };
    const timer = clock.later(() => answer(false), LIFE.answer);
    // (Only the answer counts. When something else that the host tells everybody was taken for it,
    // a host whose own line still worked could become a guest of itself.)
    link.onEvent = (e) => {
      if (e.t === 'hostLeft') answer(false);
      else if (e.t === 'data' && (e.data as { k?: string } | null)?.k === 'pong') answer(true);
    };
    link.onClose = () => answer(false);
    link.send({ k: 'ping' });
  });
}
