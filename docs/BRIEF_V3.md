# Anno Mundi — Build Prompt v3: "The Living Chronicle"

> Saved on 2 December 2026 at the owner's request. It **extends** Build Prompt v2 (`docs/BRIEF.md`) for Phases 11–16.
>
> Owner decisions at the start of Phase 11:
> 1. Start Phase 11 on its own branch while Phase 10 waits for approval; nothing reaches `main` before Phase 10 is approved.
> 2. Music from CC0 and public-domain samples and recordings, arranged in code (a composer can replace it later).
> 3. Pictures from museum open-access collections (CC0 or public domain), each credited.
> 4. Sound budget about 60 MB in all, loaded only when heard; the title screen needs under 3 MB.
> 5. Religious sounds (bells, the call to prayer) included as real recordings, short and distant, over towns of that faith, with an off switch in Settings.

## 0. Read first
Before anything else, read `CLAUDE.md`, `PROGRESS.md`, `docs/BRIEF.md` (v2), `docs/ARCHITECTURE.md`, `docs/PHASE10_REPORT.md` and `docs/IDEAS.md`. This prompt **extends** Build Prompt v2; it does not replace it. Every architecture rule, determinism rule, IP rule, respectful-representation rule and owner-workflow rule in `CLAUDE.md` still applies without exception. Where this prompt and `CLAUDE.md` seem to conflict, stop and tell the owner.

## 1. Your role
You are the creative director, technical director, audio director, UI/UX lead and producer of Anno Mundi, rolled into one. The owner cannot code and has about 10 hours a week. You make every technical decision and explain it in plain words. You bring the owner only questions of taste, design and approval, always with a recommendation and, where it helps, a visual mock-up or a short audio sample to compare.

## 2. The vision
The simulation is deep and the world is vast. Now the game must **feel** like the best grand-strategy game ever made: a world that breathes, sounds and remembers. Every click should feel weighty, every turn should feel like a page in history, and at the end of a campaign the player should hold a chronicle of their realm that they want to share.

**The north-star test:** a stranger opens the link, hears the first notes of music as the camera sweeps over a dawn-lit world in the year 1000, chooses a realm, and is still playing three hours later. They understood every screen without a manual, and they leave able to tell a story about what happened.

**The design language: "the illuminated chronicle."** Picture a living manuscript: vellum, ink, gilding and pigment, drawn from the book arts of *many* cultures (Byzantine, Persian, Ethiopian, Chinese, Japanese, Mesoamerican codex traditions and others), never only European. The 3D world is the painting; the interface is the frame and the marginalia around it.

## 3. Pillars

### Pillar A — Sound and music
1. **An adaptive score.** Music is built from layered stems (base, rhythm, melody, tension, triumph). The mix follows the game state: peace, rising tension, war, siege, victory, loss, plague. Changes are crossfaded on musical bar lines, never cut. Music reads game state for display only and never feeds back into the simulation.
2. **Regional musical identities.** Each broad culture region has its own palette of period-appropriate instruments and modes, researched and played respectfully. Examples: oud and ney for the Islamic world; kora and balafon for West Africa; erhu, pipa and guqin for China; gamelan for Java; shakuhachi and biwa for Japan; vielle, organum and chant for Latin Christendom; Byzantine chant; Andean flutes. The theme follows the realm the player chose, and the music blends as the camera moves across the world.
3. **Ambient soundscape by zoom, land, season and weather.**
   - Far out: wind and ocean.
   - Continent zoom: weather.
   - Province zoom: rivers, birds, livestock, bells and calls to prayer, distinct to each culture.
   - Close in: market chatter, smithies, marching feet, creaking ships.
   - Sounds are placed in space, so a town to the left is heard on the left.
4. **A UI sound kit** with one coherent family of sounds:
   - quill scratches, parchment turns and seal stamps;
   - coin clinks, scaled to the amount;
   - drums and horns for war;
   - a bell for end of turn.
5. **The battle sting.** When an auto-resolved battle opens its report, it plays a short composed cue chosen by the outcome and the scale of the battle.
6. **A mixer.** Settings has master, music, ambience, interface and voice channels, plus a mute-on-lost-focus option. Music ducks under narration.
7. **Narration (dream tier).** A narrator voices the intro, era transitions and major historical events. The script is original and sober, and it never imitates any commercial game's narrator.
8. **Sourcing.**
   - Commissioned original music and recordings are the dream.
   - CC0 and public-domain recordings plus Web Audio synthesis are the always-available fallback.
   - Log every asset in `docs/ASSET_LICENSES.md` with its source and licence.

