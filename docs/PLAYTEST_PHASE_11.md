# Playtest checklist — Phase 11 (sound and the front door)

About 35 minutes. **Wear headphones or turn the sound up.** Phase 11 lives on its own branch until Phase 10 is approved, so it runs on your Mac, not on the public site.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-11
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. The title screen (6 min)
1. The page opens on a gilded title, **Anno Mundi**, over a slow camera flight across the world: Constantinople, Baghdad, Cairo, Córdoba, Kyiv, Samarkand, Kaifeng, Heian-kyō, Chichén Itzá and more. The flight shows no labels, signs or borders.
2. Click anywhere once. The sound starts: quiet title music, plus wind or sea depending on what the camera is over. Browsers allow no sound before your first click.
3. The menu shows **New chronicle**, **Hot-seat**, **Load a saved game**, **Settings**, **Encyclopedia** and **Credits**. Each one makes a soft sound when clicked.
4. **Credits** now lists the Metropolitan Museum's pictures and the two fonts.

## B. Choosing a realm (8 min)
5. Click **New chronicle**. A list of realms appears on the left and a card on the right, and the map stays live behind them.
6. Try the **Region**, **Faith** and **Play style** filters and **Sort** (by name, difficulty or size). Choose *The Islamic West*: Córdoba appears and Byzantium disappears.
7. Click a realm, for example the **Fatimids**. The camera flies to its capital. The card shows:
   - three short paragraphs of history;
   - strengths and dangers;
   - difficulty pips;
   - a play style;
   - an ambition;
   - a grey **Estimated** label (the text is from model knowledge and needs checking).
8. Click a town on the map: its owner is chosen, if that realm is playable.
9. The music changes to the realm's part of the world. Compare Byzantium, the Chola, the Song and the Mexica — each should sound different.
10. Leave **Show me my lands first** ticked and press **Begin the chronicle**.

## C. Loading, tour and first turn (6 min)
11. A loading screen shows a museum picture: a Qur'an folio, an astrolabe, a Chola bronze, an Inca tunic and so on. Each picture comes with a title, a short text and its museum credit.
12. The **opening tour** flies low over two to four of your realm's places, with a caption at each one. **Skip** ends it at once.
13. The game starts at your capital. The top bar and End turn now appear.

## D. Sound in play (10 min)
14. **Zoom in close** over a town: you hear the market, a smithy and animals. A port adds water and gulls. Zoom far out: only wind and sea remain.
15. Move over a **desert**, a **forest** and the **sea**: the ambience changes with the land. In winter turns, northern lands sound colder.
16. Near a town of a given faith at province zoom, you may now and then hear a **distant** sacred sound:
    - church bells (Christian);
    - a call to prayer (Muslim);
    - a temple bell (Buddhist);
    - a gong (Hindu or Jain).

    These sounds are short and rare: at most once a minute or so.
17. Building (a stamp), recruiting (a drum), marching orders, tax changes (coins), treaties (a quill), war (a horn) and peace (a bell) each have their own sound. An order the game refuses gives a low "no" sound.
18. **End turn**: a handbell rings, and a page turns when the new turn begins.
19. Declare a war: the music becomes tenser. Under siege it changes again.
20. After a battle report, a short **sting** plays: rising if you won, falling if you lost, and bigger for big battles.

## E. Settings and Continue (5 min)
21. **Settings → Sound** has sliders for **Volume**, **Music**, **World sounds** and **Interface**. (**Narration** is greyed out: it comes in a later phase.)
22. Move **Music** to 0: the music stops and the ambience stays.
23. Untick **Bells and calls to prayer near towns**: bells and calls to prayer stop.
24. **Listen to a region's music** lists the 11 musical regions. Choose one and listen.
25. Switch to another window: the game falls silent, and the sound comes back when you return. You can turn this off with **Silent when the game is in the background**.
26. End a turn, then reload the page. The title now shows **Continue** with the date and turn of your autosave. Click it: you are back in the game in one click.
27. **Hot-seat** from the title: click two realms. Both fill seats, and **Begin the chronicle** becomes active.

## What to tell me
- Which regions' music you like and which you don't (please name them).
- Whether any ambience or sacred sound is too loud, too frequent, or wrong for the place.
- Any realm card whose history text looks wrong to you.
- Anything that felt slow: the title flight, the loading or the tour.
