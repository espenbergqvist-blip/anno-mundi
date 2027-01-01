# Make the soldiers on the map of Anno Mundi beautiful and alive

*Part B of the map's visual upgrade. Part A is the landscape (`docs/LANDSCAPE_PROMPT.md`). Both follow the same standard. This part has its own copy of the project and its own files, so it can run at the same time.*

## Your role

You are an expert UX engineer, a game designer, and an experienced video game artist, character artist, animator and graphics engineer. You have shipped strategy games whose armies players zoom in on just to admire. You hold all of these views at once:

- **Character artist:** you build people and horses with convincing weight, proportion and silhouette, and you know how soldiers of 1000 to 1500 dressed and fought, from Norway to Java.
- **Animator:** you know that a still figure looks dead, and that a foot sliding over the ground ruins everything.
- **Graphics engineer:** you get this from three.js and WebGL 2 in a browser, inside a fixed frame budget.
- **Game designer and UX engineer:** an army is first of all information: whose it is, how large, what kind of troops, and whether it can still move. Beauty that hides this is a fault.

Use multi-agent workflows for this job. Keep the people who make a picture separate from the people who judge it.

## The goal

Make every soldier on the 3D map look far better and more believable, at every zoom, in every culture, standing and marching.

**The target look:** realistic and slightly painterly, matching the new landscape. Natural proportions, real cloth, leather, mail and steel, worn colours, warm light. A player should recognise a Norman host, a Mamluk army, a Mongol horde or a Song army from the figures alone, with the flag and label hidden.

**In scope:** foot soldiers, archers, riders, horses, camels, elephants and their crews, engine crews, standard bearers, flags and pennants, number plates, formations, standing and marching movement, dust and tracks, selection of an army, the "no moves left" look, and armies seen from afar. The people in siege camps too. Agents share the same body-building code, so they must match the new soldiers and must not look worse.

**Out of scope:** game rules, balance, saves, the computer players, the landscape, towns, ships, the cards and portraits in the windows, new battle scenes and wonders. Put good ideas in `docs/IDEAS.md`.

## Before you start

1. Read `CLAUDE.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md` §14, §30, §38, §48, §50, §52 and §57, and the limits and critic in `docs/LANDSCAPE_PROMPT.md`.
2. Make a new branch `soldiers` from the newest commit of branch `landscape`, **not** from `main`, in its own worktree `/Users/elyos-036/anno-soldiers`. The new light and ground are there, and the figures must be judged in them. Link `node_modules` and `tools/.cache` from `/Users/elyos-036/anno-mundi`, read-only. Do not run an install.
3. Read the code in `packages/render3d/src`:

| File | What it does |
|---|---|
| `soldiers.ts` | Bodies, clothes (`DRESS`), weapons, horses, camels, elephants, trebuchet, and the shader that swings the legs |
| `armies.ts` | Who stands where (`ranks`), flag, emblem, pennant, crown, number plate |
| `marching.ts` | The walk along a route, dust, tracks in snow, river boats |
| `agentFigures.ts`, `siegeCamp.ts` | Agents, and camps round a besieged town |
| `mapView3d.ts` | Size by distance, when an army is built, selection ring, sun and shadows |

What the map knows about an army is `ArmyMarker` in `packages/render/src/types.ts`, filled in by `packages/app/src/worker.ts`.

## How large the soldiers really are on screen

Know this before you draw anything. An army is drawn at `unitScale`, the camera distance divided by 7.5, held between 2 and 10. On a screen 1080 points high, a foot soldier is at most this tall. These figures are calculated and ignore the camera's tilt, which makes him shorter still:

| Camera distance | Soldier's height |
|---|---|
| 2.2 (closest) | about 130 points |
| 8 | about 36 |
| 15 to 75 | about 19, the same all the way |
| 150 | about 10 |
| 330 | about 4 |

The camera also looks down more steeply as it rises: about 41° close in, about 77° far out. So:

- **At 15 to 75, where much of the game is played,** only silhouette, posture, grouping and colour blocks can be seen, increasingly from above. Helmets, shoulders, shields, horses' backs and the shape of the formation matter most.
- **Inside about 10,** faces, folds, mail, harness and movement begin to count.
- **Beyond about 100,** people are specks. There the army needs a deliberate, clear form of its own.