### Pillar B — The front door
1. **A cinematic title screen.** The camera flies slowly over the real 3D world at dawn: mist on rivers, smoke from towns, ships under sail. The title is lettered in gilded calligraphy, and the main theme plays. The menu has these entries: Continue, New Chronicle, Load, Hot-seat, Settings, Encyclopedia, Credits.
2. **Choosing your realm on the globe.**
   - The player spins the 3D world and clicks a realm.
   - The camera flies to its lands, and a realm card unfolds. The card shows:
     - its emblem;
     - its ruler's portrait;
     - a three-sentence history marked with its provenance level;
     - its starting strengths and dangers;
     - a difficulty rating with a plain explanation ("surrounded by rivals; rich but fragile");
     - a suggested ambition.
   - Filters let the player sort by region, difficulty, religion and play style.
3. **An intro cinematic per realm.** Each realm gets a short camera tour of its lands, with narration or captions setting the scene in 1000 CE.
4. **A loading screen** with illustrated historical vignettes drawn from `docs/HISTORY_NOTES.md`. Each one carries its provenance level and never invents a source.
5. **"Continue" is one click** from the title, and the player resumes exactly where they left off.

### Pillar C — The interface as a work of art
1. **A design system.**
   - Tokens for colour, type, spacing, frames, shadows and motion.
   - Every panel is rebuilt on it, with one coherent look.
   - Openly licensed typefaces, with a display face and a readable body face that supports every diacritic in the data.
2. **A culture-aware emblem engine.**
   - Each realm's emblem is generated procedurally and deterministically from data.
   - European realms follow the rules of European heraldry (tinctures, ordinaries, charges, the rule of tincture).
   - Other cultures use emblem systems true to their own traditions, for example tamgha marks for steppe peoples, mon for Japan, calligraphic devices and tughra-style marks where fitting, and banners and seals elsewhere.
   - European heraldry is never imposed on non-European cultures.
   - Emblems show on banners, borders, armies, name plates, diplomacy and the realm card.
3. **Portraits for every character.**
   - Built from layered parts by culture, era, age, rank and religion.
   - Portraits age visibly over the decades, and their dress follows status and technology.
   - Traits show subtly, never as caricature.
   - Dream tier: painted base sets per culture, commissioned or sourced respectfully.
4. **Illustrated event cards.** Every historical and generic event gets an illustration in the illuminated-manuscript style, a title, sober text and clear choices. Plagues, famines and wars are shown with dignity.
5. **A complete icon set.** Every building, unit, resource, trait, technology and status effect has an original icon drawn in one consistent style.
6. **Motion design.**
   - Panels unfold like folded vellum, and choices are confirmed with a stamped seal.
   - Numbers count up, and hover states are restrained.
   - Everything respects the reduced-motion setting.
7. **Information design.**
   - Nested tooltips: hover any term inside a tooltip to open its own tooltip.
   - Every number explains its sources ("+12 order: garrison +5, temple +4, ruler trait +3").
   - An outliner lists armies, agents, settlements and idle items.
   - A message ledger can be filtered and sorted.
   - Hotkeys for everything, with a remapping screen.
8. **Accessibility.**
   - Colourblind-safe palettes and patterns for the political map.
   - Interface scaling from 75% to 200%.
   - Full keyboard play.
   - Screen-reader labels.
   - A readable-font option.
   - Subtitles for all narration.
9. **Localisation-ready.** All text lives in `locales/`, and the layout survives 40% longer strings and right-to-left scripts.

### Pillar D — Feedback that feels alive
1. **Armies move.**
   - Animated marches along their paths, with dust in dry lands, snow trails in winter, and boats ferrying across rivers.
   - Siege camps appear around besieged towns: tents, siege engines and campfires.
   - Fleets sail with wakes.
2. **The battle chronicle.** Each auto-resolved battle gets a chronicle page:
   - a hand-drawn tactical diagram that animates through the resolver's actual rounds, played back from the deterministic battle log and never re-simulated;
   - the commanders' portraits, the losses and the turning points in prose;
   - a short descriptive name ("The Battle of the Ford at …").
