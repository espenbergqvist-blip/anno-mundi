/**
 * The iconic religious building of every town that has one, a line for each (display only: scenery,
 * without any effect in the game):
 *
 *   town | years | place | building | wonder | faiths
 *
 * - years: the first in which it stood finished (or its first part in use) and the last, each left out
 *   if it stood already in 1000 or still in 1500. `~`: a town that keeps its faith keeps the building.
 *   Before its year a town shows its earlier line, or else the ordinary house of worship.
 * - place: `c` the heart of the town, `n` `se` … that side of it, `o` outside it (`on`, `osw` …), `h` its shore.
 * - building: a text for sacredKits.ts, `@` one made by hand (sacredHand.ts), `=` the model of a wonder.
 * - wonder: `@` the building is that wonder, `<` it stood on its ground before.
 * - faiths: it stands only in a town of these (letters below), where it came with a change of faith.
 *
 * Sources and how far each year was checked: docs/mockups/mapnames/monuments_1.json to _3.json. The
 * sides of town and the forms are model knowledge [U].
 */
export const FAITHS: Readonly<Record<string, readonly string[]>> = {
  'L': [
    'latin_christianity'
  ],
  'O': [
    'eastern_orthodox',
    'miaphysite',
    'church_of_the_east'
  ],
  'M': [
    'sunni_islam',
    'shia_islam',
    'ibadi_islam'
  ],
  'H': [
    'hinduism',
    'jainism'
  ],
  'B': [
    'buddhism',
    'chinese_religion',
    'shinto_buddhist'
  ],
  'Z': [
    'zoroastrianism'
  ]
};

