# Part 18c: towns, famous buildings, life

Branch `phase-18c`. Playtest: `docs/PLAYTEST_PHASE_18c.md`. Before/after pictures are in this folder
(left: 18a, right: 18c; names ending in `_low` are Low graphics).

## What was built

- **Town plans.** Every town now has its own plan, shaped by its people, size, land and coast:
  uneven walls with gates where the roads arrive, streets, close-packed quarters, houses outside the
  gates, fields and harbours. Chinese cities are square with straight streets; Arab and Persian
  towns have flat roofs and courtyards; Latin towns have steep roofs round a church. The same town
  always looks the same. Growth, buildings, sieges, sacking, riots and prosperity still show.
- **Famous buildings.** 147 settlements have buildings of their own, among them Hagia Sophia and
  the racecourse in Constantinople, the Kaaba and its court in Mecca (architecture only), the Dome
  of the Rock, Kaifeng, Khajuraho and Cahokia. There are no figures of holy persons.
- **Buildings appear in their time.** Buildings begun after 1000 wait for their year, and a plainer
  one stands there before. Table below.
- **Life.** Small groups of pilgrims walk to holy towns and ox carts go to towns with a market. Both
  stop when the town is besieged. Smoke, herds, birds and boats were tidied. Low graphics shows
  half as many people. With "reduce motion" on, they stand still and the birds are hidden.
- **Seasons and fog.** Snow lies on roofs and fields, fields change colour with the season, and
  towns fade under the fog of war like the land does.
- **Less memory.** The browser drops its copy of a town once the graphics chip has it, and the
  smallest details are not drawn from far away.

Everything is built in code. Nothing was downloaded, so `docs/ASSET_LICENSES.md` is unchanged.

## Buildings that wait for their year

All dates and shapes here are **[U] model knowledge — needs verification**. Several are rounded.

| Year | Places |
|---|---|
| 1003–1070 | Kutaisi 1003, Thanjavur 1010, Tours 1014, Khajuraho 1030, Nidaros 1031 and 1153, Chernihiv 1036, Kyiv 1037 and 1077, Kaifeng 1049, Novgorod 1050, Daizhou 1056, Bhubaneswar 1060, Speyer 1061, Polotsk 1066, Polonnaruwa 1070 and 1150 |
| 1060–1130 | Bagan 1060, 1090 and 1105, Isfahan 1087, Venice 1094, London 1100 and 1221, Cahokia 1100, Bari 1103, Ghazni 1115, Yanjing 1120, Moundville 1120, Santiago 1122, Bukhara 1127, Canterbury 1130, Cluny 1130 |
| 1131–1200 | Durham 1133, Mainz 1137, Rayy 1140, Regensburg 1146, Yaśodharapura 1150 and 1200, Chidambaram 1150 and 1200, Merv 1157, Jerusalem 1160, Puri 1161, Pisa 1173, Palermo 1185, Mecca (black covering) 1200, Cholula 1200, Mitla 1200, Great Zimbabwe 1200, Pohnpei 1200, Tongatapu 1200 and 1300 |
| 1201–1500 | Paris 1202 and 1230, Madurai 1216, Granada 1240, Jenne 1240, Quanzhou 1250, York 1250, Burgos 1260, Cairo 1260, Toledo 1300, León 1302, Kilwa 1320, Cologne 1322, Samarkand 1404, Florence 1436, Gao 1495 |

Two buildings disappear: Alexandria's lighthouse after 1323 and Gyeongju's pagoda after 1238.

## Speed, old (18a) against new (18c)

Measured on the owner's Mac at 1920×1080, capped at 60 frames a second, old and new in turn, four
rounds, middle value shown. "Worst" is the slowest single frame.

| Setting | Zoom | Old | New |
|---|---|---|---|
| High | far | 60 fps, worst 32 ms | 60 fps, worst 33 ms |
| High | middle | 60 fps, worst 26 ms | 60 fps, worst 27 ms |
| Medium, processor slowed 4× | far | 35 fps, worst 81 ms | 36 fps, worst 81 ms |
| Medium, processor slowed 4× | middle | 60 fps, worst 37 ms | 58 fps, worst 54 ms |
| Low, processor slowed 4× | far | 41 fps, worst 71 ms | 42 fps, worst 55 ms |
| Low, processor slowed 4× | middle | 60 fps, worst 34 ms | 60 fps, worst 35 ms |

- While other heavy work ran on the Mac, the new version was often slower than the old one when
  zoomed out (for example 36 against 51 fps on High).
- On the slowed processor, single rounds on Medium zoomed out fell to 21–25 fps in both versions.
- Memory on High: about 600–620 MB, against 780–820 MB before.
- Time until the map is ready: High 1.4–1.8 s against 1.45–1.49 s; Low 1.5–1.65 s against
  1.55–1.7 s. Measured before the memory change and not repeated on a quiet Mac.
- Download: JavaScript 2.30 of 3.00 MB, pictures 6.57 of 15 MB.

## Simplified

- Venice's tall tower appears with the five-domed church in 1094, though it was later. [U]
- Baghdad keeps one form of its great mosque through the whole game. [U]
- When a great building appears, that town's streets and houses are laid out afresh, so houses move.

## Known faults

- Venice is drawn as an ordinary coastal town with a wooden wall, not as a city on islands.
- In the longest view, towns of one region look much alike; the differences show from middle zoom.
- With "reduce motion" on, the sea and clouds still move, as they did before.

## Not checked

- A real 2019 laptop; only this Mac with its processor slowed.
- The other browser tests, including the multiplayer one. Only the 3D map, smoke and window-picture
  tests were run.
