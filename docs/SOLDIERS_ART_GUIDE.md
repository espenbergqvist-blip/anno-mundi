# Soldiers art guide

Step 2 of `SOLDIERS_PROMPT.md`, 2 January 2027. Every later decision about the figures answers to this file.

**How sure we are.** `[n]` points to a page opened for this guide (section 7). `[U]` is model knowledge that needs verification. Lines with no mark are art direction. Most opened pages are encyclopedia articles, which are weaker than museum or scholarly pages: the Met answered "too many requests" each time and the British Museum refused, so neither was read. All RGB values are art choices, not measured dyes.

## 1. The rules on one page

**The look:** people who walked here. Natural cloth, worn metal, one clear colour of their lord.

**Scale.** A man is 0.092 units and stands for 1.75 m. At 19 points tall, **1 point is 9 cm**. Anything narrower than 2 points (18 cm) cannot be seen as a shape at playing distance; it can only tint its neighbour.

| Real thing | Points | | Real thing | Points |
|---|---|---|---|---|
| Head, 22 cm | 2.4 | | Kite shield, 1.2 m | 13 |
| Shoulders, 46 cm | 5 | | Horse, nose to tail, 2.4 m | 26 |
| Broad hat, 45 cm | 5 | | Spear, 2.4 m | 26 |
| Round shield, 85 cm | 9 | | Spear shaft, 3 cm | 0.3 |

**Seen from above, standing height shrinks and ground plan does not.** A 19-point man is 13 points at 45°, 9.5 at 60° and 5 at 75°. So spend shape on what faces the sky, in this order: shield, headgear, shoulders and back, mount's back and cloth, weapon held at a slant. Belts, boots, knees and faces do nothing here.

**Proportions**
1. Seven and a half heads tall. Shoulders two heads wide, hips one and a half, hands at mid-thigh. No big-headed toys.
2. Allowed cheats, the same for everyone: headgear +15% wide, shields +10%, weapon shafts 2.5 times too thick. Nothing else.
3. Vary height ±5%, width ±8%. Three builds, three ages. Never two neighbours with the same head, pose and cloth.
4. Horses: 1.40 to 1.45 m at the withers in the steppe, Africa and Asia, 1.50 to 1.55 m for armoured European riders after 1200 [U]. The back is the largest plane on the map: give it coat colour, a saddle and a cloth, not one flat tone.

**Materials** (roughness / metalness)

| Token | RGB | Rough | Metal | Notes |
|---|---|---|---|---|
| IRON | 128,130,134 | 0.50 | 0.6 | helmets, bosses; browner at the rim |
| POLISH | 166,170,176 | 0.32 | 0.7 | plate after 1350 and elite helmets only |
| MAIL | 98,101,106 | 0.62 | 0.45 | darker than iron, tiny sparkle, never smooth |
| BRONZE | 158,118,62 | 0.45 | 0.6 | fittings, Andean and elite trim |
| GILT | 196,156,72 | 0.38 | 0.7 | at most 3% of an elite figure |
| LEATHER | 98,68,44 | 0.75 | 0 | |
| RAWHIDE | 176,150,112 | 0.80 | 0 | hide shields, lamellae of the steppe |
| WOOD | 120,90,58 | 0.80 | 0 | |
| LINEN | 212,203,182 | 0.90 | 0 | the lightest cloth allowed; never pure white |
| WOOL | 138,122,98 | 0.95 | 0 | |

Hems and lower legs 15 to 25% darker and toward the local soil. Folds shaded into the vertices. Edges of plate and shields 10% lighter. Keep greens grey: the tone curve turns clean green neon (`LANDSCAPE_ART_GUIDE.md`, section 1).

**Realm colour: how much, and where.** Share of the area the camera sees at 60°:

| | Share | Carried on |
|---|---|---|
| Levy | 12 to 18% | one thing only: band, sash, hood or shield face |
| Regular | 25 to 30% | shield face, plus one cloth area |
| Elite | 30 to 38% | shield, surcoat or cloak, saddle cloth, plume; one second tone and a little gilt |
| Animals | 15 to 25% | saddle cloth, caparison, neck tassel; never the whole coat |

- It must sit on **at least one upward plane of 3 × 3 points**, or it is lost at 75°. Where a people used no shield, use the shoulders: a mantle, cape or sash.
- Cloth in realm colour: 85% realm, 15% of the group's own cloth, then wear. Never mix a whole figure toward the realm: that is today's board-game look.
- Many realm colours are tan or ochre, close to bare cloth. If the realm colour is nearer than 60 RGB steps to the cloth beside it, multiply that cloth by 0.65 and edge the shield dark (58,46,36).
- Mail, skin, hides, horse coats and the fixed colours named in section 3 stay true.

**Detail by camera distance**

| Distance | Man on screen | Must read | Drop |
|---|---|---|---|
| under 4 | 70 to 130 | faces, hands, lacing, harness, folds | nothing |
| 4 to 10 | 28 to 70 | helmet type, shield device, armour texture, reins | fingers, buckles, rings |
| 10 to 15 | 19 to 28 | headgear, shield shape, weapon class, rank | face features, straps, sword hilts |
| 15 to 75 | 19 | the culture's two marks (section 3), mounted or foot, realm | everything under 2 points, as geometry and as texture contrast |
| 75 to 100 | 15 to 19 | block of men, mounts, standard | separate limbs |
| over 100 | under 15 | token or standard: owner, size, kind | people |

**Rank in one glance:** levy is cloth and bare heads in uneven dress; regular has one helmet or shield type repeated; elite is taller by headgear or plume, darker by armour, richest in realm colour. Elite is never simply bigger.

**Dignity:** every people gets the same number of variants, the same finish and a levy that looks like working people, not beggars. Bare torsos only where the evidence says so. No horned helmets, skull trophies, war paint as costume, or scarred "warrior" faces.

## 2. From unit to look: the exact rule

Checked against all 415 land units in `data/units` (459 with ships). Three display fields per unit, beside `kinds`; weapon is a fourth.

```ts
type Rank = 'levy' | 'regular' | 'elite';
type Wear = 'none' | 'half' | 'full';      // how much body armour

const has = (t: string) => tags.includes(t);
const rank: Rank = has('elite') || has('bodyguard') ? 'elite'
  : has('levy') || has('peasant') ? 'levy' : 'regular';
const wear: Wear = has('heavy') || armour >= 8 ? 'full'
  : has('levy') || has('peasant') || (has('light') && armour < 6) ? 'none' : 'half';
```

`armour` is the unit's existing number. It is read only for three cases the tags miss: `norse_lendir_menn` and `greek_pronoiarioi` (armour 9, no `heavy` tag) and `st_heavy_horse_archers` (armour 6 but `light`).

