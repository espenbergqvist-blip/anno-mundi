# Phase 16a report — Safe and installable

Built 3 December 2026 on the `phase-16a` branch. Plan: `docs/PHASE16_PLAN.md` (16a section). Playtest: `docs/PLAYTEST_PHASE_16A.md`. Pictures: `docs/mockups/phase16a/`.

## Your decisions
- **Split** into 16a (safe and installable) and 16b (ready for players).
- **Problem reports** go out as a prefilled GitHub issue that the player sends themselves. There is no server and no outside service.
- **Devices:** your Mac only, with Chrome, Firefox and Safari's engine (WebKit). Windows, older laptops and tablets are **not measured**.
- **No desktop app for now.** The idea is recorded in `docs/IDEAS.md`.

## What was built
### Saves you cannot lose
- **The last five turns are kept** as autosaves: "Autosave (latest)" and "Earlier autosave 1–4" in the Load window.
- **Every autosave is read back** after it is written. If the browser could not store it, a message says so.
- **A damaged save is explained in plain words** (for example "could not be read (bad fingerprint)"). The game then offers the newest autosave that is good.

### Install and play offline
- **Chrome and Edge show an Install button** on the title screen. The game then opens in its own window from the Dock. In Safari: File → Add to Dock.
- **After one visit, the game starts and plays without internet.**
  - The game stores itself in the browser about 4 seconds after the first start: 8.5 MB, once.
  - Pictures and music are kept as you meet them.
- **A new version announces itself** with "Reload to update". It never replaces a game you are playing.

### Problem reports
- **Off by default.** Settings → "Offer to report problems" turns them on. Settings → "Report a problem" always works.
- **The player sees the whole report before anything is sent:**
  - what went wrong;
  - the game version, browser and graphics level;
  - the scenario, seed, pacing, turn and the state fingerprint.

  No names, save names, file paths or addresses are included. A test checks this.
- **"Open a GitHub issue"** opens GitHub with the report filled in. **"Download this save"** lets the player attach the game, so the problem can be replayed exactly.

### Credits roll
- **Credits on the title screen** now rolls slowly over the living map, in sections:
  - made by;
  - history;
  - the world map;
  - pictures, textures and models;
  - lettering;
  - sound and music;
  - software.
- Scrolling takes over, and the roll keeps still if your Mac is set to reduce motion. **All licences** opens the full list.
- A test checks that every data set, picture, font, sound and package appears exactly once.
- **The history section says honestly** that the history was put together from general knowledge, is mostly marked as estimated, and still needs checking against sources.

## Measurements (your Mac, Apple M4)
### Start-up (median of 5)
"Drawn" is when the title screen first appears on screen. "Ready" is when the page answers clicks: just after the title appears, the 3D map is built behind it.

