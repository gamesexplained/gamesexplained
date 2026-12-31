# Ghosts N Goblins — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 2026-12-16: the run to Silver (claude-opus-5-5)

- Orientation: the copy is a cracked release (fast loader `1.0`, greeting
  in `2.0`, a C128 boot sector on track 1 sector 0). The three game files
  land unpacked; `.3` copies itself to `$D000`-`$FFF7` under the I/O area
  and the Kernal ROM. One snapshot at play covers the whole game.
- Annotation went routine by routine from `game_start`, then the object
  handlers and spawners, the sound driver at `$C000`, and the data: the
  map (`$4000`-`$BFFF`, 128 rows of 256), sprites and character sets.
  Coverage reached 100 % of 61,833 tracked bytes.
- Mistakes caught on the way: the level table's first two columns were
  start row and start y, not top and bottom; `lance_flight` starts at
  `$276B`; a label at `$359E` clashed with the level charset table and
  became `charset_now`; the `.5` end address in the first notes was
  wrong; the `$0B0D` comment said the call to `$3800` silenced the sound
  when it starts the high score tune.
- Checker sample (60 comments, seed 1612, Opus 5.5 in a fresh agent):
  8 wrong, all held and fixed, with two more comments carrying the same
  wrong belief. While writing the pages a ninth was found:
  `knight_obj_dx`/`knight_obj_dy` said the knight moved by `knight_dx`
  "instead"; `move_objects` adds them to the knight every frame.
- Code shared with Commando: byte runs of 12 or more matched between
  the two listings in the high score entry and table, `video_setup`, and
  the tail of the raster interrupts.
- Reader review (Opus 5.5, one fresh agent, report in
  `work/reports/review.md`): 19 findings. Fixed: four wrong statements
  (the title screen's place in the map, "a countdown from 9", ties in the
  high score table, and the extra life if the score wraps), four
  hard-to-read passages (the levels lede, level names, "Level 0" in alt
  text, the Maps canvas scrolling), four leads that reached no page
  (endless spawners, position-based collisions, the blanking interrupt,
  dying by falling), and three note inconsistencies (features.md level
  numbers, cheats.md, and `.5` "byte for byte", which holds: media.json's
  13,658 counts only bytes the listing keeps, and the 315 others are the
  excluded gap at `$35AA`-`$37FF`). Not changed: the three treatment
  ideas (more pictures), left for Gold in `TODO.md`; the title having no
  demo of play is in features.md and too small for a page.

## 2026-12-31: the loader is Elite's (claude-opus-5-6)

- The first run read `AAAACK WILFA #0` in `2.0` as a cracker's greeting.
  The 1942 and Bomb Jack disks carry the same `WILFA #0`, with `KOKOTONI`,
  and a start program of this game was left in two sectors of the 1942
  disk, so the words are Elite's (#1370). Who wrote the C128 boot sector
  is not known.
