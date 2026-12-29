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

**Recorded, page's part:** map drawing 13–76 ms of the wait (a town model being built near the camera 15–190 ms after selecting; `setFog` 13–20 and `knownField` 12–18 after orders that change nothing in the fog; `setMarkers` 8–13; wildlife `setTowns` 7–8; roads and trade traffic 17–37 at turn 400), React 3–6, layout 1–6. After build, recruit, religion and wonder orders the page is drawn again about 38 times over 0.6 s (the wax-seal effect).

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