| Browser | Title drawn, first visit | Title drawn, later visits | Ready, first visit | Ready, later visits |
|---|---|---|---|---|
| Chrome | 0.43 s | 0.33 s | 1.2 s | 0.33 s |
| Chrome, 20 Mbit/s line | 1.63 s | 0.32 s | 1.8 s | 0.32 s |
| Firefox | 0.58 s | 0.51 s | 1.6 s | 1.5 s |
| WebKit (Safari's engine) | 0.48 s | 0.32 s | 1.3 s | 2.0 s |

- **Target met:** the title appears in well under 2 s everywhere.
- **What I changed:** at first, storing the game for offline play ran during the very first start and slowed it on a slower line (2.4 s at 20 Mbit/s). It now waits until the start is over (now 1.6 s).
- **Not fixed:** in Safari's engine, on later visits the page can take up to 2 s to answer clicks after the title appears. The 3D map is being built behind it.

### Frames per second on the 3D map (real windows, 60 Hz, panning for 10 s)
| Browser | High | Medium |
|---|---|---|
| Chrome | 60 / 60 fps | 60 / 60 fps |
| Firefox | 60 / 60 fps | 60 / 60 fps |
| WebKit (Safari's engine) | 59 / 60 fps | 59 / 60 fps |

(Mid zoom / near zoom.)
- **Every engine holds 60 fps at High and Medium.** Uncapped, Chrome reaches 120 fps, the rate of your Mac's screen.
- **A correction to earlier reports:** since Phase 14 I reported panning at about 44 fps, "under the 50 fps target". That was my measuring tool, not the game. Its 60 fps limit dropped any frame that arrived a millisecond early, and the one after it. The limit now keeps a steady rhythm. The game itself did not change.
- Single slow frames of up to 120 ms appeared once each in two of twelve runs and did not come back on repeating.

### Download size (a new player's first start plus 15 s of play; compressed)
| Map | Downloaded | Of which |
|---|---|---|
| 2D | 6.7 MB | code 1.1, map 0.3, pictures 0.1, sound 4.7, fonts 0.5 |
| 3D, Low | 10.5 MB | code 1.3, map 1.8, ground textures 2.2, pictures 0.2, sound 4.6, fonts 0.5 |
| 3D, Medium | 11.5 MB | as Low, pictures 1.1 |
| 3D, High | 11.7 MB | as Low, pictures 0.9, sound 5.0 |
| Offline store (once, in the background) | 8.5 MB | 51 files |

- **The graphics levels download the same files.** They differ in how much is drawn, not in what is fetched. The small differences are which loading picture and which sounds came up.
- **Budgets (whole game):**
  - code 2.10 MB of 3 MB;
  - map 1.77 of 15 MB;
  - sound 16.4 of 60 MB;
  - pictures 6.6 of 15 MB.
- To measure again: `npm run measure-startup`, `npm run measure-download`, `npm run measure-pan -- --headed --60hz --engine webkit --tier high`.

## Test results
- **Unit tests:** 659 of 659 pass (658 before the credits roll). New tests cover:
  - the problem report (5 tests, including "no personal data");
  - the credits roll.
- **Coverage:** 97% of lines overall, 99% in the game rules (`packages/sim`); target 80%.
- **Browser tests:** 85 of 85 pass in one full run: 52 in Chrome, 1 on the 3D map, and 16 each in Firefox and WebKit. In 15b there were 48 Chrome and 3D tests; this phase added 5: saves and recovery, offline play, Install, problem reports, and the credits roll. The family-tree timing check passed this time.
- **Firefox and WebKit** pass the start, save, front-door and offline tests. They run with `npm run e2e:browsers` and every night on GitHub, not on every push, so pushes stay fast.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** no game rule changed. The golden hash is unchanged (`c9d6ee66ea7d5434`), and so is the save format (16).

## Fixed along the way (found by the new browsers)
- **An autosave could carry the wrong turn label.** The autosave runs a moment after the turn. If End turn was pressed again quickly, the save held turn 6 but was labelled turn 5. Saves are now labelled from what they actually hold. WebKit found it.
- **Offline, a picture never seen gave the browser "no answer"** instead of a plain "not available". Harmless in Chrome, but reported as an error in Safari's engine.

## Known issues and honest notes
- **Real Safari is checked only by you** (section E of the playtest). I tested Safari's engine in Playwright's WebKit browser.
- **Not measured:** Windows, an older laptop, a tablet (your decision).
- **On the title screen, Escape does not close the licence window.** This was already so before this phase. Its Close button and a click outside do.
- **Offline, pictures and music you have not met yet are missing** (hidden or silent).
- **The Install button appears only in Chrome and Edge.** Safari uses File → Add to Dock; Firefox on the Mac cannot install web apps.
- The family-tree timing check misses on a busy machine (known issue, unchanged).

## Deviations from the brief and plan
- **Autosave slot names:** `autosave`, `autosave-2` … `autosave-5`, not `autosave-1` … `autosave-5` as the plan said. The newest keeps the old name, so the Continue button and older saves keep working.
- **"Load only what the title screen needs first"** turned out not to be needed for the target. The offline store was the only thing slowing the first start; it now waits.
- **The "Add to Dock" steps for Safari are in the playtest checklist,** not shown inside the game. The game cannot tell reliably whether Safari offers it.
- **Continue with a damaged autosave opens the recovery window** (one click on the newest good save) instead of skipping it silently. That way the player learns what happened.
- **The report does not count this turn's commands,** as the plan listed. The attached save replays the game exactly, which tells more.
- **No data file was deleted or rewritten.** No new npm packages. Playwright's Firefox and WebKit browsers were downloaded once (agreed).

## Next
When you write **approved**, I will merge 16a to `main`, tag `phase-16a` and deploy. Then 16b (ready for players) starts with its own questions:
- achievements;
- the Hall of Chronicles;
- screenshot and sound tests;
- the outside playtest programme.
