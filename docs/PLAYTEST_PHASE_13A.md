# Playtest checklist — Phase 13a (a harder computer, portraits, event pictures)

About 35 minutes. Phase 13a lives on its own branch until you approve it, so it runs on your Mac, not on the public site.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-13a
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. A harder computer (15 min)
1. Start a **New game** as the Byzantine Empire on **Normal**. The text under the difficulty now says computer realms "go after any neighbour whose border is weak".
2. End turns without defending your western towns. By about 1006–1010, Bulgaria should be taking towns and a second realm (often the Kalbids of Sicily) should declare war on you.
3. **War card.** When a realm declares war, a card drops into the middle of the screen: **War is declared**, a red seal, the realm's emblem and its ruler, and a red glow at the screen's edges. It lists your allies who join you.
   - **Show on the map** jumps to their capital.
   - **Open diplomacy** opens the Diplomacy window.
   - **To arms** (or Escape) closes it.
   - If you were also attacked that turn, the attack cards appear after you close the war card.
4. Start a second game on **Easy**. Realms still declare war, but they storm unwalled towns only and besiege walled ones, giving you time to answer.
5. Optional: try **Hard**. Computer armies may strike up to three times in one turn.

## B. Portraits (8 min)
6. Press **F** (Family). Every person has a portrait; the dead are greyed. Click a person: their card shows a larger portrait.
7. Press **G** (Diplomacy). Each realm in the list shows its ruler; the chosen realm shows a large portrait with the ruler's name.
8. Your ruler's small portrait sits in the top bar. Generals show in the army panel, agents in the agent panel.
9. Start a **New game** from the title screen: the realm cards show the ruler of 1000.
10. Play some years: rulers age (greyer hair, lines), and dress changes over the centuries.

## C. Event pictures (5 min)
11. Play until an event card appears (Byzantium usually gets "A year in the Balkans" early). A manuscript-style picture sits at the top of the card.
12. When a world event happens (for example the Seljuk migration), its picture appears in the turn summary.

## D. Negotiate from a town (3 min)
13. Click a town of another realm (for example **Ohrid**, Bulgaria's capital). Next to the owner's name is a **Negotiate** button. Click it: Diplomacy opens with that realm already chosen.
14. For a realm out of your reach, the button says so at the bottom of the screen instead.

## What to send me
- **"approved"** if you are happy. I then merge to `main`, tag `phase-13a`, and the public site updates.
- Otherwise, the step number and what you saw. A screenshot helps (Cmd+Shift+4).
