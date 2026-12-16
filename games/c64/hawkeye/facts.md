# Hawkeye — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

Two disk sides (`orientation.md`). Side 1: the boot file, then by the fast loader the packed menu "P", "L" (loading picture and music mixer), "D" (the alien's talk), "S" (the monster show) and "M" (the game). Side 2: the levels, the secret level, the ending, the high scores. Parts: `parts/<id>/`, each with its own listing.

## Memory layout

| Thing | Where |
|---|---|
| Engine code and tables (game part) | $0800-$97FF, $A000-$BFFF parts used between levels |
| Level number | $0206: $C1-$CC levels 1-12, $CD the ending, $CF the secret level |
| Level file, packed, then unpacked | loaded at $98E0; unpacked into $9900-$9FFE, $A000-$BFFE, $C800-$DFFE, $E000-$FFF6 |
| Level map | $A000-$B8FF, 16 rows of 400 columns |
| Enemy types | eight records of 144 bytes at $9900 |
| Items | columns $BB90, rows $BB98, kinds $BBA8 |
| Character sets (parallax) | $E000, $E800, $F000, $F800 |
| Music driver | $7B32-$8336 (music_start $7B5A, music_play $7B98) |
| Sound effects | sfx_start $9397, sfx_play $918E |

## Timing

## Controls

Joystick in port 2. Weapons by function key, read in irq_mid ($20CA) against the key table at $2A5D. On the title, F1, F3 and F5 flip music ($98DB), effects ($98DC) and a third option ($6CDB). Typing VALSSPELER on the title sets cheat_on ($98DD).

## Graphics

## Mechanics

- Four puzzle pieces open the exit ($0127); the item kinds are in item_pickup ($1B6D).
- The secret level ($CF) is offered after level 5 when no life was lost ($98DE = 0) and the cheat is off (level_finished $1528). Its clock (secret part, $9903) kills the player when it runs out.
- With the cheat, lives are never lost ($1D24) and the game goes back to the title after level 9 ($154D).
- Practice: after game over, Y restarts the level ($1D50); the practice game ends after that level.
- The ending adds $10 to the score's first BCD byte ($A418 in the ending part).

## Data tables

## Sound

## The listing's error rate

Sample, seed 1612: 100 comments drawn from 4,957 over all 19 parts (60 written, 40 from eight template families), checked by a separate agent on claude-opus-5-5. 41 were wrong or wrong in a detail (95 % interval 31.9 % to 50.8 %). Most came from one filler template ("Inside ... The engine names this address: ...") that cited indexed stores and I/O accesses as uses of RAM bytes, and from read/write lists that read as complete but missed indexed loops; the character-set template gave the fine-scroll positions in reverse order; nine engine comments were wrong one by one. All 41 were corrected, the templates across every part (`/mnt/project-files/hawkeye/tools/fix_sample_1612.py`). The sample is far over the mark: a full audit is recommended before Gold.

## Live tests

- *live*: the secret level loads as $CF with its clock on the panel; the ending's lightning and colour change; the menu, loading mixer, talk and monster show run as described (VICE 4.0, 16 December 2026).
