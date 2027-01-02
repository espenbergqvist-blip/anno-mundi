# Anno Mundi — History notes (first pass)

Status: Phase 0 draft · 28 November 2026

**Read this first.** Everything below is the agent's model knowledge unless a source is named, and has not yet been checked against a reference work. Each item is therefore `estimated` until verified. `[U]` marks items that are uncertain or contested in the scholarship itself, not just unverified here. The owner, or a reviewer with the relevant expertise, should treat this as a research to-do list, not as settled fact.

---

## 0. World-wide decisions

| Decision | Choice | Reason | Alternatives considered |
|---|---|---|---|
| Coastlines | Present-day (Natural Earth) | No usable open dataset of 1000 CE coastlines at this scale | Hand-edit major differences later via overrides (Zuiderzee not yet formed; Nile and Yellow River deltas, the Fens, the Po delta and the Gulf of Ostia differed) |
| Aral Sea, Caspian | Natural Earth outlines | Natural Earth lakes are the best open source; medieval Aral levels fluctuated [U] | Manual polygon |
| Start date | 1000 CE, game "Summer" | Round year; many polities change hands within a decade either side, so each such case is noted below | 1050 start option (IDEAS.md) |
| "Independent" polities | One controller, local polity names per settlement | Brief §7.1 | Many minor factions (too costly for AI budget) |
| Cultural lands | Australia and other non-state regions shown as named lands, never empty; not capturable | Brief §4 and §7.6 | Playable non-state societies (needs different mechanics; IDEAS.md) |
| Terminology | Endonyms beside English names; no "pagan", "savage", "primitive", "barbarian", dismissive "tribe" | Brief §7.6 | — |

---

## 1. Succession laws by culture group (brief 5.6)

Only four laws exist in the rules. Where a polity's practice does not fit, the closest law is chosen and the mismatch recorded. Two proposed data additions (see `PHASE0_REPORT.md`) would reduce the mismatches: a per-faction override and a `lineage` flag.

| Culture group | Default law | Faction overrides proposed | Rationale and caveats |
|---|---|---|---|
| Latin West | Primogeniture | HRE → Elective; England → Elective [U] | Capetians secured succession by crowning heirs in the father's lifetime, close to primogeniture in effect. German kingship was elective among the magnates. Anglo-Saxon succession involved the witan's choice among æthelings [U]. |
| Norse and Gaelic North | Elective | Gaelic polities → Elective (tanistry) | Gaelic tanistry chose among eligible kin. Scandinavian kingship combined descent with acclamation. |
| Slavic, Baltic, Carpathian | Seniority | Hungary [U] | Rus' rotational seniority is the textbook case, though its systematisation is later than 1000 [U]. Koppány's challenge to Stephen (997) appealed to seniority; Stephen's own line moved toward direct descent [U]. |
| Byzantine Commonwealth and Caucasus | Designation | Bagratid Armenia and Georgia → Primogeniture [U] | Byzantine emperors designated co-emperors; legitimacy also rested on the Macedonian dynasty's prestige. |
| Arab and Andalusi | Designation | — | Caliphs designated heirs (walī al-ʿahd); disputes common. |
| Persianate and Turkic Islamic | Designation | Kara-Khanids → Seniority [U] | Kara-Khanid rule was shared among senior members of the dynasty across appanages [U]. |
| Steppe nomads | Seniority | — | Lateral succession within a ruling clan is widely described; details vary [U]. |
| Sahelian West Africa | Seniority + matrilineal | Ghana → matrilineal [U] | al-Bakrī (11th century) reports that the Ghana king's successor was his sister's son. Needs the proposed `lineage` flag. |
| Nile and Horn of Africa | Designation | Makuria → matrilineal [U] | Matrilineal succession is reported for Nubian kingdoms in some sources [U]. |
| Swahili and Southern Africa | Elective | — | Little direct evidence for 1000 [U]. |
| South Asia | Designation | — | Yuvarāja designation is common; the Chola Rajaraja I associated Rajendra as heir. |
| East Asia | Designation | Liao → Designation with Khitan elective customs noted [U] | Crown princes designated in Song, Goryeo, Japan; regents (Fujiwara) dominate Heian politics. |
| Southeast Asia | Designation | Khmer [U] | Khmer successions were often contested; Designation with an Influence check approximates this. |
| Mesoamerica | Elective [U] | — | Evidence for Toltec and Chichen Itza rulership is thin and debated; a council model is a placeholder. |
| Andes | Elective [U] | — | Tiwanaku political organisation is debated (centralised state vs. confederation). |
| North America, Caribbean, Oceania | Primogeniture for Polynesian chiefdoms; Elective elsewhere [U] | Chaco → Elective (confederation) | Polynesian rank followed seniority of descent; Chaco was a regional network, not a dynastic state. |

**Female rulers.** Allowed per faction where precedent exists. Examples: Queen Didda ruled Kashmir until 1003. Byzantine empresses later held power in their own right (Zoe and Theodora, 1042). Japan had reigning empresses in earlier centuries; none in 1000. Default is off for factions without a clear precedent.

---

## 2. Europe

**Uncertain or contested items**
- **Kingdom of Hungary [U]:** Stephen I's coronation is dated 25 December 1000 or 1 January 1001. Choice: crowned at game start. Alternative: grant the crown by an event in the first turns.
- **Earldom of Lade / Norway [U]:** after Svolder (1000) Norway was divided between Danish and Swedish overlordship with the Lade earls governing. Choice: Lade as an AI faction under Danish Overlordship. Alternative: Independent settlements.
- **Kingdom of the Swedes [U extent]:** Olof Skötkonung's effective reach beyond Svealand and parts of Götaland is uncertain. Choice: 2 settlements (Sigtuna plus one in Götaland).
- **Pamplona/Navarre [U ruler]:** García Sánchez II died in 1000 or 1004; Sancho III (the Great) succeeded as a minor. Choice: Sancho III with a regency event. Alternative: García II alive until 1004.
- **Norse-Gaelic Dublin [U]:** submitted to Brian Bórama after Glenmama (999). Choice: Independent settlement with an Overlordship link to Munster.
- **Capetian capital [U]:** the court moved between Paris and Orléans. Choice: Paris.
- **Ottonian court [U]:** itinerant. Choice: Aachen as capital for its imperial symbolism under Otto III; alternatives Magdeburg or Regensburg.
- **Samuel's Bulgaria [U]:** seat alternated between Prespa and Ohrid. Choice: Ohrid.
- **Housecarls [U]:** attested from Cnut's reign (c. 1016); available to Norse/Anglo-Danish rosters only after an event or year 1016.

**Decisions:** Papal States are a religious authority, not playable. Kalbid Sicily and Córdoba are Sunni-ruled; Christian and Jewish minorities are present in their religion shares. Venice is nominally within the Byzantine sphere but acts independently; no Overlordship link [U].

## 3. Middle East and Caucasus

