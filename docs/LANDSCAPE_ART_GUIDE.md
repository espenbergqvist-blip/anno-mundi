# Landscape art guide

The look every landscape change on the 3D map answers to (step 2 of `LANDSCAPE_PROMPT.md`, 1 January 2027). If a picture and this guide disagree, decide which is wrong and change that one; do not drift.

## 0. How to read this

**The look in one sentence:** land seen from a light aircraft on a clear afternoon, with real shapes, muted ground and warm side light, in which realm colours, flags and towns are the most saturated things on screen.

Five rules win every argument:
1. **Light makes the form, colour tells the climate.** Never darken or brighten a colour to fake relief.
2. **Every variation has a cause:** water, height, slope, aspect or use. Noise only breaks up the edges of those causes.
3. **One wood, one river, one coast at all zooms.** A nearer form replaces a farther one at the same place, cover and brightness.
4. **Big shapes first.** If it does not read as a thumbnail, more detail will not save it.
5. **Quiet wins ties.** Where beauty and readability conflict, lower the contrast of the land.

**Where the statements come from**

| Mark | Meaning |
|---|---|
| [S*n*] | From a source opened for this guide (section 13) |
| [M] | Measured here from the map's own data or the ETOPO file |
| [C] | Calculated from the light formulas in section 2. Not yet seen in a picture |
| no mark | Art direction or general knowledge. Judge it by eye |

Hex values are **art choices**, not measurements of real land. Costs are **estimates**: measure each one on a cool machine.

**Hex notation:** `#albedo → #sun / #shade`. The first is the value to put in the shader, decoded from sRGB. The second is what flat ground should look like on screen in sun, the third in cast shadow, with the light of section 2 and no haze, fog of war or ground photograph [C]. Use the last two to check screenshots, never as shader input.

**Scale:** one tile is one unit. For a window 900 pixels high (field of view 38°):

| Camera distance | 8 | 33 | 65 | 150 | 330 |
|---|---|---|---|---|---|
| Pixels per tile at the middle | 163 | 40 | 20 | 9 | 4 |
| Smallest feature that reads (3 px), in tiles | 0.02 | 0.08 | 0.15 | 0.35 | 0.75 |

**Angles:** every slope in degrees is the slope of the ground **as drawn**, before the light's own 2.6 times exaggeration. Heights are drawn about nine times too tall for their width (28 km across, 3,000 m up, for one unit), so a true slope of 5° is drawn at about 39°. River gradients in per cent and all heights in metres are real.

### Corrected on 1 January 2027, after the first critic

These overrule anything below that still says otherwise.

1. **No lakes in region one.** The map has no lake tile between 4 and 15°E, 43 and 52°N. Drawing Constance or the Italian lakes would show water where the game says land. Judge lakes in southern Sweden and at Titicaca.
2. **No straight colour borders.** Wherever a palette starts at a longitude or latitude, it blends over 8 to 40 tiles (ATL to CEF: from 1 to 10°E).
3. **Permanent snow starts lower.** The finer relief averages peaks away: only 2% of the Alps above 1,500 m reach 3,000 m in it. Start at 2,600 to 2,700 m, lower on north sides, and tune by eye.
4. **One fixed sun.** No turn with the zoom: the shaded side of every ridge would swap. One direction from due west, `(-0.805, 0.588, 0.08)`, for the landscape and the atlas ink alike.
5. **No baked terrain shadow yet.** relief.ts has no spare byte. The finer relief shades itself; try without first.
6. **Snow keeps three tones** (lit, flat, shaded): its colour is about 0.62 to 0.73, not near white, or the sunny side burns out.
7. **Europe must not dry out.** CEF summer is greener than first planned (`#76824C`), and damp ground brings green back. Straw belongs to the Mediterranean and the steppe.
8. **Smaller trees mean about three times as many** for the same cover. Measure close views early.
9. **River loops:** the limit of 0.28 tile wins. Great rivers bend only gently; small loops are side arms and old channels painted on the ground.
10. **Faults the list of twelve leaves out**, each with its step: round flat discs under towns, stretched rock and black ring marks on cliffs, rivers that sink into rock (with the mountains); towns that turn to white wire in snow (winter); grey stains from weather fronts (weather); the hard upper edge of the sea (atlas); the smooth coastline (coast). The lens blur close in stays: the owner asked for it.

## 1. Traps in today's code

Read these before touching a colour.

- **The ground shader guesses what land is from its colour.** `dryness()` tests red against green, `woods` tests luminance below 0.1, `green` tests green minus red. Any new palette breaks dunes, woods, farms and the Nile strip. Replace the guesses with explicit masks (section 3) **before** changing `GROUND`.
- **The tone curve makes greens neon.** three.js Neutral subtracts up to 0.04 from every channel [S10]. That is most of the blue in a green, so saturation jumps. Today's grassland `#628448` comes out as `#548228`, and today's forest `#3C5A32` as `#23540C` in sun and `#00340D` in shade [C]. This, and not only the palette, is why lowland Europe is lime.
- **The sun changes side.** Landscape light comes from the south-west (`-0.55, 0.62, 0.48`), the atlas ink from the north-west (`-0.6, 0.7, -0.4`). Light from the bottom of a north-up map can make valleys look like ridges [S11], and the relief flips while zooming out.
- **Heights include invented peaks.** Mountain detail adds up to about one tile (3,000 m) to the drawn height, and snow and tree lines read that drawn height. Use real metres for both.
- **Tree shade is not tied to ground shade.** Trees multiply a photograph by their own tint (0.74 to 1.2), while the ground canopy multiplies the terrain colour. They can only match by accident.
- **The climate byte never reaches the renderer.** `tiles.bin.gz` holds Köppen climate per tile and `packages/app/src/mapData.ts` already decodes it for snow. Pass it on in `MapInput`. It is display data and changes no rule.
- **Textures:** the ground shader declares 13 and the shadow map makes 14, of 16 guaranteed.
- **Colour decoding:** `terrain.ts` uses `^2.2`. Use the true sRGB curve, or dark colours shift.

## 2. Light, exposure and haze

One set of numbers, shared by ground, trees, towns, water and clouds.

| Setting | Today | Target |
|---|---|---|
| Sun colour and strength | `#FFEDD2`, 3.3 | `#FFE9CC`, **4.5** |
| Sun height | 40° | **36°** |
| Sun direction | `(-0.57, 0.65, 0.50)` | due west at every zoom: `(-0.805, 0.588, 0.08)` |
| Sky light: sky, ground, strength | `#CFE2F7`, `#6B5C40`, 1.7 | `#BFD6F2`, `#7A6A4E`, **1.10** |
| Flat sunlit ground against shadow, before grading | 2.5 : 1 [C] | **4.1 : 1** [C] |
| Exposure | 1.14 | **1.02** |
| Tone curve | Neutral | Neutral's highlight shoulder **without** its subtraction |
| Saturation, contrast | 1.05, 1.06 around 0.18 by subtraction | 1.00, `col *= pow(lum / 0.18, 0.06)` |
| Cool shade, warm light | `(.93,.98,1.08)`, `(1.03,1,.965)` | `(.97,.99,1.05)`, `(1.02,1,.97)`, blended over luminance 0.04 to 0.5 |
| Vignette | 0.2 | 0.12; none beyond distance 150 |

Check with a flat mid-grey (albedo 0.18): about `#77726E` in sun, `#303842` in shadow; 20° slopes `#89817A` facing the sun and `#595859` facing away [C].

- **The sun never turns.** All systems read one shared direction, the atlas ink too.
- **Occlusion darkens sky light only, not the sun** [S9]. Today `gAO` multiplies the ground colour, so sunny valleys look dirty. Move it to the sky term.
- **Shadows:** fade their strength from 1 to 0 over distances 40 to 60, then stop drawing them.
- **Shade is blue, never black.** Nothing but deep forest and gorges may fall below luminance 0.01 on screen.

