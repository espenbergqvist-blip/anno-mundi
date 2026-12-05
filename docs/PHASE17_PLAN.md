# Phase 17 plan — the owner's list

Written 5 December 2026 from `docs/PHASE17_PROMPT.md`, after mapping the current code. Every owner bullet has an ID: 14 Minor fixes (M1–M14), 13 Noticeable updates (N1–N13) and 4 Major changes (J1–J4). Each part's report must tick off every ID in it.

## In plain words
You listed 31 changes: small fixes, bigger rule changes, and four large features (the Yellow River, a new tutorial, each realm starting with its own map of the world, and the four routes to the Americas). They are built in three parts. Each part gets its own branch, report, playtest checklist and "approved" stop:

- **17a, minor fixes (M1–M14):** clearer icons, big pop-ups, armies that walk to merge, natural snow edges, the Sri Lanka land bridge, besiege then storm in the same turn, a clearer Dismiss button, "go to it" buttons, one faith's temple per city, a better idle list, fleets that fight, your relation shown beside Negotiate, and better save names.
- **17b, noticeable updates (N1–N13):** culture flair, troop matchups, archers on walls, sieges that starve towns out, siege equipment, storms, cold, sandstorms, armies that break, happy and rioting towns, a harder and hungrier computer, peasants, and armies trespassing.
- **17c, major changes (J1–J4):** the Yellow River's course changes, the new tutorial, starting maps of the known world, and the four routes to the Americas. It is likely split into 17c-1 (J1, J2) and 17c-2 (J3, J4), because J3 is the largest single job.

## What the code showed (and what it changes)
- **The computer realms see everything.** The AI reads the true map, and the game only knows "in sight" or "out of sight". It has no "never known" state for land. J3 adds that state and makes the AI respect it (17c).
- **No town ever surrenders, and besieged towns keep recruiting.** A garrison only loses 10% a turn once food runs out, and an army inside never starves. That is why starving a town out doesn't work (N4).
- **A beaten army keeps about half its men and simply steps back one tile.** No battle-weariness carries over, so it takes a dozen defeats to finish (N9).
- **Fleets can attack fleets, but only from the next tile.** A right-click from further away just sails up and stops. There is no preview, and the sea battle produces no battle report, so it looks as if nothing happened (M12).
- **The straight snow line in Central Asia** comes from a fixed rule: cold steppe and desert get snow north of exactly 45°N (40°N in harsh winters). Mountains, hills and mild climates have similar fixed lines (M4).
- **Several "neutral land" leaks** let armies end up where they have no access:
  - retreats and landings ignore access;
  - peace is made while an army stands in enemy land;
  - a town changes hands under an army.

  Nothing ever moves those armies out (N13).
- **Tuʻi Tonga exists but is AI-only.** It needs a ruling family, a landmark, 3 realm traits, 2 realm events, a realm card with a tour and 3–5 ambitions to become playable (J4).
- **The Yellow River can be moved during a game with moderate effort.** It needs a second set of river edges per course and a year switch in the rules. Both maps' cached river drawings must be rebuilt when it moves (J1).
- **Save format today: 16.** There is no fixture for version 16 yet. The first format change in this phase adds `save_v16.json` and a migration to 17.

---

## Part 17a — Minor fixes

