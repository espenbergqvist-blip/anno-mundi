# Phase 6b report — Depth, fleets and performance

Date: 29 November 2026 · Status: **built and tested; deployed once merged; waiting for the owner's playtest and "approved"**

## What was built

### Your requests at the start of the phase
- **Ports for every city by the water:**
  - Every city next to the sea or a large lake can now build a harbour, as can historical river ports such as London, Hangzhou and Palembang. Lund's "needs a coast" is fixed.
  - Cities with no water nearby, such as Prague, no longer show the harbour at all.
  - Armies now sail only from a city with a built harbour.
- **Diplomacy within reach:**
  - Each realm now sees and deals only with realms within its reach, so Denmark cannot trade with Japan in 1000.
  - **How reach is measured:** 800 km from each settlement, plus 200 km per road level and 100 km per market level. Harbours add sea reach along sea lanes, and open-ocean lanes count only for seafaring cultures.
  - **Who always stays in contact:** realms at war, or with a treaty or a marriage, and the faithful of a religious authority.
  - **What it controls:** the Diplomacy window, deals, declarations of war, computer diplomacy and starting trade rights.
  - Examples: Denmark knows England, France, the Empire, Sweden, Norway, Poland, Bohemia, Normandy and the Papacy. The Song know the Liao, Goryeo, Japan, Đại Cồ Việt, Dali, Champa, Srivijaya and the Tanguts.

### Equal depth for all 33 playable realms (brief §7.1)
- **Realm events:** 66 events, two per realm, each offering a choice of 2–3 answers, as you chose.
  - Each is rooted in its realm's history around 1000. Examples: England's Danegeld, Basil II's war against the great landowners, Venice's Dalmatian expedition, the Chola temple at Thanjavur, the Song–Liao peace, the Tale of Genji at the Heian court, and Ghana's gold tax.
  - The computer picks its answers by a fixed rule.
  - Your events appear as a card near the top of the screen and never block the map. An unanswered event takes its first answer after 2 turns.
- **Traits:** 48 culture traits (3 per culture group) and 99 realm traits (3 per playable realm), as you chose: both. Examples: "Born in the Purple" (Byzantium), "Ring-Giver" (Norse), "Keeper of the Gold Trade" (Sahel), "Wayfinder" (Polynesia). Every trait has a description and a way to earn it.
- **Rosters:** every culture group now has 10–15 land units.
  - Later-era units arrive in their own time, until Phase 7's technology replaces dates: longbowmen from about 1330, handgunners from 1380, Mamluk cavalry from 1250, Song fire lances from 1130, and others.
  - Ships were added for every culture (1–3 each).
- **Buildings:**
  - All 16 culture groups have a unique building; the 10 new ones include the steppe ordu, the ballcourt, the baray and the ever-normal granary.
  - Every playable realm has a **landmark**, built once in the realm. Examples: the Great Temple of Thanjavur, the Phoenix Hall, the House of Knowledge, Bagrati cathedral and the Akapana platform.

### Full fleets (your decision)
- **Ships and fleets:** ships are built in harbours and form fleets with ship markers on the map. Right-click to sail, with a planned route, and fleets carry on next turn when the voyage is long. Open ocean needs deep-water skill.
- **Carrying armies:** an army boards from its port or from a coast beside the fleet ("Board" in the army panel), and lands on any free shore beside the fleet.
- **Quick sailing to a port** still works, but now needs a fleet with room in the harbour, and the fleet goes along.
- **Blockades:** an enemy fleet lying off a harbour at the end of a turn **blockades** it, which cuts its sea trade.
- **Sea battles:** right-click an enemy fleet beside yours. Ships fight like land units; badly damaged ships are lost, and so is the army aboard a destroyed fleet.
- **Fleets of 1000:** Byzantium, Venice, the Fatimids, Córdoba, Denmark, the Chola, Srivijaya, the Song, the Kalbids, the Zirids, Japan, Goryeo and Tonga start with small fleets.
- **Computer realms** at war build a few ships, blockade the nearest enemy harbour and attack weaker fleets.
- **Straits:** the Bosphorus, the Dardanelles and Gibraltar are narrower than a map tile, so they were opened for ships.

