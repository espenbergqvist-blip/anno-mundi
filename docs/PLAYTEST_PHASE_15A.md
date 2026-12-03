# Playtest checklist — Phase 15a (a realm with purpose)

About 35 minutes. Phase 15a lives on its own branch until you approve it, so it runs on your Mac, not on the public site. This phase changes how the game **plays**:
- every realm has ambitions;
- five great crises come with a warning and a choice;
- rulers remember what you did to them.

Old saves still load: their old grudges become memories.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-15a
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Ambitions (10 min)
1. Start a **New game** as the Byzantine Empire.
2. Click **Ambitions** in the top bar, or press **J**. A window lists your realm's ambitions. For each one, check that you see:
   - its title and a line of history;
   - its steps, with ▸ on the step you are working on;
   - what that step still needs, with how far along you are (for example "hold 2 of 3 …");
   - the reward, for example "coin worth 3 turns of income · +10 reputation · lasting in every town: +3% tax income".
3. Ambitions of later eras are greyed and say **"Opens in 1150"** or **"Opens in 1350"**. All the others are open at once. You do not pick one.
4. Find an easy first step (often a building, for example a landmark in your capital). Build it, then end turns until it is finished. The turn summary should say **"Ambition "…": … — done."** In the window, the step now has a ✓.
5. Press **Escape** to close the window.
6. Try one other realm (for example Song, Ghana or the Toltec). Each of the 33 realms you can choose on the front page has 4–5 ambitions of its own. Every other realm gets general ones, such as a great city, a rich treasury or a lasting alliance.
7. Compare: `docs/mockups/phase15a/ambitions.png`.

## B. What the others want (5 min)
8. Open **Diplomacy** (G) and click a few neighbouring realms. Under each one:
   - **"Wants: …"** lists the towns their ambitions name, if they have any. The computer now marches on those towns and picks wars over them more readily, so this tells you where trouble will come from.
   - A line describes how their ruler holds grudges and remembers kindness, for example "Their ruler is vengeful: grudges fade slowly. Kindness is long remembered."

## C. Rulers with memory (8 min)
9. Declare war on a neighbour, take one of its towns, then make peace.
10. Open Diplomacy and click that realm. It should **remember**, for example:
    - "You declared war on them (1003).";
    - "You took Serres from them (1004)."
    Each memory has a number (how much it lowers their attitude now). The numbers shrink year by year, faster for a forgiving ruler and slower for a vengeful one.
11. Give a gift to another realm (a coin payment in a deal) and check that it remembers the gift (+).
12. When a realm gets a new ruler, its memories shrink by about a third: a new ruler lets part of the old quarrels go.

## D. Era crises (10 min)
In a real game the crises come in their historical windows:
- the Seljuk horsemen in the 1030s–1060s;
- the call to the crusade in the 1090s;
- the Mongol storm from about 1200;
- the cold years from about 1290;
- the Great Mortality in the 1340s.

So that you need not play 200 years to see one, there is a test shortcut.

13. Start a **New game** as **Liao** (in north China).
14. Open Chrome's console:
    - press **Cmd+Option+J**;
    - if Chrome asks, type `allow pasting` and press Enter.
15. Paste this line and press Enter:
    ```
    __anno.crisis('mongol_crisis')
    ```
16. A card **"A storm on the steppe"** appears, with its picture. Check that it shows:
    - the warning;
    - "Your lands lie in its path. It is expected in …";
    - three choices: **Trust in what we have** (free), **Raise the walls and the levies** (costs turns of income) and **Send envoys of submission** (free; you will pay a yearly tribute and keep the peace).
    - Choices you cannot afford are greyed.
17. Click **Raise the walls and the levies**. The card closes, your treasury drops, and your towns in the region gain defenders.
18. End turns until the year it named (or press **T** a few times). When the storm breaks:
    - a new Mongol realm appears, but not in a town of a realm that fortified;
    - realms that submitted are at peace with it and pay tribute;
    - everyone else in its path is at war with it;
    - the turn summary tells you, and while it rages the horde grows stronger every year.
19. Try the other crises the same way in fresh games:
    - `__anno.crisis('crusade_crisis')` as France (a Latin realm is *called*: send knights or stay home);
    - `__anno.crisis('plague_crisis')` as Venice (close the ports, or pay for physicians and hospices);
    - `__anno.crisis('cold_crisis')` as Denmark (build granaries).
20. If you ignore a card (**Decide later**), the free first answer is taken when the crisis breaks, and the turn summary says so.
21. Compare: `docs/mockups/phase15a/crisis_card.png`.

## E. Tell me
- Do the ambitions feel like goals worth chasing? Are any too easy or impossible?
- Is "Wants:" in Diplomacy useful?
- Do crises feel brutal enough, or too brutal? (They are softened on Easy.)
- Anything confusing in the wording.

When you are happy, write **"approved"**.
