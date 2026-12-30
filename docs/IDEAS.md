# Ideas parking lot

Ideas that are out of scope for the current phase. Each needs owner approval before it enters a phase.

| Idea | Raised | Notes |
|---|---|---|
| Alternative start dates (e.g. 1050, 1200) | 2026-11-28 | Needs a second data snapshot; big research cost |
| Playable non-state societies with their own mechanics | 2026-11-28 | Would let cultural lands become playable respectfully; needs design work and specialist input |
| Tactical battle module behind the `BattleResolver` interface | Brief v1 | Explicitly not to be built now |
| Translations | Brief v1 | Locale files make it possible later |
| Historical coastline overrides (Zuiderzee, deltas) | 2026-11-28 | Cheap per-tile overrides once Phase 1 bake exists |
| Medieval woodland overrides (e.g. forest belts of central Europe, the Ardennes, the Weald) | 2026-11-28 | Present-day climate draws western Europe as open plains; per-tile terrain overrides with provenance could restore documented woodland |
| Optional Phase 2 hint: city labels that avoid overlapping | 2026-11-28 | At wide zoom a few labels touch (Cairo/Jerusalem); a simple collision pass would tidy this |
| Amazigh (Berber) culture group for the Maghrawa, Zirids, Barghawata and others | 2026-11-28 | Phase 2 uses the Arab–Andalusi group as a stand-in; needs research and its own buildings and units |
| Faction-specific unit rosters (e.g. Magyar horse archers for Hungary, Varangian Guard for Byzantium only) | 2026-11-28 | Phase 2 rosters are per culture group |
| AI that queues builds more ambitiously / spends treasury | 2026-11-28 | Revisit with armies in Phase 3 |
| Defence window when the AI attacks you (choose your stance as defender) | 2026-11-28 | Phase 3 resolves AI attacks during the AI turn; would need a pause in the turn pipeline |
| Split / transfer units between armies in the field | 2026-11-28 | Phase 3 merges by marching; splitting goes through a garrison |
| A true spinning globe on the title screen (the map projected onto a sphere) | 2026-12-02 | Phase 11 flies over the flat 3D map instead |
| Faction data fixes raised while writing realm cards: Chola–Chalukya rivalry not mutual; Srivijaya's rival perhaps Mataram; Hungary's only rival Bulgaria; Kanem's rival the distant Ghana; Rus' rival Poland rather than the Pechenegs; Khmer without rivals (Champa would fit); France starts with 14 settlements; Zirids set to Shia Islam [U] | 2026-12-02 | Needs a small history pass on `data/factions`; not Phase 11 scope |
| A composer's score to replace the generated music | 2026-12-02 | The engine takes recordings per region and mood; the generator stays as the fallback |
| Dynasty names in the Family window: realms without a dynasty name show "House of Byzantine Empire"; give playable realms a proper dynasty, or word it "The ruling house of …" | 2026-12-02 | Found in the Phase 12a screenshots; a faction data task |
| The computer realms plan a second attack with an army that won a battle earlier in the same turn | 2026-12-02 | Phase 12b lets armies march on after a win; the military AI still plans one attack per army per turn |

