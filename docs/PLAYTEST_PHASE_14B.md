# Playtest checklist — Phase 14b (things that move)

About 30 minutes. Phase 14b is built on top of 14a and lives on its own branch until you approve it, so it runs on your Mac, not on the public site. You can playtest 14a and 14b together on this branch: everything in `docs/PLAYTEST_PHASE_14A.md` is here too. Everything in this phase is on the 3D map and changes only how the world looks. No game rule changed.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-14b
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Marching armies (8 min)
1. Start a **New game** as the Byzantine Empire. Zoom in close (mouse wheel) on Constantinople.
2. Click Basil II's army, then right-click a spot a few tiles away on land. The army should **walk there** along its route over 1–4 seconds instead of jumping, turned the way it goes.
3. While it walks, look for:
   - **dust** rising behind it on dry ground;
   - its **flag**, which always faces you, with the Byzantine emblem on the cloth (turn the camera with **[** and **]** to check).
4. Give an order that crosses a river. While crossing, the army rides on a small **boat**.
5. Press **T** to end the turn. The computer's armies you can see also walk their routes instead of jumping.
6. In a northern winter turn (end turns until the snow comes), march an army over snow: it leaves **dark marks in the snow**.
7. Move your fleet (the "Fleet of 3" at Constantinople) a few tiles out to sea: it sails along its route and leaves a **white wake**.
8. Compare: `docs/mockups/phase14b/marching.jpg`.

## B. Siege camps (4 min)
9. Take an army next to an enemy town and choose to besiege it (or wait for the computer to besiege one of yours).
10. Zoom in on the besieged town. Around it you should see:
    - rows of tents and round pavilions, with pennants in the besiegers' colour;
    - smoking campfires;
    - two or three siege engines facing the walls.
11. Far out, the red warning ring marks the siege. Close in, the ring fades so the camp shows.
12. Compare: `docs/mockups/phase14b/siege_camp.jpg`.

## C. Ships, wakes and wildlife (6 min)
13. Ships now look different by region. Look at fleets and trade ships (the **Trade** button shows trade routes):
    - dromons around Constantinople;
    - cogs in the Latin west (France, the North Sea);
    - outrigger canoes in South-East Asia and the Pacific;
    - longships, galleys, dhows and junks elsewhere, as before.
14. Moving ships leave foam wakes.
15. Zoom in close over:
    - a marsh, river mouth or coast (for example the Nile delta or Bengal): **flocks of birds** wheeling;
    - the steppe north of the Black Sea, or grassland in India: **herds** of horses, cattle or sheep grazing;
    - a coastal town (for example Thessaloniki): **fishing boats**, some at anchor and some working along the shore.
16. None of this appears when you are zoomed out, on Low graphics, or in land you cannot see.
17. Compare: `ships_bosporus.jpg`, `ships_gallery.jpg`, `trade_ships.jpg`, `nile_delta_birds.jpg`, `wetland_birds.jpg`, `steppe_herds.jpg`, `grassland_herds.jpg`, `fishing_coast.jpg`.

## D. Event cinematics (8 min)
18. After a turn, if something great happened, the camera flies there for about 5 seconds, with black bars at the top and bottom and a caption. This happens at most once a turn, the most important first:
    - your capital is taken;
    - you take another realm's capital;
    - your realm has a new ruler;
    - one of your towns becomes a great city;
    - a world event (for example the Schism of 1054, over Constantinople);
    - a comet or a new star in the sky (Halley's comet in 1066, 1145, 1222, 1301, 1378 and 1456; the new star of 1054). The sky darkens and the comet or star appears above the caption.
19. While it plays, the turn summary and other cards wait. They appear when it ends.
20. **Skip it:** press **Escape**, or click anywhere. The camera stops and the summary appears.
21. **Switch them off:** **Settings** (the round gear button at the top right) → in the 3D section, untick **Fly to great moments (cinematics)** → Done. End a few turns: no cinematic plays. Tick it again to switch them back on.
22. Great moments are rare in the first turns. To see one straight away, in the running game:
    1. Press **Cmd+Option+J** in Chrome. A panel (the console) opens at the side or bottom.
    2. Paste this line and press Enter: `__anno.cinematic([], 1065, 1066)`. You should see the comet of 1066 over your capital. (If Chrome asks you to type "allow pasting" first, type it, press Enter, and paste again.)
    3. Paste this line and press Enter: `__anno.cinematic([{ type: 'WorldEvent', event: 'schism_1054', faction: null, settlement: null }])`. You should see the Schism of 1054 over Constantinople.
    4. Close the panel with **Cmd+Option+J**.
    Pictures of both: `cinematic_comet.jpg` and `cinematic_schism.jpg`.

## E. Speed (3 min)
23. Pan around at different zooms and end a few turns. It should feel as smooth as Phase 14a.
24. **Settings** → **Graphics** → **Low (for slower computers)**: no birds, herds or fishing boats, no dust. Switch back to **Automatic**.

## What to tell me
- Do the marching, the camps, the ships and the wildlife look right? Anything too big, too small, too fast or too slow, with the place and zoom.
- Are the cinematics welcome, too frequent, or too long?
- Write **approved** when you are happy. I will then merge 14a and 14b to `main`, tag `phase-14a` and `phase-14b`, and deploy.
