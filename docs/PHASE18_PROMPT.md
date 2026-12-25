# Phase 18 build prompt: "Faith and Splendour"

## 0. Read first
1. Read `CLAUDE.md`, `PROGRESS.md`, `docs/BRIEF.md` (§5.10–5.12, §7.5, §7.6, §10), `docs/BRIEF_V3.md` (Pillar E, §4) and `docs/ARCHITECTURE.md`. Every rule in `CLAUDE.md` stays in force.
2. This phase goes beyond the brief at the owner's request, so this file is the scope. Other ideas go in `docs/IDEAS.md`.
3. Before changing a system, find out how it works today. Extend what exists; don't build a second copy beside it.

**Your role:** lead designer, technical artist and engineer. The owner can't code. Explain in plain English, ask only about design, taste and approval, and always recommend an answer.

**The two goals**
- **Religion** becomes a force every ruler must reckon with: named religious leaders, holy places, pilgrimage, crusades and jihads, reform and schism.
- **Graphics** reach the standard of a professional strategy game, without changing a single rule or outcome.

## 1. The wall between graphics and rules (non-negotiable)
1. Graphics work and religion work live on **separate branches and in separate commits**. No commit mixes them.
2. A graphics part may change `packages/render3d`, `packages/render`, interface styling, `packages/app/public`, asset and screenshot tools, and the display code in `packages/app`. It may **not** change `packages/sim`, `packages/ai`, `data/balance.json`, any other rules data, commands or the save format.
3. Information flows one way: the renderer reads the game's state and never writes to it. Heights, coastlines, trees and models are decoration. Movement, sight, combat and clicks still use the existing tiles.
4. Prove it at the end of every graphics part:
   - `npm run compare-hashes` on old and new builds: identical fingerprints after every turn, on several seeds, for 150 turns;
   - the golden hash is unchanged;
   - a save from the old build loads and gives the same fingerprint;
   - clicking a tile, town or army in browser tests selects the same thing as before.
5. A graphics setting never affects play. Two online players on Low and High stay in step.
6. If a visual idea needs a rule change, don't do it. Put it in `docs/IDEAS.md`.

## 2. What exists today
**Religion**
- 26 faiths in `data/religions/religions.json`. Each town has shares per faith, with yearly conversion from places of worship, neighbours, governors, trade and clerics.
- Four authorities in `data/authorities/authorities.json`: Papacy, Ecumenical Patriarchate, Abbasid Caliphate, Fatimid Imamate. They are **offices only**: no named holder, character, election or wishes.
- Each realm has a standing (−100 to 100) with its authority.
- "Sanctioned Wars" in `packages/sim/src/religion/religion.ts`: one target town, joiners, small bonuses, desertion for leaving, a coin reward.
- One scripted crusade crisis and crusader-state spawn (`data/crises/crises.json`, `data/events/world_events.json`), and a one-line Schism of 1054.
- Clerics as agents, Piety on characters, and one chain of worship buildings per faith.
- No system for holy sites, pilgrimage, religious orders, excommunication, heresy or reform.

**Graphics** (three.js 0.186, WebGL, geometry mostly built in code). Faults visible in the current pictures:
- coasts have straight edges and corners, and small islands look like squares;
- rivers are flat blue ribbons of one width that run through town walls;
- mountains read as grey smudges with little height;
- ground is blurry close up and dark and muddy from afar;
- trees look like torn scraps of leaves, and forests like specks;
- nearly every town is the same perfect ring wall with boxes inside, with roof and wall textures at the wrong scale and little to tell cultures apart;
- armies and ships are tiny, crude figures that are hard to read;
- borders follow the tile grid in stair-steps;
- there is no ambient occlusion, so objects seem to float.

Take fresh "before" pictures with `npm run landscape-shots` and add any faults you find.

## 3. Delivery
Five parts, each on its own branch, with its own plan, report, playtest checklist, deployed build and **stop until the owner writes "approved"**:

| Part | Content |
|---|---|
| **18a** | Graphics 1: land, water, light |
| **18b** | Religion 1: leaders, holy sites, pilgrimage |
| **18c** | Graphics 2: towns, landmarks, holy places |
| **18d** | Religion 2: holy wars, reform, schism |
| **18e** | Graphics 3: armies, ships, effects, interface polish |

