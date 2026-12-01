# Phase 10 report — The world in 3D

Date: 30 November 2026 · Status: **built and tested; deployed once merged; waiting for the owner's playtest and "approved"**

Your request: "recreate this entire game with 3d Graphics, add as much detail as possible, in particular reflecting different cultures… only the grand strategy part… keep the 2d version as a fallback".

## What was built

### A 3D campaign map
- **Land and sea:**
  - Mountains, hills and valleys from real elevation data (NOAA ETOPO 2022), exaggerated so they read like a campaign map.
  - Coastlines follow the real shore at about 14 km detail instead of square tiles. Small islands stay land.
  - The sea is coloured by depth, from turquoise shallows to dark ocean, with moving waves, sun glints and foam along the coasts. Lakes and rivers too.
- **Ground:**
  - Climates blend smoothly: forest, steppe, desert, marsh and tundra.
  - Fine detail up close, rock on steep slopes, snow on the highest peaks, and white winters where the game's climate brings snow.
- **Trees:** conifers in the north and on high ground, broadleaf woods in temperate lands, palms in hot dry country, dense jungle in the tropics.
- **Camera:**
  - Zoom from a single province to the whole world.
  - Pan by dragging or with W A S D; turn with [ and ]; tilt with Page Up / Page Down (or Shift-drag).
  - Close in, the view lowers towards the horizon; far out, it looks down on the map.
- **Everything the 2D map shows works in 3D:**
  - selecting and ordering, and routes coloured by turn;
  - sieges and captures, the political view with borders, and the fog of war;
  - names that hide when crowded and the minimap;
  - hot-seat and the tutorial, which do not depend on which map is shown.

### Towns that show their culture
Every settlement is a small 3D town in its culture's architecture: 25 architecture families across the 16 culture groups.

- **Europe and the Mediterranean world:**
  - Latin cathedral towns: spires in France and Germany, square towers in England and Iberia, a free-standing bell tower in Italy, round towers in Ireland and Wales.
  - Norse turf longhouses; Slavic timber towns with onion domes.
  - Byzantine domes and Armenian–Georgian conical domes.
  - Islamic towns with domes and minarets: square minarets in al-Andalus and the Maghrib, slender ones elsewhere.
  - Persian iwans and turquoise domes; steppe yurt camps.
- **Africa:**
  - Sahelian mud-brick towns with mosques of pinnacles and palm beams.
  - Nubian domes; Ethiopian round houses and rock-cut churches.
  - Swahili coral-stone towns with pillar tombs; southern African dry-stone enclosures.
- **Asia:**
  - North Indian temple towers; South Indian stepped vimanas and gateway towers.
  - Chinese and Korean walled cities with curved roofs and pagodas; Japanese halls, pagodas and torii.
  - Tibetan white-and-red monasteries; Khmer temple-mountains; Southeast Asian stilt houses and stupas.
- **The Americas and the Pacific:**
  - Maya and Toltec pyramids with ballcourts; Andean terraces and platforms.
  - Mississippian mounds; Puebloan great houses in the Southwest.
  - Amazonian and Caribbean round houses; Polynesian thatched houses and stone marae.

What changes from town to town:
- **Regional culture:** each of the 47 has its own colours, for example Frankish slate roofs, German red roofs, Italian ochre walls and English thatch.
- **Faith:** the main building is a cathedral, an onion-domed church, a mosque, a fire temple, a Hindu temple, a stupa or pagoda, a pyramid, a mound, a marae, a great hall or a shrine.
- **Size:** towns grow from 5 houses to 30.
- **Status:** capitals and castles get a palace or keep. Walls follow the culture's material: stone, brick, mud, timber palisade or a square Chinese wall.
- **Coast:** coastal towns get a harbour with a local boat.
- **Ownership:** each town flies its realm's banner.
- **The eight Great Cities have their own landmarks:**
  - Constantinople's great dome;
  - Baghdad's Round City;
  - Cairo's mosque with several minarets;
  - Kaifeng's tall pagoda and golden palace;
  - Córdoba's mosque hall;
  - Rome's basilica and amphitheatre;
  - Angkor's temple-mountain and moat;
  - Thanjavur's great tower.