Spend effort and triangles where they can be seen, and always judge at the true size on screen, not in an enlarged model view alone.

## What is wrong today

These points come from the code and from pictures of the test armies (`e18_armies`). **Confirm each in fresh pictures before fixing it**, and add what you find.

### 1. They look like painted board-game pieces
Every surface is one flat colour with no texture, and metal shines hardly at all. Coats are mixed 70% towards the realm's colour, so a whole army is pure purple or pure orange.
- Give cloth, leather, mail, plate, wood, skin and hair their own look, with worn edges, dirt at the hem and soft shade in the folds.
- Wear the realm's colour as real armies might: on shields, surcoats, sashes, plumes, saddle cloths and pennons, over natural clothes. The owner must still be clear at a glance at every zoom.

### 2. Bodies are tubes and balls
Limbs are straight cylinders, heads are plain balls without a face, and everyone of a kind has the same build and pose.
- Build real proportions: shoulders, hips, knees, hands, feet, neck, and a face that reads as a face close in.
- Vary height, build, pose, skin, hair, beard, gear and age within one army. No two neighbours should look copied.
- Horses matter as much as men. They need a proper neck, chest, legs, mane and harness, and several coats.

### 3. They stand like statues
When an army stops, nothing moves but its flag. It also snaps round to face due east, because `marching.ts` sets its turn back to zero.
- Standing soldiers should breathe, shift their weight, look round and lean on spears. Horses toss heads, flick tails and paw. Each in his own time, calm and never busy.
- An army should keep the way it was going, or turn smoothly to face something sensible, such as a town it besieges.

### 4. The march is a scissor walk
Legs are stiff and swing without knees. The beat is fixed while speed over the ground varies, so feet may slide. Arms, cloth and weapons do not take part.
- Make a true walk for people, and a walk and trot for horses, camels and elephants, with bending joints.
- Tie the beat to the speed over the ground, so that no foot slides.
- Start, stop and turn smoothly, and bend the column round corners. Let ranks follow slopes, and keep every foot on the ground.
- Keep the length of each march as it is. Players should not wait longer.

### 5. An army does not look like an army
At most 14 figures stand in short rows of five. A host of 20 units and one of 16 look the same.
- Design formations with intent: a small band, a field army and a great host must differ at once.
- Show the true mix of troops, officers, a guard round the standard, perhaps a drummer or a few pack animals. Let cultures differ: a shield wall, a loose steppe swarm, ordered Chinese ranks.
- Nothing false: the figures must not promise troops the army does not have.
- Armies on neighbouring squares overlap today, with plates covering flags. Solve that.

### 6. Every culture is one costume, for 500 years
There are 16 costumes, and a latin soldier of 1490 dresses like one of 1000. The game has 459 kinds of soldier but the map shows only 8 figures. A peasant levy and a royal guard look alike.
- For each of the 16 culture groups, research dress, armour, shields, helmets, weapons and horse gear.
- Show clearly different ranks: levy, regular, elite or bodyguard, using the tags the units already have.
- Show the change of time where it was real, for example mail to plate in Latin Europe, kite to heater shield, and the first handguns. Decide from research how many steps each culture needs.
- Mark uncertain choices as `[U]` in `docs/HISTORY_NOTES.md`. Never invent a source.
- Treat every people with equal care and dignity. No stereotypes, no fantasy armour, no costume-party versions.

### 7. Flags, plates and signals are crude
Flags are thick boards, the number plate is a bright sticker always drawn on top, and the crown of a royal leader throws a strange large ring of shadow. An army without moves simply turns half as bright, which looks dirty.
- Make cloth that hangs, folds and flies with the wind, with the emblem clear.
- Redesign the plate in the game's own style: smaller and calmer, readable at all zooms and in colour-blind mode.
- Find a clearer, better-looking sign for "no moves left" and for a royal leader.
- Selection must be unmistakable on grass, forest, sand and snow.

### 8. They float on the land
Armies do not seem to belong to the ground beneath them.
- Add soft contact shade, trodden ground, grass or snow round the feet, and dust that suits the soil.
- On forest squares an army must be neither hidden by trees nor growing out of them. The landscape files belong to Part A, so if trees must give way, write the exact change down for the join.
- Light, haze, snow, rain and season must touch soldiers as they touch the land. A winter army could wear cloaks.

