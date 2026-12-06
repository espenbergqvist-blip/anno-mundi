# Speed pass 2 report (6 December 2026)

You asked me to make the game faster again, clean up the back end, change nothing about how it plays, and measure how much faster it got.

## In short
- **Computer turns are about a quarter faster** across the whole world (1.2–1.3×). **Late-game turns are a third to a half faster** (1.3–1.5×), and **the slowest turns of a game are 1.4–1.8× faster.**
- **In the browser, ending a turn late in a game is about 15% quicker** (0.53 s → 0.46 s). **Loading a late save is 1.6× quicker.** The music no longer makes the screen hitch while new notes are prepared.
- **The game itself is unchanged.** Nine long recorded games give exactly the same fingerprint after every one of their 150 turns, before and after. Save files are unchanged and old saves load as before.
- **Honest note:** the gain is smaller than my first measurement suggested. See "A measuring mistake I caught" below.

Everything was measured on your Mac (Apple M4).

## What you will notice
- **Ending a turn late in a game** is a little quicker. Early-game turns were already quick and are about the same.
- **Loading a big late-game save** is clearly quicker.
- **Smoother music.** New notes used to be prepared on the screen's own thread, which could make panning or clicking stutter for a moment; they are now prepared in the background.
- Panning, page loading and starting a new game are about the same as before. This pass was about the computer's turns.

## The numbers

### Turns alone (no screen; every realm played by the computer; 150 turns; old and new code run one after the other, game by game; median of three runs where marked)
| Game | Before | After | Faster by |
| --- | --- | --- | --- |
| Whole world, seed 1, 2 turns a year: total (3 runs) | 66.0 s | 51.2 s | 1.29× |
| … average turn | 0.44 s | 0.34 s | 1.29× |
| … first 30 turns, average | 0.22 s | 0.20 s | 1.08× |
| … turns 120–150, average | 0.57 s | 0.40 s | 1.43× |
| … slowest turn | 0.90 s | 0.55 s | 1.64× |
| Short campaign (18-month turns), seed 1: total (3 runs) | 104.7 s | 91.7 s | 1.14× |
| … slowest turn | 1.39 s | 0.98 s | 1.43× |
| Whole world, 1 turn a year: total | 91.3 s | 70.5 s | 1.29× |
| … turns 120–150, average | 0.96 s | 0.64 s | 1.51× |
| … slowest turn | 1.42 s | 0.77 s | 1.85× |
| Whole world, seed 2: total | 60.7 s | 50.7 s | 1.20× |
| Whole world, seed 3: total | 61.7 s | 50.2 s | 1.23× |
| Whole world with historical starting maps, seed 4: total | 71.1 s | 55.0 s | 1.29× |
| Regional slice, seeds 1 / 2 / 3: total (3 runs each) | 12.1 / 13.9 / 13.5 s | 10.0 / 11.3 / 11.0 s | 1.22× |
| Loading the world's data / starting a new game | 0.20 s / 0.21 s | 0.20 s / 0.21 s | same |
| Memory after 150 turns | about 78 MB | about 82 MB | 5% more |

### In the browser (Playwright's Chromium with the M4's graphics; playing Byzantium; median of three runs)
| | 3D before | 3D after | 2D before | 2D after |
| --- | --- | --- | --- | --- |
| Page load until the game shows | 1.40 s | 1.38 s | 0.61 s | 0.61 s |
| Starting a new game | 0.18 s | 0.21 s | 0.24 s | 0.27 s |
| One order (a tax change), at the start | 77 ms | 56 ms | 75 ms | 55 ms |
| End turn until the next turn shows, first 12 turns | 0.25 s | 0.24 s | 0.24 s | 0.23 s |
| End turn until the next turn shows, after 100 turns | 0.53 s | 0.46 s | 0.51 s | 0.45 s |
| Loading a turn-100 save from a file | 0.31 s | 0.19 s | 0.23 s | 0.19 s |
| One order, after 100 turns | 54 ms | 54 ms | 42 ms | 43 ms |
| Opening Diplomacy / Ledger / Chronicle | 131 / 19 / 18 ms | 111 / 15 / 17 ms | 145 / 21 / 17 ms | 118 / 21 / 16 ms |
| Exporting a save | 121 ms | 118 ms | 132 ms | 128 ms |
| Page memory | 468 MB | 468 MB | 257 MB | 257 MB |
| Panning at 60 Hz, mid / near zoom | 60 / 60 fps | 60 / 60 fps | 54 / 55 fps | 55 / 54 fps |
| Page start-up, title ready (5 runs) | 1.21 s | 1.22 s | | |

