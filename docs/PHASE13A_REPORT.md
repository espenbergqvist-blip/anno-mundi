# Phase 13a report — A harder computer, portraits and event pictures

Built 3 December 2026 on the `phase-13a` branch. Plan: `docs/PHASE13A_PLAN.md`. Playtest: `docs/PLAYTEST_PHASE_13A.md`.

**Not deployed to the public site yet.** The site deploys from `main`, so you play Phase 13a on your Mac (four commands in the playtest file). When you write "approved", I merge it, tag `phase-13a`, and the public site updates.

## Your requests
1. **A harder, less passive computer.** See below.
2. **A clear alert when war is declared on you.** A card drops into the middle of the screen with a red seal, the realm's emblem and ruler, and a red glow at the edges, plus the war sound. It lists your allies who join you, the friends of a realm you attacked who join against you, and holy wars called on your towns. **Show on the map**, **Open diplomacy**, **To arms**. Attack cards from the same turn follow once it is closed. Picture: `docs/mockups/phase13a/war_declared.png` (a real game: the Kalbids of Sicily declared war in winter 1006, with the Rus at your side).
3. **Negotiate from a town.** A foreign town's window has a **Negotiate** button that opens Diplomacy with that realm chosen, or says when the realm is out of reach.

## A harder computer
**What was wrong** (measured over 60 turns of the whole world, Byzantium giving no orders):
- No computer realm ever declared war on the player, at any difficulty. Only the starting war with Bulgaria ever reached you.
- The war check compared whole realms. Byzantium's neighbours have 5–30% of its strength, so none could ever pass.
- The computer's thinking budget was spent on buildings before war planning ran: the 27 largest realms, Bulgaria among them, were starved of military planning in most turns.
- War dice were low, "defensive" realms rolled higher than "opportunist" ones (a mistake), and difficulty barely changed behaviour.

**What changed** (`packages/ai`, all numbers in `data/balance.json` with a reason):
- War planning has its own thinking budget.
- The war check compares strength **at the shared border**, and a realm already at war counts for less, so neighbours pile in on a busy realm. A realm needs a cash reserve and no deficit before declaring.
- War chances raised and the personality mistake fixed.
- Difficulty now changes the strength needed to declare war, the chance of winning needed to attack (Easy 75%, Normal 60%, Hard 55%, Very hard 50%), whether walls are stormed (Easy: never), and how many times an army may act in a turn (Easy 1, Normal 2, Hard and Very hard 3), using the Phase 12b rule that a winning army marches on.
- Armies prefer enemy realms over unclaimed land and join sieges their side has already begun.
- The difficulty texts in the New game window describe the new behaviour.

**Before and after** (60 turns, passive Byzantine player):

| Difficulty | Realms declaring war on you (besides Bulgaria), before → after | Towns you lose, before → after |
|---|---|---|
| Easy | none → 2–4, the first around 1008 | 3 → 0 |
| Normal | none → 2–3, the first by 1006–1010 | 2–4 → 24–33 |
| Hard | none → 3, from 1007 | 3 → 44 |
| Very hard | none → 5, from 1003 | 10 → 46 |

- Bankruptcies of computer realms went down (Normal: about 130 → 111 per 60 turns).
- No runaway realm: the largest (Song) ends at 116–133 settlements, against about 112 before.
- Turn time for the whole world stays far below the limit: about 0.23 s on average, worst 0.4 s in a single run.
- These losses assume you never defend. On Normal and above you now need to watch your borders.

## Portraits (your choice: style A, manuscript miniature)
- Every character gets a portrait drawn in code from their realm's culture and faith, rank, sex and age: same person, same face; hair greys and lines appear with age; dress follows rank and changes over the centuries; some traits show subtly (never as caricature).
- 32 kinds of headwear and 16 kinds of dress across all 16 culture groups.
- Shown in: the Family window (tree and card), Diplomacy (list and chosen realm), the army panel (generals), the agent panel, the realm chooser, the top bar, and the war card.
- Pictures: `docs/mockups/phase13a/portraits_final.png`, `family_portraits.png`, `diplomacy_portraits.png`, `chooser_portraits.png`. The three samples you chose from: `portraits_A.png` (B and C were dropped).

## Event pictures
- All 82 events (67 realm events, 15 world events) have a picture in the same manuscript style, from 25 scene types (council, coronation, building a place of worship, market, harbour, fleet, army on the march, scholars, famine, plague, envoys, caravan, voyage and others) in 22 regional settings. Places of worship follow each faith; ships follow each region (9 kinds).
- Plague is a quiet town with shuttered doors and a lantern procession; famine is cracked fields under a pale sun; wars are columns seen at a distance. No sacred figures are shown.
- Realm events show the picture at the top of the card; world events show it in the turn summary.
- Which picture each event uses is data (`data/presentation/event_pictures.json`); the data check fails if any event lacks one.
- Pictures: `docs/mockups/phase13a/events_sheet_1.png`, `events_sheet_2.png`, `event_card.png`.

