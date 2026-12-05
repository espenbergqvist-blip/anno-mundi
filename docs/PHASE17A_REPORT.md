# Phase 17a report: the minor fixes (M1–M14)

Phase 17 is your list of 31 changes (`docs/PHASE17_PROMPT.md`), split into three parts. This is part 1: the 14 minor fixes. Plan: `docs/PHASE17_PLAN.md`. Branch: `phase-17a`. Built and tested on 5 December 2026. It is not on the public site yet: that happens when you approve it.

## Your decisions
You were away while this was built, and you asked me to choose the recommended option wherever a question came up. These are the choices I made:
- **Temples (M10):** a city that already has two faiths' temples keeps both. Only new ones are blocked.
- **Save names (M14):** `1043-Summer-Byzantium`. With one turn a year: `1043-Byzantium`. If the name is taken, `-2` is added.
- **Snow (M4):** the rules and both maps use the same snow, so armies are slowed exactly where snow is drawn.
- **Sri Lanka (M5):** armies walk across until 1480; until then ships must go round.
- **Idle towns (M11):** a town is idle if its build list is empty and at least one building is allowed there. Cost is ignored.

## What was built
- **M1: clearer unit icons.**
  - There are 24 new drawings:
    - bows and throwing weapons: longbow, composite (recurved) bow, atlatl (spear-thrower), bola;
    - hand weapons: flail, halberd, war club, obsidian-edged club, two-handed sword, sword and shield;
    - gunpowder and fire: fire lance, fire arrows, naphtha pot;
    - cavalry: javelin cavalry, armoured horse archers;
    - beasts: camel archer, camel lancer, elephant with a tower;
    - siege: trebuchet, siege engineers;
    - ships: great galley, river boat, double canoe, raft, jong, paddle-wheel ship.
  - The trebuchet, the plain bow and the mace were also redrawn so they don't look alike.
  - Every one of the 347 units was checked. The list of which icon each gets is in `docs/PHASE17A_UNIT_ICONS.md`, and all 53 drawings are in `docs/mockups/phase17a/unit_icons.png`.
  - The icon now also knows the unit's culture, so the bow matches the people: composite bows for the steppe, Persia, Byzantium, the Islamic lands, Rus' and China; longbows for English, Welsh and South Asian bamboo bows.
  - The same icon appears everywhere: recruit list, training row, garrison, army and fleet panels, battle pages. A test checks this.
- **M2: big war card when *you* declare war.** It names the enemy and anyone drawn in on either side, with the war drum.
- **M3: merging armies walk to each other.** On the 3D map the joining army marches to the other one before it disappears. On the 2D map every move now glides along its route instead of jumping.
- **M4: natural snow.**
  - Snowlines curve gently between latitudes and wiggle across the land.
  - Each winter they move a little north or south (balance keys `climate.snowWobbleTiles` and `climate.snowShiftMax`).
  - The Central Asian edge no longer runs straight: a test on the real map checks it.
- **M5: Adam's Bridge.**
  - Armies can walk between India and Sri Lanka (Rameswaram to Mannar) until 1480. Until then ships must sail round Sri Lanka.
  - In 1480 a world event breaks the bridge:
    - an event card;
    - a Chronicle line;
    - any army standing on the bridge is moved to the nearest shore.

    From then on the strait is open to ships.
  - Both maps draw a sand and rock causeway while it stands.
  - New data file: `data/map/land_bridges.json`. The history is marked uncertain `[U]`, with a note in `docs/HISTORY_NOTES.md`.
- **M6: besiege, then storm in the same turn.** An army that began or joined a siege this turn can still storm, once. The battle window says so.
- **M7: clearer Dismiss buttons** on notices and battle cards: solid buttons with a gold border.
- **M8: a big card when a realm falls.** It shows the realm's emblem (greyed out), its name struck through, and who destroyed it, with a sound. Realms you never met get a small notice instead.
- **M9: "Show on the map"** on notices of towns taken or lost, and on towns that change hands between other realms within your sight (at most three, then "and more").
- **M10: one faith's temple per city.** The build list explains why another faith's temple can't be built.
- **M11: honest idle list.** A fully built town no longer shows as idle.
- **M12: fleets fight properly.**
  - Right-click an enemy fleet, even from far away: your fleet sails up and the attack window opens with odds and stances.
  - Sea battles now get a battle report and a battle page.
  - Computer fleets hunt weaker enemy fleets within a turn's sail (balance keys `ai.fleetHuntTiles` and `ai.fleetAttackRatioPct`).
