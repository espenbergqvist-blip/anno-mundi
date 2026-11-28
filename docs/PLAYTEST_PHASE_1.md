# Playtest checklist — Phase 1 (The world on screen)

Time needed: about 25 minutes. Use Chrome on your Mac.

**Where:** https://espenbergqvist-blip.github.io/anno-mundi/ (live once GitHub Pages is switched on; see the phase report). To play on your own Mac instead, follow `SETUP_GUIDE.md` Part 6 and open http://localhost:5173.

Tick each box. If anything looks wrong, write down the step number and what you saw.

## A. First look
1. [ ] Open the address. Within a few seconds you see a world map with Europe, Africa and Asia, a dark top bar reading **Anno Mundi · Summer 1000 CE · Turn 0 · 2 turns per year**, and a small world map (the minimap) in the bottom-left corner. The far south of South America shows snow (it is winter there).
2. [ ] Press **F3**. A small green box appears top-left with fps, zoom, seed and a "State hash" (16 letters and digits). Press **F3** again to hide it.
3. [ ] Open Chrome's console (**View → Developer → JavaScript Console**). There are **no red error lines**. Close the console.

## B. Moving around
4. [ ] Drag the map with the mouse. It follows the pointer smoothly.
5. [ ] Hold **D** for a few seconds: the map slides east. **A**, **W** and **S** move west, north and south. Arrow keys do the same.
6. [ ] Scroll the mouse wheel over Italy. The map zooms in towards the pointer. Zoomed in, tiles show small symbols: triangles for mountains, arcs for hills, dots for forest, and a faint grid. Blue lines along tile edges are rivers.
7. [ ] Zoom out fully. The world fills the screen from top to bottom with no empty band.
8. [ ] Drag east across the Pacific until you have gone round the world at least once. There is **no seam, gap or jump** where Asia meets America (the 180° line, near Tonga and Fiji).
9. [ ] Click anywhere on the minimap. The main map jumps there, and the yellow rectangle on the minimap shows what you are looking at.
10. [ ] Click **Legend** (bottom-left). A key of terrain colours appears; the darkest blue is "Open ocean (needs deep-water ships)". Close it with ×.

## C. Cities and their sources
11. [ ] Zoom so city names are visible. Find and click **Venice**. A parchment panel opens on the right with Venice's local name, owner (Venice), region and today's place.
12. [ ] In the panel, the **Where this comes from** section shows coloured badges: most say **Estimated**, the size line says **Game value**, and some carry a red **Uncertain** badge with a note.
13. [ ] Click **Constantinople**, **Cairo**, **Kaifeng**, **Cahokia** and **Tongatapu** (far east, in the Pacific). Each opens its own panel. Tongatapu's panel says it sits on a tiny island; the map shows it as a single land tile.
14. [ ] Count roughly: there are about 50 cities spread across every inhabited continent, including West Africa, the Americas and Southeast Asia.
15. [ ] Press **Esc** or click × to close the panel.
16. [ ] Look at the Mediterranean, Black Sea, Red Sea, Persian Gulf and Baltic: none of them contains the darkest "open ocean" blue.

## D. Turns, seasons and winter
17. [ ] Press **Enter**: nothing happens (Enter no longer ends the turn).
18. [ ] Press **T** (or click **End turn**). A large banner reads **Winter 1000 CE** with a line about the winter, then fades. Snow fades in over Scandinavia, Russia, Canada and the high mountains; the snow in the far south fades out.
19. [ ] Keep pressing **T** for a few years. Each winter the banner says whether it is mild, normal, cold or harsh. In a **cold** or **harsh** winter, Britain, France and Germany turn white too; in a harsh one, snow reaches central Japan and northern China. Summers clear the north.
20. [ ] Keep going until the top bar reads **Summer 1010 CE · Turn 20**.
21. [ ] Click **New game**, keep any seed, choose **1 turn per year**, click **Start**. The top bar reads **1000 CE · Turn 0 · 1 turn per year** and shows no snow. Press **T** 10 times: **1010 CE · Turn 10**. Then click **New game** again and start a 2-turns-per-year game.

## E. Save and load
22. [ ] Press **T** a few times (say to **Winter 1003 CE**). Press **F3** and note the first four characters of the State hash.
23. [ ] Click **Save**, type `test`, click **Save**. A message says *Saved to “test” at turn …*.
24. [ ] Reload the page (**Cmd+R**). A brand-new game starts at Summer 1000 CE.
25. [ ] Click **Load**. The list shows **test** and **autosave**. Click **Load** beside **test**.
26. [ ] A message says *Loaded “test”. State hash matches: …* and the four characters match step 22. The date and the snow are back as they were.
27. [ ] If you made saves before this update, load one: it says *upgraded from an older save format 1* and plays on.

## F. Tell us what you think (taste, not bugs)
28. Do the terrain colours and city markers feel right for the game? Anything too dark, garish or hard to read?
29. Is the map drag and zoom speed comfortable?
30. Anything about a city or name that looks wrong to you?
