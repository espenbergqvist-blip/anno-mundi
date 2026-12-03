# Playtest checklist — Phase 14a (a living landscape)

About 30 minutes. Phase 14a lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Everything in this phase is on the 3D map and changes only how the world looks. No game rule changed.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-14a
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Trees, shrubs and rocks (5 min)
1. Start a **New game** as the Byzantine Empire. Zoom in close (mouse wheel) on the land north of Constantinople.
2. The trees are now photographed plants (free CC0 models from Poly Haven), not simple shapes:
   - firs and spruces in the north and the mountains; broad-leaved trees in the plains; olives and cypresses around the Mediterranean; palms along the Nile; acacias in the savanna; shrubs and rocks in dry land;
   - turning the camera (the **[** and **]** keys, or Shift+drag) shows each tree from a different side; shadows fall from them;
   - land you cannot see (fog of war) veils the trees as it veils the ground.
3. Compare: `docs/mockups/phase14a/forest_close.jpg`, `nile_close.jpg`, `savanna_near.jpg`.

## B. Towns with real surfaces (5 min)
4. Zoom right in on Thessaloniki or Constantinople. Walls show stone grain, roofs show clay tiles or slate, poorer houses show thatch, plaster or mud brick. Each culture keeps its own colours; the photographs add only the texture.
5. Look at Kaifeng, Cairo and Novgorod too (use the **Encyclopedia** or drag the map). Compare: `town_close.jpg`, `cairo_close.jpg`, `kaifeng_close.jpg`, `novgorod_close.jpg`.

## C. Seasons and weather (8 min)
6. On the default pacing there are two turns a year, summer and winter. Press **T** to end the turn into winter, and watch the map:
   - over 2–3 seconds the colours move through autumn (gold and russet trees), then snow spreads outward from the coldest land, tier by tier;
   - snow settles on the tops of trees, not in their dark insides;
   - temperate land without snow turns a dull winter brown-olive.
7. End the next turn: the snow melts back and spring returns.
8. Look for, close in:
   - slow rain and overcast patches drifting over the land (most often in a northern winter and the tropical rainy season);
   - thin mist over rivers in autumn, winter and spring;
   - a faint heat haze over hot deserts in summer (very subtle);
   - in a northern winter, pan up to Scandinavia (north of about 56°): faint green-violet **northern lights** over the far north.
9. The southern half of the world has the opposite season. The tropics have only a dry-season tint.
10. Compare: `seasons_balkans_summer.jpg`, `seasons_balkans_autumn.jpg`, `seasons_balkans_winter.jpg`, `seasons_forest_winter.jpg`, `seasons_aurora.jpg`.

## D. The world remembers (8 min)
11. **A sacked town.** Take an army to an enemy town (for example a Bulgarian town near Thessaloniki). In the attack window choose **Sack (take its wealth)** instead of Occupy, and win.
12. Zoom in on that town. You should see:
    - scorched, darkened ground inside the walls;
    - burnt, roofless house shells with rubble beside them;
    - more smoke over it for the first year and a half;
    - then scaffolding as it rebuilds; after about eight years it looks whole again. The great buildings (churches, mosques, palaces, landmarks) stay standing throughout.
13. Save (**V**), reload the page, load the save: the ruins are still there.
14. **Prosperity.** A thriving town (one that has grown well towards its next size) works more fields and has more boats lying off its quay and more market stalls. A troubled one (riots, a siege, plague, or a recent sack) leaves fields fallow. Compare `thriving.jpg` and `troubled.jpg` (the same town, Thessaloniki).
15. Road traffic already grew with the value of trade (from an earlier phase): busier trade routes have more merchants and mules.

## E. Speed (3 min)
16. Pan around at different zooms. It should feel as smooth as Phase 13b.
17. **Settings** (the round gear button at the top right) → **Graphics** → **Low (for slower computers)**. Rain, mist and haze switch off, the northern lights stand still, the town photographs and the small undergrowth are not drawn. On Low the town photographs are never downloaded at all. Switch back to **Automatic**.

## What to tell me
- Do the trees, towns and seasons match the look you want (realistic, slightly painterly)?
- Anything that looks wrong, too strong or too faint, with the place and zoom.
- Write **approved** when you are happy, and I will merge Phase 14a and start Phase 14b (marching armies, siege camps, ships, cinematics, wildlife).