- **Samanids excluded:** Bukhara fell to the Kara-Khanids in 999; the last Samanid claimant (Ismaʿil Muntasir) fought on until 1005 [U]. Choice: no faction; an optional event can spawn a short-lived claimant army.
- **Buyids [U structure]:** several branches (Fars/Iraq under Baha al-Dawla; Rayy under Majd al-Dawla with his mother Sayyida's regency [U]). Choice: one Buyid faction with Rayy as a settlement; alternative: a second AI Buyid faction for Rayy.
- **Baghdad:** Buyid-held; seat of the Abbasid caliph as a religious authority.
- **Hamdanids of Aleppo [U]:** dynasty ended 1002–1004 under Luʾluʾ. Choice: Independent Aleppo with a local polity name.
- **Mecca [U]:** Sharifs (Musawid) acknowledging Fatimid suzerainty. Choice: Independent with a Fatimid Overlordship link.
- **Yemen [U]:** Ziyadids of Zabid in decline; other polities uncertain. Choice: Independent settlements.
- **Georgia:** Bagrat III ruled Abkhazia–Kartli; the united kingdom dates from 1008. Choice: start as Abkhazia–Kartli with a unification event.
- **Tbilisi:** a Muslim emirate with a large Christian population.

## 4. North Africa

- **Zirids:** rule Ifriqiya as Fatimid vassals (reference case for Overlordship).
- **Fez [U]:** contested between Maghrawa (Umayyad clients) and others around 1000. Choice: Maghrawa.
- **Barghawata:** confederation on the Atlantic coast with its own religious tradition [U on description]; represent with care and consult a specialist source before writing descriptions.

## 5. Sub-Saharan Africa

- **Koumbi Saleh [U]:** usual identification of Ghana's capital; not certain.
- **Ghana extent [U]:** estimated.
- **Gao [U]:** the ruler's conversion to Islam around this period is reported [U on date].
- **Kanem [U]:** Njimi's location is unknown; a placeholder site will be marked `[U]` and its tile chosen near Lake Chad's north-east.
- **Makuria [U]:** church affiliation (Miaphysite under the Coptic patriarchate) is the usual view; debated for earlier periods.
- **Ethiopian highlands [U]:** the start of the Zagwe dynasty is dated from the 900s to 1137. Choice: a neutral "Ethiopian highland kingdom" name until Phase 6a research.
- **Makhzumi Shewa [U]:** chronology from later traditions.
- **Swahili cities [U]:** Kilwa's traditional founding date is debated; Mogadishu's early history is uncertain. Both Independent.
- **K2/Mapungubwe [U], Ife [U], Nri [U]:** early dates and political forms uncertain; Independent with cautious descriptions.

## 6. Central Asia and Tibet

- **Kara-Khanids [U capitals]:** Kashgar and Balasagun both served as seats.
- **Khotan:** conquered by the Kara-Khanids about 1006; starts as an independent Buddhist kingdom.
- **Tangut polity [U]:** under Li Jiqian; Western Xia proclaimed in 1038. Choice: AI faction named "Tangut polity" with a proclamation event.
- **Yenisei Kyrgyz [U extent], Tibetan kingdoms such as Guge [U]:** Independent.

## 7. South Asia

- **Anuradhapura — changed from brief v1 [U]:** Rajaraja I's invasion (usually dated c. 993) took northern Sri Lanka; Polonnaruwa became the Chola centre on the island. Mahinda V held Rohana in the south until his capture about 1017. Choice: Anuradhapura Chola-held; a Sinhalese faction based in Rohana. Alternative: keep the v1 placement (rejected as likely anachronistic).
- **Western Chalukyas:** capital Manyakheta in 1000; Kalyani later.
- **Paramaras:** Sindhuraja rules in 1000; Bhoja from about 1010.
- **Somavamshis [U]:** chronology uncertain.

## 8. East Asia

- **Kaifeng:** called Dongjing or Bianjing in the Song period; display name Kaifeng with local names.
- **Chanyuan:** treaty concluded at the turn of 1004–1005; Song paid annual silver and silk to Liao; the two courts addressed each other as equals. Modelled as Peace plus an annual payment, never as vassalage.
- **Warrior-monks [U]:** armed monastic forces are attested more clearly from the later 11th century.

## 9. Southeast Asia

- **Khmer:** Jayavarman V died about 1001; a succession dispute follows [U].
- **Champa:** capital moved to Vijaya around 1000 [U on exact date].
- **Medang [U]:** collapse dated 1006 or 1016.
- **Srivijaya [U]:** centre may have shifted between Palembang and Jambi.
- **Pagan [U], Thaton [U historicity], Haripunjaya [U], Tambralinga [U]:** small or debated polities; Independent.
- **Butuan:** mission to the Song court recorded in 1001. Religion category needs research; the placeholder in the spike is not adequate.

## 10. The Americas

- **Tollan/Tula [U extent]:** Toltec political reach is debated.
- **Chaco:** a regional network; represented as a confederation with Elective succession.
- **Cahokia [U]:** major growth c. 1050; the site's original name is unknown ("Cahokia" comes from a later people).
- **Tiwanaku:** late, declining phase.
- **Early Chimor [U], Muisca [U], Zapotec polities [U]:** cautious placeholders.
- **Norse Greenland:** settlements on the south-west coast; Vinland voyages as an event.
- **Columbian exchange:** only after Ocean Navigation plus an Atlantic port; epidemic depopulation described soberly; 1492 never scripted.

## 11. Oceania

- **Tuʻi Tonga [U]:** traditional founding about 950.
- **Hawaiʻi [U]:** settlement date debated.
- **Aotearoa:** settlement c. 1250–1300 under current dating; uninhabited region at start.
- **Rapa Nui:** settlement c. 1150–1200 under some recent work, later under others [U]; uninhabited region at start.
- **Australia:** inhabited for more than 50,000 years by many Aboriginal nations; cultural lands named after those nations (names to be researched with care, ideally with published community-endorsed sources).

---

## 12. Unit-roster cautions (brief 7.4)

- Couched-lance heavy cavalry spreads through the 11th century; early Latin cavalry should not have it fully at 1000.
- Crossbows: attested in 10th–11th-century France and Italy.
- Poisoned arrows in the Sahel: attested later [U for 1000].
- Macuahuitl: early attestation uncertain [U].
- War elephants only for cultures that fielded them (Ghaznavid, South Asian, Khmer and some Southeast Asian polities).

## 13. Spike findings relevant to history

The map spike placed 67 anchor settlements. Barcelona and Kilwa needed their tiles forced to land; Tongatapu needed the island rule. No two anchors are closer than 2 tiles. These checks will rerun in the Phase 1 bake.

## 14. Phase 1 decisions (28 November 2026)

**Map: climate and terrain are present-day [U].** Terrain comes from the Beck et al. 2018 Köppen-Geiger map for 1980–2016, plus elevation (ETOPO 2022), Natural Earth wetlands and glaciers. Around 1000 CE the North Atlantic region was in the Medieval Climate Anomaly (warmer in places), the Sahara's southern edge and Sahel rainfall differed, and much of Europe was more wooded than any climate map shows. The climate → terrain table (in `tools/bake-map.ts`) is a game simplification, not a vegetation reconstruction: for example all oceanic temperate climate (Cfb, most of western Europe) is drawn as plains. Alternatives: hand-drawn forest overrides for well-documented medieval woodland (IDEAS.md candidate); a palaeo-vegetation dataset if an openly licensed one exists.

**Map: Tibetan plateau.** A first threshold (mean elevation 5,000 m = impassable) sealed off most of the inhabited plateau. Raised to 5,300 m, leaving 44 impassable tiles along the Himalayan and Karakoram crests and the high Changtang. The rest of the plateau is passable mountain terrain.

**Map: South China Sea.** The bake finds 125 open-ocean tiles in the middle of the South China Sea (the spike found 3). The Paracel and Spratly reefs are too small to register even at 0.05° sampling, so the sea's centre is more than 400 km from land as the bake sees it. Brief §10 does not require this sea to be free of open ocean. Historically, trade crossed it along coasts and seasonal routes, so the result is acceptable [U]. Revisit if the monsoon-route capability needs it.

**Map: forced tiles.** Palermo and Kilwa needed their tiles forced to land; Tongatapu sits on an island-rule tile. Venice and Constantinople fall on ordinary land tiles. The full list is in `data/map/bake_report.md`.

**Anchor settlements (50).** Taken from the spike's 67, chosen for a global spread rather than European density (Europe 15, Middle East 5, North Africa 3, sub-Saharan Africa 5, Central Asia 3, South Asia 4, East Asia 7, Southeast Asia 2, Americas 5, Oceania 1). Phase 2 adds the Mediterranean-slice settlements; Phase 6a reaches 250.

**Corrections made to spike data:**
- Local names that were not names were removed and explained instead of invented: Koumbi Saleh (medieval name not securely known), Chaco Canyon ("Pueblo Bonito" is a later Spanish name), Cahokia (original name unknown).
- Factions without a known endonym (Cahokia, Chaco, Tiwanaku) now carry an empty endonym list with a `[U]` note. The validator requires that note.
- Venice: named "Venice", not "Republic of Venice". In 1000 it was a duchy under the doge Pietro II Orseolo; "Republic" is later usage [U on the best English label].
- Holy Roman Empire: endonym *Imperium Romanum*; "Holy" (*sacrum*) enters the title in the 12th century. The English name is kept for recognition.
- Kara-Khanids: endonym given as *Āl-e Afrāsiyāb*, the form in Persian and Arabic sources, replacing a modern Uzbek form; the dynasty's own Turkic name is debated [U].
- Bulgaria and Armenia endonym romanisations are flagged `[U]` for checking.

**Settlement sizes** (tier 3–5) are game values (`invented`): 5 for a great city, 4 for a capital, 3 otherwise. Real sizing arrives with population in Phase 2.

`npm run provenance-report` lists every `[U]` item (51 at the end of Phase 1); each traces to an entry above or in sections 2–11.

**Winter and snow (owner request, 28 November 2026).** Each half-year the game rolls a winter severity: mild 20%, normal 45%, cold 25%, harsh 10% (`balance.json`). Snow cover is drawn from present-day Köppen zones, terrain and latitude (`packages/sim/src/climate.ts`), and the southern hemisphere gets its winter in the northern summer. This is a game abstraction, not a reconstruction of particular medieval winters. Documented severe winters (for example 1010–11, recorded across Europe and the Near East [U on extent]) could later become fixed events.

**Snow tuning (owner feedback, 28 November 2026).** Turkey, Spain and Italy showed snow too often (a typical tile was white in 56–60% of winters in Italy, Turkey and Greece). Mediterranean mountains now need a cold or harsh winter, Mediterranean lowlands a harsh one (north of 42° only), and the dry Anatolian plateau a harsh one. Measured shares of winters with snow: Spain 10%, Italian peninsula 17%, western Turkey 15%, Greece 15%, Britain 45%, France 37%. Eastern Anatolia (the Erzurum highlands) still snows most winters, as it does in reality.

**Finer grid (owner decision, 28 November 2026).** Tiles are now 0.25° (about 28 km). The rebake forced Venice (now inside its lagoon at this scale) and Kilwa to land; Tongatapu remains an island-rule tile; 1,586 island-rule tiles in all. Enclosed seas still have no open ocean. The South China Sea's open-ocean share fell from 13% to 6% (233 of 3,960 tiles) because more reefs register at the finer scale.

## 15. Phase 2 settlements and factions (data pass)

Status: Phase 2 data pass · 28 November 2026. All values are model knowledge (`estimated`, "needs verification"); no source was opened. Game populations, tiers, buildings and treasuries are `invented` game values.

**Scope.** 53 settlements added (103 in all); the regional slice `data/scenarios/regional_slice.json` has 76. Seven factions added (all `ai_major`): Hungary, Normandy, Pamplona, Lade, the Swedes, Bohemia, Abkhazia–Kartli (`georgia`). Barcelona, Naples, Aleppo, Mosul, Tbilisi, Medina and Aden are Independent with local polity names. Tiers now follow `gamePopulation` (city thresholds in `balance.json`); the Phase 1 placeholder tiers are replaced. Religion shares are illustrative throughout.

**Ownership in 1000**

| Item | Choice | Alternatives considered |
|---|---|---|
| Zara (Zadar) [U] | Venice. Dalmatian towns submitted to Pietro II Orseolo in his expedition of 1000 | Independent Dalmatian town; Byzantine (sovereignty continued in name) |
| Dyrrachium [U] | Bulgaria (held by Samuel from about 997 to about 1005) | Byzantine |
| Skopje [U] | Bulgaria (surrendered to Basil II about 1004) | Byzantine |
| Zaragoza [U] | Córdoba, under Tujibid governors (taifa only after 1010) | Independent |
| Tripoli (Libya) [U] | Zirids | Direct Fatimid rule (about 1001); Banu Khazrun |
| Damascus [U] | Fatimids; their rule was turbulent in the 990s | Local or contested control |
| Laon [U] | France (royal city since 991) | Leave out; Bishop Adalbero as local power |
| Mosul [U] | Independent, Uqaylid emirate | Buyid |
| Aleppo [U] | Independent, Hamdanid emirate under the regent Luʾluʾ (as §3) | Byzantine protectorate as a vassal link |
| Medina [U] | Independent, Husaynid emirs under Fatimid suzerainty (as Mecca) | Fatimid |
| Aden [U] | Independent "Port of Aden"; Ziyadid authority weak, local rulers uncertain | Ziyadid faction |
| Sijilmasa [U] | Maghrawa (Banu Khazrun) as Umayyad clients | Independent |
| Barcelona [U] | Independent County of Barcelona | AI faction; French vassal |
| Naples [U] | Independent Duchy of Naples (nominally Byzantine) | Byzantine |
| Polotsk [U] | Rus (Iziaslav, son of Vladimir) | Separate principality |
| Kraków [U] | Poland | Bohemian (earlier 10th century) |
| Isfahan [U] | Buyids (Rayy branch; Kakuyids from about 1008) | Kakuyid/Independent |
| Skara [U] | Swedes, second settlement as §2 | Independent Götaland |
| Nidaros [U] | Lade, under Danish and Swedish overlordship (as §2) | Independent |
| Pamplona [U] | Sancho III under regency (as §2) | García II alive until 1004 |
| Prague [U] | Bohemia (Boleslaus III, deposed 1002–1003) | Independent duchy |

**Factions**

| Item | Choice | Alternatives considered |
|---|---|---|
| Buyid subtype [U] | Shia Islam, Twelver | Zaydi leanings of the early Buyids |
| Zirid religion [U] | Shia Islam, Ismaili (official allegiance to the Fatimids until the 1040s) over a Maliki Sunni population | Sunni Islam |
| Bulgaria culture [U] | Slavic, Baltic and Carpathian | Byzantine Commonwealth |
| Đại Cồ Việt culture [U] | East Asia (Sinitic court culture) | Southeast Asia |
| Maghrawa and Zirids culture [U] | Arab and Andalusi (no Amazigh culture group yet) | A new Amazigh culture group (IDEAS candidate) |
| Lade religion [U] | Latin Christian (Earl Eiríkr baptised, did not enforce conversion) | Norse traditional |
| Swedes religion [U] | Norse traditional (Olof baptised about 1008) | Latin Christian |
| Gao religion [U] | West African traditional at start (conversion about 1000–1010) | Sunni Islam |
| Hungary succession [U] | Culture default (seniority) | Primogeniture (Stephen's line) |
| Georgia endonym [U] | None given; period Georgian form not checked | A modern Georgian form |
| Lade endonym [U] | *Hlaðir* (the earls' seat) | None |
| Normandy endonym [U] | *Normannia* (attested 11th century) | None |
| Lineage: Byzantium | Bilateral; legitimacy passed through porphyrogenite daughters | Patrilineal |
| Lineage: Khmer [U] | Bilateral | Patrilineal |
| Lineage: Cahokia, Chaco, Tiwanaku [U] | Bilateral as neutral placeholder; descent rules unknown | Matrilineal |
| Female rulers | Byzantium and Japan only (reigning precedent). Regents (Olga, Theophanu, Chengtian, Sayyida Shirin) not counted | Count regencies as precedent |
| Rivals [U] | Game hints, e.g. Venice–Kalbids (siege of Bari 1002–1003), Normandy–England (Æthelred's raid about 1000), Georgia–Byzantium (Tao, 1000–1001) | — |

**Settlement details**

- **Religion shares [U]:** every mixed share is illustrative. Notable choices: Cairo and Alexandria with large Coptic shares (pace of conversion debated); Jerusalem with Muslims below half (majority debated); Córdoba 75% Muslim; Aleppo with a strong Shia share; Tbilisi Christian-majority under Muslim emirs; Novgorod with Finnic traditions as `uralic_traditions`; Esztergom with older Hungarian beliefs as `tengri_steppe` (nearest category, imperfect); Kilwa and Mogadishu shares uncertain.
- **Resources [U]:** Trebizond silver (Pontic workings, activity around 1000 uncertain); Toledo iron (arms manufacture better documented later); Aswan gold (Wadi al-ʿAllaqi); Chichen Itza salt (control argued, not settled). Sijilmasa has gold and salt as traded goods, without mines.
- **Local names [U]:** Skopje (Greek form only), Sredets, Polotsk, Smolensk (Slavonic romanisations), Magdeburg and Regensburg (Old High German spellings vary), Zara (Latin only), Esztergom (Latin only), Santiago (*Compostella* attested from the 11th century), Skara, Kutaisi and Tbilisi (Old Georgian spelling), Pamplona (Basque form attested later).
- **Places [U]:** Basra placed on the Shatt al-Arab for its port; the medieval city lay to the south-west near al-Zubayr. Nidaros (997), Sigtuna (about 980), Lund (about 990) founding years are traditional.
- **Historical population estimates [U]:** only Constantinople (200,000–400,000), Rome (20,000–35,000) and Córdoba (100,000–450,000); all others null.
- **Forced land tiles** after the rebake: Venice, Zara, Dyrrachium, Athens, Mahdia, Aden, Kilwa (coastal sites whose 0.25° tile is mostly sea). Palermo no longer needs forcing.

## 16. Phase 2 unit rosters (data pass)

68 units for the six cultures of the regional slice (`data/units/`). Unit types and roles are model knowledge — needs verification; stats, costs and upkeep are invented. Uncertain items:
- Latin household cavalry: the couched lance was only partly adopted by 1000; charge set below later knights [U]. Crossbow use around 1000 debated [U]. Organised urban militias are attested mainly from the later 11th century [U]. Traction trebuchets in the Latin West and Slavic lands by 1000 [U].
- Housecarls attested from Cnut's reign (c. 1016); lock to 1016+ once era rules exist [U]. The Norse ship levy (leiðangr) is known from later law codes [U]. Gaelic kern and horsemen: equipment reconstructed; stirrup use uncertain [U].
- Magyar horse archers should become Hungary-only once faction rosters exist; Western-style heavy cavalry in Hungary and Poland c. 1000 [U].
- Varangian Guard: 988 founding follows common accounts; early size and organisation [U]. Trapezitai: a 10th-century frontier term; still a distinct unit c. 1000? [U]. Kataphraktoi less attested after c. 1000 [U]. Romanisations azat (Armenian) and aznauri (Georgian) to check [U].
- Ṣaqāliba guard declines with the fitna after 1009 [U]. Sudanese archers: a Fatimid corps per the brief, no source opened [U]. Ribāṭ volunteers' scale varied [U]. Naphtha troops (naffāṭūn) in open battle rather than sieges [U].
- Turkmen horse archers: large Oghuz migration into Khurāsān mostly after 1025 [U]. War elephants should be limited to Ghaznavid-held or India-linked provinces once faction rosters exist [U].

**Regions (Phase 2).** Settled regions are a weighted flood fill from each settlement (terrain costs in `tools/lib/regions.ts`; reach about 2,000 km of plains travel), so neighbouring regions meet; impassable peaks block. 142,408 remote land tiles worldwide stay unclaimed until Phase 6a's cultural-land, uninhabited and wilderness polygons; the UI must not present them as empty or unclaimed lands of anyone (brief §4). Straits up to 4 water tiles (about 110 km) join regions (Bosporus, Messina, Otranto, Øresund).

## 17. Phase 3 decisions (28 November 2026)

- **Captured cities:** the player chooses Occupy or Sack. Sack takes coin, costs a fifth of the population and leaves a 20-year memory with the city's culture, which Phase 5 diplomacy can read. There is no extermination option and no execution of prisoners (project rule 12). The text stays sober: "sacked", "carried off … coin".
- **Battle narrative:** original sentences written for this game, built from what happened in the resolver (volleys, charges, flanking, rout, pursuit). No text is taken from any commercial game.
- **Independent bands:** called "armed bands" in the interface, not bandits or rebels, because many were local lords, militias or displaced soldiers.
- **Fleets:** Phase 3 has no ship units. Ports carry armies along the existing sea lanes in one turn. This is a game simplification, not a historical claim about medieval seafaring range.
- **Captains:** unnamed, with Command 1–3 from data rules. Named commanders arrive with Phase 4's characters.

## 18. Phase 4 families of 1000 (28 November 2026)

All identities, dates and relationships below are model knowledge, marked *estimated* — needs verification. Attributes are game values.

- **Byzantium:** Basil II, unmarried; heir his brother Constantine VIII (co-emperor), with Constantine's daughters Eudokia, Zoe and Theodora. Byzantium allows female rulers (Zoe and Theodora reigned). Law: designation (co-emperors were crowned in advance).
- **Fatimids:** al-Hakim (aged 15 in 1000) with his half-sister Sitt al-Mulk. His son al-Zahir was born in 1005, after the start. The heir is the cousin Abd al-Rahim ibn Ilyas, whom al-Hakim named in 1013 [U birth year].
- **Córdoba:** caliph Hisham II, childless, with real power held by the hajib al-Mansur, who is a *captain* (commander outside the family), not a dynast. The Umayyad cousins Muhammad (later al-Mahdi) and Sulayman are the family [U birth years].
- **HRE:** Otto III, unmarried, with abbess sisters. The heir is the Bavarian cousin Henry, elected king in 1002. The HRE uses the elective law, overriding its culture's primogeniture.
- **Venice:** doge Pietro II Orseolo and his sons. Election (overriding culture) reflects the ducal office. The doge's wife's identity is uncertain [U].
- **Bulgaria:** Samuel with Gavril Radomir and his nephew Ivan Vladislav. Seniority by culture. Agatha's origin is debated [U].
- **Rus':** Volodimer with Anna Porphyrogenita and seven sons by several mothers. Birth years and Sviatopolk's paternity are uncertain [U]. Seniority law, as the brief suggests.
- **Others:** the Buyid, Zirid, Armenian, Hungarian, Maghrawa, Polish, Danish, Georgian, Leonese, English, Lade, Kalbid, Pamplonan, Bohemian, Norman and Swedish rulers of 1000 or the years around it, plus the papacy's Sylvester II. Several birth years are approximate [U]. For Pamplona, Sancho III is used although his father García may still have reigned in 1000 [U]. For Lade, Eiríkr Hákonarson is used, who ruled Norway after Svolder (September 1000).
- **Generated relatives:** people the sources do not record (cousins for thin dynasties, and later births) have generated names from per-culture name lists and are not historical claims.
- **Annulment rule:** an heirless ruler whose wife can no longer bear children may have the marriage annulled and remarry. This follows Robert II of France, who separated from Bertha of Burgundy c. 1001 and married Constance of Arles.
- **Starting traits** follow traditional reputations and later epithets. Examples: Basil II, a capable general and administrator, austere and suspicious; Robert II "the Pious"; Otto III, devout and learned; Gerbert/Sylvester II, a famous scholar; Sweyn Forkbeard and Eiríkr Hákonarson, sea raiders; al-Mansur, a formidable commander also remembered for harsh campaigns. These are game simplifications of contested historical judgements (estimated; model knowledge — needs verification).
- **Royals in the field (owner request):** any adult family member may take the field with a guard. Women leading forces was rare but not unknown in the period (for example Matilda of Tuscany later in the century, and Æthelflæd of Mercia before it). The game allows it by the owner's choice and does not claim it was common.

## 19. Phase 5 diplomacy and religion (29 November 2026)

All entries are model knowledge, marked *estimated* — needs verification.

- **Treaties and wars of 1000:**
  - **Fatimid overlordship of the Zirids** (the brief's reference case; the break came in the 1040s).
  - **The Byzantine–Fatimid ten-year truce** of c. 1000–1001 [U].
  - **Basil II's war with Samuel's Bulgaria.**
  - **Córdoba's war with León:** al-Mansur's campaigns, including the sack of Santiago in 997 [U].
  - **Alliances:**
    - Byzantium–Rus', sealed by Volodimer's marriage to Anna (989) [U];
    - HRE–Papacy, Otto III with Sylvester II [U];
    - HRE–Poland, after the Congress of Gniezno (1000) [U];
    - Denmark–Sweden and Denmark–Lade, as at Svolder (1000) [U].
  - **Byzantium–Venice:** peace with trade privileges, after the chrysobull of 992.
- **Religious authorities:**
  - the Papacy (Rome);
  - the Ecumenical Patriarchate (Constantinople), with no holding faction;
  - the Abbasid Caliphate (Baghdad), whose caliph lived under Buyid control in 1000 but kept religious authority among Sunnis;
  - the Fatimid Imamate (Cairo), held by the Fatimids.
  
  Byzantine "holy war" ideas were contested and seldom formal. The Patriarchate's call term is worded cautiously for that reason.
- **Sanctioned War wording (owner decision):** "Sanctioned War" on buttons and in summaries; the description uses the faith's own term, for example "a call to arms by the Pope" or "a call to jihad by the caliph". Text stays factual and does not cast any side as good or evil.
- **Protected minorities:** Arab–Andalusi and Persianate cultures carry the protected-minority custom (dhimmi status), which halves the order cost of other faiths. This is a simplification of a varied practice.
- **Marriages across houses:** the bride joins her husband's court and keeps her own house, a common but not universal practice.

## 20. Phase 6a: the whole world of 1000 (29 November 2026)

Everything added in Phase 6a is **estimated (model knowledge — needs verification)** unless it says otherwise. `npm run provenance-report` writes the full list of [U] items to `docs/PROVENANCE_REPORT.md`; the entries below cover them by kind, then name the individual cases that need a decision.

### 20.1 Kinds of uncertainty that apply to many records
- **Religion shares (every settlement):** the proportions are illustrative. They show who was present and roughly who dominated, never census figures. *Alternative:* a sourced figure per city where scholarship gives one.
- **Game population and tier:** these are game scale, not history (marked invented). Historical ranges are given only for a few great cities, and those ranges are wide.
- **Unknown foundation dates:** shown as null rather than guessed.
- **Local names:** the period form of many names is uncertain, especially for peoples who did not write, or whose names are recorded only later. Village names use place or people names in current use by those peoples where known (for example Uluṟu, Warrane, Tıdeè, Gespe'g).
- **Owners in 1000:** marked [U] wherever control was contested or nominal, for example Kabul, Lahore, Madurai, Varanasi, Mathura, Lavo, Chaiya, Cyrenaica, Oman and Zabid.
- **Culture groups as game approximations:** Uralic, Siberian, Tibetan, Bai and Austronesian peoples are placed in the nearest of the 16 culture groups. Siberian traditions use "Tengri and steppe traditions". Taiwanese, Philippine, Bornean and Sumatran indigenous religions use "Polynesian and Oceanic traditions" (the Austronesian family). *Alternative:* add culture groups and faiths in Phase 6b.

### 20.2 Owner decision: villages instead of closed cultural lands
- The brief (§4) called for "cultural lands" that cannot be captured. The owner chose small, poor, conquerable villages instead.
- **Where:** Aboriginal Australia (13 nations shown), Siberia, the Arctic, the Americas outside the states, Pacific islands, Saharan oases and the Kalahari.
- **What it represents:** each village is named after a real place or people, and its description says it stands for many communities.
- **Why it is flagged:** this is a game simplification, and the village notes say so. Aboriginal nations are described as inhabited for more than 50,000 years, with no "empty land" wording.
- **Uninhabited:** Aotearoa and Rapa Nui stay uninhabited at the start (settlement c. 1250–1300 and c. 1150–1200, both debated).
- **Wilderness:** the deep Sahara, the Rubʿ al-Khālī, the Taklamakan, the Dasht-e Kavīr and Dasht-e Lūt, the Namib, the Atacama, and the Greenland, Arctic and Patagonian ice. Wilderness never covers land within 1° of a settlement, so oases keep their surroundings.

### 20.3 Individual decisions
- **Barghawata (Tamesna):** they followed their own prophetic faith, with a Berber Qurʾān under the line of Salih ibn Tarif. The game has no category for it, so Tamesna is shown under Sunni Islam as the nearest one. *Alternative:* a minor heterodox faith in Phase 6b.
- **Kanem:** neither Njimi nor Manan has been located. Both are placed by convention in Kanem, north-east of Lake Chad.
- **Ethiopian highland kingdom:**
  - Its capital Kubar is unlocated and placed in Lasta.
  - The start of the Zagwe dynasty is dated from the 900s to 1137.
  - No endonym of the state in 1000 is attested, so none is given.
- **Pechenegs:** a mobile confederation with no capital. Winter camps on the lower Dnieper stand for its seat.
- **Kimek–Kipchak and the Yenisei Kyrgyz:** their seats (Imakiya, Kemijkath) are unlocated, and the extent of their power is uncertain.
- **Tangut polity:** Song recognised Li Jiqian over Xia, Yin and nearby prefectures in 997. Lingzhou fell to him in 1002, so it is not his at the start. Western Xia was proclaimed only in 1038.
- **Liao overlordship of Goryeo and the Tanguts:** shown as overlordship. Goryeo's relation (after 994) was closer to tributary investiture.
- **Pala capital:** the royal camp at Mudgagiri (Munger), not Pataliputra.
- **Sinhalese kingdom:** its seat in Rohana is uncertain; Mahagama (Tissamaharama) was chosen.
- **Bagan:** the brief's "Pagan [U]". The early kings before Anawrahta are known only from later chronicles. The current romanisation, Bagan, is used.
- **Thaton:** a kingdom here c. 1000 is doubted by historians. It is kept and flagged.
- **Haripunjaya, Tambralinga, Yayatinagara (Somavamshis):** chronicle dates and sites are uncertain.
- **Medang:** its capital in eastern Java (Watugaluh) is uncertain. The collapse (pralaya) is dated 1006 or 1016.
- **Cahokia, Chan Chan, Kuhikugu, Mapungubwe (K2), Ife, Nri, Begho, Ntusi:** their great growth is mostly after 1000. They start small, or as the predecessor settlement.
- **Hawaiʻi:** the date of Polynesian settlement is debated (c. 900–1100). Waipiʻo is a village.
- **Huapalcalco (Toltec):** linked to the Toltecs in tradition. The extent of Toltec rule is uncertain.
- **Hungary's second settlement, Székesfehérvár:** its foundation c. 972 is debated.
- **Rulers of 1000 for the playable factions:**
  - Given by name where well known: Zhenzong, Shengzong and the regent Xiao Chuo, Mokjong and Cheonchu, Ichijō and Shōshi with Fujiwara no Michinaga, Lê Hoàn, Jayavarman V, Culamanivarman, Rajaraja I, Satyashraya, Mahipala I, Mahmud of Ghazni, Ahmad and Nasr ibn Ali, and Raphael of Makuria.
  - Birth years are mostly estimates.
  - Ghana, Kanem, Tiwanaku, Toltec and Chichen Itza rulers of 1000 are not recorded, so generated rulers are used.
  - Kara-Khanid seniority among the khans is debated.
- **Starting treaties added:**
  - **Wars:** Song–Liao (ended 1005), Song–Tangut, Ghaznavid–Hindu Shahi, Chola–Chalukya [U], Chola–Sinhala, Rus'–Pecheneg, Fatimid–Qarmatian [U] and Đại Cồ Việt–Champa [U].
  - **Peace:** Song–Đại Cồ Việt, and Ghaznavid–Kara-Khanid [U].
- **A new faith, South American lowland traditions:** not in the brief's list. It is added so that Amazonian, Atlantic-coast and Patagonian peoples are not folded into Andean or North American categories.
- **Deep-water skill (§5.8):** the cultures that start with it are Norse–Gaelic, Swahili and Southern African, South Asian, Southeast Asian, and Americas–Oceania (Polynesian voyaging). Other realms reach ocean routes later through Ocean Navigation (Phase 7).

## 21. Phase 6b: realm events, traits, rosters, landmarks and fleets (29 November 2026)

- **Realm events (66):** each is anchored in a known episode, but the text, choices and numbers are invented for play. They never force a political outcome. Uncertain ones are marked [U]:
  - **Hungary:** Stephen's coronation date (1000 or 1001).
  - **Kanem:** the conversion of its rulers (traditionally Hummay, c. 1085).
  - **Toltecs:** the warrior orders' prominence, which rests on imagery at Tula.
  - **Chichen Itza:** joint rule (multepal), which is debated.
  - **Tiwanaku:** drought and decline, whose dating is debated.
- **Culture and realm traits (147):** all are original names and wording, chosen as cultural flavour, not as claims about any person. Titles such as "Born in the Purple" or "Rajakesari" are honorific forms in common use; each trait's provenance is "invented".
- **New units:**
  - **Era units** carry a year until Phase 7's technology. The years are approximate:
    - longbowmen from about 1330;
    - handgunners from 1380 in the Latin West, and early handgunners from 1290 in East Asia;
    - plate men-at-arms from about 1400;
    - galloglass from about 1290;
    - Mamluk cavalry from about 1250;
    - Song fire lances from about 1130, and paddle warships from about 1130;
    - obsidian-edged clubs in Mesoamerica [U] from about 1200.
  - **Sahelian poisoned arrows:** attested only later. The roster text now says so.
- **Landmarks:** each realm's landmark is named after a well-known monument. Several were built after 1000 and appear as projects to build:
  - Byōdō-in (1053), Văn Miếu (1070), the Venetian Arsenal (1104), the Kalyan minaret (1127), Kanem's brick palaces (later), and the Yingxian pagoda (1056).
- **Fleets of 1000:** ship numbers are an abstraction. Byzantium, Venice, the Fatimids, Córdoba, Denmark, the Chola, Srivijaya, the Song, the Kalbids, the Zirids, Japan, Goryeo and Tonga start with small fleets.
- **Straits opened for fleets:** the Bosphorus, the Dardanelles and Gibraltar are narrower than a 0.25° tile, so three region overrides make them sailable. The geography is not changed in any other way.
- **Diplomatic reach (owner request):** a game rule, not a historical claim about who knew whom. Long-distance contact through merchants and pilgrims existed beyond it, for example Venice with Egypt, or Song China with the Indian Ocean.

## 22. Phase 7: technologies, world events and campaigns (29 November 2026)

- **Technologies of 1000 and their origins:** these follow general knowledge and are marked estimated. Uncertain items, marked [U]:
  - Byzantine paper use c. 1000;
  - the European horse collar by 1000;
  - the navigational compass's date (c. 1090–1120);
  - the Mediterranean origin of the counterweight trebuchet;
  - madrasa networks (from 1065) and universities (from the 12th century) merged into one technology;
  - early chinampas.
- **Spread rates are a game choice:** gunpowder weapons, printing and regional crops spread more slowly, as knowledge that was guarded or local. Historically, gunpowder weapons reached the Islamic world by the mid-13th century and Europe by the early 14th.
- **Emergent powers:** each rises only where the brief's preconditions hold (weak neighbours), within a window around its historical date. Their sites are the nearest settlements in the data:
  - **Seljuks:** Merv.
  - **Almoravids:** Awdaghust or Sijilmasa.
  - **Norman Italy:** Salerno or Bari.
  - **Mongols:** the Orkhon steppe.
  - **Mali:** Jenne-jeno [U]; the old capital Niani is unlocated and not in the data.
  - **The Ottoman-style beylik:** Nicaea.
  - **Timurids:** Samarkand.

  None is scripted to succeed.
- **The Mongol split:** modelled by bands (China to the Yuan, Central Asia to the Chagatai, the steppe north of the Caspian to the Golden Horde, Iran to the Ilkhanate). The real divisions were more complex.
- **The Black Death:** it starts at a Black Sea port (Trebizond stands in for Caffa, which is not in the data) and spreads along trade links and neighbours. A city suffers for about three years and is then immune for a generation. The losses are an abstraction of the very high mortality (perhaps a third to a half in many places).
- **Atlantic contact:**
  - It needs Ocean Navigation and an Atlantic port, and is never scheduled for 1492.
  - The epidemics in the Americas are shown as a sharp fall in population, soberly; historical mortality was catastrophic and spread over generations.
  - The Norse voyage west around 1000 is a culture event with no lasting settlement, matching L'Anse aux Meadows.
- **Polynesian settlement:** Rapa Nui (window 1150–1200) and Aotearoa (window 1250–1300) are settled at Anakena and Te Pokohiwi (Wairau Bar). Both dates are debated.

## 23. Phase 9: the bigger world (29 November 2026)
Every record added in Phase 9 is `estimated` ("model knowledge — needs verification"); no source was opened. The choices below are marked `[U]` in the data and are the ones most worth checking.

### Cultures: nearest fits where no regional culture exists
- **Uralic and Baltic peoples:**
  - Finnic, Sámi, Volga-Finnic and Permian places use `east_slavic`.
  - Prussian, Curonian, Lithuanian and Latgalian places use `west_slavic`.
- **Celtic Britain and Brittany:** Welsh, Cumbric and Breton towns use `gaelic`.
- **Kurdish dynasties' towns** (the Marwanids, Hasanwayhids and Shaddadids) use `persian`.
- **Khotan** uses `turkic_steppe`, although Khotanese is an Iranian language.
- **Northeast Asia:** Jurchen, Amur, Nivkh and Okhotsk-culture places use `mongolic` as a stand-in for Tungusic and Paleo-Siberian peoples. Ainu (Satsumon) and Ryukyuan villages use `japanese`.
- **West Africa:**
  - Gao and Kukiya (Songhai) use `central_sudanic`.
  - Ife (Yoruba) uses `central_sudanic`.
  - Takrur uses `mande`.
- **Southern Africa:** Khoe and San sites use `southern_bantu`.
- **The Pacific:** Micronesia and island Melanesia use `polynesian`. Australia and the New Guinea highlands keep the group culture `americas_oceania`.
- **Mesoamerica:** Oaxaca (the Zapotec and Mixtec towns) uses `central_mexican`.

### Religions: nearest fits
- **No religion entry exists for these peoples:** the Beja, Darfur and Daju, Kordofan, the Khoe and San, the Malagasy and Rift Valley herders. They use the nearest African grouping.
- **Barghawata:** their own revealed faith is represented by Sunni Islam as a placeholder.
- **Southeast Asia:** Yi, Zhuang, Tai, Batak and island peoples use the nearest available category.
- **Damot was left out,** rather than give it a religion that misrepresents it.

### Realms of 1000 that are simplifications
- **Jurchen chiefdoms:** made one realm, though they were not unified in 1000.
- **Thaton (Rāmaññadesa):** a unified kingdom around 1000 is doubted.
- **Shewa:** known only from a later chronicle; its seat is unlocated.
- **Muisca:** the confederations are documented for the 15th–16th centuries.
- **Zaachila:** its primacy dates from after 1100.
- **Viti (Fiji):** a game simplification.
- **Hamdanids at Aleppo:** the line ended in 1002–04 under the regent Luʾluʾ.
- **Burgundy:** Rudolf III's court moved around; Lausanne is the capital chosen here.

### Owners of 1000 worth checking
- Provence and Basel are given to Burgundy; Moravia to Poland; Split to Venice (the expedition of 1000).
- Ras and Bar are independent, though both were under Samuel of Bulgaria.
- The Kucha, Aksu and Hami oases are given to Qocho; Yarkand to Khotan; Chittor to the Paramaras; Prayaga and Ayodhya to the Pratiharas.
- Chola control of northern Sri Lanka, Kolar and Nellore is assumed.
- Hims, Hama and Maʿarra are given to Aleppo.
- Theodosiopolis is Byzantine.
- Oman: the imamate holds the interior; Sohar, Muscat and Julfar are independent.
- Lingzhou is Song-held; it fell to the Tangut in 1002.

### Places included although their peak came later
Moundville, Aztalan, Etowah, Chimney Rock (built about 1076), Cempoala, Great Zimbabwe (early phase), Kibiro, Ingombe Ilede, Ọ̀yọ́-Ilé and Malindi. Also the Hawaiian, Rarotongan and Mangarevan villages, which follow the short East Polynesian chronology. Leifsbúðir was a short-lived Norse camp.

### Places dropped
Two settlements must be at least two map tiles apart. These places were dropped because of that rule: Lucca, Vienne, Worms, Capua, Montecassino, Amalfi, Reggio Calabria, Nîmes, Avignon and St Gallen.

### Names
- **North America:** personal names of the period are unrecorded. Names from descendant languages are used.
- **Southern Bantu:** male names follow later royal lists; female names are long-established Shona and Sotho–Tswana names.
- **Thinly recorded names:** some women's names for the Turkic steppe, Nubian, Mande, Ethiopian, Korean, Maya, Taíno and Nahuatl cultures follow recorded patterns rather than recorded people.
- **Legendary figures:** some names (Saṃyogitā, Miaoshan, Chamadevi, Nāfanua, Hina, Itiba, the queens of Daura) come from tradition.

### Phase 9 follow-ups (owner request): six more regional cultures
Six peoples who borrowed a neighbour's culture now have their own. The list "Cultures: nearest fits" above is superseded for them.

| Culture | Group | Settlements | Realms |
|---|---|---|---|
| Finnic | Slavic-Carpathian | 12 Finnic, Volga-Finnic and Permian places | — |
| Baltic | Slavic-Carpathian | 5 Prussian, Curonian, Lithuanian and Latgalian places | — |
| Brythonic | Norse-Gaelic | 8 Welsh, Cumbric and Breton places | Gwynedd, Deheubarth, Strathclyde |
| Kurdish | Persianate-Turkic | 14 places | Marwanids, Shaddadids, Hasanwayhids, Rawwadids |
| Songhai | Sahelian | Gao, Kukiya, Bura | Gao |
| Yoruba | Sahelian | Ife, Owo, Ijebu, Ọ̀yọ́-Ilé | Ife |

These choices are marked `[U]`:
- **Kurdish follows the ruling dynasty**, not the townspeople, in Amid, Mayyafariqin, Ganja, Nakhchivan, Barda and Baylaqan. Their populations were mostly Arab, Armenian, Syriac or Persian.
- **The Rawwadid realm is Kurdish; its towns stay Persian.**
- **Unchanged:**
  - Rostov and Beloozero stay East Slavic (Rus towns among the Merya and Veps).
  - Rennes and Nantes stay Frankish.
  - The Ob-Ugric places stay Turkic Steppe.
  - No Sámi names are included.
- **Units moved:** the Welsh bowmen moved from Gaelic to Brythonic, and the Sorko river warriors from Central Sudanic to Songhai. Gaelic gained Hobelars, from 1250.

### Communication technologies (owner request, December 2026)
Five technologies that cut the cost of distance from the capital. All are `estimated` from model knowledge and need verification.
- **Relay couriers** (held in 1000 by the Arab, Persianate, Byzantine and East Asian groups) [U]: the Abbasid barīd had declined by 1000; Fatimid, Buyid and Ghaznavid posts are less clear. Alternative: give it only to Byzantium and the Song.
- **Chancery registers** (Latin West, 1190) [U]: papal registers survive continuously from 1198, and English chancery rolls begin in 1199. Earlier partial registers exist; an alternative date is 1150.
- **Yam relay network** (steppe group, 1234) [U]: organised under Ögedei. Some sources credit Chinggis Khan, c. 1220.
- **Merchant courier services** (Latin West, 1357) [U]: the Florentine *scarsella*. Catalan and Venetian couriers may be earlier.
- **Chaski relay runners** (Andes, 1440) [U]: tied to Pachacuti's reign. Wari-period relays are possible earlier, so an alternative is to make it a holder in 1000.

## Phase 11 realm cards

The title-screen cards in `data/presentation/realm_cards.json` are display text only. All are `estimated` from model knowledge and need verification. Uncertain points:
- **Regions:** the Fatimids are grouped with the Islamic East (Egypt and Syria are their core); alternative Islamic West. Đại Cồ Việt is grouped with East Asia to match its culture group; alternative Southeast Asia. The Liao and Karakhanids are grouped with the steppe; alternatives East Asia and Islamic East.
- **Bulgaria** [U]: Samuel's title of tsar is usually dated from 997. Dyrrachium is shown as Bulgarian; it passed to Byzantium c. 1005.
- **Buyids** [U]: Bahāʾ al-Dawla's main residence around 1000 (Baghdad, Shiraz or Arrajān) is unclear.
- **Chalukyas** [U]: Satyāśraya's reign is dated 997–1008. Bharuch's overlord in 1000 is unclear.
- **Chola** [U]: Anuradhapura's capture is dated c. 993. The Thanjavur temple, finished c. 1010, is shown being built.
- **Denmark** [U]: the battle of Svolder is dated 999 or 1000.
- **Georgia** [U]: Davit III of Tao died in 1000 or 1001.
- **Ghana, Makuria, Kanem** [U]: no ruler is named because the king in 1000 is not securely known.
- **Hungary** [U]: Stephen's coronation is dated 25 December 1000 or 1 January 1001.
- **HRE** [U]: the opening of Charlemagne's tomb by Otto III rests on later chronicles.
- **Khmer** [U]: Jayavarman V's death is dated c. 1001.
- **Karakhanids** [U]: the ruling khans are not named because the division of power is debated.
- **León** [U]: Burgos is shown as Leonese, though Castile was largely autonomous.
- **Song** [U]: Chengdu's paper notes began as private issues c. 1000; state issue came in 1024.
- **Srivijaya** [U]: the ruler is usually identified as Cūḷāmaṇivarman. The Javanese attack is dated c. 990–992.
- **Tiwanaku, Toltecs, Chichen Itza** [U]: rulers and government are debated; dates of peak and decline vary.
- **Venice** [U]: how far the Dalmatian towns' submission in 1000 meant real rule is unclear.
- **Zirids** [U]: their seat was the palace city of Ṣabra al-Manṣūriyya beside Kairouan. The Hammadid split is dated 1007–1015.

## Phase 12a realm emblems

The emblems are generated designs. None reproduces real historical arms or marks, and every historical claim behind them is model knowledge that needs verification. The full notes are in `docs/mockups/phase12a/EMBLEMS.md`. Choices marked [U]:

- **European heraldry is dated.** Hereditary arms appear in Latin Europe in the second quarter of the 12th century. Earlier banners and seals carried crosses, saints' marks or plain colours. So a Latin realm switches from a banner to a shield in a year between 1140 and 1200, chosen per realm. Central European kingdoms adopted arms somewhat later than France and England. The single 1140–1200 window follows the owner's decision. [U]
- **The rule of tincture** is enforced and tested: no metal (Or, Argent) on metal, and no colour on colour. Divided fields pair one metal with one colour and carry nothing on top. Orange-brown realm colours are named *tenné* and pink-red ones *murrey*. Both are stains, and the engine treats them as colours. [U] Treating stains as colours is a simplification.
- **Byzantine purple and gold, with crosses.** The cross between four "B"-shaped steels is attested on late Byzantine flags (Palaiologan period, 14th century). It is drawn here as four plain arcs, not letters, and only from 1260. [U] The exact date is uncertain. The double-headed eagle was left out on purpose: its use as a state emblem is debated, and it needs a figure.
- **Tamgha.** Steppe peoples marked property and lineage with tamgha signs: simple strokes, forks, arches and rings. The engine invents new marks from those elements rather than copying a known clan's tamgha. [U] It is uncertain whether Khitan (Liao), Jurchen and Yuan rulers should use tamgha or Chinese-style seals. They are classed by culture group (steppe). Note that the faction data lists the Jurchen as Mongolic.
- **Mon.** Family crests on court carriages and clothing appear in Heian Japan around the 11th–12th centuries. Mon used as war banners came later. [U] A mon is used from 1000 regardless. The motifs avoid the imperial chrysanthemum and the tomoe, because of the tomoe's shrine associations.
- **Islamic roundels.** Geometric star and interlace patterns are a central tradition of Islamic ornament. Banners were often plain dynastic colours. [U] Tughra-style marks are later (Seljuk to Ottoman), and they are writing, so none is drawn. No text appears.
- **South and Southeast Asia, Africa, the Americas and Polynesia.** These realms use banners or standards with motifs drawn from textile and architectural geometry: mud-cloth zigzags, Great Zimbabwe-style chevron bands, tumpal triangles, kawung ovals, Mesoamerican stepped frets, Andean tocapu squares and Polynesian bark-cloth (tapa/ngatu) triangles. Deliberately left out: deities, the dharma wheel, the swastika, Om, temple images, the Andean stepped cross (chakana), Mississippian ritual figures and tiki figures. [U] Three things are uncertain: whether the rayed disc used for some South Asian banners could be read as a solar deity, whether the stepped fret should be confined to Mesoamerica and the American Southwest, and whether historical royal emblems (the Chola tiger, the Pandya fish) should replace the geometry later. These are recorded for owner review.

## Phase 13a portraits

Portraits are drawn in code (manuscript-miniature style, chosen by the owner): flat colours and a fine ink outline on a regional ground. Faces vary per person (shape, eyes, brows, nose, mouth, hair, beard), never by a regional "type"; skin tone, hair colour and eye shape follow broad regional ranges only. Every item below is `estimated` — model knowledge, needs verification. No source was opened. Sacred symbols are left out on purpose: no deity images, no religious emblems on clothing, nothing drawn on turbans or veils beyond plain folds and a jewel.

Traits show gently: a thin scar line for battle-hardened characters (scarred, veteran, hero; sometimes skilled commanders and bold or reckless ones), a paler skin for frail or shaken ones, a flush for those fond of wine, a heavier jaw for the gluttonous, a slight frown for stern, cruel, suspicious or zealous ones, a slight smile for warm ones (generous, merciful, eloquent, content, devoted parents). Nothing is mocking or exaggerated.

Culture-group bases (rank: ruler / heir / noble / general / agent; women have their own headwear in every group):

- **Latin West and Norse–Gaelic.** Rulers wear an open crown of plates before 1200 and a crown with leaf (fleur-de-lis-like) points after; Norse rulers a plain gold band before 1100. [U] The changeover year is a simplification; leaf-pointed crowns appear earlier in France, later elsewhere. Heirs wear circlets; nobles go bare-headed, often with a linen coif from 1200 and a padded hat with a hanging scarf (chaperon) from 1350; generals a nasal helmet and mail (to c. 1220), a mail coif and surcoat (c. 1220–1330), then a pointed helmet with a mail collar. Women wear a veil with a crown, a wimple, or a kerchief. Agents wear a hood. [U] Alternative: the bascinet could be shown from c. 1300.
- **Slavic and Carpathian.** Latin-Christian realms follow the Latin crowns; Orthodox rulers wear a fur-trimmed cap with a kaftan. [U] The fur-trimmed princely cap is better attested in later Rus' than around 1000; alternative: a Byzantine-style crown for Kyiv.
- **Byzantium and the Caucasus.** Greek rulers wear the *stemma* with pendants (*prependoulia*) and the jewelled *loros*; Armenian and Georgian rulers a crown of plates and a mantle. Generals wear a pointed helmet and lamellar. [U] The *loros* was ceremonial; alternative: the *chlamys* for everyday portraits.
- **Arab–Andalusi and Persianate–Turkic.** Rulers and nobles wear a turban (sometimes with a jewel) and a robe or kaftan; Turko-Persian courts more often a fur-trimmed cap and kaftan. Women are shown in a veil, not a face covering. [U] Seljuk and Ghaznavid court headwear varied (caps, *sharbūsh*); the turban is a broad simplification.
- **Steppe.** Fur-trimmed caps and kaftans; women of rank wear the tall *boqta* from 1200, a fur-trimmed hat before. [U] The *boqta* is Mongol-era; it is not used for Khitan or earlier steppe elites.
- **Sahelian, Nile–Horn and Swahili–Southern.** Muslim courts wear turbans and robes (*boubou* in the Sahel); Swahili men a cap (*kofia*); Christian Nubia and Ethiopia a crown of plates and robes; other courts a headband or wrap with draped cloth and beads. [U] Swahili *kofia* are attested later; alternative: a plain wrap before c. 1300. Makurian royal crowns are known from wall paintings at Faras, but their form is drawn generically.
- **South Asia.** Hindu rulers wear a tall jewelled crown (*kirīṭa*-like) with bare shoulders and jewels; Muslim courts a turban and kaftan; women a draped cloth, pearls and earrings. Generals a turban and quilted coat. [U] Crown forms in sculpture are often divine iconography; the drawn form is plain and not modelled on any deity image.
- **East Asia.** Chinese officials wear the *futou* (long side-flaps before 1368, the shorter Ming form after) and round-collared robes; Japanese rulers and nobles the black court cap (*kanmuri*), nobles the soft *eboshi* from 1185, with layered robes; Korean nobles the shorter *futou*-like cap; Tibetan nobles a fur hat and robe. Generals wear lamellar. [U] The Ming cut-off is a simplification; alternative: model Goryeo dress separately.
- **Southeast Asia.** Khmer and Javanese rulers a tiered crown with bare shoulders and jewels; Vietnamese courts follow the Chinese *futou* and round collar; others a headwrap. [U] Đại Việt court dress around 1000 is poorly known.
- **Mesoamerica.** Headbands with a short feather band for rulers, the *tilmatli* (knotted cloak), ear spools and jade. Generals a headband and quilted cotton armour (*ichcahuipilli*). [U] Large feather headdresses and animal-helmet warrior orders are left out as too easily caricatured; alternative: add them later from codex references.
- **Andes.** The *llautu* (braided headband) and tunic (*unku*) with ear spools; women a draped mantle and veil. [U] The *mascapaicha* (Inca royal fringe) is not drawn; alternative for Inca rulers after c. 1438.
- **Americas–Oceania.** Polynesian chiefs a feather cape and beads; Mississippian rulers a fur robe and a shell gorget (plain, without engraved figures); others a headband and draped cloth. [U] Gorget engravings often carry religious imagery, so they are left plain.

## Phase 13a event pictures

Every realm and world event has a picture drawn in code (`packages/ui/src/illustrations/`, mapping in `data/presentation/event_pictures.json`). They are broad, generic simplifications. Every architectural, ship and dress choice below is `estimated` (model knowledge — needs verification). No sacred figures, deities or the Prophet are drawn. Sacred buildings are shown only from outside. Plague, famine and war appear only as quiet towns, empty fields and armies seen at a distance.

- **Latin Europe, Iberia:** Romanesque churches (a nave, a west tower, an apse), gold or red diaper grounds as in 11th–12th-century books. Ships are cogs. Strictly, cogs are a northern 12th–14th-century type [U]; Mediterranean scenes (Venice) use galleys.
- **Scandinavia:** timber stave churches with stacked roofs, and longships with striped square sails and shield rows. The shield rows are a convention that may belong to harbour display rather than sailing [U].
- **Byzantium, Bulgaria, Rus':** cross-in-square churches with a central dome on a drum and banded brick. Rus' domes are gilded. Onion domes are later and are avoided. Dromons are drawn as a generic oared galley with a lateen sail [U].
- **Georgia:** a cross-domed church with a tall cylindrical drum and a conical roof, after the type of the 11th-century cathedrals [U].
- **Islamic West (al-Andalus, Ifriqiya):** horseshoe arches and a square minaret. **Egypt, Iraq, Iran:** cylindrical minarets and blue domes. Glazed-tile blue is more typical of later Iranian buildings [U]. Ships are dhows with lateen sails.
- **Sahel:** mud-brick mosques with buttress towers and projecting palm-wood beams. The best-known examples are later (Djenné, Timbuktu), so this form is an approximation for the 11th century [U].
- **Nubia (Makuria):** a whitewashed mud-brick basilica with a low dome. The cathedral wall paintings are suggested by coloured panels only, with no figures.
- **South Asia:** a Dravidian pyramidal temple tower for the Chola (Thanjavur type), a smaller white temple with a flag for Jain patrons, and a stupa for Buddhist scenes. Indian Ocean ships have square sails [U].
- **East Asia, Korea, Japan, Vietnam:** halls with upturned eaves, pagodas and painted pines. The grounds are plain silk, with gold cloud bands for Japan after later Yamato-e convention [U]. Ships are junks with battened sails, which is accurate for Song China. For Đại Việt and Goryeo the type is uncertain [U].
- **Khmer and Srivijaya:** corncob temple towers and a baray with a temple island, stilt houses, and jong ships with canted rectangular sails [U]. Srivijaya's Buddhist monument is a generic stupa.
- **Mesoamerica:** stepped platforms with a shrine and a stair. Chichén Itzá's sacred cenote is drawn as a round pool, with offerings carried from a distance and nothing thrown in. Toltec warriors appear as a crowd with feather headdresses and spears [U].
- **Andes:** a stone platform with a monolithic gateway, and llama caravans. The gateway is a plain shape, not a copy of the Gate of the Sun carvings.
- **Steppe:** felt tents and horse-tail standards. **Polynesia:** double-hulled voyaging canoes with crab-claw sails under the stars. Rapa Nui is shown without its moai, which are ancestral and sacred.
- **The Schism of 1054:** a Latin church and a Byzantine church across water, with a torn document between them. The torn document is a symbol, not a depiction of the bull.

## Phase 15a ambitions

The realm ambitions in `data/ambitions/realms_*.json` are written from model knowledge (`estimated`, needs verification). Uncertain points:

- **Bulgaria, "The Tsardom Restored".** The Second Bulgarian Tsardom (from 1185) centred on Tarnovo, which is not a settlement of the scenario; the steps use Preslav and Thrace instead. Alternative: add Tarnovo as a settlement later.
- **Denmark, "Boathouses and Ring Forts".** The Trelleborg-type ring fortresses are usually dated c. 980 (Harald Bluetooth), slightly before 1000.
- **Denmark, "The Union of Crowns".** The Kalmar Union (1397) was a personal union under one monarch, not a conquest; the game can only test vassals and places held.
- **Córdoba, "The Great Mosque Enlarged".** The last great extension, under al-Mansur, is usually dated c. 987–988, before the game begins.
- **Rus', "Churches of Kyiv".** The Church of the Tithes was consecrated c. 996, before the game begins.
- **Venice, "The Arsenal".** The Arsenal is traditionally dated from 1104; its early form is poorly known.
- **Buyids, "The Hospital of Baghdad".** The ʿAḍudī hospital was founded c. 982, before the game begins.
- **Fatimids, "Protectors of the Holy Cities".** Mecca and Medina changed allegiance between the Fatimid and Abbasid caliphs several times; the length of Fatimid recognition is uncertain.
- **Zirids, "Across to Sicily".** The Zirid expeditions to Sicily (c. 1036–1040) were short; their aims are uncertain.
- **Makuria, "The Two Kingdoms of Nubia".** Relations between Makuria and Alodia after 1000 are poorly known; some sources suggest a shared royal house. Alternative: treat them as fully separate realms with no claim.
- **Ghana, "The Gold Fields".** How far Ghana ruled the gold fields of Bambuk and Bure, rather than trading with them, is debated.
- **Kanem, "The Red-Brick Palace".** Red-brick royal buildings are associated with Kanem and later Bornu sites (for example Birni Ngazargamu, founded c. 1470s); dates and attributions vary.
- **Tiwanaku, "Valleys East and West".** Whether Tiwanaku ruled, colonised or only traded with the Cuzco valley and San Pedro de Atacama is debated.
- **Tiwanaku, "Through the Dry Years".** The long drought linked with Tiwanaku's decline is usually dated c. 1000–1150; the dating is debated.

## Phase 15a era crises
All five crises (`data/crises/crises.json`) are `estimated` from model knowledge and need verification. Their windows follow the world events they wrap: the Seljuks in Khurasan from the 1030s, the First Crusade (1095–1099), the Mongols from 1206, the Little Ice Age from about 1300 with the Great Famine of 1315–1317, and the Black Death from 1346.
- **Plague losses.** A stricken town loses 15% of its people a year at Normal (Hard 17%, Very hard 20%, Easy 9%) for the plague's three years; this approaches the often-cited third of Europe's people. Estimates for the Black Death range from about 25% to over 50%; the game sits at the lower end, because losses also fall on towns the plague reaches late. Care for the sick (60% of the losses) and quarantine (Ragusa's 30- and 40-day isolation is from 1377, after the first wave) are game abstractions.
- **Crusader States (`latin_jerusalem`) [U].** One realm stands for the Kingdom of Jerusalem, the County of Edessa, the Principality of Antioch and the County of Tripoli. It allows women to rule, because heiresses such as Melisende held the crown of Jerusalem. Alternative: separate counties, or male rule as in most Latin realms.
- **Submission to the Mongols.** Many cities and rulers that submitted kept their lands and paid tribute; many that resisted were destroyed. The game reduces this to tribute and peace, or war.

## Phase 17a: Adam's Bridge (Rama Setu)

`data/map/land_bridges.json` and the world event `rama_setu_breach` are `estimated` from model knowledge and need verification.

- **The walkable causeway [U].** A popular tradition says that people could walk across the chain of shoals between Rameswaram and Mannar until a cyclone broke it in 1480. It is often traced to temple records. Historians and geologists dispute two things: that it was ever walkable in historical times, and the date. The game follows the owner's choice: open on foot until 1480, then sea.
- **Alternatives.** (1) No land crossing at all; the shoals were only ever crossed by boat. (2) A crossing at low tide only, for small parties.
- **Ships.** Before 1480, ships may not sail through the two bridge tiles, so they go round Sri Lanka. After 1480 the strait is open to fleets. In reality the shoals stayed too shallow for large ships long after that.
- **Map.** On the game's map, the crossing is two water tiles: the Pamban channel (mainland to Rameswaram island) and Adam's Bridge (island to Mannar).

## Phase 17b-1: sieges and troop matchups

All values are `estimated` from model knowledge and need verification.

- **Starving a town out.** Most medieval sieges ended by surrender or negotiation, not by storm; hunger and disease were the besieger's main weapons. The game's stores (two years, more with farms and granaries, less for the biggest towns) and surrender after 4 hungry turns are abstractions. Surrender is always on terms: the town is occupied, never sacked, and armies inside march out unharmed.
- **Siege works by wall level.** Ladders for palisades, rams for timber walls, towers for stone, engines (mangonels, trebuchets) for the greatest walls. In reality the choice depended on the ground, the era and the engineers available, not only on the wall.
- **Camels and horses [U].** Horses unused to camels are said to shy from their sight and smell; ancient writers tell it of Cyrus at Sardis. How strong the effect was in medieval battles is uncertain; the game gives it a small morale cost (1 point).
- **Archers on walls.** Height, cover and prepared stocks of missiles made defenders' archery more telling; the bonus grows with the wall (10% for a palisade to 30% for bastions).

## Phase 17b-2: storms, cold and sandstorms

All values are `estimated` from model knowledge and need verification.

- **Storm seasons at sea.** Summer typhoons in the western Pacific and South China Sea; the summer monsoon in the Arabian Sea and Bay of Bengal, when Indian Ocean sailors avoided the open sea; winter gales in the North Atlantic, the North Sea and Baltic; the closed winter sailing season of the Mediterranean (roughly November to March); summer hurricanes in the Caribbean. The game draws each as a box of latitude and longitude, which is coarse.
- **Home climates [U].** Every culture is given one of six home climates (tropical, warm, temperate, cold, desert, steppe) for the cold and sandstorm rules. These are broad simplifications of large and varied regions. Debatable choices:
  - the Andes are `cold` because their heartland is the high plateau, though many Andean peoples lived in warm valleys and on the coast;
  - Persian and Byzantine lands are `warm`, though Anatolia, Armenia and the Iranian plateau have hard winters;
  - Kurdish and Caucasian peoples are `temperate`; mountain peoples are used to snow;
  - Ethiopia is `warm` (highlands), not tropical.
- **Cold and troops from warm lands.** Armies from warm lands did suffer in northern winters, but losses depended far more on supply, clothing and shelter than on origin. The game's rule (up to 10% a turn, none after three winters) is a game abstraction.
- **Sandstorms.** Caravans and armies feared sandstorms, and desert peoples knew how to shelter from them. Real losses to sandstorms alone were usually smaller than to thirst and heat, which the game already counts as summer desert attrition.

## Phase 17b-2: culture flair (N1)

All new units, buildings and traits are `estimated` from model knowledge and need verification. Stats are invented for game balance. Uncertain items are marked [U] with alternatives.

#### N1 culture flair — Europe: notes for HISTORY_NOTES.md

All new units, buildings and traits are `estimated` (traits `invented`), from model knowledge — needs verification. No source was opened. Stats, costs and effects are invented for game balance.

#### English
- Arrayed Longbowmen (from 1300) [U]: commissions of array are attested from the late 13th century; the longbow's battlefield prominence is usually dated to the 1330s (the group's Longbowmen use 1330). Alternative: from 1330.
- Hobelars (from 1290) [U]: usually tied to the Irish and Scottish wars around 1296–1300. Alternative: 1296.
- Anglo-Norman Knights (from 1066).
- Shire court: hundred and shire courts are pre-Conquest and continued after it; the level names are simplifications.
- Wool staple: the staple system dates from the 1310s–1360s (Calais from 1363); building levels have no start year, so it is available from 1000. [U]
- Trait "Lord of the Staple" shares that anachronism for early starts. [U]

#### Frankish
- Francs-archers (from 1448): ordinance of Charles VII, 1448. Many served as crossbowmen too; shown as archers. [U]
- Coustiliers (from 1445): the compagnies d'ordonnance of 1445; the weapon (coustille) is described differently by different writers. [U]
- Routier Company (from 1150) [U]: hired companies (routiers, Brabançons, cotereaux) are prominent from the later 12th century. Alternative: 1170.
- Fair grounds: modelled on the Champagne fairs (12th–13th c.); level names generic.
- Bailliage: royal baillis from Philip II (c. 1190); prévôts earlier. Available from 1000. [U]
- Trait "Keeper of the Oriflamme": the banner of Saint-Denis carried by French kings from the 12th century.

#### German
- Landsknecht Pikemen (from 1486) [U]: Maximilian's landsknechts are usually dated 1486–1487.
- Town Halberdiers (from 1300) [U]: the halberd spreads in the 14th century; alternative 1320.
- Reisige (from 1300) [U]: the term covers mounted retainers broadly in the 14th–15th c.
- Mining works: needs silver, copper or iron in the settlement. Goslar (Rammelsberg) and Freiberg (from 1168) are the models.
- Hanse kontor: the Hanse as a league is a 13th–14th-century development; available from 1000. [U]
- Trait "Prince of the Empire": the closed estate of imperial princes forms from c. 1180. [U]

#### Iberian
- Knights of the Military Orders (from 1158): Calatrava 1158, Santiago 1170, Alcántara c. 1176.
- Concejo Foot Militia and Ballesteros: no start year (town militias and crossbowmen are present throughout).
- Mesta pastures: the Honrado Concejo de la Mesta was chartered in 1273; transhumance is older. [U]
- Encomienda castle: commanderies of the orders, from the late 12th century; available from 1000. [U]
- Trait "Lord of the Three Laws": "ley" in medieval Castilian could mean a religion; the phrase is a game label, not a quotation. Triggers when governing a settlement whose faith differs from the realm's.
- Trait "Almirante of the Sea": the Castilian admiralty dates from the mid-13th century. [U]

#### Italian
- Carroccio Guard (from 1039): the Milanese carroccio is traditionally dated to Archbishop Aribert, 1039. [U]
- Schioppo Hand-Gunners: gated by the hand_cannon technology rather than a year.
- Great Galley (from 1290) [U]: the Venetian galea grossa for trade convoys is usually dated to the 1290s. Capacity 4 (a transport-warship), weaker in combat than the War Galley.
- Arsenal: the Venetian Arsenale is traditionally dated 1104. Coastal only.
- Studium: Bologna is traditionally dated 1088; Padua 1222.
- Trait "Patron of Humanists": humanism is a 14th–15th-century movement; the trait can appear earlier in game. [U]

#### Norse (realm: Denmark)
- Herremænd (from 1150) [U]: armoured mounted service replacing the ship-levy develops under the Valdemars (late 12th–13th c.). Alternative: 1170.
- Kalmar Union Crossbowmen (from 1397): the Kalmar Union, 1397.
- Skeið Longship: a large warship type named in saga and skaldic sources; no start year.
- Kaupang / Kaupstaðr: Old Norse names for a market place and a market town.
- Beacon chain (varða / varde): coastal warning beacons linked to the levy; dating uncertain. Coastal only. [U]
- Trait "Lord of the Sound Toll": the Øresund toll was introduced c. 1429; the trait does not name the Sound in its description so it reads as a general ship toll. [U]
- Trait "Remembered on Rune-Stones": raising rune-stones peaks in the late 10th and 11th centuries and fades after c. 1100. [U]

#### Magyar
- Huszár Light Lancers (from 1440) [U]: early hussars appear in Hungarian service in the first half of the 15th century, possibly of Serbian origin. Alternative: 1458 (Matthias).
- Black Army Pavise Infantry (from 1458): Matthias Corvinus' standing army, 1458–1490.
- Castle Warriors (várjobbágyok, castle folk): the royal county-castle system of the 11th–13th c.; no end year is set.
- Salt chamber (sókamara): royal salt monopoly, attested from the 12th–13th c. [U]
- Hospes settlement: hospites (foreign settlers with privileges, e.g. Saxons in Transylvania, the Szepes towns) from the 12th c. [U]
- Trait "Palatine of the Realm" (nádor) and "Bán of the Southern Marches" (the banates of Macsó, Szörény and others, 13th–15th c.).

#### East Slavic
- Ushkuiniki Axemen (from 1320) [U]: Novgorodian ushkuiniki are most active c. 1320–1400. Recruited at a port.
- Pomeshchik Horse Archers (from 1480) [U]: pomestie grants spread after the annexation of Novgorod (1478); alternative 1485.
- Porok Stone-Thrower Crew: "porok" is the chronicle word for a stone-throwing engine; no start year.
- Detinets / Stone kremlin: timber-and-earth citadels early; stone kremlins later (Novgorod 14th–15th c.). The level-2 wall bonus is a simplification. [U]
- Pogost: the tribute-collecting stations associated with Olga's reforms (10th c.); later parish centres. [U]
- Trait "Reads Birch-Bark Letters": Novgorod's birch-bark documents, 11th–15th c.

#### South Slavic (realm: Bulgaria)
- Pronija Lancers (from 1300) [U]: pronija in Serbia from the late 13th / early 14th c.; Bulgarian equivalents are less well attested. Alternative: Serbian-only flavour.
- Boyar Macemen [U]: flanged maces (buzdovan, šestoper) are widespread in the late medieval Balkans; the unit type is a game simplification.
- Highland Bowmen: generic upland foot archers.
- Mining town: Novo Brdo and Srebrenica, worked by Saxon miners, 13th–15th c. Needs silver, copper or iron.
- Lavra / Metochion: Athonite and Rila-type monasteries with dependent houses.
- Trait "Keeper of the Zakonik": Dušan's law code, 1349 (Serbian); Bulgaria had other law traditions. [U]
- Trait "Hero of the Gusle Songs": gusle epic singing is attested in writing mainly from the 16th c.; its medieval roots are probable but uncertain. [U]

#### N1 culture flair: Byzantium, West Asia, North and North-East Africa: history notes

Notes for `docs/HISTORY_NOTES.md`. Every item below is model knowledge and needs verification. No source was opened. All stats, costs and effects are invented for game balance. Provenance in the data is `estimated` throughout.

#### Greek (Byzantium)

- **Xenōn** (building): hospital-hostels run by churches, monasteries and the court. The Pantokratōr xenōn (1136) is the best-known example. Level 2 is called "Monastic xenōn" because many were attached to monasteries.
- **Kommerkion** (building): the duty on goods in trade, about a tenth of their value, collected by the kommerkiarioi. [U] The rate and how it was collected changed over the period.
- **Tourkopouloi Horse Archers** (`fromYear` 1080): Turks in imperial service, many of them baptised. [U] The term is attested from the Komnenian period on. Its earliest use may be later than 1080; alternatives are 1090 or 1120.
- **Tzangratores Crossbowmen** (`fromYear` 1200): from *tzangra*, the crossbow. [U] Byzantine armies used the crossbow widely only after contact with Latin armies. Alternatives are 1180 or 1260.
- **Archontopouloi** (`fromYear` 1081): the regiment Alexios I raised from the sons of fallen officers. [U] Whether they fought mounted or on foot is unclear. Here they are armoured foot. The alternative is heavy cavalry at stables level 3.
- Traits: **Master of Embassies** (Byzantine diplomacy with gifts, titles and ceremony). **Droungarios of the Fleet** (the commander of the imperial fleet; ships with siphons of liquid fire).

#### Caucasian (Georgia; also Armenia and Vaspurakan)

- **Tower-houses** (building): the stone towers of Svaneti and other highland valleys. [U] Most surviving towers are hard to date: estimates run from the 9th to the 13th century, with some later.
- **Marani** (building): a wine cellar with buried qvevri jars. This practice is ancient and continuous in Georgia, and Armenian winemaking was similar.
- **Qipchaq Horse Archers** (`fromYear` 1118): David IV settled Qipchaq families in Georgia. The figure of about 40,000 families is the traditional one. [U] The exact year is given as 1118 to 1120.
- **Alan Lancers**: Alans from the north Caucasus, allied with the Georgian royal house and related to it by marriage; David Soslan, Tamar's consort, was an Alan. [U] Their equipment as lancers is assumed.
- **Mtieli Mountain Spearmen**: from *mtieli*, "mountaineer" (plural *mtielni*). This is a generic highland levy, and its equipment is assumed. [U]
- Traits: **Pilgrim to the Holy Places** (Georgian and Armenian monasteries in Jerusalem, at Iviron on Mount Athos and at Sinai). **Warden of the Mountain Gates** (defence of passes such as Darial).

#### Arab (Fatimids; also Hamdanids, Oman and others)

- **Dār al-Ṭirāz** (building): state workshops weaving inscribed cloth. They are well known in Fatimid Egypt.
- **Barīd relay station** (building): the state post. [U] The barīd was strongest under the Abbasids and was restored by the Mamluks after 1260. How well it worked under the Fatimids is uncertain. The alternative is to tie the building to a later date by a technology.
- **Ḥujariyya Cavalry**: the Fatimid palace regiment of young men bought as slaves and trained in barrack chambers (*ḥujar*). The description is kept factual. [U] Whether they fought mainly as cavalry is assumed.
- **Ḥarrāqa Fire Galley**: a ship that threw naphtha, used on the Nile and at sea.
- **Armenian Archers** (`fromYear` 1074): Badr al-Jamālī arrived with Armenian troops in 1074. [U] That they were mainly foot archers is assumed.
- Traits: **Keeper of the Ḥisba** (the muḥtasib, or market inspector). **Amīr al-Ḥajj** (the leader of the pilgrim caravan).

#### Andalusi (Córdoba)

- **Paper workshop** (building): paper from Shāṭiba (Xàtiva) is attested by the 12th century. [U] Paper making in al-Andalus may have begun in the 10th or 11th century.
- **Dār al-Ṣināʿa** (coastal building): the naval arsenals at Almería, Tortosa, Seville and elsewhere.
- **Nasrid Javelin Horse** (`fromYear` 1238): the light horse of Nasrid Granada, the origin of the Castilian *jinete* style.
- **Baḥriyyūn Marines**: sailors from the Andalusi coasts, such as those of Pechina and Almería. The name is a generic term ("seafarers"). [U]
- **ʿArrāda Crew**: a light stone-thrower, smaller than the manjanīq.
- Traits: **Maker of Astrolabes** (the astronomers of Córdoba and Toledo, such as al-Zarqālī). **Tolerant Governor** (the protection owed to Jewish and Christian subjects, the *dhimma*).

#### Berber (Zirids; also Almoravids and others)

- **Ribāṭ** (building): fortified lodges for devout volunteers, such as those at Monastir and Sousse.
- **Dār al-Sikka** (building): the mint. Almoravid gold dinars, struck from Saharan gold, circulated widely.
- **Lamṭ-Shield Spearmen**: the lamṭ shield, made of antelope hide, was famed in the Sahara. Almoravid armies fought in close formations. [U] Lamṭ shields were valued over a wide area; how far all the ranks carried them is uncertain.
- **Kutāma Horsemen**: the Kutāma Berbers, the core of the early Fatimid army.
- **Ghuzz Horse Archers** (`fromYear` 1180): Turkish (Ghuzz) soldiers in Almohad service. [U] They are often linked to Ayyubid troops in the Maghrib after about 1172. Alternatives are 1170 or 1190.
- Traits: **Master of the Caravan Roads** (the trans-Saharan routes). **Master of the War Drums** (drums of the Almoravid army, as at al-Zallāqa in 1086).

#### Persian (Buyids; also Ziyarids and Shirvanshahs)

- **Raṣadkhāna** (building): Sharaf al-Dawla's observatory in Baghdad (about 988) and the Marāgha observatory (1259).
- **Bāzār** (building): the roofed market street with its domed crossing (*chahārsū*).
- **Tīrandāz Archers**: *tīrandāz* means "archer" in Persian. This is a generic unit.
- **Naqqābūn Sappers**: mining under walls was standard siege practice.
- **Dihqān Horsemen**: [U] the dihqāns' military role had declined by 1000. An alternative is to rename the unit "Daylamī-led horse" or to limit it to frontier provinces.
- Traits: **Host of the New Year Court** (Nowruz celebrated at the Buyid courts). **Master of Chawgān** (polo).

#### Nubian (Makuria; also Alodia)

- **Old Nubian scriptorium** (building): texts in Greek, Coptic and Old Nubian, as found at Qaṣr Ibrīm.
- **Pottery workshops** (building): Christian Nubian painted pottery, such as that of Faras.
- **Royal Bowmen of Dongola**: Nubia's fame for archery is long-standing. [U] An elite royal archer corps is assumed.
- **Nubian Sword-and-Shield Men**: [U] the equipment is generic and assumed.
- **Nubian Camel Lancers**: [U] it is uncertain whether Nubians fought from camels with lances. The alternative is to drop this unit, or to change it to horse lancers at stables level 3.
- Traits: **Learned in Three Tongues** (Greek, Coptic and Old Nubian). **Warden of the River Frontier** (the cataracts).
- The fortified "castle-houses" of late Makuria (12th to 15th century) were considered for the building but left out, because buildings cannot be tied to a date.

#### Turko-Persian (Ghaznavids and Karakhanids; also Seljuks, Ottomans, Timurids and the Ilkhanate)

- The data has no way to restrict a unit to one realm (units have no `requiresFaction`). The only route would be to recruit from a realm-only building, and such a building is a once-per-realm landmark. So all new content is given to the culture as a whole, and it fits all six realms of the culture.
- **Madrasa** (building): Seljuk patronage spread madrasas from the 1060s. Earlier ones already existed in Khurāsān and Transoxiana.
- **Maydān** (building): the open square used for polo, parades and markets. Ghazni had one, and so did Seljuk Isfahan.
- **Jāndār Mace Guard**: the *jāndār* guards of Seljuk and Ghaznavid rulers. [U] That they carried maces is assumed.
- **Charkh-andāz Crossbowmen** (`fromYear` 1150): [U] when the *charkh* (a heavy crossbow) was adopted in the eastern Islamic lands is uncertain. Alternatives are 1100 or 1200.
- **Ghāzī Volunteers**: frontier volunteers of Khurāsān and Transoxiana.
- Traits: **Atabeg** (a guardian and tutor of a prince; a Seljuk institution from the 1090s). **Master of the Feigned Flight** (a steppe tactic).

#### N1 culture flair: East, South-East and South Asia and the steppe — history notes

To be merged into `docs/HISTORY_NOTES.md`. All content in `data/units/flair_asia.json`,
`data/buildings/flair_asia.json` and `data/traits/flair_asia.json` is `estimated` from model
knowledge and needs verification. No source was opened; none is cited. Stats, costs and effects
are invented for game balance. Traits are original to this game.

#### Shared culture: dravidian (Chola and Chalukyas)

Units have no per-realm restriction in the schema (only buildings have `requiresFaction`, and
that makes a building a once-per-realm landmark). So the shared culture gets the standard target,
and the content is split in theme so each realm has something of its own:

- Tamil country (Chola): Villigaḷ archers, Kudiraiccēvagar horse, temple treasury, Tēvāram singer.
- Deccan (Chalukyas): Sāmanta light horse, ghaṭikā college; the horse-import trait fits both.

Alternative [U]: a per-realm unit restriction (`requiresFaction` on units) would allow truly
separate rosters; that needs a schema and eligibility change.

#### Uncertain choices [U]

#### Chinese (Song)
- [U] Archery-society militia: the gōngjiàn shè of the Hebei frontier as an organised militia in
  the 11th century. Alternative: treat them as a generic frontier militia.
- [U] Fire-bomb trebuchet crew: when gunpowder bombs of each kind (paper, pottery, iron-cased)
  came into regular siege use. Gated by the `gunpowder_bombs` technology, not a year.
- [U] Huìmín pharmacy: state pharmacies date from the 1070s; the name Huìmín jú came later.
  Alternative name: the Imperial Pharmacy (Tàiyī jú shúyào suǒ).
- Maritime trade office: shìbó sī superintendencies at Guangzhou, Mingzhou, Quanzhou and others.

#### Japanese
- [U] Ashigaru foot spearmen from 1460: ashigaru existed earlier; their mass use is dated to the
  Ōnin War (1467–1477). Alternative: 1330s (Nanbokuchō wars).
- [U] Sea-lord war boats from 1350: kaizoku-shū as organised naval lords (the Murakami best known).
  Alternative: 1300.
- [U] Land steward trait: jitō and shugo date from 1185; the trait has no year gate, so an
  11th-century character may gain it. Alternative label: provincial governor's deputy (mokudai).
- Swordsmiths' workshop: Bizen and Yamashiro schools; sword exports to Ming in the 15th century.

#### Korean (Goryeo)
- [U] Guards of the Two Armies: structure of the Two Armies and Six Divisions (igun yugwi).
- [U] Hwatong handgunners from 1377: date of the Office of Gunpowder Weapons (Hwatong Dogam) and how
  widely hand weapons were issued. Alternative: requires `hand_cannon`.
- [U] Spiked war ship (gwaseon): design and the evidence for blades on the hull are thin.
- Post stations (yeok); mountain fortresses (sanseong); Jungbang council after 1170; Seon revival
  around 1200.

#### Mongolic (Liao)
- [U] Outrider scouts (lánzǐ jūn) as a distinct body.
- [U] Barded lancers: how common horse armour was in Liao armies.
- [U] Southern prefecture crossbowmen: crossbow troops among Liao southern-circuit levies.
- Herding offices (qúnmù); seasonal camps (nàbō); Khitan large and small scripts (920s);
  gyrfalcon hunting at the spring camps.

#### Mainland South-East Asia (Khmer)
- [U] Elephant ballista crew and wheeled ballista crew from 1180: the Bayon reliefs are the main
  evidence and may show idealised weapons.
- [U] Lake war boats: the naval battle of 1177 on the Great Lake is the main example.
- Hospitals (ārogyaśālā) and rest houses with fire (vahnigṛha) of Jayavarman VII; the counts in
  the inscriptions are not used in game.

#### Malay and Javanese (Srivijaya)
- [U] Cetbang war jong: date and origin of the cetbang (gated by the `cannon` technology).
- [U] Subak terraces: Bali; the earliest inscriptional mention is dated here to the 11th century.
- [U] Pepper gardens: the growth of the export trade is dated to the 13th century onward.
- Wayang patron trait: wayang is mentioned in Old Javanese texts from the 9th–11th centuries [U].
- The culture has no horses, so no cavalry was added.

#### Vietic (Đại Cồ Việt)
- [U] Thần cơ handgunners from 1390: date and form of the thần cơ guns (also needs `hand_cannon`).
- [U] Thiên tử quân guard: the brow marking is reported for the Lý guard.
- [U] Military farm colonies (đồn điền): best known under the Lê in the 15th century; earlier use
  is likely.
- Trúc Lâm school founded by Trần Nhân Tông (1299); river fleets on the Bạch Đằng (1288).

#### North Indian (Pāla)
- [U] Pāik foot spearmen: the term is best attested later; its use for this era is assumed.
- [U] Nau-bala river boats: size and use of Pāla river fleets.
- Pādarakṣa elephant guards; weavers of Bengal; ghāṭs on the Ganges; nītiśāstra.

#### Dravidian (Chola and Chalukyas)
- [U] Villigaḷ archers and Kudiraiccēvagar horse as named Cōḻa regiments.
- [U] Horse imports by sea are better attested in the 13th century than in 1000.
- Temple treasuries lending to village assemblies; ghaṭikā colleges of the Western Cāḷukya Deccan.

#### N1 culture flair — West Africa and the Americas: history notes

Notes for `docs/HISTORY_NOTES.md`. Everything below is model knowledge — needs verification. No source was opened for this batch; all provenance is `estimated`, and every stat and effect is invented for game balance.

#### General

- **Military organisation is thinly evidenced** for Kanem (before Bornu), the Toltec state at Tollan (Tula) and Tiwanaku. Most named ranks and terms below are known from later periods (Mali for the Mande, Bornu after 1400 for Kanem, Aztec-period sources for central Mexico, Inka-period and colonial sources for the Andes). They are used here as reasonable stand-ins, marked [U].
- **Andes:** the `andes` culture has no regional sub-culture, so everything added for it is shared by Tiwanaku, Chimor, Sicán and Muisca. Content leans to the highlands (Tiwanaku). Alternative: split off an `altiplano` regional culture for Tiwanaku later.
- **No horses in the Americas before 1492.** No mounted units were added there. Llamas appear only as pack animals: the llama caravan pastures building and the existing realm trait.

#### Mande (Ghana)

- **Donso hunters** [U]: *donso* (pl. *donsow*) is the Mande word for hunter. Hunters' associations are well attested in later centuries, but their organisation before 1500 is uncertain. Alternative: plain "Mande bowmen".
- **Farin's horsemen** [U]: *farin* / *farba* is a Mali-period title for a provincial commander. Its use in Ghana-era Wagadu is unknown. Alternative: "Wagadu noble horse".
- **Court sword-bearers:** based on the eleventh-century Arabic description of the Ghana court, with pages bearing shields and gold-mounted swords. That description was recalled from memory: the source was not opened, so it must be verified before being cited.
- **Smiths' forges (numu):** the *numu* are the Mande smiths, a hereditary occupational group. [U] Their social standing varied by period and place; the game treats them only as producers of tools and arms.
- **Kafu council house** [U]: *kafu* is a Mande territorial district under a *kafutigi*. The term is best known from Mali and later. Alternative: "village elders' hall".
- **Traits:** *Initiate of the Hunters* [U] (donso, see above); *Kafutigi* [U] (as above).

#### Central Sudanic (Kanem)

- **Evidence is thin.** Kanem's army before the Bornu period is known mainly from a few Arabic geographers and later Bornu chronicles. The make-up of its infantry is not documented.
- **Kanembu spearmen** [U]: assumed spear-and-hide-shield infantry.
- **Kanembu javelin horsemen** [U]: light cavalry with javelins, assumed for the Lake Chad region.
- **Birni gate archers:** a game coinage. *Birni* is the Kanuri word for a walled town.
- **Salt-caravan station:** the salt of Bilma and Kawar and the road north to the Fezzan are well known in outline. Their volume before 1500 is uncertain.
- **Royal horse pastures:** Kanem imported horses from North Africa and bred its own. The details of royal studs are assumed.
- **Galadima** [U]: a Kanuri title for the governor of the western provinces, best known from Bornu after 1400. Alternative: "Kaigama" (a commander's title), also attested later.
- **Patron of Scholars:** Kanem's rulers were Muslim from the late eleventh century. A hostel for students from Kanem in Cairo is recalled from memory for the thirteenth century [U], and the trait text deliberately avoids naming it.

#### Maya (Chichen Itzá)

- **Coastal canoe warriors:** large trading canoes around Yucatán are well known. Their use for raids is an assumption.
- **Canul obsidian-club warriors** [U]: colonial-era Yucatec accounts remember the Ah Canul as fighters from the Gulf coast hired by Mayapán. Their origin, arms and dates are uncertain; `fromYear` 1220 marks the Mayapán period. Alternative: drop the name and call them "Gulf-coast hired warriors".
- **Itzá dart-and-shield warriors:** based on the warrior figures carved on Chichen Itzá's colonnades (spear-thrower, darts, round shield). Their military organisation is unknown.
- **Popol naj** [U]: the "mat house", a council house. The spelling varies (*popol na*, *popol naj*).
- **Salt beds:** salt from the northern Yucatán coast was a major trade good. The building is coastal-only, and Chichen's ports (Isla Cerritos, Champotón) can build it.
- **Batab:** a Yucatec title for the lord of a town, recorded in early colonial sources.
- **P'olom** [U]: *p'olom* / *ppolom* means a travelling merchant in Yucatec.

#### Central Mexican (Toltec)

- **Ichcahuipilli spearmen:** *ichcahuipilli* is the Nahuatl word for quilted cotton armour, known mainly from Aztec-period sources. [U] Its use in Toltec times is assumed.
- **Chichimeca bowmen** [U]: *Chichimeca* was a broad Nahuatl name for many northern peoples. It was sometimes used dismissively, but many ruling houses (including those claiming Toltec descent) proudly claimed Chichimeca ancestry. The game uses it in that second, respectful sense. Alternative: "Northern bowmen".
- **Tequihuahqueh veterans** [U]: *tequihuah* (pl. *tequihuahqueh*) is a Nahuatl rank for warriors who had taken several captives, known from Aztec-period sources. The spelling and its use before the 1400s are uncertain.
- **Chinampa fields** [U]: chinampas in the Basin of Mexico. How far they extended before the 1300s is debated, and Tollan itself lay outside the lake basin. The id contains "dyke" only so that the 3D map gives it the water form.
- **Telpochcalli** [U]: the "house of youth" where a ward's young men trained for labour and war, known from Aztec-period sources.
- **Tlacochcalcatl** [U]: a Nahuatl military title ("he of the house of darts"), known from the Aztec period.
- **Calpolli elder:** the *calpolli* was a ward or kin district of a Nahua town.

#### Andes (Tiwanaku, also Chimor, Sicán, Muisca)

- **Evidence for Tiwanaku's military is very thin.** Archaeologists debate whether Tiwanaku expanded by force, by trade and religion, or by colonies. All three units are reasonable guesses, not reconstructions.
- **Bronze-axe warriors** [U]: tin and arsenical bronze were worked in the south-central Andes, but their military use is assumed.
- **Long spear companies** [U]: long spears are recorded for later Andean armies.
- **Pukara slingers:** *pukara* (Aymara/Quechua) means a hilltop fort. Hillforts multiplied in the highlands after Tiwanaku's decline (about 1100 onward).
- **Llama caravan pastures:** llama caravans linked the altiplano with the valleys and the Pacific coast (for example Moquegua and San Pedro de Atacama). This is well established in outline.
- **Qullqa storehouses** [U]: *qullqa* (also *qollqa*, *colca*) is Quechua. Storehouse rows are best known from the Inka period, with earlier storage at highland centres. An Aymara term may suit Tiwanaku better and needs research.
- **Mallku:** an Aymara title for a lord over several *ayllus* (kin communities).
- **Defender of the Pukara:** see pukara above.

## Phase 17c-1: the Yellow River's changing course (J1)

**Sources opened for this phase:**
- *Song shi* 91 (河渠一), Wikisource;
- *Yuan shi* 66, Wikisource (Siku Quanshu text);
- *Ming shi* 83, Wikisource;
- Wikipedia: "Changes in the course of the Yellow River", 黄河改道 (Chinese), and the short articles on the 1048, 1194, 1344, 1391 and 1494 floods.

Not opened: Ling Zhang's work on the 1048–1128 floods (the link redirected), and Britannica (refused).

**What the game does.** The river below Zhengzhou is no longer drawn from the modern map, which shows the course of 1855. It runs on one of eight courses (`data/map/river_courses.json`), and dated world events switch between them.

All line points (the places the river passes, about 1° accuracy) are **model knowledge — needs verification**. The events are attested in the sources above unless marked [U].

| From | Course | Event | Notes |
|---|---|---|---|
| (1000) | Eastern Han course: Puyang, Liaocheng, Yucheng, to the sea near Lijin | — | [U] The 1034 Henglong breach split the river north of this line for 1034–1048. Not modelled. |
| 1048 | Northern Flow: Daming, Enzhou, Jizhou, Qianning, to the sea near Tianjin | Shanghu breach (*Song shi* 91: the gap was 557 paces wide) | The "over a million dead" in English Wikipedia is weakly sourced, so no figure is used. [U] The Eastern Flow (1060–1099, a second branch to the sea near Wudi) is left out: the game has one course at a time. |
| 1128 | Southern course past Juye and Jinxiang into the Si and the Huai | Du Chong breaks the dikes at Huazhou (not Huayuankou, which is the 1938 breach) | [U] The line below Jinxiang, past Xuzhou to Huai'an, is model knowledge. Part of the flow stayed in the north until about 1194: in 1168, six parts went to the new channel and four to the old. |
| 1194 | Past Caozhou to Xuzhou and the Huai | Yangwu breach | [U] Historians disagree: the traditional count (Hu Wei) makes 1194 a "great shift", while modern work dates the southern course from 1128. The game keeps both, as two steps. |
| 1344 | North into the Huitong canal, then (in the game) to the sea by the Ji river near Lijin | Baimao breach (*Yuan shi* 66) | [U] Where the river reached the sea in 1344–1351 is unclear in the sources read. Chinese Wikipedia says the main current entered the Grand Canal and then turned south to the Huai. The game's line is a stand-in. |
| 1351 | Back past Lankao, Cao and Dangshan to Xuzhou and the Huai | Jia Lu's works (150,000 labourers and 20,000 soldiers, *Yuan shi* 66) | No flood: breaches were closed. |
| 1391 | South past Chenzhou and Yingshang into the Huai at Shouzhou | Heiyangshan breach in Yuanwu (*Ming shi* 83) | |
| 1495 | Past Guide (Shangqiu), Xuzhou and Suqian into the Huai | Liu Daxia closes the Zhangqiu and Huanglinggang breaches; the works ended in the first month of 1495 (*Ming shi* 83) | No flood. [U] The Taihang dike is often credited to him but is not named in *Ming shi* 83. The river kept this course until 1855. |

**Left out on purpose:**
- the Eastern Flow (1060–1099) as a second branch;
- the Mongol breach of the Cunjin dike in 1234 (the river went into the Guo and the Huai);
- the breaches of 1286–1298;
- the 1489 breaches that sent water north to Zhangqiu.

Each could become its own course if wanted.

**Human cost.** The sources give no reliable death toll per town. A flooded town loses 15% of its people (`rivers.floodDeathsBp`, estimated), and its order and growth suffer for 5 years.

## Phase 17c-2: Tuʻi Tonga

Owner request J4: the Tuʻi Tonga (faction `tonga`) becomes a playable realm, in a new title-screen world region, **Oceania**.

**Sources opened for this phase** (English Wikipedia, read through a summarising fetch; used to check names and the order of the king list, nothing is marked `documented`):
- https://en.wikipedia.org/wiki/Tuʻi_Tonga (the Laufilitonga king list; ʻAhoʻeitu "around 900 AD"; Momo, 10th, court at Heketā, start of the "maritime empire"; Tuʻitātui, 11th, "around 1100 AD"; Talatama, 12th, moved the residence to Lapaha; Talakaifaiki, 15th, "around 1250", lost Samoa; Kauʻulufonua I, 24th, "around 1470")
- https://en.wikipedia.org/wiki/Haʻamonga_ʻa_Maui (built by Tuʻitātui; "13th century" and "around 1200 AD" both given; gateway to Heketā at Niutōua)
- https://en.wikipedia.org/wiki/Tongan_Empire (expansion "around 950 CE"; height "1200–1500"; kalia double canoes "could carry up to 100 men"; ʻinasi first-fruits ceremony at Muʻa, seen by Cook in 1777; Takalaua killed 1535)

Everything else is model knowledge — needs verification. All new data is `estimated` (traits `invented`).

**What was added.**
- Faction `tonga` is now `playable` and listed in `world_1000` (three towns: Tongatapu, Haʻapai, Vavaʻu). Starting treasury unchanged (1100).
- Realm traits: *Descendant of Tangaloa / Sacred Lord of Tonga* (`tt_sacred_descent`), *Receiver of the ʻInasi / Lord of the First Fruits* (`tt_inasi_keeper`), *Maker of Marriages / Weaver of Island Ties* (`tt_island_marriages`).
- Landmark: **Haʻamonga ʻa Maui** (`landmark_tonga`), the coral-limestone trilithon at Niutōua.
- Realm events: *A great double canoe* (`tonga_kalia`), *The first fruits* (`tonga_inasi`), with Polynesian pictures.
- Realm card (region `oceania`), four ambitions (*The Gateway at Heketā*, *The Fleet of Kalia*, *Lord of the Islands*, *The Court at Lapaha*).
- Ruling family in 1000: ʻAfulunga (ruler), his heir Momo, and Momo's wife Nua.
- Culture flair for the Polynesian culture, as the other cultures of playable realms got in Phase 17b-2: *Canoe sheds* and *Bark-cloth workshops*; the traits *Orator* (matāpule, tulāfale) and *Patron of Craftsmen* (tufunga); the units *Sling warriors*, *Canoe-borne warriors* and *Chiefly club bearers*. These are open to every Polynesian realm (also Viti and Tuʻi Manuʻa).
- Music: Oceania reuses the Americas palette for now.

**[U] items and alternatives.**
- [U] **Who rules in 1000.** The Tuʻi Tonga list has no firm dates before the 15th century. With ʻAhoʻeitu around 900–950 and Tuʻitātui around 1100, the 9th (ʻAfulunga) or 10th (Momo) fits 1000. The game takes ʻAfulunga as ruler and Momo as heir; a father–son link is assumed. Alternative: Momo as ruler in 1000, with Tuʻitātui as heir.
- [U] **Nua**, Momo's wife and mother of Tuʻitātui, is said in tradition to be a daughter of the chief Loʻau. Model knowledge.
- [U] **Date of the Haʻamonga ʻa Maui:** c. 1100 (king-list reckoning) or c. 1200 / 13th century (the monument's own article). Either way it is after 1000, so it is something the player builds, not a starting building.
- [U] **The "maritime empire".** Usually placed c. 1200–1500. Scholars disagree whether Tongan power over Samoa, ʻUvea, Futuna and Niue was rule, tribute, or ties of marriage and exchange. The ambition *Lord of the Islands* lets the player do any of these. Tongan settlement and forts on ʻUvea date to the 15th century.
- [U] **The Tuʻi Haʻatakalaua split.** It is dated around 1470 in the king-list article and after Takalaua's killing in 1535 in the empire article. The game does not model it.
- [U] **The ʻinasi.** It is described only from the 18th century; its age is unknown.
- [U] **Slings.** Slings are recorded in Tonga and Samoa, but how much they were used around 1000 is unknown.
- **Words.** Endonyms carry the ʻokina (U+02BB) and macrons: Tuʻi Tonga, Haʻapai, Vavaʻu, ʻUvea, Niutōua, Heketā, matāpule, tulāfale. The realm is called a sacred chiefdom or realm, never a "tribe".

## Phase 17c-2: the routes to the Americas (J4)
All points below are model knowledge — needs verification; nothing here is `documented`.

- **The open Atlantic is closed until Ocean navigation.** No realm between 1000 and the late 15th century is known to have crossed the open Atlantic and returned, except along the Norse chain of short legs (Norway, Faroes, Iceland, Greenland, Labrador, Newfoundland; L'Anse aux Meadows about 1000). The game draws the closed water as a box (60° S–72° N, 75° W–12° W); only its open water, more than 400 km from land, is closed, so the Norse legs stay open. `[U]` The box edges are a game choice.
- **Ocean navigation from 1350 for the Latin West** (owner's decision, never before 1300). Iberian and Genoese voyages reached the Canaries in the 1330s–1340s, and the Azores appear on 14th-century charts; Portuguese voyages into the open Atlantic grew in the 15th century. `[U]` Alternative: 1420 (Madeira and the Azores settled), the earlier game value.
- **Atlantic contact needs a real crossing**: a fleet of a realm holding Ocean navigation sailing open water west of 35° W. Computer realms with the technology and an Atlantic port may make their own crossing from 1450 (the earlier rule). The Norse route never counts. `[U]` 35° W is a game choice (roughly mid-ocean, west of the Azores).
- **The open Pacific is for Polynesian navigators only.** Polynesians settled East Polynesia, Rapa Nui (about 1150–1200) and Aotearoa (about 1250–1300) in these centuries; the sweet potato suggests contact with South America before 1500 (`[U]` debated). No Asian crossing of the Pacific is attested before 1500. The box covers 150° E eastward to 75° W, from 60° S to 62° N, leaving the Asian seas and the Bering Strait open. `[U]` Box edges are a game choice.
- **The Bering route** (Chukotka to Alaska) is coastal water and open to all; peoples crossed the strait throughout the period (`[U]` scale of contact).
- **Cold at sea:** troops from warm lands aboard ships north of 55° N (or south of 55° S) in a cold winter suffer like troops in the snow. `[U]` The latitude is a game choice.

## Phase 17c-3: starting maps of the known world (J3)
All points below are model knowledge — needs verification; nothing here is `documented`. The data is `data/knowledge/known_1000.json`; every row there is `estimated` and `[U]`.

- **What a realm knows in 1000** is the land its people knew from trade, pilgrimage, embassies and war, drawn as 32 broad areas (latitude and longitude boxes) given to each culture group, plus a few rows for single cultures (the Norse know Vínland; Arab geographers knew Ghana). On top of that: every region within 500 km of the realm's own towns, the near ends of its trade routes, and the great pilgrimage towns of its faith. `[U]` The boxes are coarse; a real map of 1000 was full of hearsay, and the game turns hearsay into "known" or "not known".
- **The Old World and the Americas do not know each other**, except the Norse, who had reached Vínland about 1000 (the Vínland sagas; L'Anse aux Meadows). Polynesian navigators know Western and Eastern Polynesia but not the Americas, although they likely reached South America before 1500 (the sweet potato, `[U]` debated).
- **Latin Christendom** knows Europe, the Mediterranean shores, Byzantium and the road to Jerusalem; not India or China, which it knew only by name and legend. `[U]` Alternative: give it a thin knowledge of India through the Islamic world.
- **The Islamic world** knows the most: from al-Andalus to India, the Sahara routes, the Swahili coast and the sea route to Southeast Asia (al-Masʿudi and Ibn Hawqal wrote in the 10th century). Arab-culture realms also know the West African Sahel (al-Bakri wrote of Ghana in 1068; earlier writers knew it). `[U]` China is left out, though Arab merchants reached Guangzhou in earlier centuries.
- **East Asia** knows China, Korea and Japan, Tibet, the steppe, the southern seas and, through Buddhist pilgrims and the Silk Roads, India and Central Asia.
- **Pilgrimage:** Latin Christians know Rome, Jerusalem and Santiago; Orthodox Christians Constantinople and Jerusalem; Muslims Mecca and Medina (Shiʿa also the shrines near Kufa); Jews Jerusalem and Baghdad; Hindus Varanasi, Puri, Somnath and Mathura; Buddhists Nalanda, Anuradhapura and Lhasa. `[U]` Lhasa as a Buddhist pilgrimage town in 1000 is early (the Jokhang is 7th century, the great pilgrimages later).
- **Knowledge only grows**: by sight (towns, armies, fleets, agents), and when two realms trade maps (both learn all the other knows).
- **Atlantic contact teaches both sides** (with starting maps): the realm that makes contact learns the Caribbean (where the first late-15th-century voyages landed), and the realms of the Caribbean and Mesoamerica learn of the port the strangers sailed from. `[U]` Mesoamerica hearing of the strangers at once is a game simplification; news spread over years.

## Phase 17d: the Thames estuary
Model knowledge — needs verification. The data is `data/map/river_mouths.json` (`estimated`, `[U]`).

- **The Thames reaches the sea.** The Natural Earth river line ends near Gravesend (about 0.42° E), where the river widens into its estuary. On the baked map (squares a quarter of a degree wide) the Essex and north Kent shores of the estuary are land, so the river stopped two squares short of open water. The added stretch runs east along 51.5° N to 1.0° E, past Southend and Sheppey to the North Sea off Foulness. `[U]` Alternative: open the estuary as sea squares instead; not done, because it would take land from the Essex and Kent shores.

## Design review, batch 4: Great Cities by region and regional decisions (14 December 2026)
Model knowledge — needs verification; nothing here is `documented`. Every item is `estimated` and `[U]`.

- **Great Cities of 1000** (`GREAT_CITIES` in `packages/sim/src/victory.ts`): 59 cities across the inhabited world, chosen as large, rich or sacred centres around 1000 — royal and imperial capitals (Constantinople, Baghdad, Cairo, Kaifeng, Heian-kyō, Yaśodharapura, Thanjavur), great trading towns (Venice, Palermo, Kilwa, Quanzhou, Guangzhou, Aden, Jenne-jeno, Gao) and ceremonial centres (Tollan, Chichén Itzá, Cahokia, Chaco, Tiwanaku, Taputapuatea). Each realm is set the 8 nearest its capital. Alternatives: rank by estimated population (sources disagree widely for this period), or let each region's list be hand-picked; the nearest-8 rule was chosen because it treats every realm alike.
- **Regional decisions** (`region_*` in `data/events/realm_events.json`), one per culture group: chartered fairs in Latin Europe; law assemblies in the Norse and Gaelic world; the fur trade of the forest zone; monastic land grants in Byzantium and Georgia; irrigation with water-wheels in al-Andalus and North Africa; caravanserais in Iran and Central Asia; pasture rights on the steppe; the salt-for-gold exchange of the Sahel; river channels in Nubia and the highlands; monsoon sailing seasons on the Swahili coast; merchant-guild temple endowments in South India; state granaries in China and its neighbours; reservoirs in mainland Southeast Asia; plaza markets in Mesoamerica; terraces in the Andes; long-distance voyaging in Polynesia. All event text is original; the situations are typical of each region over the whole period, not dated events.

## Starting maps checked again (owner bug report, 22 December 2026)
Model knowledge — needs verification; nothing here is `documented`. Every row of `data/knowledge/known_1000.json` stays `estimated` and `[U]`.

- **Remote islands are no longer known all at once.** The map puts every small island without a town (New Zealand, the Azores, Hawaiʻi, the Arctic islands…) in one "Remote islands" region. A realm that knew one of them knew them all: at the start, 18 realms knew New Zealand and the Azores, and 21 knew Tahiti. Land without a town (remote islands, ice, deserts) is now known square by square (2°), like the sea. Afterwards no realm knows New Zealand or the Azores, and only the three Polynesian realms know Tahiti.
- **The Canaries** were inside the boxes for the Maghreb and the Sahara, so Latin Europe and West Africa knew them. The boxes now stop at 12° W. The realms that know Morocco's Atlantic coast (the Arab and Berber realms, the Sahel) still see the islands just offshore. Alternatives: no one knows them (they were half-legendary until the 14th century), or only al-Andalus and the Maghreb know them.
- **Madagascar and the Comoros** were inside "the Swahili coast", so Nubia, Ethiopia, every Indian kingdom and every Arab realm knew them. They are now a separate area known only to the Swahili coast and the southern Bantu (Kilwa, Mogadishu, Mapungubwe). Alternative: also Southeast Asia, for the Austronesian settlers of Madagascar (whose ties had probably faded by 1000).
- **The Antilles:** the Maya and the peoples of central Mexico no longer know Cuba, Hispaniola and the Lesser Antilles. Their canoe trade ran along the mainland coast, and contact with the islands is doubtful.
- **The Rus and eastern Europe** are known to the Turkic steppe peoples (Pechenegs, Oghuz, Kimeks, Volga Bulgars, and the Tarim Turks with them), no longer to the Khitan (Liao) and Jurchen of Manchuria.

## Phase 18b: religious offices, holy sites and orders (26 December 2026)
The data (`data/authorities`, `data/faith`) is `estimated`; most of it is model knowledge — needs verification. A few points were checked against pages that were opened (Fordham's lists of patriarchs, Wikipedia); that is not strong enough for `documented`.

- **Patriarch of Constantinople.** Fordham's list (https://sourcebooks.web.fordham.edu/byzantium/texts/byzpatcp.asp) has Sisinnios II ending in August 998 and Sergios II beginning in 1001. `[U]` The see may have stood empty in 1000; the game lets Sergios II hold it from the start.
- **Coptic Pope of Alexandria:** Philotheos, 979–1003 (https://sourcebooks.web.fordham.edu/byzantium/texts/byzpatalex.asp).
- **The Abbasid caliph** al-Qādir (991–1031) begins as "captive", living under the Shia Buyids who had installed him.
- **The Armenian Catholicos** begins at Ani (seat from 992), after Argina.
- **Sakya** begins in 1073 (one page says 1071).
- **Tonga's royal tombs** begin in 1300 in the game `[U]`: the great tomb Paepaeotelea dates to about 1300–1400; earlier ones are possible.
- **Cholula** `[U]`: the great pyramid may have been partly abandoned by 1000; the pilgrimage of Quetzalcoatl centred on a newer pyramid after about 1200.
- **Order dates** follow the usual foundation years (Hospitallers 1113 as a hospital order, military later). `[U]` The Ibāḍī learned circles are placed at 1018.
- **How a faith is led** is simplified to seven forms. Real authority was mixed: scholars mattered beside the caliph, and monasteries beside the patriarch.
- **Names of later leaders** are drawn from typical names, in historical order where known, and do not claim that those people held office in the player's game.

## Phase 18d: holy wars, movements, schism, claimants (26 December 2026)
All of `data/faith/calls.json`, `movements.json` and `claimants.json` is `estimated` (model knowledge — needs verification).

- **Holy wars of every faith follow one set of rules.** The game's word is "holy war" for the player and "Sanctioned War" in the rules; each authority keeps its own term in its call. Realms of any faith may answer, pay, promise or decline.
- **1054** `[U]`: the mutual excommunications of 1054 were not seen at the time as a final break; historians place the estrangement anywhere from the 9th century to 1204. The game therefore lets strain grow by the year; the break usually comes in the 1040s–1060s, and rulers can hasten it, delay it or mend it.
- **Unions of Lyon (1274) and Florence (1439)** did not last. The game lets a council succeed, as a "what if".
- **The movement of 1140 in the south of France**: scholars disagree on whether a "Cathar church" existed as an organised body. The game uses the name its people gave themselves in sources, the "Good Christians".
- **Neutral names** are used where the usual name began as an insult (Lollards: "The Bible-men").
- **The reformed church** (from about 1370, rare) is an invention built from the Lollard and Hussite movements: the game asks what might have happened had one of them become a lasting church before 1500. Its provenance is marked so.
- **Córdoba's caliphate** claimed the title from 929 to 1031; the Fatimids' own claim is handled as the Shia imamate. **The Abbasid line at Cairo** (from 1261) appears if Baghdad is lost to the faith.
- **Avignon**: the town is not in the game, so the second papal court (1378–1417) sits at Arles.
- **Policy towards other faiths** is one scale of five for every realm. Real arrangements (dhimma, the status of Jews in Latin Europe, Song rules for monasteries) differed widely; the names are plain descriptions, not legal terms. Pressing people to convert has only costs in order, tax, learning and growth, and is remembered for a generation.
- No ruler is offered the execution of religious opponents. Forbidding a movement closes its meetings; preachers leave.

## Phase 19: the 150 wonders (28 December 2026)
Every monument was looked up on at least one opened page (`data/sources.json`; full notes in `docs/phase19/research.json`). `~` in the game marks an uncertain year. What is uncertain `[U]`, region by region; "from memory" means model knowledge, not a source.

- **Drawings and models** `[U]`: lost roofs, colours, towers and side buildings are drawn from model knowledge. They are pictures of a likely state between 1000 and 1500, not plans.
- **Real place and game town**: where the building stands outside its game town, the card gives the distance.

### Oceania

- **Moai of ʻAnakena** `[U]`: No opened page dates Ahu Nau Nau itself; range is for moai carving generally. Palm groves in the scene are a reconstruction.
- **Haʻamonga ʻa Maui** `[U]`: Purpose is debated. Use of the lintel for sighting the sun is a modern proposal. The lintel mark is from memory.
- **Lelu Ruins** `[U]`: Start about 1250 comes from search snippets only. The opened page supports the 14th and 15th century peak. Heights, canals and roofs are from memory.
- **Nan Madol** `[U]`: Earlier islet building from the 8th or 9th century. Finishing date is nominal: the dynasty held it until about 1628.
- **Piʻilanihale Heiau** `[U]`: The page names no builder. The final form is partly 16th century, just after the game period. Thatched houses are a reconstruction.
- **Marae Taputapuātea** `[U]`: Date of about 1000 is only a possibility; the visible form is from later rebuilding (14th to 18th century). Slab details are from memory.

### Americas

- **Palaces of Chan Chan** `[U]`: Name in the Chimú language is not known. Wall heights are given differently (up to 12 m at Tschudi, more elsewhere).
- **Great Pyramid of Cholula** `[U]`: Height figures vary between sources (about 25 m on the page). The later temple of Quetzalcoatl nearby is a different building. No colonial church should be shown.
- **Cliff Palace** `[U]`: It is at Mesa Verde, roughly 50 km or more from Yellow Jacket, in the same cultural region. Yellow Jacket Pueblo itself survives only as low ruins.
- **El Castillo** `[U]`: Building dates span 8th to 12th century; last phase probably 900 to 1000. Whether the shadow effect was planned is unknown. Nine terraces and red paint are from memory.
- **Gate of the Sun** `[U]`: Date within Tiwanaku's span is uncertain. It was found fallen and cracked, and its first position is unknown. Andesite is from memory.
- **Palace of the Columns** `[U]`: No opened page dates this hall; Late Postclassic 1300 to 1500 comes from a search snippet. Modern coordinates of the group are approximate.
- **Monks Mound** `[U]`: The original name is unknown; the modern name is used. Still being raised in 1000. Palisade and roof form are reconstructions.
- **Pueblo Bonito** `[U]`: The Spanish name is modern; earlier names are kept by descendant communities. D-shape and sandstone are from memory.
- **Pyramid of the Niches** `[U]`: No opened page dates the pyramid itself; 800 to 900 is an estimate within the city's peak. Height is from search snippets (18 to 20 m).
- **Saqsaywaman** `[U]`: Start and finish years are estimates; work may have lasted into the 1500s. Zigzag form and roofs are from memory.
- **Templo Mayor** `[U]`: Stands in Tenochtitlan, about 12 km from Culhuacan. The link is dynastic and from memory. Shrine colours are from memory.

### Sub-Saharan Africa

- **Walls of Benin** `[U]`: Earthworks in the region may go back to 800. Ring length about 12 km for the inner moat. Gatehouses and house roofs are from memory.
- **Great Mosque of Djenné** `[U]`: The founding date is unknown, about 1200 to 1330. The original form is poorly recorded; today's three-tower front is from 1907 and should not be copied exactly.
- **Djinguereber Mosque** `[U]`: In Timbuktu, about 100 km from the game site. The architect al-Sāḥilī story is now doubted. The local name and tower form are from memory; the building was renovated from 1570.
- **Throne Hall of Dongola** `[U]`: The builder is not named; the date is probable only. The inner corridor plan is from memory.
- **Stelae of Aksum** `[U]`: Heights differ between pages: 21 m on the stele page, 24 m on the city page. The Ge'ez word Ḥawelt and the rounded top are from memory.
- **Fakhr al-Dīn Mosque** `[U]`: Only the completion year on the inscription is known. The court, coral walls and door frames are from memory.
- **Stone Town of Gedi** `[U]`: The town is about 15 km from Malindi (from memory). Much of what survives is 15th century. No single builder is known.
- **Great Enclosure of Zimbabwe** `[U]`: The purpose of the enclosure is debated. The name Imba Huru, the chevron band and the 89 by 67 m oval are from memory.
- **Ancient Kano City Walls** `[U]`: Extended in the 16th century. The Hausa name, the gatehouse form and Dala hill are from memory.
- **Great Mosque of Kilwa** `[U]`: Treats the draft as the mosque only; Husuni Kubwa palace was a separate site. The first building may be 10th century. The domed grid layout is partly from memory.
- **Rock-hewn Churches of Lalibela** `[U]`: Dating is debated, with several phases likely. Kubar is unlocated, so the link is regional. Roof carving, proportions and stone colour are from memory.
- **Stone Enclosure of Loropéni** `[U]`: Founding date unclear: at least 1,000 years old, with a peak in the 14th to 17th centuries. Builders disputed. Laterite, corners and layout are from memory. The UNESCO page refused the request.

### North Africa

- **Great Bath of Aghmat** `[U]`: Replaces the Koutoubia, which is in Marrakesh, not Aghmat. The bath is dated to the 10th century by Archaeology Magazine and to the 11th by Wikipedia.
- **Bab al-Mrisa Sea Gate** `[U]`: Replaces the Hassan Tower, which is in Rabat across the river. The page read gives no towers; the flanking bastions and carved panel are from memory. Some sources date it to 1260 to 1270.
- **Great Pyramid of Giza** `[U]`: The state of the casing in 1000 is inferred from later stripping; the page part read does not state it directly. Only the first part of the page was read.
- **Temples of Karnak** `[U]`: Karnak is at Luxor, well south of Qus; it is the draft and the nearest great monument, but the link to the town is regional. The end date is a convention, as work had no single finish. The endonym Ipet-sut is from memory.
- **Mansourah Mosque and Minaret** `[U]`: The door in the minaret's foot, the carving, roofs and ramparts in the shape are from memory. Start date is given as 1302 or 1303.
- **Lighthouse of Alexandria** `[U]`: Height estimates range from 103 to 118 m. The top had partly collapsed in 956, so it was damaged in 1000. The shape shows it whole.
- **al-Qarawiyyīn Mosque** `[U]`: The founding story is debated; an inscription suggests 877 and Dāwūd ibn Idrīs. The fluted gate dome is later Marinid work. Only the first part of the page was read.
- **Monastery of Saint Macarius** `[U]`: The exact founding year is unknown. The standing keep dates from 1069 to 1196 and the enclosure was once larger. The drawbridge is from memory.

### Middle East

- **Citadel of Aleppo** `[U]`: The hill was fortified long before 1000, so begun is left null. 1215 is the end of Ghāzī's reign, not a recorded completion. The upper part of the gatehouse is later Mamluk work.
- **Walls of Ani** `[U]`: Much of what survives is later heightening, and how much of the double line and towers dates to 977-989 is not clear. The Courtauld page calls the stone basalt; it is often called tuff. The coordinates are for the site as a whole, south of the walls.
- **Divriği Mosque and Hospital** `[U]`: Divriği is in Sivas province but well over 100 km from the city, and was then a separate Mengujekid seat. The minaret is partly later work.
- **Gelati Monastery** `[U]`: The side churches and bell tower are 13th century. Roof colour and academy form in the shape field are from memory.
- **Friday Mosque of Isfahan** `[U]`: The building has no single date. 771 is the first mosque; 1121 marks the fire before the four-iwan rebuilding, finished in the following years. Present minarets and most tile are later.
- **Krak des Chevaliers** `[U]`: About 40 km from Homs. The finishing year is an estimate: the outer walls are 13th century. Mamluk additions came after 1271. A smaller fort of 1031 stood here first; the castle known today was begun in 1142.
- **Mustansiriya Madrasa** `[U]`: Founding is often given as 1227, the formal opening as 1233; the page gives both. Proportions in the shape field are estimates from memory.
- **Persepolis** `[U]`: About 60 km from Shiraz. Persepolis was built c. 550 to 330 BCE; 519 BCE is the start of a great stairway. It is shown as a ruin. Capital and column details are from memory.
- **Petra** `[U]`: Petra is about 100 km from Aqaba; the link is Nabataean rule and trade with Aila. Founding date is very uncertain. A nearer choice would be the island castle on Pharaoh's Island, whose first builder sources dispute.
- **Great Mosque of Ṣanʿāʾ** `[U]`: Founding date is uncertain (about 630 to 633). The western minaret is 12th century and the courtyard pavilion 16th century. Minaret caps are described from memory.
- **Mausoleum of Sultan Sanjar** `[U]`: 1157 is the year of Sanjar's death; start and finish are not firmly recorded. The outer dome is lost, so its exact form is a reconstruction.
- **Dome of Soltaniyeh** `[U]`: Dates given vary between 1302 to 1312 (UNESCO, seen only in a search summary) and 1307 to 1313. The draft's 1302 is one of these. About 40 km from Zanjan.
- **Sultan Han Caravanserai** `[U]`: About 100 km from Konya, towards Aksaray. Restored and extended in 1278 after a fire.
- **Umayyad Mosque** `[U]`: Completion is given as 711 or 715. The present stone dome and much of the upper minarets are later than 1000.

### Central Asia

- **Buddhas of Bamiyan** `[U]`: The statues were destroyed in 2001. Patrons are not securely known. By 1000 the region was under Muslim rule, so upkeep by the holder is less plausible.
- **Musalla of Herat** `[U]`: Completion dates differ (1432 to 1438). Most of the complex was destroyed in the 19th century, so the overall form is partly reconstruction. Ribbing of the dome is from memory.
- **Jokhang Temple** `[U]`: The draft's Potala hill is left out: the present Potala Palace is 17th century. Upper floors were added in the 11th century; golden roofs are partly later than 1000.
- **Kalyan Minaret** `[U]`: 1127 is the date of completion. The page is unclear on how much of the decoration is glazed.
- **Minaret of Jam** `[U]`: Dated about 1190 to 1194. The patron and purpose are not certain; the inscription names Ghiyāth al-Dīn. Height given as 62 or 65 m. Turquoise inscription colour is from memory.
- **Mogao Caves** `[U]`: Digging ended in the 14th century; 1350 is an estimate. The great front had fewer storeys before later rebuilding (now nine).
- **Ulugh Beg Observatory** `[U]`: Completion year is debated. The outer decoration and roof are reconstructions; only the lower arc and foundations survive.
- **Mausoleum of Ahmed Yasawi** `[U]`: The shrine is at Türkistan, about 40 km from Sauran; Sauran's bricks were reportedly used in it. Sufi life at the grave is older than this building.

### South Asia

- **Brahma Jinalaya** `[U]`: Replaces the draft Vijayanagara, a separate city far from Lakkundi and founded in 1336. The claims about Attimabbe's gifts rest on a thinly referenced page.
- **Gal Vihara** `[U]`: Exact carving years unknown; dates are the king's reign. Form of the lost image houses is uncertain.
- **Gommateshwara Statue** `[U]`: Sources give 981 or about 983. Cloister details are from memory.
- **Gwalior Fort** `[U]`: Origins uncertain. Man Singh's palace dates from about 1486 to 1516, partly just after 1500.
- **Hoysaleswara Temple** `[U]`: The real site is Halebidu, the later capital, not Angadi (Sosevūru). The link is the dynasty; the Sosevur origin story is legend. The towers are lost, so their look is inferred.
- **Jetavanaramaya** `[U]`: Coordinates come from a search result, not an opened page. Original height and white finish are reconstructions. By 1000 to 1500 it was abandoned for part of the period, then restored in the 12th century.
- **Kailasa Temple, Ellora** `[U]`: Attribution to Kṛṣṇa I rests on indirect evidence; work may have begun earlier and continued later.
- **Kandariya Mahadeva Temple** `[U]`: Exact year unknown; the page gives 1025 to 1050. Stone colour is from memory.
- **Konark Sun Temple** `[U]`: Given as about 1250; the finishing year is not recorded on the pages read. Sources give the hall as about 30 or 39 m high. The tower's ribbed crowning disc and stone colours are from general knowledge. The settlement is Puri, about 35 km away.
- **Lingaraja Temple** `[U]`: Start date disputed (some claim far earlier origins). Sources give differing tower heights.
- **Martand Sun Temple** `[U]`: The site is near Anantnag, about 60 km from Srinagar. Reign years, the roof form and the stone type are from memory.
- **Meenakshi Temple** `[U]`: Much of today's fabric and the bright towers date from after the 14th century. Early founding date is from texts and uncertain; the lotus street comparison is traditional.
- **Nalanda Monastery** `[U]`: Founder identification rests on a seal reading. No single completion date.
- **Qutb Minar** `[U]`: The top was damaged and rebuilt in 1368 with marble and an added storey; the original top form is uncertain. Completion year approximate.
- **Rani ki Vav** `[U]`: Start date disputed (about 1032 or 1063). The 1063 account dates from 1304.
- **Great Stupa of Sanchi** `[U]`: Gateway dates range from about 50 BCE to the 1st century CE. The site is about 10 km from Vidisha.
- **Somapura Mahavihara** `[U]`: Builder may be Devapāla. The form of the central temple's top is unknown; reconstructions differ. Size of the square is from memory.
- **Swayambhunath Stupa** `[U]`: Founding date traditional; Wikipedia cites work by Vṛsadeva with a differing date. The stupa is in the Kathmandu Valley a few kilometres from Patan, not in the town.
- **Vijaya Stambha** `[U]`: Start year not given on the page. Stone colour and the shape of the present dome (later repair) are from memory.
- **Dilwara Temples** `[U]`: Vimala Vasahi date given as 1026, 1031 or 1032. The link to Chandravatī rests on a weak source. The site is on Mount Abu, some distance from the town.

### Southeast Asia

- **Ananda Temple** `[U]`: Start about 1090 is approximate. Today's full gilding of the spire dates from 1990 and should not be shown.
- **Angkor Wat** `[U]`: Start date is given as 1113 (reign) or 1122 (building). Finish about 1150, some carving may be later.
- **Borobudur** `[U]`: Stands about 40 km from Prambanan, the game town's modern site. Prambanan (Hindu, about 850) is the closest alternative. Dates are scholarly estimates.
- **Wat Phra That Cho Hae** `[U]`: Replaces Sukhothai, which is far from Phrae. The 1337 date and Lithai's role rest on a travel page and tradition. Coordinates are from memory. Present height and cladding may be later work.
- **Gunung Kawi** `[U]`: Whom each shrine honours is debated. These are memorials, not proven burials. Exact years unknown.
- **Muaro Jambi Temples** `[U]`: Dates given as 7th to 12th or 13th century. Channels and roofs in the shape come from memory.
- **Mỹ Sơn Sanctuary** `[U]`: Mỹ Sơn is some distance from Indrapura (Đồng Dương). The Buddhist monastery of Đồng Dương, founded 875, is in the town itself and could replace it; no page on it was opened.
- **Phra Prang Sam Yot** `[U]`: Draft Ayutthaya (1350) is a separate city about 60 km away, so replaced. Exact finishing year is not known.
- **Shwedagon Pagoda** `[U]`: Founding date is traditional only. No opened page shows its form in 1000, so standing rests on tradition. The first chronicle date is 1362/63.
- **Gates and Pool of Trowulan** `[U]`: Founding year 1293 is the usual date for Majapahit; the opened page does not give it for the city. Individual structures are 14th century. Pool size on the page is inconsistent.
- **Vat Phou** `[U]`: Dates are broad: first stones perhaps 2nd century BCE, brick building 7th century, most visible stone work 11th to 13th century. UNESCO page refused access.

### East Asia

- **Bulguksa** `[U]`: The temple records give an earlier small temple of 528. The wooden halls today are later rebuildings.
- **Cloud Rock Pagoda** `[U]`: Start is disputed: 959 (China Daily) or 907 (Wikipedia). The top storey was rebuilt in the 17th century. The lean grew over time.
- **Dujiangyan Waterworks** `[U]`: Date of about 256 BCE is approximate and there is no single finishing year. Coordinates are from model knowledge.
- **Yingxian Wooden Pagoda** `[U]`: A local gazetteer credits a monk named Tian instead of the emperor. Start year unknown.
- **Forbidden City** `[U]`: Built from 1406 to 1420. Many halls were rebuilt after fires; the shape describes the Ming layout.
- **Gaocheng Observatory** `[U]`: The site is near Dengfeng, some 60-80 km from Ruzhou (distance from memory), in the same central Henan region. If a monument inside Ruzhou is wanted, the Tang pagoda of Fengxue Temple is the alternative (not researched). Construction may have run to 1279.
- **Haeinsa and its Woodblocks** `[U]`: The blocks were carved elsewhere and reached Haeinsa in 1398. The date of the present storage halls is uncertain (renovated 1457). 1248 assumes the stated 12 years. Haeinsa is about 80-90 km from Sangju, in the same Gyeongsang region (distance from memory).
- **Iron Pagoda** `[U]`: Completed 1049; start year not given on the page (the earlier pagoda burned in 1044). Width of the base is from model knowledge.
- **Itsukushima Shrine** `[U]`: The 6th century founding is traditional. Corridor layout is from memory; the present buildings and gate are later renewals. The island is about 25 km from the provincial capital.
- **Izumo Grand Shrine** `[U]`: Founding date unknown. The 48 m height and long stair are a tradition and modern reconstruction, not proven. The shrine is some 30 km from the provincial capital at Matsue.
- **Great Buddha of Kamakura** `[U]`: Kamakura is in Sagami province, about 45 km from the Musashi capital; kept as the best-known eastern monument of the age. A local alternative standing in 1000 is Sensō-ji. The completion year is not recorded. The hall's look is not known.
- **Leshan Giant Buddha** `[U]`: The 713 start is traditional. The number of roofs on the lost pavilion is not certain.
- **Longmen Grottoes** `[U]`: Carving went on in phases to 1127, so the site was standing but still being added to in 1000.
- **Luoyang Bridge** `[U]`: Length is given differently on the page (731 m, 834 m). 1053 is the start of planning; building began in 1058.
- **Phoenix Hall of Byōdō-in** `[U]`: The hall is at Uji, just south of Heian-kyō. Colours and roof details are from memory.
- **Porcelain Tower of Nanjing** `[U]`: Finished 1428 (Sixth Tone) or 1431 (Wikipedia). The octagonal plan and base width are from model knowledge.
- **Six Harmonies Pagoda** `[U]`: Standing in 970 to 1121 and from 1165. Thirteen outer eaves seen today are later (Ming and Qing); the shape shows seven, from model knowledge of the Song form.
- **Imperial Citadel of Thăng Long** `[U]`: The surviving gate and dragon steps are Lê work (after 1428); the look of the Lý palaces is largely unknown. Roof colours are from memory.
- **Three Pagodas of Dali** `[U]`: Main pagoda is dated 823 to 840 or later in the ninth century; the smaller pair only roughly. Base width is from model knowledge.
- **Tōdai-ji** `[U]`: The hall was burned in 1180 and rebuilt; the pagodas did not last through the whole period. Today's hall is smaller and dates to 1709. Hall dimensions are from memory.
- **Urasoe Castle** `[U]`: Building dates are only late 13th to early 14th century. The extent of the upper walls is uncertain. The local name form, tomb doorways and limestone colour are from general knowledge. The stone coffins are thought to be 15th century.
- **Western Xia Imperial Tombs** `[U]`: The tiered pagoda form is a reconstruction; sources give five or seven tiers. Tile and timber colours are from general knowledge. The span follows the dynasty, not dated building records. The coordinates mark the whole site.
- **Giant Wild Goose Pagoda** `[U]`: Finished date stands for the rebuilding under Wu Zetian (about 701 to 704); the years were not on the page. A brick casing was added in 1604.
- **Yellow Crane Tower** `[U]`: The 223 date is for the fort and comes from a source written about 600 years later. The form around 1000 is not described on the opened page; the shape follows memory of Song and Yuan paintings. The present tower is modern and about 1 km from the old site.
- **Yueyang Tower** `[U]`: The rebuilding is dated 1044 to 1046. The early origin is traditional, so begun is null. The Chinese page gives only a rectangular model of the Song tower based on a painting. Storeys, roof form and colours are from general knowledge of Song and Yuan pictures.
- **Yungang Grottoes** `[U]`: The page gives 465 as the end of the first phase; the start of about 460 is from model knowledge. Liao halls (about 1049 to 1060) later burned.

### Europe

- **Alhambra** `[U]`: End year is an estimate for the close of Muhammad V's reign. The town in 1000 was Madīnat Ilbīra, a short way from the hill.
- **Belfry of Bruges** `[U]`: Begun about 1240; the finish is the octagon of 1483 to 1487. The spire was later lost.
- **Palatine Chapel** `[U]`: In 1000 the town was Muslim ruled; the chapel belongs to the later Norman kingdom. Built in eight years, mosaics partly done by 1143.
- **Charles Bridge** `[U]`: The attribution of the design to Parler is usual but the start of the work may predate his arrival.
- **Chartres Cathedral** `[U]`: Finished date is the vaulting (c. 1221); consecration was 1260. The tall ornate north spire (1513) is left out of the shape. The form of the earlier north tower top is from memory.
- **Cologne Cathedral** `[U]`: Completed only in 1880, after the game period. The familiar twin spires did not exist between 1000 and 1500.
- **Colosseum** `[U]`: The outer south side fell in 1349, so the wall was still largely whole in 1000; the page does not describe its state that year. Start date given as 70 to 72.
- **Royal Shipyards of Barcelona** `[U]`: Start given as 1283 or 1285; an older shipyard is recorded in 1241. The pages disagree on which parts are medieval, as much was rebuilt in the late 16th century. The arches, gables and colours are from general knowledge, not the opened pages.
- **Durham Cathedral** `[U]`: The main body dates to 1093 to 1133; towers and other parts were added up to about 1490.
- **Florence Cathedral Dome** `[U]`: The lantern was finished in 1461 and the ball placed in 1469. The present façade is 19th century.
- **Giralda** `[U]`: The spheres fell in 1356. The present belfry and weather vane date from 1558 to 1568 and should not be drawn.
- **Hagia Sophia** `[U]`: The dome was rebuilt after a collapse in 558. Minarets came after 1453.
- **Leaning Tower of Pisa** `[U]`: The first architect is disputed. The page names no person or body who ordered it.
- **Lincoln Cathedral** `[U]`: Dates span the Norman church (c. 1072) to the central tower (1311); western spires came about 1420. The earthquake and school are from memory. The draft year 1088 is within the first build.
- **Malbork Castle** `[U]`: Malbork is about 30 km from Elbląg, the town nearest the Truso site. It was built by the Order, not by the Prussians living there in 1000.
- **Milan Cathedral** `[U]`: Far from finished in 1500: the crossing cupola was completed 1500 to 1510 and the tall central spire in 1762. The art should not show that spire.
- **Nidaros Cathedral** `[U]`: The medieval west front and central spire are poorly known; today's are largely reconstructions. Archbishop's seat and the river setting are from memory.
- **Novgorod Detinets** `[U]`: 1044 is the first mention; an earlier earth and timber work is likely but not shown, so standing is false. The red brick, tower roofs and cathedral domes are from general knowledge. The Kokui tower is later and is left out.
- **Palatine Chapel of Aachen** `[U]`: Start of work is given as about 792; other accounts say the 790s. The roof form about 1000 is uncertain. The coronation role is from memory.
- **Parthenon** `[U]`: The page gives both the late 5th and late 6th century AD for the church conversion.
- **Saint Sophia of Kyiv** `[U]`: Founding is disputed: 1011, 1017 or 1037 (the last may be completion).
- **Santiago de Compostela Cathedral** `[U]`: The tall Baroque towers and west front are later and should not be drawn. An earlier church stood on the site in 1000.
- **Old Cathedral of Coimbra** `[U]`: Replaces the draft: Batalha Monastery is far from Coimbra. Start and end years are estimates (after 1139, early 13th century). The input gives Coimbra a Baltic and Slavic faith, which looks like a data error.
- **St Mark's Basilica** `[U]`: Start year is probable. An earlier church of Saint Mark stood on the site in 1000. Raised domes date from the 13th century.
- **Stonehenge** `[U]`: The site is about 45 km from Winchester; the link is that it lies in Wessex, whose chief town Winchester was. Purpose and phasing are debated. The solar alignment is from memory.
- **Strasbourg Minster** `[U]`: The page gives 1015 as the first stone of the earlier church and 1190 for the relaunch; 1190 is used here. The wider fame of the masons' lodge is from memory.
- **Temple of Concordia** `[U]`: Dated only to the 5th century BC; years are estimates. The builder is unknown. The name is modern usage taken from a nearby inscription.
- **Wawel Royal Castle** `[U]`: Some stone buildings on the hill date to about 970, but not the castle described here, so standing is false. The begun year marks when Kraków likely became a royal residence. Work went on into the mid 15th century. Roof colours are from general knowledge.
- **The White Tower** `[U]`: Start date 1075 to 1079; completion by about 1100 is probable, not certain.

### Phase 19, other pictures (W13)

All drawn from model knowledge, no source opened `[U]`.

- **Buildings:** the boards and altar table of the Polynesian marae, the Uralic birch grove, the Slavic-Baltic shrine with carved posts. The banner of the South Indian merchant guild is left plain. The Glagolitic page is not real text. Aboriginal places are kept general on purpose; no real sacred place is copied.
- **Traits:** the horned headdress of the Nubian eparch, the curtain of the ḥājib and of the Mai of Kanem, the falcon of the Árpáds, the Ifá tray, knotted cords for Polynesian genealogies.
- **Events:** the long-necked lute in "The rise of Mali", the camp shelters in the Americas and Polynesia, the armillary sphere and astrolabe in most Old World courts.
- **Soldiers:** dress and arms follow each unit's culture and kind; colours are a guess. Face paint is not shown for the peoples of North America, since no source was opened.

## Map names

File: `data/presentation/place_names.json` (display only). Everything is from model knowledge, no source opened, so every entry is `estimated` and `[U]` - needs verification. That covers the names, the anchor points and the zoom ranks.

- **One set of names for 1000–1500.** Names do not change with the year, so some are later than part of the period or are simply today's usual English name. The Yellow River follows the course in force (`riverCourse`); other rivers use fixed points.
- **Local forms preferred:** Gariep (Orange), uKhahlamba (Drakensberg), Lake Nyanza (Victoria), Āmū Daryā, Syr Daryā, Ayeyarwady, Te Tai-o-Rēhua, Raukawa, Kā Tiritiri o te Moana, Munga-Thirri. "Gulf of Siam" is used for the Gulf of Thailand. The forms need checking by someone who knows the languages.
- **Later or colonial-era names kept for want of a settled alternative** `[U]`: Patagonia, Rocky Mountains, Great Sandy Desert, Western Desert, Great Plains, the Great Lakes' English names, Amazon and Amazonia, Orinoco, Saint Lawrence, Mississippi, Missouri, Mesoamerica (a modern scholars' term). Left out altogether since the review of 31 December 2026: Australia, Great Dividing Range, Bering Sea and Strait, Hudson Bay and Philippine Sea, all named after 1500.
- **Disputed names:** "Sea of Japan (East Sea)" gives both. "Persian Gulf" is the long-standing usage.
- **Baked map limits:** Lake Chad and the Aral Sea have very few water tiles, so their labels are tiny lines. The Chao Phraya is left out because the baked map has no river there. Polynesia, Micronesia and Nusantara are named over water.
- **Short names of realms** `[U]`: `data/presentation/realm_short_names.json` holds shorter forms ("Bulgaria" for the Bulgarian Tsardom), used where the full name does not fit the realm's land. Model knowledge - needs verification. The Holy Roman Empire has none on purpose: "Germany" would say something else.

## Holy buildings of the towns on the map

File: `data/presentation/sacred_places.json` (display only: scenery without any effect in the game). Every entry is `estimated` and `[U]`; its note says how far the year was checked and names the page. The research behind it is kept in `docs/mockups/mapnames/monuments_1.json` to `_3.json`. The side of the town and the form are model knowledge - needs verification.

- **The year a building appears** is the first in which it stood finished or its first part was in use. Before that the town shows an earlier building, or the ordinary house of worship.
- **Years corrected on 31 December 2026** (Wikipedia articles read): Bourges 1214 (choir), Amiens 1236 (nave), Lyon 1245 (council held in it), Reims 1241 (choir; the old cathedral burned in 1210), Le Mans 1120 (Romanesque cathedral, before the choir of 1254), Toulouse 1096 (altar dedicated), Narbonne 1286 (opened), Lausanne 1235 (completed), Albi 1300 (apse and choir; the tower with 1480), Bologna San Petronio 1402 (first two bays).
- **Assumed:** Utrecht from 1295 (choir ambulatory ready) and Magdeburg from 1266 (transept roofed not before then): the pages do not say that the choirs were in use.
- **Left out for want of evidence** that this building stood in 1000 (33 towns, which show the ordinary house of worship): Ayodhya, Bacatá, Beruas, Blambangan, Butuan, Champotón, Chaul, Chitradurga, Ghogha, Honnavar, Hunza, Jajpur, Kottar, Muang Sua, Muttama, Nashik, Omkareshwar, Panthalayini, Pataliputra, Pithapuram, Pratishthana, Rajahmundry, Salin, Saundatti, Shakambhari, Tagaung, Thandwe, Thanesar, Thaton, Tonghai, Vellore, Wiang Chan and Yap. Others without a checked page stay where the building or its ruin is well known to be older than 1000 (Swayambhu, Vat Phou, Mahiyangana, the Muaro Jambi and Mỹ Sơn temples): model knowledge - needs verification.
- **Hagia Sophia** has one brick minaret and no cross while its town is Muslim. Which minaret came first, and when, is debated `[U]`.

## Soldiers on the map (January 2027)

What each people wears is in `docs/SOLDIERS_ART_GUIDE.md` (section 3), with the pages opened (section 7); numbers in the code are in `packages/render3d/src/dressWest.ts` and `dressEast.ts`. These are the uncertain choices.

- **Method.** Dress on the map is a simplification: one coat per culture group, rank and period. Most pages opened were encyclopedia articles; the Met and British Museum pages could not be read. Nothing here is marked `documented` in the data.
- **[U] Change in one year.** Armies change dress together at 1150, 1200, 1250, 1300, 1350, 1370 and 1400. Alternative: mix old and new for 30 years.
- **[U] Latin kite shields from the year 1000.** They spread during the 11th century. Alternative: round shields until about 1050.
- **[U] Sallet from 1430, steel horse heads from 1350.** Alternatives: 1440; 1400.
- **[U] Norse and Gaelic change at 1250.** Chosen because galloglass are first recorded in 1259. Alternative: 1200 for Scandinavia.
- **[U] Saffron shirts of Gaelic light troops** before 1500: known mainly from later pictures and writers. Alternative: undyed linen.
- **[U] Slavic split at 1300, lamellar in Rus.** Alternative: 1240, with the Mongol conquest.
- **[U] Byzantine armoured horses** after 1100: no picture of the Komnenian age shows them. Kept only for the kataphraktoi. Late Byzantine dress is not separated.
- **[U] Mamluk red caps from 1250.** They were yellow until about 1290, then red. The game's `aa_mamluk_cavalry` should follow those years. Nothing was found about hair, coats or armour in detail. Alternative source to read: L. A. Mayer, *Mamluk Costume* (1952), not opened.
- **[U] Almohads in the veil.** The Almoravids wore it as a badge; the Almohads mocked it according to a search summary. All `berber` realms wear it here. Alternative: veil only for the Almoravids (`almoravids`), turban for the others. **Recommended** if the realm's id is at hand.
- **[U] Persianate single look from 1000 to 1399,** although Mongol dress came in after 1260. Alternative: a step at 1260.
- **[U] Khitan shaven crowns, Turkic plaits, steppe shields.**
- **[U] Quilted horses in the Sahel before 1500.** The picture evidence is of the 19th century. Alternative: mail and leather only. The data's own unit `sh_quilted_horsemen` already assumes them.
- **[U] Mali hunters' brown cloth, Yoruba guard dress.**
- **[U] Nubian and Ethiopian soldiers.** Court murals show rulers and saints, not the ranks. The long narrow shield is from a 14th-century Arabic report quoted in an encyclopedia.
- **[U] Shields and armour of southern Africa before 1500.** Nothing opened describes them. Alternative: no shields inland.
- **[U] South Asian dress** in every rank: no source read describes it. Textile body armour is an assumption.
- **[U] Song helmets and the length of the armour coat;** change of China, Korea and Japan in the same year, 1370.
- **[U] Khmer armour.** A witness of 1296 saw none; temple reliefs show helmets. Regular soldiers go without, guards have it.
- **[U] Clubs edged with obsidian before about 1200.** The map shows them from 1000, since one people has one make of each weapon there. Alternative: plain hardwood clubs until 1200.
- **[U] Mesoamerica before 1400** is drawn from Aztec-age sources. Feathered suits start at 1400. This goes a little beyond the portrait decision to leave animal helmets out; the owner may prefer feather crests only.
- **[U] Tiwanaku and Sicán soldiers.** Inca sources are 500 years younger. No Inca chequer.
- **[U] Tonga, Cahokia, Chaco and the Caribbean.** Reports are from 1500 to 1900. Chaco should have its own dress.
- **Realm colour is invention.** Few armies of the age wore one colour. It stands on shields and cloth so that the player can read the map.
- **[U] Korean and Vietnamese soldiers** stand in white hemp coats under Chinese-like armour, and in short jackets with cane shields and woven cone hats (one man in two or three among common soldiers). Alternative: the same dress as Song China.
- **[U] Japan changes at 1460,** when broad lacquered hats spread among foot soldiers. The helmet's gilt horns are of sheet metal and worn by guards only.
- **[U] The neck cloths, yokes and shoulder cloths in the owner's colour** in Mesoamerica, the Sahel and on the Swahili coast carry the colour where the player sees it. No source is claimed for them.
- **[U] Spotted hide capes** in southern Africa: one guard in four, as a sign of rank. Alternative: none.
- **[U] Arms without iron** in Mesoamerica, the Andes, the Americas and Oceania: wooden, stone, obsidian-edged and bronze arms, and sieges with mantlets and ladders only. This is general knowledge, no source was opened for it. Alternative for the Andes: no bronze on common spears.
- **[U] Byzantine line foot** wear a short scale corselet over the padded coat; heavy foot and horse wear lamellar. General knowledge. Alternative: padded coat only for the line.
- **[U] Natural dyes in Persian-speaking armies** (madder, undyed wool, walnut, dull indigo, by lot) are an assumption. So is the dress of armies without a realm, which follows the culture of their first unit.
