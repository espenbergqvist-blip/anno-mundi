# Phase 13a plan — Faces and stories, part 1: a harder computer, portraits, event pictures

Started 3 December 2026, from Build Prompt v3 (`docs/BRIEF_V3.md`), Pillar C items 3–4, plus an owner request. Branch `phase-13a`.

## Owner decisions (3 December 2026)
1. **Phase 13 is split in two.** 13a: a harder computer, portraits and event pictures. 13b: battle pages, the "while you waited" digest, the Chronicle and obituaries.
2. **Portrait style:** chosen from three sample sheets before the full set is built (A manuscript miniature, recommended; B painterly bust; C silhouette medallion).
3. **Owner request: the computer is too passive.** Normal becomes clearly harder: a neighbour should be expected to attack a player with weak borders within the first 10–15 years. Hard and Very hard move up with it.

## Assumptions (stated, not blocking)
- The Chronicle (13b) exports as a printable web page; the browser's Save as PDF makes the PDF. No new dependency.
- No narrator voice in this phase.
- All pictures are drawn in code; no AI-generated art (brief §4).

## Tasks
1. Plan and decisions (this file).
2. Harder computer: measure wars, battles, captures and attacks on the player over long all-AI runs; change the binding rules and numbers (data in `balance.json` with a `why`); let a victorious army attack again in the same turn; re-measure; check turn time and that no realm snowballs or goes bankrupt.
3. Portrait samples (three styles) for the owner.
4. Portrait system in the chosen style: layered parts by culture group, faith, rank, sex and age, dress by era; deterministic from the character id; traits shown subtly; display only (outside `sim`). Shown in Family, character cards, Diplomacy, agents, generals and the realm chooser.
5. Event pictures for every realm event and world event, in the manuscript style, with sober depictions of plague, famine and war.
6. Tests (portrait determinism and coverage of every culture, an event picture for every event, AI behaviour tests), report, playtest checklist, `PROGRESS.md`.

## Acceptance
- Over 60 turns of the full world on Normal, computer realms declare noticeably more wars and fight more battles than on `main` (numbers in the report), and at least one attacks a passive human player in most seeds.
- Average turn time stays within the brief's limit.
- Determinism suite passes; any change to the golden hash is explained.
- Every character in the 1000 scenario gets a portrait; same character, same portrait.
- Every event has a picture; none missing (test).