- First write `docs/PHASE18_PLAN.md` with one row per ID below: what changes, files, balance numbers, tests, save impact.
- Ask at most 5 blocking questions (§8), then continue.
- Each report ticks off every ID. Nothing is dropped silently.
- If a part is too large, split it and say so.

## 4. Religion

### Design principles
- **Choices, not chores.** Each feature gives the player an interesting decision with a real cost. Aim for one meaningful religious decision every 5–10 turns, not a pop-up every turn.
- **Faiths work differently.** Don't give every faith a pope. Model how authority really worked: an elected pope; patriarchs close to an emperor; a caliph whose power depends on his protector; learned scholars without a single head; monasteries and lineages; divine kingship; local priesthoods and ancestors.
- **Always explained.** Every effect appears in the existing breakdown cards ("Order +6: holy site +4, pious ruler +2").
- **Every realm gets something.** A player in Mali, Song China, Chola India or Tonga should find religion as rich as one in France.
- **History makes events likely, never certain.** No scripted outcomes.

### Part 18b: leaders, holy sites, pilgrimage

**R1. Religious leaders as people.**
- Each authority has a living, named holder with a portrait, age, traits, Piety, temperament and wishes. They age, die and are succeeded by rules that fit the office.
- Extend authorities to other faiths where history supports one. Research candidates such as the Coptic Pope of Alexandria, the Catholicos of the Church of the East, the Armenian Catholicos, and leading Tibetan lineages. Faiths without a central head get a different mechanic (R2).
- A leader remembers what realms did, using the existing memory system.
- **Papal elections:** cardinals favour candidates, and realms with high standing can spend influence or coin to back one. The result can bring a friend or an enemy.
- Seats can move or fall. If a seat is conquered, its holder may flee, submit or be replaced, with consequences for the whole faith.

**R2. Faiths without a single head.** Give them their own forms of influence: councils of scholars, great monasteries, temple endowments, royal cults, oracles or ancestral rites. A ruler gains or loses religious legitimacy through patronage and conduct.

**R3. Dealing with religious leaders.** Add a Religion window, opened from the top bar and by a remappable key. It shows your faith, leader, standing and its causes, holy sites, active holy wars, reform movements, and a map view of faiths. Actions, where they fit the faith:
- donate, endow a monastery, invite a legate or scholar;
- ask for a blessing, a marriage dispensation, recognition of a title, or mediation for peace;
- dispute who appoints bishops (more income and control against lower standing);
- receive warnings, excommunication and interdict at low standing, with clear effects on order, vassals and diplomacy, and a way back through penance or payment.

**R4. Holy sites.**
- Add about 40–60 worldwide in `data/holy_sites/*.json`, spread across all regions and attached to existing towns or marked places. Check which candidate towns already exist, such as Jerusalem, Mecca, Medina, Rome, Constantinople, Varanasi, Puri, Lhasa, Nara, Ife, Aksum, Cholula and Pachacamac.
- A site may be holy to several faiths. Jerusalem is the clearest case.
- Holding one gives legitimacy, pilgrim income and standing. It also creates duties: protect it, keep it open, maintain it.
- Losing, sacking or closing one angers the whole faith and may cause a call to war. Granting access to other faiths is a policy choice with costs and benefits.

**R5. Pilgrimage.**
- Pilgrims travel along trade and sea routes to holy sites, bringing coin, conversion, new ideas and, during epidemics, disease.
- Rulers can go on pilgrimage: they are away for some turns, face risk, and return with Piety, standing or a trait.
- War and closed borders cut routes. Hospices and escorts protect them.
- Work this out per route each turn, not as individual units in the rules.

**R6. Religious figures.**
- Add saints, scholars, mystics, preachers and reformers who appear by chance, influenced by era, buildings and Piety. The player can support, host, ignore or silence them. Silencing means exile or a ban on preaching, never execution.
- Build on the cleric agent: add actions such as preach, found a house, debate, calm a town, and investigate a movement.
- Add relics or sacred objects only for faiths where they were historically important.