- **Achievements and the Hall of Chronicles** (Build Prompt v3, Pillar F item 7): local achievements and a gallery of finished campaigns with their exported Chronicles. Owner decision 3 December 2026: a later phase, not 15b.
- **A desktop app** (Build Prompt v3, Pillar G item 3, dream tier): a small native wrapper for Mac and Windows. Owner decision 3 December 2026: not now. The installable web app (Phase 16a) opens in its own window. A native app would need a new toolchain and paid code-signing certificates. Revisit after the outside playtests.
- **Damage that carries over in battle** (found in Phase 17b-1). In the resolver every company of a side strikes the first enemy company in line, and damage beyond what destroys it is lost. That is why most of the new troop matchups (N2) change win rates very little: the extra damage mostly falls on men who were dying anyway, and the number of companies decides close fights. Letting surplus damage carry over to the next company would make matchups and quality count for much more. It changes every battle, so it needs the owner's decision and a full balance pass.
- **An "altiplano" regional culture for Tiwanaku** (found in Phase 17b-2, N1). Tiwanaku shares the Andean culture with Chimor, Sicán and Muisca, so its new units and buildings are shared too, and it has 3 unique buildings against 4 for most cultures. A narrower culture would let it have its own.
- **Several build and training slots for the computer** (found in Phase 17b-2, N11). The richest trade realms (usually the Buyids) still hoard millions, because the computer can build one thing and train one company per town per turn.
- **Storms and sandstorms drawn on the map** (Phase 17b-2, N6/N8): today they appear only in the turn summary and the Chronicle.
- **A new guided tutorial in your own realm** (Phase 17 J2): dropped by the owner on 5 December 2026; the Phase 8 tutorial stays.
- **Green banks and river mist follow a moved river at once** (Phase 17c-1): the 3D map's watered-bank tint and river mist are worked out when the map opens, so after the Yellow River moves they follow only after a reload.
- **More Yellow River courses** (Phase 17c-1): the Eastern Flow branch (1060–1099), the Mongol breach of 1234, and the breaches of 1286–1298 and 1489 could each become a course.
- **Computer realms send real exploring fleets across the Atlantic** (Phase 17c-2): today their crossing from 1450 happens inside the Atlantic contact event.
- **A "Sail anyway?" pop-up** instead of the second right-click into waters beyond your ships (Phase 17c-2), if the owner prefers it.
- **Oceania's own music palette** (Phase 17c-2): it reuses the Americas one.
- **Polynesian voyages to South America** (Phase 17c-2): the sweet potato suggests contact before 1500; it could become an event.
- **An old-map look for the unknown** (Phase 17c-3): the never-known world is plain pale vellum; it could carry "terra incognita" lettering, faint compass lines or drawn sea creatures. Art work, for the owner to decide.
- **Hearsay** (Phase 17c-3): knowing that a far town exists (China's name in Europe, Ghana's gold in al-Andalus) without knowing the way there: a name and a rough place, no outline.
- **Computer explorers** (Phase 17c-3): the computer learns land only by sight and by sharing maps, so its far horizons grow slowly; scouting armies or fleets sent to the edge of the known world would make it curious.
- **Speed ideas: see the numbered list in `docs/SPEED_SEARCH_4.md`** (29 December 2026), which judged every older leftover afresh. Done in speed pass 4: contacts on the screen, the autosave's fingerprint and packing in quiet moments, agents' and armies' hopeless routes. Decided against: one flood to all war targets (it can pick another of two equal routes, so it would change games) and computer realms in several workers (each realm sees the orders of the one before it, and the turn is now ready before End turn is pressed).
- **A beaten army can vanish (last review of speed pass 5, 30 December 2026; also in the live version):** an army beaten in a battle that it only joined, or by a sally, keeps its standing march. If it has fallen back onto the very square on which that march ends, the end of the turn finds "an army of its own" standing there, which is the army itself, joins the two and deletes it; no event says so. If it has fallen back in another direction, it can go two squares in one step. Needs several armies side by side in wartime: it happened 0 times in 245 late turns played by computers alone, and in 568 of 607 cases set up on purpose. Mend: take the march away from an army that is put on its place of retreat (three places in `packages/sim/src/military/combat.ts`), and in `moveArmy` never count an army itself as standing on a square, and stop when the first square does not touch the army. It changes how a game plays out from that moment on, so it was left out of the speed pass; the owner should decide.
- **Troops can march twice in a turn by way of a town** (found 30 December 2026; so since armies can join a garrison): troops that marched into a town of their realm this turn can leave it again with their full movement, and so cross a realm from town to town in one turn. Mending it needs a note on each unit of a garrison (when it came), so a new save format, and it changes how games play out. The computer never does it: it sends no army into a garrison.
- **The map's sharpness follows the monitor** (review of speed pass 5): both maps read the screen's sharpness when they open. A window dragged to a sharper or plainer monitor keeps the old one (a little blurred, or more points drawn than needed) until the map is opened again.
- **From the design review of 14 December 2026** (`docs/REVIEW_2026-12-14.md`, §4 "Bigger bets"; each would be its own phase):
  - *Regional chronicles:* event sets per region and era (West Africa, Indian Ocean, Andes, steppe…; 1000–1150, 1150–1300, 1300–1500), 6–10 short decisions each, plus a "quiet turn nudge" so no human realm goes more than about 4 turns without a decision. Needs history notes and `[U]` marks.
  - *A fair finish for everyone:* Great City lists per region (5 of today's 8 are Mediterranean), ambitions that count toward the score, one achievement per region.
  - *A real ending:* the end screen gives a verdict line, the score parts, the achievements earned this run, and buttons for the Chronicle, the Hall and "try a neighbour on Hard".
  - *The money that matters:* lasting things to spend coin on (endowing a landmark, sponsoring a caravan, paying a neighbour's debts for influence). Design with the owner first.
  - *Computer sea invasions* planned over two or three turns (today the computer sails only within one lane).
  - *Labels that never hide (review 8b):* an enemy capital, or the target of the selected army, always shows its name on the map, even when other names crowd it out.
  - *More regional decisions (batch 4 follow-up):* today one `region_*` decision per culture group, so a quiet realm sees the same one again after a few quiet stretches; add 4–6 per region, split by era.
- **From multiplayer (19 December 2026):**
  - *Automatic saves of its own for an online game* (found 30 December 2026; so since the first online version). An online game is stored in the same five places as the player's own campaign, so five online turns replace all of the campaign's automatic saves, and "Continue" then opens the online game. Until then: save the campaign under a name before an online evening. Better: five places of their own, and a list in which the two are told apart.
  - *Chat between players* inside the game (today, players talk by their own voice or chat app).
  - *Turns in order for realms at war with each other* (everyone else at once), if racing to a town ever feels unfair.
  - *Hidden information online:* every laptop holds the whole game (so all compute the same result); a player with the browser's developer tools could read what fog hides. Sending each player only their own view from the host would close this, at the cost of rebuilding how every screen gets its data.
  - *The host's laptop closing for good mid-turn:* today the guests wait, and someone hosts again from their latest autosave (orders of the unfinished turn are lost). The host could hand the game to a guest automatically.
- **From Phase 19 (28 December 2026):**
  - *Computer realms hoard coin:* in 500-year games a middle realm holds about 25 million coin by 1450, wonders or not. They could spend on armies, gifts or patronage.
  - *Wonders in independent towns* are never worked on, since those towns keep no accounts; one could rise there by itself when history says so.
  - *A count on the Wonders button* (from the visits to the wonders, 29 December 2026): how many steps could be ordered now, as the Idle button counts idle towns and armies.
