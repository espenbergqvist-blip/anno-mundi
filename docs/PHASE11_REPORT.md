# Phase 11 report — Sound and the front door

Built 2 December 2026 on the `phase-11` branch. Plan: `docs/PHASE11_PLAN.md`. Playtest: `docs/PLAYTEST_PHASE_11.md`.

**Not deployed to the public site.** You decided that nothing reaches `main` before Phase 10 is approved. The public site deploys from `main`, so you play Phase 11 on your Mac. The playtest file has the four commands to paste.

## What was built

### The front door
- **Title screen.** A slow camera flight over 16 cities of the year 1000, from Constantinople and Baghdad to Kilwa, Kaifeng, Chichén Itzá and Tiwanaku. It shows no labels or signs, and the gilded title sits over a soft dawn light. The menu has Continue, New chronicle, Hot-seat, Load a saved game, Settings, Encyclopedia and Credits.
- **Choosing a realm.**
  - A list of the 33 playable realms, with filters by region, faith and play style, and sorting by name, difficulty or size.
  - Clicking a realm, in the list or on the map, flies the camera to its capital and opens its card. The card has:
    - three short paragraphs of history;
    - strengths and dangers;
    - a difficulty from 1 to 5 with a plain explanation;
    - a play style;
    - a suggested ambition;
    - a provenance label.
  - Hot-seat uses the same screen, with seats for 2–8 players.
- **The opening tour.** The camera flies low over two to four places of your realm, with a caption at each. Skip ends it.
- **Loading screens.** 26 museum pictures from The Metropolitan Museum of Art's open-access collection, two or three per region of the world. Each has a title, a short text and a credit.
- **Continue.** The title shows your autosave's date and turn. One click takes you back in.
- **Fonts.** Cinzel Decorative for titles and Alegreya for text. Both are free fonts under the SIL Open Font License.

### Sound
- **Music made in code.** Eleven regional styles:
  - Latin Europe, Eastern Europe, Byzantium, the Islamic West and East;
  - Africa south of the Sahara, South Asia, East Asia, Southeast Asia;
  - the steppe and the Americas.

  Each style has its own scales, tempo and instruments, such as oud and ney; kora and balafon; erhu, pipa and guqin; saron and gong; and the vielle with chant. The 37 instruments are built from sound waves in code. The music has 8 moods (title, peace, tension, war, siege, plague, victory, defeat) and changes only on bar lines. The music follows your realm. When you look at another part of the world for a few seconds, it follows the camera.
- **World sounds.** 33 recordings, every one CC0 or public domain:
  - far out: wind and the sea;
  - closer: rain with the odd thunder, rivers, birds, frogs, cicadas, the tropics and winter wind;
  - close to towns: the market, sheep, cattle, gulls and a campfire.

  A town to your left is heard on the left.
- **Bells and the call to prayer.** Church bells, the call to prayer, a temple bell and a ritual bell come from towns of that faith. They play only when you are close (province zoom), short, quiet and muffled by distance, at most about once every 75 seconds. Settings can switch them off.
- **Interface sounds.**
  - a page turn for windows and for a new turn;
  - a handbell when you end a turn;
  - coins for taxes;
  - a stamp for building;
  - a drum for recruiting;
  - a quill for treaties;
  - a horn for war and a bell for peace;
  - a low "no" when the game refuses an order.

  The battle report opens with a short sting, rising for a victory and falling for a defeat, and larger for big battles.
- **Mixer in Settings → Sound:**
  - Volume, Music, World sounds and Interface;
  - Narration, greyed out for now;
  - silent when the game is in the background;
  - the bells switch;
  - "listen to a region's music".

  The settings are kept in the browser.

## Test results
- **Unit tests:** 418 of 418 pass, including 20 new sound tests. They cover the pitch of the plucked strings, that every regional instrument plays, the mood mixes, the phrase form, the world sounds for 300 random views, the sacred sounds, and a licence on file for every recording.
- **Browser tests:** 29 of 29 pass, including the 3D map. Three are new:
  1. title → choose a realm → tour → game, with the right regional music;
  2. Continue after a turn;
  3. hot-seat seats, and sound settings kept after a reload.

  Every older browser test now skips the title screen.
- **Data, lint, types, formatting:** all clean. `validate-data` checks:
  - one card per playable realm;
  - that every tour stop is the realm's own town in 1000;
  - that every picture file exists.
- **Licences:** I re-checked every recording's licence myself against Wikimedia Commons: 33 of 33 are CC0 or public domain. The Met marks every picture public domain (CC0).