**Haze** is distance, not a film. Distance lowers contrast and saturation and moves colour towards the background, usually bluish [S12].
- Measure it from the centre of the view, not the camera: `x = max(0, dist / camDist − 1.0)`. The middle of the screen then stays clean at every zoom.
- Two terms [S8]: `colour * exp(-x * vec3(.20,.26,.36)) + haze * (1 - exp(-x * vec3(.16,.22,.34)))`.
- Haze colour `#B9CBDA`, towards `#DCCFB8` within 25° of the sun's compass direction. Deserts `#D3C4A8`, wet tropics `#BFD0D2`, by the climate at the view centre, blended over 2 seconds.
- Cap it at 45% over land and 60% at the horizon. Valley mist: at most 12%, below 300 m, only inside distance 50.

## 3. Ground palettes

### Which climate gets which palette

Give each tile a palette key from the first rule that fits. Blend the four nearest tiles, with the present wandering offset (up to 0.67 tile) so borders never follow squares. A tile no rule fits (climate `none`) takes its nearest neighbour's key.

| Key | Rule (Köppen class, then terrain and place) |
|---|---|
| PUN | real height over 3,200 m and latitude below 42° |
| TUN | ET, EF, or terrain `tundra` |
| ERG, REG, HAM, COD | BWh: split by section 9. BWk: COD, with ERG, REG and HAM inside it |
| MED | Csa, Csb, Csc, Dsa |
| LOE | Dwa, Dwb, or BSk, in longitude 103 to 122°E, latitude 33 to 42°N |
| STE | BSk, Dsb, Dsc, Dsd |
| SAH | BSh |
| SAV | Aw, except where MON |
| MON | Am, Aw or Cwa in longitude 68 to 122°E, latitude 8 to 28°N, not `jungle` |
| RFC | Af or Am, or terrain `jungle` (ground between trees) |
| HTR | Cwb, Cwc |
| HUM | Cfa; Cwa elsewhere |
| ATL | Cfb, Cfc in the west, turning slowly into CEF from 1 to 10°E; and in the southern hemisphere |
| CEF | other Cfb, and Dfa, Dfb, Dwb |
| TAI or LAR ground | Dfc, Dwc, Dfd, Dwd: TUN mixed half and half with the wood's summer colour |

Lowland colour must follow climate, or dry regions look lush: humid lowlands yellow-green to blue-green, dry ones khaki and only slightly lighter, polar ones cold grey [S1]. Keep the whole ground a soft, unobtrusive backdrop, and beware bright yellow-green pasture [S2].

### Open ground

| Key | Spring | Summer | Autumn | Winter without snow |
|---|---|---|---|---|
| ATL Atlantic pasture | `#76884C` → `#788447` / `#314229` | `#6E7D48` → `#6F7943` / `#2D3C26` | `#7A7A4A` → `#7B7645` / `#323A28` | `#6C7049` → `#6C6C44` / `#2B3427` |
| CEF central European farmland | `#7D8750` → `#7F834A` / `#34412C` | `#76824C` | `#86714C` → `#876D47` / `#383529` | `#766A4E` → `#766648` / `#30312A` |
| MED Mediterranean scrub and dry field | `#7C8450` → `#7E804A` / `#33402C` | `#A09366` → `#A5905F` / `#45483A` | `#978559` → `#9A8253` / `#404031` | `#7B8052` → `#7D7C4C` / `#333D2D` |
| LOE north China plain and loess | `#928B5B` → `#968855` / `#3E4433` | `#84854F` → `#86814A` / `#37402B` | `#A18C5C` → `#A58956` / `#454433` | `#A3906A` → `#A88D63` / `#47473C` |
| HUM humid subtropical lowland | `#6F8449` → `#718044` / `#2D4027` | `#637A43` → `#64763E` / `#273A23` | `#827C4B` → `#847846` / `#363B28` | `#7B7853` → `#7C744D` / `#33392D` |
| STE grass steppe | `#8A8E58` → `#8D8B52` / `#3A4531` | `#A0955F` → `#A59259` / `#454935` | `#AB9560` → `#B19359` / `#4B4936` | `#A0916B` → `#A58E64` / `#45473D` |
| TUN tundra | `#87805F` → `#897C59` / `#393E35` | `#7E7F57` → `#807B51` / `#343D30` | `#8C6446` → `#8D6041` / `#3A2E25` | `#827965` → `#84755E` / `#363A38` |
| COD cold desert | `#AE9D77` → `#B59B6F` / `#4C4E44` | `#B5A27A` → `#BDA072` / `#505146` | `#B09B73` → `#B7996B` / `#4D4D42` | `#A3957A` → `#A89372` / `#474946` |

**In the tropics** use this table. "High rains" is local summer.

| Key | Rains begin | High rains | Early dry | Late dry |
|---|---|---|---|---|
| SAV savanna | `#8B8A52` → `#8E874C` / `#3B432D` | `#74803F` → `#767C3A` / `#303D21` | `#A39557` → `#A89251` / `#474930` | `#B39A62` → `#BA985B` / `#4F4C37` |
| SAH Sahel and thorn steppe | `#A3945F` → `#A89159` / `#474935` | `#8D8E53` → `#918B4D` / `#3C452E` | `#B5A06B` → `#BD9E64` / `#50503D` | `#C0A678` → `#C9A570` / `#555345` |
| MON monsoon lowland | `#7A8149` → `#7C7D44` / `#323E27` | `#66793F` → `#67753A` / `#293921` | `#978B52` → `#9B884C` / `#41442D` | `#A68F5C` → `#AB8C56` / `#484633` |
| RFC rainforest clearing | `#657A3F` → `#66763A` / `#283A21` | `#5F763C` → `#5F7237` / `#25381F` | `#6B7A42` → `#6C763D` / `#2B3A23` | `#717B46` → `#727741` / `#2E3B25` |
| HTR tropical highland | `#77854B` → `#798146` / `#314028` | `#6B7F45` → `#6C7B40` / `#2B3D25` | `#97894F` → `#9B864A` / `#41432B` | `#A18E5B` → `#A68B55` / `#454533` |
| PUN high plateau (Tibet, Altiplano) | `#9C8D61` → `#A08A5A` / `#434536` | `#948A5C` → `#988756` / `#3F4333` | `#A8925F` → `#AD8F59` / `#494835` | `#A38F68` → `#A88C61` / `#47463B` |

The game has summer and winter turns only. Northern summer shows *Summer* in the north and *High rains* in the northern tropics; *Late dry* is northern winter. The south is the reverse. Spring, autumn, *Rains begin* and *Early dry* appear while the year turns. Within 6° of the equator stay half way between *High rains* and *Early dry*.

**Mediterranean and California are green in winter and straw in summer.** Everywhere else in the north it is the other way round. This alone makes seasons believable.

### How a colour shifts

Apply in this order to the decoded albedo. Each factor is a multiplier on (red, green, blue).

| Cause | How to get it | Full effect |
|---|---|---|
| **Moisture** `m`, 0 to 1 | `0.5 + 0.35·river + 0.20·hollow + 0.15·poleFacing − 0.25·slope − 0.15·ridge`, clamped | dry `(1.12, 1.02, 0.84)`, wet `(0.82, 0.94, 0.84)` |
| **Height**, humid lands | real metres, from 300 m to the tree line | `(1.04, 0.98, 0.90)`, and woodland gives way to alpine turf `#848258` |
| **Height**, dry lands | from 800 to 2,500 m | `(0.92, 1.00, 0.94)`: higher is greener here |
| **Slope** | drawn slope 25 to 38° | grass thins to earth `#85704F`; rock takes over from 38 to 50° (section 4) |
| **Aspect** | `poleFacing` is 1 where the ground falls toward the nearer pole, −1 where it falls toward the equator, scaled by slope; strongest at 25 to 50° latitude | sunny side `(1.10, 1.01, 0.86)`, pole side `(0.85, 0.95, 0.90)` and 1.5 times the trees |
| **Coast** | within 0.6 tile of the sea | `(0.96, 0.99, 0.98)`; fewer trees on exposed shores |

Aspect means the **real** compass, not the side facing the map's light: a north slope in Europe is moister wherever the light stands.

Then three sizes of variation:
- **Region (8 to 30 tiles):** ±6% brightness and ±3° hue, from smoothed moisture.
- **District (0.6 to 3 tiles):** ±9% brightness, from use and wetness: field blocks, commons, heath.
- **Close (under 0.1 tile):** ±12% from the ground photographs, only inside distance 25.

Total: no flat open ground may vary by more than ±18% in brightness within one tile. Keep land saturation (HSV, on screen in sun) at or below **0.54**. Only autumn leaves, oasis fields, orange sand and red sandstone may go higher, to 0.70 at most.

