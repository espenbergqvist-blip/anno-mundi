# Realm emblems: which system each culture uses, and why

Engine: `packages/ui/src/emblems/emblem.ts`. Every emblem is drawn in code from the realm's id, colour, culture group, religion and the year. The same input always gives the same picture. Contact sheets: `emblems_1000.png` and `emblems_1200.png` in this folder (rebuild with `npx tsx tools/emblem-sheet.ts`).

All historical statements below are **model knowledge — needs verification**. No source was opened for this note.

## The rules shared by every system
- Only abstract geometry, crosses for Christian realms, and generated marks. There are no human or animal figures, no deities, no sacred animals, no letters or characters in any script, and no copied flags or arms of real dynasties.
- The realm colour is always the main colour. The device is drawn in gold or cream, or in dark ink when the realm colour is too light for gold to read.
- Each emblem has a thin dark outer edge and a gold inner edge. The edges get thicker at small sizes so the emblem still reads at 24 px.

## By culture group

| Culture group (realms) | System | Shape | What it shows |
|---|---|---|---|
| Latin West, Norse-Gaelic and Central European Latin Christians, **before** their switch year | Pre-heraldic banner | Gonfanon (three tails), swallow-tailed or plain banner | Plain field in the realm colour with a cross (plain, flared, long, ringed), a saltire or a six-pointed star |
| The same realms **from** their switch year (1140–1200, fixed per realm from a hash of its id) | Coat of arms | Heater shield | Realm colour read as a tincture; one division, ordinary or set of charges; obeys the rule of tincture; carries an English blazon |
| Greek (Byzantium) | Cross banner | Banner | Purple and gold: a cross on steps before 1260; from 1260, a cross between four "steels" (abstract arcs, not letters) |
| Caucasian, Orthodox Slavic, Nubian and Ethiopian Christians | Cross banner | Banner | Gold cross (flared, stepped, plain or long) inside a gold border |
| Steppe groups, and any realm of the steppe faith (e.g. the Ilkhanate) | Tamgha-style mark | Banner | A family mark generated from a few bold strokes: stem, fork, arch, ring or bow, plus a cross-stroke, hook or foot |
| Islamic realms outside the steppe | Geometric roundel | Circle | Eight-pointed stars, an interlaced rosette or a knot, ringed by a band of lozenges or dots. Never letters, and never a fake inscription or tughra |
| Japanese | Mon-style crest | Circle | A ring enclosing four lozenges, a hexagon, a well-frame, five round petals, three linked rings or three triangles |
| Chinese, Korean, Vietnamese (Việt), Tibetan and Tangut | Square seal | Square | A double-ruled square with a ring disc, a lozenge, key-fret corners or a square-holed disc. Never characters, and no shapes that resemble characters |
| South Asian (Hindu and Buddhist) | Banner | Pointed banner | A rayed disc, a voided lozenge or an eight-pointed star |
| Southeast Asian (except Việt) | Banner | Banner | A four-oval motif, five lozenges, or a row of tall border triangles |
| Sahelian and West African | Banner | Banner | Zigzags and dots in bands, chevrons or a lozenge, in the spirit of mud-cloth patterns |
| Swahili coast (non-Muslim) and Southern African | Banner | Banner | Chevron bands or lozenges |
| Mesoamerican | Banner | Banner | A stepped fret (staircase and spiral) or a stepped band |
| Andean | Banner | Banner | Four woven squares (tocapu-like) or a stepped band |
| North American | Banner | Banner | A stepped fret or a hatched lozenge |
| Polynesian | Banner | Banner | Bark-cloth bands of triangles, or a four-pointed bark-cloth star |
| Norse and Slavic realms of the old faiths | Banner | Swallow-tailed banner | Two bars, chevrons or a voided lozenge |
| Anything unknown | Banner | Banner | A plain banner in the realm colour with a lozenge or bars |

