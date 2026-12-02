# Phase 12b report — Finding and understanding: cards, outliner, ledger, keys, accessibility

Built 2 December 2026 on the `phase-12b` branch. Plan: `docs/PHASE12B_PLAN.md`. Playtest: `docs/PLAYTEST_PHASE_12B.md`.

**Not deployed to the public site yet.** The site deploys from `main`, so you play Phase 12b on your Mac (four commands in the playtest file). When you write "approved", I merge it, tag `phase-12b`, and the public site updates.

## Your requests during the phase
1. **Less blur when zoomed in.** The depth blur now starts only in the top third of the screen and is much weaker. When you are close to the ground, the whole view stays sharp. Pictures: `docs/mockups/phase12b/focus_before.png` and `focus_after.png`.
2. **Governors calm their towns more.** Any governor now gives **+5% public order**, plus **0.75% for each point of Administration**. A governor with Administration 8 gives +11%. Before, the bonus came only from traits. Both numbers live in `data/balance.json` with a reason.
3. **The building pop-up no longer gets stuck.** The cause: after you clicked a building, the browser handed focus back to that icon later (for example when you came back from another program), and focus re-opened the pop-up. Now focus opens it only when you use the keyboard. The pop-up also closes when the mouse leaves, when you click elsewhere, scroll, or switch programs. A browser test reproduces the old bug and passes on the fix.
4. **Attacks during the turn are shown plainly.** When another realm attacks one of your armies or towns, a card appears at the top with a short shake and a war sound:
   - who attacked, and where;
   - **the outcome in large letters**, green if you held and red if you lost, such as "You were defeated. Thessaloniki is now under siege.";
   - the losses on both sides.
   **Show on the map** jumps there and the attacked town flashes red. **Battle report** opens the full report.
5. **Armies keep moving after a win.** An army that attacks and wins keeps the rest of its movement, minus a quarter of its full movement for the battle. It can march on and attack again in the same turn. An infantry army has 12 movement: after one win it has up to 9 left, after two up to 6, after three up to 3. The same holds for storming a town, or walking into an empty one.
   - A lost battle still ends the army's turn.
   - Starting a siege still ends the army's turn.
   - The battle cost (25%) is in `data/balance.json`, so it is easy to change.
   - Armies standing next to a battle still join it, so two enemy armies side by side are one battle, not two.
   - The computer realms do not plan a second attack yet; their armies only gain the movement to march on. I logged this in `docs/IDEAS.md`.

## What was built (the planned phase)

### Explanation cards (your choice: open after a short hover, click to pin)
- Rest the mouse on **Public order**, **Income per turn**, your **coins** in the top bar, or a character's **Command**, **Administration** and other qualities. A card lists every part of the number.
- **Cards inside cards.** Dotted words in a card (Garrison, upkeep, trade, riot…) open their own card. Click a card to pin it, so you can move into it. There is no limit on depth.
- **Escape** closes the top card only; clicking elsewhere closes the rest.
- "Buildings" in the order card lists each building and its share.
- 31 glossary terms are written. A test checks that every dotted word has an entry. Two texts were corrected against the actual game rules: a riot stops all income and building, and trade needs a route through your own land, independents, trade rights or an alliance.

### Outliner (your choice: a slim panel on the left that folds away)
- Lists your armies, fleets, agents and towns, with marks for idle, marching, besieging, besieged, rioting and not building.
- Click a line: the map jumps there and opens it. **Only what needs attention** filters the list.
- **O** or the ◂ button folds it away. It stays folded after a reload.

### Ledger (your choice: the last 100 turns, kept in the save)
- **Ledger** in the top bar, or **L**. Every turn message, court event and diplomacy message, by date.
- Filters: **My realm / The world**, kinds of news (war, realm, court…), a search box, newest or oldest first.
- Saved with the game. **The save format moved to version 12.** Older saves load and simply start with an empty ledger. A fixture test proves it.
- The ledger sits beside the game state, not inside it, so it cannot affect what happens in the game.

### Keys and keyboard play
- **H** shows every key. **Settings → Keys…** lets you change any of them. A clash swaps the two keys, and **Reset to defaults** undoes everything.
- The whole game can be played without a mouse:
  - **.** and **,** go through your towns;
  - **N** and **B** go through your armies;
  - **M** marches the selected army: type a town's name.
- **Tab**, **Enter** and **Escape** work in every window. The hint line at the bottom shows your own keys.

