# Phase 8 plan — Hot-seat and polish

Started 29 November 2026, after the owner approved Phase 7. Brief sections: §3 (hot-seat ready), §10 Phase 8 acceptance.

## Restated in plain language

- **Hot-seat:** 2–8 people share one computer, each leading a realm.
  - Each player takes a turn in order. Between players, a hand-over screen hides the map and every panel until the next player confirms they are at the keyboard.
  - Each player sees only their own fog of war, turn summary, offers and events.
  - After the last human ends their turn, the computer plays and the turn resolves.
- **Encyclopedia:** generated from the data. It lists every faction, unit, building, religion, culture, technology and source, with provenance.
- **Tutorial:** a guided first 5 turns, with steps that tick off as you do them: select a city, set taxes, build, recruit, form an army, march, use diplomacy and technology, end the turn.
- **Settings:** scroll speed, interface size, a colour-blind-safe palette, and the default pacing. They are kept in this browser.
- **Keyboard shortcuts:** one help overlay lists every key.
- **Credits and licences:** every map data source and software library with its licence, checked against the project's dependencies.

## Owner decisions

1. **29 November 2026: no limit on how big a realm can be.** A player may conquer the whole world, and play may continue after a victory.
   - The game has no cap.
   - The brief's 25% check in the nightly suite stays only as a measure that computer realms do not snowball when left alone. It never restricts play.

## Assumptions (stated; I continue unless the owner objects)

1. **Play order:** human players take turns in the order chosen at New game. The computer moves after the last human.
2. **Tutorial:** it uses Byzantium on the Mediterranean map, and can be started from the New game window.
3. **Settings storage:** settings are stored in the browser, as a per-player convenience. They are not in saves.

## Task list (milestones; each ends with tests green and a commit)

- **8-1 Hot-seat:**
  - New game chooses 1–8 human players and their realms;
  - the worker tracks the active player;
  - the hand-over screen;
  - each player's own summary, events and offers;
  - saves remember whose turn it is (save format 10);
  - a browser test with 3 humans over 20 turns.
- **8-2 Encyclopedia.**
- **8-3 Tutorial.**
- **8-4 Settings.**
- **8-5 Keyboard shortcuts:** the overlay.
- **8-6 Credits and licences:** with a test that every dependency is credited.
- **8-7 Acceptance:** docs, checklist, report and deployment, then stop for "approved".