The rule gives only **six** combinations:

| Look | Units | Meaning |
|---|---|---|
| levy / none | 55 | villagers, militia |
| regular / none | 79 | skirmishers, light horse |
| regular / half | 159 | the ordinary line |
| regular / full | 55 | knights and heavy foot who are not guards |
| elite / half | 4 | the picked archers |
| elite / full | 63 | guards and champions |

So each group needs **three bodies by wear and two sets of trim** (plain, elite), not nine figures. In the tables below, *levy* = levy/none, *regular* = regular/half unless a wear is named, *elite* = elite/full. Regular/none wears the levy's body with the regular's trim. Regular/full wears the elite's armour without plume, gilt or cloak.

**Period.** One number per group, from the year the map already knows:

```ts
const PERIODS: Record<string, readonly number[]> = {
  latin_west: [1200, 1350],   norse_gaelic: [1250],      slavic_carpathian: [1300],
  byzantine_caucasus: [1150], arab_andalusi: [1250],     persianate_turkic: [1400],
  south_asia: [1300],         east_asia: [1370],         mesoamerica: [1400],
};                            // groups not named: one period
const period = (PERIODS[group] ?? []).filter((y) => year >= y).length;   // 0, 1, 2
```

That is **26 sets**: 3 for the Latin West, 2 each for eight groups, 1 each for seven. The year is `dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year`, already used in `worker.ts`. A whole army changes dress together in the threshold year. Real change took a generation; that is a fair price for one clear picture.

- A unit with `fromYear` or `requiresTech` never needs an earlier look: it cannot exist then.
- **Do not show period, rank or wear for anything the player cannot open.** Today the window of any army in sight lists its units, so these fields tell nothing new.
- Dress comes from the **owner's** `group` and `culture`, as now. Recruitment follows the owner's culture too.

**Weapon.** Tags do not hold it: 131 units are only "missile". Today a hand-gunner, a slinger and a crossbowman all draw a bow, and a farmer without a `spear` tag draws a sword. Use a small table by unit id, display only, and otherwise the default.

Default: `peasant` → hoe, flail or staff · `spear` → spear · `missile` → bow · mounted without `missile` → lance · other foot → sword, but **club** in `americas_oceania`, **mace** in `andes`, **edged club** in `mesoamerica` (`macuahuitl` from 1200, plain hardwood club before [U]), **broad spear** in `sahelian`, `swahili_southern` and `nile_horn`.

| Weapon | Unit ids |
|---|---|
| crossbow | `ea_crossbowmen` `mongolic_southern_crossbowmen` `iberian_ballesteros_crossbowmen` `norse_kalmar_crossbowmen` `greek_tzangratores` `turko_persian_charkh_andaz` `lw_crossbowmen` `chinese_strong_crossbowmen` `vietic_crossbow_militia` `italian_communal_crossbowmen` `andalusi_crossbowmen` `sc_town_crossbowmen` `se_crossbowmen` `german_burgher_crossbowmen` |
| hand-gun | `ea_handgunners` `korean_hwatong_handgunners` `vietic_than_co_handgunners` `italian_schioppo_handgunners` `lw_handgunners` `east_slavic_pishchalniki` `magyar_black_army_gunners` `west_slavic_war_wagons` |
| fire lance | `ea_fire_lance_infantry` |
| fire pot | `aa_naffatun` `pt_naffatun` |
| javelins | `ao_canoe_warriors` `an_javelin_men` `bc_psiloi` `central_sudanic_javelin_horsemen` `maya_coastal_canoe_warriors` `andalusi_nasrid_javelin_horse` `lw_javelin_skirmishers` `nh_javelin_men` `ng_gaelic_kern` `mainland_sea_pony_riders` `iberian_almogavers` `iberian_jinetes` `berber_zanata_horse` `persian_gilani_javelinmen` `central_sudanic_sorko_river_warriors` `sh_javelin_men` `sc_javelin_skirmishers` `sa_javelin_skirmishers` `se_javelin_skirmishers` `se_war_boat_marines` `sw_javelin_throwers` `dravidian_sea_raiders` `greek_tzakones` |
| spear-thrower | `ao_dart_throwers` `maya_itza_dart_shield_warriors` `me_dart_throwers` `central_mexican_atlatl_warriors` |
| sling | `ao_slingers` `an_slingers` `an_pukara_slingers` `polynesian_sling_warriors` `me_slingers` `sw_slingers` |
| bolas | `an_bola_hunters` |
| pike or long spear | `bc_menavlatoi` `an_long_spear_companies` `malay_javanese_tombak_long_spear_levy` `german_landsknecht_pikemen` `polynesian_long_spearmen` |
| staff weapon | `ea_halberd_infantry` `ea_polearm_retainers` `german_town_halberdiers` `chinese_horse_cutter_infantry` `japanese_sohei` `english_billmen` |
| two-handed axe | `bc_varangian_guard` `ng_dane_axe_infantry` `ng_housecarls` `ng_galloglass` `english_huscarls` |
| axe and shield | `an_bronze_axe_warriors` `east_slavic_ushkuiniki_axemen` `sc_axemen` `sw_axe_warriors` `pt_daylami_guard` |
| mace and shield | `south_slavic_boyar_macemen` `turko_persian_jandar_mace_guard` |
| war flail | `west_slavic_flailmen` |
| spear, though untagged | `korean_hangmagun` `baltic_sambian_warriors` `songhai_askia_foot` `southern_bantu_household_spears` |
| sword | `swahili_waungwana_swordsmen` `mande_court_sword_bearers` `nubian_sword_and_shield_men` |

`mainland_sea_elephant_ballista` carries a double crossbow on the elephant, not a bow. A guard against gaps: one unit test that every id in this table exists and that every land unit resolves to a weapon.

**People inside a group.** `ArmyMarker.culture` is already sent. Section 3 lists swaps per culture. Eight are needed for honesty, because the group coat would be simply wrong for them: `gaelic`, `berber`, `magyar`, `japanese`, `tibetan`, `ethiopian`, `polynesian`, `north_american`. The rest are optional.

## 3. The 16 groups

**Shared parts.** Build these once; each group is a choice and a colouring.

