# Phase 2 report — Settlements and economy

Date: 28 November 2026 · Status: **built, tested and deployed; waiting for the owner's playtest and "approved"**

## What was built

You now choose one of 10 powers around the Mediterranean, Europe and the Near East and run its economy, while the computer runs the other 15 powers and 9 Independent cities.

- **The world of 1000:**
  - The slice has 76 settlements (103 worldwide) and 46 factions.
  - Cities have populations and size tiers (Village to Metropolis), cultures, faiths with minority communities, resources, starting buildings and garrisons.
  - The new data covers 16 culture groups, 25 religions, 30 resources, 31 building chains (one unique building for each slice culture) and 68 units.
  - Everything carries its provenance. Historical facts are *estimated*, and game numbers are *game values*.
- **Regions:** every settlement has a region, drawn by spreading out over the land from the city. Regions meet at borders, across straits such as the Bosporus and Messina, and by sea lanes between ports. The political map (**P**) shows who holds what.
- **Economy (brief §5.4):**
  - Income is tax, plus trade with neighbouring regions and nearby ports, plus farming surplus and mines, minus corruption, which rises with distance from the capital.
  - Garrisons cost upkeep beyond the free slots.
  - A treasury below zero for three turns makes troops desert.
- **Growth and public order (§5.4–5.5):**
  - Population grows by base rate, buildings and tax, minus squalor.
  - Public order is built from base, garrison, buildings, faith, tax, squalor, distance and culture, and every term is shown in the city panel.
  - Below 80%, growth halves. Below 60%, riots stop income and building for a turn. Below 30%, a settlement may revolt, becoming Independent or joining a neighbour of its own culture.
- **Buildings and recruitment:**
  - Each city has one building slot with a queue of up to 6. Coin is paid when an item is queued and refunded if you cancel.
  - A new seat of government needs the population for the next tier and raises the tier when finished.
  - Recruited units join the garrison. Fighting comes in Phase 3.
- **Computer players:** each AI faction sets taxes from public order, builds from a priority list for its character (mercantile, devout and so on), and recruits garrisons when order is low. Its effort is capped in counted work units, never in seconds.
- **Screens:**
  - a faction-choice window
  - treasury and income in the top bar
  - city panel tabs (Overview, Economy, Buildings, Garrison)
  - a turn summary after every turn
  - **Export** and **Import** of save files

## Brief §10 Phase 2 acceptance

| Criterion | Result | Evidence |
|---|---|---|
| About 70 settlements and 10 factions; each settled region has exactly one settlement | ✅ | 76 settlements, 10 playable factions; one region per settlement by construction (`npm run bake-regions`, validated) |
| 50 turns playable without errors; economy invariants hold | ✅ | Slice test: 50 all-AI turns; population, treasury, faiths (sum exactly 100%) and owners checked; browser test plays turns with no console errors |
| Public order thresholds and revolts behave as specified (unit-tested) | ✅ | Tests for every order term, the 80/60/30% thresholds, riot and revolt chances, and a revolt to Independent |
| AI turn processing in the slice under 3 s | ✅ | Worst full turn (all 25 AI factions) 8 ms on your Mac |
| A save of 50+ turns is under 1 MB gzipped and reloads identically | ✅ | 6.3 KB; reload gives the same state hash |
| Determinism (slice, 100 turns) including the injected-delay AI test (§10.1) | ✅ | 100-turn twin run on the real slice; AI commands identical with artificial delay injected |

## Test results

- **Unit, property and determinism tests:** 107 pass. Simulation and AI line coverage is about 98%, against a target of 80%.
- **Browser tests:** 9 pass, three runs in a row with no console errors. They cover faction choice, taxes, building, cancelling, recruiting, the turn summary, the political map, export, save and reload with a matching hash, and seam panning.
- **Data checks:** `npm run validate-data` passes. It now also checks links between files: buildings, cultures, faiths and resources all exist, populations fit their tiers, and every slice region connects.
- **Long runs:** `npm run longrun` played 3 seeds × 200 turns with no invariant failures. The nightly GitHub workflow now runs 20 seeds in parallel.

## Performance (brief §10.1, your Mac, 60 Hz, CPU slowed ×4)

- **Panning:** 57 fps, worst frame 21 ms at medium zoom and 23 ms close in.
- **First load:** 0.5 s.
- **Download:** 0.42 MB of JavaScript (limit 3 MB) and 0.28 MB of map data.

## Known issues

- **AI treasuries pile up.** Byzantium reaches over 300,000 coin after 25 years, because a city can only build one thing at a time and the brief's main expense, armies, arrives in Phase 3. The economy gets a second balance pass then.
- **The AI never riots,** because it lowers taxes in time. You can still cause unrest with high taxes or distant, foreign-faith holdings.
- **Remote land is unclaimed:** 142,000 tiles worldwide (the deep Sahara, the far north, and so on) await Phase 6a's cultural-land, uninhabited and wilderness regions.
- **Culture stand-ins:**
  - The Maghrawa and Zirids use the Arab–Andalusi culture, because there is no Amazigh culture group yet (noted in the ideas list).
  - Bulgaria uses the Slavic group.
  - Hungary's older beliefs are filed under steppe traditions, an imperfect fit.
- **Shared unit lists:** units are per culture, so all Latin factions share one list. Faction-specific lists, such as Hungary-only Magyar horse archers, come later (history notes §16).
- **Spot-check only:** I read a sample of the settlement data, but nobody has checked all of it against sources. Everything is marked *estimated*, and the provenance report lists every uncertain item.
- **Unchanged from before:** 7 moderate warnings in a development-only lint helper.

## Deviations, and why

- **76 settlements instead of about 70,** so every playable faction holds at least 2 plus the brief's anchor cities.
- **Trade before diplomacy:** treaties only arrive in Phase 5, so every faction trades with every other for now, as agreed in the Phase 2 plan.
- **Changed balance numbers,** with reasons in `balance.json`: trade reach, sea lanes per port, trade base, tax rate, order terms and the AI budget. Building order bonuses were halved.
- **Seat-of-government rule:** level *n* needs tier *n*−1 plus tier *n*'s population (the original data was circular).
- **Save format 3,** with migrations from formats 1 and 2. Phase 1 saves continue as observer games from the 1000 starting values.
- **New AI factions:** Hungary, Normandy, Pamplona, Lade, the Swedes, Bohemia and Georgia were added as AI-only factions so their cities have owners.
- **Data files:** no data file was deleted. All existing settlement and faction records were extended (not rewritten) with the new fields. The Phase 1 placeholder note on settlement size was replaced, because tiers now follow population.

## How to playtest

Follow `docs/PLAYTEST_PHASE_2.md` (about 30 minutes, 24 steps).

## Next: Phase 3 in one paragraph

Armies and fleets will move on the map, with movement costs scaled by latitude, zones of control and attrition (including the winter snow you see now). Battles are settled by a detailed auto-resolver with a preview and a written report. There will be sieges and siege equipment, the choice to occupy or sack a captured city, and Independent armies. A basic military AI will use the same work-unit budgets. At the end of Phase 3 you'll be able to conquer, or be conquered.
