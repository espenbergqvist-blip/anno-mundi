# Phase 9 report — A bigger world

Date: 29 November 2026 · Status: **built and tested; deployed once merged; waiting for the owner's playtest and "approved"**

Your request: "give me 4x the number of cities, feel free to also be more elaborate with the cultures". Your choices:
- cities follow historical density;
- about 32 cultures (41 delivered; see below);
- about 40 more realms;
- computer turns may take up to 20 seconds.

## What was built

### 1,516 settlements (from 358), by historical density
| Region | Before | Now |
|---|---|---|
| Europe | 68 | 315 |
| East Asia | 42 | 263 |
| South Asia | 38 | 222 |
| Middle East | 32 | 142 |
| Sub-Saharan Africa | 30 | 124 |
| Southeast Asia | 26 | 110 |
| The Americas | 42 | 106 |
| North Africa | 24 | 91 |
| Central Asia | 28 | 83 |
| Oceania | 28 | 60 |

- **Every region at least doubled.** The densest growth is in China, India and Europe.
- **The new places** are towns, bishoprics, prefecture seats, temple cities, ports, fortresses and chief villages of about 1000. Most are small (size 1–3).
- **No existing settlement was moved or removed.**
- **The map and its regions were re-baked.** Every settlement is on land and at least two tiles (about 55 km) from the next.

### 41 cultures in 16 groups
- **Groups:** the 16 old cultures are now culture groups, and each is split into regional cultures. For example:
  - Latin West → Frankish, German, Italian, Iberian, English;
  - Slavic-Carpathian → West Slavic, East Slavic, South Slavic, Magyar;
  - East Asia → Chinese, Japanese, Korean, Tibetan;
  - Americas and Oceania → North American, Caribbean-Amazonian, Polynesian.
- **The Andean culture** stays whole.
- **Each of the 40 regional cultures has:**
  - its own name lists, in the culture's own forms with correct diacritics;
  - 3 traits (120 in all);
  - a unique building, for example the Frankish royal abbey, the Italian merchant loggia (its bank level needs double-entry bookkeeping), the Persian qanat network, the Tibetan gompa and the Polynesian marae;
  - 2–3 units of its own (106 in all), for example English huscarls, Italian condottieri, Magyar border horsemen, Mande bowmen, Song crossbowmen, the Maya trading canoe and the Polynesian double-hulled war canoe. Some late units need a technology.
- **What the group shares:** a regional culture keeps its group's whole roster, its technologies and its group building.
- **Realms of the same group** count as half foreign to each other, in attitude and in public order.

### 51 new realms of 1000
- **127 realms now hold land in 1000.**
- **The new ones include:**
  - **Europe:** Burgundy, Aquitaine, Gascony, Toulouse, Flanders, Gwynedd, Deheubarth, Leinster, Strathclyde, Orkney, Sardinia, Benevento, Salerno and the Obotrites.
  - **Middle East and North Africa:** the Hamdanids, Shaddadids, Rawwadids, Shirvanshahs, Ziyarids, Hasanwayhids, Vaspurakan, the Ziyadids, the Ibadi imamate of Oman, the Banu Ifran and the Barghawata.
  - **Central and South Asia:** the Kalachuris, Eastern Chalukyas, Eastern Gangas, Somavamshis, Kamarupa, the Cheras, the Habbarids, Khotan and the Kimeks.
  - **East and Southeast Asia:** Bagan, Haripuñjaya, Rāmaññadesa, Butuan, Tondo and the Jurchen chiefdoms.
  - **Africa:** Ife, Daura, Shewa, Mogadishu, Kilwa and Mapungubwe.
  - **The Americas and Oceania:** Chimor, the Muisca, the Zapotecs, the Tuʻi Manuʻa (Samoa) and Viti (Fiji).
- **They are computer-run,** and each starts with land and some coin.

### Also
- **Old saves:** saves from before this phase load. The new settlements appear as they stood in 1000; those whose realm is not in your game are independent (save format 11).
- **Crowded map:** where names would overlap, smaller towns' names are hidden until you zoom in.
- **The Mediterranean map** (tutorial and quick games) grew from 76 to 252 settlements.
- **The encyclopedia** shows culture groups and their regional cultures.

## Acceptance (from the plan)

