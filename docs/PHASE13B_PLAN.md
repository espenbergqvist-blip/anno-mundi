# Phase 13b plan — Faces and stories, part 2: battle pages, "while you waited", the Chronicle

Started 3 December 2026, from Build Prompt v3 (`docs/BRIEF_V3.md`), Pillar D items 2, 3 and 6. Branch `phase-13b`.

## In plain words
- **Battle pages.** Each battle gets a page: a hand-drawn map that replays the resolver's real rounds (played back from the battle record, never re-simulated), both commanders' portraits, the losses, the turning points in a few sentences, and a name such as "The Battle of the Ford at …".
- **"While you waited."** At the start of the player's turn, a short digest of what the other realms did, ranked by how much it matters to the player (wars on them and their allies first, then neighbours, then great events far away). It replaces the "Elsewhere" list of the turn summary.
- **The Chronicle.** A running history of the campaign in the style of a medieval annal: reigns, wars, marriages, disasters and achievements, written deterministically from the events with original wording. Each ruler gets an obituary page when their reign ends. On demand it exports as a printable web page (the browser's Save as PDF makes the PDF).

## Owner decisions (3 December 2026)
1. **Chronicle voice: (b)** an old-fashioned annal voice, readable and sober, with a faith-neutral calendar.
2. **Battle pages: (b)** only the player's own battles (including allies who joined on the player's side).
3. **"While you waited": (a)** inside the turn summary, replacing "Elsewhere", ranked, top 3 highlighted.

## Questions put to the owner (with recommendations)
1. **Chronicle voice:** (a) a sober annal in plain modern English ("In the year 1006 the Kalbids of Sicily declared war on the Empire.") — recommended; (b) a mock-medieval voice ("In this year…, and great was the sorrow").
2. **Which battles get a page:** (a) every battle you fight, plus large battles between others within your reach — recommended; (b) only your own battles.
3. **Where "while you waited" appears:** (a) inside the turn summary, replacing "Elsewhere", ranked, with the top 3 items highlighted — recommended; (b) a separate card before the summary.

## Technical decisions (mine)
- The Chronicle keeps the whole campaign: compact structured entries (not text) in the save envelope beside the ledger, outside the hashed state, so determinism is untouched. Save format 13 with a migration (old saves start an empty Chronicle) and a fixture test.
- Text is generated from structured entries at display time, so it can be translated later.
- Battle names and prose come from the battle record (kind, terrain, river, walls, turning points, outcome), seeded by the battle's turn and tile.

## Tasks
1. Plan (this file).
2. Battle pages: replayed diagram from `BattleRecord.strength` and `events`, portraits, name, prose; opened from the attack cards, the turn summary and the ledger.
3. "While you waited" digest with ranking; replaces "Elsewhere".
4. Chronicle: entries recorded each turn (reigns, successions, deaths, wars, peaces, captures of major towns, marriages, world events, plague and famine, achievements), save format 13 with migration and fixture; the Chronicle window (by reign, with obituary pages); export to a printable page.
5. Check the near-zoom pan frame noted in the Phase 13a report on a quiet machine; fix if real.
6. Tests, report, playtest checklist, `PROGRESS.md`.

## Acceptance
- Every battle the player fights has a page whose diagram replays its recorded rounds; no re-simulation (test: the page is built only from the record).
- The digest lists wars on the player and their allies first (unit test on ranking).
- The Chronicle survives save and load; old saves load (fixture test); the same game gives the same Chronicle text.
- The exported page opens in a new tab and prints cleanly.
- Determinism suite unchanged.
