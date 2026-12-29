/**
 * Speed pass 4 (December 2026): long work written as a generator that pauses (`yield`) now and
 * then, so that whoever runs it can spread it over several moments (the game's worker prepares the
 * computer's turn while the player is thinking). Pausing changes nothing: the pieces run in the
 * same order on the same private data, whoever runs them and whenever.
 */
export type Steps<T> = Generator<void, T, void>;

/** Runs every piece at once. */
export function runSteps<T>(steps: Steps<T>): T {
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
}