### Armies, fleets and agents
- **Armies:** small bodies of soldiers dressed by culture, for example kite shields in the Latin West, round shields in the north and the Islamic world, square shields in East Asia and the Andes. Riders appear when an army is mostly mounted. Each carries the realm's banner, with a crown when a member of the ruling family leads.
- **Fleets:** ships of their culture: galleys, longships with shields along the side, dhows with triangular sails, junks with ribbed sails, double canoes.
- **Agents:** robed figures.
- **Readability:** all of them grow when you zoom out, and an army in a town stands at its edge.

### The 2D map is kept
- **Settings → Map** switches between 3D and 2D at any time, and the game carries on.
- **Automatic fallback:** a computer that cannot show 3D gets the 2D map with a short notice, and so does any computer where the 3D map fails to start.
- **Download:** 2D players never download the 3D code.

## Acceptance (from the plan)

| Criterion | Result | Evidence |
|---|---|---|
| Every map feature of the 2D map works in 3D | ✅ | The 3D browser test selects a city, forms an army, marches it with a right-click, uses the political view, ends a turn, and switches to 2D and back. Screenshots checked: routes by turn, the political view with borders, the fog of war, labels, the minimap. Siege and capture rings, hot-seat and the tutorial use the same map interface but were not checked on the 3D map by a test; please look at them in your playtest |
| All browser tests pass with the 3D map and with the 2D fallback | ✅ in part | All 24 game tests pass on the 2D map, and the 3D test passes on the 3D map. The full game suite does not run on the 3D map: the test browser draws 3D in software (no graphics card), about 5 frames a second. See "Known issues" |
| Every culture group has its own settlement style; each of the 47 cultures differs; the 8 Great Cities have landmarks | ✅ | 25 architecture families, 47 palettes, 8 landmarks; a tour of 20 towns photographed and checked |
| Speed on the owner's MacBook Air (M4): 50+ fps panning at province and continent zoom, 30+ at the widest; first frame within 5 s | ✅ | Measured on an Apple M4 (Metal): **60 fps** while panning at province, continent and world zoom; worst frame 17 ms; the world appears in under 5 s |
| Downloads within budget | ✅ | Code 1.80 MB of 3 MB (the 3D part loads only when used); map data 1.77 MB of 15 MB |
| Without WebGL 2, the game starts on the 2D map with a notice | ✅ | Built in, with a catch-all: any 3D failure falls back to 2D |

## Test results
- **Unit, property and determinism tests:** 371 pass. The game rules did not change.
- **Browser tests:** 25 pass: 24 game tests on the 2D map, and the 3D map test.
- **Data checks pass.** The new relief file is described in the data spec.

## Performance
| Measure | Result |
|---|---|
| Panning, province zoom (Apple M4) | 60 fps, worst frame 17 ms |
| Panning, continent zoom | 60 fps |
| Panning, whole world | 60 fps |
| Game code (compressed) | 1.80 MB of 3 MB |
| Map data (compressed) | 1.77 MB of 15 MB (the relief adds 1.46 MB) |

## Known issues
- **The full browser suite runs on the 2D map only.** The test machines have no graphics card and draw 3D in software at about 5 frames a second, which is too slow for every game test. The 3D map has its own test covering the map's jobs.
- **The style is clean low-poly,** not a painted or photographic campaign map. Everything is built from simple shapes in code, so no artwork had to be licensed. Richer detail (textures, more building variety, animated soldiers) can come in later steps if you like the direction.
- **No 3D battles,** as you asked: battles stay automatic.
- **Near-fit styles:** some peoples use the nearest architecture family. Australian groups have simple shelters; Micronesian and Melanesian towns use the Polynesian style.
- **Seasons:** snow switches instantly between seasons; the 2D map fades it in.

