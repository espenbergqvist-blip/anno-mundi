# Speed pass report (1 December 2026)

You asked me to go through the code, find ways to make it faster, and tell you how much it improved.

## In short
- **Computer turns are five to six times faster** in the whole world, and up to ten times faster in games where they were slowest.
- **A click that gives an order is answered six times faster.**
- **The page loads a third faster**, and the game keeps less than half as much in memory.
- **The game itself is unchanged.** The same game from the same seed ends in exactly the same state as before, turn after turn. I checked this on five long games (see "How I know nothing changed").

Everything was measured on your Mac (Apple M4), the old version and the new one under the same conditions.

## What you will notice
- **Ending a turn:** the next turn appears in about 0.14 s where it took about 0.65 s (early game, whole world, 3D map).
- **Late game:** turns used to slow down as the world filled with armies, agents and characters, to over 2 s by turn 120 in the test game. The same turns now take about a third of a second.
- **Orders:** changing a tax rate, queueing a building or recruiting used to take a tenth of a second to show. It now takes under two hundredths.
- **After a turn** you no longer wait for the autosave before you can press End turn again; it now follows a moment later in the background.

## The numbers

### In the browser (3D map, real graphics card, playing Byzantium, first 12 turns; average of three runs)
| | Before | After | Faster by |
| --- | --- | --- | --- |
| Page load until the game shows | 2.62 s | 1.69 s | 1.6× |
| One order, at the start | 103 ms | 17 ms | 6× |
| One order, after 12 turns | 119 ms | 18 ms | 6.6× |
| End turn until the next turn shows | 0.65 s (0.46–0.81) | 0.14 s (0.09–0.19) | 4.7× |
| End turn until End turn can be pressed again | 0.70 s | 0.14 s | 5× |

The brief asks that clicks respond within 100 ms. Orders were just over that limit and are now far inside it.

### Turns alone (no screen; every realm played by the computer)
| Game | Before | After | Faster by |
| --- | --- | --- | --- |
| Whole world, 120 turns: total | 153.8 s | 26.7 s | 5.8× |
| Whole world: average turn | 1.28 s | 0.22 s | 5.8× |
| Whole world: slowest turn | 2.47 s | 0.42 s | 5.8× |
| Whole world: turns 116–120 | 2.06 s | 0.34 s | 6× |
| Whole world, first 30 turns: average turn | 0.78 s | 0.15 s | 5.2× |
| Whole world, another seed, 40 turns: average turn | 0.77 s | 0.15 s | 5.1× |
| Regional slice, seed 1, 150 turns: total | 79.6 s | 9.4 s | 8.5× |
| Regional slice, seed 2, 150 turns: total | 157.7 s | 15.3 s | 10.3× |
| Regional slice, seed 3, 150 turns: total | 29.4 s | 5.4 s | 5.5× |

### Starting up and memory
| | Before | After |
| --- | --- | --- |
| Building the world's static tables | 0.77 s | 0.19 s |
| Starting a new game | 0.38 s | 0.21 s |
| Live game data after 40 turns | about 210 MB | about 90 MB |

### Tests
| | Before | After |
| --- | --- | --- |
| Unit tests | 377 | 389 (12 new) |
| Browser tests | 25, in 2.7 minutes | 25, in 1.9 minutes |

## What was slow, in plain words
1. **Sorting the same lists again and again.** To stay deterministic, the simulation always walks its records in name order. For that it listed and checked the names of all 1,500 settlements thousands of times a turn. That alone was a fifth of a turn. The sorted list is now remembered with the record it belongs to.
2. **Copying the world for every order.** Each order (a tax change, a building) made a fresh copy of the full list of settlements and realms. A realm's orders now share one copy.
3. **Doing every order two or three times.** The computer realms tried each order to see its effect, then all orders were applied again, then a third time to produce the result. A turn is now played once.
4. **Army route searches that could not succeed.** An army with no way to its target searched up to 40,000 map tiles and gave up, three times per army, every turn. In some games this made turns take 2 s instead of 0.07 s. The search is the same, but about twelve times cheaper per tile.
5. **Asking "which towns does this realm hold?" by looking at every town in the world,** for every realm, many times a turn. The same went for armies, agents, characters and "where does this character serve?". There are now lookup tables, built once per state.
6. **Diplomatic reach.** To see which realms are in contact, each settlement was compared with every other settlement. Each settlement now knows its neighbours by distance.
7. **After every click,** the game added up the income of every realm in the world and worked out a fingerprint of the whole state (30 to 60 ms), though the screen only shows your own income and the fingerprint only matters for saves. It also worked out what you can see six times over.
8. **At load,** the game built a table of the distances between every pair of settlements (2.3 million entries), twice. It now works out only the rows that are asked for.
9. **Once a year,** every character's check asked how many settlements their realm holds by counting through all of them, and every court's heir was found by going through every character who ever lived.

## How I know nothing changed
- **Same result, bit for bit.** The state hash (a fingerprint of the whole game) after each of these games is identical before and after: the whole world for 120 turns, the whole world with another seed for 40 turns, and the regional slice with three seeds for 150 turns each.
- **Safety checks.** The fast paths remember answers. With the checks switched on, every remembered answer is worked out again the slow way and compared, each time it is used. All five games above pass with the checks on, and the whole test suite now runs with them on.
- **The old route search is kept as a referee.** A test runs 300 random searches through both the old and the new search and requires identical routes, costs and effort.
- **A turn played the new way equals the old way.** A test plays 24 turns both ways (and 12 more with a human player giving orders) and requires the same state and the same events.
- **All tests pass:** 389 unit tests and 25 browser tests.

## Honest notes
- **One measurement thrown away.** In my first baseline run, one turn of the old version took almost four minutes. It did not happen again when I repeated the run, so it was a hiccup of the machine, not the game. The table uses the clean repeat.
- **The checks cost time in the test suite.** The unit tests take longer on my side now (about 55 s instead of 35 s), because they re-check every remembered answer. The game does not run the checks.
- **Not measured on a slower laptop.** As before, everything is measured on the M4.
- **Map drawing is unchanged.** It was already at 60 frames a second; this pass was about turns, clicks and loading.

## Deviations
- **The save's compression** is one step lighter (gzip level 4 instead of 6): a save packs a quarter faster and is about 7% larger (about half a megabyte for the whole world at turn 60).
- **The debug overlay (F3)** now asks for the state hash when it opens, so it appears a moment after the overlay.
- **No new dependencies, no rule or balance changes, no save-format change.**

## How to try it
1. Open **https://espenbergqvist-blip.github.io/anno-mundi/** and press **Cmd+Shift+R** once to get the new version.
2. Start a game as any realm in the whole world and press **End turn** several times. Each turn should appear almost at once.
3. Open one of your towns and click the tax buttons back and forth. The change should show instantly.
4. Play on for 30 or more turns. Turns should stay quick as the world fills up.

## What could still be done
- **The computer's military planning** is now the largest part of a late-game turn (about a quarter). Its route searches could be made cheaper still.
- **Turn work could move off the critical path** (for example showing the turn summary while the last bookkeeping finishes).
- **A slower-laptop measurement** would tell us how the numbers look on the brief's reference machine.

Technical notes for later work are in `docs/ARCHITECTURE.md` §28. To measure again: `npm run bench -- --turns 120`.