- **Bodies:** B1 knee tunic and hose · B2 riding coat, overlapped, skirts split, trousers and boots · B3 loose robe to shin or ankle · B4 waist wrap, bare or half-covered torso · B5 long armour coat to the knee · B6 plate harness · B7 sleeveless shirt-tunic to the knee · B8 quilted vest to the hip
- **Heads:** H1 hair or band · H2 hood, coif or low cap · H3 conical with nasal · H4 tall point with mail curtain · H5 iron hat with brim · H6 flat-topped great helm · H7 pointed bascinet · H8 sallet · H9 turban · H10 turban round a pointed helmet · H11 fluted turban helmet · H12 fur-brimmed cap · H13 broad flat hat · H14 bowl with flared neck guard · H15 wide woven cone · H16 topknot · H17 warrior-society helmet or feather crest · H18 cap helmet with crossways crest · H19 face veil with turban
- **Shields** (width × height, cm): S1 round 85 · S2 kite 55 × 120 · S3 heater 50 × 65 · S4 small domed round 50 · S5 oval 60 × 100 · S6 tall hide 70 × 120 · S7 standing shield 60 × 120 · S8 long narrow body shield 45 × 130 · S9 square 55, cloth apron · S10 round 60, feather fringe · S11 long hide with a spine 50 × 120

Colour triplets are `cloth 1 · cloth 2 · dark`, then the range of skin (light to dark) to pick from per man.

---

### 3.1 `latin_west` (44 land units, with five regional cultures)

**Two marks:** tall pointed shields worn close, and the lance-armed knight on the biggest horse with long cloth. After 1350: bright steel men without shields.

| | 1000 to 1199 | 1200 to 1349 | from 1350 |
|---|---|---|---|
| Levy | B1, H1 or H2, spear, S2 plain wood with realm band | B1, H2 hood, spear or bill | B1 short and tight, H2 or H5, staff weapon |
| Regular / half | quilted coat, H3, S2 | quilted coat under short surcoat, H5, S3 | quilted jack, H5, S4 buckler at hip |
| Regular / full | knee mail, H3, S2 | mail, long surcoat to mid-calf, H5 foot or H6 mounted, S3 | B6 limbs under short padded jupon, H7; no shield |
| Elite / full | as full, plus cloak and painted shield | as full, crest, caparisoned horse | B6 bare breastplate, H7; **H8 from 1430**, plume |

- **Horse:** plain harness and breast strap to 1200; full cloth caparison to the hocks for full wear 1200 to 1349, head and chest steel (shaffron, peytral) after 1350 for elite [U]. Coats bay 92,58,38, chestnut 124,74,44, black 44,38,36, grey 156,152,146.
- **Realm:** shield face; surcoat front, back and shoulders; caparison with a dark lower edge. After 1350 jupon or plume and sash, because there is no shield.
- **Colours:** 132,116,92 · 108,62,48 madder · 62,72,84 woad. Skin 222,182,152 to 182,136,104.
- **Swaps:** `english` bill and long bow; `italian` S7 shields for pavisiers, `iberian` H2, S6 heart-shaped hide shield (adarga) for `iberian_jinetes`, bare-legged short gown, leather belt and sandals, full beard for `iberian_almogavers` [1]; `german_landsknecht_pikemen` 4.2 m pike [2], wide hat.
- **Evidence:** kite shields spread in the West during the 1000s [3]; flat-topped and then heater shields from the later 12th century, hardly seen outside tournaments by the mid-14th [4]; long surcoats from the late 12th century, shortened in front early in the 14th, replaced by the short jupon about 1350, gone 1420 to 1485 [5]; great helm about 1210 to 1340, then the bascinet [6]; iron hats from the 12th century, mainly foot [7]; quilted coats common in the 13th century [8]; plates worn over mail by the 14th [9]; coats of plates and mail coifs in the graves of Visby, 1361 [10]; full jointed plate 1420s to 1440s, with the long-tailed sallet [11]. Terracotta, blue-green, dull gold, olive and blue are the yarns of the Bayeux embroidery [12].

### 3.2 `norse_gaelic`

**Two marks:** a wall of large round shields, and long axes over the shoulder. No long surcoats, few horses.

| | 1000 to 1249 | from 1250 |
|---|---|---|
| Levy | B1, H1 loose hair or wool cap, spear, S1 | B1, H2 hood, spear, S1 smaller (60 cm) |
| Regular / half | thick wool or padded tunic, H3 on two men in three, S1 | quilted coat, H5, S3 |
| Regular / full | thigh mail, H3, axe; shield slung on the back | mail over quilted coat, H5 or H7, long axe |
| Elite / full | knee mail, H3 with brow ridge, short cloak pinned at the right shoulder, S1 in two colours | quilted coat below long mail, mail cape, H7, axe or broad sword |

- **Horse:** small, shaggy, 1.35 m, dun 158,128,84 with dark mane; no cloth but a small blanket [U].
- **Realm:** the whole shield face in period 1, one plain colour or a simple cross. Cloak for elite. Period 2: shield and a hip-length over-tunic.
- **Colours:** 124,112,88 · 92,98,80 lichen green · 104,64,50. Hair fair to red-brown. Skin 226,188,160 to 196,152,122.
- **Swaps:** **`gaelic` (needed):** levy and light wear a full saffron-yellow linen shirt (184,146,72) to the knee, bare legs, long hair, short jacket or shaggy mantle, no helmet; three darts or a round wooden shield. `gaelic_welsh_bowmen` in the same cut, undyed. Galloglass: the full column above, three or four to a rank.
- **Evidence:** shields mostly 75 to 90 cm, usually painted one colour or with a simple cross; helmets rare, mail costly, axe about a man's height used two-handed, **horns have no evidence** [13]; housecarls in mail and nasal helmets with long axes [14]; galloglass in mail over a padded jacket, iron helmet, sparth axe, from 1259 [15]; kern with sword, long knife, bow and darts [16]. The saffron shirt is best attested after 1500 [U].

### 3.3 `slavic_carpathian`

**Two marks:** a tall pointed helmet with a ring of mail on the shoulders, and the long almond shield carried by men in knee-length belted coats. Many riders.

| | 1000 to 1299 | from 1300 |
|---|---|---|
| Levy | B1 belted outside, fur-edged cap, spear, plain S2 or none | same, sheepskin coat, S7 in every third man |
| Regular / half | quilted coat, H4 on half, S2 | quilted coat with high collar, H5 or H4, S7 (foot), S3 (horse) |
| Regular / full | mail or lamellar over mail, H4, S2 | mail with breast plates, H4; west: see swaps |
| Elite / full | lamellar, gilt-rimmed H4 with a small point, cloak, S2 | mail and plate, gilt H4, cloak; S3 |