## 4. Mountains

### Order of forms

| Form | Size in tiles | Made from | Shows to distance |
|---|---|---|---|
| Massif and main ridge | 2 to 10 | real elevation in the mesh | 330 |
| Side spur, main valley | 0.4 to 2 | finer ETOPO relief (fault 4) | 200 |
| Gully, cirque, cliff band | 0.1 to 0.4 | directional detail tile | 65 |
| Scree, strata, boulders | under 0.1 | rock photograph and normal | 20 |

Each level has about 45% of the height of the one above. Today the third level is as tall as the first, which is why ranges look crumpled. Cap detail height at **0.45 tile**, and scale it by the real relief inside one tile, so a plain next to a range stays flat.

### Character of each range

Measured from ETOPO at one arc-minute [M]. "Direction" is the compass bearing of the main grain, clockwise from north. "Grain" is how strongly the slopes agree (0 none, 1 perfect); where it is 0.25 or less, treat the direction as a hint and follow the real ridges instead. Relief is the height difference inside 28 km: median, then the top tenth.

| Range | Direction | Grain | Relief, m | Character to draw | Rock |
|---|---|---|---|---|---|
| Alps | curved: 16° measured in the west; about 70 to 80° in the east, from general knowledge (too weak to measure) | 0.2 | 1,900 / 2,500 | Sharp crests, hollowed cirques, broad flat-floored valleys, long lakes at both feet | LIM edges, GRA core |
| Pyrenees | 99° | 0.2 | 1,660 / 2,080 | One straight wall, steep on the French side, spurs at right angles | LIM, GRA |
| Apennines | 147° | 0.4 | 680 / 1,500 | Parallel rounded ridges, basins, clay badlands in the east | LIM |
| Carpathians | 119° north, 84° south | 0.1 to 0.3 | 640 / 1,030; 1,480 / 1,810 | Wooded rounded arc, bare tops only in Tatras and Făgăraș | SLT |
| Scandes | 4° south, 173° north | 0.3 | 1,180 / 1,570 | Flat high plateau cut by deep trenches; rounded tops, steep walls | GRA |
| Scottish Highlands | 42° | 0.3 | 700 / 840 | Low rounded hills, straight glens, heather, few trees | SLT |
| Urals | 10° | 0.5 | 210 / 650 | Long low parallel ridges under forest | SLT |
| Caucasus | 108° | 0.2 | 1,920 / 2,610 | High sharp wall with ice; green west, brown east | GRA |
| Atlas | 65° | 0.45 | 810 / 2,020 | Long folds, cedar on the north, red and bare on the south | LIM, RED |
| Zagros | 134° | 0.5 | 830 / 1,720 | The clearest folds of all: whaleback ridges and long parallel valleys | LIM |
| Himalaya | 111°, in an arc | 0.1 | 1,450 / 3,670 | **Four parallel belts** [S5]: low jungle hills, middle hills, ice wall, dry plateau behind. Deep gorges cut straight through | GRA |
| Karakoram | 134° | 0.25 | 2,620 / 3,630 | The steepest: needles, long valley glaciers, bare brown valleys | GRA |
| Tian Shan | 79° | 0.5 | 1,460 / 2,310 | Long ranges with flat basins between, fans along every foot | GRA |
| Hengduan | 171° | 0.5 | 1,870 / 2,620 | Narrow north-south ridges, parallel deep gorges | SLT |
| Japanese Alps | 7° | 0.4 | 1,480 / 2,160 | Dense, steep, fully wooded, tight V valleys; lone cones apart | GRA, BAS |
| Andes | 17° Ecuador, 152° Peru, 158° Altiplano | 0.35 to 0.4 | 1,490 / 2,900 in Peru | Two long chains with high flat land between. Bare brown west, cloud forest east, white cones in a row | AND |
| Patagonian Andes | 163° | 0.15 | 1,320 / 1,800 | Ice cap, fjords west, dry steppe east | GRA |
| Rockies | 167° | 0.4 | 420 / 1,340 | Long parallel ranges and wide valleys, conifers below bare crests | GRA |
| Appalachians | 39° | 0.4 | 190 / 720 | Worn, even-topped parallel ridges, rivers cutting straight across [S6] | SLT |
| Ethiopia | 23° | 0.1 | 1,090 / 1,740 | High green tableland with sudden cliffs and canyons | AND |
| Drakensberg | 0° | 0.2 | 860 / 1,350 | Flat top, one great cliff facing the sea | AND |
| Hoggar, Tibesti | none | 0.2 | 310 / 700; 380 / 1,190 | Dark bare volcanic towers on a pale plain | BAS |
| Java, Sumatra | 93°, 134° | 0.2, 0.5 | 640 / 2,080; 250 / 1,650 | Separate cones in a line, wooded to near the top, rice around the foot | BAS |

| Rock | Lit face | Ledge and scree | Where |
|---|---|---|---|
| LIM pale limestone | `#A8A294` → `#AFA08A` / `#4A5156` | `#BDB6A6` → `#C7B59B` / `#545C62` | Northern and southern Alps, Pyrenees, Dinarides, Taurus, Zagros |
| GRA grey granite and gneiss | `#8A8780` → `#8D8478` / `#3A4249` | `#A09C92` → `#A69A88` / `#454D55` | Central Alps, Scandes, Himalaya, Karakoram, Rockies, Japan |
| SLT dark slate and old rock | `#74716A` → `#756D63` / `#2F353B` | `#8C887E` → `#8F8576` / `#3B4248` | Scotland, Urals, Appalachians, Altai |
| AND brown volcanic | `#7F6A58` → `#806652` / `#343130` | `#9C8670` → `#A08369` / `#43413F` | Andes, Mexican belt, Ethiopia |
| RED red sandstone | `#A56F4C` → `#A76C47` / `#473429` | `#BC8A63` → `#C2885C` / `#534338` | Sinai, Hejaz edge, Atlas south, Ennedi, Colorado Plateau |
| BAS dark basalt and ash | `#57504A` → `#564B44` / `#212327` | `#6F665D` → `#6F6256` / `#2D2F33` | Java, Japan cones, Iceland, Hoggar, Tibesti |
| LOS loess wall | `#BFA06C` → `#C79E65` / `#55503E` | `#CDB283` → `#D8B17A` / `#5C5A4C` | Loess Plateau |

**Volcanic cones.** Draw these as cones, with slopes steepening upward (about 20° at the foot, 55° near the top, no taller than 0.9 tile above the foot), 12 to 20 gullies running straight down, and a small crater: Fuji; Merapi, Merbabu, Lawu, Semeru, Slamet, Ciremai and Gede in Java; Kerinci; Agung; Popocatépetl, Iztaccíhuatl and Orizaba; Cotopaxi, Chimborazo and Misti; Etna; Ararat and Damavand; Kilimanjaro; Mayon. Base radius 0.5 to 0.9 tile. Radial gullies must not use the range's directional tile.

**How mountains meet the plain.** Every range needs all four steps:
1. **Foothills** 0.5 to 1.5 tiles wide, height eased by `smoothstep`, wooded in wet climates.
2. **Fans** where a valley leaves a dry range (Tian Shan, Kunlun, Zagros, Atlas, west Andes, south Alps). They form where a confined channel meets flatter ground, mostly in dry country [S7]. Half-circle, radius 0.2 to 0.6 tile, slope 8 to 15°, one shade paler than the plain, with fine lines spreading from the top.
3. **Valley floor:** flat where real height is within 60 m of the local low, in the valley's own farm or meadow colour.
4. **Scree** at 32 to 42°, in the *ledge* colour, below cliffs and above trees.

### Tree line, rock and snow, in real metres

| Place | Tree line [S4] | Permanent snow |
|---|---|---|
| Alps | 1,750 to 2,200 | about 3,000 [S3]; draw it from 2,650 |
| South Norway, inland | 1,100 (500 to 600 on the coast) | 1,500 to 1,900 |
| Far north Norway | 500 | 900 |
| South Urals | 1,100 | none |
| Japanese Alps | 2,900 | patches only |
| Himalaya | 4,200 | 5,500 to 6,000 [S3, S5] |
| Inner Tibet | no trees | up to 6,200 [S3] |
| Andes: Ecuador | 3,600 | 5,000 [S3] |
| Andes: Peru, east side | 3,900 | 5,000 |
| Andes: Bolivia, dry west | 5,200 (scattered *Polylepis* only) | 5,600 |
| Andes at 37°S | 1,600 | 2,800 |

