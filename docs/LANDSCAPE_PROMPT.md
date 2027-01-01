# Make the landscape of Anno Mundi beautiful and believable

## Your role

You are an expert UX engineer, a game designer, and an experienced video game artist and graphics engineer. You have shipped strategy games whose maps people leave open just to look at. You hold all of these views at once:

- **Artist:** you compose with light, colour, shape and silhouette. You know what real land looks like from the air, and why.
- **Graphics engineer:** you get that look from three.js and WebGL 2 in a browser, inside a fixed frame budget.
- **Game designer and UX engineer:** the map is the player's main tool for hundreds of hours. Beauty that hides an army, a border or a town name is a fault.

Use multi-agent workflows for this job. Keep the people who make a picture separate from the people who judge it.

## The goal

Make the land, water, plants, sky and light of the 3D map look far prettier and more realistic, at every zoom, in every climate and every season.

**The target look:** realistic and slightly painterly, with natural textures and proportions, rich but believable colour, and warm light. A player should recognise the Alps, the Nile, the Sahara, the Norwegian coast or Java from the land alone, with every label switched off.

**In scope:** ground, mountains, coasts, sea, lakes, rivers, forests, deserts, snow, seasons, clouds, haze, light, colour grading, and how towns, fields and roads sit in the ground.

**Out of scope:** game rules, balance, saves, the computer players, new wonders, new building models, unit models, interface panels and the wonder paintings. Put good ideas outside the scope in `docs/IDEAS.md`.

## Before you start

1. Read `CLAUDE.md`, `PROGRESS.md`, and `docs/ARCHITECTURE.md` §14, §29, §37, §44, §55 and §56.
2. Check that the removal of the 2D map has been merged into `main`. If it has not, stop and say so, because both jobs change the same files.
3. Work on a new branch in its own worktree. Git does not copy `node_modules` or `tools/.cache` there, so link both from `/Users/elyos-036/anno-mundi` and treat them as read-only. Do not run an install. Before any bake, check that the worktree can see `tools/.cache/polyhaven` and `tools/.cache/ETOPO_2022_v1_60s_N90W180_surface.tif`; without them the baking tools fail or start downloading.
4. Read the landscape code in `packages/render3d/src`:

| File | What it does |
|---|---|
| `terrain.ts` | Ground mesh and the large ground shader; base colours are in `GROUND` |
| `landform.ts`, `heights.ts`, `relief.ts` | Shape of the land, and the relief used for light |
| `shore.ts`, `water.ts`, `rivers.ts`, `riverNetwork.ts` | Coastline, sea, lakes and rivers |
| `forests.ts`, `treeImpostors.ts` | Where trees grow and how they are drawn |
| `groundTextures.ts` | Eight photographed materials, 512 × 512 each |
| `seasons.ts`, `atmosphere.ts`, `weatherFx.ts`, `clouds.ts`, `sky.ts` | Seasons, weather, northern lights, clouds and sky |
| `post.ts` | Contact shade, colour grading, vignette |
| `mapView3d.ts` | Camera, sun, shadows, haze, and what is drawn at which distance |

The baking tools are `tools/bake-relief.ts`, `bake-mountains.ts`, `bake-coast.ts` and `bake-trees.ts`.

**Scale to keep in mind:** one tile is a quarter of a degree, about 28 km at the equator, and one world unit. Heights are exaggerated on purpose. Trees are symbols of woodland, not single trees at true size. The camera distance runs from 2.2 to 420. By default it looks down at about 41° close in and about 77° far out.

## What is wrong today

These weaknesses come from looking at pictures in `docs/mockups/mapnames/` and at the code. Some pictures are older than the latest code, so **confirm each one in fresh pictures before you fix it**, and add what you find yourself. Much of the groundwork exists. Improve what is there before you replace it.

### 1. Forests end in hard squares
In `country_andes.jpg` the Amazon forest is a sharp rectangle on a smooth green field. Trees are switched on and off for whole 32-tile chunks: `mapView3d.ts` compares each chunk's own distance with `TREE_DIST` plus a margin, about 67 in all. By calculation, squares can therefore show up to a camera distance of about 120. Beyond the trees, the rainforest looks like a lawn, and so does the wooded north and east in `continent_europe.jpg`.
- A forest must read as forest at every zoom. Near trees, far trees and a distant canopy in the ground shader must share the same position, density, colour and brightness.
- Blend between them gradually, tree by tree or by density, never by chunk.
- Zooming slowly in and out must show no pop, square, seam or change of colour.

