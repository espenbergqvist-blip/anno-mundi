# Phase 19 build prompt: "Wonders of the World"

## 0. Role and first steps
You are the lead designer, historian, technical artist and engineer of Anno Mundi. The owner can't code: explain in plain English, ask only about design, taste and approval, and always recommend an answer.

1. Read `CLAUDE.md`, `PROGRESS.md`, `docs/BRIEF.md`, `docs/BRIEF_V3.md` and `docs/ARCHITECTURE.md`. All rules there stay in force. This file is the scope; other ideas go in `docs/IDEAS.md`.
2. Find out how buildings, landmarks, holy sites, pictures and saves work today. Extend them; don't build a second system beside them.
3. Write `docs/PHASE19_PLAN.md`: one row per ID below, with files, balance numbers, tests and save impact.

## 1. The goal
About 1 in 10 cities can hold one famous historical monument, found nowhere else in the world. Owning or building one should feel personal and memorable: a costly project over many turns, with its own effect, 3D model and illustrated card.

**It succeeds when:**
- a player anywhere, from Tonga to Mali to France, has a monument worth wanting;
- finishing one is an event the player remembers;
- each monument is recognisable without its name;
- no monument is an automatic choice, and none decides the game.

## 2. What exists today (check before relying on it)
- 1,516 towns; 1,135 are only size 1–2. Few in Africa and the Americas are size 3+, and none in Oceania.
- `landmarks.ts` and `landmarkKits.ts` already draw famous places in 147 towns, **as decoration only**.
- 34 realm landmarks (`requiresFaction`; 3,000 coin, 4 years) and 27 religious foundations (`oncePerRealm`; 2,200 coin, 4 years).
- 80 holy sites with their own effects.
- 15 building effects (`EFFECT_KINDS`), all belonging to one town. A building level takes at most 10 years.
- One building queue per town, worked from the front, so a long project would block everything behind it.
- Computer realms choose buildings from a priority list that doesn't know about monuments.
- Buildings use small icons. Event pictures are drawn in code (`packages/ui/src/illustrations`).
- Size limits in `tools/check-size.ts`: 3 MB of JavaScript (gzipped), 15 MB of pictures.
- The save format was 29 when this was written.

## 3. Decisions already made
Don't ask about these again.

1. **150 monuments, one per town at most**, shared out by number of towns:

| Region | Towns | Monuments |
|---|---|---|
| Europe | 315 | 31 |
| East Asia (with northern Vietnam) | 263 | 26 |
| South Asia | 222 | 22 |
| Middle East | 142 | 14 |
| Sub-Saharan Africa | 124 | 12 |
| Southeast Asia | 110 | 11 |
| Americas | 106 | 11 |
| North Africa | 91 | 9 |
| Central Asia | 83 | 8 |
| Oceania | 60 | 6 |

