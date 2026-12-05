# Playtest checklist — Phase 17b-1 (war)

About 35 minutes. Phase 17b-1 lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Old saves still load.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-17b
   npm install
   npm run build
   npm run preview
   ```
   The build takes about a minute. At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Peasants (N12, 3 min)
1. Start a **New chronicle** as the **Byzantine Empire**. Open any town without barracks (or Constantinople).
2. Under **Can be recruited** you see **Peasants**: cheap (120) and weak, with their own icon. In the **Encyclopedia** (Units) they say they can be raised in any town.

## B. Attacking an empty town (your bug report, 3 min)
3. Bulgaria is at war with you from the start. Form an army in Constantinople, march north-west and right-click a Bulgarian town.
4. In the battle window your side lists your troops. If you choose **Besiege**, both sides still list their troops. Neither side says "No troops." unless it really has none.

## C. Siege works (N5, 6 min)
5. Right-click a walled Bulgarian town (Sredets is one). The window says what the walls need. For example: "The walls need 2 siege works … Besiege for 1 more turn …". **Storm the walls now** is greyed out.
6. Choose **Besiege** and attack. End the turn and right-click the town again. When the works are ready, the note is gone and you can storm.

## D. Starving a town out (N4, 8 min)
7. Click the besieged town. Its panel says **"Food lasts N more turns"**. The number drops each turn.
8. Keep the siege going (don't storm). When the food runs out:
   - the line changes to **"Starving: the town surrenders in N turns unless the siege is lifted"**;
   - the turn summary reports hunger losses.
9. A few turns later the town **opens its gates**:
   - the turn summary says "Starving … opened its gates to …";
   - the town is yours, occupied, not sacked.
10. In one of **your** towns while it is besieged, the recruit list is greyed out with **the town is besieged**.

## E. The battle window's matchups (N2, N3, 5 min)
11. Attack an enemy army that has horsemen while you have spearmen. Under **What will tell** you see, for example, "Your spears will blunt their horse." in green, and their advantages in red.
12. Storm a walled town held by archers: the list says "Their archers shoot from the walls." The battle page then tells of "Archers on the walls of …".

## F. Armies that break, and trespassing (N9, N13, 7 min)
13. **Breaking:**
    - Beat the same enemy army twice in one turn, using two of your armies. Each defeat takes stragglers away.
    - A third defeat in the same turn breaks it, unless it has over 2,400 men.
14. **Trespassing:**
    - Make peace with a neighbour while one of your armies stands in its land.
    - At the end of the turn a notice says your army has withdrawn to the nearest open ground.

Tell me anything that looks wrong or unclear, answer the question at the end of `docs/PHASE17B1_REPORT.md`, or write **approved**.