| ID | What changes | Where | New numbers (balance.json) | Tests | Save format |
|---|---|---|---|---|---|
| **M1** Clearer unit icons | New glyphs for the troop types that share an icon today: longbow, composite bow, flail, halberd/polearm, war club (Mesoamerican and Andean clubs), sword-and-shield, two-handed sword, throwing axe, mounted lance, camel archer, elephant with tower, trebuchet/catapult, siege tower, fire lance/rocket, more ship types. Sharper keyword rules from each unit's name and id. A generated table lists all 347 units with their icon, and an icon sheet is added to the mockups. | `ui/src/icons/glyphs.ts`, `iconFor.ts` | — | Every unit gets an icon; units whose name says a weapon get that weapon's icon (not a generic one); every `<UnitIcon>` gets the name (existing test) | none |
| **M2** Big war pop-up | The large red war card that already shows when war is declared **on** you now also shows when **you** declare war. It names both sides and the allies drawn in, and has "Show on the map" and Diplomacy buttons. Sound: the existing war drum. In hot-seat, only the players in the war see it. | `app/military.ts` `warsOn`, `App.tsx`, `ui/WarAlert.tsx` | — | unit test for wars I declare; browser test | none |
| **M3** Armies walk to merge | The rules don't change: a merge happens when the army arrives. The joining army's march is now kept as a trail even though it disappears, so the 3D map walks it to the other army before removing it. The 2D map gains a short glide along the path for every move, including merges. | `app/worker.ts` `noteTrails`, `render3d/mapView3d.ts` `setArmies`, `render/mapView.ts` | — | unit test: a merged army's trail is recorded; browser test | none |
| **M4** Natural snow edge | Snow lines stop being straight. Each tile gets a fixed, smooth "snow score" from latitude, terrain and a gentle wavy offset (a deterministic noise, so the line wiggles naturally). Every winter also shifts the line by its severity and by a seeded offset per broad band of longitude, so no two winters look alike. This applies to every climate with a fixed line (steppe, desert, mountains, hills, Mediterranean, temperate). The rules use the same snow as the map, so armies are slowed where the snow is drawn; the golden hash changes on purpose. | `sim/climate.ts`, `sim/military/movement.ts`, `render/snow.ts`, `render3d/seasons.ts` | `climate.snowWobbleTiles`, `climate.severityShiftTiles`, `climate.bandShiftTiles` | no straight line longer than N tiles in Central Asia across 20 winters; snow differs year to year; determinism | none (snow is computed from the date and seed) |
| **M5** Sri Lanka land bridge | New data file `data/map/land_bridges.json`: the Adam's Bridge tiles, open on foot until 1480, `[U]` with a note in `HISTORY_NOTES.md`. Before 1480 armies may walk those tiles, and ships cannot sail through them (they go round Sri Lanka). From 1480 they are sea again, with a Chronicle line and an event card; an army standing on the bridge then is moved to the nearest shore. Both maps draw the bridge as a sand and rock causeway until 1480. | new data + schema, `sim/military/movement.ts`, `sim/military/fleets.ts`, a dated world event, renderers | `bridge` dates in data | an army walks India→Sri Lanka in 1400 but not in 1481; ships go round before 1480 | none |
| **M6** Besiege, then storm the same turn | An army that began or joined a siege this turn may still storm it this turn, as long as it hasn't fought. The siege remembers the turn it began. Storming twice in one turn stays impossible: a storm uses up the turn. | `sim/military/combat.ts` validation and siege state, `ui/Military.tsx` | — | besiege → storm works once; a second storm is refused; AI unaffected | 16 → 17 (siege `startedTurn`, with migration and fixture) |
| **M7** Clearer Dismiss | Notice and battle Dismiss buttons become real buttons in the house style, contrast at least WCAG AA. | `ui/Overlays.tsx`, `ui.module.css` | — | screenshot refresh | none |
| **M8** Big pop-up when a realm falls | A large card with the realm's emblem, its name, who destroyed it ("by …", worked out from who took its last town) and "Go there". Realms you never met get a small notice instead. A sound plays, and it goes in the Chronicle. | `sim/factionEnd.ts` (adds `by` to the event), `app`, new `ui` card | — | unit test for "by"; browser test | none (events aren't saved) |
| **M9** "Go to it" when a town falls | Notices of towns taken or lost, and towns that change hands within your sight, get a "Show on the map" button. | `App.tsx` notices, `ui/Overlays.tsx` `Notices` | — | browser test | none |
| **M10** One faith's temple per city | A city that has any faith's place of worship can't build another faith's. The build list says why. A conquered city keeps its temple, and the new owner can tear it down (20% back) and then build its own. Old saves that already hold two faiths' temples keep them (nothing is destroyed); the rule only stops new ones. | `sim/economy/eligibility.ts`, locale | — | eligibility tests; the AI never queues a second faith | none |
| **M11** Idle list | A town counts as idle only if its build list is empty **and** at least one building is allowed there. Cost is ignored, so a poor town that could build later still shows. Both copies (the idle button and the outliner) use one shared check. | `app/worker.ts` (two places) | — | unit test: a fully built town isn't idle | none |
| **M12** Fleets fight | A right-click on an enemy fleet sails up to it and attacks, like armies do. Hovering shows the battle odds, and the attack window opens. Sea battles create a battle record, so the report and battle page appear. The computer's fleets hunt enemy fleets within reach when stronger, not only adjacent ones. | `app/workerFleets.ts`, `App.tsx`, `sim/military/fleets.ts` (BattleRecord), `ai/fleetAi.ts` | `ai.fleetHuntTiles`, `ai.fleetHuntRatioPct` | sim: attack from a distance; report record; AI test; browser test fleet vs fleet | none (records are events) |
| **M13** Relation beside Negotiate | A small coloured label beside Negotiate: Alliance, Neutral, At war, Peace, Truce (ceasefire), Your vassal / Your overlord. The town line and the button get proper space. | `ui/SettlementPanel.tsx`, `views.ts`, worker | — | unit/browser test; screenshot refresh | none |
| **M14** Save names | New saves default to `1043-Summer-Byzantium` (the season shown in the game; at yearly pacing just `1043-Byzantium`), using the playing realm's name. If the name exists, `-2`, `-3` is added rather than silently overwriting. Autosaves keep their slots; old saves keep their names. | `App.tsx`, `ui/Dialogs.tsx`, `app/saves.ts` | — | unit test for the name and de-duplication | none (names are storage keys) |

