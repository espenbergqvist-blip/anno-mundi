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