## Speed (brief §10)
| Check | Result | Target |
|---|---|---|
| First load at 50 Mbit/s, empty cache | 1.2–2.5 s to the title screen | under 8 s ✅ |
| Sound loaded on the title screen | 2.1 MB | under 3 MB ✅ |
| All sound | 16.4 MB | about 60 MB ✅ |
| Pictures | 6.6 MB | — |
| Game code (compressed) | 1.88 MB (was 1.84) | under 3 MB ✅ |
| Panning at 60 Hz, 1920 × 1080 | 45–47 fps, worst frame 28–31 ms | 50 fps, no frame over 50 ms ⚠️ |

**About the panning number:** the Phase 10 code, built and measured on the same Mac minutes apart, gave the same 45–47 fps. A macOS Bluetooth service was using a whole processor core during the measurements. The lower number is the state of the Mac today, not a slowdown from Phase 11; Phase 11 adds no cost while panning.

One real problem turned up and was fixed: the moment the sound first starts costs one long frame (about 90 ms) while the browser opens its audio device. That now happens on your first click on the title screen, not during play. The music also waits 1.5 s and prepares its first notes in small pieces.

## Known issues and honest notes
- **The music is made in code, not played from sampled instruments.** Your decision allowed CC0 samples arranged in code. I built the instruments from sound waves instead, because that works for every region today with no download. Sampled instruments, or a composer's score, can replace any region later without other changes. It sounds like a good synthesiser, not a live ensemble. Your ear decides whether that is good enough for now.
- **Four world sounds have no recording yet:** the smithy, creaking ships, marching feet and desert wind. I found no recording under a clean licence. Desert wind uses the ordinary wind, and the other three are silent for now. A horse recording was turned down because its original licence was not CC0.
- **Recordings I have not judged by ear:** the helper that gathered them chose by description. Some may sound modern or lo-fi:
  - the church peal was recorded on a phone;
  - the coins are modern coins;
  - the wind was recorded near a road in Taiwan;
  - one wetland recording has North American birds.

  Please flag any that sound wrong. Both calls to prayer and the wind were uploaded by the people who recorded them, and the public-domain mark is their own declaration.
- **Not built from the brief's Phase 11 list:**
  - **No narration:** voice comes in a later phase, so the Narration slider is greyed out.
  - **No emblem or ruler portrait on the realm card:** planned with the art phases.
  - **No mist, chimney smoke or ships under sail on the title flight.**
  - **No spinning globe:** the camera flies over the flat 3D map. A true globe is logged in `docs/IDEAS.md`.
  - **One coin sound for every amount:** the coins do not scale with the amount.
- **All texts are "Estimated":** the 33 realm cards and 26 picture texts come from model knowledge and need checking. Notes are in `docs/HISTORY_NOTES.md`. No source was invented.
- **Faction data questions found while writing the cards.** Logged in `docs/IDEAS.md`; nothing was changed:
  - the Chola–Chalukya rivalry runs one way only;
  - Khmer has no rivals;
  - Rus' rival is Poland rather than the Pechenegs;
  - the Zirids are set to Shia Islam;
  - and four smaller items.
- **Pictures skipped for respect:** funerary masks, Tellem objects, Djenné and Benin pieces, and nudes.
- **On the 2D map,** the title shows still views instead of a flight.

## Deviations from the brief
- **Music:** instruments synthesised in code rather than arranged from samples (see above).
- **Loading pictures:** from museum objects of the period, with original texts marked Estimated, rather than drawn from `docs/HISTORY_NOTES.md`.
- **Realm choice:** a camera flight over the flat 3D map, not a globe.

## Files and data (for the record)
- **New:**
  - `packages/audio`;
  - `packages/app/src/audioDirector.ts`;
  - `packages/ui/src/FrontDoor.tsx` and its styles;
  - `data/presentation/realm_cards.json` and `vignettes.json`;
  - 26 pictures, 33 recordings and 2 fonts;
  - `tests/e2e/frontdoor.spec.ts`;
  - `docs/BRIEF_V3.md`.
- **No data file was deleted or bulk-rewritten.** `docs/HISTORY_NOTES.md` gained a section for the realm cards.
- **No new npm packages.** Sound uses the browser's own Web Audio.
- **Save format unchanged,** so old saves load as before.

## Next
After you approve Phase 10 and then Phase 11, I merge both to `main`, tag them, and the public site updates. Phase 12 in Build Prompt v3 is the interface: the illuminated-chronicle look for every window.