**Assumptions for 17a** (change any of them by telling me): see the questions in the 17a message. The defaults are the recommendations shown there.

---

## Part 17b — Noticeable updates

**Owner decisions (5 December 2026):**
- **17b is built in two parts.** Each gets its own playtest and approval.
  - **17b-1, war:** N2, N3, N4, N5, N9, N12 and N13.
  - **17b-2, world and wealth:** N1, N6, N7, N8, N10 and N11. The wealth measurements (N11) are taken after 17b-1's war changes.
- **N1 target confirmed:** per playable culture (31 cultures), 2 more unique buildings, 2 more traits and 3 more unique units.
- **N7:** troops get used to the cold after 3 winters (recommended; no objection).

| ID | What changes | Where | New numbers | Tests | Save format |
|---|---|---|---|---|---|
| **N1** Culture flair | Per culture of a playable realm: **+2 unique buildings, +2 traits, +3 unique units** (target; the owner may change it). Tiwanaku catches up first. Where several realms share a culture (the five Latin realms; Chola and Chalukyas), units and buildings go to the narrower regional culture so they differ. Grounded history, provenance, respectful names, icons (M1), encyclopedia entries. | `data/buildings`, `data/traits`, `data/units`, locales | unit and building stats in data | data validation; every new unit has an icon and a test-built roster | none |
| **N2** Troop matchups | Extend the existing matchup table: cavalry charge vs light and broken infantry, pikes vs cavalry, missiles vs slow unarmoured foot, elephants frighten horses (stronger), camels vs horses, heavy vs light. The battle preview and battle page explain the main effect in plain words ("Your spears blunted their horse"). | `sim/battle/resolver.ts`, `preview.ts`, `app/battlePage.ts`, locale | `battle.matchupPct` entries | resolver unit tests per matchup; nightly balance suite with win rates before and after | none |
| **N3** Archers on walls | Defending missile units on walls get a bonus by wall level. Siege engines count as missile and wall-breaking units. | `resolver.ts` `sideMult`, fighter flags | `siege.wallMissilePct[level]` | unit tests | none |
| **N4** Starving out works | While besieged, a town can't recruit; armies inside eat the same stores. When food is gone, the garrison loses men **and** morale each turn, and from a breaking point the town surrenders to the besieger. The siege window shows "Food lasts 3 more turns". The AI waits out sieges when storming is too costly. | `sim/military/combat.ts` `resolveSieges`, `eligibility.ts` `checkRecruit`, `turn.ts`, `ai/militaryAi.ts`, siege window | `siege.starvationBp`, `siege.moraleLossPerTurn`, `siege.surrenderAt…` | unit tests; a scripted siege ends in surrender; AI test | 17 → 18 (garrison morale under siege) |
| **N5** Siege equipment needed | A walled town can't be stormed without enough equipment for its wall level (ladders → rams → towers → engines). Equipment is built over turns during the siege (faster with siege units). Every culture gets a basic siege-engine option. The window says what is missing and how many turns it takes. This uses the existing equipment count, not a second system. | `combat.ts` validation and `resolveSieges`, data units, UI | `siege.equipmentNeeded[level]` | unit tests; AI respects it | none |
| **N6** Storms at sea | Seeded storms by sea area and season: rare near coasts, common on the open sea, in the monsoon and in the winter North Atlantic. A storm sinks part of a fleet or kills men on board. Notice, Chronicle line, and a storm look on the sea where it fits. | `sim/military/fleets.ts` end of turn, `SailArmy`, renderers | `sea.stormChanceBp` by area, `sea.stormLossBp` | determinism; frequency over 1,000 rolls | none |
| **N7** Cold kills warm-land troops | Each culture gets a home climate (tropical, warm, temperate, cold, desert, steppe) in data. In cold and harsh winters, units from warm or tropical cultures in snow lose men, less inside a friendly town. Units get used to it after 3 winters in the cold (recommended). | `data/cultures` + schema, `turn.ts` attrition | `attrition.coldBp` by severity, `attrition.acclimatiseWinters` | unit tests | 18 → 19 if units track acclimatisation |
| **N8** Sandstorms | Rare seeded sandstorms in desert regions kill soldiers in armies there; non-desert cultures suffer more. Shown on the map and in a notice. | `turn.ts`, renderers | `attrition.sandstormChanceBp`, `attrition.sandstormLossBp` | unit tests; frequency | none |
| **N9** Beaten armies break | An army carries battle-weariness. Each defeat in a turn counts, and an army that loses 3 battles in one turn is destroyed unless it has more than a set number of men. Defeats lower morale for the next turns, so a recently beaten army routs and surrenders more readily. Pursuit is stronger after a rout. Losses are casualties, scattering and surrender, never execution. | `combat.ts` loser handling, `resolver.ts` pursuit, `military/state.ts` | `battle.defeatsToBreak`, `battle.hugeArmyMen`, `battle.wearinessTurns`, `battle.pursuitPct` | unit tests | +1 (army weariness), shared with N4/N7 |
| **N10** Happy and rioting towns | New "content" mood above the normal order line. Content towns sound cheerful (market chatter, music) and show bunting and warm light. Rioting towns have an angry-crowd loop, smoke, fires and unrest marks. Sounds are CC0, credited, loudness-matched and covered by the sound tests. | `audio/ambience.ts`, `app/audioDirector.ts`, `render3d/smoke.ts`, `townSigns.ts`, `render` markers | `order.contentBp` | sound tests; screenshot of a rioting town | none |
| **N11** Wealth and a hungrier computer | First, measure: the long-run report gains income, upkeep, treasury and army size over time per difficulty. Then add more money sinks (upkeep that grows with realm size, pricier top-level buildings, the N1 buildings). The AI recruits earlier and keeps bigger standing armies, declares and presses wars more often on Hard and Very Hard, and uses the new siege rules. Easy stays gentle. The report shows before and after numbers. | `tools/longrun.ts`, `sim/economy/formulas.ts`, `ai/*` | several `ai.*` and `economy.*` | long-run suite before and after | none |
| **N12** Peasants | One Peasants unit for every culture group, recruitable in every settlement from turn 1 with no building. It is cheaper and clearly worse than the levy in attack, defence, morale and armour. Its name fits each culture. | `data/units`, `eligibility.ts` (no-building recruits) | unit stats in data | data test: worse than the levy in every stat; recruitable at turn 1 | none |
| **N13** No trespassing | Retreats and landings respect access. At the start of each turn, an army standing in a realm it may not enter is moved to the nearest tile it may stand on, with a notice. A property test checks that no army ends a turn in a neutral realm without access. | `combat.ts` `retreatTile`, `armyCommands.ts` landing, `turn.ts` | — | property test over 100 turns | none |

