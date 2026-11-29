# Phase 6b plan — Depth, fleets and performance

Started 29 November 2026, after the owner approved Phase 6a. Brief sections: §5.8 (fleets), §5.12 (event format), §7.1 equal depth, §7.4 rosters, §10 Phase 6b acceptance.

## Restated in plain language

**Equal depth.** Every one of the 33 playable realms gets:
- a full building tree, including a unique building;
- at least 10 units;
- a fitting succession law;
- at least 3 traits of its own;
- at least 2 events of its own, with choices.

**Rosters.** All 16 culture rosters are completed.

**Full fleets.** Ships are built in ports and sail as fleets with routes like armies. They carry armies, blockade ports (which cuts sea trade) and fight sea battles.

**Performance.** The brief's limits on the whole world:
- a computer turn under 10 s;
- no realm over 150% of its computer work budget on average;
- memory under 1.5 GB after 100 turns.

## Owner decisions (29 November 2026)

1. **Full fleets** are part of 6b.
2. **Events** offer a choice of 2–3 answers. The computer picks by a fixed rule for its own realms.
3. **Traits:** 3 or more for each culture group (about 48) **and** 3 or more for each playable realm (about 99).
4. **Ports:** every city next to water (sea or lake) can build a port; Lund's "needs a coast" was a bug. Cities with no water nearby, such as Prague, do not show the port at all.
5. **Diplomacy range:** a realm sees and deals only with realms within its reach.
   - Reach grows with development: roads, ports and markets, and sea routes, with deep-water routes counting only for deep-water cultures.
   - No Denmark–Japan trade in 1000.
   - Starting trade rights and attitudes follow the same reach.

## Assumptions (stated; I continue unless the owner objects)

1. **Unique buildings:** one per culture group, which means 10 new ones. Each playable realm also gets a unique landmark where history offers one, for example Hagia Sophia, the Brihadisvara temple or Byōdō-in. Phase 6b's acceptance needs at least one unique building per realm, and the culture building counts.
2. **Later units:** they carry a `fromYear` (for example longbowmen from about 1330 and handgunners from about 1380) until Phase 7's technology replaces it.
3. **Events:** they use a small engine now:
   - **format:** `data/events/*.json`, as in brief §5.12;
   - **triggers:** a year window, the faction, conditions and a chance per year scaled by pacing;
   - **choices:** effects from a closed list.

   The large world events (the Mongols, the Black Death and others) remain Phase 7.
4. **Tribute missions** (an open Phase 5 issue) arrive as East Asian faction events and as a deal item.

## Task list (milestones; each ends with tests green and a commit)

- **6b-1 Owner fixes:**
  - ports for every city next to water, with sea lanes for all of them; sailing and sea trade need a built port; port options hidden inland;
  - diplomacy reach: who you know, who can deal, and starting trade within reach.
- **6b-2 Events:** the engine, the event window, computer choices, save format 7, and at least 66 realm events with original text and provenance.
- **6b-3 Traits:** about 48 culture traits and about 99 realm traits, with triggers and original wording.
- **6b-4 Rosters and buildings:** every culture at 10–16 units with `fromYear` for later units, unique buildings for the 10 remaining cultures, and realm landmarks.
- **6b-5 Fleets:** ship units, fleets on the map, carrying armies, blockades, sea battles, fleet AI, and screens.
- **6b-6 Performance:** a work-budget report per realm, memory after 100 turns, and tuning.
- **6b-7 Acceptance:** docs, checklist, report and deployment, then stop for "approved".
