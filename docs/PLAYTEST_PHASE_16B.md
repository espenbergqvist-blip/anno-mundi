# Playtest checklist — Phase 16b part 1 (ready for players)

About 30 minutes. Phase 16b lives on its own branch until you approve it, so it runs on your Mac, not on the public site. This part adds:
- achievements;
- the Hall of Chronicles, where finished games are kept;
- screenshot and sound tests (they run by themselves; nothing to click);
- a fairer loudness for the recorded sounds;
- the playtest kit for your sessions with new players;
- your two bug reports: the empty garrison line and the unit icons in training.

Old saves still load.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-16b
   npm install
   npm run build
   npm run preview
   ```
   The build takes about a minute. At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Achievements (6 min)
1. On the title screen, click **Achievements**. A window lists all 35, in six groups:
   - time;
   - realm;
   - war;
   - peace;
   - court;
   - towns and learning.

   All of them are visible from the start, and none is earned yet. Close it.
2. Start a **New chronicle** as any realm and click **End turn** once. A notice appears at the top right: **The first page**. Click it: the Achievements window opens with that one marked, with your realm, the year and the difficulty.
3. End another turn. The notice does not come back for the same achievement.
4. The window also opens from **Settings** (the gear) → **Achievements**.
5. Compare: `docs/mockups/phase16b/achievements.png` and `achievement_notice.png`.

## B. The Hall of Chronicles (6 min)
6. In the same game, open the **Chronicle** (top bar) and click **Place in the Hall**. The button changes to **Placed in the Hall ✓**.
7. Go back to the title screen (reload the page with Cmd+R) and click **Hall of Chronicles**. Your game is listed with:
   - a picture of your realm's part of the world, with its towns;
   - its years, turns and difficulty.
8. Click **Read the Chronicle**: the Chronicle opens in a new tab. **Save as web page** beside it downloads it.
9. Click **Remove**, then **Remove for good**. It takes two clicks so it cannot happen by accident.
10. A game that ends (victory, defeat or the year 1500) enters the Hall by itself, for every human player in it.
11. Compare: `docs/mockups/phase16b/hall.png`.

## C. Sound (5 min)
Use headphones or speakers at a comfortable level.
12. Start a game. Click around the top bar, open a town and recruit a unit, then end a turn.
13. **Listen for:** the coins, the wax seal when you give an order, and the wind on the title screen are now **softer than before**. Before, they were boosted so much that they could distort at full volume. Rain, sheep, the temple bell, the quill and the page turn are now a little **louder**. Tell me if anything now feels too quiet or too loud.
14. Open **Settings** and drag the first sound slider, **Volume**, to 0. Nothing at all should be heard, even when you end a turn. Drag it back up and the sound returns.

## D. Your two bug reports (3 min)
15. **Garrison line:** start a game and open a town. Click **Pick all** under Garrison, then **Form army**, then press Escape. Open the town again from the list on the left. Under **Garrison** it says **No troops in garrison.** on one line.
16. **Unit icons:** in a town, recruit a unit with a specific weapon (for Byzantium, **Menavlatoi**: pikes). Its icon under **In training** is the same as under **Can be recruited**. This was wrong for 97 of the 347 unit types. A test now guards it.

## E. The playtest kit (10 min, reading)
Everything for your sessions with new players is in the folder `docs/playtest/`:
- `README.md`: how a session goes, and how to clear the game's memory between players;
- `RECRUITING.md`: a note to send to people you ask;
- `SCRIPT.md`: what to watch and when to ask the two questions;
- `NOTE_SHEET.md`: one per player, for your notes during the hour;
- `FORM.md`: the player fills it in afterwards;
- `FINDINGS.md`: I fill it in from your notes.

17. Read `SCRIPT.md` and `NOTE_SHEET.md`. Is anything unclear, or too much to note while watching?
18. Print one `SCRIPT.md`, and one `NOTE_SHEET.md` and one `FORM.md` per player (or keep them on a second screen).

## F. Tell me
- Do the achievements feel right: too easy, too hard, anything missing?
- Does the Hall keep what you would want to look back on?
- Are the new sound levels fine?
- Is the playtest kit clear enough to run a session alone?

When you are happy, write **"approved"**. Then the next step is yours: at least 5 sessions with people who have never seen the game. Send me your note sheets and forms (photos or typed) when you have them.
