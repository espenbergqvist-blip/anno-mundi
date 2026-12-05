# Playtest checklist: Phase 17d (your four requests)

About 20 minutes. Phase 17d lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Old saves still load as before.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-17d
   npm install
   npm run build
   npm run preview
   ```
   At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C**.

## A. The short campaign (8 min)
1. Click **New chronicle** and choose **Short campaign (to 1500, 18-month turns)**. The turn length box beside it now reads **1 turn per 18 months** and can't be changed. Pick **Long** again: the box goes back to 1 or 2 turns a year.
2. Start a short campaign as any realm. The top bar reads **Summer 1000 CE** and **1 turn per 18 months**; the goal reads "… by 1500".
3. End a turn: the date is **Winter 1001**. End another: **Summer 1003**.
4. Income per turn is about one and a half years' worth (compare the treasury line with a long campaign: roughly 1.5 times as much for the same realm).
5. A building that takes 2 years takes 2 turns; one that takes 3 years also takes 2 turns.

## B. Black unknown lands (2 min)
6. Start a chronicle with **Historical starting maps** ticked. The parts of the world your realm doesn't know are **black** on the big map and the minimap, in both 2D and 3D.

## C. Walking into a garrison (4 min)
7. Select one of your armies a few squares from one of your towns. Right-click the town.
8. If it gets there this turn, it **walks** along the road into the town (about one to two seconds) and then joins the garrison. If it is further away, it walks in at the end of the turn it arrives. It should no longer just disappear.
9. Try the same on the 3D map.

## D. The Thames (1 min)
10. Scroll to London in England. The Thames now runs past London **all the way to the sea** at the estuary, in 2D and 3D.

Tell me "approved", or what looks wrong.
