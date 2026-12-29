# IO — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in `work/play-level1.vsf` (`orientation.md`).

## Build

- Firebird 1988, PAL; title reads "©1987 KINETIC DESIGN". The image is a
  freezer backup: game resumes at `game_entry` `$6000` from the stub at
  `$09D0` (*live*).

## Memory layout

| Thing | Where |
|---|---|
| Code | `$6000`-`$B3F4` |
| Music data | `$B3F5`-`$B71D` |
| Panel screen, charset | `$B400`, `$B800` (bank 2) |
| Play screens | `$C000`, `$C400` (bank 3), double-buffered |
| Flipped charset (ceiling) | `$C800` |
| Level charsets | `$D000` tunnel, `$D800` guardian, under I/O |
| Shared sprites `$80`-`$FF` | `$E000`-`$FFFF` |
| Levels 2-4 graphics, 16 pages each | `$0A00`, `$1A00`, `$2A00` (swap_pages `$A164`) |
| Tiles, 212 × 25 bytes | `$3A00`-`$4EB3` |
| Maps, 160 columns × 5 bytes | `$5300`, `$5620`, `$5940`, `$5C60` |

## Timing

- Raster IRQ at line `$D2` (irq_panel `$650C`) runs the whole frame; the
  NMI from CIA 2 (nmi_split `$64E9`) switches to the flipped charset for
  the ceiling.
- Music is called once a frame (music_frame `$A999`).

## Controls

- Joystick port 2. Title: left one player, right two, fire starts
  (irq_panel). RUN/STOP pauses, any direction or fire resumes
  (pause_check `$65BE`). Q kills the ship and sets its ships to 0.

## Graphics

- Colour RAM is 9 everywhere: multicolour with white for `%11`
  (clear_screens `$A016`). Level colours `$A389`/`$A38D`: brown and mid
  grey; brown and green; red and light red; blue and light blue.
- Every bullet is a character, `$F7`-`$FF` (new_bullet `$6834`); a hit is
  a bullet character found under an enemy (hit_by_bullet `$A4BE`).

## Mechanics

- Spare ships start at 2 (`$0451`); extra ship at 20,000 then every
  50,000, ten awards at most, nine ships at most (add_score `$6F33`).
- A kill is 330 points; bonuses in thousands.
- Weapon `$0434` and satellites `$0433` run 0-2; shots on screen by
  weapon: 1/2/3, 2/4/6, 3/6/9 (bullet_limits `$6822`).
- A satellite absorbs one hit (`$698E`).
- A pod alternates smart bomb and power-up every 4 hits (pod `$7CE5`).
  A smart bomb sets `$6962` = 20 and `$A4BF` = 1, so for 20 frames every
  enemy counts as hit.
- A lost ship restarts at the last of four points 38 columns apart
  (restart_points `$6245`) with weapon and satellites reset.
- A level scrolls 152 columns, then the guardian (map event `$FF`).
- Finishing level 4 shows the ending (game_won `$99CE`); fire sets lives
  to 0 and the title returns (*live*, 21 December 2026). Zzap!64's
  "starts again" is not what this build does.

## Data tables

- Unused: wave routine `$73D8` (no pointer to it in memory); map events
  `$03 $13 $14 $19 $32 $33` on no map; sound effects 1, 17 and 22 never
  started.

## Sound

- Two tunes (start_tune `$A865`: 0 play and ending, 1 title) and 25
  effects (start_effect `$AF73`); effect 24, the player's shot, on voice
  2; others on voices 1 and 3. The page's players match the game write
  for write (`test_music.js`).

## The listing's error rate

- Sample seed 2112: 65 comments, 12 wrong in a detail, all fixed. An
  audit is recommended.

## Live tests

- All four levels played with `POKE 27015,10`; screenshots in
  `reference/`.
- Maps rendered by script match the emulator at each level's start and
  guardian.
- Ending → game over → title, 21 December 2026.