**R7. Religious orders and buildings.** Add monastic, mendicant, military and Sufi orders and their equivalents elsewhere, each asking for land or privileges and giving a clear benefit. Add higher-level and unique religious buildings where a faith lacks them. Keep the rule of one faith's place of worship per town.

### Part 18d: holy wars, reform, schism

**R8. Crusades, jihads and other holy wars.** Grow Sanctioned Wars into full campaigns:
1. **Cause:** a lost holy site, a threatened realm, a leader's ambition or a petition by a ruler. The player can petition for a target.
2. **Call:** a large event card shows the target, the reason and who is expected to join. Use the proper term for each faith ("crusade", "jihad"), as `callTerm` already does. Don't present jihad only as warfare; the encyclopedia explains the wider meaning.
3. **Answer:** join with troops, pay instead, promise and delay, or refuse. Each has a stated effect.
4. **Campaign:** joiners get a shared goal, a contribution score, volunteers and passage agreements, but also supply problems, rivalry and desertion. Leaders may quarrel or turn aside to another target.
5. **Outcome:** spoils follow contribution. The winner may keep the land, give it to a new realm or return it. Failure costs the leader who called it.
6. **For the defender:** counter-calls, truces between rivals, fortification, or negotiated access to the holy site.
- Replace the scripted crusade crisis with this system, keeping its historical likelihood in the 1090s. Don't run both. Include later eastern, Iberian and Baltic crusades, Almoravid and Almohad movements and counter-crusade leadership as possibilities.
- Prevent endless calls with cooldowns and war fatigue in `balance.json`.

**R9. Movements, heresy and reform.**
- Movements start in towns from causes the player can see: wealthy clergy, low standing, learning, heavy tax, disaster, or a gifted preacher. They spread along trade routes and through learned towns.
- A ruler may tolerate, debate, reform, suppress or adopt a movement. Each answer has gains and costs.
- Candidates to research: the Gregorian reform; Cathars and Waldensians; mendicant orders; Lollards and Hussites; the conciliar movement; Almohad doctrine; Sufi orders; Bhakti movements; Kamakura Buddhism; Neo-Confucianism; the Gelug reform in Tibet.
- **Reformation:** Luther's protest of 1517 falls after the game ends in 1500. Let a strong movement from about 1370 on break away as a reformed church if conditions allow, using a neutral name and never claiming it happened that way.

**R10. Schisms and rival leaders.**
- Turn 1054 from a one-line event into a gradual break between Rome and Constantinople that rulers can worsen, soften or try to heal through a council of union.
- Rival claimants can appear, as in the papal schism of 1378–1417, including a seat at Avignon. Realms choose whom to recognise, and a council can settle it.
- Do the same for contested caliphates, including what happens to the Abbasid line if Baghdad falls.

**R11. Rule over mixed faiths.** Add a realm-wide policy per faith group: protected, tolerated, taxed separately, restricted, or pressed to convert. It affects income, order, conversion, diplomacy and migration of the skilled. A ruler can convert, with a serious crisis of legitimacy. Treat persecution soberly, with heavy, lasting costs.

**R12. The computer plays it too.** Computer realms use every system above, guided by ruler Piety, temperament and interest. They answer calls, petition, protect sites, handle movements and hold grudges. Keep effort capped in work units.

**R13. Connections.** Add religious ambitions, achievements, Chronicle lines, advisor hints, encyclopedia pages, sounds from the existing engine, and an end-screen line on your realm's religious legacy.

### Religion: technical rules
- Everything is a serialisable `Command`, uses the seeded RNG, integer maths and sorted IDs. Every number goes in `balance.json` with a `why`.
- **Online play:** several players may face choices in the same turn. Each sees only their own, any default answer is the same on every laptop, and an absent player's choice is made by the computer. Test with three laptops.
- **Saves:** a new format needs a migration from version 23 and a fixture test. Old saves gain leaders and holy sites sensibly.
- **Speed:** measure old and new builds side by side. Computer turns may be at most 10% slower.
- **Balance:** use the long-run tool across several seeds before and after. Report wars, conversions, realm sizes, holy wars per century, how often each side wins, and treasury curves. No faith should dominate in most games, and religion must not be a free win.
- Update the golden hash only on purpose, and say so.