## Brief §10 Phase 6b acceptance

| Criterion | Result | Evidence |
|---|---|---|
| Every playable faction meets the equal-depth rule | ✅ | Data checks: at least 10 units, a unique culture building, a landmark, 3 or more realm traits and 2 or more realm events for every playable realm, and 3 or more culture traits for every culture |
| All 16 rosters complete | ✅ | Every culture group has 10–15 land units, plus ships |
| Full-world AI turn under 10 s | ✅ | 100-turn world run: slowest turn 2.2 s (0.4–1.0 s typical) |
| No faction above 150% of its calibrated work budget on average | ✅ | The highest realm averaged 57% (long-run report) |
| Memory under 1.5 GB after 100 turns | ✅ | 288 MB at the end of the 100-turn world run |

## Test results

- **Unit, property and determinism tests:** 314 pass, with line coverage of 97%.
  - New tests: realm events (computer and human choices, expiry, conditions, effects), trait limits, landmarks, rosters, harbours, diplomatic reach on the real world map, fleets (building, sailing, boarding, landing, too small a fleet, blockade, sea battle, ships launched from the queue), and the format 6 and 7 save upgrades.
- **Browser tests:** 15 pass, adding new tests for events and fleets.
- **Data checks pass,** with the new equal-depth rules.
- **Long run, whole world, 100 turns:**
  - no invariant failures, including the new fleet checks (always at sea, one fleet per tile);
  - 84 wars, 404 battles and 153 captures;
  - 60 realm events, 10 sea battles, 59 blockades and 64 fleets at the end;
  - 255 deals.

## Performance (your Mac, 60 Hz, CPU slowed ×4)

- **Panning:** 57 fps (worst frame 25 ms) at medium zoom and 57 fps (23 ms) close in.
- **First load:** 0.64 s.
- **Computer turns:** within the limits above.

## Known issues

- **Conquest is brisk:** in 50 computer-only years, about 10 realms fell, including Kanem and Venice in one run, and three dynasties died out (Hungary, Ghana, Đại Cồ Việt). Tell me if it feels too warlike.
- **Sea battles are simple:** no wind or weather, and the battle report is the turn-summary line only.
- **The computer never lands armies on an open shore:** it uses quick sailing between ports.
- **Tribute missions are not here yet:** see deviations.
- **Data is model knowledge:** everything historical is marked estimated. The [U] list grew to 787 items, in `docs/PROVENANCE_REPORT.md`.

## Deviations, and why

- **Diplomacy reach and ports:** your decisions, which change the brief's assumption of universal contact.
- **East Asian tribute missions** (planned as an assumption) are deferred to Phase 7, where historical-forces events belong. The Song–Liao peace event covers the most important case for now.
- **Era units use a year until Phase 7's technology.**
- **Straits opened by map overrides:** the Bosphorus, the Dardanelles and Gibraltar.
- **Save format 8,** with upgrades from format 6 and format 7 and fixture tests. Older saves still load.
- **Data:**
  - New files: `data/events/`, `data/fleets/`, and culture and realm trait files.
  - Added to existing data: units, buildings, balance entries (each with a reason) and map overrides.
  - Nothing was deleted or bulk-rewritten.

## How to playtest

Follow `docs/PLAYTEST_PHASE_6B.md` (about 40 minutes, 18 steps).

## Next: Phase 7 in one paragraph

History in motion:
- the world events of brief §5.12, among them the Seljuk migration, the Normans, the Schism of 1054, the Almoravids, the Mongols, the Black Death and the Little Ice Age;
- technology spreading through eras, replacing the unit years;
- victory conditions and an end screen;
- difficulty settings;
- a balance pass with the nightly long runs.
