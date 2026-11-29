# Phase 8 report — Hot-seat and polish

Date: 29 November 2026 · Status: **built, tested, deployed; approved by the owner on 29 November 2026 and tagged `phase-8`**

## What was built

### Your requests during the phase
- **Fleets lift the fog of war:** a fleet sees 10 tiles around it, as far as a city.
- **Right-click a fleet to board it:** with an army selected, right-click one of your own fleets.
  - The army boards at once if it is beside the fleet or in its port.
  - Otherwise it marches to the nearest shore beside the fleet and boards that turn if it has movement left; if not, a message asks you to right-click the fleet again when it arrives.
  - Hovering the fleet shows the route. A message explains why boarding is impossible (fleet full, too few ships, no route).
- **No impossible buildings:** a settlement's list leaves out what it can never build:
  - Mines without iron, silver, gold, salt, copper or tin.
  - Elephant pens and stables for cultures that never used war elephants.
  - Stables for cultures with neither horses nor camels.
  - Buildings blocked by something that can change (size, faith, technology) stay listed with the reason.

- **Tear down buildings:** click a building in your city's panel. A red bar asks "Tear down …?", says what happens (it drops one level, or is gone for good at level 1) and how much salvage you get back (20% of that level's cost), with **Tear down** and **Keep**.
  - The seat of government (the city's size) cannot be torn down.
  - A building with an upgrade in the queue must have the upgrade cancelled first; the hover card says why.

### Hot-seat (2–8 players on one computer)
- **New game:** choose how many players share the computer and each player's realm.
- **Turns:** players take turns in order; after the last one, the computer realms move and the turn resolves.
- **Hand-over:** between players, an opaque full-screen page ("Pass the computer to player 2: …") hides the map and every panel until the next player clicks "I am …: show my realm". All open panels are cleared.
- **Each player's own view:** their fog of war, coin, offers, events and turn summary.
- **Fallen realms:** a player whose realm falls becomes an observer and is skipped.
- **Saves remember whose turn it is** (save format 10, with an upgrade from format 9 and a fixture test).

### Encyclopedia (E)
- **Seven sections, generated from the data files:** Realms (87), Cultures (16), Faiths (26), Units (223), Buildings (89), Technologies (25), Sources. A new data record appears automatically.
- **Each entry:** the facts that matter, plus where the information comes from (Documented, Estimated or Game value, with the note).
- **Search** within each section.

### Tutorial
- **Start:** New game → **Play the tutorial**, 5 turns as Byzantium on the Mediterranean map.
- **Card:** a card on the left lists each turn's steps, which tick off as you do them: city, taxes, building, recruiting, diplomacy, forming and marching an army, technology, the encyclopedia, the family, saving.

### Settings (gear icon)
- **Scroll speed** (slow, normal, fast).
- **Interface size** (90–130%).
- **Colour-blind-safe realm colours:** a palette that stays distinct for colour-blind players, assigned so neighbouring realms differ.
- **Default pacing.**
- **Storage:** kept in this browser only, never in saves.

### Keyboard shortcuts (H or ?)
One list of every key and mouse action.

### Credits and licences (Settings → Credits and licences)
- **Map and climate data:** Natural Earth (public domain), NOAA ETOPO 2022, and the Köppen-Geiger maps of Beck et al. 2018 (CC BY 4.0, credit required).
- **Software:** the six libraries in the game, with a link to their full licence texts (`licenses.txt`, built automatically), and the build and test tools.
- **Kept complete by a test:** every dependency must be credited with the licence of the installed package.

### Smaller changes
- **Top bar:** Save, Load, Export and Settings became icon buttons (each named on hover), so the bar fits on one row at normal size.
- **Panels and windows:** panels follow the bar's height when it wraps at large interface sizes, and tall windows scroll on small screens.

## Brief §10 Phase 8 acceptance

| Criterion | Result | Evidence |
|---|---|---|
| Hot-seat with 3 humans plays 20 turns with correct hidden-information hand-over | ✅ | Browser test `hotseat.spec.ts`: Byzantium, Fatimids and Córdoba play 20 turns (60 hand-overs). Each time, the opaque screen names the next player, the realm shown changes only after confirmation, and the year advances after the third player |
| The encyclopedia lists every faction, unit, building, religion and source | ✅ | Unit test: every record in the faction, culture, religion, unit, building, technology and source files has exactly one entry, with no untranslated labels. Browser test: open, search, provenance shown |
| The tutorial walks through the first 5 turns | ✅ | Browser test `tutorial.spec.ts`: started from the world map, it switches to the Mediterranean, every step of all 5 turns ticks off, and the card ends with "Tutorial complete" |
| The credits screen lists every licensed asset | ✅ | Unit test: every dependency is credited with the installed licence; the Köppen-Geiger CC BY 4.0 credit is present. Browser test: credits show the data and libraries, and licenses.txt holds each bundled library's licence |
| Playwright smoke test passes: load, pick a faction, end 3 turns, save, load | ✅ | `smoke.spec.ts`: new game as Byzantium, 7 turns, save, reload the page, load; the state hash matches |

## Test results
- **Unit, property and determinism tests:** 364 pass. New tests cover the encyclopedia, credits, tutorial steps, fleet sight, impossible buildings, tearing down, and the format 9 save upgrade.
- **Browser tests:** 23 pass. New tests cover hot-seat (3 players, 20 turns), the encyclopedia, settings and their memory, shortcuts and credits, the tutorial, and boarding a fleet by right-click, and tearing down a building.
- **Data checks pass.** Coverage of the game rules stays above 80%.
- **On GitHub:** two timing checks had limits too tight for GitHub's slower machine (a 20-turn browser test and an AI-time check measured with coverage on), so I widened them. The game's own speed target (3 s for a computer turn on the regional map) is unchanged and is met at 0.4 s here.

## Performance (brief §10)
- **Turn processing:** Phase 8 adds nothing to turn processing, so the Phase 7 figures stand. The slowest computer turn was 4.3 s over 360 years of the whole world (limit 10 s), using 398 MB.
- **Download size:** the game's code is 0.76 MB of its 3 MB budget, and the map data 0.29 MB of 15 MB.

## Known issues
- **Encyclopedia sources:** the Sources section is empty. No published source has been opened for the data yet, so everything historical is honestly marked Estimated. Sources you supply would appear there automatically.
- **New game window colours:** the realm list in the New game window keeps the realms' normal colours when the colour-blind palette is on; the map, markers and panels use the new palette.
- **Hot-seat diplomacy:** deals between two human players were not tested specifically in this phase. If one of you proposes a deal to another human realm, please note what happens.
- **Unchanged from earlier phases:** the richest computer realms grow very rich in long games, and the computer never lands armies on open shores.

## Deviations, and why
- **Your requests:** fleet sight, right-click boarding, hiding impossible buildings, and tearing down buildings.
- **Top-bar icons:** Save, Load, Export and Settings are icons, so the new buttons fit without pushing End turn to a second row.
- **Save format 10,** with an upgrade from format 9 and a fixture test.
- **Data:**
  - `fog.sightTiles` gained a fleet value, and `construction.demolishRefundPct` (20%) is new, each with its reason.
  - Nothing was deleted or bulk-rewritten.
- **Dependencies:** none added.

## How to playtest
Follow `docs/PLAYTEST_PHASE_8.md` (about 40 minutes, 20 steps).

## Next
Phase 8 is the last phase in the brief. After your approval I will tag `phase-8`. From then on, I suggest working from `docs/IDEAS.md` and your playtest notes, one small change at a time.
