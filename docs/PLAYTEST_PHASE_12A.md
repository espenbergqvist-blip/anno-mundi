# Playtest checklist — Phase 12a (the illuminated interface: look, emblems and icons)

About 25 minutes. Phase 12a lives on its own branch until you approve it, so it runs on your Mac, not on the public site.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-12a
   npm install
   npm run dev
   ```
   You should see a line with `http://localhost:5173`.
3. Open **http://localhost:5173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. The look (6 min)
1. The title screen menu is dark lacquer with gold edges and light text. This is the default look, **Lacquer and gold**.
2. Click **New chronicle**. The realm list and the realm card use the same dark panels and gold frames. Each realm in the list has its **emblem** on the left, and the card shows a large one at the top.
3. Start any realm. The top bar, the town window, Family, Technology, Diplomacy and the Encyclopedia all use the dark panels with gold edges. Windows **unfold** gently when they open.
4. Open **Settings** (the round gear button at the top right). The first line is **Look**. Choose **Vellum and gold**: every window turns to warm parchment with dark ink. Choose **Clean, with manuscript touches**: plain white panels, rounder corners, dark red headings.
5. Reload the page (Cmd+R). The look you chose stays.
6. In each look, check that all text is easy to read: buttons, the red **End turn** button, the active tab in the Encyclopedia, sliders and tick boxes.

## B. Emblems (8 min)
7. In the realm chooser, look along the list:
   - Latin Christian realms (France, England, the Holy Roman Empire) fly a **banner with a cross or star**, not a coat of arms. It is the year 1000.
   - Byzantium has a **purple and gold cross banner**.
   - Islamic realms (the Fatimids, Córdoba, the Abbasids) have a **round geometric star pattern**, with no writing.
   - Steppe realms have a **tamgha-style mark** made of simple strokes.
   - Japan has a **round crest (mon)**; Song China, Goryeo and Đại Việt have a **square seal** with no characters.
   - Realms in Africa, the Americas, South and Southeast Asia and Polynesia have **banners with textile-style patterns**.
8. In the game, your emblem is next to your realm's name in the top bar, the town window and the Family window. The Diplomacy window shows every realm's emblem.
9. On the **3D map**, capitals show their realm's emblem in front of the name. (The 2D map does not show emblems yet.)
10. If you play long enough to pass 1140, Latin realms change their banner for a **coat of arms on a shield** some time between 1140 and 1200.
11. Tell me if any emblem looks wrong or disrespectful for its culture. The open questions are listed in the report.

## C. Icons (8 min)
12. Click **Constantinople** (or your capital). The figures at the top (Population, Public order, Income) each have a small gold icon. Buildings and troops are shown as small drawn icons: walls, markets, a church, spearmen, archers, horsemen, ships.
13. Hover over a few building and troop icons: the name and what it does still appear.
14. Open **Technology**. Each technology has its own drawing (paper, compass, windmill, astrolabe, gunpowder…). Technologies you do not have are faded.
15. Open **Family** and click the ruler. Each trait has a small icon in front of its name.
16. The top bar shows a coin icon before your treasury.
17. All icons have the same simple style and are drawn in code, so they change colour with the look you chose.

## D. Nothing broke (3 min)
18. End a few turns, recruit a unit, start a building, open and close windows with the keys (F, G, K, E, R). Everything works as before.
19. Save, then load the save. It loads.

## What to send me
- **"approved"** if you are happy. I then merge to `main`, tag `phase-12a`, and the public site updates.
- Otherwise, the step number and what you saw. A screenshot helps (Cmd+Shift+4).