## Deviations, and why
- **New dependency:** three.js 0.186.1, MIT licence, for the 3D map. You approved going 3D; it is credited. PixiJS stays for the 2D map.
- **The 3D map is the default** on computers that can show it, so your playtest sees it at once. The plan had proposed keeping 3D behind a setting until approval; switching back to 2D is one click in Settings.
- **Data:** a new display-only file, `data/map/relief.bin.gz`. No game data changed.
- **Tests:** browser tests are split into a 2D project (the game suite) and a 3D project (the map test).

## How to playtest
Follow `docs/PLAYTEST_PHASE_10.md` (about 40 minutes, 15 steps).

## Next
After your approval I will tag `phase-10`. Possible next steps for the 3D map:
- painted ground textures;
- more building variety within each style;
- marching animations;
- weather;
- day and night;
- a globe view.

## Phase 10b — a living map (30 November 2026)
You asked for a prompt that improves the look, then for that prompt to be carried out. The prompt is `docs/PHASE10B_PROMPT.md`. All of it is display only: the game rules, saves and the 2D map are unchanged.

### Built
- **Towns change with what you build.** Each building shows on the map:
  - **Farms:** fields in the local manner (strip fields, rice paddies, terraces, oasis gardens, chinampas, milpa, millet, taro, grazing herds).
  - **Markets:** stalls with awnings, then a caravanserai or covered market.
  - **Ports:** one to three piers with ships, and a lighthouse at the highest level.
  - **Roads:** roads leading out of town.
  - **Military buildings:** a barracks yard with tents, archery butts, a paddock with horses, elephants, and a trebuchet for siege works.
  - **Mines:** a headframe and spoil heaps.
  - **Schools:** a cloister, madrasa or academy.
  - **Building work:** scaffolding.

  Fields and yards keep to dry land. Towns in the fog show only what you knew in 1000.
- **Trade routes:**
  - **How they look:** amber lines over land and blue arcs over the sea, with dashes flowing from town to town.
  - **Thickness:** richer routes are thicker, and all routes widen as you zoom out so they stay readable.
  - **Toggle:** the **Trade** button in the top bar, or the **R** key.
- **Culture landmarks:**
  - vineyards and olive groves;
  - palm groves;
  - steppe herds and ovoo cairns;
  - Aksumite stelae;
  - Tibetan chortens and prayer flags;
  - Bagan-style stupa fields;
  - Norse rune stones and beached longships;
  - Gaelic high crosses;
  - baobabs;
  - Maya sacbeob;
  - Persian qanats;
  - Japanese torii;
  - Chinese and Korean gateways;
  - Indian temple tanks;
  - Andean llamas;
  - Polynesian and Caribbean canoes;
  - moai on their platform at Anakena (Rapa Nui).

### Tests
- **New unit tests** (`packages/render3d/src/settlements.test.ts`):
  - a town's model grows with farms, markets, roads, walls and military buildings;
  - scaffolding appears during building work;
  - models are identical each time;
  - every regional culture builds a sound model;
  - a town hemmed in by water drops details that find no dry place, without broken geometry.
- **The 3D browser test** now also switches trade routes on and off.
- **Results:** 376 unit tests and 24 2D browser tests pass, and the 3D browser test passes.
- **Speed:** panning over Constantinople with trade routes shown stays at 60 fps (worst frame 17 ms) on the M4, at province, continent and world zoom.

### Known issues
- Trade routes show only your own realm's links.
- Land routes are drawn straight over the ground, not along the actual road network.

## Phase 10c — who owns what, and a richer landscape (30 November 2026)
You said it was hard to tell which town belongs to whom when zoomed in, asked for a prettier, more detailed landscape, and suggested border outlines in the factions' colours.

### Built
- **Owner-coloured name plates:** each town's name sits on a plate in its owner's colour, with dark or light text chosen for readability. The selected town has a gold outline.
- **Borders at all times on the 3D map:** every land frontier is edged on each side in that owner's colour, a few pixels wide at any zoom. Coasts get no line. The political map (P) still adds the full tint.
- **Landscape:**
  - surface relief that catches the sunlight;
  - meadows in two greens;
  - a faint patchwork of fields on flat lowlands;
  - dune seas alternating with darker gravel plains in the deserts;
  - beaches (grey shingle in the far north);
  - browner highlands;
  - green, watered land along rivers in dry country: the Nile valley and delta, Mesopotamia, the Niger bend.
