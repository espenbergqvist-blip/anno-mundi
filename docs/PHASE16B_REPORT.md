# Phase 16b report, part 1 — Ready for players

Built 3 December 2026 on the `phase-16b` branch. Plan: `docs/PHASE16_PLAN.md` (16b section). Playtest: `docs/PLAYTEST_PHASE_16B.md`. Pictures: `docs/mockups/phase16b/`. Playtest kit: `docs/playtest/`.

This is **part 1**. Part 2 is your playtests with at least 5 newcomers, then the fixes for what they find.

## Your decisions
- **About 30 achievements, all visible** from the start (35 delivered).
- **The Hall of Chronicles** takes a game when it ends, or whenever you choose.
- **You sit beside each newcomer** during the playtests.
- **Build first, then pause** for the playtests.

## What was built
### Achievements
- **35 achievements in six groups:** time, realm, war, peace, court, and towns and learning. Examples:
  - **The first page** (end your first turn);
  - **A new century** (reach 1100);
  - **Against the odds** (win a battle outnumbered);
  - **The olive branch** (make peace), **A match is made** (a royal marriage), **Cities of the world** (hold four of twelve great cities);
  - **The end of an age** (play to 1500).
- **They are all visible from the start,** so a player can see what to aim for. Their names, texts and conditions live in `data/presentation/achievements.json`, checked like all other data.
- **Earning one shows a notice** at the top right. Click it to open the Achievements window, which also opens from the title screen and from Settings.
- **Each is kept in this browser** with the realm, year and difficulty. In hot-seat, every human player earns their own.
- **Size goals need real growth:**
  - town counts count towns taken beyond your start;
  - a population goal needs a town that has grown past the mark;
  - treasury goals are measured against your income.

  Otherwise Song China or Byzantium would earn several on turn 1.
- **Tests:** every achievement has a test where it is just met and one where it is just short.

### The Hall of Chronicles
- **A campaign enters the Hall by itself when it ends,** for every human player in it. **Place in the Hall** in the Chronicle adds any game now; placing it again later updates it.
- **Each entry keeps:**
  - the realm, its years, turns and difficulty;
  - the outcome (victory, defeat, the age ended, unfinished) and, at the end, its place and score;
  - its towns, treasury and ambitions fulfilled;
  - a small picture of the realm's part of the world with its towns;
  - the whole exported Chronicle.
- **The Hall opens from the title screen.** Each entry offers **Read the Chronicle** (new tab), **Save as web page**, and **Remove** (two clicks).
- **It lives in the browser's save database,** which was upgraded. Older databases upgrade by themselves, and a browser test checks that.

### Screenshot tests
- **22 windows and screens are compared with approved pictures:** title, realm chooser, tour, achievements, Hall, settings, credits roll and licences, the game screen, diplomacy, family, learning, ambitions, ledger, chronicle, encyclopedia, keys, a town, an army, an event card.
  - They are pictured without the map behind them, so a picture changes only when the window does.
  - Short messages that fade on a timer, the achievement notice and the version code are hidden.
- **8 map views are pictured and checked, not compared:** 2D (normal and political), and 3D at Low, Medium and High, near Constantinople and Venice.
  - Each picture is kept with the run, to look at (Actions → Screenshot tests → a run → **map-views**).
  - The test checks that the map really drew: the picture must hold at least twice as much detail as the same screen with the map hidden.
