# Phase 12a report — The illuminated interface: look, emblems and icons

Built 2 December 2026 on the `phase-12a` branch. Plan: `docs/PHASE12A_PLAN.md`. Playtest: `docs/PLAYTEST_PHASE_12A.md`.

**Not deployed to the public site yet.** The site deploys from `main`, so you play Phase 12a on your Mac (four commands in the playtest file). When you write "approved", I merge it, tag `phase-12a`, and the public site updates.

## What was built

### Three looks, chosen in Settings
- You chose **B, Lacquer and gold**, as the default: dark lacquered panels, gold frames, light text, gilded headings.
- **Vellum and gold** (sample A) and **Clean, with manuscript touches** (sample C) are in **Settings → Look**. The choice is kept in the browser and applied before the first picture appears, so the screen never flashes the wrong look.
- Every window, the top bar, the title menu and the realm chooser now take their colours, frames, corners, shadows and fonts from one list of design settings (`packages/ui/src/theme.css`). Colours that had been written into individual windows were replaced with these settings.
- Fixes found while photographing every window in every look:
  - the End turn text and the active Encyclopedia tab were unreadable in some looks;
  - sliders and tick boxes were browser blue;
  - two letters in the display font joined into one shape in headings.
- Windows unfold gently when they open. The motion is off when the computer asks for reduced motion.
- **Fonts checked against the data.** A new test reads every name and text in the game and checks that the book font (Alegreya) has every Latin letter and accent. It does, except three rare phonetic letters (in a Makah, a Mongolian and a Tamil name), which the browser draws from Times New Roman. Any new missing letter fails the test.

### Realm emblems
- Every realm has an emblem, drawn in code from its culture, faith, colour and the year. The same realm always gets the same emblem.
- **Emblems follow the calendar,** as you chose. In 1000 the Latin realms fly banners with crosses or stars. Each switches to a **coat of arms** in a year between 1140 and 1200. The arms obey the heraldic rule of colours and come with a written description (a blazon).
- **Other cultures use their own systems:**
  - Byzantium: a purple and gold cross banner;
  - Eastern Christian realms: cross banners;
  - the steppe: tamgha-style marks;
  - Islamic realms: geometric star roundels, never writing;
  - Japan: round crests (mon);
  - China, Korea, Vietnam, Tibet and the Tangut: square seals with no characters;
  - Africa, the Americas, South and Southeast Asia and Polynesia: banners with textile and architectural patterns.
- No people, animals, gods, sacred symbols or letters appear, and no real coat of arms or flag is copied.
- **Where they show:**
  - the top bar, the realm chooser's list and card, the new-game list;
  - the town window, Family, agents, Diplomacy, Military and battle reports, the Encyclopedia;
  - capitals' name plates on the 3D map.
- Sheets of every emblem: `docs/mockups/phase12a/emblems_1000.png` and `emblems_1200.png`.

### Icons
- **223 original icons, all drawn in code,** in one style. A helper drew them; I reviewed both sheets (`docs/mockups/phase12a/icons_dark.png` and `icons_light.png`).
- **The set:**
  - 14 core buildings;
  - 26 places of worship, one per faith with a temple chain, each with its own architecture;
  - 33 cultural buildings and landmarks;
  - 29 troops and ships;
  - 30 resources;
  - 30 technologies;
  - 35 trait themes;
  - 5 agents, 5 figures (coin, people, order, food, faith), 15 states (war, siege, plague and so on);
  - one fallback.
- **A completeness test** reads every data file:
  - every building chain (135) has a matching icon;
  - every unit (347) has a troop or ship icon;
  - all 30 resources and all 30 technologies have their own unique icon;
  - all 350 traits and retinue members resolve, with none on the fallback.
- **Where they show now:**
  - buildings, troops and agents in the town window;
  - the town's figures (population, order, income);
  - the treasury in the top bar;
  - technologies;
  - character traits.
- Icons take their colour from the look, so they read on dark and light panels alike.

## Test results
- **Unit tests:** 447 of 447 pass (434 before this step). New tests cover:
  - icons, including that every icon drawing is well formed;
  - emblems, including the rule of colours and the calendar;
  - font coverage.