- **Plants and stones:**
  - birch in the north, cypress around the Mediterranean, acacia in the savanna;
  - a few more trees per forest;
  - up close: bushes, stones on hills and mountains, reeds in marshes, dry scrub on the steppe.

### Speed
- **Fixes:** the extra ground detail first cost frames. Three fixes brought it back:
  1. Ground noise now comes from a small precomputed texture.
  2. Town labels are restyled only when something changes, not every frame.
  3. Undergrowth is built only for chunks near the camera, one chunk per frame.
- **Measured against the live version** on the same machine at the same time (the machine was busy, so both were below their usual 60):

  | Zoom | Live version | Phase 10c |
  | --- | --- | --- |
  | Province | 45–47 fps | 42–44 fps |
  | Continent | 60 fps | 54–60 fps |
  | World | 56–59 fps | 56–60 fps |

### Tests
- **Unit tests:** all 377 pass.
- **Browser tests:** all 24 2D tests and the 3D test pass. The 3D test now also checks that town names sit on a coloured plate.

### Known issues
- Borders follow the tile grid, so they run in steps rather than curves.
- Rivers keep their banks green only where the map has river lines.

## Phase 10d — a professional look (1 December 2026)
You asked for the 3D map to look like a professional game that could rival any grand strategy title, now that the game runs faster. Everything here is visual only: the rules, saves and the 2D map are unchanged.

### Built
- **Relief that reads at every zoom:** a relief-shading texture made from the real elevation data. It shades every slope (exaggerated for the light, as hand-drawn hill shading is), darkens valleys and gorges, and lifts ridges. Mountains carry gullies that run downhill and bare rock on steep ground.
- **Smooth coasts and islands:** the near terrain is built at twice the resolution, with smooth curves between the elevation samples, so coasts and small islands are rounded rather than square.
- **A camera finish:** the scene is drawn into a high-precision image and finished in one pass:
  - depth of field when zoomed in (the "model landscape" look of campaign maps);
  - warm light and cool shade;
  - a touch more contrast and colour;
  - a soft vignette.
- **Sea:**
  - deep ink-blue far out, clear green-blue over the shelf;
  - shallows you can see into, with light ripples close in;
  - sky reflections at shallow angles and the sun's glitter;
  - surf rolling in toward the beaches.
- **Weather:** drifting cloud banks from the middle zoom outward; their shadows slide across land and sea. They clear away close in and in the political view.
- **Parchment atlas:** zoomed all the way out, the map turns into a hand-drawn atlas:
  - sepia hill shading, hatched mountains, inked coasts and engraved ripples on the sea;
  - realms as watercolour washes in the political view;
  - unseen lands are older, darker paper.
- **Borders:** realm frontiers are smooth ribbons draped over the land, each side in its own realm's colour, the same width on screen at every zoom (they replace the stepped lines).
- **Land:** a calmer, more natural palette; meadows and patches; close in, tufts of grass and bare soil; woodland as a carpet of tree crowns seen from above; narrower beaches.
- **Fog of war:** unseen land is muted and cooler, like land seen through haze, instead of a heavy grey veil.
- **Winter:** the snowline wanders across the land instead of following tile edges, and snow lies thinner under the woods.
- **Life:** banners and standards wave in the wind, smoke rises from the towns, walls are weathered, roofs show rows of tiles, and buildings settle into the ground with soft shading at their foot.
- **Sky:** a sky dome with a horizon haze and a glow around the sun, for tilted views.
- **Graphics setting:** Settings → Graphics: Automatic (the default), High, Medium or Low.
  - **Automatic** keeps the full look and adjusts the 3D image's internal resolution to hold the frame rate.
  - **Low** drops the camera finish, clouds and smoke for slower computers.

