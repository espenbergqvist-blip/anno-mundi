# Playtest checklist — Phase 12b (finding and understanding, plus your requests)

About 37 minutes. Phase 12b lives on its own branch until you approve it, so it runs on your Mac, not on the public site.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-12b
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Your requests (10 min)
1. **Blur when zoomed in.** On the 3D map, zoom right into a city with the mouse wheel. The whole screen stays sharp. Only the far edge at the very top softens a little.
2. **Governors.** Open a town and note its **Public order**. Choose a governor in the **Governor** list. Public order goes up by at least 5%, and more for a governor with high Administration. Rest the mouse on Public order: the card shows a **Governor** line.
3. **Building pop-ups.** In a town, rest the mouse on a building icon: its name and description appear. Move the mouse away: the pop-up goes. Click a building to build it, switch to another program and back, and move the mouse: no pop-up stays behind.
4. **Attacks during the turn.** Play until another realm attacks one of your armies or towns. War with a neighbour makes this quicker. After End turn, a card appears at the top with a short shake:
   - it says who attacked and where;
   - the outcome is in large letters, **green** if you held and **red** if you lost (for example "You were defeated. Thessaloniki is now under siege.");
   - below that are the losses on both sides.
   **Show on the map** jumps there, and an attacked town flashes red. **Battle report** opens the full report. **Dismiss** closes the card.

5. **Moving on after a battle.** At war, attack an enemy army that is weaker than yours. After you win, close the battle report and click your army. Its **Movement** in the army panel has dropped by a quarter, not to zero. Right-click further on: it marches on. If another enemy is within reach, right-click it to attack again in the same turn. Lose a battle, or start a siege, and the army stops for the turn.

## B. Explanations in cards (7 min)
6. Open a town. Rest the mouse on **Public order**. A card lists every part: Base, Garrison, Buildings, Faith, Tax and so on, each with its number.
7. Click the card's number to **pin** it ("Pinned" appears at the bottom). Now rest the mouse on a dotted word inside it, such as **Garrison**: a second card explains it. Inside that card, rest on **upkeep**: a third card opens.
8. On **Buildings** in the order card, a card lists each building and how much order it gives.
9. Press **Escape**: the top card closes. Click outside: the rest close.
10. Rest on **Income per turn** in the town, on your **coins** in the top bar, and on a character's **Command** or **Administration** in the Family window. Each explains where its number comes from.

## C. Outliner and ledger (6 min)
11. The **Outliner** is down the left side. It lists your armies, fleets, agents and towns, with small marks for idle, besieged, rioting or not building. Click a line: the map jumps there and opens it.
12. Tick **Only what needs attention**. Click the **◂** to fold the outliner away, or press **O**. It stays folded after a reload.
13. End a few turns, then click **Ledger** in the top bar (or press **L**). Every message of the game so far is there, by date. Try **My realm / The world**, the kinds of news, the search box and **Newest first / Oldest first**.
14. Save, reload the page and load the save. The ledger still has every message.

## D. Keys and keyboard play (6 min)
15. Press **H** for the keys list. **Settings → Keys…** opens the same window: click a row, press a new key, and the action changes. A clash swaps the two keys. **Reset to defaults** undoes everything.
16. Without the mouse: **.** and **,** go through your towns and open each one. **N** and **B** go through your armies. **M** marches the selected army: type a town's name, Tab to **March**, press Enter. **Tab** moves round any window, **Enter** presses, **Escape** closes.
17. The hint line at the bottom of the screen shows your own keys.

## E. Accessibility and motion (6 min)
18. **Settings → Interface size**: try **75%** and **200%**. Everything still fits; long windows scroll.
19. **Settings → Readable font**: every text switches to a very clear typeface (Atkinson Hyperlegible). Some rare accented letters are drawn in another font.
20. **Settings → Colour-blind-safe realm colours and patterns**: on the political map (P), realms get patterns (stripes, dots, grids) as well as colours.
21. Start a building or recruit a unit: a small **wax seal** with your emblem presses where you clicked. When your money changes, the number in the top bar **counts** to its new value.

## What to send me
- **"approved"** if you are happy. I then merge to `main`, tag `phase-12b`, and the public site updates.
- Otherwise, the step number and what you saw. A screenshot helps (Cmd+Shift+4).