### Religion: history and respect
- Open real sources. Useful starting points, to be verified:
  - https://www.cambridge.org/core/books/cambridge-history-of-the-papacy/avignon-papacy-and-the-great-western-schism/C087DE0771736B8BB3BB6F81B2F45463
  - https://pages.uoregon.edu/dluebke/Reformations441/441Conciliarism.htm
  - https://origins.osu.edu/article/hajj-and-europe
- Use academic and museum sources for Asia, Africa, the Americas and Oceania too. Mark uncertain points `[U]`, never invent a source, and record alternatives in `docs/HISTORY_NOTES.md`.
- No faith is shown as better, more violent or more backward than another.
- Never depict the Prophet Muhammad. Check each tradition's customs before making a portrait, figure or sacred scene, and use calligraphy, architecture or an emblem when in doubt.
- Living traditions get accurate names and neutral wording. No jokes about belief and no glory in massacre.

## 5. Graphics

### Direction
**Realistic, slightly painterly:** natural materials and proportions, warm light, and a landscape like a finely made model of the world. It must look intentional at every zoom:
- **Far:** a beautiful, readable map with clear mountains, forests, deserts and realms.
- **Middle:** recognisable regions, distinctive cities, armies you can identify.
- **Close:** a town you want to look around in.

Study published techniques, talks and real landscape photography for principles. Don't copy the look, models, icons or layout of any commercial game.

### Part 18a: land, water, light

**G1. Terrain.** Clear mountain ranges with ridges, valleys, rock and snow lines. Blend ground materials by height, slope, climate and moisture, break up repetition, add close-up detail, and remove the muddy tone at mid distance. Deserts, steppe, jungle, tundra and farmland must be distinct at a glance.

**G2. Coasts and islands.** Natural, irregular shorelines with cliffs, beaches and shallows. No straight edges, corners or square islands. This is display only: tiles keep their land or sea status, and towns and armies must not appear to stand in water.

**G3. Rivers and sea.** Rivers sit in valleys, widen downstream, bend naturally and meet towns at banks or bridges instead of crossing walls. The sea gets depth colour, moving waves, shore foam and sun glints. Moving rivers (the Yellow River) still work.

**G4. Vegetation.** Replace the torn-looking trees with convincing ones suited to each climate. Forests read as masses from afar and as trees close up, with smooth changes between the two.

**G5. Light and air.** Ambient occlusion, sharp stable shadows near and far, gentle haze, better sky light and colour grading. Keep depth of field very gentle, as the owner asked before. Seasons and weather keep working.

**G6. Borders and routes.** Smooth, elegant borders that keep the owner's colours readable and remain honest about who owns which tile. Roads look like worn tracks and follow the land.

### Part 18c: towns, landmarks, holy places

**G7. Towns.** Replace the identical rings with plans that vary by culture, terrain, size and coast: irregular walls, gates, streets, dense quarters, suburbs, fields, harbours. Each culture group needs recognisable architecture with textures at a correct scale. Growth, buildings, siege, ruin, riot and prosperity must still show.

**G8. Landmarks.** Give about 30 great cities and the holy sites from R4 distinctive models that suit the period. Research each. Don't put later buildings in the year 1000; let them appear when the game allows. Holy sites are recognisable from middle zoom.

**G9. Life.** Subtle movement: pilgrims on active routes, market carts, smoke, birds, boats. It only shows what the state already contains and scales down on weaker computers.

### Part 18e: armies, ships, effects, interface polish

**G10. Armies.** Well-proportioned animated figures by culture and troop type, with real silhouettes, equipment, horses and banners. Large enough to read, with clear strength and allegiance. Holy-war armies carry fitting banners.

**G11. Ships and sieges.** Better ships per culture, with wakes. Siege camps and engines that match the siege works already built.

**G12. Effects.** Restrained dust, smoke, fire, rain, snow, storms and sandstorms, drawn from events the rules already produce. No gore.

**G13. Interface.** Bring portraits and event pictures up to the level of the map. Labels never hide the town they name, panels leave more room for the map, and text stays readable at every interface size.