/** Europe. */
const EU = `
rome|360-1505|ow|@peter
rome|324-|se|ch L15 W8 H4.2 t atr #cream s1h16 row1 dom7
venice|836-1093|c|do W6 H3 #brick *tile|<st_marks
venice|1094-|c|=st_marks
venice|1008-|one|ch L12 #brick cf30 aps3
palermo|831-1071~|c|mo W15 D12 H3 d3 #sand *red mq10@fr||M
palermo|1072-1184|c|mo W14 D10 H3 R7 d0 #sand mq10@fr||L
palermo|1185-|c|ch L17 W6.2 H4.6 t bat aps3 w2f17 e2f15 #sand||L
cordoba|786-1235~|c|=great_mosque_cordoba||M
cordoba|1236-|c|=great_mosque_cordoba||L
leon|1073-1254|c|ch L13 H4 w1h20 #sand
leon|1302-|c|ch L18 g t rose w2n17 #sand
paris|600-1181|c|ch L12 H3.8 w1f18|<notre_dame
paris|1182-1249|c|ch L17 W7.6 H6.4 g ^lead|@notre_dame
paris|1250-|c|=notre_dame
paris|1248-|w|ch L8 W3 H7.4 g xn13/30 ^slate
paris|1144-|on|ch L13 g rose w2f17 ^lead
aachen|805-|c|@aachen|@palatine_chapel
winchester|648-1092|c|ch L11 H3.6 w1h22 aps3
winchester|1093-|c|ch L21 W6 H4.2 t xf15 ^lead
dublin|1030-|c|ch L10 H3.8 t xb18 #stone ^slate
hedeby|850-|c|tb ^thatch
gniezno|977-1341|c|ch L12 H3.8 w2h19 #stone
gniezno|1342-|c|ch L14 g w2h21 #brick
kyiv|996-1240|n|do W6.4 H4 n5 #brick bell6
kyiv|1037-|c|=saint_sophia_kyiv
kyiv|1078-1240|os|do W5 H4.4 #white *gold +wall1.4
novgorod|989-1049|c|do W5 H4 n13 onion #wood *wood|<novgorod_detinets
novgorod|1050-|c|do W7.8 H6.2 n5 onion #white|<novgorod_detinets
novgorod|1130-|os|do W4.4 H6.4 n3 #white +wall1.2
ohrid|1056-|c|ch L11 W6.4 H3.4 #brick front dom10 e2h12
ohrid|893-|sw|do W4 H2.8 #brick *tile +hill1.6
thessaloniki|634-1492~|c|ch L14 W8 H4 t #brick||O
thessaloniki|400-|e|ro r3.6 h5 #brick k30
bari|1089-|n|ch L12 W6 H5 t rose w2f13 #white
bari|1064-|c|ch L11 W5.4 H4.6 t dom11 cf26 #white
skopje|1164-|osw|do W3.6 H2.8 n5 #red *tile +hill1.8
skopje|1492-|c|ot W5 H3.4 mt9@fr||M
sredets|550-|c|ch L12 W6.4 H4 t dom12 *tile #rust ^tile
sredets|400-|w|ro r2.4 h3 dome #rust *tile
sredets|1000-|osw|do W3 H3 #rust *tile +hill1.6
zara|850-|c|ro r2.8 h6.4 ring aps3 #pale k40
zara|1285-|e|ch L11 H4.2 str front rose cf24 #white
toledo|999-|n|to w2.6 T80 four #brick *brick
toledo|1205-1410|w|ch L7 W5 H2.4 hall #brick ^tile
toledo|1300-|c|ch L18 W8 H5.6 g rose s1n26 ^tile #sand||L
seville|1182-1247~|c|mo W18 D17 H3 R11 d0 #brick mq17@br|<giralda|M
seville|1248-1466|c|mo W18 D17 H3 R11 d0 #brick mq17@br|@giralda|L
seville|1467-|c|=giralda||L
valencia|1238-1261|c|mo W12 D11 H2.8 R7 d0 #sand mq8@fr||L
valencia|1262-|c|ch L14 H5 g dom14 s1f24/40 #sand *tile||L
zaragoza|1121-|c|ch L12 W8 H4.4 hall flat #brick str xo17 s1h26/22 *greenTile ^tile||L
cologne|873-1248|c|ch L16 W6.6 two t w2k18 xk15 ^slate|<cologne_cathedral
cologne|1322-|c|ch L10 W7.5 H7.5 g ^slate s1f8/40|@cologne_cathedral
cologne|1172-|e|ch L9 W5 t xs25/60 e2k22 ^slate
mainz|1036-|c|ch L18 W6.6 H4.8 two t xk20 w2k17 e2k18 #red ^slate
magdeburg|955-1207|c|ch L12 two t w2h15
magdeburg|1363-|c|ch L18 g t w2n17 ^copper
regensburg|700-1319|c|ch L12 W5.6 H3.6 w2h17 ^slate
regensburg|1320-|c|ch L15 g W7 H6.6 rose w2f12 ^slate
pavia|1155-|c|ch L11 W6.4 t front xo13 #sand
pavia|1497-|on|ch L13 t xo21 row1 clo #rust ^tile
polotsk|1066-|c|do W6.4 H5 n5 str #red||O
smolensk|1150-|c|do W6 H5.4 #white +hill1.6||O
smolensk|1194-|w|do W3.4 H6 porch #red||O
orleans|1000-|c|ch L16 two t w2f17 ^slate
laon|1230-|c|ch L17 g t rose w2o19/28 t2o21/26 xf12 ^slate +hill2.4
london|604-1086|c|ch L12 H3.6 w1h17
london|1240-|c|ch L21 W6.8 H6 g t rose xn34/40 ^lead
london|1065-|ow|ch L16 H5 g t xf12 ^lead clo
london|1087-1239|c|ch L17 t w2f13 xh13 ^lead
canterbury|1077-1183|c|ch L16 t w2h18 xf15 e2h13
canterbury|1184-|c|ch L20 W6.4 g t xf24 w2h15 e2h12 ^lead
york|1100-1471|c|ch L18 t xf16 w2f13 ^lead
york|1472-|c|ch L20 W7.4 g t rose w2f19 xf17/60 ^lead
lund|1145-|c|ch L14 H4.4 t w2h21 #stone ^lead
santiago|900-1121|c|ch L10 H3.6 w1h17 #sand|<santiago_cathedral
santiago|1122-|c|=santiago_cathedral
nidaros|1031-1089|c|tb S130|<nidaros_cathedral
nidaros|1090-1299|c|ch L13 t xh18 #stone ^slate|<nidaros_cathedral|L
nidaros|1300-|c|=nidaros_cathedral||L
sigtuna|1150-|c|ch L8 W4 H3.4 xh15/80 w1h14 #stone||L
skara|1150-|c|ch L11 H4 w2h17 #stone ^slate||L
esztergom|1010-|c|ch L14 aps3 w2h20 +hill2
krakow|1000-1363|c|ch L11 two w2h18 #pale +hill2
krakow|1364-|c|ch L12 g rose W6.4 s1n24 e2h17 #brick +hill2
prague|930-1384|c|ch L11 two w2h20 #cream +hill2
prague|1385-|c|ch L10 W7.2 H7.6 g s1n17/44 ^slate +hill2
prague|1270-|n|ch L6 W3.6 H3 hall #dark ^tile
rouen|1063-|c|ch L18 g t rose w2f19 xn23 ^slate
pamplona|1127-|e|ch L13 clo w2h15 #sand
barcelona|1058-1383|c|ch L12 aps3 s1f19 #sand
barcelona|1384-|c|ch L15 W8 H6 hall flat t2f19/26 xo12 #stone ^cream
barcelona|1383-|e|ch L12 W7.4 H5.4 hall flat front rose w2f13/22 #sand ^cream
naples|1314-|c|ch L15 g t w2h13/22 #honey ^tile
scone|1120-|c|ch L12 t xh16 #red ^slate
cashel|1134-|c|ir h9.4 cross +rock3.4
limerick|1194-|c|ch L10 W6 bat w1b22 #stone ^slate
girona|1038-|c|ch L11 s1f26/30 #stone +hill2.2 +stair
knin|900-|o|ch L7 W3.4 H2.6 w1h20 #stone
salerno|1084-|c|ch L14 W6.4 atr c2 cf27 #cream
aberffraw|1150-|c|ch L6 W3 H2.6 #stone ^slate
thingvellir|1020-|c|tb S80 turf
bolghar|1236-|c|mo W10 D10 H2.8 d0 fort mr10@f #white
bilar|920-1236|c|mo W10 D12 H2.4 d0 R4 mr6@f #wood ^wood
szekesfehervar|1038-|c|ch L17 W7 w2h19 e2h19 #cream
milan|386-|w|ch L11 W5.8 atr s1h19 #brick xo12
milan|836-1385|c|ch L13 W7 t cf22 #brick|<milan_cathedral
milan|1418-|c|ch L14 W9 H7 g ^lime #white|@milan_cathedral
verona|1138-|w|ch L12 W5.8 str front rose cs24 #sand
brescia|1100-|c|ro r4 h3.6 ring dome #stone *lead
turin|1498-|c|ch L12 front dom12 pt cf23 #white
genoa|1118-|c|ch L13 str front rose s1f20 dom9 #white
parma|1106-|c|ch L14 t front dom13 cn24 *copper #sand
parma|1196-|ne|ro r2 h5.6 s8 k14 #rose
modena|1184-|c|ch L12 front rose cn34 #white
bologna|1000-|e|ro r2.4 h3 s8 ring bell6 #brick
bologna|1479-|c|ch L18 W10 H6.4 hall #rust rose
padua|1310-|s|ch L14 W6.4 dom12 row4 pt e2n24 front #brick
aquileia|1031-|c|ch L14 t cn38 #cream
ravenna|547-|nw|@vitale
ancona|1189-|n|ch L11 t dom12 #cream *lead +hill2.2
florence|1059-|e|ro r3 h3.4 s8 k34 str lan #white
florence|1000-1379|c|ch L10 cf22 #cream|<florence_dome
florence|1380-1435|c|@florenceNoDome|@florence_dome
florence|1436-|c|=florence_dome
pisa|1118-|c|@pisa
pisa|1372-|e|=leaning_tower
spoleto|1198-|e|ch L11 front rose s1n26 #cream
gaeta|1106-|c|ch L10 cs26 *greenTile #sand
benevento|762-|e|ro r2.8 h2 s10 ring k24 #sand
benevento|1279-|c|ch L12 front cf17/40 #cream
larino|1319-|c|ch L10 front rose cf17 #sand
potenza|1200-|c|ch L10 t cf18 #cream
trani|1143-|h|ch L11 W5.6 H6.6 t aps3 cn27 #white
taranto|1071-|c|ch L11 dom9 cf17 #sand||L
otranto|1088-|c|ch L11 W6 front rose cf15 #sand||L
rossano|950-|oe|do W3.4 H2.4 n5 #sand *tile
catanzaro|1121-|c|ch L10 cf18 #cream||L
messina|1150-|n|ch L7 W4 H3.6 str dom8 #sand *red||L
messina|1197-|c|ch L15 aps3 cn23 str #cream||L
syracuse|878-1085~|c|@doric||M
syracuse|1086-|c|@doric||L
agrigento|600-|os|=temple_of_concord
agrigento|1099-|c|ch L12 s1f19/40 #sand +hill2||L
enna|1310-|c|ch L12 aps3 t w1f16 #sand||L
cagliari|1119-|oe|ch L9 t dom12 #sand *sand
cagliari|1258-|c|ch L11 front str cf19 #white +hill1.8
torres|1080-|c|ch L14 W5.6 two #sand ^lead
tharros|600-|c|do W4 H2.4 #sand *sand
mariana|1119-|o|ch L9 H3.4 str #sand
split|650-|c|ro r3 h4 s8 k40 bell13 #white
ragusa|1150-|c|ch L10 aps3 dom13 #white
bar|1100-|c|ch L9 cf16 #stone
senj|1169-|c|ch L9 aps3 cf21 #brick
ras|900-|c|ro r2.4 h3 s8 k50 +hill1.6 #stone
ras|1170-|on|ch L8 W4 H3.4 w2h20 dom9 #stone *lead +hill2.4
ras|1265-|ow|do W4.2 H4.4 porch bell8 #white +wall1.1
vidin|1200-|c|do W3.6 H3 #rust *tile
kastoria|1000-|c|do W2.4 H5.2 #rust *tile
preslav|907-|s|ro r3 h3.4 ring dome #white *gold
philippopolis|1083-|os|do W3.8 H3 #rust *tile +wall1.2 +hill2
adrianople|1414-|c|ot W8 H3.6 d3 mt9@fl mt11@br||M
adrianople|1447-|n|ot W8 H4 court mt14@bl mt11@br mt9@ff||M
serres|1100-|c|ch L12 W6.4 #rust ^tile
berroia|1070-|c|ch L14 W6 t #rust
larissa|985-|c|ch L10 W6 H3 #rust +hill1.6
thebes|872-|o|do W4.4 H3 #stone *tile
patras|900-|w|ch L9 dom9 #stone *tile
monemvasia|1150-|c|do W4.6 H3.4 #sand *tile +rock3.6
ioannina|1292-|h|do W3 H2.4 porch #stone *tile
corfu|1000-|s|do W4 H3 n3 str #rust *tile
chandax|961-|c|do W4.6 H3.4 #sand *tile
cherson|600-1399|h|ch L12 W6 H3.4 #white
korchev|757-|c|do W4 H3.6 str #red *lead
veszprem|1001-|c|ch L11 w2h18 #stone +rock2.6
gyor|1100-|c|ch L11 w1h20 e2h12 #cream
pecs|1064-|nw|ch L13 w2h22/26 e2h22/26 #white
nitra|1100-|c|ch L9 w1h18 #cream +hill2.4 +wall1.4
bratislava|1452-|w|ch L12 W7 hall w1n26 #stone ^tile
csanad|1030-|c|ch L10 w2h15 #cream||L
gyulafehervar|1100-|c|ch L13 t aps3 s1h22/36 #pale||L
chernihiv|1040-|c|do W6.4 H4.6 n5 #white bell7
pereiaslav|1089-|c|do W5.4 H4.4 #red porch
volodymyr|1160-|c|do W5.4 H5 #brick *gold
turov|1150-|c|do W4.8 H4 #red
peremyshl|1020-|c|ro r2 h3 k60 #stone ^wood +hill2||L
rostov|1231-|c|do W5.4 H5.4 n5 #white onion||O
murom|1096-|h|do W4 H4 #white +wall1.2||O
ladoga|1200-|c|do W3.6 H5 #white onion||O
pskov|1199-1366|c|do W5 H4.6 #stone||O
pskov|1367-|c|do W5 H7 #white n3 onion||O
pskov|1156-|w|do W4.2 H2.4 #white *wood||O
tarbatu|1300-|c|ch L16 W7 g w2h19 #rust +hill1.8||L
turku|1300-|c|ch L14 W6.8 hall w1h20 #rust||L
ribe|1134-|c|ch L14 t s1f29/44 dom10 #sand *lead
aarhus|1300-|c|ch L20 W6 H5 t w1s20 #rust ^lead
odense|1300-|c|ch L14 g W6.4 #rust ^tile s1h13
roskilde|1280-|c|ch L16 H5.4 t w2h16 #rust
visby|1225-|c|ch L12 W6.6 hall w1k25/44 e2k23/22 #pale ^tile||L
vasteras|1271-|c|ch L13 w1s24 #rust||L
giske|1150-|c|ch L6 W3 H2.6 #white ^wood||L
alrekstad|1180-|c|ch L11 w2h21 #stone ^slate||L
tonsberg|1100-|c|ch L8 #stone xh17 +hill2.6||L
hamar|1200-|c|ch L12 t xh20 #stone ^slate||L
bjarkoy|1250-|c|tb||L
tinganes|1300-|os|@roofless||L
norwich|1145-|c|ch L20 W5.6 t xn26 ^lead clo
lincoln|1092-1310|c|ch L15 front w2h18 #pale +hill2|<lincoln_cathedral
lincoln|1311-|c|=lincoln_cathedral
nottingham|1086-|c|ch L10 t xf17 #sand +hill1.4
oxford|1180-|c|ch L12 t xn14/60 clo #honey
gloucester|1100-|c|ch L15 t xf17 ^lead #honey
chester|1092-|c|ch L14 t xh15 clo #red
bath|1100-|c|ch L17 t xh14 #honey
exeter|1133-1399|c|ch L14 t2f22/50 #pale
exeter|1400-|c|ch L18 g t2f17/50 rose ^lead
durham|1133-|c|=durham_cathedral
carlisle|1133-|c|ch L13 t xf15 #red
govan|900-|c|ch L5.6 W3 H2.4 #stone ^thatch
peel|1230-|c|ch L8 t xb18 #red ^slate +rock2
iona|1203-|c|ch L8 t xb15/60 #stone ^slate clo
st_andrews|1130-|ne|ch L5 W2.8 H3.4 w1f34/90 #stone
st_andrews|1318-|c|ch L22 W5.8 t xf14 w2n15/18 #sand ^slate clo
edinburgh|1124-|c|ch L10 W6.6 t xf19 #dark ^slate
forres|900-|oe|sl h7 #red
thurso|1125-|h|ch L6 W3 H2.6 s1h22/50 #stone ^slate||L
birsay|1100-|h|ch L5.4 W2.8 H2 #stone ^thatch||L
st_davids|1200-|c|ch L14 t xf17 #rose ^slate
llanbadarn|1257-|c|ch L9 t xh21/70 #stone ^slate
cork|700-1199|c|ir h8
waterford|1096-|c|ch L11 aps3 w1b19 #stone ^slate
kildare|1223-|c|ch L9 t xb19/60 #stone ^slate crk34
ferns|1230-|c|ch L9 xb16 #stone ^slate
kells|807-|c|ir h8.4 cross
armagh|445-|c|ir h8.5
downpatrick|1183-|c|ch L9 w1b17 #stone ^slate +hill2
bruges|900-|c|ro r3.4 h3 s8 ring k90 #stone ^slate
bruges|1465-|s|ch L13 W6.4 g s1s34/40 #rust ^slate
ghent|942-|c|ch L12 w1h20 #stone ^slate
ghent|1250-|w|ch L12 g t w2k13/16 xh25/60 #stone ^slate
arras|667-|c|ch L14 two t w2h18 xh15 ^slate
tournai|1171-|c|ch L16 t xh15 t2s25/28 e2s24/28 #stone ^slate
liege|1250-|c|ch L17 g t s1n24 w2h16 ^slate
utrecht|1023-1253|c|ch L13 t w2h17 #stone
utrecht|1382-|c|ch L10 W7 H6.6 g co40/36 ^slate
vlaardingen|1164-|c|ch L9 w1h18 #stone ^slate +hill1.2
trier|1196-|c|ch L14 W7 two t w2k19/34 e2h18 #sand ^slate
metz|1040-1379|c|ch L13 two t w2h18 #honey
metz|1380-|c|ch L16 W6.4 H8 g rose t2h15/26 #honey ^slate
verdun|1147-|c|ch L14 two t w2h19 e2h19 #pale
bremen|1100-|c|ch L14 two w2h20 #stone ^copper
hamburg|1329-|c|ch L15 W8 hall w1n25 #rust ^copper
hildesheim|1022-|n|ch L13 two t xh18 t2k19/22 #cream
hildesheim|1020-|c|ch L12 w1h17/90 dom8 #sand *gold
goslar|1051-|c|ch L12 t w2o19 xo15 #stone ^slate
merseburg|1021-|c|ch L12 two t w2n20/20 e2n20/20 #stone ^slate
meissen|1410-|c|ch L13 W6.6 hall s1n20 #dark ^tile +hill2.2
bautzen|1221-|c|ch L12 W7 hall s1h25 #stone ^tile||L
erfurt|1154-|c|ch L10 W6 g t2n26/30 xn24/30 #sand ^slate +hill1.8 +stair
fulda|819-|c|ch L17 W6 two t w2h15 #cream
wurzburg|1075-|c|ch L16 two t w2k21/24 e2k21/24 #cream
speyer|1061-|c|ch L19 W6.4 H5 t dom13 w2k20/22 e2k21/22 #red ^copper *copper
strasbourg|1100-1274|c|ch L14 two t w2h14 #red|<strasbourg_minster
strasbourg|1275-1438|c|ch L17 W7 g rose t w2f17 #red ^slate|@strasbourg_minster
strasbourg|1439-|c|=strasbourg_minster
constance|1089-|c|ch L14 t w2h17 clo #sand
augsburg|1065-|c|ch L15 two e2s23/22 #cream
passau|1000-|c|ch L12 w2h17 #cream
salzburg|774-|c|ch L16 W8 t w2h18 xo16 #pale
melk|1089-|c|ch L10 w2h16 clo #cream +rock3.4
trento|1309-|c|ch L13 t rose s1h20 xo14 #rose
poznan|968-|c|ch L12 w2h19 #stone
wroclaw|1272-|c|ch L15 W7 g w2h20 #rust ^tile
glogow|1120-|c|ch L10 w1h19 #rust
kolobrzeg|1321-|c|ch L14 W8 hall w1h19/110 #rust||L
gdansk|1361-|c|ch L17 W9 H5.6 hall t w1b20/50 e2n15/16 #rust||L
plock|1144-|c|ch L12 t dom10 w2h18 #pale *lead +hill1.8
sandomierz|1360-|c|ch L11 W6 g #rust xn14/30 +hill1.6
arkona|-1168|c|@arkona
brandenburg|1200-|c|ch L14 s1h19 #rust||L
starigard|1160-|c|ch L10 w1h17 #rust||L
ratzeburg|1220-|c|ch L12 t w1h18/70 #rust||L
plzen|1000-|c|ro r1.8 h2.8 k70 #white ^wood +hill1.8
olomouc|1131-|c|ch L12 w2h20 t #cream +hill1.8
reims|1000-1274|c|ch L13 two w2h16
reims|1275-|c|ch L19 W7 H6.6 g t rose front w2f17/32 ^lead
amiens|1270-|c|ch L18 W7.4 H7.8 g t rose w2f13/32 xn14/26 ^slate
chartres|1000-1219|c|ch L15 H4.4 w2h18 ^slate|<chartres_cathedral
chartres|1220-|c|=chartres_cathedral
sens|1164-|c|ch L15 g rose s1f18/36 ^slate
troyes|1240-|c|ch L14 g W7.4 t H6.6 rose ^slate
dijon|1016-|c|@benigne
cluny|1000-1129|c|ch L12 t xh18 w2h14
cluny|1130-|c|ch L22 W7.6 H5 t w2h17 xo19 t2o20/28 e2h15 ^slate #cream
bourges|1324-|c|ch L18 W9 H6.6 g rose w2f13/28 ^slate
tours|900-1013|c|ch L10 w1h18
tours|1014-|c|ch L16 t w2h18 xh17 t2h18/28 ^slate
angers|1240-|c|ch L14 W5.6 t w2n16/30 ^slate
le_mans|1254-|c|ch L16 H7 g t t2f14/40 #sand ^slate
bayeux|1077-|c|ch L15 g t w2n18 xf15 ^slate
avranches|1085-|h|@michel
avranches|1121-|c|ch L12 w2h20 t #stone ^slate
rennes|1180-|c|ch L12 g w1h19 #stone ^slate
nantes|1100-|c|ch L14 xh17 t #white ^slate
vannes|1020-|c|ch L12 s1n21 #stone ^slate
poitiers|1086-|c|ch L10 W5.4 front w2k15/22 xk19/50 #cream ^cream
poitiers|1379-|e|ch L15 W8 H5.4 hall front rose w2f12/28 #pale ^tile
limoges|1095-|c|ch L15 t w1o25 #stone aps3
saintes|1096-|w|ch L11 t s1n24 #cream
clermont|1150-|ne|ch L11 aps3 t xo21/50 w1h12 #dark ^dark
bordeaux|1096-|c|ch L17 W6 g t2n21/30 cf26 #honey
auch|1121-|c|ch L11 w2h16 #sand +hill1.6
dax|1300-|c|ch L11 g s1h18 #sand
toulouse|1180-|c|ch L18 W7 t aps3 xs30/44 #rust ^tile
albi|1480-|c|ch L17 W7 H6.6 hall flat w1f19/80 #rust ^rust
cahors|1119-|c|ch L12 W6 H4.6 dom19 row2 w1f16/90 #pale *slate
narbonne|1332-|c|ch L9 W7.4 H8.4 g bat e2f12/20 #honey ^honey
carcassonne|1150-|c|ch L11 t rose s1h15 #sand
lausanne|1275-|c|ch L14 g t rose w2h17/28 xn23 #pale +hill1.6
geneva|1250-|c|ch L12 g e2h18/34 #stone +hill1.4
basel|1019-|c|ch L13 t w2n19/26 #red ^greenTile
besancon|1050-|c|ch L13 two s1h18 #stone
lyon|1476-|c|ch L14 g rose w2f13/26 t2f14/28 #pale
grenoble|1250-|c|ch L10 w1h21/50 #brick
arles|1180-|c|ch L11 t xf20/60 clo #honey
marseille|1200-|s|ch L9 bat w1b21/60 e2b17/40 #sand
marseille|1150-|h|ch L8 dom9 #sand *sand
nice|1049-|c|ch L8 s1h18 #cream +hill2.4
vic|1038-|c|ch L11 s1f31/34 #stone
elne|1069-|c|ch L11 w2b17/36 clo #sand
urgell|1182-|c|ch L12 t t2h17/40 w2h14 clo #stone
jaca|1130-|c|ch L10 aps3 dom9 w1h15/60 #sand
najera|1056-|c|ch L10 clo s1h17 #red
burgos|1000-1259|c|ch L11 w2h16 #cream
burgos|1260-|c|ch L17 g t rose w2n17 xo16 #pale
oviedo|802-|c|ch L9 H3.4 s1h22/40 #sand
lugo|1273-|c|ch L12 t w2f14 #stone
braga|1089-|c|ch L12 w2f17/36 #stone
porto|1200-|c|ch L12 rose bat w2f20/40 #stone +hill1.6
coimbra|1210-|c|=se_velha_coimbra||L
huesca|900-1299|c|mo W11 D11 H2.6 R7 d0 #brick mq8@fr
huesca|1300-|c|ch L11 g s1f21/40 #sand||L
lleida|1278-|c|ch L12 t xo15 clo co32/30 #sand +hill2.6||L
tortosa|1178-|c|ch L11 aps3 s1h17 #sand||L
madrid|900-1082~|c|mo W8 D8 H2.2 R5 d0 #brick mq7@fr||M
badajoz|1276-|c|ch L10 bat s1b20/60 #stone||L
lisbon|1150-|c|ch L12 bat rose t w2b17/42 #cream||L
silves|1280-|c|ch L10 g #red +hill1.6||L
malaga|900-1486~|c|mo W13 D12 H2.6 R9 d0 #cream mq9@f||M
malaga|1487-|c|mo W13 D12 H2.6 R9 d0 #cream mq9@f||L
granada|1020-1492~|c|mo W12 D11 H2.6 R9 d0 #red mq8@f||M
jaen|900-1245~|c|mo W11 D11 H2.6 R7 d0 #sand mq8@fl||M
jaen|1246-|c|mo W11 D11 H2.6 R7 d0 #sand mq8@fl||L
almeria|965-|c|mo W12 D10 H2.4 R7 d0 #white mq7@fr
murcia|900-1265~|c|mo W12 D11 H2.5 R7 d0 #sand mq8@fl||M
murcia|1266-1466|c|mo W12 D11 H2.5 R7 d0 #sand mq8@fl||L
murcia|1467-|c|ch L13 g W7 rose #sand ^tile||L
mayurqa|902-1229~|c|mo W13 D11 H2.6 R9 d0 #honey mq8@f||M
mayurqa|1346-|c|ch L13 W7 H8 g rose #honey ^honey s1f12/40||L
palermo|1143-|w|=cappella_palatina||L
constantinople|1470-|w|ot W11 H5 court mt10@ff||M
`;