- Interpolate tree line and snow by latitude, then add 400 m in dry interiors and take off 300 m on wet coasts.
- **Pole-facing slopes carry snow 250 m lower, sun-facing ones 250 m higher.** North slopes hold snow longer in the north, and the reverse in the south [S3].
- Snow holds below 45°, thins to 60°, and is gone above. Rock must break through on **25 to 40%** of any snowy massif. No trees within 150 m of permanent snow.
- Snow albedo about `#CFD6E0` (see correction 6); old ice `#8FB6C9`; wind-scoured snow `#C9D6E6`. In shade it is clearly blue (near `#6C7D95`), never grey.

## 5. Woodland

### Canopy colours

| Key | Spring | Summer | Autumn | Winter without snow |
|---|---|---|---|---|
| OAK broadleaf of Europe, N America, N China | `#667A42` → `#67763D` / `#293A23` | `#4C5F36` → `#4B5A31` / `#1C2B1B` | `#9A6B38` → `#9B6734` / `#41321D` | `#6A5B49` → `#695743` / `#2A2926` |
| MIX oak, beech and spruce | `#5A6E40` → `#5A693B` / `#233321` | `#475A37` → `#465532` / `#19281B` | `#7F6338` → `#7F5F34` / `#342D1C` | `#56533F` → `#554E39` / `#202420` |
| MDW Mediterranean evergreen woodland | `#58693F` → `#58643A` / `#223021` | `#55633F` → `#545E3A` / `#202D20` | `#59643F` → `#585F3A` / `#222E20` | `#54623F` → `#535D3A` / `#202D20` |
| EVS evergreen broadleaf of S China and Japan | `#52683A` → `#526335` / `#1F301D` | `#465D35` → `#455830` / `#192A1A` | `#566238` → `#555D33` / `#212D1C` | `#4B5C38` → `#4A5733` / `#1B291C` |
| TAI spruce and pine taiga | `#46583B` → `#455336` / `#19271E` | `#425438` → `#414F33` / `#17251C` | `#4B5639` → `#4A5134` / `#1B261C` | `#414D3A` → `#3F4834` / `#16211D` |
| LAR larch taiga of Siberia | `#6A7B46` → `#6B7741` / `#2B3B25` | `#566A3C` → `#566537` / `#21311F` | `#B08A3E` → `#B5873A` / `#4D4321` | `#756654` → `#75624E` / `#2F2F2D` |

| Key | High rains | Dry season |
|---|---|---|
| JUN rainforest canopy | `#3A5230` → `#394D2B` / `#132417` | `#42572F` → `#41522B` / `#172616` |
| MSF monsoon forest (teak, sal) | `#4A6033` → `#495B2F` / `#1B2B19` | `#8A7746` → `#8C7341` / `#3A3825` |
| ACA savanna tree crowns | `#59683A` → `#596335` / `#22301D` | `#7F7A4B` → `#817646` / `#353A28` |
| MGV mangrove | `#3F5433` → `#3E4F2E` / `#162519` | `#445735` → `#435230` / `#18261A` |
| PLM palm groves | `#5E7240` → `#5E6E3B` / `#253521` | `#6A7745` → `#6B7340` / `#2B3824` |

**Which key where:** OAK for Cfb, Cfa and Dfa, and for Dfb south of 50°N; MIX for other Dfb and for hills in Cfb; MDW for Csa, Csb and Csc; EVS for Cfa and Cwa in East Asia south of 34°N; LAR for Dwc, Dwd and Dfd, and for Dfc east of 100°E; TAI for other Dfc; JUN for terrain `jungle`; MSF for other woods in MON; ACA for SAV and SAH; MGV for mangrove coasts; PLM for OAS and tropical beaches. Inside any of them, the coldest 400 m below the tree line turns to TAI (in the tropics to EVS).

### Density and silhouette

**Cover** is the share of ground hidden from above. Every level of detail reads the same cover map.

| Woodland | Where | Cover in the core | Pattern | Silhouette |
|---|---|---|---|---|
| Oak and beech | Cfb, Cfa, Dfa, Dfb below 50°N | 85% | Large blocks, clean edges beside fields, 10 to 20% clearings in 1000 CE | Broad dome, 1 : 1 |
| Mixed | Dfb above 50°N, hills in Cfb | 90% | Spruce in clumps on high and north ground | Domes with dark spikes above |
| Closed taiga | Dfc below 62°N | 90% | Endless, broken by bogs and lakes | Narrow spire, 1 : 3 |
| Open lichen taiga | Dfc above 62°N; spacing widens northward [S13] | 35% | Even, small trees on pale ground `#A39F86` | Thin spire, 1 : 4, 60% size |
| Larch | Dwc, Dfd, Dwd (eastern Siberia is larch [S13]) | 60% | Even, light | Thin cone, sparse; bare in winter, gold in autumn |
| Mediterranean | Csa, Csb | 35%; 70% on north slopes | Dots and thickets, more rock than tree | Olive ball, cypress needle, flat-topped pine |
| Steppe | BSk | 1%; 40% along rivers | Lines in valleys only | Low round |
| Savanna | Aw; cover 5 to 60% by rainfall [S14] | 25% | Even spacing, crowns never touching | Flat umbrella, 1.6 : 1 |
| Thorn and tiger bush | BSh in West Africa and Somalia | 15% | Dark bands along the contours on very gentle slopes [S15]. Real bands are about 100 m apart; draw them 0.12 tile apart | Low shrubs |
| Monsoon forest | Am, Cwa hills | 75% | Blocks between rice land | Tall dome, thin in the dry season |
| Rainforest | Af, Am `jungle` | 98% | Unbroken, cauliflower texture, emergents on 4%, rivers the only gaps | Uneven domes, giants 1.5 times as tall |
| Cloud forest | tropics, 1,500 to 3,000 m, wet side | 90% | Clings to ridges, mist below | Small, dark, twisted |
| Mangrove | coasts, section 6 | 95% | Belt 0.1 to 0.5 tile, cut by creeks | Low flat mat |

**Shape of a wood:** core at full cover, an edge 0.15 to 0.35 tile wide falling to 30%, then lone trees for another 0.3 tile. Edges follow slopes, rivers and field blocks. Gallery woods: both banks of every river outside deserts, 0.06 to 0.15 tile wide, 60 to 80% of their length.

**Size against towns:** a typical broadleaf is drawn 0.26 tile high, as large as Rome's basilica in `town_rome.jpg`. Reduce tree heights to **0.55 to 0.6** of today's (broadleaf 0.15, spruce 0.18, rainforest 0.19, olive 0.09) and raise the count to keep the cover.

**Variation inside one wood:** two or three species in clumps of 5 to 30, height spread ±35%, brightness ±10%, hue ±5°. Today's tint range of 0.74 to 1.2 is too wide and makes confetti.

## 6. Coasts

### Two independent answers

Each coast tile gets one **shore class** and, separately, a yes or no for a **reef** offshore. Store it once at loading and blend across tiles over 0.5 tile.

Inputs for a land tile beside the sea, all from data the renderer has:
- `H`: highest relief sample within about 1 tile, in metres
- `low`: share of land samples under 30 m within about 2 tiles
- `D`: mean depth of the sea samples in the same square, in metres
- `exp`: of 16 directions, the share with at least 12 tiles of open water
- `riv`: half-width of the largest river mouth within `1.5 + 45 × half-width` tiles, as `buildRivers` gives it **today**. If river widths change, keep this old number for the rule
- `lat`, `lon`, Köppen class

`ice` (once under ice sheets) is: latitude ≥ 56°N, unless Cfb and H < 80; or south of 42°S; or north of 48°N between 170 and 121°W; or north of 46°N between 75 and 52°W.

Take the first that fits:

| # | Class | Rule |
|---|---|---|
| 1 | Fjord | `ice` and H ≥ 250 |
| 2 | Skerries | `ice`, unless riv ≥ 0.12 and D < 12 |
| 3 | Cliff | H ≥ 330 and (low < 0.2, or low < 0.45 and D ≥ 50) |
| 4 | Mangrove | abs(lat) < 28, class A, Cwa or Cfa, low ≥ 0.6, H < 60, and (riv ≥ 0.05 and D < 60, or exp < 0.4 and D < 30) |
| 5 | Mud and marsh | low ≥ 0.6, H < 60, and (riv ≥ 0.05 and D < 35, or riv ≥ 0.12, or D < 14 and exp < 0.45) |
| 6 | Rocky | H ≥ 150 and (low < 0.3 or D ≥ 50); or abs(lat) ≥ 43, H ≥ 60, low < 0.5, D ≥ 30 |
| 7 | Shingle and chalk | abs(lat) ≥ 49 and H ≥ 60 |
| 8 | Beach | everything else |

**Reef:** abs(lat) ≤ 30, riv < 0.05, class not mud or mangrove, not a desert climate unless in the Red Sea or Gulf (32 to 60°E, 12 to 30°N), and not in cold or muddy seas. Exclude the Atlantic coast of Africa, the Pacific coast of the Americas, northern South America from 60 to 38°W, the Bay of Bengal north of 13°N, the Gulf of Tonkin and the East China Sea. Reefs need warm water above about 18°C and depths under 50 m, and are missing beside cold currents and great rivers [S16].

**How well the rule works** [M]. It was run on the real map at 78 places whose coast is known, looking at the coast tiles within 3 tiles. 69 came out right. The thresholds were tuned on these same places, so expect a lower share elsewhere. World totals by coast tile: beach 25%, cliff 19%, skerries 19%, fjord 14%, rocky 13%, mud 5%, mangrove 4%, shingle 1%. Skerries and fjords look frequent because tiles are narrow in the far north and its coasts are ragged. For comparison, satellites find 31% of ice-free shores sandy or gravelly, most in Africa (66%) and least in Europe (22%) [S17].

**Named places that need an override**, because the rule gets them wrong or misses their fame:

| Place | Lon, lat | Draw as |
|---|---|---|
| Lofoten | 14.5, 68.3 | Fjord, needle peaks straight from the sea |
| West Scotland | −5.6, 57.3 | Fjord |
| British Columbia | −127.8, 52.3 | Fjord, forest to the water |
| Faroe Islands | −7, 62.1 | Cliff with green tops |
| Namib | 14.6, −23.5 | Beach, orange dunes falling into cold sea |
| The Wash and Fens | 0.3, 52.9 | Mud and marsh |
| Camargue | 4.6, 43.4 | Mud, lagoons, one sand bar |
| Gulf of Tonkin, north shore | 108.5, 21.6 | Mangrove; limestone towers at Hạ Long (107.1, 20.9) |
| Tahiti and high Pacific islands | −149.4, −17.7 | Cliff, with a reef ring and lagoon |
| Strait of Dover, both shores | 1.4, 51.1 | White chalk cliff, `#E3E0D2` |
| Wadden Sea | 8, 53.7 | Tidal flats and a chain of sand islands |
| Cliffs of west Ireland | −9.5, 53 | Cliff, heavy surf |
| Great Barrier Reef | 146 to 152, −16 to −23 | Broken reef line 1.5 to 4 tiles offshore |
| Bahama Banks | −78, 24.5 | Huge pale turquoise shallows |

### How each class looks

| Class | Edge of the land | Strip colour (albedo) | Water beside it | Surf |
|---|---|---|---|---|
| Fjord | Steep wall, no strip; arms 0.15 to 0.4 tile wide reaching 1 to 4 tiles inland where the real relief allows | rock | dark at once | none inside, thin at the mouth |
| Skerries | Broken by 3 to 10 islets per tile within 0.5 tile | `#8D877C` rounded rock, pine | dark, clear | thin rings on the outer side |
| Cliff | Dark band 0.05 to 0.12 tile, lit by the sun, small coves | rock of the region | deep within 0.15 tile | narrow, bright, close in |
| Rocky | Uneven, pocket beaches in bays | rock, bays `#C2B083` | medium | broken patches |
| Shingle and chalk | Narrow straight strip | `#A39B8A` | grey-green | one even line |
| Beach | Strip 0.05 to 0.14 tile, widest where exposed, dune line behind | `#D9C49A`; tropics `#E8DCBE`; North Sea `#BFB08C`; volcanic `#6B6158` | pale shelf 0.15 to 0.4 tile | 2 to 3 soft lines |
| Mud and marsh | No clear edge. Wet flats with winding creeks, 0.1 to 0.5 tile wide | `#8B7E62` mud, `#7B8150` marsh | brown to olive | none |
| Mangrove | Green straight into the water, creeks | MGV | olive-brown | none |
| Reef (added) | Lagoon then broken reef line, 0.15 to 0.6 tile out | reef flat `#8FA98A` | bright lagoon, then sudden deep | white line on the **reef**, not the beach |

**Strongly reduce the halo.** The outline at the water's edge may appear on at most 60% of any coast and never at one constant width.

### Water by region

On-screen targets in sun, straight down, without glitter.

| Sea | Shallow (0 to 10 m) | Shelf (10 to 80 m) | Deep | Clear? |
|---|---|---|---|---|
| North Atlantic, Norwegian, Labrador | `#4A6B66` | `#2C4B54` | `#1B3443` | poor |
| North Sea, Channel, Irish Sea | `#77806A` | `#4B655F` | `#2E4C55` | very poor |
| Baltic, Arctic bays | `#56685A` | `#374F4B` | `#253C40` | poor |
| Mediterranean, Black Sea | `#4E9A9B` | `#23697F` | `#153F5F` | good (Black Sea one step darker) |
| Tropical with reef | `#6FC0B4` | `#2F8C9C` | `#124A6E` | excellent |
| Tropical without reef | `#6A9C86` | `#35737C` | `#174A66` | fair |
| Yellow Sea, Bohai, northern Bay of Bengal, Amazon mouth | `#A08F62` | `#76805F` | `#3C6063` | silt |
| Cold currents: Peru, Namibia, Canaries, California | `#5F7F72` | `#35605F` | `#1F4450` | green |
| Southern Ocean | `#47666B` | `#2A4956` | `#172F40` | fair |

- Blend seas over 10 to 20 tiles. Key them to latitude, the coast classes nearby, and the named boxes above.
- **Silt plumes** at mouths with riv ≥ 0.10: a fan 2 to 6 tiles long, bent along the coast, `#A08F62` to sea colour, soft and torn at the edge. Named: Amazon, Huang He, Yangtze, Ganges, Indus, Mississippi, Irrawaddy. Sediment really shows as brown water against the darker open sea [S18].
- Today's open sea is one saturated teal. Lower it: no deep water above HSV saturation 0.72, except beside reefs.

**Waves by zoom.** Swell spacing follows the zoom so it never shimmers: 0.06 tile at distance 8, 0.25 at 33, 0.5 at 65, 1.2 at 150 as faint wind bands only. Blend two neighbouring scales. Calm inside bays (`exp` < 0.2), strong on exposed coasts. Glitter: one broad patch toward the sun of at most 15% of the water on screen, peak below full white.

## 7. Rivers and lakes

| Kind | Where | Form | Water (on screen) |
|---|---|---|---|
| Mountain stream | real slope over 1% | Almost straight, in a V valley, pale stones | `#5F8588` |
| Upland river | hills | Follows the valley, wooded banks | `#48696B` |
| Lowland meanderer | slope under 0.05%, humid | Loops, oxbows, sand on inner bends, wet meadow | `#56695A` |
| Braided | below glaciers and in dry mountains: Brahmaputra, upper Indus, Alpine forelands, Tarim | 3 to 5 threads in a pale gravel bed | `#8C9A90` on `#B8B2A0` |
| Silt river | Huang He, Ganges, Indus, Mekong, Amazon main stem, Nile in flood | Broad, bars | `#9A8558`; Huang He `#B08D52` |
| Black water | Rio Negro and its kind; the largest such river [S19] | Dark between unbroken forest | `#2B2A22` |
| Desert river | Nile, Tigris, Euphrates, Indus, Amu Darya, Niger bend | Green strip, hard edge | `#3F6A68` |