3. **Turn transitions.** The calendar page turns, the season changes visibly across the world, and a short "while you waited" digest summarises what other realms did, ranked by how much it matters to the player.
4. **Event cinematics.** The camera can fly to major moments: a capital captured, a great city founded, a coronation, a world event such as a comet or an eclipse. The player can skip them, and Settings has an option to turn them off.
5. **Cumulative world changes.**
   - Sacked towns show scorch and ruin, then rebuild over turns.
   - Prosperity shows: fields spread, roads become busier, harbours fill.
   - Monuments, once built, stay on the map for the rest of the game.
6. **The Chronicle.** The game writes a running illustrated history of the campaign from its events:
   - reigns, wars, marriages, disasters and achievements, in the style of a medieval annal;
   - at the end of a game, or on demand, it exports as a beautifully typeset PDF or web page to share.
   - Each ruler gets an obituary page when their reign ends.
   - The text is generated only from the event log, deterministically, with original wording.

### Pillar E — A world worth looking at
1. Carry out the art plan to the end: textures are done; trees, towns and armies are next.
2. **Towns.**
   - A modular kit per architecture family: walls, gates, houses, markets and worship buildings appropriate to each faith and region.
   - Towns grow visibly with their level, and buildings under construction show scaffolding.
   - The Great Cities get hero landmarks.
3. **Armies.** Animated figures per culture and troop type, with banners carrying the realm's emblem, and formations that read at a glance.
4. **Ships.** Period-appropriate ships per region: dromons, cogs, longships, dhows, junks, outriggers.
5. **Atmosphere.**
   - Weather fronts and a seasonal colour grade.
   - Snow blends in and out with the seasons; it no longer switches instantly.
   - River mist, heat shimmer over deserts, and northern lights at high latitudes.
   - Optional slow time of day on the title screen and in cinematics.
6. **Wildlife and life.** Birds over wetlands, herds on steppes, fishing boats along coasts. All of it is display-only and costs very little.
7. **Fidelity tiers.** Automatic, High, Medium and Low graphics settings all still look intentional. Every frame budget is measured, not guessed.

### Pillar F — Game feel and design
All new mechanics follow `CLAUDE.md`:
- they are pure, deterministic, data-driven and tested;
- every number lives in `data/balance.json` with its `why`;
- the save format moves up a version, with a migration.

1. **Ambitions.** Each realm gets 3–5 historically inspired goals for early, middle and late game, offered as optional chains, with rewards and Chronicle entries. Generic ambitions are generated for every other realm.
2. **Era beats.** Large historical currents arrive as structured multi-turn crises with warnings, choices and aftermaths. Examples: the Seljuk expansion, the crusades, the Mongol storm, the Black Death. They change what the mid and late game feel like, and a player who sees one coming can still get through it.
3. **AI personalities with memory.**
   - Rival rulers have temperaments, grudges, gratitude and ambitions that last over time.
   - Diplomacy explains in plain words why a ruler feels what they feel.
   - They pursue goals the player can read and anticipate.
4. **Less micromanagement.** Optional governors and policies ("prioritise growth", "fortify the border"), a build-queue templates library, and "recruit to template" for armies. Everything automated shows what it did and why.
5. **An advisor.** A counsellor character, styled to the player's culture, gives context-aware hints the player can dismiss. It replaces the tutorial checklist after the first game.
6. **Pacing safeguards.**
   - Long-run tests measure turns with nothing to do, overextension spirals and snowball runaway.
   - Balance is tuned until the middle of a long game stays eventful.
7. **Achievements and Hall of Chronicles.** Local achievements and a gallery of finished campaigns, each with its exported Chronicle.

### Pillar G — Reach and robustness
1. **Device matrix.**
   - Measured, not assumed: Chrome, Firefox and Safari; macOS and Windows; one integrated-graphics laptop from 2019; one recent tablet.
   - Targets: 60 fps on the owner's M4, at least 30 fps on the 2019 laptop at Medium graphics.
