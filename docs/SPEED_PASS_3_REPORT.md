# Speed pass 3 report (22 December 2026)

You picked eight of the eleven speed-ups from the investigation ("1,2,3,4,5,6,7,8"). Rule for the pass: every game must play out exactly as before.

## In short
- **Computer turns are about a sixth faster** in the whole world (1.17×). Late-game turns are 1.16× faster and the slowest turn 1.11×. The regional slice is unchanged; it was already quick.
- **In the browser, late in a game:**
  - ending a turn is 2.2 s → 1.85 s on the measuring tool's clock (which includes its own clicks and waits);
  - an order shows 2.3× sooner (279 → 122 ms);
  - Diplomacy opens about a sixth sooner (727 → 603 ms on the same clock).
- **The 3D map does a fifth less work per frame while panning:** 4.1 s → 3.3 s of busy time over a 10-second pan with the processor slowed four times.
- **The game itself is unchanged.** Six long recorded games give exactly the same fingerprint after each of their 150 turns, before and after every step. Saves are unchanged.
- **Honest notes:**
  - Two of the eight did not fully reach their targets. See "What did not get all the way" below.
  - The Mac had a system process using a whole processor core throughout, so I always ran old and new code one after the other and compared those pairs.

## What you will notice
- Late in a long game, End turn, orders and the Diplomacy window are quicker.
- On a slower computer, panning the 3D map should stutter less. On your Mac it was already smooth.
- Nothing else should look or play differently.

## The numbers

### Turns alone (no screen; every realm played by the computer; 150 turns; old and new code alternated, median of three)
| Whole world, seed 1 | Before | After | Faster by |
| --- | --- | --- | --- |
| Total | 53.7 s | 45.8 s | 1.17× |
| Average turn | 358 ms | 305 ms | 1.17× |
| Turns 120–150, average | 457 ms | 395 ms | 1.16× |
| Slowest turn | 593 ms | 534 ms | 1.11× |
| Regional slice, total | about 10 s | about 10 s | same |

### In the browser (Playwright's Chromium, 3D map, playing Byzantium; old and new builds alternated, median of four runs; times include the tool's own waiting for the screen)
| | Before | After |
| --- | --- | --- |
| End turn until the next turn shows, after 100 turns | 2.22 s | 1.85 s |
| One order, after 100 turns | 279 ms | 122 ms |
| Opening Diplomacy (late game) | 727 ms | 603 ms |
| Ledger / Chronicle | 41 / 29 ms | 29 / 20 ms |
| Loading a turn-100 save | 918 ms | 792 ms |
| Exporting a save | 286 ms | 229 ms |
| End turn, first 12 turns | 1.21 s | 1.20 s |
| Page memory | 497 MB | 497 MB |

These browser times are higher than in the investigation because the machine was busier tonight. Compare old with new in the same row, not with earlier reports.

## What changed, in plain words
1. **Remembered lookups that survive small changes** (item 2). Tables such as "which armies stand on which tile" and "which towns each realm holds" used to be rebuilt after every single order. Now, when an order changes one army or one town, the old table is patched for just that entry.
2. **Army moves** (item 3). Moving an army looked at every army in the world to see which tiles were taken and where enemies stood. It now asks the table of armies by tile, and only the armies of realms it is at war with.
3. **Allies** (item 4). "Who are this realm's allies?" read every pair of realms in the world each time. The answer is now worked out once per state for everyone.
4. **Trait checks** (item 7). At each occasion (a battle, a turn's end, a birthday) the game read through every trait to find those that can trigger then. Each occasion now has its own short list.
5. **The computer's agents** (item 8). Diplomats, spies and assassins looked through all armies in the world to find the ones next to them. They now look at the neighbouring tiles only.
6. **The Diplomacy window** (item 6). Its list of realms counted every town in the world once per realm. It now uses the table of towns by owner, and so does the contact check behind it.
7. **3D panning** (item 1):
   - town names on the map are touched only when they move or change;
   - empty town markers are no longer visited every frame;
   - town signs are sent to the graphics card only when one of them moved.

## How I know nothing changed
- **Same game, turn by turn.** Six recorded 150-turn games were replayed after every step: the whole world (seeds 1 and 4 with historical maps), the short campaign, and the regional slice (three seeds). All 900 fingerprints are identical.
- **Checks on remembered answers.** In the test suite, every patched table is rebuilt from scratch and compared each time it is used; a difference stops the test. Longer runs with these checks on also passed: 60 turns of the regional map and 20 turns of the whole world.
- **Tests:** 897 unit tests and the browser tests pass (see the phase entry in `PROGRESS.md`). Data, lint and type checks pass.

## What did not get all the way
- **The first Diplomacy opening (item 5).** In a recording, the first opening took 130 ms of screen work and later ones 52–60 ms. The extra time was drawing the map behind the window, not the one-off shader preparation I suspected, so warming the graphics up at load would not have removed it. The window opens faster overall (see the table), but the first opening is still slower than the later ones. Noted in `docs/IDEAS.md`.
- **Panning on a slow processor (item 1).** Each frame now does a fifth less work, but the target (at least 50 frames a second, no frame over 50 ms, with the processor slowed four times) could not be confirmed. On this busy Mac both old and new code passed twice and both failed the third run together, so the test measures the machine more than the game. The rest of a frame is three.js walking its scene and drawing; cutting it further means grouping the map's many small objects, which is a bigger change. Noted in `docs/IDEAS.md`.

## How to try it
See `docs/PLAYTEST_SPEED_PASS_3.md` (about 10 minutes).
