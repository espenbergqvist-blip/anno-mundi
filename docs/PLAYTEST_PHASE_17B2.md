# Playtest checklist — Phase 17b-2 (world and wealth)

About 40 minutes. Phase 17b-2 lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Old saves still load.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-17b-2
   npm install
   npm run build
   npm run preview
   ```
   The build takes about a minute. At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Battles where troop types count (5 min)
1. Start a **New chronicle** as the **Byzantine Empire**. Bulgaria is at war with you.
2. Form an army with **spearmen** and attack a Bulgarian army that has **horsemen**. The battle page shows the spearmen holding the horse. Losses now fall on more than one company: blows that destroy one company carry on to the next.

## B. Storming walls (your request, 5 min)
3. Right-click a walled Bulgarian town that has defenders, with an army of only foot soldiers. **Storm the walls now** is greyed out, and the window says how many turns of siege you need. It is always at least one, even for a palisade.
4. Choose **Besiege**, end the turn, and try again. Once the works are ready you can storm.
5. (Optional) Start as the **Chola** or **Pala** realm, which have **war elephants**. An army with elephants may storm a palisade at once. The window says "bring siege engines or war elephants".

## C. Content and rioting towns (N10, 5 min)
6. Zoom in on one of your calmest towns:
   - Its panel says **"Content: the people are cheerful"** under order.
   - On the 3D map it has strings of coloured bunting, lanterns and a warm glow.
   - With sound on, close in, you hear a livelier crowd.
7. Raise the tax to the highest in a small town until it riots (or wait for one). It shows fires in the streets, dark smoke and a pulsing orange ring. You hear an angry crowd that swells and falls. On the 2D map (press **M**) it has a flame mark; content towns have a little string of bunting.
   - If no town riots, the pictures are in `docs/mockups/phase17b/riot.png`, `riot_far.png` and `content.png`.

## D. Weather (N6, N7, N8, 8 min)
8. **Storms at sea:** sail a fleet across open ocean for a few turns. Now and then the turn summary says "A storm at sea struck your fleet: 1 of 4 ships lost…". A fleet waiting in one of your own harbours is safe.
9. **Cold:**
   - Play a realm from a warm land, such as the **Fatimids** or the **Byzantine Empire**, and march an army north into the snow in a cold winter. The turn summary says "The winter is hard on your troops from warmer lands: N men were lost to the cold".
   - Losses are smaller inside one of your own towns.
   - After three winters in the snow the same troops stop losing men.
10. **Sandstorms:** keep an army in the desert for several turns. Rarely, the summary says "A sandstorm struck one of your armies in the desert". Desert realms' troops lose far fewer men.

## E. Culture flair (N1, 7 min)
11. Open the **Encyclopedia** → **Buildings** and **Units**. Each culture of a playable realm has new entries, for example:
    - England: **Wool staple**, **Arrayed Longbowmen**;
    - Song China: **Huìmín pharmacy**;
    - Kanem: **Kanembu javelin horsemen**;
    - Tiwanaku: **Qullqa storehouses**.

    Each has an icon and a short description.
12. Start as **Venice** or **Japan**, open a town, and look under **Can be built**. The new unique buildings appear when the town is big enough.

## F. Wealth (N11, 5 min)
13. Play 20–30 turns as a big realm (the **Song** or the **Buyids**). Hover over your treasury in the top bar. A new line, **"Size of the realm (soldiers cost more)"**, shows the extra upkeep of a large realm.
14. In a town, the third and higher levels of a building cost a little more than before (the Encyclopedia shows the new prices).
15. On **Hard** or **Very hard**, the computer keeps larger garrisons, fields more armies and fights up to three wars at once.

Tell me anything that looks wrong or unclear, or write **approved**.