- **Horse:** sturdy, 1.42 m, bay or dark brown; high bow saddle, realm saddle cloth, tassel under the neck. Horse archers of `magyar` and the steppe settlers ride with S4 or none.
- **Realm:** shield face; cloak; cap top. Coats stay natural.
- **Colours:** 146,126,98 · 112,58,46 · 84,76,66. Skin 224,184,154 to 190,146,114.
- **Swaps:** `magyar` **(needed):** riders in B2 with sabre and H12 in period 1; from 1440 `magyar_huszar…` light lancers with a long wooden shield whose top sweeps up; `magyar_black_army…` S7 and plate. `west_slavic` after 1350: full and elite take the Latin plate set with an H5, so Bohemia and Poland look western; flails and pavises. `east_slavic` keeps H4 and quilts. `finnic` skis are not worth modelling. `baltic` S7 small, fur cap.
- **Evidence:** about 40 Rus helmets of the 10th to 13th centuries, mostly simple cones; icon-fronted half-mask helmets existed but were rare, for the rich [17]; almond shields in 11th-century Rus pictures [3]; first record of hussars 1432, long wooden shield, optional light armour [18]; war wagons, hand-guns and pavises from 1419 [19]. Druzhina dress was not found in the page opened. Lamellar and the 1300 split are [U].

### 3.4 `byzantine_caucasus`

**Two marks:** lamellar bodies (rows of small plates that glint) with a skirt of hanging strips, and big painted shields all alike in one unit. Ordered, heavy, polychrome.

| | 1000 to 1149 | from 1150 |
|---|---|---|
| Levy | B1 to the knee, felt cap or cloth wrap, spear, S5 | same, S2 |
| Regular / half | quilted kavadion just above the knee, H3, S5 or S1 | quilted kavadion, H3 or brimmed helmet, large curved S2 |
| Regular / full | hip-length lamellar over mail, H4, S5 | lamellar or scale over mail, H4, S2 |
| Elite / full | lamellar, mail over the face, horse-hair tuft, cloak; **kataphraktoi: armoured horse** | same, gilt rim, S2 with a clear device; Varangian: mail, long axe, S1 on the back |

- **Horse:** 1.45 m. `bc_kataphraktoi` only: lamellar or felt housing to the knees, horse's head plate. Others: realm cloth, breast tassels. Pennon on the lance.
- **Realm:** shield face with a contrasting rim; cloak; tuft; horse's surcoat.
- **Colours:** 128,52,46 deep red · 196,182,150 · 66,70,88. Skin 214,170,134 to 168,120,86.
- **Swaps:** `caucasian`: B2 coat, H4 taller, S4 for riders, felt cap. `greek_tourkopouloi`, `caucasian_qipchaq_horse_archers`: dress from 3.7, realm from here.
- **Evidence:** conical helmet with mail or padded neck, lamellar klivanion, hanging strips, quilted coats, large oval, round and later kite shields decorated by unit; horse-hair tuft, cloak and pennon in the unit's colour; small round shield for cataphracts; Varangian axes [20]. Kite shields replaced round for infantry in the mid-12th century, kavadion to above the knee, klivanion costly and for heavy and elite troops, **no Komnenian picture of horse armour** [21]. Late Palaiologan dress is simplified [U].

### 3.5 `arab_andalusi`

**Two marks:** white turbans over long pale robes, and small round shields; from 1250 the yellow-and-red coated mamluk horsemen.

| | 1000 to 1249 | from 1250 |
|---|---|---|
| Levy | B3 to the shin, sleeves wide, H9, spear, S4 | same |
| Regular / half | shorter B3 over quilted coat, H9, S4 or S5 | B2 coat, H9, S4 |
| Regular / full | mail under the robe, showing at arms and hem; H10 | lamellar or mail under B2, H2 **fixed red** or H10, S4 |
| Elite / full | mail or lamellar, H10 with gilt band, inscribed arm bands, S4 | B2 in strong colour, H10, armoured horse for the guard [U] |

- **Mounts:** slim 1.45 m horse, high tail; grey, bay, chestnut; realm saddle cloth and neck tassel. One-humped camel 178,142,98 with a patterned blanket.
- **Realm:** shield face, sash, saddle cloth, arm bands. **The turban stays white, or dark for `berber`.**
- **Colours:** LINEN · 168,132,84 · 62,74,96 indigo. Skin 198,150,112 to 120,82,58; the armies were mixed.
- **Fixed colour:** mamluk cap yellow 192,156,62 before 1290, red 150,48,40 after [22]. Banners were the sultan's yellow [23]; here the realm colour overrules that.
- **Swaps:** **`berber` (needed):** H19 dark indigo or black, bare shins, S6 white hide shield (204,190,160), javelins; camel riders. `andalusi`: from 1250 more Iberian cut, S6 smaller (75 cm), H2 cap as often as turban [U]; `andalusi_nasrid_javelin_horse` with S6.
- **Evidence:** horsemen with the red kallawtah in a manual of 1371 [22, 23]; round kallawtah worn by soldiers, usually without a turban before 1290 [22]; Fatimid Kutāma usually unarmoured, javelin and sword; fully mailed riders and horses from the 970s [24]; veiled Almoravids, camel riders [25]; adarga of antelope hide, first round, then heart-shaped, 69 to 80 cm [26]; "lemp" hide shields and veils on the Catalan Atlas [27]; coats with inscribed arm bands [28].

### 3.6 `persianate_turkic`

**Two marks:** close-fitting knee coat, overlapped and belted over tall boots, in saturated cloth; pointed helmet with mail curtain. Mostly riders with bow cases.

| | 1000 to 1399 | from 1400 |
|---|---|---|
| Levy | B2 plain, H9 small or cap, spear, no shield or S4 | same |
| Regular / half | B2 quilted, H9 or H4, S4; Daylamī foot: S7 tall, grey-painted | same |
| Regular / full | lamellar to the thigh, H4, S4, bow case | mail and plate coat, H11, S4 |
| Elite / full | lamellar, gilt H4, arm bands in gilt, mace; horse in lamellar [U] | mail and plate, H11 with gilt, plume; horse in plates and mail |

- **Mounts:** fine 1.50 m horse; black, bay or dapple; round saddle cloth, tail knotted. Elephants: 3.13.
- **Realm:** coat front and shoulders for guards, saddle cloth, shield ring. Levies: sash.
- **Colours:** 52,78,122 lapis · 138,50,44 red · 52,48,46. Skin 212,166,128 to 160,112,80.
- **Swaps:** `persian` more H9, Daylamī shield wall with two-pointed javelins. `turko_persian` H12 cap and side plaits for light horse. `kurdish` wide trousers, large turban, S4 [U].
- **Evidence:** painted guards of Seljuk palaces: rich coats, trousers, arm bands, tall boots, swords, in bright blue, red and black with gold [29]; ghilman with lance, round wooden shield and belt sword [30]; Daylamī tall grey shields, zhūpīn, axes, beards [31]; mail and plate with lamellar in the early 15th century, without it by 1465 [32]; fluted turban helmets growing from the mid-14th to early 16th century, worn with mail curtain [33].

