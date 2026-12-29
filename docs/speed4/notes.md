# Speed search 4: working notes

Kept so that the search can continue if a session stops. Branch `speed-search-4` (local, never pushed).

## Set-up (29 December 2026)
- Today's code: `main` = dd8868d. Fingerprints of today's rules: `hashes/world-s1.json`, `world-s2.json`, `regional-s1.json` (150 turns each; world seed 1 ends in `538904fa2a8aac0d`).
- This Mac: MacBook Air M4 without a fan (4 fast + 6 slow cores, 24 GB, 60 Hz screen). It slows down when warm: that is the drift.
- Thermometer (`npx tsx --expose-gc tools/bench.ts --turns 1`): 203–207 / 221–224 ms before the timings.
- Test games: `npx tsx tools/speed4-late.ts --out <folder> --turns 400 --at 5,150,400`; the player gets the largest realm (Song: 113, 117, 123 towns). Copies in `tools/.cache/speed4/` (not in git).
- Stopwatch: `tools/speed4-waits.ts` (parts: open, newgame, load, select, orders, windows, endturn, battle, map, still, hotseat, online, session). Raw results in `budget/`.
- Readable build for recordings: `SPEED4_DIST=<folder> npx vite build --config tools/speed4-vite-prof.config.ts`, then `--trace --dist <folder>`.

## Step 1: first results
- End turn, turn 150: middle 1,161 ms (701–1,899, 12 turns); turn 400: 832 ms (550–1,150).
- After the turn shows, the map's own questions wait behind the save: 160–500 ms (turn 150), 280–550 ms (turn 400).
- The autosave grows by about 33 KB a turn: it holds the last 20 turns of every realm's orders (`recentLog`), which nothing reads.
- People: 16,911 kept at turn 400 (7.0 of 9.4 MB of the game's state). The dead are never dropped.
- Orders, turn 150: 45–150 ms; 11 questions to the worker after each. Selecting: 10–50 ms.
- Windows, turn 400: 17–35 ms, but the family tree 100–170 ms.
- Map, 3D auto: 60 pictures a second still and moving; standing still costs about 41% of a core.

### Second set (29 December, 11:29–11:38), middle value (lowest–highest), ms
Items marked * ran while the Mac was warm (thermometer 25–40% above a quiet Mac) and are taken again.

| Wait | turn 5 | turn 150 | turn 400 |
|---|---|---|---|
| End turn until the next turn shows | 304 (199–835)* | 1,161 (701–1,899) | 832 (550–1,150) |
| Load a save | – | 741 (730–741) | 983 (896–1,006) |
| Continue from the title | – | 698 (674–799) | 1,011 (961–1,063) |
| Tax | 118* | 85 | 276 (227–485) |
| Recruit | 115* | 68 | 286 (239–400) |
| Form an army | 102* | 113 | 293 (290–370) |
| March | 84* | 77 | 227 (187–231) |
| Town policy | 33* | 45 | 45 |
| Offer a deal | 59* | 148 | 144 |
| Religious choice | 58* | 23–62 | 49 |
| Select an own town | 20* | 13 | 32 (21–46) |
| Close the town window | – | 17–30 | 38 |

- Orders are three times slower at turn 400 than at turn 150 (tax 276 against 85 ms). The extra is `advisor` (170–190 ms at turn 400): it goes through everyone who ever lived, for every grown person of the realm (`characterView` in `workerCourt.ts:87`).
- After loading a turn-400 save the page stays busy for 2.3–4.5 s, in pieces of up to 390 ms.
- Opening: 1,779 ms the first time, 1,530 again. New game 1,843 ms, of which 1,800 is a set minimum (`withLoading`, `App.tsx`); the work is about 180 ms.
- Hot seat: 99 ms to the hand-over, 21 to take over, 536 (235–712) after the last player.
- Online (two players on this one Mac, so both work out the turn at once): 1,377 (718–3,250)*.

## What was done, step by step (finished 29 December 2026)

1. **Time budget** (`time-budget.md`): every wait timed in the real page, the large ones also recorded; raw rows in `budget/`.
2. **Fourteen readers**, one per area, read all source files: 126 findings (`findings-readers.md`, R1–R126) and the ledger (`ledger.md`).
3. **Six sceptics** got the 74 findings that mattered most, without the finders' reasons, and tried to prove them wrong (`sceptics.json`).
4. The owner then asked for the safe improvements to be finished and published without asking. They were built and tried one after another in a separate working copy (branch `speed-pass-4`), each compared by fingerprint: `hashes/` holds those of the rules of 29 December 2026.
5. **Three reviewers** looked for faults in the finished code, and **one gap-finder** for files nobody had read, waits nobody had timed and questions nobody had asked (`review-and-gaps.json`). All six faults were mended; two of the three new findings (G1 trade view, G2 loaded fleets) were built, the third (G3) is no. 14 on the list.
6. Old against new, in turns: `budget/final.json` and section 8 of `time-budget.md`. This last round found that the 3D map kept leaving out pictures, in the old version as well: automatic graphics rested at a sharpness that was a trace too much for the graphics chip (G4, built: `packages/render3d/src/sharpness.ts`). G5 and G6 are no. 21 and 24 on the list.

Helpers used: 24 of at most 35.

## Measuring again

- One wait: `npx tsx tools/speed4-waits.ts --part endturn --save tools/.cache/speed4/late-400.json.gz [--dist <folder of another build>] [--quick] [--trace]`; the head of the file lists all parts.
- Late games: `npx tsx tools/speed4-late.ts --out tools/.cache/speed4 --turns 400 --at 5,150,400` (about ten minutes; the folder is not in git).
- Same results as before? `npx tsx tools/turn-check.ts --against docs/speed4/hashes/world-s1.json`. Make new ones when a rule changes.
- Same looks? `npx tsx tools/speed4-pictures.ts` photographs ten places with two builds and counts the points that differ.
- `npm run measure-play` runs again (it opens the town from the realm's list, because an army may stand before it on the map); it and `measure-soft` take `--dist <folder>` too. Without a graphics chip nothing changed: 881 → 879 ms a picture close in, 503 → 504 at middle distance (three rounds).
- Memory: `--part session --turns 8 --every 4` cleans up first and also reads the game's worker. What the browser holds in between (`rss`) says little.
- Things that misled us: a warm Mac is 25–40% slower; recordings (`--trace`) make a wait about 50 ms longer; an order and End turn in the same instant is a different wait from End turn after a pause; work chained by timers puts the worker on a slow core (`ARCHITECTURE.md` §50).
