# Phase 17c-2 report: the routes to the Americas (J4) and Tuʻi Tonga

Branch: `phase-17c-2`. Built and tested on 5 December 2026. It is not on the public site yet: that happens when you approve it.

## What was built
- **Waters beyond your ships.** The open sea, more than 400 km from land, now belongs to whoever can sail it:

  | Water | Who may sail it |
  |---|---|
  | The open Atlantic (between Europe/Africa and the Americas) | Realms holding **Ocean navigation** |
  | The open Pacific (Polynesia and the ocean east of Asia) | **Polynesian** realms (Tuʻi Tonga, Tuʻi Manuʻa, Viti) |
  | Other open ocean (the Indian Ocean, for example) | Realms with deep-water skill, as before |
  | Coastal water everywhere | Everyone, as before |

  The rules are in `data/map/ocean_routes.json`.
- **The four routes to the Americas:**
  1. **The Norse route** (Norway, Iceland, Greenland, Vínland) stays open to everyone, because it runs in short coastal legs.
  2. **The Bering route** (Chukotka to Alaska and down the coast) is also coastal and open to everyone.
  3. **Across the Pacific:** Polynesian navigators only.
  4. **Across the Atlantic:** only with Ocean navigation.
- **Warned, then lost:**
  - The computer never sends ships into waters beyond them.
  - If you hover over a place you can only reach through such waters, the route turns **red** from where the danger starts (picture: `docs/mockups/phase17c/atlantic_beyond.png`).
  - The first right-click only warns: "These waters are beyond your ships: the fleet would be lost. Right-click again to sail anyway."
  - A second right-click sails, and the fleet is lost with everyone aboard where the red begins.
  - The fleet panel's "Open ocean" line names the waters beyond your ships.
  - Armies sailing by sea lane, and diplomatic contact by sea, follow the same rule.
- **Ocean navigation:** the Latin West invents it in **1350**, and others learn it from them. **Nobody can have it before 1300**, whatever their contacts. The data checks refuse any date earlier than that.
- **Atlantic contact needs a real crossing:**
  - It fires at once when a fleet of a realm holding Ocean navigation sails the open Atlantic west of 35° W. This can happen any time from 1300.
  - Computer realms with the technology and an Atlantic port may make their own crossing from 1450, as before. You must sail it yourself.
  - The Norse route never counts.
- **Polynesian settling** of Rapa Nui and Aotearoa now needs Polynesian voyagers. Before, the island was settled by "independent" settlers even when no Polynesian realm was left.
- **Cold at sea:** troops from warm lands aboard ships north of 55° N (or south of 55° S) in a cold or harsh winter lose men, like troops in the snow, until they are used to it. Crews are left alone.
- **Tuʻi Tonga is playable,** in a new **Oceania** region on the title screen:
  - a ruling family: ʻAfulunga, his heir Momo, and Nua;
  - a landmark: Haʻamonga ʻa Maui, the stone gateway;
  - 3 realm traits and 2 realm events with pictures;
  - a realm card with a tour;
  - 4 ambitions;
  - Polynesian buildings, traits and units, matching the other cultures from 17b-2.

## History
- All of this is my best estimate, marked "estimated" with "model knowledge — needs verification". The details and alternatives are in `docs/HISTORY_NOTES.md`.
- For Tonga I opened three Wikipedia articles: "Tuʻi Tonga", "Haʻamonga ʻa Maui" and "Tongan Empire".
- **Uncertain points (`[U]`):**
  - the exact edges of the two ocean boxes, and the 35° W crossing line;
  - 1350 for Ocean navigation (the old value was 1420);
  - who ruled Tonga in 1000;
  - the trilithon's date.

## Test results
- 107 test files, 814 tests, all pass. Lint, formatting, type checks and data validation pass.
- **New tests** (`tests/sim/oceanRoutes.test.ts`) check:
  - the boxes cover the open oceans but not the Norse or Bering coasts;
  - each realm sails only its own waters (León, León with Ocean navigation, the Chola, Tuʻi Tonga, the Norse);
  - a direct crossing without the ships is avoided by the computer, warned in the preview, and loses the fleet;
  - with Ocean navigation the crossing works and brings contact; without one, a human realm gets no contact;
  - the Norse route from Norway to Vínland needs no open ocean;
  - Tonga can reach Rapa Nui, the Chola can't;
  - Rapa Nui is settled only if Polynesian voyagers exist;
  - Ocean navigation never comes before 1300, and arrives in 1350;
  - cold at sea in winter, but not in summer or a mild winter.
- **Save format unchanged** (20): a crossing is remembered like other world-event flags. The golden hash is unchanged.

## Performance (brief §10)
- **A whole-world, all-computer game from 1000 to 1500 (1,000 turns) ran with no rule failures.**
  - The average turn took 0.45–0.9 seconds per hundred turns, and the slowest 1.5 seconds.
  - Memory used was 866 MB.
- **In that game:**
  - Tuʻi Tonga settled Rapa Nui in 1162 and Aotearoa in 1251.
  - Ocean navigation appeared in 1350 (first in Burgundy).
  - Atlantic contact came in 1464, by the Barghawata of Morocco, who had learned the technology and held the Atlantic port of Tamesna.
  - No computer fleet was ever lost in forbidden waters.
- **The smaller regional game, 1000–1500:** contact came in 1462, by Córdoba, again with no rule failures.

## Known issues
- **Oceania reuses the Americas music** for now.
- **Tuʻi Tonga starts with 1,100 coin**, less than Tiwanaku's 2,400. Tell me if it should get more.
- **The computer's Atlantic crossing from 1450 isn't a fleet you can see.** It happens inside the Atlantic contact event.
- **Who makes contact:** any computer realm with Ocean navigation and one of the listed Atlantic ports can make contact. In the test game it was the Barghawata of Morocco, not an Iberian realm. Tell me if only Latin realms should.

## Deviations
- **The warning is a second right-click, not a pop-up.** This keeps the game moving. Tell me if you'd rather have a pop-up.
- **Atlantic contact for computer realms:** the computer doesn't explore, so its realms keep their old way to contact, but only from 1450 and never for human realms.

## Next
When you approve:
1. Tag `phase-17c-2`, merge to `main` and deploy.
2. Start 17c-3: starting maps of the known world (J3).
