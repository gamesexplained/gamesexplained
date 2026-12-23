# 1942 — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "1942", https://www.c64-wiki.com/wiki/1942, read 23 December 2026
- ZZAP! 64 Christmas Special 1986 (issue 21), page 193, scan read 23 December 2026
- Commodore User 38, November 1986, pages 40-41, scan read 23 December 2026
- The instructions of the ZX Spectrum version, https://sunsite.icm.edu.pl/packages/sinclair/docs/instructions/games-text/1942.txt, read 23 December 2026
- The Cutting Room Floor, "1942 (Commodore 64)", https://www.tcrf.net/1942_(Commodore_64), read 23 December 2026

No scan of the C64 instructions was found.

## Features

| Feature | Status | Where |
|---|---|---|
| Joystick in port 2 | live | `irq_panel_and_play` |
| SPACE loops the plane, three loops a life, safe while looping | live | `irq_panel_and_play`, `rolling` |
| The plane reaches about the middle of the screen | confirmed | `steer_up` |
| Each stage starts and ends on a carrier | live | `take_off_frame`, `fly_to_carrier` |
| 24 levels, then the first again | live | `stages_left` |
| Five or six formations a stage | live | `stage_waves` |
| Planes missed come back round | confirmed | the scripts of the looping waves |
| Large bombers take several hits, more in later levels | differs | hit points are the same in every stage (`reset_hit_points`) |
| Shooting a whole formation leaves a POW | differs | a set number of the wave's planes is enough (`planes_to_pickup`) |
| POW: more fire power, two wingmen | live | `take_pickup` |
| POW on the third phase brings the escort | live | LAST 22 STAGE |
| Losing a life goes back to the beginning of the level | differs | to its second wave once the third has come (`lose_life`) |
| High-score table | live | `enter_high_score` |

## Beyond the documentation

- Two sets of initials unlock a pause and a stage select.
- A reset restarts the game; RESTORE returns to the title.
- The pickup's effect follows the stage's number, not the pickup.
- Sprites of Ghosts 'n Goblins, data of Commando and 19 sprites of a ninja came along on the disk.
- The disk was used for Ghosts 'n Goblins before: two sectors keep its start program and part of its directory.

## Open questions

- Who are GJF and AEB, second and third in the high-score table, and why do the initials ESL unlock the pause?
- Were the 19 ninja sprites at `$7B40` made for Trojan, the Elite conversion that never came out for the C64? Games That Weren't (https://www.gamesthatwerent.com/gtw64/trojan/, read 23 December 2026) suspects it. They are in neither Commando nor Ghosts 'n Goblins.
- Which assembler wrote the chain of records at `$2F0D`?
