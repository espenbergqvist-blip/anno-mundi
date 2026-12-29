# Speed search 4: where the time went before the changes (29 December 2026)

(The times after the changes stand in `docs/SPEED_SEARCH_4.md`, section 1, and in section 8 below.)

Code: `main` = dd8868d. MacBook Air M4 without a fan, 60 Hz screen, normal published build, 3D map, graphics "auto", window 1,440 × 900. Late games are played by computer realms and handed to the largest realm (Song, 113–123 towns).

- **Timed** = stopwatch in the page (`tools/speed4-waits.ts`), middle value (lowest–highest) in ms. **Recorded** = Chrome's profiler, which slows everything a little; use it for shares.
- "Quiet" = until worker and page have nothing left to do after the wait.
- `*` = the Mac was warm (its thermometer 25–40% above normal): read these as upper limits.
- Raw rows: `docs/speed4/budget/*.json`.

## 1. End turn

| | turn 5 | turn 150 | turn 400 |
|---|---|---|---|
| until the next turn shows (timed) | 304 (199–835)* | 1,161 (701–1,899) | 832 (550–1,150) |
| until all is quiet (timed) | 896* | 1,831 | 1,538 |

**Recorded, 4 turns each (91–94% explained):**

| part of the wait | turn 150 | turn 400 |
|---|---|---|
| all of it | 752–934 | 650–885 |
| the rules and computer realms (`playTurn` in the worker) | 629–793 | 536–696 |
| – armies' plans (`planMilitary`) | 329–359 | 180–324 |
| – – of which route searches (`findPath` → `searchFrom`) | 240–258 | 76–229 |
| – end-of-turn steps (`TurnInProgress.finish` → `resolveTurn`) | 96–244 (New Year turns the most) | 130–312 |
| – applying the realms' orders (`applyCommandsStep`) | 125–128 | 97–122 |
| – agents' plans (`planAgents`) | 65–80 | 61–85 |
| – court plans (`planCourt`) | 25–39 | 34–45 |
| – remembered lookups made again (`remembered`, `rememberedIndex`; inside the rows above) | 53–80 | 61–81 |
| – yearly life of people (`yearlyLife`, New Year only) | 64–77 | 97–98 |
| – `evictTrespassers` (stranded armies look for open land) | small | 37–42 |
| page logic (news lines, `summaryLines`) | 5–9 | 3–6 |
| nobody running (waiting for messages and the next picture) | 63–72 | 48–98 |

**After the new turn shows (recorded):** the save (`worker.save`: fingerprint 64–67 + packing 70–75 at turn 150 = 165; 124–157 + 118–132 at turn 400 = 292–337), then the page's 11 questions, which wait behind the save (timed: 162→504 ms at turn 150, 284→551 at turn 400), then the map (roads drawn again 73 ms at turn 150, traffic 34, realm colours, markers 10–16). At turn 400 the adviser alone is 59–78 ms.

**In Node, no page (`tools/speed4-turns.ts`, recorded):** ordinary turns 151–174: 697 ms (planMilitary 290, findPath 210, finish 204, applying orders 119, planAgents 77, rememberedIndex 67, runTriggers 50, yearlyLife 41, moveArmy 29, planCourt 26, afterBattle 23, charactersOf 19). Turns 401–420: 600 ms (finish 224, planMilitary 174, findPath 104, applying orders 95, planAgents 57, yearlyLife 47, evictTrespassers 46, planCourt 36, charactersOf 34, runTriggers 31, afterBattle 27). Turns 1–60: 250 ms, New Year turns about 330. **Slow turns** (up to 1.5–1.6 times the middle): more route searching (+101 ms) and who-knows-whom worked out again for every realm (`yearlyTech` → `techContext` → `contactsOf`, +59 ms) when many towns change hands.

Autosave: 680 KB at turn 150, 1,336 KB at turn 400; the last 20 turns of every realm's orders add about 33 KB a turn at the start of a session.

## 2. Orders (timed; ms until the page shows it)

| | turn 5 | turn 150 | turn 400 |
|---|---|---|---|
| select an own town | 20* | 13 | 18–32 |
| tax | 118* | 85 | 276 (227–485) |
| build / stop building | 151 / 135* | 82 / 69 | – |
| recruit | 115* | 68 | 286 (239–400) |
| form an army | 102* | 113 | 293 (290–370) |
| march | 84* | 77 | 227 (187–231) |
| choose an army / a fleet in the list | – | 33 / 34 | 50 / 101 |
| sail | – | 78 | 94 |
| town policy | 33* | 45 | 45 |
| offer a deal | 59* | 148 | 144 |
| religious choice | 58* | 23–62 | 49 |

