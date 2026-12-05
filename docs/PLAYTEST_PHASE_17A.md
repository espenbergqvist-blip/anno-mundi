# Playtest checklist — Phase 17a (the minor fixes)

About 35 minutes. Phase 17a lives on its own branch until you approve it, so it runs on your Mac, not on the public site. Old saves still load.

## Start the game on your Mac
1. Open **Terminal** (Cmd+Space, type `Terminal`, press Enter).
2. If an older copy of the game is still running in a Terminal window, press **Ctrl+C** there first.
3. Paste these lines one at a time and press Enter after each:
   ```
   cd ~/anno-mundi
   git checkout phase-17a
   npm install
   npm run build
   npm run preview
   ```
   The build takes about a minute. At the end you should see a line with `http://localhost:4173`.
4. Open **http://localhost:4173** in Chrome. When you are finished, go back to Terminal and press **Ctrl+C** to stop the game.

## A. Unit icons (M1, 5 min)
1. First, open the picture `docs/mockups/phase17a/unit_icons.png`. It shows all 53 troop and ship drawings, with how many units use each.
2. Start a **New chronicle** as the **Byzantine Empire**. Open Constantinople. Under **Can be recruited**, look at the icons:
   - Toxotai have a recurved (composite) bow;
   - Menavlatoi have a pike;
   - the Dromon has a galley with two rows of oars.
3. Recruit one unit. Its icon under **In training** is the same.
4. If you like, start games as **England** (longbowmen), **Song China** (fire lances, crossbows) or the **Toltecs** (obsidian-edged clubs, atlatls) and compare. The full list is in `docs/PHASE17A_UNIT_ICONS.md`.

## B. Relation label and war card (M13, M2, 4 min)
5. In the Byzantine game, click a Bulgarian town (Ohrid, west of Thessalonica). Beside **Negotiate** there is a coloured label, for example **At war**. Click a Venetian or Rus' town: the label says **At peace** or **Alliance**.
6. Press **G** for Diplomacy, choose **Venice**, click **Declare war** and confirm. A **big red war card** appears with the war drum. It names Venice and anyone drawn in. Click **Dismiss**: it's now a solid button with a gold border (M7).

## C. Notices and fallen realms (M8, M9, 4 min)
7. End a few turns. When a town changes hands near you, the notice at the top right has a **Show on the map** button. Click it: the map moves there.
8. You may not see a realm fall in a short test. If one you've met is destroyed, a large card appears with its emblem greyed out, its name struck through and who destroyed it.

## D. Sri Lanka and the snow (M5, M4, 7 min)
9. Start a **New chronicle** as the **Chola Empire**. Move the map to the southern tip of India (or open Rameswaram from the town list).
10. Between India, Rameswaram island and Sri Lanka you see a **sand and rock causeway**, on the flat map and on the 3D map.
11. Form an army in Rameswaram (or Madurai) and right-click a spot on Sri Lanka. The planned route walks over the causeway.
12. The bridge breaks in **1480**, which a test checks. You don't need to play that far.
13. **Snow:** end turns until a **winter** turn. Look at Central Asia and the Russian steppe: the snow edge now curves and wiggles instead of running in a straight line. Next winter it lies a little differently.

## E. Fleets and sieges (M12, M6, 8 min)
14. **Fleets:**
    - Find one of your fleets and an enemy fleet you can see. You may need to declare war on a sea power near you.
    - Select your fleet and **hover** over the enemy fleet: the route shows an attack mark.
    - **Right-click** it: your fleet sails up and the **attack window** opens with the odds and the stances. Attack.
    - A **battle report** opens: a sea battle, with waves in the picture and an account of the fight.
15. **Besiege, then storm:**
    - Move an army next to an enemy town and choose **Besiege**.
    - Right-click the town again in the same turn. The battle window now offers the assault, with a note that you can storm because you began the siege this turn. Attack.
    - Try once more: it's refused, because the army has used its turn.

## F. Towns and saves (M10, M11, M14, 5 min)
16. **Temples:** open a town that already has a place of worship (a church in Constantinople, for example). In the build list, another faith's temple is greyed out with the reason **a place of worship of another faith stands here**.
17. **Idle towns:** the idle-towns button (and the list on the left) no longer lists towns that have nothing left to build.
18. **Saves:**
    - Click **Save** (the disk icon). The name is filled in, like `1000-Summer-Byzantine Empire`. Save.
    - Click **Save** again: the name now ends in **-2**.
    - Type the first name back in: a warning says it will replace the existing save.

## G. Merging armies (M3, 2 min)
19. Form two armies next to each other in one town's area. Select one and right-click the other.
    - **2D map:** the first army glides along its route and joins the other.
    - **3D map** (switch in Settings): it marches there before it disappears, instead of vanishing on the spot.

Tell me anything that looks wrong or unclear, or write **approved**.