### Speed (Apple M4, panning)
- **Retina, 2940 × 1912 pixels:** at first the new look ran at 21–25 fps. Three changes brought it back:
  - a lean two-step finish in place of the general post-processing chain;
  - an automatic render scale;
  - a ground shader that works out each kind of detail only where it shows.
- **Result on Retina, Automatic:** 60 fps close in and at province zoom; 54–57 fps at continent zoom; worst frame 33 ms.
- **1920 × 1080:** 60 fps at every zoom.
- **Labels and interface:** drawn by the browser, they stay sharp at any render scale.

### Tests
- **All tests pass:** 389 unit tests and the 25 browser tests (24 on the 2D map, 1 on the 3D map).
- **New in the 3D test:** it also switches the Graphics setting to Low and back.

### Known issues
- **Town models:** they keep their simple, stylised shapes. The new materials and shading make them read better, but they are not detailed models.
- **Small islands:** islands one tile across are rounded only close in; from the middle zoom out they can still look square.
- **Machines tested:** the frame rates were measured on the M4 only. Automatic graphics should keep slower machines smooth by lowering the internal resolution, but this is not measured.

## Art upgrade, step 1 — photographed ground (1 December 2026)
You agreed a four-step art upgrade:
1. ground textures;
2. real trees;
3. better towns;
4. armies and ships.

You also agreed the terms: free CC0 assets, a realistic but slightly painterly look, and a download of up to about 250 MB. This is step 1.

- **What changed:** eight photographed materials from Poly Haven (CC0):
  - grass, dry grass, forest floor, ploughed fields;
  - rock, sand, stony ground, snow.

  They are blended across the 3D map by the same rules that colour it: green lands, dry lands, woods, farmland, bare rock and mountains, desert sand, gravel plains, beaches and snow.
- **How:**
  - The map keeps its own colours; each photograph adds the detail of its surface and some of its hue, plus its surface relief for the light.
  - Two samplings at different sizes and angles hide the repeat.
  - The detail fades out where it would be smaller than a pixel.
- **Size:** 2.3 MB of images (16 JPEGs at 512 × 512). They load after the map is shown.
- **Speed:** unchanged. On the Retina screen with Automatic graphics: 60 fps close in and at province zoom, 51–56 fps at continent zoom.
- **Credits:** in the Credits window and in `docs/ASSET_LICENSES.md`, with the authors.
- **Next:** step 2, real trees.


## Roads, trade traffic and troop figures (1 December 2026)
You asked for three things: roads; a way to see trade by road, by sea and between realms; and merchants always on the move. You also asked for troop icons that are easier to tell apart.

- **Roads:**
  - Every pair of neighbouring towns is joined by a road that follows the land. It avoids mountains, marsh and water where it can, and winds gently.
  - A road's look follows its built level: a dirt track, a road, or a paved road (paler and wider).
  - Roads show from close in to province zoom and fade out further away.
- **Trade view (R):** routes are coloured by kind:
  - **amber** for trade along the roads (the line follows the actual roads);
  - **blue** for sea trade between ports (the line follows a sea lane around the coasts);
  - **gold** for trade with another realm under a trade agreement.
  - Other realms' routes you can see are drawn fainter than your own.
- **Traffic, always on:** robed merchants leading laden mules walk the roads, and small trading ships sail the sea lanes between ports. Busier routes carry more of them, up to four per route. They show close in, appear only near the camera, and cost no time in the game itself.
- **Army figures:** an army is now a small formation whose figures match its troops:
  - spearmen with long spears and shields;
  - swordsmen;
  - archers with bows and quivers;
  - lancers on horseback, and horse archers;
  - camel riders, war elephants with a howdah, and siege engines (a trebuchet).

  Tunics, shields, pennons and the horses' saddle cloths are in the realm's colour; helmets and dress still follow the culture.
- **Unit icons (panels):** every icon is now a round badge coloured by arm:
  - blue for foot;
  - teal for spearmen;
  - green for archers;
  - gold for horsemen;
  - brown for camels and siege engines;
  - purple for elephants;
  - sea blue for ships;
  - crimson for guards.

  The drawing inside is bold and white.