The page asks the worker 10–11 separate questions after each order; the worker answers strictly one after another: `command` (with `view()`), townLooks, roads, tradeRoutes, stories, advisor, armies, agents, fog, settlementDetail or armyDetail, outliner.

**Recorded, worker's part of one order:** turn 150: 32–39 ms (`command` 8–14, of which `view()` 4–12 and the order itself 2–3; advisor 7–10; settlementDetail 5–9; contactsOf 4–6; tradeRoutes 2; outliner 2–3; copying 2). Turn 400: 80–123 ms (**advisor 64–84**, of which `characterView` for every grown person of the realm 61–80; `command` 8–18; settlementDetail 8–9). `settlementDetail` is asked after the advisor, so a town's window waits for it.

**Recorded, page's part:** map drawing 13–76 ms of the wait (a town model being built near the camera 15–190 ms after selecting; `setFog` 13–20 and `knownField` 12–18 after orders that change nothing in the fog; `setMarkers` 8–13; wildlife `setTowns` 7–8; roads and trade traffic 17–37 at turn 400), React 3–6, layout 1–6. After build, recruit, religion and wonder orders the page counts about 38 small redraws over 0.6 s: it is the treasury number counting up, a tiny part of the page, not the whole of it (a first note here blamed the wax seal; the sceptics corrected it).

## 3. Selecting, windows (timed)

- Select an own town 13 ms (turn 150), 32 (21–46, turn 400); switch to another town 60 (41–67); foreign town 23; army 54; fleet 32; close 17–38.
- Windows, turn 5 / turn 400: most 15–35 ms (settings 15, realm list 22, ledger 31, Chronicle 33, encyclopedia 24); diplomacy 59 / 68 the first time, 37 later; **family tree 167 the first time, 102–133 later** (turn 400), of which 93–120 is the worker's `courtView`.

## 4. Opening, new game, loading

| | timed | recorded split |
|---|---|---|
| open the page, first visit | 1,779 | – |
| open again | 1,530 | map building 1,400–1,480 of 1,793–1,927 (`createMapView3D` 822–881: `setRivers` 450–487, `buildHeights` 357–403 with `boxBlur` 298–314, `buildChunkGeometry` 365 with `colorField` 304; then rivers carved a second time 229–240; first pictures 257–264). Worker at the same time: rules 62–85 + new game for the title 226–257 (`startingDiplomacy` 92–111, `placeRoyals` 54–62), checking data 50–57 (the page checks it too: 43–48), `buildGameWorld` 58–66 |
| first click on the title | – | 169, of which sound start 98 |
| new game | 1,843 | 1,453 is a set minimum (1.8 s in all, `withLoading`); the work is about 180 |
| load a save, turn 150 | 741 (730–741) | page map 333 (rivers carved again 235, markers 39, realm colours 32), worker rules 168 (fingerprint 129, worked out twice), checking data 58, unpacking 27, answers 29 |
| load a save, turn 400 | 983 (896–1,006), quiet after 2.3–3.8 s | page map 280–389 (rivers again 232–240, colours 43), worker rules 316 (fingerprint 248, twice), checking 96, answers 76 (advisor 80), packing 52 |
| Continue from the title | 698 / 1,011 (turn 150 / 400) | the same |