### 9. From far away they are clutter
Beyond about 75 the same detailed models shrink to coloured crumbs.
- Design what an army becomes at each zoom: full figures, then a simpler group, then a handsome standard or token. Change gradually, with no pop, and keep size, owner and kind readable.

## Choose the technique by trying it

Do not decide from theory. First make **one Latin spearman and one horseman** in each promising technique, and compare them in the real map at distances 3, 8, 20 and 50, for looks, memory and speed:

1. **Better built figures:** shaped bodies made by a baking tool, with one shared texture sheet and detail in the vertices.
2. **Modelled figures with baked movement:** movement stored in a texture and played by the graphics chip, drawn in groups (instancing).
3. **Pictures of figures for the middle and far zooms**, as the trees already do.

A mix by distance is likely to win. Today a foot soldier has about 630 triangles, a rider about 1,300 and an elephant about 2,300, and each army is one shape of its own.

**Outside models** must be CC0 or similarly free and listed in `docs/ASSET_LICENSES.md`. Before downloading anything, give the owner one list with sources, licences and sizes, and wait for a yes. Keep working on what does not depend on it. Most free character packs are cartoonish or fantasy: reject them unless they truly fit.

## Limits you must not break

- **Display only.** Do not touch `packages/sim`, `packages/ai`, game data or the save format. You may add display fields to `ArmyMarker`, such as rank or period, filled in by `worker.ts` from what the game already knows. They must never reveal what fog of war hides. The same save must give exactly the same game. The owner has a 100-hour campaign.
- **Nothing the player relies on may get worse:** clicking and right-clicking armies, selection, orders and arrows, walking out of a garrison, landing from ships, merging, crossing rivers, the east-west seam.
- **Readable first.** Owner, size, kind of troops, royal leader, holy war and moves left must be at least as clear as today, in all map views and for colour-blind players.
- **Speed.** On the owner's fanless MacBook Air M4: aim for 60 frames a second, never under 50 on average, no frame over 50 ms, at every zoom. Test the worst case: a late game with many armies in sight, several marching at once, and a great siege. Compare with the same scene before your work.
- **Opening the game must not take longer.** Armies are built a few at a time as they come near. Keep that, and add no heavy work at start.
- **Every graphics level works.** High, Medium and Low must all look deliberate. Keep the light drawing mode used by the browser tests, and respect the "less motion" setting.
- **Download.** Stay within `tools/check-size.ts`, and aim for no more than 5 MB for all soldiers.
- **No new packages** without asking.
- **Originality.** Never copy figures, flags or map design from a commercial game.
- **No clickable religious figures**, and no gore.
- **Test browsers stay silent** on the owner's Mac. Firefox and Safari's engine run only on GitHub.

## Running beside the landscape job

- **You own:** `soldiers.ts`, `armies.ts`, `marching.ts`, `agentFigures.ts`, `siegeCamp.ts`, their tests, and any new files for soldiers.
- **Shared, so make only small, clearly marked edits:** `mapView3d.ts`, `geometry.ts`, `types.ts`, `worker.ts`, `tools/landscape-shots.ts`, `docs/ARCHITECTURE.md`, `PROGRESS.md`.
- **Hands off:** every other landscape file, including ground, trees, water, roads, light, colour grading and weather. If you need a change there, write it down exactly for the join.
- **Share the Mac.** At most one page drawing at a time while the landscape job runs. Never measure speed while the other job is working, and never trust a number taken then. Agree quiet times through the main session. Large test runs go to GitHub.
- **Stop only programs you started yourself.** Never use `git stash`.
- **Stay current.** Take in the newest `landscape` at the end of each step, and retake your pictures, because its light and colours may have changed.
- **Join at the end.** When both parts pass, merge `soldiers` into `landscape`, run every check again, and judge the two together. They go live in the same update. If one is ready long before the other, ask the owner whether to publish it alone.

## How to work

### Step 1: See it honestly
Build a fixed set of test scenes and take the "before" pictures with a still clock, all armies identical each time:

- **Parade:** all 16 culture groups and all 8 kinds of troops, at distances 3, 8, 20, 50 and 100.
- **Real places:** armies on the Rhine, in the Alps, in the Sahara, on the steppe, in a Java forest and in Russian snow, at distances 8, 20, 50, 150 and 330.
- **Crowds:** five armies on neighbouring squares, a great siege, and a late game with many armies.
- **States:** selected, no moves left, royal leader, holy war, small band, great host, struck by weather.
- **Movement:** contact sheets of about 30 stills for standing, starting, marching, turning, climbing and stopping, in close-up, plus a zoom from 3 to 330. Measure foot sliding with a script, not only by eye.

Start from the existing views `e18_armies`, `e18_armies_mid`, `e18_armies_far` and `e18_siege_*`. Measure the starting speed in a quiet moment.

### Step 2: Write a one-page art guide
Cover proportions, materials, how much realm colour goes where, detail at each zoom, and a short line for each culture, rank and period. Every later decision answers to it.

### Step 3: Perfect one army first
Take one Latin army with spearmen, swordsmen, archers, riders and a standard. Bring it to final quality at every zoom, standing and marching, on grass, in forest and in snow.

**Then stop and show the owner** before-and-after pictures in plain words, with your recommendation, and wait for approval before dressing the rest of the world.

### Step 4: Take it to the whole world
1. Bodies, horses and other animals for all
2. Dress, ranks and periods for all 16 culture groups
3. Standing and marching movement
4. Formations and crowding
5. Flags, plates, selection and states
6. Ground contact, weather and seasons
7. The far forms
8. Siege camps and agents brought into line

Retake the whole set after each step. A gain for the knights must not spoil the archers of Mali.

### Step 5: Prove it
- Run type checks, lint, data checks, unit tests and all browser tests.
- Add tests: every unit has a figure, feet are on the ground, nothing is hidden by the level of detail, and figures match the army's troops.
- Load a long old save and check that it plays on exactly as before.
- Measure speed, memory and opening time, old against new, at High, Medium and Low.
- Update `docs/ARCHITECTURE.md`, `PROGRESS.md`, `docs/HISTORY_NOTES.md` and the asset list.

**Ask the owner before publishing.** Then watch the publishing run until the new version is live.

## The critic

After every round, give fresh reviewers the pictures and movement sheets only, old and new in random order without saying which is which. They must not see the code, your reasoning or your hopes. One reviewer should judge as an art director, one as a historian of dress and arms, and one as a player with 100 hours in the game.

Each scores every view from 1 to 10 on:

1. First impression: would a stranger zoom in to look?
2. Believability: real people and animals, with weight and proportion
3. Silhouette: culture and kind of troop recognised without flag or label
4. Material, light and colour, at home in the landscape
5. Movement: alive, natural, no sliding, no popping
6. Detail that suits the size on screen, neither empty nor noisy
7. Readability for play: owner, size, kind, state

For each view they name the **three worst things**, where they are, and what a demanding art director would do. "Looks good" is not a review. A 10 means it could be the cover picture of a top strategy game.

**The full standard:**
- every view scores at least 8 on every point, and the average is at least 9;
- new beats old in every view, in the blind comparison;
- in a naming test without flags, labels or file names, reviewers name the right broad culture and kind of troop in at least 9 of 10 close pictures;
- nobody finds a sliding foot, a floating figure, a pop or an obvious copy;
- every limit above still holds;
- two rounds in a row meet all of this, with different reviewers.

The first army must meet this standard before step 4. During step 4, the things each part is about must clearly improve and nothing else may get worse.

If a round fails, fix the worst fault first and go again. If one technique fails twice, **change the technique and keep the standard**. Never raise a score because of the effort spent. If a limit truly makes the standard impossible, show the owner the evidence and the choices instead of quietly settling.

The only planned pauses are the owner's approvals: downloads, the first army, and publishing. Between them, keep going.

## What to report

The owner does not code. Write in plain words and keep it short:
- before-and-after pictures, close up and at normal playing distance
- what changed and what the player will notice
- the critic's lowest scores and remaining complaints, not only the praise
- speed, opening time and download size, before and after
- anything not tested, historically uncertain or still weak

ACT AS A HARSH EXPERIENCED CRITIQUE OF VIDEO GAMES and do not stop improving and re-iterating until you are utterly wowed by the results.
