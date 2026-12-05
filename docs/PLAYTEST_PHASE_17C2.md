# Playtest checklist: Phase 17c-2 (the routes to the Americas, Tuʻi Tonga)

About 25 minutes. Phase 17c-2 lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Old saves still load.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-17c-2
   npm install
   npm run build
   npm run preview
   ```
   At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C**.

## A. Tuʻi Tonga is playable (8 min)
1. Click **New chronicle**. In the region filter there is a new region, **Oceania**. Pick it: **Tuʻi Tonga** is listed.
2. Open its realm card. You should see:
   - its play style (diplomacy) and difficulty;
   - a short tour of Tongatapu, Haʻapai and Vavaʻu.
3. Start the game as Tuʻi Tonga.
   - **Family** shows the ruler ʻAfulunga, his heir Momo and Momo's wife Nua.
   - **Ambitions** shows four: The Gateway at Heketā, The Fleet of Kalia, Lord of the Islands, and The Court at Lapaha.
   - Tongatapu's build list includes the landmark **Haʻamonga ʻa Maui** (it needs a larger town) and the new Polynesian buildings (Canoe sheds, Bark-cloth workshops).
4. Names should show their ʻokina (ʻ) and macrons (ā) correctly everywhere.

## B. Polynesian navigators sail the open Pacific (4 min)
5. Still as Tuʻi Tonga, click your fleet at Tongatapu. The fleet panel's **Open ocean** line says "can cross (deep-water skill) · the open Atlantic: beyond your ships".
6. Right-click the open sea far to the east, towards Tahiti. The route is drawn in the usual colours, with no red: these are your waters.

## C. Ships that can't cross the ocean are warned, then lost (8 min)
7. Start a new chronicle as **Córdoba** (in al-Andalus).
8. Click your fleet at Seville. The **Open ocean** line says "keeps to the coasts".
9. Right-click the sea along the coast of Portugal. The route is in the usual colours.
10. Now right-click far out in the Atlantic, west of Portugal. The route turns **red** where the coastal water ends (picture: `docs/mockups/phase17c/atlantic_beyond.png`).
11. Right-click there once: a message says **"These waters are beyond your ships: the fleet would be lost. Right-click again to sail anyway."** Nothing sails yet.
12. Right-click the same place again. The fleet sails and is **lost** where the red begins. A message says so, and the fleet disappears.
13. Start a new chronicle as **Denmark**. Click its fleet at Lund. The panel says it can cross deep water, "· the open Atlantic and the open Pacific: beyond your ships". A route round Norway to Iceland stays in the usual colours (it is far: hover only, no need to sail). A route straight out into the Atlantic, far south-west of Ireland, turns red.

## D. What you can't test by hand
These are checked by the automated tests (`tests/sim/oceanRoutes.test.ts`) and the 500-year run in the report:
- **Ocean navigation** never comes before 1300. The Latin West invents it in 1350, others learn it from them.
- With it, the open Atlantic opens; a fleet that sails west of 35° W makes the **first real crossing**, and **Atlantic contact** follows at once.
- The computer's realms may make their own crossing from 1450.
- The Norse route (Norway, Iceland, Greenland, Vínland) is open to everyone, in short legs along the coasts.
- **Cold at sea:** troops from warm lands aboard ships in the far north lose men in a cold winter.
- The Polynesian settling of Rapa Nui and Aotearoa needs Polynesian voyagers.

## Tell me
- Is the red route and the "right-click again" warning clear enough, or would you rather have a pop-up that asks "Sail anyway?"
- Does Tuʻi Tonga feel worth playing? Its starting treasury (1,100) is lower than Tiwanaku's (2,400): should it get more?