- **Width.** `half = min(0.15, 0.004 + 0.0048 · n^0.72)`, where `n` is the number of tile edges gathered. That gives 0.009 at the source, 0.045 at n = 20, 0.136 at n = 100. Today's formula gives 0.022, 0.056 and its cap. The screen minimum (`uMin`) must not make brooks as wide as rivers: brooks fade out instead, beyond distance 65.
- **Meanders.** Real loops are about 11 channel widths long with a bend radius of 2 to 3 widths [S20]. Use wavelength 11 × full width, height 3 to 5 widths, in lowlands only. **Limit:** never more than 0.28 tile from the tile edge the rules use, and none within 0.4 tile of a bridge, a crossing or a town. Recompute ground, picking and ribbon from the same line.
- **Banks:** width ±25% along the course; outer bends dark and cut, inner bends with a bar `#C4B48C`. Damp ground to 2 widths, flood meadow to 6 widths in lowlands (colour: wet, `m` = 1).
- **Joins:** tributaries meet at 30 to 60° pointing downstream, edges tangent, no overlap line. Mouths widen 1.5 to 3 times over 0.6 tile (estuary) or split in 2 to 5 arms (delta).
- **The Rhine** is the test piece: lake, then a flat plain up to 40 km wide between two ranges, then a gorge from Bingen to Bonn [S21], then a wide low delta. Before the 19th century its upper plain was loops, side arms and islands [S21]; draw it so.

**The Nile.** From the air the contrast between fields and desert is stark and made by the valley's raised walls, and in places the strip narrows nearly to the river [S22].
- Valley floor 0.35 to 0.7 tile wide, uneven, off-centre, more often on the west bank. Edge no more than 0.04 tile soft.
- A low scarp at the edge, 0.03 to 0.06 tile high, lit on one side. Above it HAM, never dune, along most of the east bank.
- OAS colour in small rectangles, long side across the river, with thin canals and palm lines. Villages are the game's; add none.
- Seasons: the flood comes from July to October [S23]. In the summer turn draw 30% of the fields as brown water `#8C7A50`; in the winter turn all green.
- The delta is one wide green fan with fine canals, pale lagoons and a sand bar along the sea, not three green tubes.

**Lakes**

| Lake | Water (on screen) | Shore |
|---|---|---|
| Alpine (none on the map in region one) | `#3E7F8C` rim, `#1F4F66` middle | narrow, wooded, steep on one side |
| Northern shield | `#24393F` | rock and spruce to the edge |
| High plateau: Titicaca, Qinghai, Namtso | `#2F7FA3`, rim `#7FB7B5` | bare, pale beach |
| Salt: Dead Sea, Urmia, Van, Lop Nor | `#6FA6A0`, rim SALT | white ring, no trees |
| Rift and tropical: Victoria, Tanganyika | `#2F6B72` | papyrus or steep walls |
| Shallow: Chad, Aral edges, Balkhash | `#8A9A78` | reeds, no clear edge |

Depth runs from rim to middle over 0.3 to 1 tile. No surf on lakes under 8 tiles wide.

## 8. Crops and worked land

| Region | Pattern, 1000 to 1500 | Parcel in tiles | Notes |
|---|---|---|---|
| North-west and central Europe | Open-field strips: two or three great fields per village, strips grouped in furlongs, one field fallow [S24] | strips 0.012 × 0.12, blocks 0.15 | Curved slightly; no hedges; waste and wood between villages |
| Atlantic edge: Brittany, Wales, Ireland, Galicia | Small enclosures | 0.05 × 0.06 | Dark banks |
| Mediterranean | Small grain plots, olives in grids, vines on slopes, terraces over 20° | 0.04 to 0.07 | Ground shows between trees |
| Eastern Europe | Clearings in forest | 0.1 | Ragged edge of trees |
| Nile, Mesopotamia, Indus | Canal strips | 0.03 × 0.09 | Hard desert edge |
| North India, north China | Fine grain mosaic, no wood | 0.03 to 0.05 | Mud-brown in winter; loess terraces along contours |
| South China, Japan, Java, mainland south-east Asia | Paddies; terraces on slopes | 0.02 to 0.05 | Wet `#7F9A94` in spring, `#6F9447` growing, `#B7A04F` ripe |
| West Africa, savanna | Round clearings with trees left standing | 0.06 | |
| Mexico, Maya | Small plots in scrub; raised beds only in the Basin of Mexico | 0.03 | |
| Andes | Contour terraces | 0.015 × 0.1 | Only 2,000 to 4,000 m |
| Steppe, Tibet | Pasture, no fields | | Worn ground at wells |

Field colours are the palette of the climate ±10% brightness and ±6° hue. Three shares: about a third each growing, ripe or stubble, and bare or fallow. **Worked land thins with distance from a town:** 70% at the walls, 15% at 1.5 tiles, 0 at 2.5.

**Towns and roads:** bare earth `#9A8360` from the wall outward over 0.08 to 0.15 tile, darker at gates, paths leading to the fields, contact shade 0.03 tile. Roads: earth `#A08B66` in wet lands, `#C6AE84` in deserts, 15% brightness contrast at most, worn verges, curving round slopes above 25°.

## 9. Deserts

Sand seas are a minority; most of the Sahara is rock plateau and gravel [S25].

| Key | Base | Light patch | Dark patch |
|---|---|---|---|
| ERG Sahara, pale gold | `#D3B383` → `#DFB37A` / `#5F5B4C` | `#DEC297` → `#E9C18C` / `#656359` | `#C29E6C` → `#CA9C65` / `#564F3E` |
| ERG Arabia and Namib, orange | `#C9935F` → `#D19158` / `#594935` | `#D5A673` → `#E0A56B` / `#605342` | `#B47D4C` → `#B87A47` / `#4E3C29` |
| ERG Taklamakan and Gobi, grey-buff | `#C2AC84` → `#CCAB7B` / `#56574D` | `#CDBA95` → `#D9BA8B` / `#5C5F58` | `#AE9870` → `#B49668` / `#4C4B40` |
| REG gravel plain | `#B59C78` → `#BC9A70` / `#504E45` | `#C2AB88` → `#CCAA7F` / `#56564F` | `#97805F` → `#9A7D59` / `#403E35` |
| HAM rock plateau | `#A58662` → `#A9835B` / `#474137` | `#B79A74` → `#BE986C` / `#514C42` | `#7C6148` → `#7C5D42` / `#332C26` |
| WADI dry river bed | `#CDBB98` → `#D9BB8E` / `#5C5F5A` | `#D8C9AA` → `#E5C99F` / `#626765` | `#B39F7B` → `#BA9D73` / `#4F4F47` |
| SALT salt flat | `#DDD8C8` → `#E9D8BB` / `#657078` | `#E8E4D8` → `#EFDEC5` / `#6B7782` | `#C4BBA4` → `#CFBB99` / `#585F61` |
| OAS oasis and Nile fields | `#6A7C3E` → `#6B7839` / `#2B3B20` | `#7F8C4A` → `#828945` / `#354428` | `#4F6433` → `#4E5F2F` / `#1D2E19` |
| LAVA Harrat and Tibesti lava | `#5E5148` → `#5D4C42` / `#242325` | `#71625A` → `#715E53` / `#2D2D31` | `#463C36` → `#443730` / `#18181A` |

| Form | Share of BWh, about | Rule | How it looks |
|---|---|---|---|
| Sand sea (ERG) | 20% | Named boxes first, else low-lying basin with local relief under 60 m | Long dunes, lit crests |
| Gravel plain (REG) | 45% | flat and not ERG | Smooth, faint darker patches 2 to 6 tiles across. The quiet base |
| Rock plateau (HAM) | 30% | real height over 350 m, or local relief 60 to 250 m | Flat top, a dark sharp edge with a lit or shaded step, short gullies |
| Mountains | the rest | terrain | section 4 |
| Dry river (WADI) | lines | downhill from real relief, where no river flag exists | Pale branching line 0.02 to 0.06 tile, a few dots of green |
| Salt flat (SALT) | under 2% | named, plus closed basins under 50 m | White-grey, hard outline, faint polygon lines |
| Oasis | towns and named | 0.1 to 0.3 tile | Palm clump, tiny fields, hard edge |