## Why each system was chosen
- **European heraldry is dated.** Hereditary arms appear in Latin Europe in the second quarter of the 12th century. Earlier banners and seals carried crosses, saints' marks or plain colours. So a Latin realm switches from a banner to a shield in a year between 1140 and 1200, chosen per realm. Central European kingdoms adopted arms somewhat later than France and England. The single 1140–1200 window follows the owner's decision. [U]
- **The rule of tincture** is enforced and tested: no metal (Or, Argent) on metal, and no colour on colour. Divided fields pair one metal with one colour and carry nothing on top. Orange-brown realm colours are named *tenné* and pink-red ones *murrey*. Both are stains, and the engine treats them as colours. [U] Treating stains as colours is a simplification.
- **Byzantine purple and gold, with crosses.** The cross between four "B"-shaped steels is attested on late Byzantine flags (Palaiologan period, 14th century). It is drawn here as four plain arcs, not letters, and only from 1260. [U] The exact date is uncertain. The double-headed eagle was left out on purpose: its use as a state emblem is debated, and it needs a figure.
- **Tamgha.** Steppe peoples marked property and lineage with tamgha signs: simple strokes, forks, arches and rings. The engine invents new marks from those elements rather than copying a known clan's tamgha. [U] It is uncertain whether Khitan (Liao), Jurchen and Yuan rulers should use tamgha or Chinese-style seals. They are classed by culture group (steppe). Note that the faction data lists the Jurchen as Mongolic.
- **Mon.** Family crests on court carriages and clothing appear in Heian Japan around the 11th–12th centuries. Mon used as war banners came later. [U] A mon is used from 1000 regardless. The motifs avoid the imperial chrysanthemum and the tomoe, because of the tomoe's shrine associations.
- **Seals for China, Korea and Vietnam.** Square seals were the mark of state authority. Real seals carry characters. Fake characters would be disrespectful, so the seal holds only abstract geometry: a ring disc (bi), a lozenge, key-fret corners, a square-holed disc. Nested squares and squares split into four were avoided because they look like real characters.
- **Islamic roundels.** Geometric star and interlace patterns are a central tradition of Islamic ornament. Banners were often plain dynastic colours. [U] Tughra-style marks are later (Seljuk to Ottoman), and they are writing, so none is drawn. No text appears.
- **South and Southeast Asia, Africa, the Americas and Polynesia.** These realms use banners or standards with motifs drawn from textile and architectural geometry: mud-cloth zigzags, Great Zimbabwe-style chevron bands, tumpal triangles, kawung ovals, Mesoamerican stepped frets, Andean tocapu squares and Polynesian bark-cloth (tapa/ngatu) triangles. Deliberately left out: deities, the dharma wheel, the swastika, Om, temple images, the Andean stepped cross (chakana), Mississippian ritual figures and tiki figures. [U] Three things are uncertain: whether the rayed disc used for some South Asian banners could be read as a solar deity, whether the stepped fret should be confined to Mesoamerica and the American Southwest, and whether historical royal emblems (the Chola tiger, the Pandya fish) should replace the geometry later. These are recorded for owner review.
- **Nubia and Ethiopia** are Christian kingdoms and get a cross banner, consistent with the other Eastern Christian realms. Their Muslim neighbours (Shewa sultanate) get a roundel.

## Uncertainties to review [U]
1. The 1140–1200 switch window for Central and Northern Europe (Poland, Hungary, Bohemia, Croatia, the Gaelic and Welsh realms). Arms may be too early for some of them.
2. Steppe-origin dynasties ruling China (Liao, Yuan): tamgha or seal?
3. The Byzantine four-steels cross from 1260. Should it come later?
4. Mon from 1000 CE, before the samurai era of crests.
5. A rayed disc for South Asian banners.
6. No real historical arms are reproduced. The generated arms of France, England and the other realms are invented. If the owner wants period-correct arms for famous realms later, that is a data task with sources.
