# Playtest checklist — Phase 13b (battle pages, "while you waited", the Chronicle)

About 30 minutes. Phase 13b lives on its own branch until you approve it, so it runs on your Mac, not on the public site.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-13b
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. "While you waited" (5 min)
1. Start a **New game** as the Byzantine Empire on **Normal**. Press **T** to end a few turns.
2. In the turn summary, the old "Elsewhere" list is now called **While you waited**.
   - News that matters to you comes first: wars on you and your allies, then your neighbours, then great events far away.
   - The top three lines are in bold with a coloured edge on the left.
   - The filter **Most important** (the default) hides distant small news; **All** shows everything.

## B. Battle pages (10 min)
3. Attack something. The quickest way: select an army near Bulgaria (for example at Thessalonica), right-click a Bulgarian town or army, and confirm the attack.
4. When the battle is over, its **battle page** opens by itself. You should see:
   - a name such as "The Battle of …" (sometimes "the Ford at …" when a river was crossed, or "The Storming of …" for a town);
   - a hand-drawn plan of the field that plays back the battle round by round (press **Play** or drag the **Round** slider); the blocks shrink as men fall;
   - both commanders' portraits, the losses, and a few sentences about the turning points.
5. When the computer attacks you, the attack card has a **Battle report** button that opens the page of that battle; battles in the turn summary have **Read the report**.
6. Battles between other realms do not get a full page (your decision 2b); they appear as one line.

## C. The Chronicle (12 min)
7. Play 10–20 turns (hold **T**, or press it repeatedly).
8. Press **Y**, or click **Chronicle** in the top bar. The Chronicle opens as a book:
   - chapters by reign, each with the ruler's portrait and a large first letter;
   - entries in an old annal voice: "In the year 1003, in the spring, …", with wars, peaces, marriages, births, great battles, captured towns, plague, world events and your achievements;
   - years are plain numbers, no "AD" (faith-neutral calendar, your decision 1b).
9. **Obituaries.** When your ruler dies, their chapter closes with an obituary page. To see one sooner, pick a realm with an old ruler, or keep ending turns. A sample is in `docs/mockups/phase13b/obituary.png`.
10. **Save and reload:** press **V** to save, reload the page, load the save from the title screen, and open the Chronicle again. The text is the same, word for word.
11. **Export:** in the Chronicle, click **Export**. A printable page opens in a new tab. In Chrome, press **Cmd+P** and choose **Save as PDF** to keep it. **Save as web page** downloads the same page as a file.

## D. Older saves (1 min)
12. A save from before this phase still loads; its Chronicle starts from the turn you load it.

## What to send me
- **"approved"** if you are happy. I then merge to `main`, tag `phase-13b`, and the public site updates.
- Otherwise, the step number and what you saw. A screenshot helps (Cmd+Shift+4).