### Accessibility
- **Interface size 75% to 200%.** Everything fits; long windows scroll. Pictures: `docs/mockups/phase12b/ui-75-town.png`, `ui-200-*.png`.
- **Readable font** (your choice: Atkinson Hyperlegible). It loads only when switched on. Picture: `readable-font-town.png`.
- **Colour-blind-safe realm colours with patterns** (stripes, dots, grids) on the political map, in 2D and 3D. Pictures: `colour-blind-patterns-2d.png` and `-3d.png`.
- A screen-reader check tests that buttons and windows have names.

### Small motion
- A **wax seal** with your emblem presses where you clicked when you start a building, recruit, sign a treaty or declare war.
- The treasury **counts** to its new value.
- Both are off when the computer asks for reduced motion.

### Test languages
- `?pseudo=long` makes every text 40% longer, and `?pseudo=rtl` turns the layout right to left. A browser test checks that nothing important is cut off. This prepares for translations.

## Test results
- **Unit tests:** 475 of 475 pass (447 at the end of Phase 12a). New tests cover:
  - the ledger in saves, including loading an old save;
  - glossary links;
  - keys and clashes;
  - colour patterns;
  - attack cards;
  - the governor bonus;
  - an army that wins, marches on and attacks again in one turn, and a beaten army that stops.
- **Browser tests:** 43 of 43 pass on the 2D and 3D maps (30 before). New tests cover the ledger, outliner, cards, keys and keyboard play, the stuck pop-up, accessibility, interface sizes and the test languages. The army and siege tests were run again after the battle change and pass.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** game rules changed in two places, the governor bonus and movement after a won battle, both read from data. The fixed-seed fingerprint changed only because the save version number is part of the state. I checked that the old number gives the old fingerprint.

## Speed (brief §10)
| Check | Result | Target |
|---|---|---|
| First load at 50 Mbit/s, empty cache | 1.2–2.7 s to the title screen | under 8 s ✅ |
| Sound loaded on the title screen | 2.24 MB | under 3 MB ✅ |
| Game code (compressed) | 1.93 MB (was 1.92) | under 3 MB ✅ |
| Panning, average, capped at 60 frames a second like a normal screen | about 45 fps | 50 fps ❌ |
| Panning, worst single frame, capped at 60 | 27–32 ms | no frame over 50 ms ✅ |
| Panning, average, uncapped | 133–141 fps | 50 fps ✅ |

**About the 45 fps:** I measured `main`, the version on the public site, the same evening on the same Mac. It also gives 45 fps at 60, with the same worst frame, so Phase 12b did not cause it. The Mac was very busy that evening (load average 4 to 20), which may explain part of it. The old pause of about 400 ms appeared once in the uncapped run (335 ms) but not in the capped runs. Both stay on the list as a separate speed task.

## Known issues and honest notes
- **Readable font:** Atkinson Hyperlegible lacks 71 letters used in names, mostly letters with macrons and dots below and the ʻ ʼ ʾ ʿ marks. The browser draws those from another font. It also draws zero with a slash.
- **Colour-vision simulation** used to check the palette is from model knowledge and needs verification. Two realm colours changed so they stay apart for all three common kinds of colour blindness.
- **The minimap** does not show patterns yet, only colours.
- **Keyboard march list** offers every town by name. It does not check first whether a route exists. If none exists, the army does not move, just as with a mouse order to an unreachable place.
- **Ledger texts are stored in English.** If the game is translated later, old ledger lines stay in English.
- **The slow pan frame** from Phase 12a (one pause of about 400 ms during a long pan) is still there. It is on `main` too. It is still a separate task.
- **Flaky browser tests under heavy load.** When this Mac was very busy (load average 16–47), some browser tests ran out of time. They pass when run again on their own.

## Deviations from the brief
- **Owner requests added mid-phase:** the blur, governors, pop-up fix, attack cards, and armies moving on after a win, as listed above.
- None of the planned items was dropped.

## Files (for the record)
- **New:**
  - `packages/ui/src/tips/`, `Outliner.tsx`, `Ledger.tsx`, `AttackAlert.tsx`, `Keys.tsx`, `motion/`;
  - `packages/app/src/keymap.ts`, `keyboard.ts`, `focus.ts`, `colourVision.ts`;
  - `packages/render/src/patterns.ts`;
  - the readable font and its licence in `packages/app/src/fonts/`;
  - browser tests for the ledger, outliner, cards, keys, accessibility, interface size and test languages;
  - `tests/fixtures/save_v11.json`.
- **Data:** `data/balance.json` gained two governor numbers and the battle movement cost. No data file was deleted or rewritten.
- **No new npm packages.** The font is a file with its licence (SIL Open Font License) recorded in the credits.

## Next
After your "approved": merge to `main`, tag `phase-12b`, deploy. Then Phase 13 as set out in `docs/BRIEF_V3.md`.
