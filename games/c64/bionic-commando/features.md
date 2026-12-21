# Bionic Commando — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

This is the European conversion published by Go! in 1988 (Software
Creations: programmer Stephen Ruddy, artist Andrew Threlfall, music Tim
Follin), not the separate American conversion released by Capcom USA.

Sources:

- C64-Wiki (German), "Bionic Commando", https://www.c64-wiki.de/wiki/Bionic_Commando, read 21 December 2026: credits, controls, the three cheat POKEs, ASM 9/1988 and Zzap!64 7/1988 ratings.
- Zzap!64 issue 39 (July 1988), pages 12-13, review "Bionic Commandos", text from the Internet Archive scan https://archive.org/stream/zzapp_64_issue_039_600dpi/Zzap640039Hi_djvu.txt, read 21 December 2026: the story, the five stages, the paired multiload, the parachute pick-ups, 90 % overall.
- The game's own screens and text (title pages, stage names, high-score entry, ending text).

## Features

| Feature | Status | Where |
|---|---|---|
| Five stages, each with its own scenery, enemies and tune (forest, fortress, pipes, control tower, missile base) | live | stage number `$58`; all five reached by setting it and running the game's own stage change at `$17C7` |
| Stages loaded from disk in pairs (Zzap!: "the levels are loaded in pairs") | live | pair number `$81`; loader at `$03A5` reads files `0`+`1` (stages 1-2), `2`+`3` (stage 3), `4`+`5` (stages 4-5) into `$7800` and `$EC00` |
| No jump: the bionic arm grapples platforms, pulls the commando up, or swings him | open | |
| Arm in six directions: up, up-left, up-right, and crouching left/right (fire with stick up or diagonals) | open | |
| While hanging: swing left/right, let go (down), climb (up) | open | |
| Rifle fires in the facing direction; fire while crouching | open | |
| Arm can collect pick-ups and stun enemies (C64-Wiki) | open | |
| Weapons and equipment dropped by parachute, shot down and collected (Zzap!) | open | |
| A timer per stage (TIME on the panel); lives shown as heads on the panel | live | time `$1661`, `$53`/`$54`; lives `$59` |
| Wasps' nests: hitting one sets a swarm on the player (C64-Wiki) | open | |
| Stage 3: creatures eat the pipework; stray pipes kill (Zzap!) | open | |
| Stage 4: barriers to open, bomb-dropping helicopters, hopping robots (Zzap!) | open | |
| Stage 5: stop the missile before launch (Zzap!, stage name "STOP THE MISSILE") | open | |
| Pause with the Commodore key, quit with Q (C64-Wiki) | open | |
| High-score table, "BEST 5 COMMANDOS", name entry from a letter grid | open | text at `$2380`, `$29A0` |
| Ending: "SUCCESSFULLY COMPLETED YOUR MISSION ... CONGRATULATIONS ... SUPER COMMANDO" | open | text at `$6570` |
| Title tune and a tune per stage by Tim Follin | open | music driver writes the SID from `$669E` on |
| Cheat POKEs (C64-Wiki): 7518,165; 7505,230; 36621,181 | open | 7518 = `$1D5E` (`DEC $59`, lives) and 7505 = `$1D51` (`DEC $54`, timer) match this image; 36621 = `$8F0D` lies in stage data |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- Is the disk's level loader at `$0340`-`$0440` the game's own, or the crackers'? The image is a freezer backup (see `orientation.md`), and the loader reads the stage files through the KERNAL's serial routines.
