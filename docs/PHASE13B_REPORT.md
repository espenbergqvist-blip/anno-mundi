# Phase 13b report — Faces and stories, part 2: battle pages, "while you waited", the Chronicle

Built 3 December 2026 on the `phase-13b` branch. Plan: `docs/PHASE13B_PLAN.md`. Playtest: `docs/PLAYTEST_PHASE_13B.md`. **Approved by the owner on 3 December 2026.**

## Your decisions
1. **Chronicle voice (b):** an old-fashioned annal voice ("In the year 1003, …"), readable and sober, years as plain numbers (no faith-specific calendar).
2. **Battle pages (b):** a full page only for your own battles, including battles where your allies joined you.
3. **"While you waited" (a):** inside the turn summary, replacing "Elsewhere", ranked, with the top three highlighted.

## What was built
- **Battle pages.** Every battle you fight gets a page:
  - a name from the ground and the kind of battle ("The Battle of the Ford at …", "The Storming of …", "The Relief of …");
  - a hand-drawn plan that plays back the recorded rounds (**Play** or the **Round** slider), built only from the battle record, never fought again;
  - both commanders' portraits, the losses per unit, and the turning points in a few sentences.
  - The page opens after a battle you start, from **Battle report** on attack cards, and from **Read the report** in the turn summary.
  - Pictures: `docs/mockups/phase13b/battle_page_field.png`, `battle_page_assault.png`.
- **"While you waited."** The turn summary's news from other realms is ranked by how much it matters to you: wars on you and your friends first, then neighbours, then world events, then distant realms. The top three are in bold with a coloured edge.
- **The Chronicle** (key **Y** or the top-bar button). Your realm's history in annal style, written from what happened:
  - reigns, deaths and heirs, births and marriages;
  - wars, peaces and alliances;
  - sieges and captures of capitals, great battles (3,000 men or more), revolts;
  - inventions, notable buildings, great cities, your story choices, world events, plague, harsh winters, eras, goals and the campaign's end.
  - Chapters follow reigns, each with the ruler's portrait. When a reign ends, an obituary page closes it.
  - **Export** opens a printable page (Print → Save as PDF); **Save as web page** downloads it.
  - Pictures: `chronicle.png`, `obituary.png`, `chronicle_export.png`.
- **Saves:** format 13. The Chronicle is kept for the whole campaign; older saves load and start an empty Chronicle (fixture test).

## Test results
- **Unit tests:** 550 of 550 pass (509 at the end of 13a). New tests cover the digest ranking (wars on you and your friends first), the battle plan (built only from the record, blocks shrink with recorded losses), Chronicle recording and text (same game, same words), and the save migration.
- **Browser tests:** 45 of 45 pass on the 2D and 3D maps (44 in 13a), including new ones: the battle page after storming Sredets, and the Chronicle surviving save and reload word for word, with its export.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** the game rules did not change. The fingerprint (golden hash) changed only because of the save version number (checked).

## Speed (brief §10)
- Game code (compressed): 2.01 MB of 3 MB (1.99 MB in 13a).
- The Chronicle and digest run after the turn and on opening; the turn time is unchanged.

## Known issues and honest notes
- **Battle pages are not in the Ledger yet** (the plan said they would be). They open from the places above.
- A battle page shows the **current** ruler's portrait if the commander was the ruler and has since changed; obituary portraits use the ruler's dress at the time you look.
- "Ford" names are used whenever a river edge was involved, which can be loose.
- Losses in the pursuit after a battle are shown together with the last round.
- The Chronicle can repeat a phrase within the same year when much happens.
- The Chronicle does not record riots, bankruptcy, or sieges of towns other than capitals.
- The Chronicle follows only your realm; in hot-seat each player has their own.
- The "great battle" size (3,000 men) and the digest weights are display settings in the code, not balance numbers in `balance.json`; they do not affect play.
- English place names that begin with "the" are handled by a small word list.

## Deviations from the brief
- None beyond your three decisions and the Ledger gap above.
- **No new npm packages.** No data file was deleted or bulk-rewritten.

## Next
Merge to `main`, tag `phase-13b`, deploy. Then Phase 14 of Build Prompt v3.