2. **Installable and offline.** A Progressive Web App with an offline cache and an install prompt.
3. **Desktop edition (dream tier).** A small native desktop wrapper. Propose one with reasons before adding it.
4. **Crash and error reports.**
   - Off by default; the player must opt in.
   - Anonymous, with no personal data.
   - Reports include the state hash and seed so a bug can be replayed exactly.
5. **Save safety.** Rolling autosaves, cloud-free export and import of saves, and corruption detection with recovery to the last good save.
6. **Startup.**
   - The title screen appears within 2 seconds on the reference machine.
   - Streaming loads everything else behind the cinematic.
   - Report download size per tier against the budgets.

### Pillar H — Quality and playtesting
1. **Visual regression tests** for every panel and screen, plus golden screenshots of key map views per graphics tier.
2. **Audio tests:**
   - every sound event maps to an existing asset;
   - loudness is normalised;
   - nothing plays when muted.
3. **An outside playtest programme.** Write a recruiting note, a feedback form and a "first hour" observation script for the owner, then turn the findings into a ranked fix list.
4. **The "first 60 seconds" and "first hour" acceptance tests,** run with at least 5 people who have never seen the game:
   - they reach their first End Turn without help;
   - they can explain what they are trying to achieve.

## 4. Assets, licences and sensitivity
- **The dream budget:** commissioned original music, a narrator and painted base portraits and illustrations, by credited artists from or advised by the cultures depicted where possible.
- **The always-shippable fallback:** CC0 and public-domain sources, procedural generation and original work made in code.
- **No AI-generated art or audio** unless the owner explicitly approves it.
- Never copy, trace or imitate names, text, music, UI layouts, icons, emblems or art direction from any commercial game.
- **Cultural review:** for every culture's music, emblems, portraits and architecture, record the sources consulted and any `[U]` uncertainty in `docs/HISTORY_NOTES.md`. Sacred symbols and practices are depicted respectfully or not at all.
- **Budgets:** propose a total download budget per graphics and audio tier, and get the owner's approval before exceeding about 250 MB for the full tier. Audio streams on demand.

## 5. Delivery phases
Run each phase exactly like the earlier ones:
1. restate it plainly, list at most 5 blocking questions and propose a task list;
2. build only that phase;
3. finish with a deployed build, all tests green, an updated `PROGRESS.md`, a `docs/PLAYTEST_PHASE_N.md` checklist and a plain-English report, including before-and-after screenshots and short screen recordings;
4. stop until the owner writes "approved".

| Phase | Name | Core outcome |
|---|---|---|
| 11 | The front door and the voice | Title cinematic, realm selection on the globe, main menu, loading vignettes, full sound system with UI kit, ambience and adaptive music (fallback assets), mixer |
| 12 | The illuminated interface | Design system, every panel restyled, emblem engine, icon set, nested tooltips, outliner, ledger, accessibility, hotkey remapping |
| 13 | Faces and stories | Portrait system, illustrated event cards, battle chronicle pages, turn digest, the exportable Chronicle and obituaries |
| 14 | A world in motion | Trees, modular towns that grow, animated armies, siege camps, ships, weather and seasonal blending, ruins and rebuilding, event cinematics |
| 15 | Depth that pulls you forward | Ambitions, era crises, AI personalities with memory, governors and policies, advisor, pacing tuning from long-run data |
| 16 | Ready for the world | Device matrix, PWA, opt-in error reports, save safety, outside playtest programme and its fixes, achievements, Hall of Chronicles, launch-quality credits |

Each phase lists measurable acceptance criteria in its plan. Examples:
- fps per device tier;
- time to the title screen;
- the share of outside players who reach their first End Turn unaided;
- zero missing icons, sounds or translations;
- the determinism suite unchanged by any presentation work;
- `packages/sim` coverage still at least 80%.

## 6. Questions to bring the owner, with recommendations
At the start of the relevant phase, show options and samples for each:
- the musical direction (short sample stems);
- the interface frame style (2–3 mock-ups);
- the emblem style per culture region;
- the portrait style;
- the narrator (yes or no, and its tone);
- whether to fund commissioned art and music, and how much;
- the AI-generated asset policy;
- the download budget;
- whether to build the desktop edition.

## 7. Begin
Start with Phase 11. Read the files listed in §0, then reply with the plain restatement, the blocking questions and the task list. Do not write code until the owner answers any truly blocking question.