/** The Middle East, Africa, Persia and Central Asia. */
const ME = `
jerusalem|691-|c|@rock
jerusalem|335-1008|w|@sepulchre1
jerusalem|1048-1148|w|ro r2.6 h3 k60 ring #sand *lead||O
jerusalem|1149-|w|@sepulchre3||L
medina|707-1278|c|@medina
medina|1279-|c|@medinaDome
baghdad|766-1258|c|@mansur
baghdad|800-|onw|to w3 #brick *brick row2 yard
rayy|1140-|ose|tt r3 h6.2 s24 rib k60 #brick
ani|1001-|c|do W6.2 H5 cone #red *red
nicaea|400-|c|ch L11 W6.6 H3.2 #brick
antioch|500-1268|c|ch L14 W7 H4.4 dom16 #cream *lead
antioch|1269-|c|mo W9 D9 H2.2 #sand mo6@fr
trebizond|914-|c|ch L10 W6 dom13 #stone *tile
trebizond|1263-|ow|do W4.8 H4.2 porch bell10 #pale *tile
isfahan|771-1086|c|mo W15 D14 H2.6 d0 #brick
isfahan|1087-|c|=isfahan_friday_mosque
shiraz|894-|c|mo W14 D13 H2.4 d0 P5.4 #sand
basra|900-|c|mo W14 D13 H2.6 d0 #brick mr9@fr
aleppo|715-1089|c|mo W14 D11 H2.4 d0 gable #pale
aleppo|1090-|c|mo W14 D11 H2.4 d0 gable #pale mq13@bl
mosul|640-1171|c|mo W12 D12 H2.4 d0 #brick
mosul|1172-|c|mo W12 D12 H2.6 d1 #brick mg13@fl
tbilisi|1112-|c|do W5.2 H4.6 cone #sand *sand
tbilisi|1289-|e|do W3.6 H4 cone #brick *stone +rock2.6
kutaisi|1003-|c|do W6.8 H5.6 cone #pale *copper +hill2
kutaisi|1130-|one|=gelati_monastery
aden|900-|c|mo W9 D8 H2.2 #white ms5@fr
mayyafariqin|1157-|c|mo W12 D9 H3 d1 P4 #stone
amid|1092-|c|mo W14 D9 H3 d0 gable #black mq10@bl
gorgan|1006-|one|tt r2 h13 rib k190 #brick
shamakhi|743-|c|mo W12 D7 H2.8 d3 #stone
alahsa|629-|one|mo W6 D5 H1.8 d0 R3 #mud ^mud
zabid|1000-|c|mo W12 D11 H2.4 grid #white mo8@fr
merv|1157-|c|=sanjar_mausoleum
tyre|1129-1291|c|ch L13 t aps3 #sand||L
hamadan|1200-|c|to w4 T120 arch #brick
tabriz|1322-|w|@arg
tabriz|1465-|c|to w5.6 T80 arch #blue *turquoise mr9@ff
attaleia|500-|c|ch L10 W6 #sand
attaleia|1230-|e|tt r1.2 h10 rib k90 #rust *rust
ancyra|600-|c|do W4.6 H3.4 str #red *tile
caesarea_cappadocia|1238-|c|mo W12 D10 H3 d1 P4.4 fort #stone||M
iconium|1220-|c|mo W13 D8 H3 R6 d0 #sand mo8@br +hill1.8||M
iconium|1274-|oe|to w3.4 T90 ribs #sand *turquoise yard||M
sebasteia|1271-|c|to w6 T60 arch #sand *blue mr11@ff||M
melitene|1224-|c|mo W11 D10 H2.6 d1 P4.6 #brick *turquoise mr8@bl||M
sinope|1267-|c|mo W12 D9 H2.8 d3 #stone||M
tarsus|700-|c|ch L12 W6 #sand
theodosiopolis|1270-|c|to w6 T60 arch #stone *brick mr12@ff||M
prusa|1399-|c|ot W10 H4 d4 #cream mt11@fr mt11@fl||M
prusa|1421-|e|to w4.4 oct #turquoise *lead +hill1.4||M
van|921-|h|do W3.6 H4 cone #rust *rust||L
kars|942-|c|do W4.2 H4 cone #dark *dark
lori|991-|on|do W4.4 H4.4 cone porch #stone *stone +wall1
kapan|911-|ow|do W3.4 H3.6 cone #stone *stone +hill1.8
nakhchivan|1186-|w|tt r1.8 h9 s10 band k90 #brick *turquoise
baku|1079-|c|mo W5 D5 H2 #sand mr9@l
telavi|1010-|on|do W5 H7.4 cone #pale *pale +wall1.4
hims|1100-|c|mo W14 D9 H2.6 d0 #stone mq9@fr
hama|700-|c|mo W12 D11 H2.4 d5 #sand mq10@fr
hama|1400-|c|mo W12 D11 H2.4 d5 #sand mq10@fr mo10@bl
tripoli_sham|1298-|c|mo W12 D10 H2.4 #sand mq9@f
beirut|1150-|c|ch L10 aps3 #sand
acre|1130-1291|c|ch L12 g cf22 #sand||L
ascalon|1098-1191|e|to w4 #cream *white
tiberias|1205-|onw|to w2 row3 T80 #white *white
bosra|720-|c|mo W9 D9 H2.6 d0 #black mq9@fr
raqqa|772-|c|mo W13 D12 H2.6 d0 P4 #brick fort
raqqa|1165-|c|mo W13 D12 H2.6 d0 P4 #brick mr10@r
edessa|650-|c|do W6 H4 #sand *lead
nisibin|359-|c|ch L7 W5 H3.8 hall flat #sand
sinjar|1201-|c|mo W7 D7 H2.2 d1 #brick mg12@l
jazirat_ibn_umar|1160-|c|mo W10 D8 H2.6 str d1 #sand mr11@r
hisn_kayfa|1409-|c|mo W8 D7 H2.6 d1 #sand mr12@fl
bitlis|1150-|c|mo W9 D6 H3 d0 #dark mr8@l
akhlat|1280-|ow|@akhlat
samarra|851-|on|@malwiya
samarra|944-|c|to w4.4 #brick *brick yard
arbil|1232-|sw|mi g h9 #brick
kufa|977-|osw|to w4 #brick *white yard
wasit|703-|c|mo W14 D14 H2.4 d0 #brick
tustar|868-|c|mo W12 D11 H2.6 d0 R5 #brick ^brick mg8@l
kazerun|1035-|c|to w4 #sand *white yard
siraf|850-|h|mo W10 D10 H2.4 d0 #sand mq6@f +stair
yazd|1365-|c|mo W12 D11 H2.8 d1 P9 #blue *turquoise mg7@fl
kerman|1349-|c|mo W12 D12 H2.6 d0 P7 #brick *blue
bam|900-|c|mo W9 D9 H2.2 d0 #mud mr5@fr
kashan|1074-|c|mo W10 D10 H2.4 d1 P4.6 #mud mg9@l
qazvin|1116-|c|mo W12 D14 H2.6 d1 iwan #brick
zanjan|1313-|ose|=soltaniyeh_dome
ardabil|1345-|c|tt r1.8 h6.4 dome #turquoise *turquoise
maragha|1148-|os|to w2.8 T170 #rust *rust
urmia|1180-|ose|tt r1.9 h5 k40 #red
damghan|760-|c|mo W9 D9 H2.4 d0 R5 #mud ^mud
damghan|1026-|c|mo W9 D9 H2.4 d0 R5 #mud ^mud mg11@l
tus|818-1149|ose|to w3.4 #brick *brick yard
tus|1150-|ose|to w4.6 T110 yard #brick *brick mg9@fr
tus|1418-|c|mo W12 D12 H2.8 d1 P6 #brick *turquoise mr9@pp
sarakhs|1356-|o|to w4.4 T110 arch #brick
bayhaq|1112-|ow|mi g h12
qain|1394-|c|mo W9 D10 H2.4 d0 P9 #sand
taif|1195-|c|mo W8 D7 H2.2 #white mo6@fr
awal|1100-|c|mo W7 D6 H2 d0 #sand mr7@ff
sanaa|715-|c|=sanaa_great_mosque
saada|897-|c|mo W10 D9 H2.6 d5 #mud *white mo8@fr
janad|628-|c|mo W11 D11 H2.2 d0 #stone mo8@fr
alexandria|680-|e|do W4 H3 #sand *white
aswan|1000-|ow|@simeon
mahdia|916-|c|mo W11 D12 H2.8 d1 P3.6 fort #sand
tunis|865-|c|mo W14 D12 H2.6 d1 #cream mq9@fr
tripoli|973-|c|mo W9 D9 H2 grid #white ms6@fr
sijilmasa|900-|c|mo W9 D9 H2.2 d0 #mud mq7@fr
tlemcen|1136-|c|mo W12 D12 H2.4 R9 d1 #cream
tlemcen|1236-|c|mo W12 D12 H2.4 R9 d1 #cream mq9@f
tlemcen|1336-|ow|=mansourah
constantine|1136-|c|mo W10 D9 H2.4 R7 d0 #cream mq8@fr
damietta|642-|c|mo W13 D12 H2.4 d0 #sand mr8@fr
qus|1083-|c|mo W11 D11 H2.4 d3 #mud mq8@fr
qus|-|os|=karnak
ghadames|1258-|c|mo W7 D7 H2.2 d0 #white mq6@fr
awjila|1150-|c|@awjila
wadi_natrun|360-|ow|=saint_macarius
ashmunayn|440-|c|@columns
isna|1081-|c|mo W7 D7 H2 d1 #mud mq9@l||M
kharga|400-|on|to w2.2 T80 row5 #mud *mud
gabes|700-|os|to w3 #white *white yard
sfax|849-|c|mo W11 D12 H2.4 d1 #sand ms9@f
sousse|851-|c|mo W10 D11 H2.6 d1 fort #sand
tozeur|1194-|s|mo W8 D8 H2.2 d1 #ochre mq7@fr
gafsa|900-|c|mo W10 D10 H2.2 d0 #ochre mq8@fr
beja|944-|c|mo W9 D9 H2.2 d0 #cream mq7@fr
buna|1033-|c|mo W9 D8 H2.4 d2 #white mq7@fl +hill1.4
biskra|686-|ose|mo W8 D8 H2 d1 #mud *white mq6@fr
algiers|1097-|h|mo W13 D11 H2.2 R11 d0 #white
algiers|1324-|h|mo W13 D11 H2.2 R11 d0 #white mq9@fr
oujda|1298-|c|mo W9 D9 H2.2 R6 d0 #ochre ^greenTile mq8@fr
meknes|1200-|c|mo W11 D10 H2.4 R8 d0 #cream ^greenTile mq9@fr
taza|1142-|c|mo W9 D11 H2.4 R7 d1 #ochre ^greenTile mq8@bl
sale|1196-|n|mo W11 D11 H2.4 R7 d0 P3.4 #ochre ^greenTile mq9@fl
ceuta|1000-|c|mo W10 D10 H2.2 R7 d0 #cream mq8@f
koumbisaleh|900-|c|mo W8 D8 H2 d0 #stone mq5@f
gao|1325-1494|c|mu W10 D7 h5.6||M
jenne|1240-|c|=djenne_mosque||M
tiraqqa|1327-|c|=djinguereber||M
kilwa|1000-1319|c|mo W6 D5 H2 d0 #white
kilwa|1320-|c|=kilwa_great_mosque
mogadishu|1269-|c|=fakhr_al_din
soba|900-|c|ch L10 W6.4 #red ^wood
faras|707-|c|ch L10 W7 H3.8 dom10 #brick *white
kubar|1221-|o|=lalibela
zeila|700-|h|mo W6 D5 H1.8 d0 #white
qasr_ibrim|650-|c|ch L10 W6.6 H4 #sand ^mud +rock3
sai|700-|c|ch L8 W5.6 #sand ^mud
ghazali|700-1299|c|ch L8 W5 H3 #stone ^mud +wall1.4
debre_damo|600-|c|@damo
hayq|1248-|h|rh r2.6 h2.6 #mud +grove
walata|1200-|c|mu W8 D6 h4.4 #red
katsina|1420-|c|mu W7 D6 h9||M
kano|1470-|c|mu W9 D7 h6.4 n2 side||M
unguja_ukuu|1107-|os|mo W5.4 D4.6 H1.8 d0 #white||M
malindi|1450-|os|mo W6 D5 H1.8 d0 #cream mr3@r||M
wassu|927-|o|rg r3 n12 h1.8 two #rust
mbanza_kongo|1491-|c|ch L6 W3.4 H2.6 #white ^thatch||L
maydh|1200-|ow|to w3.2 #white *white
bukhara|1127-|c|=kalyan_minaret
samarkand|1100-|one|to w2 T110 row5 #brick *turquoise
samarkand|1404-|sw|to w4 T80 arch ribs #brick *turquoise mg8@bb
balasagun|1050-|c|mo W8 D8 H2.2 #brick mg10@l
qocho|900-|sw|@qocho
beshbaliq|950-|ow|@qocho
khotan|300-|on|st r3 n3 #mud
kashgar|1442-|c|mo W9 D8 H2 d0 P4.4 #ochre *turquoise mr6@pp
gurganj|1330-|c|mo W8 D8 H2.2 #brick mg16@l
balkh|850-|os|mo W6 D7 H2.4 grid #mud
balkh|1463-|c|to w4 T90 arch ribs #sand *turquoise
herat|1201-|c|mo W14 D13 H2.6 d0 iwan P5 #brick *blue mr7@pp
herat|1438-|on|=herat_musalla
tholing|997-|c|gm w7 h4 #white +wall1.2
tirmidh|1090-|o|to w3.4 #brick yard
chaghaniyan|1109-|os|mi g h9
karmina|1020-|c|to w3 arch T110 #brick
kesh|1436-|c|to w5 arch T80 #brick *turquoise
khujand|1350-|c|to w3.8 T110 arch #brick
taraz|1150-|ow|to w3 T100 arch four #red *red
otrar|1350-|o|to w3.2 row2 arch #brick
uzgend|1152-|c|to w3 row3 arch #brick mg8@fr
osh|-|ow|@osh
sawran|1405-|ose|=yasawi_mausoleum
mandesh|1194-|o|=minaret_of_jam
kucha|400-|on|@qocho
purang|996-|os|gm w4.4 h3.4 n1
cairo|972-|c|@azhar
cairo|879-|s|@tulun
cairo|1363-|se|to w6 T120 arch #sand *lead mr14@bb
kufa|670-|c|mo W14 D14 H2.6 d0 #brick mr7@fr
ani|994-|se|do W3 H3.4 cone #red *red
sebasteia|1229-|oe|=divrigi_mosque_hospital||M
gao|1495-|n|py w10 h7 n4 t56 #mud||M
`;