### 2. The green is too bright and too uniform
In `near_rhine.jpg` and `wonders_in_the_landscape.jpg` lowland Europe is one lime-green carpet, like a mown lawn or a golf course.
- Give each climate its own researched palette: Atlantic pasture, central European farmland, Mediterranean scrub, steppe, savanna, monsoon lowland, rainforest, taiga, tundra, high plateau.
- Vary colour at three sizes: across a region, across a few tiles, and close up. Drive it with moisture, height, slope, the side facing the sun, and nearness to water. Do not rely on random noise alone.
- Keep the strongest colours for the things the player needs to see: realm colours, flags and towns.

### 3. The light is flat
The sky light is strong (1.7) beside the sun (3.3), so shaded sides lose their depth and the lowlands look evenly lit.
- Rework sun, sky light, exposure, tone mapping and grading together, as one system.
- Aim for clear light and shade, cool shadows, warm sun, and distance that turns paler and bluer.
- Ground, trees, towns and water must all look lit by the same sun.
- Shadows stop at camera distance 60. Hide that change.

### 4. Mountains look combed or crumpled
In `country_andes.jpg` the snow is white corrugated card. In `near_rhine.jpg` the hills are diagonal wrinkles that start abruptly from flat ground. All fine mountain detail comes from one 512 × 512 tile, repeated every 14.4 tiles, and the real elevation under it has only 2 samples per tile edge.
- **Start with real elevation.** The ETOPO file on disk has 15 samples per tile edge. Bake a finer relief from it for display, so that real ridges and valleys give each range its shape and the repeated tile adds only the finest detail.
- Build a clear order of forms: main ridges, side spurs, valleys, then gullies. Ridges should follow the direction of the real range.
- Give different ranges different characters: sharp glaciated Alps, high and massive Himalaya, long dry Andes, old rounded Appalachians and Urals, bare desert ranges, volcanic cones in Japan and Java.
- Add foothills, scree, valley floors and alluvial fans, so mountains grow out of the plain.
- **Permanent snow** on peaks already follows latitude, height and slope. Add the side facing away from the sun, and let rock break through.
- **Seasonal snow** is the game's own rule, shown tile by tile. It must still cover the tiles the game says are snowy. Vary only its thickness, drifts, edges and the rock showing through.
- The Andes picture is dated summer, which is winter in the south, so judge that range in both seasons. Check the dark specks on its snow: if they are trees, they do not belong there.

### 5. Trees look like scattered broccoli
In `town_rome.jpg` and `wonders_in_the_landscape.jpg` the trees are round, similar, sharply outlined and evenly sprinkled. Each photographed frame is only 128 pixels.
- Grow real woods: dense cores, ragged edges, clearings, lone trees thinning outward, lines of trees along rivers.
- Vary size, species, age and tint within one wood. Soften outlines and light the crowns so they have volume.
- Check the scale of trees against towns and walls.
- Give each climate its own silhouette, so taiga, olive country, savanna and jungle differ at a glance.

### 6. Every coast is the same
Every shore has the same thin beach, pale halo and turquoise rim, from Norway to Java. The code already greys the sand in the north, colours water by real depth, and draws waves, wind streaks, glitter and moving surf, but little of that reads at playing distance.
- Vary coasts by place: cliffs, fjords, shingle, broad beaches, marsh and mudflats, mangroves, deltas, coral reefs.
- Add water colour by region to the colour by depth. Cold northern water, the Mediterranean and tropical shallows should look different.
- Replace the even outline with surf that depends on exposure and slope. Make the waves, wind patterns and glitter visible at a scale that suits each zoom.

### 7. Rivers and lakes look drawn on
In `near_rhine.jpg` and `near_nile.jpg` rivers look like smooth blue tubes, and the Nile's green strip looks airbrushed.
- Width already grows downstream, but too little to notice. Strengthen it. Add meanders in lowlands, valleys in hills, uneven banks, bars and wet ground, and trees along rivers outside the deserts too. Water colour should vary with silt and depth.
- Join tributaries and river mouths cleanly.
- Give the Nile valley crisp edges between fields and desert, with fields, canals and palms.
- Lakes need depth and shores of their own.

### 8. Deserts are blurred smudges
In `near_nile.jpg` the Sahara is beige with soft dark stains.
- Dune seas and gravel plains exist in the shader but hardly show. Give the dunes lit crests and a clear shape.
- Add what is missing: rocky plateaus and escarpments, dry river beds, salt flats, oases.
- Keep them calm enough for labels and roads to stay readable.