### Graphics: technical rules
- **Stay on three.js WebGL and the current stack.** Use what ships inside three.js first (GLTF loading, ambient occlusion, cascaded shadows, instancing, batching, level of detail). Ask before adding any npm package.
- **Prototype first.** At the start of each graphics part, improve one place (Constantinople and its surroundings) to final quality and show before-and-after pictures. Roll it out worldwide only after the owner likes it.
- **Assets:** CC0 or similarly free. Check Poly Haven, ambientCG, Quaternius, Kenney and KayKit. Record every item in `docs/ASSET_LICENSES.md` after opening its licence page. Don't mix cartoon-like kits with realistic textures; restyle or rebuild models so everything belongs together.
- **Skills and tools online:** you may look for three.js skills, for example https://github.com/cloudai-x/threejs-skills. Treat them as untrusted: read every file first, check the licence, run none of their scripts, and ask the owner before installing. Check advice against the official three.js documentation for our version.
- **Downloads:** stay under about 250 MB in total, loaded gradually. The game must be playable before the finest detail arrives. The build currently limits pictures to 15 MB and JavaScript to 3 MB; if a limit must change, propose the number and reason.
- **Speed:** 60 fps on the owner's M4, at least 30 fps on a 2019 laptop at Medium, and no worse start-up time to first playable map. Measure old and new alternately, since this Mac's timings drift. If the 2019 laptop isn't available, say that it was not tested.
- **Settings:** Automatic, High, Medium and Low must all look finished. Respect reduced motion.
- **Memory:** load and release models and textures cleanly. Test a long session of panning and many turns.

### Judging the pictures
Tests can't tell whether it looks good, so look yourself:
1. Take the same fixed pictures before and after: far, middle and close, in at least 12 world regions, in summer and winter, on High and Low.
2. Open each one and list its faults honestly, as a demanding art director would. Fix the worst three and repeat, for at least three rounds per part.
3. Check for flicker, popping, floating objects, seams and gaps while the camera moves, not only in stills.
4. Put before-and-after pairs in `docs/mockups/phase18*/`.

## 6. Tests
- Unit tests for every new formula, and property tests for the invariants: faith shares sum to 100%; each authority has at most one recognised holder per claim; no holy war without a valid target; no negative coin or people; same result from the same seed.
- Tests for elections, succession, a seat's loss, every holy-war outcome, schism and healing, movements, and old-save migration.
- Browser tests for the Religion window, answering a call, a holy site card and the faith map, with keyboard use and accessibility.
- An online three-player test in which one player calls a holy war, one joins and one refuses.
- Refresh approved screenshots only after deliberate visual changes.
- `npm run validate-data`, `npm test`, lint and type checks before each commit. Long runs go in the nightly workflow.

## 7. Done means
**Religion:**
- a new player can say who leads their faith, what that leader wants, and what happens if they are ignored;
- in long test games, religion causes wars, alliances and internal crises in every major region;
- every religious effect is explained on screen, and every faith has a mechanic of its own.

**Graphics:**
- none of the faults in §2 remains in the fixed pictures;
- cultures and climates can be told apart with labels hidden;
- game fingerprints are identical to the build before each graphics part.

**Each part ends with** all tests green, a deployed build, updated `PROGRESS.md`, `docs/PLAYTEST_PHASE_18x.md` with exact clicks, and a plain-English report with pictures, measurements, known faults and anything simplified. Never leave `main` broken. If something fails twice, build a simpler version and log it.

## 8. Questions for the owner, with recommendations
1. **How strong should religion be?** Recommend: as important as diplomacy; ignoring it hurts, but it can't win the game alone.
2. **May the Pope's or a caliph's realm be played by a human?** Recommend: later, if at all; put it in `docs/IDEAS.md`.
3. **May a reformed church appear before 1500?** Recommend: yes, as a rare "what if" from about 1370.
4. **Should religious pop-ups be adjustable?** Recommend: yes, a setting for all, important only, or my realm only.
5. **Which place should be the graphics prototype?** Recommend: Constantinople, since it has city, coast, sea and hills together.

## 9. Begin
Do the reading in §0 and look at the current game. Then restate the phase in plain words, ask the questions in §8, write `docs/PHASE18_PLAN.md`, and start with part 18a.
