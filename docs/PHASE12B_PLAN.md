# Phase 12b plan — The illuminated interface: finding and understanding

Started 2 December 2026, from Build Prompt v3 (`docs/BRIEF_V3.md`), Pillar C items 6–9. Branch `phase-12b`.

## Owner decisions (2 December 2026)
1. **Outliner:** a slim panel down the left edge that folds away with one click or key.
2. **Ledger:** keeps the last 100 turns of messages inside the save (save format change with a migration and a fixture-save test).
3. **Readable font:** Atkinson Hyperlegible (SIL Open Font License), loaded only when switched on.
4. **Tooltip cards:** open after a short hover; a click pins a card so its inner terms can be hovered for their own cards.

## Tasks
1. Plan and decisions (this file).
2. Number explanations and nested tooltip cards: town window, top bar, armies, characters.
3. Outliner: armies, fleets, agents, settlements; idle, besieged and troubled markers; click to jump.
4. Message ledger: filters by kind, sorting, last 100 turns kept in the save.
5. Key map for every action, a remapping screen kept in the browser, full keyboard play with a keyboard-only browser test.
6. Accessibility: colour-blind patterns on the political map, interface size 75–200%, screen-reader labels with an automated check, readable-font option.
7. Motion: a seal stamp on confirmations and counting numbers (off with reduced motion); a long-text (+40%) and right-to-left layout test.
8. Tests, screenshots in all three looks, report, playtest checklist and `PROGRESS.md`.

## Acceptance
- Every number in the town window's headline, the top bar's treasury and income, army strength and character attributes explains its sources.
- A keyboard-only browser test plays a turn and opens every main window.
- No button or input without an accessible name (browser check).
- Old saves load (fixture test); determinism suite unchanged.
- Interface usable at 75% and 200% (screenshots).