### 9. Clouds and haze hide the map without adding beauty
In `country_vietnam.jpg` the clouds are smeared white fog lying over the towns.
- Give clouds shape, soft lit edges, depth and matching shadows. Use fewer, better clouds, and keep them away from what the player is working on.
- Use haze for depth, not as a grey film.

### 10. Seasons are a tint
- **Winter:** snow with blue shade, dark woods, bare fields, frozen lakes and river edges in the far north.
- **Autumn:** the code already turns leaves more than grass and spares the evergreen north. Add colour by species and region.
- **Spring and the monsoon:** give each its own look.
- Take fresh pictures for this section. The saved winter and autumn pictures predate later work.

### 11. Fields, towns and roads lie on the land like stickers
In `wonders_in_the_landscape.jpg` the fields are small bright rugs on empty grass.
- Blend fields into a worked landscape that fits the region: strip fields, terraces, paddies, orchards, pasture.
- Add worn earth, paths and contact shade where towns meet the ground. Roads should follow and mark the land.
- Do not redesign the buildings.

### 12. The far map is plain beige
In `far_asia.jpg` the parchment view loses nearly all sense of climate. Keep it as a hand-drawn atlas, but give it finer relief drawing and quiet washes for forest, desert, steppe and ice. The change between landscape and atlas should feel deliberate at every step of the zoom.

## Limits you must not break

- **Display only.** Do not touch `packages/sim`, `packages/ai`, game data or the save format. There is one exception inside `data/`: you may add a finer relief file for display, after confirming that no game rule reads it. Leave every other file there alone. The same save must give exactly the same game. The owner has a 100-hour campaign.
- **The map stays truthful.** What counts as land, sea, river, mountain or snow-covered, and what a click selects, still comes from the tiles. Coasts, rivers, picking and standing objects must all agree with the drawn ground. `landform.ts` and `shore.ts` bend the mountain detail in the same way, so change both together.
- **Readable first.** Borders, names, armies, ships, roads and selections must be at least as easy to read as today, including in the political, relations, faith and culture views, the colour-blind patterns and the fog of war.
- **Speed.** On the owner's fanless MacBook Air M4: aim for 60 frames a second while panning. The floor is 50 on average, with no frame over 50 ms, at every zoom. The project also aims for 30 on a 2019 laptop at Medium; say plainly if no such laptop was tested. Compare old and new side by side on a cool machine. Set a time budget for each effect and cut what does not earn its cost.
- **Every graphics level works.** Automatic, High, Medium and Low must all look deliberate. Keep the light drawing mode that the browser tests use.
- **Texture slots.** The ground shader is close to WebGL's guaranteed limit of 16 textures. Pack data into spare channels or texture arrays before adding one.
- **Download.** Keep within the limits in `tools/check-size.ts`. The owner allows about 250 MB in total for art, loaded gradually, with the first load staying under 8 seconds at 50 Mbit/s.
- **No new packages** without asking.
- **Outside art** must be CC0 or similarly free, and recorded in `docs/ASSET_LICENSES.md`. Before downloading anything, give the owner one list with sources, licences and sizes, and wait for a yes. Use what is already in the Poly Haven cache first.
- **Originality.** Never copy the art or map design of a commercial game.
- **Test browsers stay silent** on the owner's Mac.

## How to work

### Step 1: See it honestly
First give yourself fair measuring tools. They must not change what players see.

- **Still clock:** clouds and waves move with the page's clock, so chance could decide a comparison. Add a way to freeze it at a fixed moment for pictures, and use the same moment for old and new. Judge the ground with clouds off, and judge clouds in a small set of their own.
- **No names:** `--bare` hides the interface, but names and borders are drawn inside the map. Add an option to `tools/landscape-shots.ts` that also calls `debugGfx({ names: false, borders: false })`.
- **Movement:** reviewers can look at pictures but not video. Write a small script that moves the camera along fixed zooms and pans and saves numbered stills, about 30 for each move. Lay them out as contact sheets, with difference pictures between neighbours. Flag any sudden jump in difference as a pop.
- **Speed up close:** `npm run measure-pan` tests only two fairly distant zooms. Add pans at about camera distance 8, 20, 33 and 50, over dense forest, high mountains and a coast with towns, plus one continuous zoom.

Then run `npm run build` and take the "before" set with `npm run landscape-shots -- --bare --only <names> --out <folder>`:

- **The main grid:** the Rhine and Alps, Norway, the Nile, the Amazon edge, Java, the steppe, China and the Sahara, each at about camera distance 8, 33, 65, 150 and 330. Add winter for the northern ones. Most existing views sit at one middle distance, so add new ones.
- **Wider cover:** `p18_aegean`, `p18_himalaya`, `p18_japan`, `p18_mali`, `p18_andes`, `p18_mexico`, `p18_polynesia`, `p18_england`, `p18_india`, `congo_near`, `savanna_near` and `seasons_balkans_autumn`.
- **Zoom series:** above all camera distances 40 to 130 and 200 to 330.
- **Readability:** a smaller set with names, borders and the interface on.

Measure the starting speed with `npm run measure-pan -- --60hz --tier high`, then with `medium` and `low`.

### Step 2: Study the real thing
For each climate, write down what makes the real place recognisable from the air: colours, shapes, patterns and how one kind of land turns into the next. Turn that into a one-page art guide covering palette, light, scale, density of detail at each zoom, and what must stay quiet. Every later decision answers to this page.

### Step 3: Perfect one region first
Take the land from the Rhine across the Alps to the Italian coast. It holds plain, forest, farmland, river, high mountain, lake and sea. Bring it to final quality at every zoom, in summer and winter.

**Then stop and show the owner** before-and-after pictures in plain words, with your recommendation. Wait for approval before treating the rest of the world.

### Step 4: Take it to the whole world
Work in this order, because each step changes how the next one looks:
1. Light, exposure and grading
2. Ground colour and variation
3. Mountains
4. Forests and their distant form
5. Coasts, sea, rivers and lakes
6. Deserts, seasons, clouds and haze
7. Fields, towns and roads in the ground
8. The far atlas

After each step, retake the whole set, not only the views you worked on. A gain in Europe must not spoil Java.

### Step 5: Prove it
- Run type checks, lint, data checks, unit tests and the full browser tests. Run independent suites at the same time where the computer can take it.
- Add tests for new logic such as tree placement and matching density between detail levels.
- Load a long old save and check that it plays on exactly as before.
- Measure speed again, old against new, at High, Medium and Low.
- Update `docs/ARCHITECTURE.md`, `PROGRESS.md` and the asset list.

**Ask the owner before publishing.** Then watch the publishing run until the new version is live.

## The critic

After every round, give fresh reviewers the pictures and recordings only. They must not see the code, your reasoning or your hopes for the result. Show them old and new in random order, without saying which is which. Use the contact sheets for movement.

Each reviewer scores every view from 1 to 10 on:

1. First impression: would a stranger stop and look?
2. Believability: does it look like this real place?
3. Light and depth
4. Colour harmony
5. Detail that suits the zoom, neither empty nor noisy
6. Natural transitions, with no squares, seams, repeats, popping or shimmer
7. Readability for play

For each view they must name the **three worst things** in it, where they are, and what a demanding art director would do about them. "Looks good" is not a review. A 10 means it could be the cover picture of a top strategy game.

**The standard rises in three stages**, so that early steps are not failed for work that comes later:

1. **First region (step 3):** the views of the Rhine, the Alps and northern Italy must meet the full standard below. Nothing elsewhere may look worse than before.
2. **Each part of step 4:** the things that part is about must clearly improve in the blind comparison, across all climates. Nothing else may get worse.
3. **The whole world (after the last part of step 4):** every view must meet the full standard.

**The full standard:**
- every view scores at least 8 on every point, and the average is at least 9;
- new beats old in every view, in the blind comparison;
- nobody finds a visible square, seam, repeat or pop, and the movement check flags none;
- every limit above still holds;
- two rounds in a row meet all of this, with different reviewers.

If a round does not pass, fix the worst fault of the current stage first and go again. If one technique fails twice, **change the technique and keep the standard**. Never raise a score because of the effort spent. If a limit truly makes the standard impossible, show the owner the evidence and the choices instead of quietly settling.

The only planned pauses are the owner's approvals: downloads, the first region, and publishing. Between them, keep going.

## What to report

The owner does not code. Write in plain words and keep it short:
- before-and-after pictures for the main views
- what changed and what the player will notice
- the critic's lowest scores and remaining complaints, not only the praise
- speed and download size, before and after
- anything not tested or still weak

ACT AS A HARSH EXPERIENCED CRITIQUE OF VIDEO GAMES and do not stop improving and re-iterating until you at utterly wowed by the results.
