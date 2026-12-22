# Last Ninja 2 — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Last Ninja 2", https://www.c64-wiki.com/wiki/Last_Ninja_2, read 21 December 2026 (credits, controls, items, magazine scores)
- Wikipedia, "Last Ninja 2", https://en.wikipedia.org/wiki/Last_Ninja_2, read 21 December 2026 (credits, release date 29 August 1988, the Limited Edition)
- Zzap!64 issue 41, September 1988, pages 15-17, the review of the C64 version (archive.org text of `zzapp_64_issue_041_600dpi`), read 21 December 2026: the story, the level order, Overall 94 %
- The game's own screens: the title cards, each level's credits, the end-of-level and change-disk prompts, captured in VICE (`reference/`)

## Features

| Feature | Status | Where |
|---|---|---|
| Seven levels in order: Central Park, The Street, The Sewers, The Basement, The Office, The Mansion, The Final Battle; each loaded on its own, side 1 holding the first three | live | `orientation.md`; the loader at `$1000` builds the file name from the level digit `$EC` |
| A title card and a tune for each level, shown while the level loads, until fire or Space | live | `$1701` calls `$4E00`; the wait loop `$1714` calls the tune at `$4002` |
| Each level's credits screen (written by John Twiddy, daubed by Hugh Riley, music by Matt Gray), then fire starts play | live | level start-up, `$3FF3` |
| ARE YOU SURE YOU ARE PREPARED FOR THE NEXT LEVEL / PRESS Y OR N when a level is finished | live | `$02AF` = `$FF` asks it |
| INSERT SIDE B / THEN PRESS FIRE before The Basement | live | engine, `$1738` (level digit `4`) |
| Isometric rooms ("screens"), about 15 a level by the reviews; the ninja walks off an edge into the next | confirmed | each level's area list and exits (`TakeAreaEdgeExit`, `$908E` in Central Park); every area drawn on the Maps tab by the level's renderer (`test_levels.js`) |
| Eight-way movement; fire with a direction punches, kicks, blocks or picks up (C64-Wiki) | confirmed | `InterpretNormalizedControls` (`$A519` in Central Park), `normalized_control_direction` `$A575`; blows drawn by the Graphics tab (`test_graphics.js`) |
| Jumping: a direction, then fire (C64-Wiki) | confirmed | fire pressed while walking, the stick the way he faces or one step either side, starts a somersault (`InterpretControls`, `$A3CA` in Central Park); held to the code by `test_graphics.js` |
| Weapons found on the way: nunchaku (in two halves), shuriken, sword, staff ("pole", "kendo stick") | confirmed | items 1-4 (`$03D9`-`$03DC`); Space steps through them (`$933A`); damage tables `player_attack_enemy_damage` in each level |
| Items carried and used: keys, a map, a rope, a bottle, a hamburger (an extra life), a credit card | traced | 40 item flags at `$03D8`; the hamburger is item 8 (`$03E0`), spent at the last death (`DeathState`) or turned into a life at the end of a level (`SaveLevelState`, `$1C53`); the other items' numbers were not matched to their names |
| The panel: USING (the weapon in hand) and HOLDING/FOUND (the item), the ninja's power and the enemy's, score, the clock, lives | live | `reference/central-park-play.png`; the loading picture says FOUND, play says HOLDING |
| Keys: F3/F5 choose the item held, Space the weapon, F7 pause, F1 music on or off, RUN/STOP loses a life, J changes the movement to 45-degree steps (C64-Wiki) | confirmed | `ScanAndNormalizeInput` (`$925F` in Central Park); J steps `$03F3` through 0-2, which `InterpretControls` adds to the direction |
| Enemies: muggers, corrupt police, a knife-throwing juggler, bees, a crocodile in the sewers, flower pots thrown from windows, a samurai secretary on a ledge (Zzap!64, C64-Wiki) | traced | one enemy an area (`SpawnEnemy`, tables from `$B576` in Central Park); the kinds were not matched to the reviews' names |
| Lives: five, by one review (C64-Wiki) | confirmed | lives in `$03F2`, a DEC at each death (`LoseLife`); the cheat table `$17BB` lists that DEC in every level |
| Score for puzzles solved and enemies beaten, with a bonus for finishing a level quickly (Zzap!64) | differs | 1,500 a new area, 500 an object (not the hamburger), 10 a point of damage, 250 a knock-down, 5,000 a level, 50,000 at the end; the level bonus is the same however long it took (`ResolveLevelCompletion`, `$8ECF` in Central Park) |
| No sound effects: twelve tunes (Zzap!64) | confirmed | no SID writes outside the drivers but F1's silence and the fade at a level's end; thirteen tunes, seven title and six in play (`test_music.js`) |
| The helicopter escape at the end of The Office or The Mansion, which the ninja catches by leaping (Zzap!64) | traced | The Office's area 14: the helicopter hovers (`$C546`) and flies off after its fourth pass (`$C5B2`, `EventHelicopterLoop`); The Mansion starts with Armakuni hanging from it (`$CA1B`) |
| The final fight with Kunitoki in the temple, and the orb returned (Zzap!64) | traced | `StartEndingFromKnockdown` and `PlayEnding` in The Final Battle: Kunitoki down inside the candles with all five lit, 50,000 points, TOTAL SCORE and TOTAL TIME |
| The last lock's code is the clock's minutes and seconds at the end of The Basement | traced | `CopyClockToCode` (Basement `$BA77`, Office `$B910`), `ObjectShowCode` (Office `$B8DD`), `ObjectEnterCode` (Final Battle `$B337`) |

## Beyond the documentation

Found in the code, not in the manual.

- Two cheats the engine would write into a level, infinite lives and F1 ending the level, jumped over by `LDA #$00 : BEQ` at `$1784` and `$1796` (`CheatPatches`, `$177C`).
- The loader's `JSR $FFDA` at `$16F1`, meant to be SETNAM: the drive's I command is never sent.
- The music is kept at PAL speed on an NTSC machine (`$1F63`-`$1F74`), the clock is not (`$1F83`).
- A test player in every copy of the music driver, and a title-card test harness in Central Park's A file (`$6000`).
- Central Park and The Street ask ARE YOU SURE YOU ARE PREPARED FOR THE NEXT LEVEL when an item is missing; Y goes on without it. The later levels do not ask.

## Open questions

- Which item numbers are the map, the rope, the bottle, the keys and the credit card.