**Named sand seas** (centre, size in tiles, dune kind, direction of the dune lines): Grand Erg Occidental (0.5°E, 30.5°N, 16 × 8, star and linear, 20°); Grand Erg Oriental (8, 31, 18 × 14, star, none); Erg Chech (−3, 26, 24 × 12, linear, 45°); Murzuq (13, 25, 12 × 8, complex, 20°); Great Sand Sea (25, 27, 12 × 18, linear, 165°); Rub al-Khali (50, 20, 44 × 18, linear west, star east, 60°); Nafud (41, 28.3, 12 × 6, crescent, 90°); Taklamakan (82.5, 38.8, 36 × 12, crescent ridges, 100°); Badain Jaran (102.5, 40, 10 × 8, star, tallest); Thar (71, 27, 14 × 14, parabolic, half-grassed, 45°); Namib (15, −24.7, 4 × 12, linear, 170°). Centres and directions are general knowledge: check the placing against relief.

- **Dune drawing.** Spacing 0.12 to 0.25 tile, slightly wandering, with Y-shaped joins. One gentle side and one steep side of at most 34°: a bright line along the crest and a narrow soft shadow. Height for the light 0.03 tile; brightness contrast 12% at distance 33, 6% at 65, nothing but a faint grain at 150. Star dunes: three to five arms, spacing 0.3 to 0.5.
- **Colour:** Arabia is red-orange (from iron-stained feldspar sand), with dunes to 250 m and pale gravel and gypsum flats between [S26]. Northern Sahara pale gold. Taklamakan grey-buff.
- **Named salt flats:** Chott el-Djerid, Qattara, Dasht-e Kavir, Dasht-e Lut edge, Rann of Kutch, Uyuni, Atacama, Lop Nor, Danakil.
- **Quiet rule:** at least half of any desert view at distance 33 or more must be nearly plain.

## 10. Seasons and weather

| Season | Ground | Trees | Water | Light |
|---|---|---|---|---|
| Spring | First green on wet ground and south slopes; brown remains high up | Broadleaf lighter and yellower; almond-pink specks in the Mediterranean and Japan, under 3% | Rivers 10% wider below snowy ranges, browner | neutral |
| Summer | Table | Full | Clear | as section 2 |
| Autumn | Stubble, ploughland | By species: beech `#A8642F`, oak `#8F6B38`, birch and aspen `#C09A3C`, larch `#B08A3E`, maple `#A8452B` (eastern North America and Japan only). 60 to 75% turned; spruce and pine do not turn. North and high ground first | Mist in valleys | sky light warmer by 5% |
| Winter, no snow | Table | Bare crowns: grey-brown, cover reads 60% | Darker, greyer | Sun 4.0, colour `#FFE3C4`, sky light 1.15 |
| Winter, snow | Snow on every tile the game marks | Conifers stay dark: on closed forest 30% white, the rest dark green; bare wood shows brown | Ice north of 60°N inland and in the Gulf of Bothnia: `#D3DEE4`, rivers with dark leads | as above |
| Monsoon | Deep wet green, flooded paddies, swollen brown rivers | Full | Silty | Clouds 1.5 times, haze +10% |

**Seasonal snow must cover the game's tiles.** Vary thickness only: at least 75% of open ground white, at least 45% on slopes above 45°, drifts on lee sides, roads and ploughland showing through as thin lines. The edge belt is 0.8 tile wide and never reaches past the middle of a snow-free tile.

**Clouds:** cover 8 to 15% of the view, from distance 45 to 200. Separate heaps with flat grey bases `#9FA9B5`, tops `#F5F2EC`, size 2 to 6 tiles in groups, height 0.6 to 1.2 tiles. None within 30% of the screen's centre, over the selected army or town, or over names. Their shadows: 18% at most, edge 0.8 tile soft, exactly below along the sun.

## 11. What shows at each camera distance

| | 8 | 33 | 65 | 150 | 330 |
|---|---|---|---|---|---|
| **Ground** | Photo texture, tufts, paths | Field parcels, worn earth, meadow tones | Field blocks, moisture | Climate and wood pattern | Paper with a wash |
| **Woods** | Single trees with lit crowns | Clumps, lone trees at edges | Canopy with ragged edge, few clumps | Dark textured areas | Small drawn tree marks, green wash |
| **Mountains** | Cliffs, scree, gullies | Spurs and gullies | Ridges, valleys, snow | Main ridges, foothills | Inked ridge lines, sepia shade |
| **Coast** | Breakers, rocks, creeks | Strip and surf by class | Class by colour and edge | Water colour only | Ink line, three ripple lines |
| **Rivers** | Banks, bars, trees | Meanders, gallery wood | Line with damp edge | Great rivers only | Ink-blue line |
| **Desert** | Dune slopes, stones | Crests, wadis, scarps | Dune grain, plateau edges | Sand, gravel and rock as tones | Dots for sand |
| **Clouds** | none | none | few | full | none |

**Changeovers.** Each runs over a distance ratio of at least 1.5, and each element has its own. Never let two large ones peak together.

| From | To | Distances |
|---|---|---|
| Single trees | Clumps | 16 to 30 |
| Clumps | Ground canopy | 50 to 100 |
| Field parcels | Field blocks | 40 to 70 |
| Landscape | Atlas | 200 to 320: first saturation falls (200 to 250), then ink appears (230 to 290), then paper (260 to 320) |

**Far atlas.** Paper `#D9C79F`, grain ±3%. Washes at 30 to 40% over it: forest `#8D9A6B`, rainforest `#7C9068`, farmland `#C3BC84`, steppe `#CDB77F`, savanna `#CCB36F`, desert `#E3C48C`, mountains `#B79F7C`, tundra `#B9B59B`, ice `#ECE9DF`. Sea `#A9B9B4` near land to `#8FA5A6` far out. Ink `#4A3623`, ridge shade `#7A5C3C` at 35%. Ridges come from the finer relief, as single tapering strokes on the shaded side, replacing the even hatching. No colour in a wash may come within 25° of hue **and** 0.15 of saturation of a realm colour.

### What must stay quiet

- **Saturation order:** selection, then flags and realm colours, then town roofs, then sea, then land.
- **Under names and labels:** brightness contrast within 0.3 tile below 15%. Fade dunes, field edges and canopy texture by half under names if a check fails.
- **Under armies and towns:** no tree within 0.25 tile of a figure, as the tree clearings already do. No cloud, no glitter.
- **Borders and roads** must keep at least today's contrast against the new ground. Test on ERG, snow, SALT and JUN, the four extremes.
- **Political and other realm views:** land detail at 50%; clouds, glitter, mist and autumn colour off.
- **Fog of war:** unseen land stays clearly duller than winter land. Snow in fog must not look like seen snow.
- **Movement:** only water, smoke, flags and clouds move. Trees and grass stay still.
- **Colour-blind patterns:** judge over JUN and ERG.

## 12. The twelve faults: one technique each

Costs are estimates for the M4 at High, in milliseconds of graphics time per picture; 16.7 is the whole budget at 60 a second. Target for all of this together: **at most 3 ms more** than today. Medium gets the items marked M; Low keeps palettes, coast class, canopy colour and light, which are nearly free.

**Shared groundwork, before the faults**

| Data | Where it goes | New texture? |
|---|---|---|
| Palette key, coast class with reef bit, snow tier, range character | One RGBA byte texture per tile, read with `texelFetch`. **Replaces `uSnow`** | no |
| Wood cover and worked-land share, 4 samples a tile | Blue and alpha of `uCoast` (RG becomes RGBA; about 16 MB more graphics memory with mipmaps) | no |
| Season palettes | 18 keys × 2 hemispheres as `vec3` uniforms, mixed on the processor when the season moves. Replaces `seasonGrade` on ground | no |
| Finer relief | One new texture: 15 of 16 used. If it also needs a lookup table, that makes 16, so nothing else may be added | yes, one or two |

Compute cover once and let `forests.ts` and the shader read the **same** array. Do not write the formula twice.

