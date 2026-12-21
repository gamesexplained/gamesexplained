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
| Isometric rooms ("screens"), about 15 a level by the reviews; the ninja walks off an edge into the next | open | |
| Eight-way movement; fire with a direction punches, kicks, blocks or picks up (C64-Wiki) | open | |
| Jumping: a direction, then fire (C64-Wiki) | open | |
| Weapons found on the way: nunchaku (in two halves), shuriken, sword, staff ("pole", "kendo stick") | open | |
| Items carried and used: keys, a map, a rope, a bottle, a hamburger (an extra life), a credit card | open | |
| The panel: USING (the weapon in hand) and HOLDING/FOUND (the item), the ninja's power and the enemy's, score, the clock, lives | open | status panel, engine bitmap `$2000-$3F3F` |
| Keys: F3/F5 choose the item held, Space the weapon, F7 pause, F1 music on or off, RUN/STOP loses a life, J changes the movement to 45-degree steps (C64-Wiki) | open | |
| Enemies: muggers, corrupt police, a knife-throwing juggler, bees, a crocodile in the sewers, flower pots thrown from windows, a samurai secretary on a ledge (Zzap!64, C64-Wiki) | open | |
| Lives: five, by one review (C64-Wiki) | open | |
| Score for puzzles solved and enemies beaten, with a bonus for finishing a level quickly (Zzap!64) | open | |
| No sound effects: twelve tunes (Zzap!64) | open | |
| The helicopter escape at the end of The Office or The Mansion, which the ninja catches by leaping (Zzap!64) | open | |
| The final fight with Kunitoki in the temple, and the orb returned (Zzap!64) | open | |

## Beyond the documentation

Found in the code, not in the manual.

- Two patches the engine would write into a level, jumped over by `LDA #$00 : BEQ` at `$1784` and `$1796` (`orientation.md`, "The image").

## Open questions

- What the game does when nobody touches it, at the title card and in play.
