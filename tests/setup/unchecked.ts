import { setVerifyCaches, verifyingCaches } from '@anno/sim';

/**
 * Runs `play` as the game runs for players: without working out every remembered answer again (see
 * verify.ts). For the second of two games that must be equal: the first has made the checks.
 */
export function withoutChecks<T>(play: () => T): T {
  const was = verifyingCaches();
  setVerifyCaches(false);
  try {
    return play();
  } finally {
    setVerifyCaches(was);
  }
}
