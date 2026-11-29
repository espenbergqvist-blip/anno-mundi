# Phase 9 plan — A bigger world

Started 29 November 2026, after the owner approved Phase 8. This phase is beyond the original brief, at the owner's request: "give me 4x the number of cities, feel free to also be more elaborate with the cultures".

## Restated in plain language
- **About 1,430 settlements,** four times today's 358, placed where people actually lived around 1000. China, India, Europe, the Middle East, the Nile and West Africa grow most; the steppe, the Amazon and Oceania grow least. Every region at least doubles.
- **41 cultures instead of 16** (40 regional cultures plus the Andean culture, which is not split). Each current culture becomes a *culture group* split into 2–5 regional cultures (for example, Latin West becomes Frankish, German, Italian, Iberian and English). Each new culture has:
  - its own name lists and building names;
  - 3 or more traits;
  - a unique building;
  - 2–3 unique units on top of its group's shared roster.
- **About 40 more historical realms** that existed in 1000 and are missing today, for example Burgundy, the Lombard principalities, Serbia, Wales, more Irish, Indian, Southeast Asian, African and American polities. Other new settlements go to existing realms, or are independent where history had no larger power.
- **Speed:** late-game computer turns may take up to 20 seconds (owner decision; the brief said 10). Memory and save size are measured and kept reasonable.

## Owner decisions (29 November 2026)
1. New cities follow historical population density.
2. About 32 cultures (this plan proposes 41; see below).
3. About 40 more historical realms.
4. Turn time limit raised to 20 seconds.

## Assumptions (stated; I continue unless the owner objects)
1. **41 cultures rather than about 32,** because splitting the existing groups along clear historical lines gives 40 regional cultures plus the Andean culture (the owner invited more elaborate cultures). The 16 old cultures stay as *groups*: the shared rosters, technologies and name lists keep working, and each regional culture adds its own on top.
2. **Old saves from the world map:** new settlements are added to them as they stood in 1000, by a save migration (format 11). Saves from the Mediterranean map keep working.
3. **The Mediterranean map** (regional slice) gains the new settlements inside its area, so the tutorial still fits.
4. **Provenance:** every new record is marked `estimated` ("model knowledge — needs verification") with `[U]` where uncertain. No source, page or quotation is invented.
5. **Spacing:** settlements stay at least 2 tiles (about 55 km) apart; where history had denser towns, the larger one is kept.

## The 41 cultures (group → regional cultures)
- **Latin West:** Frankish, German, Italian, Iberian, English
- **Norse-Gaelic:** Norse, Gaelic
- **Slavic-Carpathian:** West Slavic, East Slavic, South Slavic, Magyar
- **Byzantine-Caucasus:** Greek, Caucasian
- **Arab-Andalusi:** Andalusi, Berber, Arab
- **Persianate-Turkic:** Persian, Turko-Persian
- **Steppe:** Turkic steppe, Mongolic
- **Sahelian:** Mande, Central Sudanic
- **Nile and Horn:** Nubian, Ethiopian
- **Swahili and Southern:** Swahili, Southern Bantu
- **South Asia:** North Indian, Dravidian
- **East Asia:** Chinese, Japanese, Korean, Tibetan
- **Southeast Asia:** Mainland (Khmer, Mon, Burman, Thai), Vietic, Malay-Javanese
- **Mesoamerica:** Maya, Central Mexican
- **Andes:** Andean
- **Americas and Oceania:** North American, Caribbean-Amazonian, Polynesian

## Task list (milestones; each ends with tests green and a commit)
- **9-1 Culture groups in the engine.**
  - Cultures gain a `group`.
  - Rosters, technologies, names, traits and unique buildings match the culture or its group.
  - The encyclopedia shows groups.
- **9-2 The regional cultures' content:**
  - names;
  - building names;
  - 3+ traits each;
  - a unique building each;
  - 2–3 unique units each.
  - Existing settlements and realms move to their regional culture.
- **9-3 New realms:** about 40, with endonyms, capitals, heartlands, rivals and colours.
- **9-4 New settlements:** about 1,070, by region at historical density.
  - Regions are re-baked.
  - Spacing, land and port checks pass.
  - The regional slice is updated.
- **9-5 Save format 11:** a migration that adds the new settlements to old saves.
- **9-6 Performance:** measure turn time, memory and save size at the new scale, and optimise until the slowest turn in a 200-year world run is under 20 s.
- **9-7 Balance and acceptance:**
  - long runs;
  - the AI still captures and survives within the Phase 7 targets;
  - docs, checklist, report, deployment.
  - Then stop for "approved".

## Acceptance (proposed)
- At least 1,300 settlements; every region has at least twice its Phase 8 count; the distribution follows the density plan within ±20%.
- At least 32 cultures; each has its own names, 3+ traits, a unique building and 2+ unique units.
- At least 120 realms in 1000.
- All data checks pass (spacing, land, ports, references, banned terms, provenance).
- A 200-year whole-world run: no invariant failures, slowest turn under 20 s, memory under 1 GB, and a 100-year save under 3 MB compressed.
- Existing saves load (migration fixture test); all unit and browser tests pass.
