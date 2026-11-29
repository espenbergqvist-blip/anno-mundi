# Phase 6a report — The whole world

Date: 29 November 2026 · Status: **built and tested; deployed once merged; waiting for the owner's playtest, the provenance review and "approved"**

## What was built

- **The whole inhabited world of 1000 is now the default game.**
  - **356 settlements** (up from 103): 273 towns and cities spread by region as the brief asks, plus 83 small villages (your decision, below).
  - **76 factions** (up from 46). **33 are playable**, matching the brief's ★ list.
  - **New playable realms:** Kanem, the Western Chalukyas and the Pala Empire. Hungary and Georgia were raised to playable.
  - **New computer-run realms:** Alba, Munster, Barcelona, Croatia, Volga Bulgaria, the Pechenegs, the Marwanids, the Uqaylids, the Maʾmunids of Khwarazm, the Qarmatians, Takrur, Alodia, the Ethiopian highland kingdom, the Oghuz, Uyghur Qocho, the Tangut lords, the Paramaras, the Chaulukyas, the Chandelas, the Hindu Shahis, Kashmir (Queen Didda), the Sinhalese kingdom, Dali, Champa, Medang, Sicán and Mixtec Tilantongo.
  - Many smaller polities are **Independent settlements under their own names**, for example "Lombard Principality of Salerno", "Habbarid Emirate of Sindh", "Rajahnate of Butuan" and "Guiyi Circuit (Cao family)".
- **Your decision: conquerable villages instead of closed cultural lands.**
  - Aboriginal Australia, Siberia, the Arctic, the Americas outside the states, the Pacific, the Sahara's oases and the Kalahari now have small, poor Independent villages that can be conquered like anywhere else.
  - Each village is named after a real place or people, for example Uluṟu (Aṉangu Country), Warrane (Gadigal of the Eora nation), Budj Bim (Gunditjmara), Tıdeè (Dene), Gespe'g (Mi'kmaq), Ozette (Makah) and Várjjat (Sámi).
  - Each description says plainly that the village stands for many communities, as a game simplification.
- **Every land tile belongs to a region.** Three kinds are in play:
  - **settled:** around a settlement;
  - **uninhabited:** Aotearoa and Rapa Nui at the start;
  - **wilderness:** the deep Sahara, the Empty Quarter, the Taklamakan, the Iranian salt deserts, the Namib, the Atacama, and the polar and Patagonian ice. Armies can cross wilderness but lose men every turn there.
  - Hovering the map shows the region's name, with a note for wilderness and uninhabited land.
- **Ocean navigation (brief §5.8):**
  - Sea routes across open ocean need deep-water skill. The Norse, Swahili, Indian, Southeast Asian and Polynesian peoples start with it.
  - Others keep to coastal routes, for both sailing armies and sea trade.
- **Every culture has the basics:**
  - given names for all 16 culture groups;
  - a basic troop roster (6–8 units with original descriptions) for the 10 groups that had none;
  - a place of worship for every faith. That includes a new faith, "South American lowland traditions", added so that Amazonian and Patagonian peoples are not mislabelled.
- **Rulers of 1000** for the newly playable realms where they are known: Rajaraja I, Mahmud of Ghazni, Emperor Zhenzong, Emperor Shengzong with the regent Xiao Chuo, Emperor Ichijō and Empress Shōshi (with Fujiwara no Michinaga), Lê Hoàn, Mahipala I and others.
- **New starting treaties:**
  - **Wars:** Song–Liao (ended by the Chanyuan treaty of 1005), Song–Tangut, Ghazni against the Hindu Shahis, Chola against the Chalukyas and the Sinhalese, and Rus' against the Pechenegs.
  - **Overlordship:** Liao over Goryeo and over the Tangut lords.
- **Scenario choice:** the New game window has a **Scenario** box. "The whole world, 1000" is the default, and the Mediterranean slice is still there. Loading a save from the other scenario switches automatically.

## Your requests during this phase

1. **"When a faction loses all of their settlements, I want the faction to be destroyed."** Done.
   - At the end of each turn, a realm with no settlement left is destroyed.
   - Its armies and agents scatter, and its treaties and wars end. The turn summary says "… has lost its last settlement and is no more".
   - If it was yours, you continue as an observer.
   - Religious authorities (the Papacy and the other three) are exempt, because they are offices rather than realms.
2. **"My soldiers are getting stuck at a river, not just crossing it. But I can't turn back."** and then **"Quick moving should only be allowed if that region's city has the most advanced roads; if not, make traversing rivers time-consuming, just not buggy."** Done:
   - **What was wrong:**
     - Crossing any river ended the army's turn on the far bank.
     - The route planner and the coloured route didn't know that, so armies stopped at every crossing, often several times on one route.
     - After crossing, they had no movement left to come back.
   - **The new rule:** crossing a river now costs extra movement, about half a turn for infantry. There are no dead stops:
     - an army that can pay the cost crosses and keeps going with whatever movement is left;
     - an army that can't pay waits on the near bank and crosses next turn;
     - an army with its full movement can always make the crossing, so nothing gets stranded;
     - turning back works the same way: it costs movement, it is never blocked.
   - **Quick crossings:** if the city of the region on either bank has the highest roads (Highway), crossing there costs nothing extra.
   - **Routes:** the planner and the coloured route include the crossing cost in every step. Routes avoid needless crossings and prefer regions with Highways, and the colours show exactly where each turn ends.
   - **A change to the brief:** the brief (§5.8) says a river crossing without a ford or bridge ends movement. Your rule replaces that, with Highways standing in for bridges. It is in the decisions log.

## Brief §10 Phase 6a acceptance

