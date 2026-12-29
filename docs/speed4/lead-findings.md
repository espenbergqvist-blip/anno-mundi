# Findings of the lead, while timing (step 1)

Short notes; each is checked again in step 4. "m" = measured, "w" = worked out, "g" = guessed.

1. **The adviser asks for everyone's full card to learn their age.** `advisor.ts:156` calls `characterView` for every living person of the realm only for `view.age`; `characterView` (`workerCourt.ts:89`) looks for children among everyone who ever lived (16,911 at turn 400). 170–190 ms after every order and every turn at turn 400 (m), 0–30 at 150. Fix: use the birth year. Danger none, small.
2. **The family window does the same** (`courtView`, `workerCourt.ts:164–190`): 93–120 ms of 100–170 (m). Fix: one list of children per parent, already made there.
3. **The rivers are carved twice at the start.** `buildHeights` works out the whole world's heights and valleys, then the first effect in `App.tsx:1405` does it again (`refreshRivers`) for the same year and throws away the ground just built. 229–240 ms (m). Fix: apply the year's river courses before the map is made.
4. **Smoothing the heights** (`heights.ts:60 boxBlur`, 3 passes over the whole world): about 300 ms of the opening (m); every sample does two `%`. Could be several times quicker, or baked when publishing.
5. **The save is asked for before the map's own questions after a turn** (`App.tsx` ~1839): they wait 160–500 ms (t150) or 280–550 (t400) (m).
6. **Stranded armies**: `nearestOpenTile` (`trespass.ts:19`) searches 40 rings with a `Set` for armies that never find a way out, every turn: 36–46 ms a turn at t400, 6–8% (m).
7. **`charactersOf`** builds the list of everyone by realm again whenever anyone changes: 19 ms a turn at t150, 34 at t400 (m): grows with the dead.
8. **Route searches**: 210 ms of 697 at t150, 104 of 600 at t400 (m).
9. New Year turns are 100 ms (25–30%) slower than the turns between (m, turns 1–60: 250 against 330).
10. Starting a new game is held for at least 1.8 s on purpose (`withLoading`, `App.tsx` ~3587); the work is 180 ms (m). Owner's decision.
11. Order log of the last 20 turns in every save (`save.ts:697`), read by nothing: +33 KB a turn, save 162 → 504 ms over 12 turns (m).
12. **Loading a save carves the whole world's rivers again** (`mapView3d.ts:2000 refreshRivers` → `heights.ts:226 setRivers`): 221–237 ms of the 740 (m). `App.tsx:1417` passes the list of tiles that changed, but the 3D map ignores it. Fix: only the land beside the moved courses. The same hitch comes whenever a river changes course during play.
13. **The first click on the title page waits for the sound** (`audio/src/engine.ts unlock`): 98 of 169 ms (m). Fix: start it just after the next picture.
14. **A loaded save is fingerprinted twice** (`readSave` 129 ms, then `currentHash` 58 ms at t150) (m).
15. `updateIntel`, `yearlyTech`: who knows whom is worked out again for every realm once towns change hands (45–60 ms in slow turns) (m, partly cold code).