After loading, the first pictures take pieces of up to 390 ms (armies' figures, towns, roads: `placeAll`, `armyModel` 69–114, `roads.work` 52–87).

Files: page 5,996,583 bytes, worker 6,027,815 (each with about 3.6 MB of game data), 3D map 1,329,158, whole site 44 MB.

## 5. The map

- 3D, auto, M4: 60 pictures a second still and moving (57–60 in nearly every setting; turning near the ground 50, with 39 of 204 pictures over 25 ms). **Standing still costs about 41% of one processor core**; every picture is drawn even when nothing changed or a window covers the map.
- Processor slowed four times: panning 45–47 a second, worst picture 85–87 ms.

Turn 150, recorded; ms of page work per picture:

| camera | still | moving | turning | drawings and triangles per picture, still → moving |
|---|---|---|---|---|
| middle distance | 0.8 | – | – | 152 and 3.4 million → 68 and 3.3 million |
| near | 2.7 | 6.0 | 5.0–8.4 | 545 and 6.6 million → 361 and 5.6 million (turning 567 and 6.8 million) |
| close | 2.4 | – | – | – |
| near, covered by a window | 2.8 | – | – | the same as uncovered |

- Four seconds standing still, near (about 240 pictures): drawing 473 ms, shadows 157, every object's place worked out again 166, travellers 139, heights of the land 69.
- Four seconds moving near: placing and building things 592 ms, of which building towns 508; drawing 556.
- One End turn draws the whole interface (`App`) 38–44 times (1,726–2,402 parts).
- What the worker sends the page, KB of text: End turn 156–253, an order 86, looks of towns 27–33, roads 149, trade routes 209, fog 720 (after every order).

## 6. Others

- Battle: event card 59, wonder card 11, battle preview 161 (41–380).
- Windows at turn 400, recorded: ledger 65, Chronicle 53, Diplomacy 97, encyclopedia 23, settings 15, list of realms 15, closing 7–31.
- Hot seat: hand-over 99 (72–212), take over 21, after the last player 536 (235–712), quiet 1,122.
- Online*, two players on this one Mac: 1,377 (718–3,250) from the last player's click to the next turn; start 1,177; a guest's page back in the game 1,834.
- State kept in memory: 5.0 MB (turn 150), 9.4 MB (turn 400), of which people 2.8 / 7.1 MB (the dead are never dropped: 16,911 people at turn 400).
- Publishing: 27 minutes. Browser tests 1,525 s and 1,214 s on two machines (set-up about 95 s each), unit tests with coverage 295 s, the rest under a minute each, deploy 9 s.

## 7. Found by the lead already (say if you disagree, otherwise look further)

1. The adviser and the family window build a full card (with children, posts and a scan of everyone who ever lived) for every living person of the realm only to learn ages (`advisor.ts:156`, `workerCourt.ts:89,187,191`).
2. Rivers carved twice at the start (`App.tsx:1405`) and all of them again after loading a save (`mapView3d.ts` `refreshRivers` ignores the list of changed tiles).
3. `boxBlur` (`heights.ts:60`) about 300 ms at opening.
4. The save is asked for before the map's questions after a turn (`App.tsx` `finishTurn`).
5. Stranded armies search for open land every turn (`trespass.ts`).
6. `charactersOf` is made again whenever anyone changes.
7. A loaded save is fingerprinted twice.
8. Four older autosaves are rewritten every turn.
9. The order log of 20 turns in every save is read by nothing but a debugging replay.
10. The first click on the title waits about 98 ms for the sound to start.
11. `addLedger` is waited for before the new turn shows, and the summary lines are worked out twice.
12. New game is held on the loading picture for 1.8 s on purpose.

## 8. Before and now, taken in turns (29 December 2026, 13:50 to 15:57)

`dd8868d` against the finished version (`f3f5eb4`; some rounds with the two versions just before it, which differ only in how sharply the map is drawn and in the trade view), one after another, each only when macOS reported no heat and the thermometer was within 15% of a quiet Mac. Middle value (lowest–highest, number of times). "At rest" = until page and worker have nothing left to do; it includes half a second of listening. Raw rows: `budget/final.json`.

### End turn, turn 5 (after 5 s of play)

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| End turn: next turn shows | 248 (180–331, 4) | 59 (50–62, 4) | 844 → 653 |

### Orders, turn 5

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Select an own town | 28 (28–28, 1) | 20 (20–20, 1) | 82 → 66 |
| Order: tax | 96 (96–96, 1) | 35 (35–35, 1) | 87 → 36 |
| Order: build | 101 (101–101, 1) | 35 (35–35, 1) | 925 → 572 |
| Order: stop building | 64 (64–64, 1) | 33 (33–33, 1) | 579 → 580 |
| Order: recruit | 67 (67–67, 1) | 35 (35–35, 1) | 565 → 581 |
| Order: form an army | 84 (84–84, 1) | 52 (52–52, 1) | 78 → 31 |
| Order: march | 67 (66–67, 2) | 32 (28–37, 2) | 65 → 29 |
| Choose an army in the list | 75 (75–75, 1) | 74 (74–74, 1) | 59 → 62 |
| Choose a fleet in the list | 40 (40–40, 1) | 42 (42–42, 1) | 27 → 27 |
| Order: sail | 77 (77–77, 1) | 32 (32–32, 1) | 77 → 33 |
| Order: town policy | 48 (48–48, 1) | 17 (17–17, 1) | 48 → 10 |
| Order: wonder | 65 (65–65, 1) | 38 (38–38, 1) | 629 → 631 |
| Order: offer a deal | 52 (52–52, 1) | 18 (18–18, 1) | 52 → 20 |
| Order: religious choice | 47 (47–47, 1) | 16 (16–16, 1) | 625 → 634 |

### End turn, turn 150 (after 5 s of play)

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| End turn: next turn shows | 823 (713–1,266, 12) | 65 (49–107, 12) | 1,430 → 655 |

### End turn right after an order, turn 150

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| End turn: next turn shows | 842 (777–1,106, 12) | 448 (414–522, 12) | 1,457 → 1,060 |

### Orders, turn 150

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Select an own town | 32 (22–33, 3) | 30 (19–30, 3) | 118 → 118 |
| Order: tax | 123 (121–132, 3) | 50 (36–50, 3) | 115 → 38 |
| Order: build | 104 (99–125, 3) | 46 (34–64, 3) | 598 → 596 |
| Order: stop building | 65 (65–65, 3) | 36 (33–50, 3) | 580 → 592 |
| Order: recruit | 65 (65–66, 3) | 34 (34–34, 3) | 597 → 598 |
| Order: form an army | 82 (81–84, 3) | 40 (39–40, 3) | 82 → 28 |
| Order: march | 70 (68–72, 6) | 40 (28–50, 6) | 68 → 30 |
| Choose an army in the list | 40 (39–41, 3) | 37 (36–38, 3) | 25 → 24 |
| Choose a fleet in the list | 36 (36–40, 3) | 35 (34–36, 3) | 25 → 25 |
| Order: sail | 76 (76–79, 3) | 29 (29–32, 3) | 79 → 30 |
| Order: town policy | 45 (45–46, 3) | 24 (24–26, 3) | 45 → 17 |
| Order: wonder | 66 (65–68, 3) | 35 (11–43, 3) | 631 → 628 |
| Order: offer a deal | 148 (147–162, 3) | 90 (52–94, 3) | 313 → 172 |
| Order: religious choice | 55 (48–60, 3) | 28 (26–34, 3) | 628 → 625 |

### End turn, turn 400 (after 5 s of play)

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| End turn: next turn shows | 684 (531–816, 15) | 33 (31–52, 15) | 1,329 → 632 |

### End turn right after an order, turn 400

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| End turn: next turn shows | 816 (663–958, 8) | 454 (366–643, 8) | 1,465 → 1,052 |

### Orders, turn 400

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Select an own town | 34 (23–64, 3) | 22 (20–23, 3) | 232 → 167 |
| Order: tax | 197 (170–204, 3) | 71 (53–74, 3) | 188 → 87 |
| Order: recruit | 164 (152–173, 3) | 104 (80–141, 3) | 614 → 645 |
| Order: form an army | 133 (122–134, 3) | 49 (41–49, 3) | 133 → 31 |
| Order: march | 127 (124–144, 6) | 42 (32–47, 6) | 118 → 36 |
| Choose an army in the list | 72 (71–74, 3) | 75 (57–92, 3) | 58 → 59 |
| Choose a fleet in the list | 54 (45–62, 3) | 55 (53–56, 3) | 26 → 40 |
| Order: sail | 61 (60–72, 3) | 37 (31–51, 3) | 120 → 38 |
| Order: town policy | 29 (27–34, 3) | 26 (22–26, 3) | 95 → 26 |
| Order: wonder | 56 (55–62, 3) | 36 (13–38, 3) | 632 → 623 |
| Order: offer a deal | 132 (130–138, 3) | 85 (77–110, 3) | 436 → 352 |
| Order: religious choice | 39 (39–41, 3) | 32 (31–36, 3) | 662 → 641 |

### Windows, turn 400

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Open family (first) | 158 (158–158, 1) | 97 (97–97, 1) | 162 → 100 |
| Close family | 27 (14–41, 2) | 14 (12–16, 2) | 27 → 13 |
| Open family | 97 (97–97, 1) | 32 (32–32, 1) | 91 → 20 |
| Open technology (first) | 30 (30–30, 1) | 30 (30–30, 1) | 18 → 18 |
| Close technology | 11 (11–12, 2) | 16 (14–18, 2) | 11 → 15 |
| Open technology | 31 (31–31, 1) | 32 (32–32, 1) | 18 → 17 |
| Open ambitions (first) | 34 (34–34, 1) | 31 (31–31, 1) | 20 → 20 |
| Close ambitions | 14 (14–15, 2) | 12 (11–13, 2) | 14 → 12 |
| Open ambitions | 32 (32–32, 1) | 27 (27–27, 1) | 20 → 15 |
| Open religion (first) | 32 (32–32, 1) | 30 (30–30, 1) | 28 → 26 |
| Close religion | 12 (11–13, 2) | 13 (12–14, 2) | 12 → 13 |
| Open religion | 30 (30–30, 1) | 32 (32–32, 1) | 22 → 26 |
| Open wonders (first) | 58 (58–58, 1) | 36 (36–36, 1) | 111 → 102 |
| Close wonders | 11 (11–12, 2) | 14 (11–16, 2) | 11 → 14 |
| Open wonders | 35 (35–35, 1) | 34 (34–34, 1) | 263 → 50 |
| Open ledger (first) | 32 (32–32, 1) | 28 (28–28, 1) | 20 → 15 |
| Close ledger | 12 (10–14, 2) | 16 (16–16, 2) | 66 → 15 |
| Open ledger | 32 (32–32, 1) | 30 (30–30, 1) | 17 → 16 |
| Open chronicle (first) | 33 (33–33, 1) | 30 (30–30, 1) | 19 → 17 |
| Close chronicle | 14 (12–16, 2) | 13 (11–16, 2) | 13 → 13 |
| Open chronicle | 31 (31–31, 1) | 33 (33–33, 1) | 18 → 19 |
| Open diplomacy (first) | 86 (86–86, 1) | 69 (69–69, 1) | 88 → 71 |
| Close diplomacy | 12 (12–13, 2) | 13 (11–14, 2) | 12 → 12 |
| Open diplomacy | 30 (30–30, 1) | 33 (33–33, 1) | 22 → 27 |
| Open encyclopedia (first) | 31 (31–31, 1) | 33 (33–33, 1) | 298 → 32 |
| Close encyclopedia | 15 (14–16, 2) | 13 (12–14, 2) | 14 → 12 |
| Open encyclopedia | 19 (19–19, 1) | 24 (24–24, 1) | 19 → 23 |
| Open settings (first) | 15 (15–15, 1) | 14 (14–14, 1) | 15 → 14 |
| Close settings | 10 (9–11, 2) | 13 (10–16, 2) | 137 → 13 |
| Open settings | 17 (17–17, 1) | 16 (16–16, 1) | 17 → 16 |
| Open the realm list | 26 (25–27, 2) | 25 (24–25, 2) | 108 → 28 |

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Scroll family | 59 → 60 | 33 → 33 | 2 → 1 | 3.1 → 2.6 (36 → 4) |
| Scroll technology | 58 → 60 | 50 → 17 | 3 → 0 | 3.4 → 2.6 (43 → 4) |
| Scroll ambitions | 58 → 60 | 50 → 17 | 4 → 0 | 3.7 → 2.7 (36 → 5) |
| Scroll religion | 58 → 60 | 50 → 17 | 3 → 0 | 3.5 → 2.6 (41 → 4) |
| Scroll wonders | 58 → 60 | 50 → 17 | 4 → 0 | 1.9 → 0.9 (41 → 3) |
| Scroll ledger | 59 → 60 | 33 → 17 | 3 → 0 | 3.7 → 2.5 (40 → 4) |
| Scroll chronicle | 59 → 60 | 33 → 17 | 3 → 0 | 3.4 → 2.3 (41 → 4) |
| Scroll diplomacy | 58 → 60 | 33 → 17 | 4 → 0 | 3.6 → 2.4 (41 → 4) |
| Scroll encyclopedia | 58 → 60 | 33 → 17 | 4 → 0 | 3.8 → 2.4 (42 → 4) |
| Scroll settings | 58 → 60 | 50 → 17 | 3 → 0 | 3.2 → 2.6 (41 → 4) |

### Opening the page

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Open the game, first time | 1,738 (1,736–1,783, 3) | 985 (966–1,009, 3) | 1,842 → 1,352 |
| Open the game, again | 882 (335–1,472, 6) | 756 (726–813, 6) | 1,544 → 1,123 |

### New game

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Title: New game → realms | 183 (183–183, 1) | 190 (190–190, 1) | 182 → 190 |
| Choose a realm | 20 (20–20, 1) | 18 (18–18, 1) | 12 → 10 |
| Start the new game (until its opening film) | 1,844 (1,844–1,844, 1) | 1,852 (1,852–1,852, 1) | 1,811 → 1,819 |
| Skip the opening film | 60 (60–60, 1) | 41 (41–41, 1) | 43 → 40 |

### Loading, turn 150

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Load a save | 656 (656–656, 1) | 477 (477–477, 1) | 710 → 587 |
| Continue from the title | 592 (592–592, 1) | 339 (339–339, 1) | 718 → 515 |

### Loading, turn 400

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Load a save | 827 (813–842, 3) | 672 (643–676, 3) | 909 → 1,016 |
| Continue from the title | 830 (774–855, 3) | 524 (500–536, 3) | 1,512 → 795 |

### The 3D map, turn 150, automatic graphics

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Switch to the political view | 41 (39–42, 3) | 40 (38–42, 3) | 2 → 2 |
| Switch to the faith view | 38 (36–42, 3) | 42 (38–45, 3) | 21 → 18 |
| Switch to the trade view | 130 (124–138, 3) | 51 (48–54, 3) | 16 → 12 |

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Still, far | 60 → 60 | 17 → 17 | 0 → 0 | 3.1 → 2.4 (8 → 4) |
| Move, far | 60 → 60 | 17 → 17 | 0 → 0 | 3.1 → 2.5 (7 → 5) |
| Turn, far | 60 → 60 | 17 → 17 | 0 → 0 | 3.2 → 2.6 (9 → 5) |
| Still, middle | 60 → 60 | 17 → 17 | 0 → 0 | 2.5 → 2.2 (8 → 4) |
| Move, middle | 60 → 60 | 33 → 17 | 1 → 0 | 2.8 → 2.3 (9 → 8) |
| Turn, middle | 52 → 58 | 50 → 33 | 30 → 6 | 2.6 → 2.1 (10 → 9) |
| Still, near | 60 → 60 | 17 → 17 | 0 → 0 | 3.5 → 3.4 (9 → 5) |
| Move, near | 58 → 60 | 33 → 17 | 7 → 0 | 4.3 → 4.0 (12 → 10) |
| Turn, near | 56 → 60 | 33 → 17 | 14 → 0 | 4.3 → 3.7 (11 → 11) |
| Still, close | 60 → 60 | 17 → 17 | 0 → 0 | 3.8 → 3.5 (9 → 4) |
| Move, close | 60 → 60 | 33 → 33 | 1 → 1 | 4.9 → 4.5 (31 → 33) |
| Turn, close | 56 → 60 | 33 → 17 | 16 → 0 | 4.2 → 4.1 (12 → 11) |
| Zoom in and out | 60 → 60 | 33 → 33 | 2 → 1 | 3.9 → 3.6 (34 → 35) |
| Political view: still | 60 → 60 | 33 → 17 | 2 → 0 | 3.4 → 3.0 (8 → 5) |
| Political view: move | 56 → 60 | 33 → 17 | 17 → 0 | 3.2 → 2.7 (10 → 11) |
| Faith view: still | 60 → 60 | 17 → 17 | 0 → 0 | 3.4 → 3.1 (8 → 5) |
| Faith view: move | 56 → 59 | 50 → 33 | 13 → 4 | 3.1 → 2.7 (10 → 10) |
| Trade view: still | 60 → 60 | 17 → 17 | 0 → 0 | 3.9 → 3.2 (8 → 5) |
| Trade view: move | 58 → 60 | 33 → 33 | 10 → 1 | 3.7 → 2.8 (11 → 11) |
| Trade view: zoom in and out | 53 → 60 | 117 → 17 | 9 → 0 | 7.1 → 3.6 (126 → 13) |

### Standing still, turn 400

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Still, middle distance | 59 → 60 | 33 → 17 | 11 → 0 | 3.4 → 2.2 (35 → 5) |
| Still, close | 59 → 60 | 33 → 33 | 6 → 1 | 4.1 → 3.6 (34 → 6) |
| A window covers the map | 57 → 57 | 50 → 34 | 23 → 25 | 4.4 → 4.0 (36 → 6) |

### Map views, turn 400

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Switch to the political view | 40 (34–43, 3) | 42 (36–45, 3) | 2 → 2 |
| Switch to the faith view | 38 (34–43, 3) | 39 (36–40, 3) | 20 → 23 |
| Switch to the trade view | 671 (662–714, 3) | 77 (77–78, 3) | 12 → 198 |

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Political view: still | 59 → 60 | 33 → 17 | 4 → 0 | 3.2 → 2.6 (35 → 5) |
| Political view: move | 60 → 60 | 17 → 17 | 0 → 0 | 3.1 → 2.5 (26 → 10) |
| Faith view: still | 59 → 60 | 33 → 17 | 5 → 0 | 3.6 → 3.1 (36 → 4) |
| Faith view: move | 58 → 60 | 33 → 17 | 7 → 0 | 3.0 → 2.3 (29 → 9) |
| Trade view: still | 59 → 59 | 33 → 33 | 3 → 4 | 9.6 → 2.5 (35 → 4) |
| Trade view: move | 58 → 57 | 33 → 33 | 8 → 11 | 5.2 → 2.5 (30 → 10) |
| Trade view: zoom in and out | 26 → 56 | 717 → 100 | 29 → 8 | 34.3 → 8.6 (722 → 117) |

### The 3D map on Low, turn 400

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Still, middle | 59 → 60 | 33 → 17 | 5 → 0 | 3.0 → 2.6 (35 → 4) |
| Move, middle | 60 → 60 | 17 → 17 | 0 → 0 | 2.7 → 2.1 (28 → 4) |
| Turn, middle | 60 → 60 | 17 → 17 | 0 → 0 | 2.8 → 2.3 (25 → 5) |
| Still, close | 59 → 60 | 33 → 17 | 4 → 0 | 4.1 → 3.8 (34 → 6) |
| Move, close | 60 → 60 | 17 → 17 | 0 → 0 | 4.5 → 3.8 (29 → 17) |
| Turn, close | 60 → 60 | 33 → 17 | 2 → 0 | 4.6 → 3.9 (32 → 15) |
| Zoom in and out | 59 → 60 | 33 → 33 | 5 → 1 | 5.0 → 4.4 (40 → 44) |

### The 3D map on High, turn 400

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Still, middle | 50 → 51 | 50 → 33 | 35 → 35 | 4.2 → 3.1 (42 → 4) |
| Move, middle | 46 → 47 | 33 → 50 | 57 → 52 | 3.9 → 2.9 (34 → 11) |
| Turn, middle | 43 → 44 | 50 → 34 | 62 → 64 | 4.0 → 3.2 (32 → 11) |
| Still, close | 45 → 46 | 34 → 33 | 59 → 54 | 5.2 → 4.4 (38 → 6) |
| Move, close | 47 → 48 | 67 → 67 | 49 → 45 | 6.6 → 5.9 (79 → 76) |
| Turn, close | 43 → 44 | 83 → 67 | 65 → 63 | 6.1 → 5.1 (93 → 78) |
| Zoom in and out | 46 → 48 | 83 → 83 | 70 → 63 | 7.4 → 6.2 (80 → 82) |

### The 2D map, turn 400

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Still, middle | 60 → 60 | 17 → 17 | 0 → 0 | 0.6 → 0.7 (1 → 2) |
| Move, middle | 59 → 59 | 33 → 33 | 4 → 3 | 1.5 → 1.4 (41 → 37) |
| Turn, middle | 60 → 60 | 17 → 17 | 0 → 0 | 0.6 → 0.7 (1 → 1) |
| Still, close | 60 → 60 | 17 → 17 | 0 → 0 | 0.5 → 0.5 (1 → 1) |
| Move, close | 60 → 60 | 17 → 17 | 0 → 0 | 0.7 → 0.7 (22 → 16) |
| Turn, close | 60 → 60 | 17 → 17 | 0 → 0 | 0.5 → 0.5 (1 → 1) |
| Zoom in and out | 60 → 60 | 17 → 17 | 0 → 0 | 1.3 → 1.4 (23 → 23) |

### A session of 30 turns from turn 150

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| At the start | 60 → 60 | 17 → 17 | 0 → 0 | 3.1 → 2.8 (9 → 9) |
| After 15 turns | 60 → 60 | 17 → 17 | 0 → 0 | 3.0 → 2.4 (10 → 9) |
| After 30 turns | 59 → 57 | 33 → 33 | 2 → 8 | 4.4 → 2.8 (22 → 13) |

### Agents' orders, turn 150 (the Buyids)

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Choose an agent in the list | 44 (33–67, 4) | 44 (32–87, 4) | 126 → 29 |
| Order: send an agent | 87 (77–123, 4) | 41 (33–51, 4) | 178 → 43 |

### Selecting, turn 150 (the Buyids)

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Select an own town | 34 (34–34, 1) | 22 (22–22, 1) | 99 → 120 |
| Switch to another town | 64 (64–64, 1) | 28 (28–28, 1) | 294 → 48 |
| Close the town window | 16 (16–16, 1) | 32 (32–32, 1) | 15 → 32 |
| Select a foreign town | 17 (17–17, 1) | 16 (16–16, 1) | 171 → 17 |
| Hover over land, nothing chosen | 1,031 (1,031–1,031, 1) | 993 (993–993, 1) | – |
| Choose an army in the list | 33 (33–33, 1) | 32 (32–32, 1) | 226 → 23 |
| Hover with an army chosen | 1,043 (1,043–1,043, 1) | 993 (993–993, 1) | – |
| Choose a fleet in the list | 40 (40–40, 1) | 38 (38–38, 1) | 203 → 24 |
| Hover with a fleet chosen | 1,060 (1,060–1,060, 1) | 993 (993–993, 1) | – |
| Choose an agent in the list | 32 (32–32, 1) | 34 (34–34, 1) | 196 → 23 |
| Hover with an agent chosen | 1,062 (1,062–1,062, 1) | 994 (994–994, 1) | – |

### Battle, turn 150

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Event card | 57 (57–57, 1) | 32 (32–32, 1) | 82 → 39 |
| Wonder card | 14 (12–16, 3) | 15 (12–19, 3) | 6 → 6 |
| Battle page | 17 (16–39, 3) | 21 (16–45, 3) | 5,160 → 5,144 |
| Film scene shows | 12 (8–20, 3) | 15 (13–15, 3) | 28 → 30 |
| Choose an army in the list | 35 (33–35, 3) | 36 (33–43, 3) | 20 → 21 |
| Battle preview | 89 (28–100, 3) | 50 (30–54, 3) | 89 → 50 |
| Battle: give the order | 17 (15–18, 2) | 13 (13–14, 2) | 86 → 34 |

### Hot seat, new game

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Hand over after the first player | 75 (55–89, 3) | 91 (79–116, 3) | 598 → 596 |
| Next player takes over | 15 (13–17, 6) | 16 (13–17, 6) | 15 → 27 |
| Hand over after the second player | 256 (218–312, 3) | 113 (38–134, 3) | 849 → 648 |

### Online, two players on this one Mac

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Online: start the game | 467 (467–467, 1) | 286 (286–286, 1) | 807 → 810 |
| Online: last player ends the turn | 384 (346–458, 3) | 75 (59–188, 3) | 1,060 → 664 |
| Online: come back into the game | 354 (298–410, 2) | 662 (650–674, 2) | 521 → 1,458 |

### Page slowed four times: End turn, turn 400

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| End turn: next turn shows | 727 (586–744, 3) | 116 (90–136, 3) | 1,317 → 686 |

### Page slowed four times: orders, turn 400

| | before, ms | now, ms | at rest: before → now |
|---|---|---|---|
| Select an own town | 108 (108–108, 1) | 79 (79–79, 1) | 6,975 → 7,402 |
| Order: tax | 341 (341–341, 1) | 245 (245–245, 1) | 319 → 226 |
| Order: recruit | 332 (332–332, 1) | 159 (159–159, 1) | 986 → 649 |
| Order: form an army | 328 (328–328, 1) | 231 (231–231, 1) | 554 → 473 |
| Order: march | 290 (288–292, 2) | 159 (157–161, 2) | 261 → 397 |
| Choose an army in the list | 155 (155–155, 1) | 141 (141–141, 1) | 1,375 → 606 |
| Choose a fleet in the list | 119 (119–119, 1) | 104 (104–104, 1) | 873 → 913 |
| Order: sail | 244 (244–244, 1) | 153 (153–153, 1) | 268 → 173 |
| Order: town policy | 40 (40–40, 1) | 37 (37–37, 1) | 228 → 102 |
| Order: wonder | 39 (39–39, 1) | 37 (37–37, 1) | 698 → 681 |
| Order: offer a deal | 44 (44–44, 1) | 45 (45–45, 1) | 2,446 → 2,406 |
| Order: religious choice | 52 (52–52, 1) | 52 (52–52, 1) | 1,077 → 1,072 |

### Page slowed four times: the 3D map, turn 150

| | pictures a second | longest gap between two, ms | gaps over 25 ms | work for a picture, ms (worst) |
|---|---|---|---|---|
| Still, middle | 60 → 60 | 17 → 17 | 0 → 0 | 2.7 → 1.3 (12 → 5) |
| Move, middle | 54 → 57 | 33 → 33 | 24 → 11 | 9.7 → 8.5 (29 → 22) |
| Turn, middle | 58 → 58 | 33 → 33 | 8 → 6 | 8.9 → 7.9 (20 → 20) |
| Still, near | 41 → 42 | 67 → 67 | 62 → 61 | 22.2 → 22.9 (64 → 68) |
| Move, near | 48 → 50 | 67 → 34 | 41 → 40 | 15.6 → 14.2 (59 → 39) |
| Turn, near | 53 → 52 | 33 → 33 | 30 → 34 | 15.5 → 15.5 (38 → 29) |
| Zoom in and out | 58 → 59 | 33 → 33 | 8 → 4 | 9.3 → 7.6 (38 → 34) |

### Worked out from these

- Late pictures (more than 25 ms after the one before) in a minute of moving, turning and zooming the map at turn 150, by rounds: before 127, 129, 130; now 13, 27, 27.
- Image points per screen point in these scenes with automatic graphics: before 1.50 (0.88–1.88); now 1.38 (1.00–1.63).
- Online, from opening the page until back in the game: 2,416 → 1,743 ms. (The click alone takes longer now, because the page can be clicked a second earlier, while the game's worker is still starting.)
- Autosave, from the turn until packed, turns 5, 150 and 400: 50 → 63; 170 → 180; 325 → 338 ms; before in one piece, now in the background.
- A whole turn outside the browser, first 60 turns of a new game, three rounds: after speed pass 3 203, 201, 201 ms; this morning 229, 229, 229; now 175, 175, 176.
- Memory after eight turns from turn 150 and a clean-up: the game's worker 59 → 61 MB, the page 779 → 738 MB.