2. **Three ranks:** about 110 **local** (the town), 28 **regional** (the owner's towns nearby) and 12 **realm-wide**. Spread the ranks across the regions too.
3. **Real monuments only**, begun before 1500. The Sagrada Família (1882) and the Taj Mahal (1632) are therefore out. The Colosseum, the Tower of Pisa and the Pyramids are in.
4. **Monuments standing in 1000** start at stage 1 with a small effect. Restoring them to full glory is the expensive part. The rest must be built from nothing.
5. **History opens the door but doesn't force it.** A monument can be begun from about 25 years before its historical start. It never appears by itself and may never be built.
6. **Monuments are never erased.** They can be damaged and repaired.

**Owner's answers after the style sample (28 December 2026; they overrule anything below):**

- The style of cards and models is approved for all 150.
- Prices are **fixed and heavy**; they do not follow a realm's income. First values: local 60,000, regional 150,000, realm-wide 400,000 (after test games raised to 150,000, 400,000 and 1,000,000). Each monument has one price that never changes; local ones in the smallest towns (size in 1000) cost less. Check them in long games.
- Monuments stand about 25% bigger on the map.
- The realm-wide 12 are the most important monuments of the Middle Ages, none in Oceania: Hagia Sophia, Notre-Dame, Great Mosque of Córdoba, Umayyad Mosque, Great Pyramid of Giza, Lalibela, Ulugh Beg Observatory, Brihadisvara, Angkor Wat, Forbidden City, Tōdai-ji, Templo Mayor.

## 4. Research (W1)
Study how Crusader Kings III, Europa Universalis IV and the Civilization games choose, place and pace their wonders. Learn principles only: never copy names they invented, texts, numbers, icons, pictures or layouts. A CK3 list to compare for gaps: https://ck3db.com/special-buildings. It appears to have nothing in the Americas or Oceania, so do better there.

For each monument, record in the data:
- name, local name with correct diacritics, town, and coordinates of the real site;
- when it was begun and finished, who built it and what it was for;
- what makes its shape recognisable (for the artist);
- two or three sober sentences of history in your own words;
- why its effect fits its history;
- sources. Use `documented` only for a source you opened. Otherwise use `estimated`, and mark doubtful dates `[U]`. Never invent a source.

**How to choose:** recognisable or historically important; a real link to the town (normally within about 100 km, with the distance shown on the card if it is over 30 km); a varied mix of purposes. No more than half may be places of worship. Include bridges, libraries, observatories, hospitals, walls, palaces, waterworks, markets, tombs and theatres.

**Sensitive places:** places already in the holy-site system don't get a second religious bonus. The Kaʿba and the Prophet's Mosque are not monuments in this system. Show places by their architecture only, and never depict the Prophet Muhammad. Don't use natural sacred places such as Uluru. No faith or culture may look better, more violent or more backward than another.

### Starting list
All town ids below exist in the game. **The monuments, dates and links come from model knowledge and must be checked.** Replace weak choices, but keep the regional totals. `*` = standing in 1000.

- **Europe (31):** constantinople Hagia Sophia* · rome Colosseum* · pisa Leaning Tower 1173 · venice St Mark's 1063 · florence Cathedral dome 1296/1420 · milan Duomo 1386 · palermo Palatine Chapel 1132 · agrigento Valley of the Temples* · athens Parthenon* · cordoba Great Mosque* · granada Alhambra 1238 · seville Giralda 1184 · santiago Cathedral 1075 · barcelona Santa Maria del Mar 1329 · coimbra Batalha Monastery 1386 · paris Notre-Dame 1163 · chartres Cathedral 1194 · strasbourg Cathedral 1176 · cologne Cathedral 1248 · aachen Palatine Chapel* · prague Charles Bridge 1357 · krakow Wawel 14th c. · bruges Belfry 1240 · london Tower of London 1078 · durham Cathedral 1093 · lincoln Cathedral 1088 · winchester Stonehenge* · nidaros Cathedral 1070 · truso Malbork Castle 1274 · kyiv St Sophia 1037 · novgorod St Sophia 1045
- **East Asia (26):** yanjing Forbidden City 1406 · kaifeng Iron Pagoda 1049 · luoyang Longmen Grottoes* · changan Giant Wild Goose Pagoda* · hangzhou Six Harmonies Pagoda 1165 · suzhou Cloud Rock Pagoda* · quanzhou Luoyang Bridge 1053 · jiazhou Leshan Giant Buddha* · chengdu Dujiangyan waterworks* · yunzhou Yungang Grottoes* · yingzhou Fogong wooden pagoda 1056 · dali Three Pagodas* · jiangning Porcelain Tower 1412 · yanzhou Temple of Confucius* · ezhou Yellow Crane Tower* · ruzhou Gaocheng Observatory 1276 · xiangzhou Wudang temples 1412 · heiankyo Phoenix Hall 1053 · nara Tōdai-ji* · harima Himeji Castle 14th c. · musashi Great Buddha of Kamakura 1252 · izumo Grand Shrine* · aki Itsukushima Shrine 1168 · gyeongju Bulguksa* · sangju Haeinsa and its woodblocks 1237 · daila Imperial Citadel of Thăng Long 1010
- **South Asia (22):** thanjavur Brihadisvara Temple 1003 · khajuraho Kandariya Mahadeva c. 1030 · bhubaneswar Lingaraja 11th c. · puri Konark Sun Temple c. 1250 · lakkundi Vijayanagara 1336 · sosevur Hoysaleswara 1121 · elapura Kailasa Temple, Ellora* · polonnaruwa Gal Vihara 12th c. · anuradhapura Jetavanaramaya* · madurai Meenakshi Temple · nalanda Great monastery* · somapura Mahavihara* · dhillika Qutb Minar 1199 · gwalior Fort* · chittor Vijaya Stambha 1448 · multan Tomb of Rukn-e-Alam 1320 · shravanabelagola Gommateshwara* · anahilapataka Rani ki Vav 1063 · chandravati Dilwara temples 1031 · lalitpur Swayambhunath* · srinagar Martand Sun Temple* · vidisha Great Stupa of Sanchi*
- **Middle East (14):** baghdad Mustansiriya 1227 · damascus Umayyad Mosque* · aleppo Citadel c. 1200 · hims Krak des Chevaliers 1142 · ayla Petra* · isfahan Friday Mosque domes 1086 · zanjan Dome of Soltaniyeh 1302 · iconium Sultan Han 1229 · sebasteia Divriği mosque and hospital 1228 · ani Walls and cathedral* · kutaisi Gelati Monastery 1106 · merv Tomb of Sultan Sanjar 1157 · sanaa Great Mosque* · shiraz Persepolis*
- **Sub-Saharan Africa (12):** kubar Rock-hewn churches of Lalibela c. 1200 · aksum Stelae* · olddongola Throne Hall* · great_zimbabwe Great Enclosure 11th–14th c. · kilwa Great Mosque and Husuni Kubwa · malindi Gedi · mogadishu Fakr ad-Din Mosque 1269 · tiraqqa Djinguereber Mosque 1325 · jenne Great Mosque 13th c. · benin_city Walls of Benin · kano City walls c. 1100 · loropeni Stone enclosure
- **Southeast Asia (11):** yasodharapura Angkor Wat c. 1113 · bagan Ananda Temple 1105 · dagon Shwedagon* · mataram Borobudur* · watugaluh Trowulan, Majapahit capital 1293 · indrapura Mỹ Sơn* · lingapura Vat Phou* · lopburi Ayutthaya 1350 · phrae Wat Mahathat, Sukhothai 13th c. · jambi Muara Jambi · bedulu Gunung Kawi 11th c.
- **Americas (11):** chichenitza El Castillo · culhuacan Templo Mayor 1325 · cholula Great Pyramid* · tajin Pyramid of the Niches* · mitla Palace of the Columns · cahokia Monks Mound · chaco Pueblo Bonito* · yellow_jacket Cliff Palace c. 1190 · tiwanaku Gateway of the Sun* · killke Sacsayhuamán 15th c. · chanchan Adobe palaces
- **North Africa (9):** cairo Pyramids of Giza* · alexandria Lighthouse* · qus Karnak* · kairouan Aghlabid Basins* · fez al-Qarawiyyin* · aghmat Koutoubia 12th c. · sale Hassan Tower 1191 · tlemcen Mansoura 1303 · wadi_natrun Desert monasteries*
- **Central Asia (8):** bukhara Kalyan Minaret 1127 · samarkand Ulugh Beg Observatory 1420s · sawran Mausoleum of Yasawi 1389 · herat Musalla Complex 1417 · mandesh Minaret of Jam 12th c. · bamiyan Buddhas* · dunhuang Mogao Caves* · lhasa Jokhang and Potala hill*
- **Oceania (6):** tongatapu Haʻamonga ʻa Maui c. 1200 · pohnpei Nan Madol · anakena Moai of Rapa Nui 13th c. · taputapuatea Great marae · kosrae Lelu · hana Piʻilanihale Heiau

**Reserves:** uxmal, budj_bim (stone eel traps), urasoe, gurganj, gorgan (Gonbad-e Qabus), hanamkonda (Thousand Pillar Temple), bam, bologna, lingzhou (Western Xia tombs), baling (Yueyang Tower).

**Suggested realm-wide 12:** Hagia Sophia, Florence's dome, Friday Mosque of Isfahan, Pyramids of Giza, Lalibela, Ulugh Beg Observatory, Brihadisvara, Vijayanagara, Angkor Wat, Forbidden City, Tōdai-ji, Templo Mayor.

## 5. Rules

**W2. Data.** Put monuments in `data/monuments/*.json`, one file per region, checked by Zod. A check fails the build if a town has two, a town id is wrong, a regional total is off, or a card or model is missing.

**W3. Building in three stages:** foundations, main work, completion.
- Works run on their own track, so ordinary building goes on beside them. A realm runs one monument project at a time.
- Each stage is paid when it starts. The player can pause between stages. A finished stage is never lost.
- Building time is fixed in years, so all game speeds treat it alike.
- A siege or a riot in the town stops the work until it ends.

| Rank | Total cost, large town | Total time |
|---|---|---|
| Local | 12,000 | 12 years |
| Regional | 25,000 | 18 years |
| Realm-wide | 50,000 | 25 years |

- These are first guesses. Before fixing them, measure real incomes in long games in 1000, 1200 and 1400, for small, middling and large realms. Aim: a local monument costs its likely owner about 2–4 years of full income, and a realm-wide one 5–8.
- **Small towns must have a fair chance.** Scale cost by town size and never demand size 3 where the region has no such towns.

**W4. Who can build.** The town's owner, if the realm's or the town's faith or culture fits, the date has come and any needed technology is known. Otherwise the card says in plain words what is missing.

**W5. Effects.**
- One main effect, at most one minor one, and a yearly upkeep. Stages 1, 2 and 3 give about 15%, 40% and 100%.
- Use the 15 existing effects first. Add at most 6 new ones, only where history calls for it: for example army upkeep, prestige with other realms, pilgrims, agent skill, ship cost or research.
- Match effect to purpose: an observatory helps learning, a bridge trade, a hospital health, a fortress defence, a shrine its faith, an arena public order.
- Vary them: no main effect on more than 20% of monuments, and no two neighbours the same.
- **Rough size:** a finished local monument is worth about two top-level ordinary buildings. Regional and realm-wide effects are smaller per town but reach further. Cap the total a realm can stack from several monuments.
- Every effect appears in the existing hover breakdowns ("Public order +4%: Colosseum").

**W6. Conquest and faith.**
- A monument belongs to whoever holds the town, and its effects change hands at once.
- If the town is sacked or its people massacred, the monument is damaged: no effect until repaired, for a quarter of its cost.
- If the holder's faith doesn't fit, only the religious part rests. The rest still works.

**W7. No double rewards.** Some of the 34 realm landmarks are the same buildings as monuments (Thanjavur, Córdoba, Phoenix Hall, Haʻamonga, Kukulcán and others). List every overlap in the plan. The monument replaces the landmark in future building lists. A realm that already built the landmark keeps it and gets its cost credited towards the monument. Leave the 27 foundations alone.

**W8. Computer realms** build monuments too: only when rich, at peace and with a reserve left, with a choice that suits their faith and character. Keep the choice deterministic and within the work limits. Aim: by 1500, 30–60% of those not standing in 1000 are finished, with some in every region, and no realm goes bankrupt over one.

**W9. Moments.** Starting, finishing, damage, repair and capture appear in the turn report and Chronicle. Finishing one opens a full-screen card that can be skipped. News of other realms' monuments stays short, and only if the player knows of that realm.

## 6. Looks

**W10. 150 different 3D models.**
- Every monument has its own model, recognisable by its outline at normal play distance. Never one model in another colour.
- Reuse and improve the existing kits where a town already has its famous building. Don't draw the same building twice.
- Show progress: foundations, then scaffolding and a half-finished building, then the finished work. Show damage too.
- Fit the slope, coast, town walls, snow and light. Use simpler shapes from afar. Frame rate and memory stay within the limits in the brief.

**W11. 150 different cards.** Each card has:
- a large illustration of that monument in its landscape, in the game's own hand-drawn style, with light, weather and colours that suit the place;
- name, local name, town, dates and history;
- effects in plain words, rank, cost, time and progress;
- a frame for its rank: plain for local, silver for regional, gold for realm-wide, with a quiet ornament from its culture;
- clear states: can't be built yet (and why), can be built, under way, finished, damaged, held by another realm.

Draw the pictures in code like the event pictures, and load each only when needed. No generated or copyrighted images. Ask before using outside pictures.

**W12. Where players find them.**
- **Town window:** one monument card at the top of the building tab. Towns without a monument show nothing extra.
- **Map:** a small marker, with a switch to turn it off.
- **Wonders window** from the top bar: all 150 cards, filtered by region, rank and state, with "show on map". Unknown lands stay hidden behind the fog.
- **Building list:** hide monuments that can't ever be built there. Don't clutter the screen.

**W13. More variety in all the other cards** (added by the owner, 28 December 2026). While drawing the monument cards, also give the game's other cards more designs of their own, so that fewer share the same picture. First count, for every kind of card (events, buildings, units, technologies, ambitions, realms, cities and so on), how many share one design. Start with those seen most often and shared most widely. Report the count before and after.

## 7. Order of work
1. **Research and plan** (W1): the full table of 150 and the measured incomes.
2. **Style sample, then stop once for the owner's opinion.** Finish six monuments completely, with model in all stages and card: Pisa, Giza, Lalibela, Angkor Wat, Forbidden City, Nan Madol. Show pictures and the table, and ask at most 5 questions, each with a recommendation.
3. **Rules** (W2–W9) with tests.
4. **Models and cards** (W10, W11 and W13), region by region. Start with Oceania, the Americas and Africa, so they get full care and not leftovers.
5. **Windows** (W12), balance, reports.

After step 2, continue to the end without further stops. Publish each finished, tested step to the website and tell the owner when it is live. Keep rules and graphics in separate commits; graphics never change an outcome. Parallel agents may research or draw one region each, but you check every result yourself against this file.

## 8. Saves
**The owner has a campaign of over 100 hours. It must keep working.**
- Raise the save format, with a migration and a saved-game test.
- In old games, monuments standing in 1000 appear at stage 1. The rest become available by date. Nothing is lost or finished for free.
- Before every publish that touches rules or saves, make a long game with the version before, load it in the new one and play on.

## 9. Proof it works
- Unit tests for every formula; property tests (one per town, no negative treasury, same result for the same seed after 100 turns).
- Browser tests: build a monument through all stages, pause it, lose and retake the town, repair it, open the Wonders window.
- Computer-only games to 1500 on several seeds, before and after: treasury, public order, wars, realm sizes, and monuments finished per region and rank. Fix anything that tips the balance. Long runs go in the nightly workflow.
- **Look at every one of the 150 models and cards yourself** on contact sheets. For each, ask: would someone who knows this place recognise it? Redraw those that fail. Then compare all 150 side by side and redraw any two that look alike.
- Measure speed and download size against the old version.

## 10. When you report
Plain English: what was built, pictures, how to try it click by click, test results, balance before and after, regional totals, every `[U]` item, overlaps found in W7, known problems, and anything simplified or left out. Tick off W1–W13 by name. If something isn't finished or checked, say so.