- **Browser tests:** 30 of 30 pass on the 2D and 3D maps, including a new one: "the look can be changed and is remembered after a reload".
- **One real bug caught by the browser tests and fixed:** the Universities technology icon was drawn wrongly, and the browser reported an error. A new test checks every icon's drawing.
- **Data, lint, types, formatting:** all clean.
- **Determinism unchanged.** Nothing in the game rules (`sim`, `ai`) changed in this phase, and the save format is the same.

## Speed (brief §10)
| Check | Result | Target |
|---|---|---|
| First load at 50 Mbit/s, empty cache | 3.2–6.3 s to the title screen | under 8 s ✅ |
| Sound loaded on the title screen | 2.24 MB | under 3 MB ✅ |
| Game code (compressed) | 1.92 MB (was 1.88) | under 3 MB ✅ |
| Panning, average | 115–140 fps | 50 fps ✅ |
| Panning, worst single frame | 360–390 ms once per run at mid zoom | no frame over 50 ms ❌ |

**About the worst frame:** I measured `main` (the version on the public site) on the same Mac a few minutes later. It has the same single slow frame (about 400 ms), so Phase 12a did not cause it. Switching the new map emblems off did not change it either. It is one pause during a long pan, probably the map loading a new piece of detail. I will find and fix it as its own task. It is not part of this phase's scope, and it does not block approval.

## Before and after
- Before: `docs/mockups/phase12a/before_game.png` and `before_newgame.png`.
- After (Lacquer and gold): `docs/mockups/phase12a/after_game.png` and `after_newgame.png`.
- Every window in all three looks (30 pictures): run `npx tsx tools/ui-shots.ts` after `npm run build`. The pictures go to `docs/mockups/phase12a/shots/`. They are kept out of the repository because they take 19 MB.

## Known issues and honest notes
- **The 2D map does not show emblems yet,** only the 3D map's capitals. Armies on the 3D map keep their coloured banners; an emblem is too small to read there.
- **Resource icons exist but no window lists resources yet.** They will be used by the ledger in Phase 12b.
- **Trait icons are chosen by keywords** in the trait's name. A few are debatable: "Bound by Oath to the King" has a crown, and "Lord of the Mountains and Seas" has a ship.
- **Places of worship for faiths without temples of stone,** for your review:
  - Slavic and Baltic: a sacred oak inside a palisade;
  - Uralic: a spruce grove;
  - Tengri: an ovoo cairn;
  - Aboriginal Australian: a rock outcrop and waterhole, with no dot-painting motifs;
  - Lowland South American: a communal house (maloca).
- **Emblem questions** (all marked [U] in `docs/HISTORY_NOTES.md`; everything is from model knowledge and needs checking):
  1. Is 1140–1200 too early for arms in Poland, Hungary, Bohemia, Croatia and the Gaelic and Welsh realms?
  2. Should the Liao and Yuan use tamgha or seals?
  3. Should the Byzantine four-arcs cross start later than 1260?
  4. Is a mon right from 1000, before crests were used on banners?
  5. Could the rayed disc on South Asian banners be read as a sun god?
- **"House of Byzantine Empire"** in the Family window reads oddly. It comes from older data (dynasty names), not this phase, and is logged in `docs/IDEAS.md`.

## Deviations from the brief
- **Phase 12 split in two** (your decision): nested tooltips, the outliner, the ledger, accessibility and remappable keys come in 12b.
- **Emblems on the map** appear on 3D capitals only (see above).

## Files (for the record)
- **New:**
  - `packages/ui/src/theme.css`;
  - `packages/ui/src/emblems/`;
  - `packages/ui/src/icons/`;
  - `packages/app/src/fonts.test.ts`;
  - `tools/ui-shots.ts`, `tools/emblem-sheet.ts`, `tools/icon-sheet.ts`;
  - `docs/mockups/phase12a/`.
- **No data file was deleted or rewritten.** `docs/HISTORY_NOTES.md` gained a section for the emblems.
- **No new npm packages.**

## Next
After your "approved": merge to `main`, tag `phase-12a`, deploy. Then Phase 12b: nested tooltips, the outliner, the ledger, accessibility and remappable keys.