### 3.7 `steppe`

**Two marks:** everyone is mounted, low and compact on short thick horses; wide fur-brimmed caps and a bow case standing out from the hip. No lances in the air except heavy units, no tall shields.

| | 1000 to 1500, one period |
|---|---|
| Levy | B2 deel in felt or sheepskin, H12, spear or bow, no shield |
| Regular / half | B2 with leather or rawhide lamellar on the chest, H12 or plain H4, bow and case, quiver |
| Regular / full | lamellar to the knee in dark iron or lacquered hide, H4, lance with hook or tuft, S4 |
| Elite / full | iron lamellar, H4 with horse-hair plume and ear flaps, broad belt; horse in five-part lamellar |

- **Mounts:** 1.33 to 1.38 m, big head, thick neck, upright dark mane, belly low. Dun 168,136,88, grey, bay, skewbald one in six. Spare horses without riders are true to life, but they must not look like extra units. **Camel: two humps** (`st_camel_riders` says Bactrian), 140,102,66, shaggy neck.
- **Realm:** cap crown, coat facing down the chest, saddle cloth, horse-tail standard. Elite: the coat itself under armour.
- **Colours:** 132,98,64 · 84,92,104 · 150,62,46. Skin 214,168,126 to 170,122,84.
- **Swaps:** `mongolic` turned-up brim with a flat quilted crown, coat closing on the right; Khitan shaven crown with side locks [U]. `turkic_steppe` taller pointed felt cap, plaits [U]. `mongolic_southern_…` foot: dress from 3.12.
- **Evidence:** lamellar of iron or pitch-coated hide over thick coats; conical helmets with neck guards; quilted conical cap with large turned-up brim; horse armour in five parts with a head plate; two or three bows; three or four horses a man [34]. Most Mongols wore leather, some full iron [35]. Mirror discs on the chest first in 13th-century pictures [36]. The page gives no shields; S4 is [U].

### 3.8 `sahelian`

**Two marks:** wide light gowns on slender horses with long lances, and, for the heavy few, man and horse in a thick patchwork quilt: a soft, rounded block like nothing else in the world.

| | one period |
|---|---|
| Levy | B4 wrap or wide short trousers, one shoulder covered; H1 or cap; spear or short bow, S5 reed or hide |
| Regular / half | sleeveless wide gown to the knee, leather cap helmet; spear or bow; S6 |
| Regular / full | quilted coat to the shin, quilted or iron cap with cloth, lance; **quilted horse** |
| Elite / full | mail under an open gown, iron helmet wrapped in cloth, gold anklet or armlet, very wide trousers; quilt in chequers or chevrons |

- **Mounts:** slender 1.45 m, long legs; white-grey, bay, dark. Camel as 3.5 with a tasselled saddle. `yoruba_oyo_…`: small horse, long cloth.
- **Realm:** quilt: every second panel realm, others LINEN and indigo. Others: gown yoke, shield rim and centre, saddle cloth.
- **Colours:** LINEN · 50,60,94 indigo · 148,96,58 kola brown. Skin 112,76,54 to 58,40,32.
- **Swaps:** `mande` bow-heavy, low leather helmets, brown mud-cloth look for hunters [U]. `central_sudanic` most quilts. `songhai` mail. `yoruba` bare-chested with beadless wrap, tunic with charms avoided; guard in wrapped cloth over one shoulder.
- **Evidence:** Mali: archers the largest part, spears and reed shields, leather helmets made locally, imported mail and iron helmets for some horse, wide trousers and gold anklets as honours [37]; Songhai heavy horse in mail and helmets, leather shields among the foot [38]; only about 500 of 10,000 Bornu riders were armoured even in the 1850s [39], so keep quilts to `heavy`. The quilted suit itself is pictured in 1826 in Bagirmi [8]; **quilted horses before 1500 are [U]**.

### 3.9 `nile_horn`

**Two marks:** white cotton draped over one shoulder on dark-skinned men with bare, close-cropped or banded heads, and bows as tall as the man (Nubia) or long narrow shields (Ethiopia).

| | one period |
|---|---|
| Levy | B4 white wrap to the knee, H1, spear, S4 hide |
| Regular / half | white tunic, toga-like cloth over the left shoulder; hide body armour; S11 or long bow |
| Regular / full | mail shirt over the tunic, H9 low or iron cap, lance, S4 |
| Elite / full | patterned tunic with broad borders, mail, white cloth with realm edge, silver bracelet; S11 with metal bosses |

- **Mounts:** 1.42 m bay, tasselled bridle; one-humped camels.
- **Realm:** a wide band (5 points) on the draped cloth across the back, sash, shield centre, saddle cloth.
- **Colours:** 214,206,188 · 152,62,48 · 176,138,70. Skin 130,90,62 to 66,44,34.
- **Swaps:** `nubian`: archers with quiver and wrist guard, rounder head cloths, more colour in the cloth. **`ethiopian` (needed):** S11, long lance, white cloth with one coloured band, narrow trousers; some riders. No lion's mane head-dresses: later.
- **Evidence:** Nubian bowmen famous for centuries; mounted archers of Makuria; leather quivers, bracelets of silver or hide, thumb rings; hide breastplates from Qasr Ibrim and Gebel Adda [40]; royal dress of sleeved, patterned gowns with a mantle folded over one shoulder, men in turbans and tunics in a 12th to 13th-century scene at Dongola; the horned crown is the king's alone, so no soldier wears it [41]; Ethiopia: long-lance spears, bows, swords rarer, **"narrow and long shields"**, fine clothes at court [42].

### 3.10 `swahili_southern`

**Two marks:** tall hide or palm shields with bare shoulders above a bright wrapped cloth (inland), and white gown and small cap with a spear (coast).

| | one period |
|---|---|
| Levy | B4 cotton from waist to knee, H1, broad spear or bow, no shield |
| Regular / half | B4 and a shoulder cloth, S6 or S11, spears, hide cape on inland men |
| Regular / full | none in data |
| Elite / full | quilted or double cotton coat to the knee [U] below; coast: long white gown, sleeveless coat over it, H9; inland: wide cloth, copper armlets, leopard-pattern cape only on one leader; S6 |

