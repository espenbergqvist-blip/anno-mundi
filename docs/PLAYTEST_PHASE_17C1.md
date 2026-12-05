# Playtest checklist: Phase 17c-1 (the Yellow River)

About 25 minutes. Phase 17c-1 lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Old saves still load.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-17c-1
   npm install
   npm run build
   npm run preview
   ```
   At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C**.

## A. Rivers on the 3D map (3 min)
1. Start a **New chronicle** as **Song China**.
2. Zoom in on the plain north of Kaifeng. The Yellow River now winds across it as a blue river to the sea near the Shandong coast, the course of the year 1000.
3. Zoom in on any big river elsewhere, such as the Yangtze, the Ganges or the Danube. **Rivers now show on the 3D map everywhere.** Before, they were built facing downwards and were never seen from above. Tell me if you like how they look.

## B. The river changes course (15 min)
4. Start a new chronicle as **Song China**, with **Pacing: 1 turn per year**.
5. Press **T** to end turns until **1048** (48 turns). Dismiss each turn summary.
6. In 1048 a large card appears: **"The Yellow River breaks at Shanghu"**, with a picture and a sober text.
   - The turn summary lists your flooded towns, for example "The river's new course flooded Daming: 1,350 people were lost…".
   - The Chronicle has a line for it.
7. On the map, the river now runs north past Daming and Jizhou to the sea near Cangzhou. The old course to Shandong is gone, on both the 3D map and the 2D map (press **M**).
8. Open **Daming**. Under order, there is a line **"The river changed course"** (−20%). It shrinks over the next 5 years.
9. Move an army across the old riverbed: it no longer pays to cross a river there. Crossing the new course does.
10. If you have time, play on to **1128**, when the dikes are cut and the river turns south into the Huai.

If you don't want to play that far, the pictures show every course:
- `docs/mockups/phase17c/yellow_river_1000.png`
- `docs/mockups/phase17c/yellow_river_1048.png`
- `docs/mockups/phase17c/yellow_river_1128.png`
- `docs/mockups/phase17c/yellow_river_1391.png`
- `docs/mockups/phase17c/yellow_river_1495.png`

## C. Old saves (2 min)
11. Load a save from before this phase. It loads, and the river runs where it should for that save's year.

Tell me anything that looks wrong or unclear, or write **approved**.