---

## Part 17c — Major changes

**Owner decisions (5 December 2026):**
- **J2 (new tutorial) is dropped.** The Phase 8 tutorial stays as it is.
- **17c is built in three parts**, each with its own playtest and approval:
  - **17c-1:** J1, the Yellow River;
  - **17c-2:** J4, the routes to the Americas;
  - **17c-3:** J3, the starting maps of the known world.
- **J3:** "Historical starting maps" is a choice at New game, on by default. It is fixed for that game and can't be switched later.
- **J4:** the ocean-crossing ship technology can never be reached before **1300** (absolute earliest). Research decides how soon after.
- **J4 details (5 December 2026, all the recommended options):**
  - The existing **Ocean navigation** opens the Atlantic. Latin West realms invent it about **1350**; others get it later by contact, never before 1300.
  - A fleet ordered into forbidden waters is **warned, then lost** ("These waters are beyond your ships").
  - **Atlantic contact** fires on the first real crossing of the open Atlantic. The Norse route doesn't count.
  - **Tuʻi Tonga** goes in a new **Oceania** region on the title screen.
- **J3 detail (5 December 2026):** historical reach. Each realm starts knowing its own lands and neighbours, its trade partners' lands, its pilgrimage routes (Mecca, Rome, Jerusalem, Bodh Gaya and others) and the lands of its known embassies. Nobody in the Old World knows the Americas, and nobody in the Americas knows the Old World.