- **Mounts:** none. The data has no horse here; keep it so.
- **Realm:** the wrap itself (it is the largest cloth), shield centre line, turban end.
- **Colours:** LINEN · 56,66,104 · 150,58,44. Skin 110,74,52 to 54,38,30.
- **Swaps:** `swahili` gown, cap or turban, swords for patricians. `southern_bantu` wraps, beads and copper at neck, axe or spear; S6.
- **Evidence:** Kilwa 1505: enslaved men in one cotton cloth from waist to knee, free and wealthy men in two cloths, one to the feet, one on the shoulders; bows with large arrows, good pikes, few swords, **strong shields of palm leaf bound with cotton**; Mombasa townsmen in gowns and turbans [43]. Mapungubwe: glass beads, gold for the few, iron axes and arrowheads, cloth from the coast [44]. Shield shape inland and any quilted armour are [U]. No Zulu-period dress.

### 3.11 `south_asia`

**Two marks:** slim bare-chested men in a white pleated dhoti with small round shields, standing round elephants; topknots and compact turbans in strong colour.

| | 1000 to 1299 | from 1300 |
|---|---|---|
| Levy | B4 dhoti to the knee, H16 or small wrap, spear or bow, no shield | same |
| Regular / half | dhoti and crossed chest bands, H16 with band, S4 | north: short coat to mid-thigh, H9; south: as before |
| Regular / full | thick textile coat to mid-thigh [U], low rounded helmet, S4 | mail shirt under coat, H4 low, S4; quilted horse |
| Elite / full | same with jewelled belt, S4 with bosses, parasol near the leader | mail, patterned coat, H4 gilt or H9; S4 |

- **Mounts:** 1.45 m horse, curved ears, arched neck, beaded collar. **Elephant** 104,98,94, pale pink-grey at ears and trunk: driver on the neck and two to four men in a low open frame on a big cloth; `elite` adds a mail or plate face and side flaps. No tall castle towers.
- **Realm:** elephant cloth (the best flag in the game), turban or sash, shield face, dhoti border.
- **Colours:** 212,200,170 · 186,108,50 saffron-orange · 140,46,44. Skin 178,126,88 to 84,56,42.
- **Swaps:** `dravidian`: bare chest throughout, hair knot to one side. `north_indian`: shoes and tighter drawers, coats after 1200; Rajput riders.
- **Evidence:** Chola regiments of archers, horse, elephants, guards; the page says nothing of dress [45]. Hoysala guards and costly imported horses [46]. Ghaznavid elephants in iron helmets and scale, towers with archers on Chola elephants, ear flaps in the Delhi Sultanate [47]. Mail came with the Turks in the late 12th century [9]. Dress is **[U]**: a 2024 study in *Arms & Armour* of Hoysala carvings was found but not read; its summary says armour is very rarely shown in non-Islamic art of medieval India.

### 3.12 `east_asia`

**Two marks:** helmets that flare wide at the neck over long skirted armour coats, and dense straight ranks of crossbows and long staff weapons.

| | 1000 to 1369 | from 1370 |
|---|---|---|
| Levy | B2 short jacket, trousers, leggings, cloth head-wrap or topknot; spear or bow | same, H13 |
| Regular / half | short lamellar on the chest over a coat, H13 or H14; crossbow or halberd; S7 in the front rank | studded cloth coat to the knee (rivets inside), H13 or H14 |
| Regular / full | B5 lamellar coat to mid-shin, H14, plume, long blade | B5 studded coat in strong cloth, H14 with tall spike |
| Elite / full | B5 lamellar, gilt edges, shoulder guards, cloth over armour; horse in lamellar | studded coat, gilt H14, tall plume |

- **Mounts:** 1.36 to 1.42 m, stocky; bay and dun; clipped mane, round saddle flaps, realm flaps and red tassels.
- **Realm:** period 1: cloth under the armour, plume, edges, shield. Period 2: the studded coat itself, which is the widest realm area of any group.
- **Colours:** 108,92,76 · 140,48,42 · 54,62,74. Skin 226,182,142 to 186,138,100.
- **Swaps:**
  - **`japanese` (needed):** full: ō-yoroi, a boxy laced skirt in four panels with two large flat shoulder boards (sode), H14 very wide, bow taller than the man held below its middle; lacing in realm colour. From 1370: closer haramaki. Half: dō-maru, bare shins, H1 cap. Levy from 1460: H13 and long spear. **No hand shields**; standing shields for the archers.
  - `korean`: robe-like lamellar or cloth armour in white, red or purple; from 1400 brimmed helmet.
  - **`tibetan` (needed; Tangut):** lamellar coat to the knee, tall eight-plate helmet with plume tube, sheepskin coat off one shoulder for the levy, S4 cane.
  - `chinese` halberds and crossbows; officers only with wing-shaped helmet ornaments.
- **Evidence:** Song armour mostly lamellar with lamellar skirts, winged helmets for some; Liao heavy cavalry as core; studded coats dominant in the Ming north; leather and rattan in the south [35]. A long Song infantry armour of more than 1,000 plates, about 30 kg, heavy neck guard and plume, staff weapons (hobby page, weak) [48]. Japan: ō-yoroi for mounted elites, dō-maru on foot, haramaki from the late Kamakura, mounting demand in the 14th century, silk lacing [49]. Korea: [50]. Shield screen of the Yuan army in 1274 [51]. Hand-guns by 1288 in China, 1377 in Korea [52].

### 3.13 `southeast_asia`

**Two marks:** bare torsos and short wrapped cloth with very long narrow shields held upright in a fence, and elephants with parasols.

| | one period |
|---|---|
| Levy | B4 cloth drawn between the legs, H16 or H15, spear, no shield |
| Regular / half | same with crossed bands or short jacket, close-cropped or knotted hair; S8, spear |
| Regular / full | only elephant crews in data: scale vest over B4, low helmet |
| Elite / full | scale vest and gilt chest plate, patterned wrap, low crown-like helmet; **red cap** for `malay_javanese_bhayangkara`; S8 or S4 |

- **Mounts:** elephant as 3.11 but leaner harness: one fighter standing or sitting on a small saddle, driver, sometimes a parasol; `mainland_sea_elephant_ballista` adds the double crossbow. Ponies 1.25 m for `mainland_sea_pony_riders`.
- **Realm:** S8 face (a tall stripe), waist cloth and its hanging end, parasol, elephant rug.
- **Colours:** 168,112,58 · 126,44,40 · 60,70,66. Skin 196,144,102 to 118,78,54.
- **Swaps:** `vietic`: B2 short jacket, trousers, H15 or wrap, crossbow; closer to 3.12. `malay_javanese`: sarong, keris, S4 and S5; scale vest for regulars. `mainland_sea`: S8, rope-knotted hair.
- **Evidence:** a Chinese visitor in 1296 saw Khmer soldiers **bare and barefoot with lance and shield**, no bows or helmets, while temple reliefs (Angkor Wat, Bayon) do show helmets, bows and double crossbows on elephants; red parasols for ministers [53]. Java: levies bare-chested in a wrap, scale armour for regular foot, chest plates for the great, steel helmet, red caps for the Bhayangkara [54, 55]. H15 on soldiers is weakly supported [U]: one man in five, never all, as today.