/** South and Southeast Asia. */
const SA = `
multan|600-1010~|c|na h11 p2 #sand +tank||H
multan|1262-|n|to w5 T90 four #brick *white
multan|1324-|nw|=rukn_e_alam
kannauj|800-1017|c|na h9 p1 n3 #sand
kannauj|1406-|c|mo W12 D11 H2.6 d1 #sand||M
thanjavur|900-1009|c|@smallShiva|<brihadisvara
thanjavur|1010-|c|=brihadisvara
nagapattinam|1006-|h|pf w5 h1.6 #brick +wall1.4 +min6||B
manyakheta|900-|c|de h5 #stone
kalyani|1050-|c|de h6.4 #dark
banavasi|900-|c|de h5 #stone +wall1
bharuch|1322-|c|mo W10 D9 H2.2 d3 #sand||M
gauda|1493-|s|to w5 T80 #rust *rust||M
vikramashila|800-1193|c|vh w15 #brick
varanasi|-1193|c|na h13 p2 mini #red
varanasi|1230-|c|na h8 p1 #red
dhara|1034-|c|de h4 low #sand
ujjain|-1233|c|na h11 p1 mini #red +tank4
ujjain|1234-|c|na h6 p1 #red +tank4
anahilapataka|1100-|n|na h5 p1 n3 #sand +tank7
somnath|960-1025|c|na h12 p1 #sand
somnath|1040-1298|c|na h14 p2 mini #sand +wall1.2
somnath|1308-1394|c|na h9 p1 #sand
khajuraho|954-|e|na h9 p2 mini #sand
khajuraho|954-1029|c|na h10 p2 mini #sand|<kandariya
khajuraho|1030-|c|=kandariya
waihind|900-|c|na h9 p1 #stone
lahore|1075-|w|to w3 #white *white yard||M
srinagar|750-1400|o|=martand
srinagar|1395-|c|tj w6 n2 ^wood +min0.4||M
mansura|750-|c|mo W12 D12 H2.4 d0 #brick
debal|727-|c|mo W10 D10 H2.2 d0 #sand
kalinganagara|700-|c|na h9 p0 n3 #sand +wall1.1
tripuri|950-|o|rg r5 n26 h1.6 #red +hill1.4
mahodayapuram|-|n|ke w5 one sq ^tile
tezpur|700-|c|na h6 p1 #stone
lalitpur|-|o|=swayambhu
vengi|650-|c|vi h6 #red +wall1
mathura|-1016|c|na h12 p2 #red
mathura|1150-|c|na h10 p1 #red
male|1153-|c|tj w5 n2 ^tile +min3.4||M
uch|1493-|s|to w4.4 oct #brick *blue cap
sehwan|1356-|c|to w4.4 T110 #blue *gold yard
ajodhan|1265-|c|to w3 #white *white yard
udegram|1049-|w|mo W9 D7 H2 d0 #stone +hill1.6||M
nandana|900-|o|na h7 p1 #stone +hill2.4
peshawar|150-|o|st r4.4 n2 #mud
sialkot|1300-|c|to w3 #white *white
jalandhar|900-|c|na h5 p1 #cream +tank7
kangra|900-|o|na h6 p1 #stone +hill2.6
chamba|950-|c|na h8 p0 n4 #stone
kullu|850-|o|na h6 p0 #stone
gilgit|750-|o|cv w9
thanesar|-|n|na h5 p1 #cream +tank9
dhillika|1199-|s|=qutb_minar||M
ayodhya|-|c|na h7 p1 n3 #cream
kalpi|1400-|o|to w6 T70 #sand *sand||M
pataliputra|-|c|ro r1.6 h2 dome #brick *brick
nalanda|450-1193|c|=nalanda_mahavihara
deoghar|-|c|na h7 p1 #stone +tank4
pundravardhana|600-|n|pf w8 h1.6 #brick
karnasuvarna|600-|o|vh w10 low #brick
saptagram|1298-|n|mo W10 D7 H2.6 d5 #rust *rust||M
tamralipti|1100-|c|na h9 p1 #brick
lalmai|750-|o|vh w14 #brick
srihatta|1350-|n|to w3 #white *white yard +hill2||M
pragjyotishpura|-|o|na h5 p1 #stone +hill3.4
jajpur|-|c|na h8 p1 #sand +tank4
bhubaneswar|800-1089|c|na h10 p1 #sand +wall1|<lingaraja
bhubaneswar|1090-|c|=lingaraja
puri|1250-|oe|=konark
sirpur|650-|c|na h8 p1 #rust
simhachalam|1000-1267|o|na h6 p1 #dark +hill3
simhachalam|1268-|o|na h9 p2 #dark +hill3 +wall1
amarkantak|1050-|c|de h7 three #red
bandhogarh|950-|o|na h5 p1 #red +hill3.4
gwalior|850-|c|@teli
vidisha|-|o|=sanchi_stupa
vidisha|1100-|c|na h10 p2 mini #red
omkareshwar|-|h|na h8 p2 #sand +rock1.6
arthuna|1080-|c|na h7 p1 n3 #sand
chittor|1050-|c|na h8 p1 #sand
chittor|1300-|e|@kirti
aghata|950-|c|na h6 p1 n4 #sand
chandravati|1031-|on|=vimala_vasahi
jalor|1320-|c|mo W9 D8 H2.2 d3 #sand||M
kiradu|1100-|c|na h8 p1 n3 mini #red
nadol|1000-|c|ja w5 #white
shakambhari|-|o|na h5 p1 #white +tank8
vadnagar|1100-|n|@torana
stambhatirtha|1325-|c|mo W12 D11 H2.6 d3 #sand *sand||M
wadhwan|900-|s|na h6.4 p0 #stone
bhadreshvar|1100-|h|ja w6.4 #white
chaul|-|h|na h5 p1 #dark
junnar|100-|o|cv w16
sthanaka|1060-|e|de h7 star #black
nashik|-|h|gh w12
pratishthana|-|h|gh w10
elapura|760-|o|=kailasa
tagara|500-|c|@barrel
kolhapur|650-|c|de h7 three star #dark
badami|578-|h|@badami
lakkundi|1007-|c|=brahma_jinalaya
lakkundi|1030-|e|de h5.4 twin #stone
vijayapura|1050-|c|de h5 #dark
hemavati|850-|c|de h4.6 #dark +wall0.9
alampur|650-|h|na h5.4 p1 n5 #red
srisailam|-|c|vi h5 #sand *gold +wall1.8 +hill1.6
kollipaka|1000-|c|ja w5 #white
vemulavada|950-|c|de h5.4 #dark +tank5
hanamkonda|1163-|c|de h4.6 three star low #dark
sosevur|1160-|on|=hoysaleswara
talakad|1000-|h|vi h5 #stone +wall1
kolar|1000-|c|vi h4.6 #stone +wall1.4 +gate3.4
mangalore|1068-|n|ke w5 #red
rajahmundry|-|h|gh w11
pithapuram|-|c|vi h5 #sand +wall1.1 +tank5
amaravati|-|c|st r5.4 n2 #white gates
vellore|-|c|vi h4 #stone +wall0.9
tiruvannamalai|850-|c|tc w10 h7 n1
tiruvannamalai|1300-|c|tc w11 h8 n2
vedaranyam|900-|c|tc w8 h6.4 n1
tirunelveli|700-|c|@twinShiva
thrissur|-|c|ke w6.4 +grove
thiruvalla|-|c|ke w5.4 mast one
kollam|850-|h|ch L6 W3.6 H2.4 #white ^tile
kayal|900-|h|mo W8 D7 H2 d0 #white
kottar|-|c|ke w5 sq ^thatch
ezhimala|1124-|s|ke w5 one sq||M
panthalayini|-|h|tj w5 n2 ^thatch
polonnaruwa|1070-|c|@vatadage
mantai|-|c|vi h5 #sand +wall1
jaffna|1248-|c|vi h5 #sand +wall1 +gate3.6||H
gokanna|-|h|vi h6.4 #sand +rock2.4 +wall1
kelaniya|-|c|st r3.2 bell n2 #white gold
devinuwara|650-|h|de h3.6 low #stone
mahiyangana|-|c|st r3.6 bell n1 #white gold
ratnapura|1270-|w|ke w4.6 one sq +hill1.2
rohana|-|c|st r5 n2 #white gold
khiching|1000-|c|na h9 p0 #dark
rajim|700-|h|na h6.6 p1 #brick +wall0.9
barsur|1208-|c|de h4 twin low #red
lodurva|1000-|c|ja w5 #sand
abhaneri|850-|c|@baori
ghogha|-|h|mo W6 D5 H1.8 d0 #sand
punaka|750-|c|@pataleshwar
pandharpur|1189-|h|na h6 p1 #dark +stair +wall1.1
saundatti|-|o|de h4.4 #stone +hill2.6
chitradurga|-|o|de h4 #stone +rock2.4
narttamalai|850-|o|vi h4.6 #sand +rock1.8
srivilliputhur|800-|c|tc w9 h6 n1
srivilliputhur|1400-|c|tc w9 h6 n1 +gate10
dighavapi|-|c|st r5 n1 #brick
honnavar|-|h|de h3 #stone
barkur|1100-|c|ja w4.4 #stone
bhatkal|1484-|c|@slab
navsari|1142-|c|@fire||Z
yasodharapura|1150-|os|=angkor_wat
lopburi|1200-|c|=prang_sam_yot
phimai|1110-|c|kh h9.4 n1 #pale
phanomrung|1150-|c|kh h8 n1 #rose +hill2.6
preahvihear|900-|o|@preah
lingapura|-|o|=vat_phou
kohker|928-|c|py w12 h8 n7 t30 #sand
isanapura|620-|n|@octagons
sambor|600-|c|kh h6.6 n1 #rust open
baphnom|600-|c|kh h5 n1 #rust open +hill2.4
battambang|1050-|c|kh h5.4 n3 #sand open +hill2.2
palembang|680-|w|st r2.4 n2 #brick +hill2
kedah|1000-|o|pf w5 h1.4 #stone hut
jambi|-|oe|=muaro_jambi
chaiya|800-|c|cd h7 #cream
vijaya|1100-|o|cm h9 n3 +hill1.6
indrapura|875-|c|cm h7 n2 +wall1.2
indrapura|-|ow|=my_son
kauthara|800-|n|cm h8 n3 +hill1.8
panduranga|1300-|c|cm h7.6 n2 +hill2.2
watugaluh|1293-1478|c|@splitGate
bedulu|1080-|oe|=gunung_kawi
bagan|1105-|oe|=ananda_temple
thaton|-|c|st r2.8 bell n2 #gold
lamphun|1100-|c|@chedi
nakhon|1250-|c|st r3.8 bell n1 #white gold ring12
vesali|-|n|tj w5 n3 ^wood +hill1.2
tagaung|-|c|st r2.4 bell n2 #brick
kyaukse|-|c|st r2 bell n2 #gold +hill2.6
salin|-|c|st r2.6 bell n3 #white gold
pyay|500-|os|st r2 col #brick
pyay|-|c|st r2.6 bell n2 #gold +hill2
halin|-|c|st r2.6 n1 #brick
muttama|-|c|st r2 bell n2 #gold +hill2.2
thandwe|-|c|st r1.8 bell n1 #gold +hill2.4
khelang|1000-|o|st r2.2 bell n2 #copper +hill1.6 +wall1
phrae|1340-|o|=cho_hae
yonok|950-|c|st r1.5 bell n3 #cream gold +hill2
muangsua|-|c|st r1.3 bell n1 #white +hill3.4
wiangchan|-|e|st r1.8 bell n1 #cream
nakhonpathom|600-|c|st r5.6 n1 #brick
sithep|700-|o|pf w12 h2.6 #rust
muangsema|700-|c|ke w3.6 one sq ^wood
colui|1000-|c|cm h7 n1
beruas|-|c|pf w5 h1.2 #brick
panai|1050-|c|@biaro
muaratakus|1050-|c|@maligai
dharmasraya|1286-|c|pf w6 h1.4 n2 #brick
minangkabau|1350-|c|tj w4 n1 up3
tuban|1450-|c|tj w6.4 n3||M
hujunggaluh|1450-|n|tj w6.6 n2||M
blambangan|-|c|cd h6 #brick
bergota|750-|o|cd h4.6 n3 #dark +hill2.4
galuh|750-|c|cd h4.6 #stone
banten|900-|o|cv w7
santubong|-|o|pf w4 h1.2 #stone
amuntai|-|c|cd h4.4 #brick
kutai|400-|c|pf w5 h0.8 up5
ambon|1414-|o|tj w4 n2||M
sulu|1380-|h|tj w4 n1 ^wood||M
butuan|-|h|rh r1.6 h1.6
varanasi|-|h|gh w15
varanasi|-|n|na h8 p1 #sand
khajuraho|1075-|s|na h7.6 p2 #sand
dagon|-1361|c|st r1.6 bell n2 #gold +hill2|@shwedagon
dagon|1362-1460|c|st r2.2 bell n2 #gold +hill2|@shwedagon
dagon|1461-|c|=shwedagon
polonnaruwa|1186-|on|=gal_vihara
`;