| # | Fault | Preferred technique | Cost | Fallback |
|---|---|---|---|---|
| 1 | Forest squares | Each tree has a fixed random rank. The vertex shader shrinks it to nothing when its rank exceeds the share allowed at **its own** distance from the camera; the ground canopy gains exactly that share of cover. A chunk is hidden only when all its trees are at zero. Between distances 16 and 100 use **clump cards**: 5 to 9 crowns photographed together by the existing tree baker, 12 to 16 a tile. M | +0.6 ms; up to about 60,000 cards at distance 65 | No clumps. Single trees fade by rank over 30 to 70, canopy beneath from 25 |
| 2 | Lime green | Explicit palette keys and moisture, as section 3. Remove colour guessing. Worth doing together with fault 3 | +0.2 ms | Recolour `GROUND` per climate in the vertex colours, no seasons table |
| 3 | Flat light | Numbers of section 2. Own tone function through three.js `CustomToneMapping`, so Low gets it too. A baked terrain shadow only if the finer relief does not do it, in the last free texture | 0 to +0.2 ms; about 0.3 s of work at loading, in steps | Keep the sun fixed and bake one direction. Cascaded shadow maps exist in three.js, but every patched material must be set up for them [S10], and the scene is drawn once more for each cascade |
| 4 | Crumpled mountains | Real relief from ETOPO at **8 samples a tile, kept only where the ground is rugged** (`fineRelief.ts`, being built while this was written). Shader takes slopes and hollows from it; the near mesh takes its heights. Detail tile becomes **directional**: eroded ridges running one way, turned to the range's direction in steps of 22.5° with two samples blended, height from section 4. M without the second blend | +0.5 ms; memory and download to be measured on the finished file | An even grid of 5 samples a tile, 7,200 × 2,560: about 50 MB of graphics memory with mipmaps, download about 4 MB [M, scaled up from a quarter of the map]. And one undirected detail tile at 0.3 height |
| 5 | Broccoli trees | Rebake at 256 pixels with two sun-independent channels: shape normal and crown depth. Light crowns as one round volume (blend the card normal 50% to a dome), add light through thin edges, and use alpha to coverage for soft outlines; the scene is already multisampled. Sizes and clumping from section 5. M | +0.4 ms; sheet grows from about 1.3 to about 4 MB | Keep 128 pixels, drop the ruffle noise, narrow the tint range, mix species in clumps |
| 6 | One coast | Coast class and reef from section 6, blended, choosing strip width, colour, surf and water table in one shader branch each. Surf phase from the shore distance already in `uCoast`, strength from exposure. M | +0.3 ms on the sea | Classes change colour and strip width only; surf strength from latitude |
| 7 | Tube rivers | New centre line (meander, limit 0.28 tile) built before the valley stamp, so ground, picking and ribbon share it. Ribbon gets uneven banks, bars on inner bends, silt colour; the damp and green strips come from the river channel with a **hard** edge in dry lands | +0.1 ms | Keep today's line; new widths, colours and edges only |
| 8 | Smudged desert | Dune height function with a sharp crest: `1 - abs(fract(x) * 2 - 1)` skewed 70 to 30, bent by slow noise, direction from the sand sea. Its derivative goes into the light normal. Erg, reg and hamada from section 9; scarps from the finer relief; wadis baked into the worked-land channel as values for deserts | +0.2 ms, deserts only | One tiling dune normal texture as a ninth ground layer |
| 9 | Foggy clouds | 30 to 60 **cloud groups**, each 8 to 20 soft round cards lit by a dome normal, drawn into a half-size buffer, placed from a fixed list that the shadow shader also reads as up to 16 discs in view | +0.7 ms, distance 45 to 200 only | Keep the plane; two-sample parallax, sharper threshold, opacity 0.35, hole at the centre |
| 10 | Seasons as a tint | Season palettes from the groundwork; species autumn colour by tree variant; snow depth field (slope, drift, wood) instead of a flat mix; frozen water by latitude | +0.1 ms | Tint by climate key instead of by latitude |
| 11 | Stickers | Ground shader draws worked land from the cover map: parcels from warped cells, pattern by region. Town fields stay and take the shader's colours; their outer edge dissolves in noise. Earth and contact ring from the town list written into the same channel. M as colour blocks only | +0.4 ms inside distance 70 | Keep meshes, mute them to the ground colour ±10%, add the earth ring |
| 12 | Beige atlas | Washes from palette keys, ridge strokes from the finer relief: ink where the slope faces away and curvature is high, width fixed in pixels. Staggered changeover of section 11 | −0.2 ms if close detail is skipped there | A pre-drawn atlas picture of 4,096 × 1,456 as one texture, used only far out |

**Order of saving** if the budget is exceeded: clouds to the fallback, second mountain blend, second ground-photo sample beyond distance 25, clump count by a third. Never the light, the palettes or the forest blend.

**Proof for fault 1.** Average colour of a 10 × 10 tile forest at distances 20, 30, 45, 65, 90 and 130, same place, clouds and haze off: brightness within 4% and hue within 4° from step to step.

**Region one** (Rhine, Alps, north Italy) uses ATL, CEF, MED, HUM (the Po plain is Cfa), OAK, MIX, LIM and GRA. Its seven signs: pale Alpine wall with a dark wooded foot; flat plain between Vosges and Black Forest, both dark; Rhine gorge; strips around towns in the north; the flat, hazy, finely worked Po plain; the sudden mountain wall above it; the steep Ligurian coast against the muddy Po delta.

## 13. Sources

Opened on 1 January 2027 through a reading tool that returns extracts, so long pages were read in part. Claims without a mark do not come from these.

| | Source | Used for |
|---|---|---|
| S1 | Patterson and Jenny, *The Development and Rationale of Cross-blended Hypsometric Tints*, Cartographic Perspectives 69: cartographicperspectives.org | Lowland colour by climate |
| S2 | Patterson and Kelso, *Hal Shelton Revisited*, Cartographic Perspectives 47 (copy at carto.geogr.msu.ru) | Soft, unobtrusive natural colour as a backdrop; its authors also find Shelton's yellow-green pasture too bright |
| S3 | Wikipedia, *Snow line* | Snow heights, aspect, dryness |
| S4 | Wikipedia, *Tree line* | Tree heights, except Ecuador |
| S5 | Wikipedia, *Himalayas* | Four belts, snow line |
| S6 | Wikipedia, *Appalachian Mountains* | Even parallel ridges, water gaps |
| S7 | Wikipedia, *Alluvial fan* | Where fans form |
| S8 | Inigo Quilez, *Fog*: iquilezles.org/articles/fog | Separate fading and added light, fog tinted by the sun |
| S9 | Inigo Quilez, *Outdoors lighting*: iquilezles.org/articles/outdoorslighting | Weak fill, occlusion not on the sun |
| S10 | three.js documentation, *CSM* and *Material*; three.js 0.186.1 source in `node_modules` (tone curve, sky light) | Technique facts |
| S11 | Wikipedia, *Terrain cartography* | North-west light, inverted relief |
| S12 | Wikipedia, *Aerial perspective* | Haze |
| S13 | Wikipedia, *Taiga* | Species by region, open northern woodland |
| S14 | Wikipedia, *Savanna* | Tree cover |
| S15 | Wikipedia, *Tiger bush* | Bands, slope, spacing |
| S16 | Wikipedia, *Coral reef* | Limits of reefs |
| S17 | NASA, *Landsat-based Global Study of World's Beaches*: science.nasa.gov | Sandy shares |
| S18 | European Space Agency and Copernicus picture descriptions, **read only as search extracts** (Zeeland, Queensland) | Brown silt water |
| S19 | Wikipedia, *Blackwater river* | Rio Negro |
| S20 | Wikipedia, *Meander* | Loop proportions |
| S21 | Wikipedia, *Rhine* | Plain width, gorge, old loops |
| S22 | NASA Earth Observatory, *Nile Bend, Egypt*: science.nasa.gov | Hard edge of the fields |
| S23 | Wikipedia, *Nile* | Flood months |
| S24 | Wikipedia, *Open-field system* | Strips and great fields |
| S25 | Wikipedia, *Sahara*, for the landforms; the order of shares **only from search extracts**. The percentages in section 9 are art choices | Desert forms |
| S26 | Wikipedia, *Rub' al Khali* | Dune height and colour |

**Not checked:** no shader was changed, so no number here has been seen in a rendered picture. The colour targets come from a small copy of the light formulas and leave out the materials' faint shine, ground photographs, occlusion and haze. Water colours, sand-sea centres, lake colours, most autumn colours and Ecuador's tree line are general knowledge. The studied pictures may be older than the code.