### 3.14 `mesoamerica`

**Two marks:** round shields with a hanging feather fringe, and tall crests or back standards on a few leaders above a crowd in plain white cotton.

| | 1000 to 1399 | from 1400 |
|---|---|---|
| Levy | B4 loincloth and knotted cloak, H1, spear, club or sling, S10 plain | same |
| Regular / half | B8 quilted vest, undyed; H1 with red cord; S10 | same |
| Regular / full | B8 to the thigh, feathered band, S10 fringed | same |
| Elite / full | B8, mosaic or cloth-covered helmet, short crest, cloak, S10 with device | one-piece feathered suit in one strong colour over B8, H17, **one** back standard in four figures |

- **Mounts:** none.
- **Realm:** shield face and fringe, suit, hip cloth, back standard.
- **Colours:** 210,202,182 · 42,112,92 quetzal green (the only bright green allowed) · 164,62,44. Skin 190,136,98 to 126,82,56.
- **Swaps:** `maya`: higher hair knot, long cotton ends, flexible shield of hide or mat rolled on the arm [U], spear-thrower. `central_mexican`: as table.
- **Evidence:** quilted cotton vests, usually hip length, in diamond stitching [56]; suits, round shields of wood or cane, feathered show shields, back standards for officers, hardwood helmets in animal or other form, ranks by captives [57]; Maya arms only, no dress [58]. These are late Aztec sources: **everything before about 1400 is [U]**. `docs/HISTORY_NOTES.md` left animal helmets out of portraits as easy to caricature; on the map use them only for `elite` from 1400, at most one man in three, in cloth and feather, never as living animals.

### 3.15 `andes`

**Two marks:** stiff square tunics in bold geometric blocks, worn as broad as they are long, with a small square shield that has a cloth hanging below it. Llamas beside the army.

| | one period |
|---|---|
| Levy | B7, H1 with sling as headband, sling or spear, no shield |
| Regular / half | B7 over quilted cotton, wooden cap helmet, star-headed mace or spear; S9 |
| Regular / full | none in data; use elite without gilt | 
| Elite / full | B7 patterned, H18 with crossways feather crest, metal chest and back disc 20 cm, fringes at knee and ankle; S9 |

- **Mounts:** none. Pack llamas, 1.1 m, cream, brown or pied, with a small load. They are not troops.
- **Realm:** lower half of the tunic, or every second square; shield face and apron.
- **Colours:** 158,50,44 cochineal · 196,158,84 · 48,42,40. Skin 190,136,100 to 128,84,58.
- **Swaps:** coast round shields and longer cotton; only one culture exists in the data.
- **Evidence:** tunics about 88 × 80 cm [59] and 98 × 78 cm [60], so nearly square; black-and-white chequer with a stepped red yoke, tied by Spanish writers to Inca army officials, 1400 to 1540 [59]; square shields in the highlands, round on the coast, star maces, slings, thick capes, wooden and officers' metal helmets [61]; Muisca guards: short hair, gold ornaments, feather bands, long shields and layered cotton mantles [62]. **The chequer is an Inca state pattern: do not put it on Tiwanaku or Sicán.** Their own soldiers' dress is [U]; use stepped and banded blocks.

### 3.16 `americas_oceania`

Three worlds that share nothing. One costume for all is the weakest point of the present game, so all three are needed.

| | `north_american` (and the group default) | `polynesian` | `caribbean_amazonian` |
|---|---|---|---|
| Two marks | hide mantle in rust red over one shoulder; hair roach or knot, long flat bow | broad-shouldered men in layered bark cloth and mats, long clubs on the shoulder, no shields, no bows | bare, short fringe of hair, cotton bands, very long bow, flat paddle-like club |
| Levy | hide breechcloth and leggings, H1, spear or bow | mat or bark-cloth wrap to the knee, H1, short spear or sling | breechcloth, H1, bow |
| Regular | plus mantle, shell disc at throat, club; S5 cane for `ao_shield_warriors` | plus thick girdle mat to mid-chest, long club or spear | plus cotton arm and leg bands, macana |
| Elite | plus copper plate in hair, feather mantle | plus red feather girdle edge, whale-tooth or shell neck piece; fine mat | plus feather band, woven belt |
| Realm | the mantle | wrap and girdle | arm bands, belt and a hip cloth wider than is attested |
| Cloth | 150,70,48 · 176,142,100 · 62,50,42 | 176,138,90 · 206,186,148 · 92,52,38 | 204,192,164 · 140,60,42 · 60,48,40 |
| Skin | 196,142,104 to 138,92,64 | 184,132,92 to 122,82,56 | 190,136,98 to 130,86,58 |

- **Mounts:** none. Dogs or canoes are out of scope.
- **Evidence:** men in the Southeast in red-dyed buckskin loincloth and shoulder cover, longbow, feather crowns for rulers, copper head ornaments, shell gorgets [63]; mostly 16th-century reports. Fiji: clubs and barbed spears as prestige arms, collected 1875 to 1880 [64]. That Polynesians went without shields rests on a search summary of ethnographies, not on an opened page [U]. Tongan dress of 1000 is [U]. Taíno page opened, nothing on warriors [65]; that column is [U] throughout.
- `chaco` wears this dress too and should not: cotton kilt and blanket, yucca sandals, S4 basketry shield [U]. Optional swap if `culture` is ever split.

## 4. The five pairs most easily confused

| Pair | Why | Cure |
|---|---|---|
| **Latin West and Norse, 1000 to 1199** | same tunic, same nasal helmet, same mail | The shield decides: every Latin shield S2, every Norse one S1, carried overlapping. Norse axes slant over shoulders, cloaks, a third of heads bare. Latin: many riders with pennons. (Early Latin round shields did exist; we give them up for clarity.) |
| **Latin West and Slavic** | kite shields, mail, plain wool | Slavic helmet tall and pointed with a mail ring covering the shoulders, so from above a dark disc with a bright point; coats belted and long; no surcoats. Latin from 1200: cloth over the mail, flat-topped helms, clothed horses. |
| **Arab and Sahelian** | light robes, turbans, camels, sand | Arab: robe to the shin, white turban on all, small round domed shield, coat-wearing riders. Sahel: bare arms and shoulders, heads mostly uncovered or in caps, tall hide shields, indigo blocks, quilted horses. Skin colour alone must never be the difference. |
| **Persianate and Steppe** | riding coats, pointed helmets, bows | Persianate: slim tall horses, saturated blue and red coats, small turbans, round shields on the arm, foot soldiers among them. Steppe: short thick horses with upright manes, earth colours, wide fur brims, no shields on light troops, loose spacing. |
| **South Asia and Southeast Asia** | bare torsos, wraps, elephants | South Asia: white or pale dhoti, coloured turban, small round shield, low frame with several archers on the elephant. Southeast: dark or red short cloth, bare or knotted heads, long narrow upright shields, single fighter and parasol on the elephant. |

