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

## Where the search stands (paused by the owner, 29 December 2026, 11:43)
Step 1 (time budget) is about two thirds done. No helper has been used yet. The game's code is unchanged; nothing is committed or pushed.

**Done:** all wall-clock timings of the first queue (`budget/w-*.json`); recordings of turns 1–60, 150–174, 400–420 (`p-turns-*`), of opening, new game and loading late saves (`p-open`, `p-newgame`, `p-load-150`, `p-load-400`). Findings so far: `lead-findings.md`.

**To do in step 1, one at a time, Mac cool and plugged in:**
1. The rest of `chain2.sh`: recordings `p-orders-150`, `p-orders-400`, `p-endturn-5/150/400`.
2. `chain3.sh`: windows, selecting, battles, hot seat, online and map recorded; counts of draws, sizes and redraws.
3. `chain4.sh`: Low/Medium/High/2D and map views; agents and wonders (`late-150-buyids`); warm items again (`w-endturn-5b`, `w-orders-5b`, `w-battle-150b`); processor slowed four times.
4. Then: `npm run measure-soft`; `--part session` (45 turns); real-looking saves with 20 turns of orders (`withlog.ts`); an old-format save from the tag `speed-pass-3`; map paused against drawn during turns (`--pause`, readable build); today against `speed-pass-3`; try the repaired `npm run measure-play`.
5. Write `time-budget.md`, then step 2 with `wf-read.js` (14 readers).

Scripts, saves and texts are kept in `tools/.cache/speed4/` (not in git). They expect the scratch folder `s4` with `late/`, `out/` and the readable build `dist-prof` (made again with `SPEED4_DIST=<folder> npx vite build --config tools/speed4-vite-prof.config.ts`).

**Idea to try first in step 4:** prepare the computer's turn while the player thinks (same function, same inputs, thrown away when an order is given).