- **M13: relation beside Negotiate.** A coloured label next to a foreign town's Negotiate button: At war, Neutral, Truce, At peace, Alliance, Your vassal or Your overlord.
- **M14: save names.** Saves get a default name like `1000-Summer-Byzantine Empire`, and you are warned before overwriting a save with the same name.

## Test results
- **Unit tests:** 741 of 741 pass (708 at the end of 16b). New tests cover:
  - the snowline;
  - the land bridge (walk in 1400, not in 1481; ships go round; the 1480 breach);
  - storming after besieging, once;
  - sea battle records and the computer's fleet hunting;
  - the idle check, save names, temples;
  - every unit's icon.
- **Browser tests:** 3 new ones (`tests/e2e/phase17a.spec.ts`), all passing:
  - the relation label;
  - the war card when you declare war;
  - save names and the overwrite warning.

  The whole Chrome suite then passed: 60 of 60, including the army, fleet, siege, diplomacy, save and tutorial tests. Firefox, WebKit, the 3D map and the screenshot tests run on GitHub after the merge, as before.
- **Data, lint, types, formatting:** all clean.
- **Determinism:** the golden hash changed on purpose, from `c9d6ee66ea7d5434` to `31156dc7e950bf39`. In the golden test's game, the only difference is the save version number (16 → 17). The snow's yearly shift comes from the game's seed and the turn, not from random draws. The 1480 breach is certain (its one roll always succeeds), so games before 1480 are unchanged.
- **Save format:** 16 → 17 (a siege remembers which armies began it this turn; the winter snow shift). Old saves load: there is a migration and a format-16 fixture test.

## Known issues and honest notes
- **Hot-seat:** if you declare war on another human player, the war card shows for you at once. The other player sees the war in their turn summary, not as the big card, because cards are held back during the hand-over screen.
- **No browser test for fleet battles.** Fleets attacking from a distance, the attack window and the sea battle report are covered by unit tests. The full flow needs two fleets at war near each other, which the small test map doesn't have at the start. Please try it in the playtest (section E).
- **After 1480 the computer may still plan a march to Sri Lanka** once, because its rough region map still joins the two shores. The exact route search then says no, and the army does something else. No army ever walks on water.
- **Two troop types from my plan were not drawn,** because no unit in the game uses them: throwing axe and siege tower.
- **Pictures:** only the icon sheet is in `docs/mockups/phase17a/`. The new cards and the causeway are best seen in the game (playtest sections B, C and D). The screenshot tests' approved pictures will be refreshed after the merge, as in 16b.

## Deviations from the plan
- **Snow (M4)** uses one key for the winter shift (`climate.snowShiftMax`) instead of the two in the plan (`severityShiftTiles`, `bandShiftTiles`). Severity already moves the line; one seeded shift per winter was enough to make every year different.
- **Storm after besieging (M6):** the siege remembers *which armies* began it this turn, not just the turn. That way an army that has been besieging for several turns still can't attack twice.
- **Realm-fallen card (M8):** "who destroyed it" is worked out in the interface from who took its last town, not added to the rules' event. The rules are unchanged.
- **Fleet hunting (M12):** the second key is named `ai.fleetAttackRatioPct` (the plan said `fleetHuntRatioPct`).
- **Data:**
  - one new file, `data/map/land_bridges.json`;
  - one new world event (`rama_setu_breach`) and its event picture;
  - nothing deleted or rewritten.
- **No new npm packages.**

## Next
When you write **approved**, I will:
1. merge 17a to `main`, tag it `phase-17a` and deploy it to the public site;
2. refresh the screenshot tests' approved pictures (the Dismiss buttons and the town panel changed);
3. start **17b**, the 13 noticeable updates (N1–N13), with its plan first.