/** East Asia. */
const EA = `
kaifeng|989-1043|ne|pa h17 n9 w3.4 #wood ^greyTile|<iron_pagoda
kaifeng|1049-|ne|=iron_pagoda
kaifeng|555-|e|ha w8 d4 dbl court ^greenTile
hangzhou|977-|sw|pa h11 n5 w6.6 #red ^greyTile e150
hangzhou|1165-|s|=six_harmonies_pagoda
hangzhou|328-|w|ha w6 court +hill1.2
guangzhou|850-|w|mi r h10 #white *white
guangzhou|1097-|c|pa h12.6 n9 w4 #lacquer ^greenTile e160
shangjing|1000-|n|pa dense h10 n13 #brick
kaegyong|1067-|s|ha w9 d4 dbl court
hoalu|995-|c|@pillar
luoyang|69-|e|pa sq dense h11 #brick
changan|1392-|w|ha w6.4 d3.4 court min ^turquoise||M
changan|704-|se|=wild_goose_pagoda
chengdu|640-|e|ha w9 d4 b2 court
quanzhou|1010-|e|mo W6 D7 H2.6 d1 P4 #dark||M
yangzhou|1275-|c|ha w6 d3 court min||M
yangzhou|460-|nw|ha w6 d3 court +hill1.6
jiangning|945-|one|pa dense h6 n5 w3 #pale ^pale
jiangning|1428-|os|=porcelain_tower
taiyuan|1032-|osw|@jinci
changsha|268-|w|ha w5 d2.6 court +hill2
hongzhou|905-|s|pa h12 n7 w3.8 #cream ^greenTile
fuzhou|941-|c|@blackWhite
mingzhou|695-|c|pa h11 n7 w3.4 #brick e130
zhending|971-|e|ha n4 w7.4 d5 h12 ^greyTile
yanjing|1279-|w|st r4.4 chorten n2 #white gold
yanjing|996-|sw|ha w6 d3.4 court min
dongjing|1100-|w|pa dense h15 n13 w4.4 #white
yunzhou|1038-|w|ha w12 d6 b3 +wall1.2 #wood
yunzhou|460-|ow|=yungang_grottoes
seogyeong|400-|n|ha w6 d3 court +hill1
gyeongju|774-|ose|=bulguksa
dazaifu|746-|e|ha w6.4 d3 #wood
dazaifu|919-|ne|sn S120 #lacquer bridge
heiankyo|1053-|os|=phoenix_hall
heiankyo|1397-|nw|ha n3 w4 d3.4 h5.4 #gold ^wood +tank5
daila|1049-|w|@onePillar
daila|1070-|s|ha w6 d3 b1 court ^tile
ganzhou|1098-|c|ha w11 d5 dbl b1 #wood
liangzhou|1094-|c|pa h9 n5 sq #brick hall
xiazhou|1050-|c|pa h11 n11 #brick e116
urasoe|1265-|n|ha w5 d2.6 ^greyTile
tyr|1413-|c|ha w4 d2.2 +rock2.6||B
cangzhou|953-|se|ha w6 d3 b2
qingzhou|580-|o|cv w12
dengzhou|1061-|h|ha n2 w5 d3 h5 +rock2.6
qizhou|1063-|os|pa h13 n9 w4 #brick e130 hall
xiaqiu|-|oe|@confucius
zhengzhou|977-|e|pa h10 n9 #brick e120
ruzhou|738-|one|pa sq dense h8 n9 w3 #cream
xiangzhou|300-|w|ha w5 d2.6 court +hill1
shanzhou|1177-|c|pa sq dense h9.4 n13 w3 #brick
shouzhou|640-|c|ha w7 d3.4 court
sizhou|980-|c|pa h14 n13 w4.4 #brick
suzhou|961-|on|=cloud_rock_pagoda
suzhou|1153-|n|pa h14 n9 w5 #cream e190
changzhou|650-|e|ha w9 d4.4 dbl court
huzhou|890-1149|n|pa h9 n5 w4 #cream
huzhou|1236-|n|pa h11 n7 w4.8 #cream e170
yuezhou|1000-|c|pa h9 n7 w3.4 #brick +hill1.6
wenzhou|969-|h|pa two h9.6 n7 w3 #brick e130
jinhua|1010-1317|c|ha w5 d3.4 dbl
jinhua|1318-|c|ha w5.4 d4.4 dbl #wood
xuanzhou|1096-|n|pa two sq h8 n7 w2.8 #brick e130
shezhou|1119-|w|pa sq h8.4 n7 w3 #cream e140
jiangzhou|386-|os|ha w7 d3.4 court +hill1
qianzhou|1023-|se|pa h11 n9 w3.2 #brick e130
chaozhou|738-|c|ha w10 d4.4 dbl court ^tile
shaozhou|504-|os|ha w7 d3.4 court +grove
jiazhou|803-|oe|=leshan_buddha
luzhou|1148-|c|pa sq h10 n7 w3.8 #cream e130
langzhou|263-|c|ha w5.4 d3 court
lizhou|630-|w|cv w9
yuzhou|1064-|c|ha w5.4 d3 court ^tile
fengxiang|875-|e|pa sq h12 n4 w6 #wood e170
hezhong|700-|e|pa sq dense h9.6 n13 w3.4 #brick
linfen|-|s|ha w8 d4.4 dbl court ^imperial
daizhou|-|o|@wutai
yingzhou|1056-|c|=fogong_pagoda
shuozhou|1143-|e|ha w10 d5 b2 #wood
jinzhou|1057-|c|pa dense h13 n13 w4.6 #brick hall
xianzhou|1050-|c|pa dense h10 n13 w3.8 #brick
zhongjing_xi|1098-|s|pa dense h15 n13 w7 #cream e116||B
huanglong|1030-|w|pa dense h9.6 n13 w3.6 #brick||B
lingzhou|1040-|ow|=western_xia_tombs
xinghua|1165-|s|pa h8 n5 w3.8 #stone ^stone
zhangzhou|736-|s|ha w7 d3.4 court ^tile
tonghai|-|c|ha w5 d2.8 court +hill2
chiangrung|1204-|s|st r2 bell n1 #white gold ring8 +hill1.4
shanchan|850-|c|pa two sq dense h9.6 n13 w2.8 #white
qingtang|1035-|c|gm w5.6 h3.8
lanzhou|1270-|on|st r1.8 chorten n2 #white +hill2.6
chamdo|1444-|c|gm w7.4 h5 +hill1.6
gyegu|1398-|c|gm w6 h4.4 #red +hill2.6
guilin|657-|c|st r2.4 chorten n3 #cream
chungju|950-|o|@koreaCourt
cheongju|962-|c|@flagpole
sangju|802-1397|os|ha w6 d3 court +hill1.2|<haeinsa
sangju|1398-|os|=haeinsa
andong|672-|nw|ha w5 d2.8 #wood +hill1
jeonju|599-|sw|ha n3 w7 d4.4 h8 #wood
seungju|900-|w|ha w5.4 d2.8 court +grove
gangjin|1430-|n|ha w4.6 d2.8 #wood
tamna|1000-|s|ha w4.6 d2.6
myeongju|643-|w|@koreaPagoda
owari|-|s|sn deep long S130
suruga|-|w|sn #lacquer long S120
kai|-|e|sn v5 S105
hitachi|-|se|sn deep S130 g3.4
kazusa|-|e|sn #dark v7 S105
shimotsuke|-|nw|sn #lacquer bridge deep S115
shinano|-|s|sn posts S130 bare
echizen|-|w|sn g5 S115
musashi|1180-|s|sn #lacquer long S130 +stair
musashi|1252-|os|=kamakura_buddha
aki|600-1167|h|sn S110 v2|<itsukushima_shrine
aki|1168-|h|=itsukushima_shrine
suo|1442-|n|@goju
echigo|-|o|sn long v6 S115 +hill1
kaga|-|s|sn v8 S105 long
etchu|-|n|sn deep v9 S105
sado|-|c|sn v4 S90
dewa|600-|o|sn deep +hill1.4
dewa|1372-|oe|@goju
tango|-|h|sn v5 S105
tajima|-|c|sn #lacquer v2 S100
inaba|-|c|sn v6 S105
iwami|-|e|sn v11 long S105
harima|966-|o|ha w5 d3 #wood b2 +hill2
bizen|-|w|sn long v12 S115
nagato|1370-|c|@fiveGables
nagato|-1369|c|sn v7 S110
awa_shikoku|-|n|sn deep v13 S105
iyo|-|h|sn v3 long S115 deep
tosa|-|c|sn v10 S105
bungo|-|e|sn #lacquer long g3.4 S115
higo|-|e|sn long v8 S125 g3
hyuga|-|c|sn v9 S100
osumi|-|c|sn #lacquer v5 S110
satsuma|-|c|sn #lacquer v3 S105 +hill2 +stair
tsushima|-|h|@seaTorii
hizen|-|c|sn v2 S100
mikawa|-|n|sn v6 S105 #lacquer
totomi|-|n|sn deep v8 S115
kozuke|-|w|sn #lacquer v4 S110 +stair
akita|-|c|sn v7 S105
isawa|1124-|c|ha w3.4 d3.4 #gold ^gold b2 +grove
tagajo|-|e|sn v9 #lacquer S105 +hill1.6 +stair
`;

