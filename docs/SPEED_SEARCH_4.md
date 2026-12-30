# Speed search 4: every way to make Anno Mundi faster

29 December 2026. Compared: the website as it was this morning ("before", version `dd8868d`) and as it is now ("now": version `f3f5eb4`, published at 14:52; some rounds were timed with the two versions just before it, which differ only in how sharply the map is drawn and in the trade view).

**In short.** Fourteen readers went through every source file and found 126 things; a last round and the final measurements found six more. You asked me on 29 December to go on by myself and publish. So I built the improvements that are worth the most and leave results and saves exactly as they were: **63 findings in full and 16 in part. All of it is live.** Only one thing touches the look: the map may be drawn a trace less sharply so that it moves smoothly (section 2). The smaller safe ones, each of which needs its own testing, are in groups A to C of the list. Whatever changes something you see, a save or a game waits for your word in group D.

What you will notice (measured, middle values):

- **End turn:** 823 → 65 ms at turn 150 and 684 → 33 ms at turn 400, after a few seconds of play. The computer works out the next turn while you think, so it is ready when you press the button. Press it in the same moment as an order, and it takes 816 → 454 ms at turn 400.
- **Orders** at turn 400: a tax order 197 → 71 ms, a march 127 → 42 ms.
- **Moving the map** at turn 150: late pictures, which you see as a small stutter, 129 → 27 in a minute of moving, turning and zooming. 
- **Opening the game:** 1.8 → 1.0 s until the title and the map stand there, on a first visit.
- **A finished change reaches the website** in 6.5 to 11 minutes instead of 27 (three publications today; GitHub's machines differ a lot in speed).

How to read the numbers here: **measured** = with a stopwatch or a recording on your Mac; **worked out** = calculated from something measured or counted; **guessed** = my judgement, nothing more. A thousandth of a second is written "ms": 100 ms feels like "at once", 1,000 ms is one second.

## 1. Where the time goes

Measured on your MacBook Air (M4), 3D map, automatic graphics. "Before → now", in ms, middle value of old and new taken in turns. Turn 5 is a new game, turn 150 a long one, turn 400 a very long one (played by the computer, then handed to its largest realm with 113–123 towns). End turn was timed 15 times each at turn 400, 12 at turn 150 and 4 at turn 5; orders 3 times at turn 400, 3 at turn 150 and 1 at turn 5; opening and moving the map in three rounds; the rest one to four times. Lowest and highest values are in the time budget, section 8. A difference of less than about 10 ms is within the scatter.

| Wait | turn 5 | turn 150 | turn 400 | Biggest cause before | What is left now |
|---|---|---|---|---|---|
| **End turn**, after a few seconds of play, until the next turn shows | 248 → 59 | 823 → 65 | 684 → 33 | the computer realms' turn was worked out only after your click; more than four of five squares searched for routes led nowhere | handing over the finished turn and drawing one picture |
| End turn **right after an order** (no time to prepare) | – | 842 → 448 | 816 → 454 | the same | the turn itself, worked out at once |
| until you can press End turn again | 245 → 52 | 819 → 51 | 680 → 30 | the same | the same |
| until everything is at rest after End turn | 844 → 653 | 1,430 → 655 | 1,329 → 632 | the save was packed first, the map's questions waited behind it | half a second of this is the measuring itself |
| Order: tax | 96 → 35 | 123 → 50 | 197 → 71 | the adviser wrote a full card for every grown person of your realm | answers of the open window, then the map |
| Order: build | 101 → 35 | 104 → 46 | – | the same | the same |
| Order: recruit | 67 → 35 | 65 → 34 | 164 → 104 | the same | the same |
| Order: form an army | 84 → 52 | 82 → 40 | 133 → 49 | the same, and fog and roads sent again | the new figures on the map |
| Order: march | 67 → 32 | 70 → 40 | 127 → 42 | the same | the same |
| Order: sail | 77 → 32 | 76 → 29 | 61 → 37 | the same | the same |
| Order: an agent | – | 87 → 41 | – | the same | the same |
| Order: town policy | 48 → 17 | 45 → 24 | 29 → 26 | the same | the same |
| Order: religious choice | 47 → 16 | 55 → 28 | 39 → 32 | the same | the same |
| Order: wonder | 65 → 38 | 66 → 35 | 56 → 36 | the same | the same |
| Order: offer a deal | 52 → 18 | 148 → 90 | 132 → 85 | the other realm weighs the offer; all known realms were listed again | weighing the offer |
| Select an own town | 28 → 20 | 32 → 30 | 34 → 22 | the worker works out everything the panel shows | the same |
| Choose an army in the list | 75 → 74 | 40 → 37 | 72 → 75 | the squares it can reach | the same |
| Open the family window | – | – | 97 → 32 | a full card for every relative | a card only for those shown |
| Open another window (middle of nine) | – | – | 31 → 32 | little to win: one question and one picture | the same |
| Open the page, first visit, until title and map are ready | 1,831 → 1,005 |  |  | the map's files were fetched only after the page's script; rivers were carved twice | building the 3D map (no. 21 for the title) |
| Open the page again | 1,351 → 794 |  |  | the same | the same |
| New game, until its opening film | 1,844 → 1,852 |  |  | a loading picture held for 1.8 s on purpose | the same (no. 20) |
| Load a save | – | 656 → 477 | 827 → 672 | all rivers carved again, the game's fingerprint worked out twice | unpacking, checking and one fingerprint |
| Load a save of the format before today's | – | – | 867 → 710 | the same, and bringing it up to date | the same |
| Continue from the title, until the map is ready | – | 592 → 339 | 830 → 524 | the same; the loading picture is held for 1.5 s in any case | no. 3 and 20 |
| Move; turn; zoom the map: pictures a second | – | 60 → 60; 52 → 58; 60 → 60 | – | 60 is the most this screen shows | nearly at its limit |
| Move, turn and zoom the map: late pictures a minute | – | 129 → 27 | – | drawn a trace too sharply for the graphics chip | now and then a town being built (no. 17) |
| Zoom with the **trade view** on: pictures a second | – | – | 26 → 56 | every route made anew at each step | the same as without the view |
| Switch to the trade view | – | – | 671 → 77 | 2,000 single lines made in one go | made nearest first |
| Map standing still: ms of work for each picture | – | – | 3.4 → 2.2 | the whole map is drawn 60 times a second | the same (no. 19) |
| Battle preview | – | 89 → 50 | – | working out the odds | the same |
| Hot seat: after the last player, until the next turn | 256 → 113 | – | – | the computer's turn | the same, now prepared |
| Online (two players on one Mac): after the last player | 384 → 75 | – | – | both computers work out the computer's turn | no. 1 |
| Online: open the page and come back into the game | 2,416 → 1,743 | – | – | opening the page | the whole game is sent (no. 1) |
| Event card; film scene; battle page | – | 57 → 32; 12 → 15; 17 → 21 | – | little to win | the same |
| **On a page slowed four times** | – | – | End turn 727 → 116; tax order 341 → 245; march 290 → 159 | the page itself: drawing the interface and the map | no. 2 and 4 |
| Autosave, until packed | 50 → 63 | 170 → 180 | 325 → 338 | fingerprint and packing in one piece, and everything else waited behind it | the same work, but in the background (no. 14) |
| **A finished change reaches the website** | 27 → 6.5 to 11 minutes |  |  | two machines ran all browser tests | the unit tests, on one machine (no. 16) |

What stands behind these numbers:

- **The wait after End turn, before:** 90% of it was explained by recordings. At turn 400 it was the computer realms' armies (180–324 of 650–885 ms), the end-of-turn steps (130–312), carrying out their orders (97–122), agents (61–85) and courts (34–45). Of all squares searched for routes, 83% (turn 150) and 89% (turn 400) belonged to searches that found no way at all (counted).
- **The wait after End turn, now:** the turn is ready, and what is left is handing it to the page and drawing one picture. If you give an order and press End turn in the same instant, the turn has to be worked out then: the row "End turn right after an order".
- **Orders, before:** at turn 400 the adviser alone took 64–84 ms of every order, because it wrote a full card for every grown person of your realm only to learn their ages (recorded).
- **The slowest turns** took up to 1.6 times the middle one (recorded). Two causes: more hopeless marches, and working out anew who knows whom whenever many towns change hands. Both are mended.
- **Did the newer features make it slower?** Yes, a little: one turn of a new game took 201 ms after speed pass 3 and 229 this morning, after religion, wonders, migration and walking agents had come. Now it takes 175 (measured outside the browser: the first 60 turns, three rounds each, taken in turns, less than 2% apart).
- **Memory:** the game's state is 5.0 MB at turn 150 and 9.4 MB at turn 400 (counted), of which 7.1 MB are people, most of them long dead.

The full time budget, with every wait and its parts, is in `docs/speed4/time-budget.md`.

## 2. What is built and live

**After End turn**
- *The next turn is worked out while you think*, in bites of about 8 ms between your clicks. When you give another order, the prepared turn is thrown away and begun again a third of a second later. On average this uses about 4% of one of your Mac's ten processor cores (worked out).
- *Marches without hope end at once.* A place closed in by other realms' borders is looked at once, not searched anew by every army.
- *The turn itself is shorter too:* 762 → 483 ms at turn 400 and 802 → 482 ms at turn 150 (measured outside the browser). The New Year goes through the living, not through the 16,911 people who ever lived; who holds which post, what each town sees and which goods a region has are looked up instead of worked out again and again.
- *The autosave no longer stands in the way:* it is taken at once and packed in quiet moments. The work itself is the same (about a third of a second at turn 400), but nothing waits behind it any more.

**After a click**
- The adviser, the family window and the town window no longer write cards for everyone. The open window is answered first, the adviser last.
- The map is told only what is new: roads, trade, markers, fog and armies stay as they are when an order does not touch them.

**When the map moves**
- *It stays smooth.* With automatic graphics the map sets its own sharpness. It used to rest at a level where the graphics chip left out a few pictures every second; now it steps down until hardly any are missing, and tries again less and less often. The setting has always promised this ("Automatic (adjusts to keep the map smooth)"), but it is the one change you might see: in the same 20 scenes the map was drawn with 1.50 → 1.38 image points per screen point (middle value; the lowest was 0.88, now 1.00; measured). Names and windows are drawn separately and stay as sharp as ever. If you prefer the sharpest map at any price, choose **High** in the settings, but on this Mac that shows only about 47 pictures a second late in a game, as it did before (measured). If you want the old way back, tell me: it is quickly undone.
- Still things keep their place instead of being worked out in every picture, and copies of the world you cannot see are no longer drawn.
- All building of towns, armies and roads in one picture shares one time limit. A town that changes keeps standing until its new model is ready.
- *Trade view:* its routes were up to 2,000 single objects, made anew at each step of the zoom. Now they are one shape for each part of the world, and the graphics chip makes them thicker. Switching to it takes 77 ms instead of 671, and zooming runs at 56 pictures a second instead of 26 (measured, turn 400).
- The 2D map draws only when something has changed.

**Opening and loading**
- The map's files are asked for as soon as the page opens, and the browser itself unpacks them. Rivers are carved once instead of twice.
- Loading works out the fingerprint of the game once instead of twice.

**Long sessions**
- Old sounds and shapes are given back: decoded sounds are kept up to 96 MB, the last heard first.

**Publishing**
- The browser tests run on ten machines instead of two, shared out by their measured length; checks, unit tests and the build run side by side. No test was left out.

**Faults found and mended on the way** (they were in the older version too): on a slow computer, picking an army by key could pull you out of its list of marches; and a town beside a river that had moved could stand a little too high or too low.

### After numbers 1 to 27 (speed pass 5, 30 December 2026)

Measured on your Mac while it was cool and nothing else ran: the version before and the new one in turns, three rounds, the middle value of each. The game was served by the Mac itself, so the time to download it is not in these numbers. Turn 150 and turn 400 are the two long games played by the computer. (Measured once more after the last review, on the version that went live; the first series, some hours before, gave nearly the same.)

| Wait | Before | Now |
|---|---|---|
| Open the game until the title shows, first time | 939 ms | 329 ms |
| Open it again | 739 ms | 200 ms |
| Start a new game, until its opening | 1,842 ms | 183 ms |
| Continue from the title, turn 150 / turn 400 | 379 / 537 ms | 201 / 205 ms |
| Load a save, turn 150 / turn 400 | 458 / 659 ms | 372 / 476 ms |
| Choose one of your towns | about 30 ms | about 16 ms |
| Change a tax rate | 37 ms | 31 ms |
| Order a building | 45 ms | 33 ms |
| Work out a whole turn, turn 150 / turn 400 (outside the browser) | 384 / 362 ms | 282 / 306 ms |
| Online: the last player ends the turn (fifteen measurements each; single ones vary from 58 to 228 and from 43 to 160) | 174 ms | 105 ms |
| Online: come back into the game (fifteen each) | 666 ms | 354 ms |

- *No real difference* (smaller than the spread): what you wait for after **End turn** (about 40 ms before and after, because the turn is ready beforehand), opening the windows, changing the map view, marching, recruiting, and handing over on a shared computer (measured again with nine rounds).
- *A little slower:* closing a window takes 3 to 6 ms longer, because the map behind it wakes from its rest.
- *Not in the table:* how much less the 3D map works while nobody touches it (30 pictures a second instead of 60, half as many behind an open window), and what a slow computer or a slow line gains. I can't measure those honestly on this Mac.

## 3. The list: what could still be done

> **The owner's choice, 29 December 2026: build 1 to 27, leave 28 to 31.** What has been built, and how, is in `docs/ARCHITECTURE.md` §51; what is live is in `PROGRESS.md`. The texts below are those of the search, written before anything was built. One of them turned out otherwise: number 22 needed no new save format.

Choose by number. Within each group the best comes first, ranked by the time it would save in a typical hour (40 End turns, 300 orders, 100 windows, 30 minutes of moving the map, one start), then by safety.

"R" numbers point to the detailed findings in `docs/speed4/findings-readers.md`.

### A. Do first (safe, the most left to win)

**1. Online games: a bundle of seven small changes** (R50, R105, R108–R111, R113, R114)
- *You would notice:* the host sees the new turn sooner, friends' orders no longer make your own map stumble, a dropped player is back at once, and nobody waits minutes for someone who has silently gone.
- *Where and why:* `packages/app/src/net/session.ts`, `net/link.ts`, `App.tsx`. The host works out the fingerprint of the whole game before showing the turn; every order of another player makes your page ask all its questions again; a player who returns always gets the whole game; the first new try after a lost connection waits 1.5 s and each next one longer; the guests start a new game only when the host's is ready.
- *Cost today and gain:* 40–170 ms per turn for the host (measured), 30–60 ms per order of another player (worked out), 1–4 s per return (worked out from the size of the game), 0.2–0.6 s per new game for guests (worked out). About 6 s in an hour of online play, more on slow lines (guessed).
- *Danger:* small. No rule changes; the fingerprints are still compared, a moment later. *Proof:* the existing test with two and three players, and the same fingerprints on both sides.
- *Size:* medium. *Overlaps:* none.

**2. The interface drawn in smaller parts** (R49)
- *You would notice:* orders and moving the pointer over borders feel lighter, above all on slow computers and with long town lists.
- *Where and why:* `App.tsx` holds about 95 pieces of state and no part of the page is told to stay as it is, so naming the region under the pointer draws the top bar, the list of towns and the open window again.
- *Cost today and gain:* 1–4 ms per border crossed or answer received (worked out from recordings: page work of 3–6 ms per order), four times that on a slow computer. About 1–2 s in an hour here, 5 s on a slow computer (guessed).
- *Danger:* small: a part that is not redrawn when it should be shows an old number. *Proof:* all browser tests, and a count of redraws per click. *Size:* medium. *Overlaps:* none.

**3. The newest autosave made ready behind the title screen** (R47, R96)
- *You would notice:* Continue opens a late game 0.25–0.4 s sooner. Only felt together with 20.
- *Where and why:* `App.tsx` (`doLoad`), `worker.ts` (`load`). While the title stands there the worker has nothing to do; unpacking, checking and fingerprinting start only at the click.
- *Cost today and gain:* 0.25–0.4 s per start at turn 400, 0.15–0.2 s at turn 150 (worked out from recordings).
- *Danger:* small: the prepared game is used only if the stored save is still the same one. *Proof:* same fingerprint as a normal load; browser tests for Continue. *Size:* medium. *Overlaps:* 20.

### B. Small and safe

**4. Name plates placed without laying out the page** (R65). `mapView3d.ts` `layoutLabels`. 0.3 ms per moving picture here (measured), 1–2 ms on a slow computer (worked out). Danger: small, letters may look a little softer (then it is dropped). Small.

**5. A lighter first visit** (R97, part of R93). Mountains 270 KB, the text font 200–250 KB, the 2D map's library about 100 KB less to download (counted). About 0.2 s on a home line of 20 Mbit/s (worked out), only for new players and after updates. Danger: none. Small.

**6. After an update the old version no longer starts first** (R95). `pwa.ts`. 0.1–0.4 s after each published change (worked out). Danger: small, it touches how updates arrive, so it needs careful tests. Small.

**7. Autosaves and the list of saves without moving whole files** (R104, R48's leftover). Each autosave still reads and rewrites the four older ones to move them down a place: about 10 MB of traffic a turn at turn 400 (worked out), not felt, because it happens after the turn; the Load window reads every save in full to show its name: 10–200 ms (worked out). Danger: small, but it is the store of your saves, so with extra care. Medium.

**8. Wonder pictures kept once drawn** (R51). 10–20 ms each time the Wonders window or a town with a wonder opens again (worked out). Danger: none. Small.

**9. The finished picture is no longer smoothed twice** (R63). 50–165 MB less graphics memory on a sharp screen (worked out); time hardly (guessed). Danger: small, Low graphics must keep its smoothing. *Proof:* photo comparison. Small.

**10. Small things on the 3D map** (R69, R70, R73). Ruins age in steps instead of every turn; churches and ships of one kind share one shape; one improved road no longer redraws all roads (60–75 ms of work spread over 25 pictures, measured). Danger: none to small. Small to medium.

**11. The rest of the 2D map** (R84, R87, R88). Colours repainted only where they changed; the picture of sea monsters made only when needed. Hitches of 20–60 ms after a town changes hands with the political map open (guessed). Danger: small. Medium.

**12. Sound rests when nobody can hear it** (R117). Less battery with the tab in the background, no downloads when the sound is off. Not timed. Danger: small (it must start again at once). Small.

**13. One data file, checked before publishing** (R93). The page and the worker each carry and check the same data: 40–100 ms of work at every start (measured), of which 30–50 ms would be felt (worked out), 0.4 MB of download, about 10 MB of memory. Danger: small. Medium.

**14. A cheaper fingerprint and the browser's own packer for saves** (R101, new G3). The dead are 62% of what the fingerprint reads and never change. 15–40 ms less work per turn and per load (worked out), about 100 ms less packing at turn 400 (worked out); all of it now happens in the background, so only loading would feel it. Danger: small. Small to medium.

**15. Small savings in the rules** (R6, R9, R12, R13, R14, R22, R24, R27, R32). About 20–40 of the 430 ms a late turn takes (worked out). Not felt while the turn is prepared in advance; felt a little by those who end turns very quickly. Danger: small, checked by fingerprints. Medium.

**16. Publishing and tests** (R122–R126). In all three publications of today everything else was ready before the unit tests, which run on one machine; one of them alone takes 4 to 6 minutes there (measured). Unit tests on three machines, tools kept between runs, no film of passing tests, the longest browser test split in two: from 6.5–11 minutes to about 5.5–7.5 (worked out from the times of each machine). Danger: none, no test is left out. Medium.

### C. Big rebuilds

**17. Towns built beside the page instead of on it** (R67)
- *You would notice:* no small stops when you move close over land you have not visited yet.
- *Why:* one town takes 3–19 ms to build (measured), between two pictures. The work is plain arithmetic and could be done by a second worker that hands over the finished shape.
- *Gain:* stops of 15–40 ms become 5–8 ms (worked out). Perhaps 3–6 s of stutter less in half an hour of moving the map (guessed).
- *Danger:* none to results; small to looks (a town appears a moment later). About 50 MB more memory. *Proof:* photo comparison, and the pictures per second while moving. *Size:* large.

**18. Simpler towns and soldiers far away** (R82)
- *You would notice:* a cooler computer at middle distance, faster filling when you zoom out.
- *Cost today:* 3.4 million triangles per picture at middle distance (measured).
- *Gain:* perhaps a third to a half of them (guessed). *Danger:* real to looks: far towns become plainer, so you would have to like it. *Size:* large. *Overlaps:* 17.

### D. Needs your decision

These change something you can see, what a save holds, or how a game plays out.

**19. The 3D map rests when nothing happens. I recommend yes.** (R55, R56)
- *You would notice:* a cooler computer and a longer battery. When you touch nothing for a second, water, smoke and caravans move in 30 steps a second instead of 60; behind an open window the map is drawn 10–15 times a second; under the hot-seat hand-over card not at all.
- *Why it matters:* standing still costs 41% of a processor core all the time (measured). This Mac has no fan: warm it is 25–40% slower, and when macOS holds it back a turn takes two to four times as long (measured). A resting map keeps everything else fast.
- *Gain:* about half of that work when still, 70–90% behind windows (worked out). *Danger:* small, to looks only. *Size:* medium. *Overlaps:* 27.

**20. Continue and New game without the held picture. I recommend yes.** (R46, R96, R103)
- *You would notice:* the loading picture is kept up for 1.5 s (Continue) and 1.8 s (New game) on purpose. With a minimum of 0.4 s, so that it doesn't flash, Continue shows a late game about 1 s sooner (it is ready after 0.5 s, measured) and New game about 1.4 s sooner (worked out from measured times).
- *Danger:* none. It is only a matter of taste: do you like the pause? *Size:* small. *Overlaps:* 3.

**21. The title before the map. I recommend yes.** (found while measuring, new)
- *You would notice:* the title stands there after 0.2–0.4 s instead of 0.8–1.0 s (worked out from recordings). But for half a second it stands on a plain ground, until the map appears behind it, and a click in that half second is answered when the map is ready. The old version did this about every second time.
- *Where and why:* `App.tsx` (`make`). The map is built in one piece of 0.5 s, and the browser gets no chance to paint the title before it. *Danger:* none, only taste. *Size:* small.

**22. Saves without everyone's orders of the last 20 turns. I recommend yes.** (R102)
- *You would notice:* saves about a third smaller, loading a little quicker. Only my own tools for hunting faults read those orders.
- *Gain:* 0.3–0.7 MB per save (measured: 33 KB a turn), 20–60 ms per load (guessed). *Danger:* small; new save format with a migration. *Size:* small.

**23. Sounds that are too quiet to hear are not fetched. I recommend yes.** (R116)
- Two snowy squares far away fetch 1.6 MB of winter wind that nobody can hear (worked out). Raising the limit from 1% to about 3% of full loudness saves a few MB in the first minutes. *Danger:* small, to sound only. *Size:* small.

**24. A sharp map in the browser's energy saver. I recommend yes.** (found while measuring, new)
- *You would notice:* when the battery runs low, Chrome's energy saver shows only 30 pictures a second (as far as I know Chrome; not tried). With automatic graphics the map takes that for a weak graphics chip and draws itself as dull as it can, for no gain at all. It has always done so (read from the code).
- *Where and why:* `packages/render3d/src/sharpness.ts` knows only 60 pictures a second. It could notice that a duller image does not help, and go back; and it could leave out the pictures in which the page itself is busy building towns, just after a save has opened (today they cost one step of sharpness for the first minute, measured). *Danger:* small, to looks only: the map becomes sharper there. *Size:* small.

**25. "Low" graphics also on the 2D map. I recommend yes.** (R90)
- For weak computers with a sharp screen: a quarter of the points to draw, a little less sharp (worked out). Nothing changes for you unless you choose Low. *Size:* small.

**26. A map trade shows its new acquaintances at once. I recommend yes.** (found by the reviewers, new)
- Not a matter of speed but a small fault, also in the version before today: after a trade of maps, the realms you have just heard of can appear in Diplomacy only after your next order in a town, or next turn. Computer realms suffer from it too, so mending it can change how a game plays out. *Size:* small.

**27. Shadows of still things drawn less often. Together with 19.** (R58)
- 12–17% of the map's work close in (worked out). Shadows of walking people move in slightly larger steps. *Size:* small. *Overlaps:* 19.

**28. Towns with rounded colours in memory. Only if memory ever becomes a problem.** (R81)
- 40–45% less memory for town shapes, 100–300 MB after a long journey (guessed). Colours are rounded, which nobody should see. *Size:* medium.

**29. Long-dead people leave the game. Not now.** (R107)
- Saves 30–40% smaller at turn 400, a turn 5–15 ms shorter (worked out). But family trees, claims and the Chronicle still look back at them, and a mistake would hurt old campaigns: a real danger. *Size:* large.

**30. Armies that keep yesterday's way, or one search for all war targets. I recommend no.** (R26, and an old leftover)
- 30–80 ms a turn (worked out), but armies would sometimes choose another of two equally good ways, so games would play out differently. And the turn is prepared in advance now.

**31. Publish first, run the browser tests afterwards. I recommend no.** (R121)
- It would save almost nothing now, because the unit tests take longer than the browser tests (measured, three publications); after no. 16 perhaps a minute (guessed). And a fault that only the browser tests find would be live. Today they found one.

## 4. What I would pick

The long waits are gone. What is left is less about seconds and more about heat, smoothness, online games and the start.

1. **First 19 to 26.** They are small and need only your yes. You would notice a cooler Mac and a longer battery (19), Continue and New game a second or more sooner (20), the title almost at once (21), smaller saves (22), less to download (23), a sharp map on a low battery (24), a faster 2D map on weak computers (25), and a small fault gone (26). 27 goes with 19.
2. **Then 1, if you play online often, and 3.** Together with 20, Continue would show a late game in about 0.4 s instead of 1.5 (worked out).
3. **Then 2, and group B in one go (4–16).** None of them changes what you see. They make orders and moving the map a little lighter, above all on slow computers.
4. **17 on its own**, when you feel like a larger step: it takes away most of the small stops when you move close over new land.
5. **Leave 18 and 28 to 31.**

If friends play with you on weak computers, 2, 4 and 27 help them most. With the page slowed four times, End turn now takes 116 ms instead of 727 and a march 159 instead of 290, but close to the ground the map shows about 42 pictures a second, hardly more than before (measured). For that there is the graphics setting Low. On a computer without any graphics chip nothing has changed (about 880 ms a picture close in, measured in three rounds); it needs the 2D map.

Overlaps counted once (3 with 20, 27 with 19), all of my picks together would save about 6–10 seconds of waiting and stutter in a typical hour, most of it through 17, and about 6 more in an hour of online play (worked out, partly guessed). For comparison: what is live now saves about 50 seconds of waiting an hour late in a game, and some 3,000 late pictures in half an hour of moving the map (worked out from section 1, with my guess at the mix of the 300 orders).

## 5. What I could not measure, and why

- **Your own 100-hour campaign.** It lives in your browser, not in the project. I used two games played by the computer to turns 150 and 400 instead. They have more towns, armies and people than most campaigns, but not your habits.
- **Other computers.** I have only this Mac. A weak computer was imitated by slowing the page down four times (the worker cannot be slowed in the same way), so real old laptops may differ.
- **Real internet lines.** I imitated 20 Mbit/s. The online game was played by two players on this one Mac, so both worked out the turn on the same processor: the real thing should be quicker.
- **Battery and heat** in degrees or minutes. I give the share of a processor core instead.
- **Other browsers.** Everything was timed in Chrome's engine. Safari and Firefox run the same code, but I have no figures for them.
- **The graphics chip itself.** The browser doesn't tell how long the chip works on a picture. I counted the pictures that came late instead.
- **A session of many hours.** I played 30 turns in a row. The map showed 60 pictures a second at the start and 57 at the end (before: 60 and 59; measured once), and nothing piled up: after a clean-up the game's worker holds 61 MB (before: 59) and the page 738 MB (before: 779), measured after eight turns. Between two clean-ups the browser may hold about 0.3 GB more than before for a while, because the game works ahead (measured once).
- **The clicks of a player.** The timings press the same buttons in the same order. How often you give which order is my guess.

## 6. The bold ideas: yes, no or later

| Idea | Answer | Why |
|---|---|---|
| Plan the computer realms in several workers at once | **No** | Each realm sees the orders of the realm before it, so planning them side by side would change how games play out. The game's state (9.4 MB at turn 400, measured) would also have to be copied to each worker every turn. And the turn is now ready before you press End turn. |
| Prepare the computer's turn while the player thinks | **Yes, built** | The largest gain of this pass. The turn is worked out in bites of about 8 ms and thrown away when you give another order. |
| Show the next turn before the last bookkeeping is done | **Yes, built** | The save is taken at once and packed after the page has its answers. |
| Route searches in WebAssembly, or one search for many targets | **No** | 83% (turn 150) and 89% (turn 400) of all squares searched belonged to searches that found nothing (counted). Those are now answered without a search. WebAssembly would bring a second set of building tools for what is left. One search for many targets can pick another of two equally good ways, which changes games (no. 30). |
| Town and army data in number arrays | **No** | The recordings show no hot spot that this would cure; the largest single one is copying the register of people, 10.6% of a late turn (measured). It would touch nearly every file of the rules. |
| Send the page only what changed | **Partly built** | The map is now told only what is new. The copying that is left costs 1–3 ms an order (worked out). |
| One compact data file, already checked | **Later** | No. 13: 30–50 ms per start. |
| Draw the map in its own worker | **No** | Names, pointer and both maps live on the page and would have to be rebuilt. Most stops come from building towns; no. 17 takes those away for much less. |
| Merge small map objects, simpler models far away | **Partly built** | Copies of the world you can't see are no longer drawn, and still things keep their place. Simpler far towns: no. 18. |
| Pause or slow the map when covered or still | **Built for the 2D map**, your decision for 3D | No. 19. |
| Load each window's code when it is first opened | **No** | The windows' code is a small part of the page's file, most of which is game data; reading the whole script takes about 90 ms (measured). The gain would be 10–20 ms at start (guessed), for a small wait at each window's first opening. |

## 7. The old leftovers

| From `docs/IDEAS.md` | Answer |
|---|---|
| Contacts on the screen (12 ms of each order) | Built: the list is kept until something it depends on changes. |
| Fingerprint and packing of the autosave (165 ms) | Built: done in the background, in small pieces. No. 14 would make them cheaper. |
| Agents ask for the same routes many times | Covered by the check for hopeless ways, and by one route at a time under the pointer. |
| War planning by one search | No, it changes games (no. 30). |
| Computer realms in parallel | No (section 6). |
| First opening of Diplomacy, map behind the window | Your decision: no. 19. |
| 3D panning on slow processors | Partly built; the rest is no. 17 and 18. |

## 8. How I know that nothing changed

- **Results.** The fingerprint of the whole game is the same after every single turn, old code against new, in six games: two whole-world games and one small-map game of 150 turns, a whole-world game with starting maps of 60 turns, and the late games carried on for 24 and 16 turns.
- **Thrown-away turns.** In 42 more turns on the whole world (three games of 14, one of them as France, one as Song) with 756 orders of 13 kinds, among them trades of maps, dozens of half-prepared turns were thrown away in between. Every turn came out exactly as by the plain rules. A short version of this test now runs before every change goes live.
- **Saves.** All 29 older save formats and both late games (also written in the format before today's) load to exactly the same game in the old and the new code. The save format did not change.
- **Looks.** Pictures of the map taken with the old and the new code at ten places: identical on Low; on High identical at eight of nine places compared, and 0.11% of the points differ, by single points nobody can see, in towns beside the Yellow River; on the 2D map identical except for moving things. In the trade view the routes have the same form, thickness and colour; where several share a road, single dashes can lie differently. The one change on purpose: with automatic graphics the map's sharpness now follows the graphics chip more closely (section 2).
- **Tests.** All 1,175 unit and property tests pass, and all browser tests on ten machines at GitHub, for every version that was published.
- **The website itself.** Opened after publishing with the turn-400 game: the title after 0.9 s, the next turns 86 and 84 ms after the click, no error (measured).
- **Fresh eyes.** Six sceptics tried to prove 74 findings wrong before anything was built, and three reviewers looked for faults in the finished code. They found six small faults, one of them worth a real mend (several very quick End turns could leave autosaves waiting). All six are mended. A browser test found a seventh, which is in the older version too: picking an army by key could pull you out of the march list on a slow computer.

## 9. Appendix: everything that was found, and what became of it

R1–R126 come from the readers of the first round, G1–G3 from the last one, G4–G6 from the final measurements. The full text of each, with file, line, cost and danger, is in `docs/speed4/findings-readers.md` and `docs/speed4/review-and-gaps.json`. "Not worth it" means: you would never feel it, or the price is too high; the last column says why, so nobody has to look again.

| | What was found | Today | Note |
|---|---|---|---|
| R1 | Checking which character traits a person may gain | built | Who has a trigger is looked up per realm and moment |
| R2 | Family life walks through everyone who ever lived, about eleven times each New Year | built | The New Year goes through the living and their children only |
| R3 | Every battle and many small events copy the list of everyone who ever lived | partly built | One copy per battle with several changes, lookups carried over; the plain copy itself is left (5–15 ms a turn at turn 400), see no. 29 |
| R4 | What a town's buildings add up to is forgotten every turn | built | A town keeps its list of buildings through the turn unless one is finished |
| R5 | Town income works out every trade link from scratch | built | Links that are too long are skipped first, a region's goods are added up once |
| R6 | Small repeated work on town order and sieges (a pile of small ones) | on the list | No. 15 (small savings in the rules) |
| R7 | Every change to one person copies the register of everyone who ever lived | partly built | As R3 |
| R8 | Rights of passage are asked tile by tile | built | Asked once per region |
| R9 | After every faith decision the whole world's religious order is worked out again | partly built | Nothing is copied when nothing changed; the working out itself is left, no. 15 |
| R10 | Who serves where is listed again for every assassin and every appointment | built | Who serves where is remembered and patched |
| R11 | The town window searches the building list hundreds of times for a place of worship | built | The town's place of worship is looked up once |
| R12 | The yearly change of faith asks each neighbour's main faith again and again | on the list | No. 15 |
| R13 | Wonders and inventions are worked out for all towns every turn | on the list | No. 15 |
| R14 | Agents' orders copy whole registers | partly built | Lookups carried over; copies left, no. 15 |
| R15 | The list of known realms is made again after every order | built | The screen keeps the list of known realms until something it depends on changes |
| R16 | Armies search the whole country for roads that do not exist | built | Closed pockets: a march without hope ends at once |
| R17 | The line under the pointer queues whole-map route searches | built | One route at a time, never across the sea |
| R18 | Every realm looks at the same squares again and again to learn the map | built | What each place sees is remembered |
| R19 | Stranded bands search 40 rings of land every turn although nothing has changed | built | The land each band could reach at all is remembered; it searches only when some of it is open |
| R20 | Two lookups are rebuilt from scratch after every small change | built | Both lookups are patched instead of made again |
| R21 | A tighter route search | partly built | Each square is asked once; the order of the search must stay as it is, or games change |
| R22 | Each march copies the list of all armies, and the computer's orders are form-checked | partly built | Marches standing over from last turn share one record; the rest no. 15 |
| R23 | Sea routes still use slow lists, and hopeless voyages are searched to the limit | built | Number arrays, and no search in another body of water |
| R24 | Sieges and harbours at the end of the turn do needless work | partly built | Harbours built; sieges no. 15 |
| R25 | The armies' route search asks the same question about each map square up to eight times | built |  |
| R26 | Every marching army works out its whole way twice a turn, and throws last turn's way aside | on the list | No. 30 (would change games) |
| R27 | Every order copies a whole list of the world's towns, armies, agents or people | partly built | As R14 and R22 |
| R28 | Tables for the agents and the court are made again after every single move | built |  |
| R29 | Whether a person may gain a trait is looked up with a freshly written label each time | built |  |
| R30 | Armies on a standing march: who stands where is made again for each army | built |  |
| R31 | Fleets look at every town in the world and search the sea the old way | partly built | The distance is asked before the war; sea search as R23 |
| R32 | One religious order or one captured town makes the effects of all faiths or all wonders be worked out again | partly built | As R9 |
| R33 | Work out the armies' first routes in advance on another processor core | not worth it | The coming turn is prepared while the player thinks, so a second core would win nothing you feel |
| R34 | The open town or army window waits behind ten other questions | built |  |
| R35 | The map is told everything again after every order though almost nothing changed | built |  |
| R36 | Packing the save blocks the game worker | built | Packed in pieces of 8 ms between the page's questions |
| R37 | Which temple belongs to which faith is looked up again for every town | built |  |
| R38 | Who knows whom is worked out again after every order in a town | built | As R15 |
| R39 | A pile of small repeats in the answers after every order | partly built | The large ones are gone; 1–4 ms an order left |
| R40 | Online, the game's fingerprint is made twice after each turn | not worth it | No waiting, only background work in continued online games |
| R41 | Orders of the whole session stay in memory | built |  |
| R42 | Work out the coming turn while the player is still thinking | built | The largest gain of this pass |
| R43 | Answer the open window first, and hand out the background questions one at a time | built |  |
| R44 | After an order, send and redraw only what changed | built |  |
| R45 | The line to the pointer searches a whole continent for every square of sea | built |  |
| R46 | Continue is held on its loading picture for a second and a half | on the list | No. 20 |
| R47 | Get the newest autosave ready while the title screen is showing | on the list | No. 3 |
| R48 | The opening waits for the game worker before it starts on the map | built |  |
| R49 | The whole interface is redrawn to change one label | on the list | No. 2 |
| R50 | Online, the host sees the new turn only after its fingerprint is made | on the list | No. 1 |
| R51 | Wonder pictures are drawn again every time | on the list | No. 8 |
| R52 | Windows wait one picture too long before they appear | not worth it | At most one picture (16 ms), and the opening effect would look different |
| R53 | The store of drawn faces is never emptied | built | The last 1,000 faces are kept |
| R54 | Route lines for armies and agents ask about every square the mouse crosses | built | As R17 |
| R55 | The map draws 60 pictures a second while nobody touches it | on the list | No. 19 |
| R56 | The map keeps drawing at full speed behind windows | on the list | No. 19 |
| R57 | Positions of everything are worked out again every picture although nothing moved | built |  |
| R58 | Shadows of still things are drawn again for every picture | on the list | No. 27 |
| R59 | Travellers' ground height is worked out anew each picture, even off-screen | not worth it | 0.1 ms a picture; remembering heights for walking people risks feet in the ground |
| R60 | Travellers' routes are rebuilt every 0.7 seconds for ever | built |  |
| R61 | Roads, borders and smoke are always drawn twice for the whole world, even when they cannot be seen | built |  |
| R62 | Empty lists sent to the graphics chip every picture, and clouds painted when invisible | built |  |
| R63 | The final picture is smoothed twice | on the list | No. 9 |
| R64 | Memory not given back during long sessions | built |  |
| R65 | Name plates make the browser lay out the page each picture | on the list | No. 4 |
| R66 | The map works out three million heights that nobody reads | built |  |
| R67 | Towns are built on the page, so the map hitches near the ground | on the list | No. 17 |
| R68 | Every kind of building has its own time limit in the same picture | built | One time limit for all building in a picture |
| R69 | A whole town is rebuilt for a small change | partly built | A changed town keeps standing until its new model is ready; ruins still age every turn, no. 10 |
| R70 | The same churches, monuments and ships are made from scratch for every town | on the list | No. 10 |
| R71 | Armies are rebuilt after every step though they look the same | built |  |
| R72 | Armies are built for the title screen, where they are hidden | built |  |
| R73 | All roads of the world are redrawn when one road is improved | on the list | No. 10 |
| R74 | Trade caravans' and ships' ways are worked out again after every order and turn | built |  |
| R75 | Travellers and herds: 192 KB is sent to the graphics chip for every picture, even when none are shown | built |  |
| R76 | All towns of the world are gone through again after every order | built |  |
| R77 | Town moods and siege camps are built for the whole world at once | built |  |
| R78 | The dotted route of an army is made of new shapes for every square, each time the pointer moves on | built |  |
| R79 | Shapes taken off the map are not given back to the graphics chip | built |  |
| R80 | All borders of the world are drawn again when one town changes hands | built | Traced 3 ms in each picture |
| R81 | Towns take more graphics memory than they need | on the list | No. 28 |
| R82 | Far towns and armies are drawn and built in full detail | on the list | No. 18 |
| R83 | The 2D map draws the whole screen all the time, even when nothing has changed | built | When still, once a second |
| R84 | Moving the mouse lays out the whole 2D map again at every square, and so does every small change | partly built | The pointer no longer lays the map out again; route changes still do, no. 11 |
| R85 | A walk that is interrupted keeps the 2D map busy for the rest of the session | built |  |
| R86 | The old-chart edge is worked out again after every order, although what is known has not changed | built |  |
| R87 | The political and faith colours are repainted for the whole view when one town changes hands | on the list | No. 11 |
| R88 | Starting the 2D map does several things twice or for nothing | partly built | Pixi's own work at start is gone; the rest no. 11 |
| R89 | Pixi searches the whole map for something to click at every mouse movement, and nothing uses the answer | built |  |
| R90 | The graphics setting does nothing on the 2D map: weak computers always draw at the highest sharpness | on the list | No. 25 |
| R91 | The page waits for the game worker before it starts on the map | built | As R48 |
| R92 | The opening files are fetched one after another | built |  |
| R93 | The game data is checked twice at every start and carries source notes nobody can read | on the list | No. 13 |
| R94 | Map files are probably unpacked on the page's own thread on the real website | built | The browser's own unpacker |
| R95 | After an update, the old version starts first and is then thrown away | on the list | No. 6 |
| R96 | Continue is held for 1.5 seconds on purpose, and the save is read only after the click | on the list | No. 3 and 20 |
| R97 | The first visit is heavier than it needs to be | on the list | No. 5 |
| R98 | Every battle copies the list of everyone who ever lived | partly built | As R3 |
| R99 | New Year goes through the dead again and again | built | As R2 |
| R100 | The save blocks everything while it is made | built | As R36 |
| R101 | The fingerprint spells out the dead again every turn | on the list | No. 14 |
| R102 | Every save carries 20 turns of everyone's orders, and memory keeps them all | on the list | No. 22 |
| R103 | Continue is held on the loading picture for 1.5 seconds | on the list | No. 20 |
| R104 | Every save file is read in full just to show its name | on the list | No. 7 |
| R105 | Online: the host's new turn waits for the fingerprint | on the list | No. 1 |
| R106 | Old saves are fingerprinted once per version step | built |  |
| R107 | Let long-dead people nobody can meet again leave the game | on the list | No. 29 |
| R108 | Online: every order of another player redraws your whole screen | on the list | No. 1 |
| R109 | Online: the host checks the game before showing the new turn | on the list | No. 1 |
| R110 | Online: a returning player always gets the whole game, packed anew for each | on the list | No. 1 |
| R111 | Online: lost connections are noticed late and retried late | on the list | No. 1 |
| R112 | Online: a guest's own order travels to the host and back before it shows | not worth it | 0.06–0.2 s an order, at the price of two laptops that may disagree |
| R113 | Online: the last player's laptop starts the turn a round trip late | on the list | No. 1 |
| R114 | Online: the guests' new game starts only when the host's is ready | on the list | No. 1 |
| R115 | Heard sounds are kept in memory for good | built | 96 MB at most |
| R116 | Big sound files are fetched for sounds too quiet to hear | on the list | No. 23 |
| R117 | Sound works on when nobody can hear it | on the list | No. 12 |
| R118 | Share the browser tests by length, over more machines | built | Ten machines |
| R119 | The map is drawn at full speed in tests that never look at it | partly built | The 2D map rests by itself now; the 3D map is drawn on purpose in its tests |
| R120 | Time limits so tight that slow machines run whole tests twice | built |  |
| R121 | Publish first, run the browser tests afterwards | on the list | No. 31 |
| R122 | Unit tests share one machine, with the long games under measuring instruments | on the list | No. 16 |
| R123 | The second game of each twin test checks everything again | on the list | No. 16 |
| R124 | Every browser test is filmed, though the film is almost always thrown away | on the list | No. 16 |
| R125 | The same tools are installed afresh on every machine | on the list | No. 16 |
| R126 | Eight pictures nobody looks at, and fixed waits | on the list | No. 16 |
| G1 | With the trade view on, every route was made anew at each step of the zoom | built | One shape for each part of the world; the graphics chip makes it thicker |
| G2 | A loaded fleet searched the sea around it many times for one landing | built | Each square of water is asked once |
| G3 | Saves are packed by the game's own code, not by the browser's | on the list | No. 14 |
| G4 | The map rested at a sharpness where the graphics chip left out pictures | built | Its own small control (`sharpness.ts`) |
| G5 | The title is painted only once the map is built | on the list | No. 21 |
| G6 | At 30 pictures a second (energy saver) the map draws itself duller for nothing | on the list | No. 24 |

Seen by the lead and not worth changing: the first click on the title waits 98 ms (recorded) for the sound to start. It happens once per visit, and the browser allows sound only after a click.

Every source file, and who read it, is in `docs/speed4/ledger.md`. Files where nothing was found say so there, with a reason.
