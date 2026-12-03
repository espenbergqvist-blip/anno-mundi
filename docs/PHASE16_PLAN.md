# Phase 16 plan — Ready for the world

Started 3 December 2026, from Build Prompt v3 (`docs/BRIEF_V3.md`), Pillar G, Pillar H and Pillar F item 7. Branch `phase-16a`, then `phase-16b`.

## In plain words
The game is now deep and good-looking, but so far only one person on one Mac has played it. Phase 16 gets it ready for strangers:
- nothing they do should lose their game;
- it should install like an app and work without internet;
- when something breaks, they can tell us exactly what happened;
- it should start fast and run on the browsers people use;
- then real newcomers play it, and we fix what trips them up.

## Owner decisions (3 December 2026)
1. **Split:**
   - 16a "Safe and installable": save safety, offline and install, error reports, fast start, device checks, credits;
   - 16b "Ready for players": achievements, the Hall of Chronicles, screenshot and sound tests, and the outside playtest programme with its fixes.
2. **Error reports go out as a prefilled GitHub issue.** The player sees the whole report first and sends it themselves. There is no server and no outside service.
3. **Devices: the owner's Mac only.** I measure Chrome, Firefox and Safari's engine (WebKit) there, using Playwright's Firefox and WebKit test browsers. They are a one-off download, not npm packages. The owner checks real Safari by hand. Windows, an older laptop and a tablet are reported as "not measured".
4. **No desktop app for now.** The installable web app opens in its own window from the Dock. The idea is recorded in `docs/IDEAS.md`.

## What already exists (built on, not rebuilt)
- **Saves:**
  - saves live in the browser's database, with one autosave slot;
  - every save carries a format version and a state fingerprint, checked on load;
  - export and import of saves as `.json.gz` files.
- **Size budget check** (`tools/check-size.ts`) in every build.
- **Credits window** (Phase 8): data sets and software with their licences, checked by a test.
- **Playwright browser tests** in Chromium only.

## 16a — Safe and installable

### Technical approach (my decisions)
- **Rolling autosaves:**
  - the last 5 turns are kept (`autosave-1` … `autosave-5`, newest first);
  - each autosave is read back and checked after it is written.
- **Recovery:**
  - a save that cannot be unpacked, has the wrong fingerprint or fails to migrate is reported in plain words;
  - the game then offers the newest autosave that is good;
  - "Continue" on the title screen skips damaged autosaves by itself.
- **Offline and install:**
  - a hand-written web app manifest and service worker, with no new npm packages;
  - a small build step writes the list of files to keep;
  - the app shell and data are kept on the first visit, and music streams and is kept as it plays;
  - an **Install** button on the title screen where the browser allows it (Chrome, Edge); Safari shows the "Add to Dock" steps instead;
  - a new version is announced with "Reload to update" and never replaces a running game.
- **Error reports:**
  - off by default; Settings → "Offer to report problems";
  - errors in the page and in the game worker are caught;
  - when one happens (and always from Settings → "Report a problem"), the player sees a report:
    - what went wrong (message and a shortened stack);
    - game version, browser and graphics tier;
    - scenario, seed, pacing, turn and state fingerprint;
    - the number of commands this turn;
  - no names, save names, file paths or other personal data;
  - **"Open a GitHub issue"** opens the issue page with the report filled in;
  - **"Download this save"** lets the player attach the game itself, so the bug can be replayed exactly.
- **Fast start:**
  - measure the time to the title screen (median of 5 cold loads on the Mac; target under 2 s);
  - load only what the title screen needs first, and fetch the rest behind it;
  - report the download size per graphics tier against the budgets.
- **Device checks:**
  - the smoke and save tests run in Firefox and WebKit too;
  - frames per second on the 3D map are measured per engine at High and Medium;
  - a short Safari checklist for the owner.
- **Credits:**
  - a launch-quality credits roll from the title screen: made by, history and sources, data, fonts, sound, software;
  - every asset and package is checked by the existing test;
  - the owner chooses how to be credited (asked at the 16a playtest; until then "The Anno Mundi project").

### Tasks
1. Plan and decisions (this document); `docs/IDEAS.md` gets the desktop app.
2. Rolling autosaves, verification after writing, detection and recovery; unit and browser tests (a damaged save is recovered).
3. Offline and install: manifest, icons, service worker, build step, update notice, Install button; a browser test that reloads offline and plays a turn.
4. Error reports: capture, opt-in setting, the report window, GitHub issue link, save download; tests that it is off by default and carries no personal data.
5. Fast start: measurement, lighter first load where needed, size report per tier.
6. Device checks: Firefox and WebKit test runs, fps per engine, Safari checklist.
7. Credits roll.
8. Tests, report, playtest checklist, screenshots, `PROGRESS.md`.

### Acceptance (measurable)
- A save damaged on purpose (a bad byte, a bad fingerprint) is detected, and the game recovers to the newest good autosave. Five autosaves are kept.
- After one online visit, the game starts offline and plays a turn (browser test).
- Chrome offers to install it (the manifest and service worker pass the browser's own checks).
- Error reports are off by default. An opted-in error opens a report with seed and fingerprint and no personal data (test). The GitHub link carries the report.
- The title screen appears in under 2 s on the owner's Mac (median of 5).
- Firefox and WebKit pass the smoke and save tests. Chrome on the Mac holds 60 fps on the 3D map at High. fps is reported for every engine.
- Download size per tier is reported against the budgets.
- Game rules are untouched: the determinism suite and the golden hash do not change.

## 16b — Ready for players (planned; its own questions when it starts)
- **Achievements:** local, kept in the browser.
- **The Hall of Chronicles:** a gallery of finished campaigns, each with its exported Chronicle.
- **Visual regression tests:** every panel and screen, plus golden screenshots of key map views per graphics tier.
- **Sound tests:** every sound event has an asset, loudness is normalised, and nothing plays when muted.
- **The outside playtest programme:**
  - a recruiting note, a feedback form and a "first hour" observation script for the owner;
  - at least 5 newcomers;
  - findings turned into a ranked fix list and fixed;
  - acceptance: newcomers reach their first End Turn unaided and can say what they are trying to achieve.