/** The Americas and Oceania. */
const AM = `
killke|1200-1439|c|pf w5 h1.4 #stone hut
killke|1440-|c|@coricancha
lamanai|-|n|py w9 h6.4 n5 t30 #pale
batangrande|1000-1375|c|py w12 h5 n3 t50 #mud ramp6 d80
chanchan|1300-|e|py w10 h3.4 n3 t60 #mud +wall1.6
pachacamac|1470-|s|py w13 h4.4 n4 t56 #red d70
bacata|-|n|rh r2.6 h2.4 k140
hunza|-|w|rg r3 n12 h2.2
sugamuxi|-|c|rh r3 h3 k170
teyuna|800-|c|pf disc w6 h1.6 n5 hut
guapondelig|1480-|on|@ingapirca
cochasqui|950-|c|py w9 h2.4 n2 t74 #grass ramp7
kuelap|1000-|s|@tintero
chincha|1100-|c|py w12 h5.4 n5 t46 #mud
pacatnamu|1000-|c|py w10 h4 n4 t44 #mud ramp4
viru|-|c|py w11 h4.6 n3 t40 #mud d70
chancay|1100-|c|py w9 h2.8 n2 t66 #mud ramp5
chucuito|1450-|c|rg r2.2 n16 h1.2 +wall1.4
huapalcalco|-|c|py w7 h3.4 n4 t40 #stone
culhuacan|-|e|py w6 h2 n2 t60 #stone *cream +hill2
culhuacan|1325-|onw|=templo_mayor
teotenango|750-|c|pf w6 h1.8 n4 #stone +hill1.4
tamuin|-|c|pf disc w5 h1.2 n4 #cream
cempoala|1200-|c|py w11 h4 n6 t50 #white *white
zacapu|1200-|o|@yacata
mitla|-1199|c|pf w6 h1.2 #pale hut
mitla|1200-|c|=mitla_columns
zaachila|1100-|c|py w8 h3 n3 t50 #sand *cream
tilantongo|-|c|py w5.6 h2 n2 t56 #stone *cream +hill1.8
coixtlahuaca|1300-|c|py w9 h2.4 n2 t64 #stone *lime
coba|-|e|py w9.6 h9 n7 t26 #pale *pale
champoton|-|h|py w6.4 h2.6 n3 t44 #pale *lime
dzibilchaltun|700-|e|@dolls
isla_cerritos|-|h|pf w4 h0.9 #pale hut
santa_rita|-|c|py w6 h2.4 n3 t46 #pale *cream
zaculeu|1400-|c|py w8 h3.8 n7 t34 #white *white
brattahlid|1000-|e|tb S70 turf ^grass
brattahlid|1126-|os|ch L9 t #red ^grass H2.6
vestribyggd|1100-|c|ch L5 W3 H2 #stone ^grass
tibes|900-1270|c|@ballcourt
maguana|-|c|rg r5.6 n30 h0.9
guayabo|800-|c|pf disc w5 h1.1 n4 hut
el_cano|-|c|@columnsRow
moundville|1200-1450|c|mb w12 h4 n1
etowah|1100-|c|mb w13 h4.4 n2
spiro|900-1450|o|ba n4 r2.2
fort_ancient|1070-|o|@serpent
aztalan|1100-1250|c|mb w9 h2.8 n2 +wall1.4 #wood
crystal_river|-|h|mb w8 h2.4 n1
plum_bayou|700-1050|c|@twoMounds
macon_plateau|950-1150|c|mb w11 h3.8 n2
coles_creek|-|c|@twoMounds
mitchell|1150-1250|c|mb w8 h2.4 n1
mound_key|-|h|mb w9 h2.6 n1 bare
chimney_rock|1093-|c|kv great r2.2 +rock3
great_kivas|1000-|c|kv r3.6
yellow_jacket|-|c|kv r2.6 great
mimbres|-|c|@pitKiva
snaketown|-|c|mb w5 h1.4 n1 bare
tongatapu|1200-|oe|=haamonga
tongatapu|1250-|c|@langi
taputapuatea|1300-|c|=taputapuatea
pohnpei|1200-|h|=nan_madol
kosrae|1400-|h|=lelu
savaii|1100-|o|pf w11 h2.4 #dark
anakena|1300-|on|=ahu_nau_nau
hana|1300-|o|=piilanihale
nuku_hiva|1300-|c|pf w8 h1.4 up6 #dark +grove
rarotonga|1250-|c|ma w9
tahiti|1300-|h|ma w8
hagatna|1000-|c|@latte
yap|-|h|pf w8 h0.8 n2 hut
cahokia|-1099|c|mb w14 h4 n2|<monks_mound
`;

export const SACRED_PLACES: readonly string[] = [EU, ME, SA, EA, AM].flatMap((t) => t.trim().split('\n'));
