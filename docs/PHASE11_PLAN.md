# Phase 11 plan — Sound and the front door

Started 2 December 2026, from Build Prompt v3 (`docs/BRIEF_V3.md`), Pillars A and B.

## Restated in plain language
The game gets a voice and a front door:
- a title screen with a camera flight over the world;
- choosing a realm on the map, with realm cards and filters;
- a short opening tour of the realm, with captions;
- loading screens with museum pictures;
- music that follows the region and the mood of the game;
- world sounds that follow zoom, land, season and weather;
- interface sounds and a battle sting;
- a sound mixer in Settings;
- Continue in one click.

The rules of the game do not change.

## Owner decisions (2 December 2026)
1. Build on the `phase-11` branch while Phase 10 waits for approval; nothing reaches `main` before then.
2. Music from CC0/public-domain material, arranged in code; a composer can replace it later.
3. Pictures from museum open-access collections, credited.
4. About 60 MB of sound in all, loaded only when heard; under 3 MB of sound on the title screen.
5. Bells and the call to prayer as real recordings, short and distant, with an off switch.

## Tasks
1. Save the prompt as `docs/BRIEF_V3.md`; point `CLAUDE.md` to it.
2. Schemas and data: realm cards for the 33 playable realms; loading vignettes; validation.
3. `packages/audio`: synthesised instruments, 11 regional palettes, a bar composer with 8 moods, an ambience mixer, interface sounds, a battle sting, and a Web Audio engine.
4. Recordings: CC0/public-domain sounds for wind, sea, rain, birds, animals, markets, bells, the call to prayer and the interface, with licences checked.
5. The front door: title, realm chooser, tour, loading vignettes, Continue; camera flights and a cinematic mode in the 3D view.
6. Settings → Sound: sliders, mute in the background, the sacred-sound switch, region preview.
7. Tests: unit tests for the audio package; browser tests for the front door; every older browser test skips the title.
8. Licences, credits, budgets, measurements, documents and the phase report.
