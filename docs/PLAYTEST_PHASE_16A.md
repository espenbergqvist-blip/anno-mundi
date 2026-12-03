# Playtest checklist — Phase 16a (safe and installable)

About 30 minutes. Phase 16a lives on its own branch until you approve it, so it runs on your Mac, not on the public site. This phase adds:
- five rolling autosaves and recovery from a damaged save;
- installing the game as an app, and playing without internet;
- problem reports you can send as a GitHub issue;
- a credits roll;
- checks in Firefox and Safari.

Old saves still load.

This time the game runs as a **built** copy, like the public site, because offline play and installing only work there.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-16a
   npm install
   npm run build
   npm run preview
   ```
   The build takes about a minute. At the end you should see a line with `http://localhost:4173`.
3. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Autosaves (5 min)
1. Start a **New chronicle** as any realm and click **End turn** six times.
2. Click **Load** (top bar). You should see **Autosave (latest)** and **Earlier autosave 1** to **Earlier autosave 4**, each with its turn: the last five turns.
3. Load **Earlier autosave 2**. You are two turns back.
4. A damaged save cannot be made by hand, so the browser tests damage one on purpose. The game then says, in plain words, that it "could not be read", and offers the newest good autosave. Compare: `docs/mockups/phase16a/recover.png`.

## B. Install and play offline (8 min)
5. Reload the title screen (Cmd+R). Under the menu there is an **Install** button (Chrome only). Click it, then **Install** in Chrome's own box.
6. The game opens in its own window and has an icon in the Dock and in Launchpad. Close that window.
7. Wait about 10 seconds after the title screen first appears, so the game can store itself for offline play.
8. **Go offline:** in Terminal, press **Ctrl+C** to stop the game. The game is now no longer served by your Mac.
9. Open the installed **Anno Mundi** from the Dock (or reload the Chrome tab). It should start as usual. Start a game and end a turn.
   - Loading pictures and music you have not met yet may be missing offline. Everything you have already seen or heard is kept.
10. Start the game again (`npm run preview` in Terminal) when you are done.
11. To remove the installed app later: open it, then click **⋮** (top right of its window) → **Uninstall Anno Mundi**.

## C. Problem reports (5 min)
12. Open **Settings** (the gear). **Offer to report problems** is **off**. It is off by default.
13. Click **Report a problem**. A window shows the whole report before anything is sent:
    - game version, browser and graphics level;
    - scenario, seed, pacing, turn and the state fingerprint.

    It contains no names, file paths or addresses.
14. **Open a GitHub issue** opens GitHub with the report filled in. You can just close that tab: nothing is sent until you press GitHub's own **Submit** button.
15. **Download this save** saves the game as a file, which a player can attach to the issue.
16. If you tick **Offer to report problems**, the game offers this window by itself whenever something goes wrong.
17. Compare: `docs/mockups/phase16a/report.png`.

## D. Credits (3 min)
18. On the title screen, click **Credits**. The credits roll slowly over the map:
    - made by;
    - history;
    - the world map;
    - pictures;
    - lettering;
    - sound and music;
    - software.
19. Scroll with the mouse or trackpad. The roll pauses, then continues after a few seconds.
20. **All licences** opens the full licence list. **Close** returns to the roll. **Close** or **Escape** ends it.
21. Compare: `docs/mockups/phase16a/credits_roll.png`.

## E. Safari (5 min)
I tested Safari's engine automatically, but not the real Safari app. Please check it by hand:
22. Open **http://localhost:4173** in **Safari**. The title screen should appear within about a second.
23. Start a game, move the map, open a town and end two turns. Note anything that looks wrong or different from Chrome.
24. Optional: in Safari's menu bar, choose **File → Add to Dock**. The game then opens in its own window from the Dock, as in Chrome.

## F. Tell me
- **How do you want to be credited?** The roll now says "Made by: The Anno Mundi project" and "Designed by its owner and programmed with Claude, an AI model made by Anthropic." Give me a name, or keep it as it is. You can change or remove either line.
- Did installing and offline play work for you?
- Is the problem report clear? Would you want anything else in it, or less?
- Did anything look wrong in Safari?

When you are happy, write **"approved"**.