- **Speed:** unchanged. On the M4's Retina screen with Automatic graphics: 60 fps close in and at province zoom, 56 fps at continent zoom.
- **Tests:** 389 unit tests and 25 browser tests, all passing.
- **Known issues:**
  - Roads run into the town centre, so a merchant may stand in a town square for a moment before leaving.
  - Roads to towns that are not yet founded are not drawn.

## Joined battles, a movable capital, communication technologies (1 December 2026)
You asked for three game rules.
- **Armies next to a battle join it.** When an army attacks another army, these armies join:
  - your own armies standing next to either army;
  - armies of your allies that are at war with the enemy.

  The enemy's neighbouring armies, and its allies' armies at war with you, fight on its side, so two enemy armies side by side must be beaten together.
  - At most four extra armies join each side, nearest first (`battle.reinforceMaxArmies` in `balance.json`).
  - An ally that is not at war with the enemy stays out: joining a battle does not start a war for them.
  - Losses fall on each army's own units.
  - Winners gain experience; beaten armies fall back, or are destroyed if they have nowhere to go.
  - Joining armies keep their own moves.
  - The battle preview and the computer realms count every joining army.
  - The battle report names who joined.
  - This applies to field battles. Storming a town already brought in every besieging army (Phase 7).
- **Make capital.** Your own settlements have a **Make capital** button under the tax rates.
  - It costs 1,000 coin, and the capital can then not be moved again for two years.
  - It cannot be used on a town that is besieged or still being brought under your rule.
  - From then on, order and corruption are counted by distance from the new capital, and the map shows the new capital as a major town.
- **Communication technologies.** Five new technologies cut the order and corruption cost of distance from the capital:
  - relay couriers (−15%; held in 1000 by the Byzantine, Islamic, Persianate and Chinese worlds);
  - chancery registers (−10%; Latin West from 1190);
  - the Mongol yam relay network (−20%; steppe from 1234);
  - merchant courier services (−10%, plus trade; Latin West from 1357);
  - Andean chaski runners (−20%; from 1440).

  They spread like other technologies. Together they can cut the cost by at most 60%, so far-off lands still need governors. The history is estimated and marked [U] in `docs/HISTORY_NOTES.md`.
- **Saves:** older saves load unchanged. The new fields are optional, and an old save keeps its historical capitals.
- **Tests:** 397 unit tests and 26 browser tests, all passing. Two 200-turn headless games ran with 0 invariant failures.

## Settlement signs, detailed towns, quieter roads (1 December 2026)
You asked for clearer settlement sizes at far zoom, towns close in that show what is built, and quieter roads.
- **Far zoom:** the dots are replaced by shapes in the realm's colour with a dark rim:
  - circle for a village (size 1–2);
  - diamond for a town (size 3–4);
  - large hexagon for a city (size 5–6);
  - triangle for a castle;
  - star for the capital (it follows a moved capital).

  The Legend shows the shapes.
- **Close in, the town follows what is actually built:**
  - the church, mosque or temple grows with its level: shrine, church, cathedral;
  - the governor's residence, palace or imperial court grows with the government building (capitals at least a palace);
  - wells in the streets, then an aqueduct, then a domed bath house, with the health building;
  - more barrack halls, a stable range, more archery targets, and an engine in the siege yard at higher military levels;
  - every regional and realm building shows in a form that says what it is: a stronghold, a merchants' hall, a college, a second shrine, a cistern or tank, terraced fields, workshops with a kiln, or boathouses;
  - as before: fields by farm level, market stalls, harbour piers and ships by port level, walls by wall level, and scaffolding while something is being built.

  Every unique building in the data is covered (tested).
- **More detail:** houses have doors and windows (two rows on taller houses), and some have chimneys. Towns of size 2 and up have streets from the centre to the gates, paved in larger towns.
- **Roads:** narrower, about half as strong, closer to the ground's colours, and fading out sooner as you zoom out.
- **Speed:** 60 fps close in, 56 fps at province zoom, 53 fps at continent zoom (Retina, Automatic).
- **Tests:** 398 unit tests and 26 browser tests, all passing.
