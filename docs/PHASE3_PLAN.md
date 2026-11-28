# Phase 3 plan — Armies, battles and sieges

Started 28 November 2026 after the owner approved Phase 2. Brief sections: §5.8 (armies, movement, ZOC, fleets, attrition), §5.9 (sieges), §6 (battles), §5.15 (military AI), §5.5 (Independent armies), §10 Phase 3 acceptance.

## Restated in plain language
Players and the AI form armies from garrisons, move them with terrain-, latitude- and season-dependent costs, block each other with zones of control, suffer attrition in harsh terrain and winter, and fight battles settled by one deterministic auto-resolver with a 200-resolve preview and a written report. Walled settlements are besieged (starvation, siege equipment, assault with wall multipliers, sally, relief) and captured with Occupy or Sack (no extermination). Basic fleets carry armies, blockade ports and fight naval battles. Independent armies spawn in unruly regions. A basic military AI uses work-unit budgets and a cheap analytic battle estimate. The economy gets its second balance pass now that armies cost upkeep.

## Assumptions (told to the owner; no objection needed to proceed)
1. Armies get auto-generated, unnamed captains (Command from data rules); named characters arrive in Phase 4.
2. Minimal war state until Phase 5: all factions start at peace (except pairs listed as at war in data, if any); `DeclareWar` command; peace is proposed by the side that wants it and the AI accepts when losing or war-weary (brief §5.15 thresholds). Full treaties in Phase 5.
3. A pre-battle dialog for battles the player joins (stance + 200-resolve preview); AI-only battles resolve silently and appear in the turn summary.
4. Fleets are basic: move, carry armies, blockade (cuts sea trade), naval battles. Deep-water rules apply on open ocean.

## Task list (milestones; each ends with tests green and a commit)
- **3a Movement core:** army and fleet state (save format 4 + migration), movement costs (brief §5.8 terrain costs ×100, row-width scaling, seasonal multipliers, river crossings end movement), A* pathfinding over tiles with a node-expansion budget (hierarchical over the region graph if needed for the 5 ms target), zones of control, attrition, commands `FormArmy`, `MoveArmy`, `MergeArmies`, `TransferUnits`, `DisbandUnit`, `GarrisonArmy`. Unit tests at the equator, 45° and 60° and the 4 standard ZOC cases.
- **3b Battle resolver:** `BattleResolver` interface; 12-round integer resolver (deployment, missile, charge, melee with matchups, flanking, morale, pursuit); derived RNG streams for previews; analytic estimate; battle report templates (original text); tests: 1,000 mirrored battles 40–60%, spears beat equal-cost cavalry ≥ 60%, preview < 50 ms, estimate agrees with preview ≥ 85%.
- **3c Sieges and capture:** siege state, starvation (years in balance, converted by pacing; granary = farms level), equipment points, wall multipliers and floor, assault, sally, relief, Occupy/Sack effects (coin, population, order, a 20-year culture memory record for Phase 5).
- **3d Fleets:** ships in rosters for coastal cultures, embark/disembark, blockade, naval battles, deep-water restriction.
- **3e Independent armies:** spawn rules in low-order or devastated regions, capped per region; defend, never declare war.
- **3f Military AI:** perceive/assess/plan/act per brief §5.15: threat within 10 tiles, garrison targets, war targets score, declare war at ≥ 1.3× strength and < 2 wars, attack at ≥ 60% estimate, besiege vs assault by wall multiplier, peace when weary or losing; spending split at war 60/30/10.
- **3g UI:** army markers and selection, movement range and path preview, army panel (units, merge/transfer, disband), pre-battle dialog, battle report, siege panel, capture dialog, war declaration from the faction or settlement panel, turn-summary lines for battles and captures.
- **3h Balance and acceptance:** economy pass with upkeep; AI captures at least one settlement within 60 turns in 80% of seeded runs (long-run suite); the owner can conquer a rival; docs, playtest checklist, report.

## Open risks
- Pathfinding on 737,280 tiles under 5 ms: may need the hierarchical step or a precomputed region-corridor cache.
- Battle balance targets need iteration; follow the two-failed-attempts rule.