| ID | What changes | Where | New numbers | Tests | Save format |
|---|---|---|---|---|---|
| **J1** Yellow River | Research its course changes 1000–1500 in real sources. Candidates to verify: 1048, 1128, 1194, 1344, 1391, 1494. For each supported change, bake the course before and after as extra river-edge sets. A dated world event switches the course: people in the flooded towns die (a share), food and order suffer for some years, there's an event card and a sober Chronicle entry. Movement and crossings follow the live course, and both maps rebuild the affected river drawings. | `tools/bake-map.ts` (extra river layers), new `data/map/river_courses.json`, `sim/military/movement.ts`, `events/world.ts`, renderers | `rivers.floodDeathsBp`, `rivers.floodOrderPenalty`, `rivers.floodYears` | the switch happens at the right year; movement uses the new course; deterministic | +1 (current course per river) |
| **J2** New tutorial | A short guided tutorial in your own chosen realm (not a fixed scenario): build a building, recruit and form an army, march, besiege, starve or storm a town, negotiate a deal, end the turn. It can be skipped, resumes after a reload and restarts from Settings. It works in hot-seat and at every interface size. It **replaces** the Phase 8 tutorial, folding in its useful steps (recommended). | `app/tutorial.ts`, `ui/Overlays.tsx`, Settings | — | unit tests; browser test clicking through every step | progress stored in the browser, not the save |
| **J3** Starting maps of the known world | Each realm starts knowing only what its people knew in 1000: its own lands, neighbours, trade, pilgrim and embassy routes. The Americas are unknown to the Old World, and vice versa. Built as a "known lands" layer per realm: one bit per tile, kept in the save. Unknown land is hidden completely: no outlines, names, markers, hover cards or minimap. Land becomes known through sight (armies, fleets, agents) and by trading maps, which now hand over what each side knows. The AI uses the same knowledge for routes, wars and expansion. The reasoning per realm goes in `HISTORY_NOTES.md`. Option at new game: "Historical starting maps" (on by default, recommended). | `sim/fog.ts`, state and save, `diplomacy/deals.ts` mapInfo, `ai/*`, `render/*`, `render3d/*`, minimap, new data `data/knowledge/known_1000.json` | `fog.knownStartRadius…` | property test: fog never reveals unknown land; AI never targets unknown land; performance on the full map | +1 (known-lands layer, about 92 KB raw per realm, much smaller gzipped) |
| **J4** Four routes to the Americas | Ocean tiles beyond the reach of a realm's ships are deadly: a fleet there is lost to storms, and the route preview warns before it sets out. Allowed routes, as data: (1) the Norse route Iceland → Greenland → Newfoundland in short legs; (2) the Bering Strait route → Alaska → down the coast; cold losses on both for non-cold cultures (N7); (3) across the Pacific for Polynesian and other Pacific cultures only; **Tuʻi Tonga becomes playable** with full content; (4) a new ship technology, **no earlier than 1350**, opens the Atlantic. Fits with the "Atlantic contact" and "Polynesian settlement" world events, which then need a real voyage. The AI follows the same rules. | `sim/military/fleets.ts`, new `data/map/ocean_routes.json`, `data/technologies`, `events/world.ts`, Tonga data across factions, characters, buildings, traits, events, cards, ambitions | `sea.deadlyOceanKm`, tech year | a direct crossing is lost; each route works for the right realms only; the tech opens the Atlantic | none beyond J3 |

## Order of work in 17a
1. M7, M13, M11, M14: small interface fixes.
2. M2, M8, M9: pop-ups and "go to" buttons.
3. M10: temples.
4. M6: besiege then storm, with the save format bump to 17, a fixture and a migration.
5. M12: fleets fight.
6. M3: armies walk to merge.
7. M4: snow.
8. M5: land bridge.
9. M1: icons, with the icon sheet for the owner.
10. Report, playtest checklist, pictures, deploy, stop for "approved".