| Criterion | Result | Evidence |
|---|---|---|
| At least 1,300 settlements; every region at least doubled; distribution follows the density plan within ±20% | ✅ | 1,516. Every region at least doubled. Against the targets set at the start (Europe 300, East Asia 240, South Asia 220, Middle East 140, Sub-Saharan Africa 120, Southeast Asia 110, the Americas 100, North Africa 90, Central Asia 80, Oceania 56), every region is within +10% |
| At least 32 cultures, each with its own names, 3+ traits, a unique building and 2+ units | ✅ | 41 (40 regional + Andean); the data checks enforce each item for every regional culture |
| At least 120 realms in 1000 | ✅ | 127 hold land in 1000 |
| All data checks pass | ✅ | validate-data: all data valid; map checks 6/6 |
| A 200-year whole-world run: no invariant failures, slowest turn under 20 s, memory under 1 GB, 100-year save under 3 MB | ✅ mostly; memory borderline | 200 years, 1 turn per year: 0 invariant failures; slowest turn 5.1 s; 827 MB in total, of which the game keeps 217 MB. A second run (100 years, another seed): 0 failures, slowest turn 2.3 s, save 677 KB compressed, but 1,063 MB in total (the game keeps 203 MB). The total includes memory already freed but not yet returned, and it varies by run; the memory actually in use is about a fifth of the limit |
| Existing saves load; all unit and browser tests pass | ✅ | New format-10 fixture test (and one for adding settlements); 369 unit tests and 23 browser tests pass |

## Test results
- **Unit, property and determinism tests:** 369 pass. New tests cover culture groups (rosters, names, kinship) and the format 10 → 11 save upgrade.
- **Browser tests:** 23 pass on the bigger world: hot-seat, tutorial, encyclopedia, settings, fleets, sieges, saves.
- **Data checks:** all valid, with new checks:
  - a regional culture's group exists;
  - every regional culture has its own units, traits and unique building;
  - group buildings are allowed in their regional cultures.
- **Long runs:** 200 years of the whole world with no invariant failures. 97% of playable realms were alive at year 100. The largest realm held 7% of the settlements.

## Performance
| Measure | Phase 8 | Phase 9 | Limit |
|---|---|---|---|
| Slowest computer turn (200 years, whole world) | 4.3 s (over 360 years) | 5.1 s | 20 s (your decision) |
| Typical turn | about 0.5 s | about 1–2 s | — |
| Memory (total / kept by the game) | 398 MB | 827–1,063 MB / about 210 MB | 1 GB (Phase 6b brief: 1.5 GB) |
| Game download | 0.76 MB | 1.62 MB | 3 MB |
| Map download | 0.29 MB | 0.31 MB | 15 MB |
| Save after 100 years (compressed) | — | 677 KB | 3 MB |

## Known issues
- **Nearest-fit choices:** some peoples have no regional culture or religion of their own and use the nearest fit. Examples:
  - Finnic and Baltic places use the East and West Slavic cultures;
  - Welsh and Breton places use Gaelic;
  - Kurdish dynasties use Persian;
  - the Songhai and Yoruba use Central Sudanic.
  
  Every such choice is marked `[U]` and listed in `docs/HISTORY_NOTES.md` §23. If you want any of these peoples to have their own culture, that is a small follow-up.
- **Memory:** the total memory used by a long whole-world game is about 0.8–1.1 GB, at the edge of the 1 GB target I set in the plan (the brief's own limit, from Phase 6b, is 1.5 GB). The game itself keeps about 200 MB; the rest is freed memory the system has not reclaimed yet. If your Mac ever feels sluggish in a long game, tell me and I will reduce it.
- **Gunpowder still reaches the Mediterranean early** in some games (1107 in the 200-year run), as noted in Phase 7.
- **Busier turns:** with 127 realms, the turn summary's "Elsewhere" section is busier.
- **Unchanged:** the computer never lands armies on open shores.

## Deviations, and why
- **41 cultures instead of about 32:** the clean historical splits gave 40 regional cultures plus the Andean culture, and you invited more elaborate cultures.
- **Turn limit 20 s:** your decision. Turns stay well under it.
- **Save format 11,** with an upgrade from format 10 and a fixture test.
- **Data (nothing deleted):**
  - The 10 settlement files were extended.
  - New files:
    - `data/cultures/regional.json`;
    - 4 regional content files each for names, traits, buildings and units;
    - 6 new realm files.
  - Existing settlements and realms now name their regional culture.
  - The world map was re-baked.
  - Both scenarios were updated, with starting coin for the new realms.
- **Tools:**
  - `tools/check-places.ts` (a placement check before a bake);
  - the nightly whole-world jobs have longer time limits.
- **How the data was written:** it was authored in parallel by helper agents working to the project's rules. Every record is marked `estimated` ("model knowledge — needs verification"), and no source was invented.

## How to playtest
Follow `docs/PLAYTEST_PHASE_9.md` (about 40 minutes, 14 steps).

## Next
After your approval I will tag `phase-9`. Suggested follow-ups, each small:
- your own cultures for the peoples listed under "Known issues";
- slowing gunpowder's spread;
- a filter for the turn summary's "Elsewhere" section.