- **They run on GitHub's Linux machine**, nightly and by hand (Actions tab → **Screenshot tests** → **Run workflow**). Ticking **refresh** takes new approved pictures after a deliberate change to the look and adds them to the branch.
- **Simplified after your approval** (the project's two-failed-attempts rule). GitHub's machine has no graphics card, so it draws the map in software. There, clouds, water and smoke land a little differently in every run, and five different ways of making them hold still failed. So map views are checked to draw, not compared pixel by pixel. The windows are compared exactly.

### Sound tests, and a fairer loudness
- **Every sound the interface asks for exists** (a test reads every button's sound name and every sound the game plays).
- **Every recording is measured in the test browser.** Each must reach its target loudness, or be as loud as it can be without distorting.
- **With the volume at 0, nothing leaves the game.** A meter on the game's output reads silence, even through a turn, and sound returns when the volume goes up.
- **The measurement found a real fault, now fixed.** The game evened out loudness by each file's average level:
  - short sounds with silence around them (coins, the wax seal, drum, handbell) measured as quiet and were boosted up to **4 times past the loudest a speaker can play**. At high volume they distorted, and at any volume they were too loud next to the rest;
  - some soft files (rain, sheep, temple bell, quill, page turn) were held back by a limit and never reached their level.

  Now no file is boosted past full scale, and soft files may be lifted further. **Coins, the seal and the title wind are softer than before; please listen** (checklist section C).

### The playtest kit (`docs/playtest/`)
- `README.md`: how a session goes, and how to clear the game's memory between players;
- `RECRUITING.md`: a note to send, and who to ask (6–8 people, so 5 sessions happen);
- `SCRIPT.md`: the observation script for the first 60 seconds and the first hour, with your three rules and the two questions (minute 30 and minute 55);
- `NOTE_SHEET.md`: one per player;
- `FORM.md`: ten questions for the player afterwards;
- `FINDINGS.md`: I fill it in from your notes; it becomes the ranked fix list you approve.

### Your bug reports
- **"No troops in garrison." showed one word per row.** It sat in the grid made for the unit tiles. It now runs across the whole row (`docs/mockups/phase16b/garrison_empty.png`).
- **A unit's icon in training differed from its icon in "Can be recruited".** The training row did not tell the icon which unit it was, so it fell back to the plain icon of the unit's kind. This hit **97 of the 347 unit types**, for example:
  - Dane-Axe Infantry: a sword instead of an axe;
  - crossbowmen and gunners: a bow;
  - pikes, maces, javelins and slings: their kind's plain icon;
  - longships, dhows, junks, cogs and canoes: a plain galley.

  All now match. A test checks that every unit icon in the interface is given the unit's name.

## Test results
- **Unit tests:** 708 of 708 pass (659 at the end of 16a). New tests cover the achievements, the Hall, sound names, loudness matching and unit icons.
- **Coverage:** 97% of lines overall, 99% in the game rules (`packages/sim`); target 80%.
- **Browser tests:** 90 in one full run: 57 in Chrome, 1 on the 3D map, and 16 each in Firefox and WebKit (85 at the end of 16a). New tests: achievements, the Hall, and two sound tests.
  - **The first full run passed 88 of 90.** Both failures were in Firefox. One was a real fault, now fixed (see "Fixed along the way": the autosaves).
  - **The other was a message from the offline helper** (service worker) as the page reloaded. It did not come back in three repeats or in a second full Firefox and WebKit run. The game itself loaded and played correctly in that test.
  - **After the fix:** Firefox and WebKit 32 of 32, and the Chrome save, start, Hall, ledger, chronicle and offline tests 19 of 19.
- **Screenshot tests:** 6 of 6 tests pass on your Mac in two repeat runs (22 compared pictures, 8 map views checked). On GitHub: see the note below the report's Next section.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** no game rule changed. The golden hash is unchanged (`c9d6ee66ea7d5434`), and so is the save format (16).

## Fixed along the way
- **Ending turns quickly could lose an autosave.** On the small map a turn now ends in under a quarter of a second. Each autosave waited 250 ms and then saved whatever the turn was by then, so two quick turns could keep the later turn twice and none of the earlier one. The save is now taken the moment the turn's result arrives, and written a moment later. Found by the Firefox autosave test.
- **The browser tests played the whole world when they asked for the small map.** The game's worker always loaded the world scenario. It now plays the scenario named in the address. Several tests now really play the small map, and two needed adjusting.
  - **For players,** this also stops a possible reload loop when loading a save from the other scenario.
- **An event picture with a figure facing left** drew a book or gift with a negative width, which is an error in the browser. Found by the hot-seat test on GitHub, fixed on `main` during 16a's merge, and every picture is now checked for it.
- **The browser tests on `main` ran out of time** (25 minutes for each half) once the hot-seat test passed again. The limit is now 40 minutes. `main` is green and the site is deployed.

## Known issues and honest notes
- **The Hall's picture shows the minimap's frame** (the rectangle that marks the current view), as well as the realm's towns.
- **The screenshot tests cover the windows a new game shows.** Battle pages, the diplomacy deal builder, a besieged town and the end-of-game screen need a longer game to reach and are not pictured; their own browser tests still check them.
- **Achievements and the Hall live in this browser.** Clearing the browser's data, or another browser or computer, starts them fresh (like templates and settings).
- **Real Safari is checked only by you** (unchanged from 16a).
- **Once, in Firefox, the offline helper reported an error** for a game file during a page reload (see Test results). It did not come back, and nothing went wrong in the game. I will watch for it in the nightly Firefox run.

## Deviations from the plan
- **Achievements are checked in the game's worker** after each turn, not in the interface. It has the whole game state there, so conditions such as "a town grown past 60,000" are exact. Nothing is written back to the game, so the rules and determinism are untouched.
- **The Hall keeps towns, treasury and ambitions fulfilled, but not a count of battles,** which the plan listed. The game does not keep a running battle count, and the Chronicle in the entry describes the battles.
- **The approved screenshots are taken after the merge,** not before (see above).
- **Loudness was fixed in the matching rule, not in the files.** The recordings are unchanged, and the rule now treats every file fairly.
- **No data file was deleted or rewritten** (one new file: `data/presentation/achievements.json`). No new npm packages.

## Next
When you write **approved**, I will:
1. merge 16b part 1 to `main`, tag it `phase-16b-part1` and deploy;
2. start the screenshot refresh run on GitHub, check the pictures and add them.

Then part 2 is yours: at least 5 sessions with people who have never seen the game, using the kit in `docs/playtest/`. Send me your note sheets and forms. I turn them into the ranked fix list in `docs/playtest/FINDINGS.md`; you approve it, I fix it, and Phase 16 (the last phase in the brief) is complete.