Next in line: *Byzantine and Slavic* (shield strictly oval and uniform before 1150, lamellar glint, red cloth) and *Nile and Sahel* (toga-like white drape with a band and tall bows, against indigo gowns).

**Test without labels or flags:** grey out the realm colour and ask for the group from 19-point pictures at 45, 60 and 75°. If a pair fails at 75°, fix the plan view (shield, hat, mount) and not the face or armour.

## 5. Build order and cost

1. Shields and headgear first: they carry most of the recognition at 15 to 75. Twelve shields and nineteen heads serve all groups.
2. Bodies B1 to B4 first, as most units stand in them; B5 and B6 next; B7 and B8 last.
3. Mounts: three horse builds (steppe, light, heavy), two camels, one elephant with two harnesses, one llama.
4. Group order: `latin_west`, `arab_andalusi`, `steppe`, `east_asia`, then those that must be told apart from them: `norse_gaelic`, `slavic_carpathian`, `sahelian`, `persianate_turkic`, `south_asia`, `southeast_asia`, `byzantine_caucasus`, `nile_horn`, `andes`, `mesoamerica`, `americas_oceania`, `swahili_southern`.
5. If time runs out, drop period changes in this order: `mesoamerica`, `south_asia`, `norse_gaelic`, `slavic_carpathian`, `byzantine_caucasus`. Never drop the plate step of `latin_west` or the eight needed swaps.

Agents use the same bodies without armour. An agent never wears a helmet or a shield.

## 6. For `docs/HISTORY_NOTES.md`: uncertain choices

Copy this section at the join, under "Soldiers on the map (January 2027)".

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
- **[U] Mesoamerica before 1400** is drawn from Aztec-age sources. Feathered suits start at 1400. This goes a little beyond the portrait decision to leave animal helmets out; the owner may prefer feather crests only.
- **[U] Tiwanaku and Sicán soldiers.** Inca sources are 500 years younger. No Inca chequer.
- **[U] Tonga, Cahokia, Chaco and the Caribbean.** Reports are from 1500 to 1900. Chaco should have its own dress.
- **Realm colour is invention.** Few armies of the age wore one colour. It stands on shields and cloth so that the player can read the map.

## 7. Pages opened

Opened on 2 January 2027 and read through a page reader that returns extracts; long articles were read in part. W = Wikipedia, English.

1. W *Almogavars* · 2. W *Landsknecht* · 3. W *Kite shield* · 4. W *Heater shield* · 5. W *Surcoat* · 6. W *Great helm* · 7. W *Kettle hat* · 8. W *Gambeson* · 9. W *Mail (armour)* · 10. W *Battle of Visby* · 11. W *Gothic plate armour* · 12. W *Bayeux Tapestry* · 13. W *Viking Age arms and armour* · 14. W *Housecarl* · 15. W *Gallowglass* · 16. W *Kern (soldier)* · 17. The Red Kaganate, "Icon helmets", oocities.org/kaganate/helmicon.html (enthusiast page after Kirpichnikov) · 18. W *Hussar* · 19. W *Hussite Wars* · 20. W *Byzantine battle tactics* (flagged for poor sourcing) · 21. W *Byzantine army (Komnenian era)* · 22. W *Kallawtah* · 23. W *Mamluk Sultanate* · 24. W *Fatimid army* · 25. W *Almoravid dynasty* · 26. W *Adarga* · 27. W *Catalan Atlas* · 28. Rawi Magazine, "Turbans and Textiles", rawi-publishing.com/articles/turbans_textiles · 29. W *Seljuk stucco figures* · 30. W *Ghilman* · 31. W *Daylamites* · 32. W *Mail and plate armour* · 33. W *Turban helmet* · 34. W *Mongol military tactics and organization* · 35. W *Chinese armour* · 36. W *Mirror armour* · 37. W *Military of the Mali Empire* · 38. W *Songhai Empire* · 39. W *Kanem–Bornu Empire* · 40. W *Military of ancient Nubia* (its section on the Christian kingdoms) · 41. African History Extra, "Self-representation in African art: the wall paintings of medieval Nubia", africanhistoryextra.com · 42. W *Amda Seyon I* · 43. Fordham Internet Sourcebooks, the 1505 account of Kilwa and Mombasa, sourcebooks.web.fordham.edu/mod/1505mayr.asp (**primary source**) · 44. W *Mapungubwe* · 45. W *Chola military* (flagged as possibly machine-written) · 46. W *Hoysala Kingdom* · 47. W *War elephant* · 48. Dragon's Armory, "Song Dynasty Heavy Infantry Armor", dragonsarmory.blogspot.com (hobby page) · 49. W *Japanese armour* · 50. W *Korean armour* · 51. W *Mongol invasions of Japan* · 52. W *Hand cannon* · 53. W *Khmer Empire* · 54. W *Majapahit* · 55. W *Karambalangan* · 56. W *Ichcahuipilli* · 57. W *Aztec warfare* · 58. W *Maya warfare* · 59. **Dallas Museum of Art**, black-and-white checkerboard tunic, on artsandculture.google.com · 60. **LACMA**, "The Andean Uncu", lacma.org/andean-uncu · 61. W *Inca army* · 62. W *Muisca warfare* · 63. W *Mississippian culture* · 64. **Museum of Archaeology and Anthropology, Cambridge**, "Fiji weapons", maa.cam.ac.uk/Fiji-weapons · 65. W *Taíno*

Also opened, with nothing of use or only background: W *Druzhina*, *Makuria*, *Alodia*, *Kilwa Sultanate*, *Seljuk Empire*, *Delhi Sultanate*, *Liao dynasty*, *Pavise*, *Jinete*, *Norman conquest of England*, *Yoruba people*; thezay.org on Mamluk dress.

**Worth reading next** (found, not opened): the Met's essays "Fashion in European Armor" and *Warriors of the Himalayas*; the 2024 *Arms & Armour* article on Hoysala armour; Mayer's *Mamluk Costume*; the British Museum's Sudanese quilted armour (Af1899,1213.2).