All the brief's limits still pass (clicks within 100 ms, first load under 8 s).

## What was slow, in plain words
I recorded where a computer turn spends its time. At the start, about half was the computer's war planning, and a third went on searching for army routes across the map.
1. **Routes that cannot exist.** Most route-search effort went into searches that fail: an army hemmed in on an island or behind closed borders tried again and again to reach places it could never reach. Within a turn the game now remembers "this patch of map leads nowhere", and the next search from inside that patch stops at once.
2. **Working out the cost of each step again and again.** Every step of a route search looked up the season, the snow, the river course of the year and the roads of the region it was in. These are now looked up once per search.
3. **Lookup tables rebuilt for nothing.** Tables such as "which towns does each realm hold" and "which armies stand on which tile" were rebuilt whenever anything in the game changed, even when only a tax rate had. They are now reused when nothing they depend on has changed.
4. **Sea routes.** The search for a fleet's route kept its list of places to try in a plain list and scanned all of it at every step. That list is now kept sorted as it goes (a "heap"), which gives the same order much faster.
5. **The save fingerprint.** Each save, autosave and loaded save gets a fingerprint of the whole game (it guards against damaged files). It used to write the whole game out as several megabytes of text and then read it back. It is now worked out in one pass without the text, twice as fast, with exactly the same answer.
6. **Music on the screen's thread.** New notes for the music were made on the same thread that draws the map, and loading a recorded track measured its loudness in one long go. Notes are now made in a separate background worker, and loudness is measured a slice at a time.

## What I cleaned up
- New measuring tools that anyone can rerun:
  - `npm run bench` now also takes the turn length, the short campaign and historical maps, can record a fingerprint after every turn, and reports memory;
  - `npm run compare-hashes` compares two sets of fingerprints turn by turn;
  - `npm run measure-play` measures what you feel while playing (End turn, orders, windows, loading and exporting saves);
  - the `tools/speed2-*.sh` scripts repeat the whole set.
- The sea route search, the step costs and the lookup tables each live in one place, with comments on why they are shaped the way they are.

## How I know nothing changed
- **Same game, turn by turn.** Nine games of 150 turns were recorded before I started:
  - the whole world with three seeds;
  - one turn a year, and the short campaign;
  - historical starting maps;
  - the regional slice with three seeds.

  After every change, all nine were replayed, and the fingerprint of the whole game after each of the 1,350 turns was compared with the recording. Every one is identical.
- **Each shortcut has a referee.**
  - The step costs are checked against the old calculation on over a million steps of the real map, in summer, a harsh winter and the year the Yellow River changed course.
  - The new sea search is checked against a copy of the old one on 150 routes.
  - The new fingerprint is checked against the old two-step method on awkward values and 1,000 random ones.
  - The faster loudness measurement is checked against the old one.
- **Checks on remembered answers.** In the test suite every remembered answer (dead ends, lookup tables) is worked out again the slow way and compared each time it is used. A dead end is double-checked by running the full search.
- **Saves are unchanged.** Same save version (no migration needed); old fixture saves load and give the same fingerprints.
- **Tests:** 843 unit tests and all 63 browser tests pass. Two whole short campaigns (334 turns each, to 1500) ran with 0 invariant failures.

## A measuring mistake I caught
My first "before" measurement was taken while the Mac was running about half as fast as usual (probably a background process or power management). When the final measurement came in, even parts I had not touched, like loading the world's data, looked twice as fast, which cannot be right. So I put the old code in a separate folder and ran old and new one after the other, game by game, so both saw the same machine. Every number above comes from that side-by-side run. The first baseline is kept in `docs/speed2/baseline/` (its fingerprints are still the reference for "nothing changed"), but its timings should not be used.

## Ideas not done
In `docs/IDEAS.md` under "Speed pass 2 leftovers":
- who you are in contact with is worked out again after every order (about 12 ms of each order);
- the autosave's compression;
- remembering agents' routes;
- planning all of an army's targets in one search;
- planning the computer realms in parallel.

Each would change more code, or risk changing the game, than this pass allowed.

## Known issues
- In the side-by-side browser run, "sound loaded on the title screen" read 0 MB for both old and new code; in the first run it read about 2.2 MB. It is a quirk of the measuring tool when the browser starts without sound, not a change in the game.
- Starting a new game in the browser may be up to about 30 ms slower (3D: 0.18 s → 0.21 s; in 2D the runs overlap). This is probably the new background music worker starting up. It is too small to notice.
- Memory after 150 turns is about 5% higher, from the remembered dead ends and lookup tables.

## How to try it
See `docs/PLAYTEST_SPEED_PASS_2.md` (10 minutes).