## Test results
- **Unit tests:** 509 of 509 pass (475 at the end of Phase 12b). New tests cover the computer's war decisions (border strength, opportunism, cash reserve, difficulty thresholds, attacking twice, the separate budget, determinism), the war card, portraits (determinism, every culture group, religion, rank and every character of 1000), and event pictures (every event has one, every scene draws in every setting).
- **Browser tests:** 44 browser tests on the 2D and 3D maps. New checks: portraits in the Family window, the event picture on the event card, and Negotiate opening Diplomacy with the right realm.
  - In the full run, 43 passed and one failed: the keyboard march test, a test that depends on timing. It also failed in some runs of its own while the Mac was very busy, and passed in the next 10 runs (4 alone, 6 with its file). `main` passed it every time I tried. I gave it a fixed seed so it plays the same game each run. If it fails again on the test server, I will look deeper.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** the game rules (`sim`) did not change in this phase; the computer's decisions changed, which is expected. The fixed-seed fingerprint is unchanged (that run uses no computer players). The computer stays deterministic: same seed, same game (tested).

## Speed (brief §10)
Measured back to back with `main` on the same busy Mac (load average 9–25):

| Check | Phase 13a | `main` | Target |
|---|---|---|---|
| First load at 50 Mbit/s, empty cache | 5.8–6.5 s | 5.4 s | under 8 s ✅ |
| Game code (compressed) | 1.99 MB (was 1.93) | 1.93 MB | under 3 MB ✅ |
| Panning average, 60 frames a second cap | 40–43 fps | 43 fps | 50 fps ❌ (same as `main`) |
| Worst frame, mid zoom | 31–33 ms | 33 ms | 50 ms ✅ |
| Worst frame, near zoom | 58–63 ms | 33 ms | 50 ms ❌ |

- The average shortfall is the one already on the public site (Phase 12b report).
- The worse single frame at near zoom showed in both Phase 13a runs, so it may be real and not just noise. Nothing new is drawn on the map in this phase; my best guess is the new pictures being prepared while the map moves. I will measure it again on a quiet Mac and fix it in 13b if it holds.
- The computer's turn for the whole world takes about 0.23 s on average.

## Known issues and honest notes
- **Portraits use the realm's culture and faith,** not the person's own: a foreign-born queen is dressed as her new realm.
- **Agents** have no age or sex in the game, so they are drawn as men who look older as their skill rises.
- **Faces are restrained:** no expressions beyond a slight smile or frown. Figures in event pictures are small with blank faces; crowds look alike, and the army-on-the-march pictures resemble each other apart from region.
- **The steppe palette** is shared by the Liao, Seljuks and Mongols in event pictures.
- **Cultural review:** dress, headwear, architecture and ships are from model knowledge, marked `estimated` with `[U]` items in `docs/HISTORY_NOTES.md`. Dress dates (1185, 1200, 1220, 1330, 1350, 1368) are simplifications.
- **The computer does not remember** targets it could not reach (that would need memory outside the game state, which the rules forbid); it now prefers reachable enemies instead.
- **World-event pictures** were checked on the contact sheets, not in a running game: none happened within the test's 25 turns.

## Deviations from the brief
- **Phase 13 split in two** (your decision): battle pages, the "while you waited" digest, the Chronicle and obituaries come in 13b.
- **Owner requests added:** the harder computer, the war card, Negotiate from a town.
- **Portraits for every character from layered parts**: done in one style; the brief's "dream tier" painted base sets are not part of this phase.

## Files (for the record)
- **New:** `packages/ui/src/portraits/` (engine, `PortraitOf.tsx`), `packages/ui/src/illustrations/`, `packages/ui/src/WarAlert.tsx`, `packages/ai/src/militaryAi.test.ts`, `data/presentation/event_pictures.json`, `tools/portrait-sheet.ts`, `tools/portrait-shots.ts`, `tools/event-sheet.ts`, `docs/mockups/phase13a/`.
- **Data:** `data/balance.json` gained the new computer numbers and removed three it replaced (`ai.attackMinBp`, `ai.assaultMaxWallPct`, and an interim key); `docs/HISTORY_NOTES.md` gained portrait and event-picture sections. No data file was deleted or bulk-rewritten.
- **No new npm packages.**

## Next
After your "approved": merge to `main`, tag `phase-13a`, deploy. Then Phase 13b: battle pages with a replayed map, the "while you waited" digest, the Chronicle and obituaries.