| Criterion | Result | Evidence |
|---|---|---|
| About 250 settlements (at least 200) | ✅ | 273 towns and cities plus 83 villages. Each region is within ±20% of the brief's table (`docs/PROVENANCE_REPORT.md`). |
| Every faction in §7.1 as data | ✅ | 76 factions. A few minor ones are Independent settlements with their own polity names; the Samanids are excluded as the brief asks (fallen by 999). |
| Regions of all four types | ✅, with a change you chose | Settled, uninhabited and wilderness are in play. Cultural lands became villages, and the type stays in the schema, unused. |
| Ocean navigation working on the full map | ✅ | Tests: an army without deep-water skill cannot take an ocean lane, and ocean trade needs a deep-water side. The world has 1,903 sea lanes. |
| Every field with provenance; every [U] explained | ✅ | 786 [U] items, grouped in `docs/PROVENANCE_REPORT.md` and covered by `HISTORY_NOTES.md` §20 |
| Factions without full rosters use their culture's generic roster | ✅ | 10 generic rosters; full rosters come in Phase 6b |
| Provenance report reviewed with the owner | ⏳ | Waiting for you (step G of the playtest) |

## Test results

- **Unit, property and determinism tests:** 291 pass, with line coverage of 97%.
  - New tests: region polygons, islands and the keep-clear rule; deep-water lanes; wilderness attrition; ocean sailing and trade; landless realms destroyed; river crossing costs, Highway quick crossings and river-aware planning.
- **Browser tests:** 13 pass, including a new whole-world test that starts as the Chola, ends a turn and switches to the slice.
  - The other browser tests now say explicitly that they use the slice.
  - A start-up race in the old tests was fixed: the test clicked before the new game had started.
- **Data checks pass:** 356 settlements, 76 factions, all map checks, no banned terms.
- **Long runs on the whole world:**
  - 20 turns: no invariant failures, 27 wars, 116 battles, 49 captures, 40 deals.
  - Two 100-turn runs (50 years each): no invariant failures.
    - 79–90 wars, 470–510 battles, 150–180 captures and about 290 deals per run.
    - 7–12 realms were conquered and destroyed under your new rule; one dynasty died out per run.
    - The slowest turn was 3.9 s, within the brief's 10 s.

## Performance (brief §10.1 and §10 Phase 6a, your Mac, 60 Hz, CPU slowed ×4)

- **Panning:** 57 fps (worst frame 30 ms) at medium zoom and 57 fps (26 ms) close in, now with 356 cities.
- **First load:** 0.61 s.
- **Download:** 0.65 MB of JavaScript and 0.29 MB of map data.
- **Slowest full computer turn on the whole world:** about 1.3 s across 76 realms (40-turn run). The brief's limit is 10 s.
  - The earlier 100-turn runs, before a route-search speed-up, peaked at 3.9 s.
  - **The speed-up:** river crossing costs made the computer's route searches much slower. Its searches now use a weighted estimate based on the rows between start and goal (`ai.pathHeuristicPct`), which cut the slowest regional-slice turn from 1.4 s to under 0.2 s in the first 50 turns. Your own route previews still use the exact search.
- **Slowest regional-slice computer turn:** under 0.2 s in 50 turns (the brief's limit is 3 s), and up to 1.6 s late in 100-turn runs.

## Known issues

- **Conquest pace to watch:** in 50 computer-only years, 7–12 of 76 realms fell, including small playable ones (Kanem, Georgia). Tell me after your playtest if the world feels too warlike.

- **Data is model knowledge:** everything historical is marked *estimated* and needs review over time. Several hundred items are uncertain and listed.
- **Generic rosters:** the 10 new culture groups have 6–8 units each. The brief's equal depth (at least 10 units, 3 unique traits and 2 events per playable faction) is Phase 6b.
- **Culture groups are approximations:** Uralic, Siberian, Tibetan and Austronesian peoples use the nearest of the 16 groups. Possible new groups are noted in `HISTORY_NOTES.md` §20.
- **Unknown rulers:** the rulers of 1000 for Ghana, Kanem, Tiwanaku, the Toltecs and Chichen Itza are not recorded, so the game generates them.
- **Settling empty land:** Aotearoa and Rapa Nui cannot be settled yet (Phase 7 events).
- **Unchanged from before:** simplified fleets (Phase 6b), and the computer judging garrisons through the fog.

## Deviations, and why

- **Your decision:** villages instead of closed cultural lands (changes brief §4 and §10 Phase 6a).
- **A new faith** (South American lowland traditions) beyond the brief's list, for respectful representation.
- **The Iceland settlement (Þingvellir) counts as a port** for the island's landing places.
- **Pala capital:** Mudgagiri (Munger) instead of Pataliputra, following the inscriptions.
- **Bagan:** the brief's "Pagan" uses the current romanisation.
- **Data:**
  - New files: `data/map/region_polygons.geojson`, `data/scenarios/world_1000.json`, and 10 roster files.
  - Large additions to the settlement, faction, name, building, character and treaty files.
  - Mosul became Uqaylid, and Barcelona became its own county faction.
  - One balance entry was added (`army.riverCrossingCost`, 600). Nothing was deleted or bulk-rewritten.
- **No save-format change:** saves from Phase 5 still load into the regional slice.

## How to playtest

Follow `docs/PLAYTEST_PHASE_6A.md` (about 35 minutes, 17 steps). It includes your two requests and the provenance review.

## Next: Phase 6b in one paragraph

Equal depth for every playable realm:
- full rosters of at least 10 units;
- unique buildings, at least 3 unique traits and at least 2 events each;
- full fleets with ships, blockades and naval battles;
- East Asian tribute missions.
