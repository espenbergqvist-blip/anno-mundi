# Speed search 4: the ledger

Every source file of the game (337, seven of them written in this pass), who read it, and what came of it. Finding numbers (R1–R126) are those of [findings-readers.md](findings-readers.md); the final list in [../SPEED_SEARCH_4.md](../SPEED_SEARCH_4.md) says what became of each.

Files that hold only pictures, shapes or lists are judged as a group and say so.

## Areas

| Area | Files read | Findings | In a sentence |
|---|---|---|---|
| 1a turn rules | 19 | 6 | In the headless recordings the end-of-turn rules take about 110-145 ms on an ordinary turn and 250-290 ms on a New Year turn; the New Year extra is mostly the character-trait check (47 ms at turn 150, 37 at turn 400) and family life, which walks through everyone who ever lived and so grows with the campaign. On every turn the standing costs here are copying and re-sorting the list of all people after each battle, dea |
| 1b faith wonders agents | 20 | 9 | Worked out from the lead's Node recordings, the faith, wonder, agent and diplomacy rules take roughly 60 to 110 ms of a late computer turn of about 600 to 700 ms, on top of the copying of the people register they share with battles and stories. No single rule here is badly slow. The waste is repetition: whole registers (1,516 towns, 16,911 people at turn 400) are copied or walked again after one small change, and the |
| 2 armies and routes | 22 | 9 | Nearly all route-search time goes on routes that do not exist. In the saved games, 88% (turn 150) and 98% (turn 400) of the squares looked at, for each army's first try of the turn, belong to searches that find nothing. Both kinds of failure can be proven in advance with a small exact check. The rest of the area is mostly in good order, except a few lookups rebuilt after every order, sight (never timed with the defau |
| 3 computer realms | 16 | 9 | Planning by the computer realms takes about 65% of the rules' time at turn 150 and 55% at turn 400 (recorded). Almost all of it is four things: the armies' route search (228 / 116 ms), copying whole lists of towns, armies, agents or people for every single order, remembered tables made again after each small change, and battles that are really needed. The deciding itself (budgets, rankings, religion, rulings, wonders |
| 4 worker answers | 20 | 8 | Apart from the adviser (your finding 1), every single worker answer is small, about 1 to 9 ms. The wait comes from three things: the page asks 10 to 11 questions one after another, and the open town or army window is near the end of that queue; the page then rebuilds map parts from answers that are usually the same as last time; and the save is packed on the same worker (about 165 ms at turn 150, 292-337 ms at turn 4 |
| 5 page logic | 18 | 9 | App.tsx itself is cheap: its own code and React cost about 4-10 ms per order in the recordings. What costs is what it asks for and in what order. Every order and every new turn sends 10-13 separate questions to the single game worker, the open window's own answer stands seventh in that line behind the adviser, and four full-map repaints run even when nothing on the map changed. It also adds waits that no work needs:  |
| 6 windows | 32 | 4 | The windows themselves are quick. At turn 400 most show in 15-35 ms and drawing them takes only a few milliseconds of page work. The part of that time that can be won is mostly one lost picture (about 15 ms) while a window waits for an answer the worker computes in under 1 ms. The family window is slow because of the worker (lead finding 2). The clearest waste in newer code is the wonder cards, whose pictures are dra |
| 7 map each frame | 22 | 11 | When the map stands still, its own code takes only 0.75 ms (middle zoom) to 2.6 ms (near) per picture on the M4. It still draws the whole world 60 times a second, and that keeps 41-48% of a processor core busy (measured) while almost nothing changes. When the map moves or armies walk, the largest removable parts are positions of still things worked out again (17-37% of the map's page work), shadows of still things re |
| 8 map building | 31 | 17 | Most of this area's time goes into building towns on the page itself: 508 of 1,431 ms of work in four seconds of moving the map near the ground, and 104 to 191 ms after selecting an own town. After that comes work done again although nothing changed: heights nobody reads, armies, roads, trade traffic and town moods. The lazy building of towns, the shared trees, borders per realm and roads drawn in pieces are sound. W |
| 9 2D map | 14 | 8 | The 2D map is well built for sliding the camera: only one group moves, and ground pieces are painted once. But it draws the whole screen about 60 times a second even when nothing has changed, and it lays out every town, name, army and ground piece again for any small change, even the mouse crossing one square. On the owner's M4 (which uses the 3D map) this hardly shows. On computers without a graphics chip, and on Gi |
| 10 opening | 22 | 7 | Opening takes about 1.5 s on later visits. Most of it is the 3D map being built (another helper's area), but about 165-180 ms is the page waiting for the game worker before it starts the map, and it does not need to wait. Another 50-120 ms goes on fetching files one after another, checking data the build already checked, and probably unpacking map files on the page. The rest of the area is sound: compiling the 6 MB s |
| 11 saves and long games | 14 | 10 | A long campaign slows down mainly because of the dead: 14,240 of 16,911 people at turn 400 (84%), about 5.9 of 7.0 MB of people. They are copied after battles and story choices, listed again for every 'who serves this realm' question, walked many times each New Year, and fingerprinted and packed in every save. The rest of the state levels off after about turn 200 (towns 1.5 MB, armies 0.3 MB). Saving and loading are  |
| 12 online and sound | 21 | 10 | Online, the wait after the last player's click is almost all the turn itself, worked out on every laptop at the same time; nobody waits for anyone else's answer or fingerprint match. Avoidable waste sits around it: the host fingerprints the game before showing the new turn (43-174 ms), every order of another player redraws your whole screen, and a returning player always gets the whole game even if nothing changed. S |
| 13 tests and publishing | 28 | 9 | Every publication waits for the slower half of the browser tests. In the last 15 runs of the publishing workflow (GitHub's records), the middle value from the start until live or failed was about 21 minutes (14 to 36). The browser halves took 1,162 s and 807 s (middle values), the unit-test machine 509 s in all, and publishing itself 7 s. The tests are divided by number, not length. All 73 browser tests outside the 3 |

## packages/ai (14 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `src/budget.ts` | 3 computer realms | – | Nothing found: a counter. |
| `src/courtAi.ts` | 3 computer realms | R10, R11, R20, R25, R27, R28 | Findings: agents' and court's tables made again; whole-list copies. |
| `src/diplomacyAi.ts` | 3 computer realms | – | Small ones only (15-17 ms in all), see lookedAt: attitude. |
| `src/economyAi.ts` | 3 computer realms | – | No finding of its own (11-13 ms a turn). See lookedAt: building options use up the shared work limit. |
| `src/faithAi.ts` | 3 computer realms | R10, R28 | Planning is about 1% of a turn; the cost is in applying the orders (finding: religion and wonders worked out for the whole world). |
| `src/fleetAi.ts` | 3 computer realms | R23, R31 | Finding: fleets look at every town in the world and search the sea the old way. |
| `src/index.ts` | 3 computer realms | – | Nothing found: list of exports. |
| `src/militaryAi.ts` | 3 computer realms | R16, R22, R25, R26, R27, R33, R98 | Findings: route search asks the same square up to eight times; the whole way searched again for the plan; whole-list copies; routes in advance. Target ranking (554 lines on) and forming armies are cheap. |
| `src/monumentAi.ts` | 3 computer realms | – | Nothing found: about 0.1% of a turn; only realms at peace with a surplus look at anything. |
| `src/playTurn.ts` | 3 computer realms | R27, R33, R42 | Findings: one shared working copy; what each planner needs from earlier realms (routes in advance). |
| `src/policyAi.ts` | 3 computer realms | – | Nothing found: runs once per turn for human realms only, for towns with a policy. It does the same work per town as economyAi without the work limit. |
| `src/priorities.ts` | 3 computer realms | – | Nothing found: fixed lists of at most 12 entries. |
| `src/rulingsAi.ts` | 3 computer realms | – | Nothing found: 0.2% of a turn, weighed once in four turns. |
| `src/settings.ts` | 3 computer realms | – | Nothing found: read once when the game starts. |

## packages/app (52 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `index.html` | 10 opening | R92 | Finding: Files fetched one after another (no early requests for the worker, the 3D map or the land files; only 2D-library parts are preloaded) |
| `src/achievements.ts` | 4 worker answers | – | nothing found: inside the 12-18 ms of work around the turn, no part of its own seen |
| `src/advisor.ts` | 4 worker answers | R39 | pickCounsellor (149) is the lead's finding 1; advisorFacts (254-262) runs its own 'can this town build' pass, in the pile of small repeats |
| `src/App.tsx` | 5 page logic, 9 2D map, 10 opening, 11 saves and long games, 12 online and sound | R17, R34, R35, R36, R40, R42, R43, R44, R45, R46, R47, R48, R49, R51, R52, R53, R54, R64, R69, R84, R86, R87, R90, R91, R92, R93, R96, R97, R100, R103, R104, R108, R109, R111, R112, R116, R117, R119 | Read in full (4,809 lines). Findings 1-6 and 8; the rest is under lookedAt. / Finding 2 (showPlan clears the route on every square the mouse crosses), finding 4 (fog sent on after every order), finding 5 (faith and political colours sent again) / Findings: Files fetched one after another (1057-1076); Continue held 1.5 s (4071). … |
| `src/audioDirector.ts` | 5 page logic, 12 online and sound | – | Nothing worth doing. The twice-a-second listener scans all 1,516 towns twice, but the recording shows about 2 ms of page work in 4 seconds. / Nothing found worth doing: listenerFor and regionNear go through every town twice a second; about 1.3 ms of sound work on the page in 4 s (recorded). |
| `src/background.ts` | new in this pass; page and worker reviewer | – | Runs work in bites between the page's questions; the reviewer's find (saves could wait behind quick End turns) is mended |
| `src/battlePage.ts` | 4 worker answers | – | nothing found |
| `src/causeway.ts` | 5 page logic | – | Nothing found: a few tiles; the worker keeps its answer (causewayCache, worker.ts:530). |
| `src/chronicle.ts` | 4 worker answers, 11 saves and long games | R107 | nothing found: the window's answer is about 0.3-0.4 ms / Nothing worth doing: one pass over the turn's events per turn, plus eraOf and goalProgress twice per human realm. Entries are tiny; chronicleView asked 4-16 ms in the test games. |
| `src/cinematics.ts` | 5 page logic | – | Nothing found: up to 6 short passes over the turn's events, once a turn. |
| `src/colors.ts` | 4 worker answers | – | nothing found: the colour-blind table is made once |
| `src/colourVision.ts` | 5 page logic | – | Nothing found: used to choose the colour-blind patterns, never in a click or a turn. |
| `src/court.ts` | 4 worker answers | – | nothing found |
| `src/credits.ts` | 5 page logic | – | Nothing found: fixed lists; rollSections is rebuilt per redraw only while the credits roll is open. |
| `src/encyclopedia.ts` | 5 page logic | – | Nothing worth doing. Built once and kept; some lookups by id use find, but the first opening is 24-28 ms against 20-26 ms later (timed). |
| `src/errorReport.ts` | 5 page logic | – | Nothing found: listeners only wake on errors. |
| `src/faithCards.ts` | 5 page logic | – | Nothing found: turns a button into an order. |
| `src/focus.ts` | 5 page logic | – | Nothing worth doing. The watcher runs one whole-page query after each change of the page: 0.3-0.6 ms when a window closes, 1.7-4.3 ms when one opens (recorded; mostly the browser laying out the window it must focus). |
| `src/global.css` | 5 page logic | R97 | Nothing found: 74 lines of fonts and layout. The rally flag's will-change lives for 1.6 s only. |
| `src/globals.d.ts` | 5 page logic | – | Nothing found: one type line. |
| `src/hall.ts` | 11 saves and long games | – | Nothing found: runs once when a game is placed in the Hall. |
| `src/idle.ts` | 4 worker answers | R39 | isIdle (16) is one of the three 'can this town build' passes, in the pile of small repeats |
| `src/index.ts` | 5 page logic | – | Nothing found: one type export. |
| `src/keyboard.ts` | 5 page logic | – | Nothing found: runs only on a key press. |
| `src/keymap.ts` | 5 page logic | – | Nothing found: a loop over 34 actions per key press; labels are remembered by useMemo in App. |
| `src/main.tsx` | 5 page logic, 10 opening | R48, R91, R92, R95 | Finding 'The opening waits for the game worker before it starts on the map' (lines 39-62). / Findings: Page waits for the worker; Files fetched one after another; After an update the old version starts first |
| `src/mapData.ts` | 10 opening | R92, R94 | Findings: Map files unpacked on the page; Files fetched one after another. Snow tiers 11-14 ms (see lookedAt) |
| `src/military.ts` | 4 worker answers | – | nothing new: placeName scans all towns per battle and reports are built for every battle in the world, twice a turn; inside the 3-9 ms of page logic (lead's 11) |
| `src/multiplayer.ts` | 12 online and sound | – | Nothing of its own. The players() and turn() questions cost 1-5 ms each when the worker is free, more when it is busy (lookedAt). |
| `src/net/link.ts` | 12 online and sound | R111 | Part of 'Lost connections are noticed late and retried late': no keep-alive message and no time limit on connecting. Base64 sending adds a third to a sent game (lookedAt). |
| `src/net/session.ts` | 11 saves and long games, 12 online and sound | R40, R50, R105, R108, R109, R110, R111, R112, R113, R114, R126 | Finding: 'Online: the host's new turn waits for the fingerprint'. / Findings: 'Other players' orders redraw your whole screen', 'The host checks the game before showing the new turn', 'A returning player always gets the whole game', 'Lost connections are noticed late and retried late', 'A guest's own order travels to the host an… |
| `src/prosperity.ts` | 4 worker answers | – | nothing found |
| `src/pwa.ts` | 10 opening | R95 | Finding: After an update the old version starts first (useStoredUpdate, line 46) |
| `src/saveBytes.ts` | new in this pass; page and worker reviewer | – | Packs saves in pieces; the browser's own packer would be quicker: G3, no. 14 on the list |
| `src/saves.ts` | 11 saves and long games | R104 | Finding: 'Every save file is read in full just to show its name'. putAutosave rewrites four older saves each turn (lead no. 8, agreed; numbers in lookedAt). |
| `src/settings.ts` | 5 page logic | – | Nothing found: one read of localStorage at start, one write per change. |
| `src/staticData.ts` | 10 opening | R93 | Finding: Data checked twice and carrying unread source notes. buildGameWorld and the lookup maps are built once per thread |
| `src/trails.ts` | 4 worker answers | – | nothing found |
| `src/turnsAlong.ts` | 4 worker answers | – | nothing found |
| `src/tutorial.ts` | 5 page logic | – | Nothing found: 11 steps, used only in the tutorial. |
| `src/worker.ts` | 4 worker answers, 10 opening, 11 saves and long games, 12 online and sound | R15, R17, R34, R35, R36, R37, R38, R39, R40, R41, R42, R44, R45, R47, R54, R85, R91, R100, R102, R105, R108, R109, R110, R113 | Findings: Who knows whom after every town order; The open window waits behind ten questions; The map is told everything again; Packing the save blocks the worker; Pile of small repeats; Online fingerprint made twice; Orders of the whole session stay in memory / World built at start and the map added in init (1879), as speed pass… |
| `src/workerAmbitions.ts` | 4 worker answers | – | nothing felt: the whole window costs about 0.3 ms at turn 400 (lines 135-139 measure every step although the comment says only the current one) |
| `src/workerContacts.ts` | new in this pass; page and worker reviewer | R15 | Keeps the list of known realms until something it depends on changes |
| `src/workerCourt.ts` | 4 worker answers | R11, R17, R37, R39, R45, R107 | agentOptions (500) triggers the temple look-up finding; candidates (207) and nearestTown (461) are in the pile of small repeats; characterView (84) is the lead's adviser and family findings |
| `src/workerDiplomacy.ts` | 4 worker answers | – | nothing felt: relations cost 3.4 ms at turn 400; dealOptions 154-165 scans all people twice |
| `src/workerFaith.ts` | 4 worker answers | – | nothing felt: 4.2 ms in the worker when the religion window opens at turn 400 |
| `src/workerFleets.ts` | 4 worker answers, gap round | R17, G2 | watersOf costs 16 ms once per session; a loaded fleet asked the same squares of water many times (built) |
| `src/workerMonuments.ts` | 4 worker answers | – | nothing felt: 3.3 ms when the wonders window opens at turn 400 |
| `src/workerRulings.ts` | 4 worker answers | – | nothing felt: part of the 2-5 ms stories answer |
| `src/workerVis.ts` | 4 worker answers | R39 | Sight is remembered once per state, but fog.ts updateIntel works it out separately first; in the pile of small repeats |
| `sw/sw.js` | 10 opening | R94 | Finding: Map files unpacked on the page (this file could store them unpacked). Otherwise sound: hashed files are not fetched again |
| `vite.config.ts` | 10 opening, 13 tests and publishing | R92, R93 | Findings: Files fetched one after another; Data checked twice and carrying unread source notes; First visit heavier than needed. pageWithoutLanes() works: the built page has seaLanes null / Nothing found: the build takes about 2 s of a 3 to 5 s step |

## packages/audio (8 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `src/ambience.ts` | 12 online and sound | R116 | Part of 'Big sound files are fetched for sounds too quiet to hear' (the 1% threshold in put, line 99). |
| `src/engine.ts` | 12 online and sound | R115, R116, R117 | Findings: 'Heard sounds are kept in memory for good', 'Big sound files are fetched for sounds too quiet to hear', 'Sound works on when nobody can hear it'. |
| `src/index.ts` | 12 online and sound | – | Nothing found. |
| `src/instruments.ts` | 12 online and sound | – | Nothing found worth doing. Notes are made in a worker and kept, at most 5-19 MB per musical region (counted). |
| `src/music.ts` | 12 online and sound | – | Notes are made for layers that are silent in peace (lookedAt; done in a worker, not felt). |
| `src/noteWorker.ts` | 12 online and sound | – | Nothing found. |
| `src/sfx.ts` | 12 online and sound | – | Interface sounds are fetched only when first played (lookedAt). |
| `src/synth.ts` | 12 online and sound | – | Nothing found worth doing. Notes are made in a worker and kept, at most 5-19 MB per musical region (counted). |

## packages/relay (3 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `src/cloudflare.ts` | 12 online and sound | R111 | Nothing found by itself. It would carry the automatic answer to a keep-alive message. |
| `src/local.ts` | 12 online and sound | – | Nothing found (development and tests only). |
| `src/room.ts` | 12 online and sound | – | Nothing found worth doing: each message is unpacked and packed again, small except for a sent game (lookedAt). |

## packages/render (12 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `src/camera.ts` | 9 2D map | – | Nothing found: small sums only; visibleChunks loops over 23 columns |
| `src/chartLayer.ts` | 9 2D map | R83, R86, R88 | Finding 4 (the softened field is made again after every order), finding 6 (the drawing sheet is always made at the start), and part of the drawing cost in finding 1 (a whole-world shader quad on top of everything) |
| `src/chunkPainter.ts` | 9 2D map | – | Painting is done on the page, one piece per picture, and is acceptable. The far level is painted twice at the start (finding 6). Moving the painting to a worker is in lookedAt |
| `src/index.ts` | 9 2D map | – | Nothing found: exports only |
| `src/mapView.ts` | 9 2D map | R83, R84, R85, R86, R87, R88, R89, R90, R119 | Findings 1, 2, 3, 5, 6, 7 and 8 (constant drawing, full layout for small changes, walks that never end, political repaint, start-up work, Pixi's pointer search, sharpness) |
| `src/minimap.ts` | 7 map each frame, 9 2D map | R84, R86, R88 | Nothing found: about 4 ms per 4 s (measured), 4 times a second / Finding 2 (the minimap is repainted in up to three full layers for changes that do not move the camera), finding 4 (paintUnknown), finding 6 (its base repaints all 184 ground pieces) |
| `src/palette.ts` | 9 2D map | – | Nothing found: colour tables and a cheap hash |
| `src/patterns.ts` | 9 2D map | – | Nothing found: only used in colour-blind mode; its cost is in finding 5 |
| `src/same.ts` | new in this pass; maps and tools reviewer | R48 | Compares answers, so that the map is told only what is new |
| `src/snow.ts` | 9 2D map | R87 | Finding 5 (paintPoliticalChunk). Snow pieces are remembered per snow level; the minimap's snow is painted again each season (lookedAt) |
| `src/types.ts` | 9 2D map | – | Nothing found: types only |
| `src/uncharted.ts` | 9 2D map | R86, R88 | Finding 4 (knownField, measured 12-18 ms; its column pass jumps through memory). beastGrid runs with it. The picture code itself is fine |

## packages/render3d (60 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `src/agentFigures.ts` | 7 map each frame, 8 map building | – | Town models, armies and agents are part of 'Positions of still things'. No per-picture work of their own beyond that / nothing found: agents share one set of shapes |
| `src/armies.ts` | 7 map each frame, 8 map building | R71, R82 | Town models, armies and agents are part of 'Positions of still things'. No per-picture work of their own beyond that / Armies rebuilt though they look the same |
| `src/atmosphere.ts` | 7 map each frame | – | Nothing found: a few numbers per picture |
| `src/borders.ts` | 7 map each frame, 8 map building | R61, R80 | Finding 'Roads, borders and smoke drawn twice' / All borders rebuilt for one town |
| `src/clouds.ts` | 7 map each frame | R62 | Part of 'Empty lists and invisible clouds' (:59-61 reads the noise picture 4 times per pixel before it gives up) |
| `src/forests.ts` | 7 map each frame, 8 map building | – | Town models, armies and agents are part of 'Positions of still things'. No per-picture work of their own beyond that / Shapes left behind on the graphics chip (woods dropped by a river change); building per block is otherwise fine |
| `src/geometry.ts` | 8 map building | R70, R81 | Same churches and ships made from scratch (part() copies every shape and makes five arrays per piece) |
| `src/groundTextures.ts` | 8 map building | – | nothing found: 16 photographs (about 2.3 MB) loaded once, after the map shows |
| `src/heights.ts` | 8 map building | R66 | Heights nobody reads |
| `src/index.ts` | 8 map building | – | nothing found: one line |
| `src/landform.ts` | 8 map building | – | Heights nobody reads (landHeight is the cost); the function itself is fine |
| `src/landmarkKits.ts` | 8 map building | – | Same churches and ships made from scratch |
| `src/landmarks.ts` | 8 map building | – | Same churches and ships made from scratch (each build() makes all pieces again); nothing is made while opening the page |
| `src/mapView3d.ts` | 7 map each frame, 8 map building | R35, R44, R55, R56, R57, R58, R60, R61, R62, R63, R64, R65, R67, R68, R69, R71, R72, R73, R74, R76, R77, R78, R79, R80, R81, R82, R97 | Read in full. Findings 1-11 all touch it: frame :1457-1581, placeAll :1002-1167, layoutLabels :1225-1325, manageChunks :857-935, updateCamera :528-601, setPathPreview :2035-2045, pathMesh :2428-2479 / Several separate time limits per picture; Town list redone; Moods and camps; Route preview; Shapes left behind; Armies on the tit… |
| `src/marching.ts` | 7 map each frame | – | Causes the full re-placing while anyone walks (lookedAt). Dust puffs exist only while marching, nothing else found |
| `src/merchants.ts` | 7 map each frame, 8 map building | R59, R62, R74, R75 | Findings 'Travellers' ground height' and 'Empty lists' (:173-262, :254, :258) / Buffers sent when nothing is shown; Trade traffic worked out again |
| `src/monuments/index.ts` | 8 map building | R70 | Same churches and ships made from scratch (monumentParts builds everything at each town build) |
| `src/monuments/kit.ts` | 8 map building | – | Same churches and ships made from scratch (cutting, ageing and scaffolding redone each time) |
| `src/monuments/modelsAmericas.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsCentralAsia.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsEastAsia1.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsEastAsia2.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsEurope1.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsEurope2.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsMiddleEast.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsNorthAfrica.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsOceania.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsSouthAsia.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsSoutheastAsia.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/modelsSubSaharanAfrica.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/monuments/sample.ts` | lead (as a group) | – | Wonder models (shapes only). Judged as a group: nothing runs until a wonder comes into view; each model is made once per town in 1–20 ms by the shared kit. See R67, R69, R70. |
| `src/pen.ts` | 8 map building | – | nothing found: already writes straight into growing arrays, the cheap way |
| `src/post.ts` | 7 map each frame | R63 | Part of 'Final picture smoothed twice' (:140-145 its own 4x smoothed target, :199-230 render). Occlusion only below distance 75 and blur only below 22 are already limited |
| `src/relief.ts` | 8 map building | R66 | Nothing new: two more boxBlur calls, part of the lead's known blur finding (makeReliefTexture 69 to 73 ms at opening, recorded) |
| `src/riverNetwork.ts` | 8 map building | – | buildRivers 31 ms and stampRivers 62 ms per carve (recorded); covered by the lead's finding of carving twice |
| `src/rivers.ts` | 7 map each frame, 8 map building | – | Town models, armies and agents are part of 'Positions of still things'. No per-picture work of their own beyond that / nothing found: river strips are made once per map block and kept |
| `src/roads.ts` | 7 map each frame, 8 map building | R60, R61, R73, R74 | Findings 'Roads, borders and smoke drawn twice' (:476-504) and 'Travellers' routes rebuilt for ever' (:194-232, :374-406) / All roads redrawn for one; Trade traffic worked out again |
| `src/seasons.ts` | 7 map each frame | – | Nothing found: numbers change only during a season blend |
| `src/sharpness.ts` | the lead, while measuring | G4, G6 | Written in this pass: automatic graphics rested at a sharpness where the graphics chip left out pictures; built. At 30 pictures a second (energy saver) it still goes down for nothing: no. 24 |
| `src/settlements.ts` | 7 map each frame, 8 map building | R67, R69, R70, R81, R82 | Town models, armies and agents are part of 'Positions of still things'. No per-picture work of their own beyond that / Towns built on the page; Whole town rebuilt for a small change; Same churches and ships made from scratch; Town memory |
| `src/ships.ts` | 8 map building | – | Same churches and ships made from scratch |
| `src/shore.ts` | 8 map building | – | Refilled whole (15 ms at t150) when a river moves; belongs to the lead's river finding |
| `src/siegeCamp.ts` | 8 map building | R77 | Moods and siege camps built for the whole world |
| `src/sky.ts` | 7 map each frame | – | Nothing found: one cheap dome |
| `src/smoke.ts` | 7 map each frame | – | Part of 'Roads, borders and smoke drawn twice': two whole-world copies, drawn even where smokeShow is 0 |
| `src/soldiers.ts` | 8 map building | R71 | Armies rebuilt though they look the same (figure store emptied whole at 600; bounding spheres nobody uses) |
| `src/standing.ts` | 8 map building | – | nothing found: a few dozen shore checks per army or agent |
| `src/terrain.ts` | 7 map each frame | R97 | No finding of its own. Near ground is 34,816 triangles per piece, 9 pieces at middle and 23 near (worked out); see lookedAt |
| `src/townBuild.ts` | 8 map building | – | Part of Towns built on the page (houses, fields); no separate waste found |
| `src/townMood.ts` | 7 map each frame | – | Part of 'Memory not given back': removed dressings are not disposed (mapView3d.ts :1854, :1871) |
| `src/townPlan.ts` | 8 map building | – | nothing found: the plan is small beside the drawing (up to about 290 houses) |
| `src/townSigns.ts` | 7 map each frame | R64 | Part of 'Memory not given back': :100-139 makes new shapes and materials on every setMarkers and frees only the InstancedMesh. Its per-picture place() already skips unchanged signs |
| `src/townSurfaces.ts` | 8 map building | – | nothing found: photographs load once, after the map shows, never on Low |
| `src/trade.ts` | 7 map each frame, gap round | G1 | With the trade view on, every route was made anew at each step of the zoom (up to 0.77 s in one picture); built |
| `src/treeImpostors.ts` | 7 map each frame, 8 map building | – | Town models, armies and agents are part of 'Positions of still things'. No per-picture work of their own beyond that / nothing found: one card and one material for all trees |
| `src/wakes.ts` | 7 map each frame | R62, R75 | Part of 'Empty lists': :190-195 sends the full list each picture even when there are no wakes |
| `src/water.ts` | 7 map each frame | R66, R97 | Nothing found on the page side. Water is one of the few things that really moves on a still map. Its cost on the graphics chip was not measured separately |
| `src/wayfarers.ts` | 7 map each frame | – | Part of 'Travellers' routes rebuilt for ever' (rebuildWays) and of 'Positions' (its groups) |
| `src/weatherFx.ts` | 7 map each frame | – | Nothing found worth a change: a few numbers per picture |
| `src/wildlife.ts` | 7 map each frame | R62, R75, R76 | Part of 'Empty lists': :523-533 sends herds, birds and boats even when none are shown |

## packages/sim (77 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `src/agents/agents.ts` | 1b faith wonders agents | R3, R7, R10, R11, R12, R14, R27, R28, R37 | 'Agents' orders copy whole registers' (575-739), 'Who serves where is listed again' (targetOf, 401), recruitCap (325-328) in the place-of-worship finding, assassination (725) in the people-register finding |
| `src/agents/clerics.ts` | 1b faith wonders agents | R11, R28, R37 | 'The town window searches the building list hundreds of times for a place of worship' (worshipLevel, 23-33) |
| `src/agents/clericTasks.ts` | 1b faith wonders agents | R14 | Part of 'Agents' orders copy whole registers' (skill gain copies all agents, 80-83 and 110) |
| `src/battle/preview.ts` | 2 armies and routes | – | Nothing found: real fights only for close calls, capped by a budget. |
| `src/battle/resolver.ts` | 2 armies and routes | – | Nothing worth listing: 11-13 ms a turn for all battles and previews; it rebuilds lists each round, but gains would be a few ms. |
| `src/calendar.ts` | 1a turn rules | – | Nothing found: small sums and tables |
| `src/characters/conditions.ts` | 1a turn rules | – | Nothing found: conditions are parsed once, evaluating them is about 2 ms per New Year |
| `src/characters/life.ts` | 1a turn rules, 11 saves and long games | R1, R2, R99, R107 | Finding: 'Family life walks through everyone who ever lived, about eleven times each New Year' / Findings: 'Every battle copies the list of everyone who ever lived' and 'New Year goes through the dead again and again'. |
| `src/characters/posts.ts` | 1a turn rules, 11 saves and long games | R1, R3, R7, R10, R20, R27, R29, R98 | Finding: 'Every battle and many small events copy the list of everyone who ever lived' (setCharacter 426-430). raiseGuard (about 202) copies all towns per royal in a new game: see lookedAt. / Findings: 'Every battle copies the list of everyone who ever lived' and 'New Year goes through the dead again and again'. |
| `src/characters/rules.ts` | 1a turn rules, 10 opening | – | Nothing found: number tables and types / Nothing found: plain look-ups, run once at start |
| `src/characters/state.ts` | 1a turn rules | – | Nothing found: number tables and types |
| `src/characters/traits.ts` | 1a turn rules | R1, R29 | Finding: 'Checking which character traits a person may gain' |
| `src/climate.ts` | 1a turn rules | – | Nothing found: small sums and tables |
| `src/commands.ts` | 2 armies and routes | R27 | The computer's own orders are shape-checked by Zod (6-9 ms a turn at most); in the 'each march copies' finding. |
| `src/culture.ts` | 1a turn rules | – | Nothing found: small sums and tables |
| `src/data/mapFormat.ts` | 10 opening | – | Nothing found: layers are views without copies; the region layer is one loop over 737,280 tiles |
| `src/data/schemas.ts` | 10 opening | R93 | Finding: Data checked twice. No defaults or transforms in the listed schemas, but strict objects come out in the schema's key order, which matters for a baked file |
| `src/difficulty.ts` | 1a turn rules | – | Nothing found: small sums and tables |
| `src/diplomacy/attitude.ts` | 1b faith wonders agents | – | lookedAt: strength() adds up both realms' forces on each call; 5 to 7 ms a turn in all |
| `src/diplomacy/deals.ts` | 1b faith wonders agents | R3, R7, R27 | Marriage copies the people register (547-554), in the first finding. clearPosts (606-615) is only 1 to 2 ms a turn. |
| `src/diplomacy/memory.ts` | 1b faith wonders agents | – | nothing worth doing: 64 to 66 memories in late saves |
| `src/diplomacy/reach.ts` | 1b faith wonders agents | R15, R38 | 'The list of known realms is made again after every order' (83-168). nearOf first use is in lookedAt. |
| `src/diplomacy/relations.ts` | 1b faith wonders agents | R8 | 'Rights of passage are asked tile by tile' (mayEnter, 151-169). withRelation copies are in lookedAt. |
| `src/diplomacy/upkeep.ts` | 1b faith wonders agents | – | nothing found: small steps per relation |
| `src/economy/eligibility.ts` | 1a turn rules | – | Nothing new at end of turn; its cost (buildOptions, checkBuild) comes from the computer realms' planning, another area |
| `src/economy/formulas.ts` | 1a turn rules | R4, R5, R6 | Findings: 'Town income works out every trade link from scratch', 'Small repeated work on town order', and the worship list in 'What a town's buildings add up to' |
| `src/economy/migration.ts` | 1a turn rules | – | Nothing found: new since speed pass 3, does not show in the recordings (under 1 ms) |
| `src/economy/rules.ts` | 1a turn rules, 10 opening | – | Nothing found: types and number tables / Nothing found: plain look-ups, run once at start |
| `src/economy/state.ts` | 1a turn rules | – | Nothing found: types and number tables |
| `src/economy/world.ts` | 1a turn rules, 10 opening | R5 | Nothing found per turn: built once at opening. Its list of land trade links feeds the trade-link finding (line 472) / Nothing to report alone: 51-55 ms in the worker, beside the page's work (see lookedAt) |
| `src/events.ts` | 1a turn rules | – | Nothing found: types only |
| `src/events/ambitions.ts` | 1a turn rules | – | Nothing found in the two saves; the Black Death years were not recorded (see lookedAt) |
| `src/events/crises.ts` | 1a turn rules | – | Nothing found in the two saves; the Black Death years were not recorded (see lookedAt) |
| `src/events/story.ts` | 1a turn rules, 11 saves and long games | R3, R7, R98 | Part of 'Every battle and many small events copy the list of everyone who ever lived' (line 164). The search for stories that can happen is cheap. / Findings: 'Every battle copies the list of everyone who ever lived' and 'New Year goes through the dead again and again'. |
| `src/events/world.ts` | 1a turn rules | – | Nothing found in the two saves; the Black Death years were not recorded (see lookedAt) |
| `src/factionEnd.ts` | 1a turn rules | – | Nothing found: goals are worked out for human realms only, under 1 ms in the recordings |
| `src/fog.ts` | 2 armies and routes | R39 | Sight is worked out twice after an order (about 1 ms); see lookedAt. |
| `src/hash.ts` | 11 saves and long games | R101 | Finding: 'The fingerprint spells out the dead again every turn'. canonicalJson and fnv1a64 are only used by tests. |
| `src/index.ts` | lead (as a group) | – | A list of exports, no work of its own: nothing found. |
| `src/indexes.ts` | 2 armies and routes, 11 saves and long games | R3, R4, R7, R10, R20, R22, R28, R30, R98 | merchantTiles has no patch; postsOf rebuilt whenever any army or town record changes (finding). / Findings: 'Every battle copies the list of everyone who ever lived' and 'New Year goes through the dead again and again'. |
| `src/knowledge.ts` | 2 armies and routes | R18 | learnFromSight looks at about 1.6 million squares every turn in games with starting maps (finding). |
| `src/military/armyCommands.ts` | 2 armies and routes, 3 computer realms | R8, R22, R26, R27, R30 | Each march copies the list of all armies twice (part of the 'each march copies' finding). / Followed from the planners (the called functions, not every line of these files); findings below. |
| `src/military/combat.ts` | 2 armies and routes | R6, R13, R24, R27, R32 | resolveSieges copies all 1,516 towns once or more per siege (small finding with fleetUpkeep). Battles otherwise fine; fights are capped. |
| `src/military/fleets.ts` | 2 armies and routes | R23, R24, R31 | findSeaPath still uses Map and Set, and most AI sea-search squares are failures; fleetUpkeep tests war before distance for every harbour. |
| `src/military/movement.ts` | 2 armies and routes, 3 computer realms | R21, R22, R25 | stepCoster and crossesRiver are part of the tighter loop. hostileZocLazy builds a set of every hostile army's square for each march (part of the 'each march copies' finding). / Followed from the planners (the called functions, not every line of these files); findings below. |
| `src/military/oceans.ts` | 2 armies and routes | – | Nothing found: table lookups, per-realm answer remembered per search. |
| `src/military/path.ts` | 2 armies and routes, 3 computer realms | R16, R21, R25, R33, R45 | Two findings: searches for routes that cannot exist; tighter inner loop. Failure memory is lost with every order. / Followed from the planners (the called functions, not every line of these files); findings below. |
| `src/military/pockets.ts` | new in this pass; rules reviewer | R16 | Closed pockets: a march without hope ends at once; checked against the full search in every test run |
| `src/military/riverCourses.ts` | 2 armies and routes | – | Nothing found: river map cached per course and year. |
| `src/military/state.ts` | 2 armies and routes | – | Nothing found: types only. |
| `src/military/trespass.ts` | 2 armies and routes | R8, R19 | Exact quick answer for stranded armies (deepens lead finding 5). |
| `src/military/war.ts` | 2 armies and routes | – | Nothing found: tiny. |
| `src/military/weather.ts` | 2 armies and routes | – | Nothing found: one pass over the armies per turn, not visible in the recordings (under 1.2 ms). |
| `src/monuments/monuments.ts` | 1b faith wonders agents | R13, R32 | 'Wonders and inventions are worked out for all towns every turn' (refreshMonuments, 420-447) |
| `src/monuments/rules.ts` | 1b faith wonders agents | – | nothing found: constants |
| `src/newGame.ts` | 1a turn rules | – | Nothing the owner would feel: see raiseGuard and starting garrisons in lookedAt |
| `src/policy.ts` | 1a turn rules | – | Nothing found: small sums and tables |
| `src/religion/faith.ts` | 1b faith wonders agents | R3, R9, R10, R32 | 'After every faith decision the whole world's religious order is worked out again' (refreshFaith, 465-528). Also the 'monasteries' rite, in lookedAt. |
| `src/religion/faithRules.ts` | 1b faith wonders agents | – | nothing found: constants read once into the rules |
| `src/religion/faithState.ts` | 1b faith wonders agents | – | nothing found: shapes and small readers |
| `src/religion/holyWar.ts` | 1b faith wonders agents | R3 | nothing worth doing: 0 holy wars in the saves of turns 5 and 150, 1 at turn 400; its whole-register copies (273, 300, 353, 687, 825, 893, 1027) run rarely |
| `src/religion/realmReligion.ts` | 1b faith wonders agents | – | nothing found: small lookups |
| `src/religion/religion.ts` | 1b faith wonders agents | R12 | 'The yearly change of faith asks each neighbour's main faith again and again' (140-216) |
| `src/religion/rulings.ts` | 1b faith wonders agents | R9, R32 | Part of the refreshFaith finding (applyFaithRuling, 972). yearlyRulings itself is small. |
| `src/religion/state.ts` | 1b faith wonders agents | – | nothing found: shapes only |
| `src/replay.ts` | 11 saves and long games | – | Nothing found: 26 lines, not used by the game itself. It replays from a starting state, which a save does not contain, so a save's order log cannot be replayed on its own. |
| `src/rng.ts` | 2 armies and routes | – | Nothing found: 3-4 ms a turn in all. |
| `src/save.ts` | 11 saves and long games | R41, R102, R106, R110 | Findings: 'Every save carries 20 turns of everyone's orders' (orders checked twice on load, lines 1254-1265 and 1294) and 'Old saves are fingerprinted once per version step'. trimLedger, trimScars and the schemas: nothing more. |
| `src/seats.ts` | 2 armies and routes | – | Nothing found: only multiplayer orders. |
| `src/state.ts` | 11 saves and long games | R107 | Only the shape of the state. sackMemory is written and never read by any rule (24 KB at turn 400, 388 of 451 entries expired). The characters record is what grows; see findings 1, 2 and 10. |
| `src/tech/tech.ts` | 1a turn rules | R13 | Nothing above the threshold of its own: 14-20 ms per New Year, most of it asking who is in contact with whom (diplomacy area). See lookedAt. |
| `src/testing/fixtures.ts` | lead (as a group) | – | Used by tests only: nothing found. |
| `src/turn.ts` | 1a turn rules | R1, R3, R4, R5, R6, R13, R18, R22, R26, R30, R42, R98 | Findings: 'Every battle and many small events copy the list of everyone who ever lived' (line 942), 'What a town's buildings add up to is forgotten every turn' (line 438), 'Small repeated work on town order' (455, 935, 961). Rest of the turn loop: nothing above the threshold. |
| `src/util/sortedIds.ts` | 2 armies and routes | R101 | Nothing new in the file. sortedIds costs 11-16 ms a turn, spread over callers that list all keys again. |
| `src/util/steps.ts` | new in this pass; rules reviewer | R42 | Places where long work may pause |
| `src/util/verify.ts` | 2 armies and routes | R123 | Nothing found: checks are off in the game. |
| `src/victory.ts` | 1a turn rules | – | Nothing found: goals are worked out for human realms only, under 1 ms in the recordings |

## packages/ui (111 files)

| File | Read by | Findings | Result |
|---|---|---|---|
| `src/Achievements.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/Advisor.tsx` | 6 windows | – | Nothing found: small cards, animations end by themselves, at most 4 items drawn |
| `src/Ambitions.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/AttackAlert.tsx` | 6 windows | – | Nothing found: small cards, animations end by themselves, at most 4 items drawn |
| `src/BuildingIcon.tsx` | 6 windows | – | Nothing found: remembered plain strings |
| `src/Chronicle.tsx` | 6 windows, 11 saves and long games | – | The whole book is written and drawn at once and grows all campaign; it was timed empty; see lookedAt / Nothing found: the ledger shows 200 lines at a time; the Chronicle draws all chapters, at most about 500 short paragraphs. |
| `src/Court.tsx` | 6 windows | – | Nothing new here: the wait is the worker's (lead finding 2). Family window is 290 page parts |
| `src/CreditsRoll.tsx` | 6 windows | – | Nothing found: the credits roll moves the page each picture only while it is open |
| `src/Dialogs.tsx` | 6 windows, 11 saves and long games | – | Nothing found: the credits roll moves the page each picture only while it is open / Nothing found: the ledger shows 200 lines at a time; the Chronicle draws all chapters, at most about 500 short paragraphs. |
| `src/Diplomacy.tsx` | 6 windows | – | Part of 'Windows wait one picture too long' (three questions one after another). The list is drawn whole, 595 page parts in all: acceptable |
| `src/EconomyTabs.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/Encyclopedia.tsx` | 6 windows | – | Nothing worth a finding: 2,838 page parts, yet opens in 20-28 ms; see lookedAt |
| `src/EndScreen.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/FrontDoor.tsx` | 6 windows | R46 | Nothing found: the credits roll moves the page each picture only while it is open |
| `src/Hall.tsx` | 6 windows | – | Drawing fine. The list reads every stored Chronicle page and throws it away (app/src/saves.ts:60); see lookedAt |
| `src/Keys.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/Ledger.tsx` | 6 windows, 11 saves and long games | – | Nothing found in the code (200 lines shown at a time), but it was timed empty; see lookedAt / Nothing found: the ledger shows 200 lines at a time; the Chronicle draws all chapters, at most about 500 short paragraphs. |
| `src/Legend.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/Military.tsx` | 6 windows | – | Nothing found |
| `src/Multiplayer.tsx` | 6 windows, 12 online and sound | R49 | The clock redraws the whole app twice a second when there is a time limit (useCountdown); see lookedAt / Nothing found worth doing. The countdown (useCountdown, line 389) redraws App twice a second while a clock runs (lookedAt). |
| `src/OfferAlert.tsx` | 6 windows | – | Nothing found: small cards, animations end by themselves, at most 4 items drawn |
| `src/Outliner.tsx` | 6 windows | R49 | Small only: 113-123 town rows drawn again at each app redraw, 0.3 ms recorded |
| `src/Overlays.tsx` | 6 windows | – | Nothing found: lists are cut short (20 lines elsewhere), foldouts closed |
| `src/Religion.tsx` | 6 windows | – | Asked twice at opening, see 'Windows wait one picture too long'; the drawing itself is light |
| `src/Rulings.tsx` | 6 windows | – | Asked twice at opening, see 'Windows wait one picture too long'; the drawing itself is light |
| `src/SettlementPanel.tsx` | 6 windows | R51 | Shows a wonder card that is redrawn at every selection (finding 1); hover texts are prepared before they are needed, small |
| `src/StormBadge.tsx` | 6 windows | – | Nothing found: small cards, animations end by themselves, at most 4 items drawn |
| `src/Story.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/Tech.tsx` | 6 windows | – | Nothing found in drawing. Tech and Ambitions lose one picture while waiting for the worker (finding 2) |
| `src/TopBar.tsx` | 6 windows | – | The treasury figure counting up is what causes the roughly 38 redraws per order; cheap, see lookedAt and earlierWork |
| `src/UnitIcon.tsx` | 6 windows | – | Nothing found: remembered plain strings |
| `src/UpdateBanner.tsx` | 6 windows | – | Nothing found: small cards, animations end by themselves, at most 4 items drawn |
| `src/WarAlert.tsx` | 6 windows | – | Nothing found: small cards, animations end by themselves, at most 4 items drawn |
| `src/battle/BattlePage.tsx` | 6 windows | – | Nothing found: frames worked out from the record; one step per 1.1 s |
| `src/battle/diagram.ts` | 6 windows | – | Nothing found: frames worked out from the record; one step per 1.1 s |
| `src/chronicleExport.ts` | 6 windows, 11 saves and long games | – | The whole book is written and drawn at once and grows all campaign; it was timed empty; see lookedAt / Nothing found: the ledger shows 200 lines at a time; the Chronicle draws all chapters, at most about 500 short paragraphs. |
| `src/chronicleText.ts` | 6 windows, 11 saves and long games | – | The whole book is written and drawn at once and grows all campaign; it was timed empty; see lookedAt / Nothing found: text is built only when the window opens, remembered while it is open. |
| `src/digest.ts` | 6 windows, 11 saves and long games | – | Nothing found: lists are cut short (20 lines elsewhere), foldouts closed / Nothing found: ranks one turn's lines only. |
| `src/emblems/Emblem.tsx` | 6 windows | – | Small only: the design is remembered per realm and year, but the picture text is rebuilt per row (about 1.1 ms per Diplomacy opening). See lookedAt |
| `src/emblems/RealmMark.tsx` | 6 windows | – | Small only: the design is remembered per realm and year, but the picture text is rebuilt per row (about 1.1 ms per Diplomacy opening). See lookedAt |
| `src/emblems/emblem.ts` | 6 windows | – | Small only: the design is remembered per realm and year, but the picture text is rebuilt per row (about 1.1 ms per Diplomacy opening). See lookedAt |
| `src/frontdoor.module.css` | 6 windows | R46 | Nothing found: no backdrop blur, no endless animation; pulses run 2 or 4 times and stop |
| `src/i18n.ts` | 6 windows | – | Nothing worth a finding: every text goes through a search-and-replace, 0.1-1.3 ms recorded; views.ts holds only types |
| `src/icons/Icon.tsx` | 6 windows | – | Nothing found: table look-ups. Only ships go through a short list of 12 word tests |
| `src/icons/glyphs.ts` | lead (as a group) | – | Drawings only (one text per picture). Judged as a group: nothing found. |
| `src/icons/iconFor.ts` | 6 windows | – | Nothing found: table look-ups. Only ships go through a short list of 12 word tests |
| `src/icons/traitGlyphs.ts` | 6 windows | – | Nothing found: ready strings of 174-1,650 characters, looked up in a table |
| `src/icons/traitIcons.ts` | 6 windows | – | Nothing found: table look-ups. Only ships go through a short list of 12 word tests |
| `src/illustrations/EventPicture.tsx` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/buildings.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/illustration.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/kit.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/lights.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/pen.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/sceneKit.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/scenes.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/scenesCourt.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/scenesLand.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/scenesWater.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/illustrations/settings.ts` | 6 windows | – | Nothing worth a finding: 20,500-161,000 characters each (middle 41,800), one on screen, built once per card by useMemo in EventPicture.tsx. Drawing files judged as a group |
| `src/index.ts` | 6 windows | – | Nothing worth a finding: every text goes through a search-and-replace, 0.1-1.3 ms recorded; views.ts holds only types |
| `src/monuments/Wonder.tsx` | 6 windows | R51 | Finding 'Wonder pictures are drawn again every time'; also part of 'Windows wait one picture too long' (double question) |
| `src/monuments/art.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artAmericas.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artCentralAsia.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artEastAsia1.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artEastAsia2.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artEurope1.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artEurope2.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artMiddleEast.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artNorthAfrica.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artOceania.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artSample.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artSouthAsia.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artSoutheastAsia.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/artSubSaharanAfrica.ts` | 6 windows | – | Drawing code, fetched per region on demand. Counted finished cards: 31,639-241,038 characters each (middle 70,466), 248-2,236 shapes. Good as models; the problem is only that the result is not kept |
| `src/monuments/card.ts` | 6 windows | R51 | Finding 'Wonder pictures are drawn again every time'. Unfinished and damaged wonders contain the whole monument twice |
| `src/monuments/kit.ts` | lead (as a group) | – | The drawing kit of the wonder cards; see R51. |
| `src/monuments/load.ts` | 6 windows | – | Nothing found: art is loaded per region, once, only when needed |
| `src/monuments/view.ts` | 6 windows | – | Nothing found: art is loaded per region, once, only when needed |
| `src/monuments/wonder.module.css` | 6 windows | – | Nothing found: art is loaded per region, once, only when needed |
| `src/motion/Motion.tsx` | 6 windows | – | The treasury figure counting up is what causes the roughly 38 redraws per order; cheap, see lookedAt and earlierWork |
| `src/multiplayer.module.css` | 6 windows | – | Nothing found: no backdrop blur, no endless animation; pulses run 2 or 4 times and stop |
| `src/portraits/PortraitOf.tsx` | 6 windows | R53 | Finding 'The store of drawn faces is never emptied' / Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/attire.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/color.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/dress.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/face.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/front.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/head.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/pen.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/portraits/portrait.ts` | 6 windows | – | Picture group: a face is 27-42 KB as an address, 235-312 shapes, drawn once and then remembered. 4.1 ms for a first Diplomacy opening, 6.9 ms for a first family opening (recorded). portrait.ts and pen.ts read; the rest judged as a group |
| `src/simpleArt/buildings.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/chains.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/faiths.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/heads.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/looks/africa.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/looks/americas.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/looks/asia.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/looks/europe.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/looks/westAsia.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/mounts.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/regions.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/soldierParts.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/simpleArt/soldiers.ts` | 6 windows | – | Nothing worth a finding: 431 building pictures (middle 520 characters) and 401 soldiers (middle 799). All soldiers are worked out at the first soldier shown, once per session (see lookedAt) |
| `src/theme.css` | 6 windows | – | Nothing found: no backdrop blur, no endless animation; pulses run 2 or 4 times and stop |
| `src/tips/Term.tsx` | 6 windows | – | Nothing found: a card given as a function is built only when it opens |
| `src/tips/Tip.tsx` | 6 windows | – | Nothing found: a card given as a function is built only when it opens |
| `src/ui.module.css` | 6 windows | R56 | Nothing found: no backdrop blur, no endless animation; pulses run 2 or 4 times and stop |
| `src/unitKind.ts` | 6 windows | – | Nothing found: remembered plain strings |
| `src/views.ts` | 6 windows | – | Nothing worth a finding: every text goes through a search-and-replace, 0.1-1.3 ms recorded; views.ts holds only types |
