# Playtest checklist: Phase 17c-3 (starting maps of the known world)

About 20 minutes. Phase 17c-3 lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Old saves still load, and they keep the whole world known.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-17c-3
   npm install
   npm run build
   npm run preview
   ```
   At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C**.

## A. The option (2 min)
1. Click **New chronicle**. Under the start options there is a new box, **Historical starting maps**, already ticked. Hovering it explains it: each realm starts knowing only the world its people knew in 1000, and it is fixed for the game.
2. The **New game** window in a running game (top bar, **New game**) has the same box.

## B. León's world (6 min)
3. Start a chronicle as **León** with the box ticked.
4. Zoom right out (mouse wheel). You should see:
   - Europe, the Mediterranean, North Africa and the Near East as usual (Jerusalem and the pilgrim road are known);
   - everything else (China, India, most of Africa, the Americas) as blank **pale vellum**: no coasts, no names, no town markers, no rivers or trees;
   - the minimap blank in the same places.
5. Hover over the blank vellum: no region card appears.
6. Open **Diplomacy**: only realms you know are listed (no Song, no Toltecs).
7. Tamentit, an oasis town in the Sahara, shows as a small known patch on its own: León knows it from the Saharan trade, not the desert around it.

## C. The other side of the world (4 min)
8. Start a new chronicle as the **Song dynasty**. East Asia, Tibet, Central Asia and India are known; Europe, Africa and the Americas are blank.
9. Switch to the **3D map** (Settings, the cog button, Map: 3D). The unknown is one flat pale colour: no coastline or mountains show through (picture: `docs/mockups/phase17c/song_3d_known.png`).

## D. Learning the world (6 min)
10. As León, send your army south through al-Andalus towards the Sahara. As it moves, the land it sees becomes known and stays known (darker "out of sight" once it leaves).
11. Open **Diplomacy** with a realm you know well (for example Córdoba) and offer **Share maps** (in the deal's items). If they accept, you know everything they know: much of the Islamic world appears at once.

## E. Without the option (2 min)
12. Start a chronicle with the box **unticked**: the whole world shows as before.

## What you can't test by hand
Checked by the automated tests (`tests/sim/knowledge.test.ts`) and the 500-year run in the report:
- no realm of the Old World (but the Norse) knows the Americas at the start, and none of the Americas knows the Old World;
- the computer only declares war on, and besieges, towns it knows;
- knowledge only grows, and the save keeps it.

## Tell me
- Is the pale vellum right for the unknown, or would you like an old-map look (sea monsters, "terra incognita" lettering)? That would be a later art job.
- Should Latin Christendom know a little more (India by hearsay, for example), or is it right that it starts small?
