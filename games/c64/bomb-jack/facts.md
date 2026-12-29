# Bomb Jack — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- Elite Systems' 1986 PAL disk, "BOMBDISK", id CH. Three files: BOMBJACK
  (238 bytes at `$01F8`), NB (51,154 bytes at `$082E`) and PL (8,192
  bytes at `$E000`). BOMBJACK loads over the stack, so the KERNAL's LOAD
  returns into it; it loads NB and PL with the KERNAL's own routines
  (about two and a half minutes on a real 1541) and jumps to `$0830`
  (start_game_program). *live*: the whole load, from LOAD"*",8,1 to the
  title screen, ran in VICE with true drive emulation.
- No crack, trainer or protection was seen: the directory carries
  leftover names ("BOMBJACK WILFA #0", "KOKOTONI") and nothing else.
- The title scroller names the makers: coded by Chris Harvey, graphics by
  Rory Green, music by Mark Cooksey, with thanks to Gavin Harvey and
  Clare Pomeroy (title_scroll_text, `$3CB6`).

## Memory layout

| Thing | Where |
|---|---|
| Code | `$0830-$336D` (game), `$7448-$81FE` (music player and sound effects) |
| Variables and round tables | `$336E-$3F3B` |
| Title character set | `$4000-$47FF` |
| In-game character set (copied per round) | `$4800-$4FFF` |
| In-game screen, sprite pointers | `$5000-$53E7`, `$53F8-$53FF` |
| Title screen; bomb_pointers in play | `$5400-$57E7`; `$5400-$542F` |
| Sprite frames `$60-$C8` | `$5800-$723F` (frame n at `$4000 + 64n`) |
| Music player's variables | `$73A0-$7447` |
| Six tunes (starter, order lists, patterns) | `$8400-$96FA` |
| Title logo screen and colours | `$9800-$9B1F`, `$9C00-$9F1F` |
| Background colour maps 0-1 | `$A000`, `$A400` (20 rows of 40) |
| Background character sets 0-4 | `$A800`, `$B000`, `$B800`, `$C000`, `$C800` (2 KB each) |
| Background screen maps 0-4 | `$E000`, `$E400`, `$E800`, `$EC00`, `$F000` (under the KERNAL) |
| Background colour maps 2-4 | `$F400`, `$F800`, `$FC00` (under the KERNAL) |
| Bomb map | `$0400-$07E7`, one cell for each screen cell of `$5000` |

- The video chip uses bank 1 (`$4000-$7FFF`, `$DD00` bits = 2). The title
  shows screen `$5400` with character set `$4000` (`$D018 = $50`); play
  shows screen `$5000` with `$4800` (`$D018 = $42`), multicolour text,
  38 columns (start_round, start_life).
- copy_picture_rows and restore_bomb_cell switch the KERNAL out through
  the processor port to read the maps under it; basic_rom_off and
  basic_rom_on switch BASIC out around the music.

## Timing

- The game runs in two raster interrupts a frame: game_irq_top at line
  `$32` reads the stick, moves the enemies, applies gravity, checks for a
  bomb under Jack and plays the music and the sound effect;
  game_irq_bottom at line `$FC` plays the music again and copies the
  sprites' positions and frames to the video chip. game_loop, the main
  program, checks collisions once a frame, when frame_done_flag is set.
- Animation rates, in passes of game_irq_top (one a frame): animate_slot and
  step_chase_frame show the next entry of a frame list every fourth pass
  (anim_delay, chase_delay compared with 3); appear_enemy every third
  (appear_delay with 2); Jack's walk every fourth step (walk_delay with 3);
  the robot every fifth step (robot_frame_delay with 4), and it steps only
  on every other pass before round 10; clear_dance every ten passes;
  jack_dying every dying_speed passes (4 blinking in the air, 15 on the
  ground).
- play_music runs twice a frame, so a tempo of 4 (tempo) is a step every
  two frames.
- extra_timer, set to 100 at each life and counted down once a frame in
  game_irq_top, keeps Jack safe from enemies at the start of each life.

## Controls

- A joystick in port 2 (jack_controls reads `$DC00`). Left and right walk
  Jack two pixels a step; fire jumps (10 points a jump, start_jump);
  up held with fire gives the higher jump (rise speed 6 rather than 5).
  A fresh press of fire in the air stops the rise, or the fall, and Jack
  drops from rest: the fall speed is 0 and fall_delay 6, so he hangs for
  five frames before falling at one pixel a frame; fire held does nothing
  more (jack_controls). When a wall, a platform's side or the screen's edge
  stops a walk, walk_left and walk_right return before fire is read, so
  pushing into a wall Jack can neither jump nor stop a fall.
- Jump heights, worked from jack_rise: rise speed 5 (or 6), less 1 after
  ten frames and then every seven, gives 115 pixels (or 159) over 45 (or
  52) frames, unless a platform or the top of the screen ($40) ends it.
  The fall gains a pixel a frame every seven frames, up to 8. RESTORE starts the program
  again (nmi_restart, through the NMI vector `$0318`).
- The name entry after a game: left and right step the letter through
  A-Z, fire fixes it (end_of_game).

## Graphics

- Seven sprites besides Jack (sprite 0): slots 1-7, their types in
  slot_types (`$3880`). Types: 1 robot, 2 the snail-shaped flier, 3 the
  television, 4 the orb, 5 the spotted ball, 6 the flying saucer, 7 a
  frozen enemy, 8 the P, 9 the E, `$0A` the B, `$0B` the bird, `$0C`
  appearing, `$0D` the E flying to the panel, `$0E` a robot waiting to
  be woken, `$0F` the points a frozen enemy scored.
- Each background is a 2 KB multicolour character set, a 20 x 31
  character picture and its colours, drawn from row 4 down; the rows
  above are filled with one sky character (sky_chars). draw_background
  fills five rows, and the picture's first row covers the fifth. Bombs are 2 x 2 characters from three
  shapes (bomb_shapes, `$ED-$F8`); platforms are characters `$F9-$FF`
  (char_kinds).
- The round caption reads "START!" (frames `$9A-$A2` less `$9E`).
  *live*: seen at the start of each life.

## Mechanics

- 18 rounds (round_index 0-17); after the 18th, next_round goes back to
  round index 3. The background cycles through five (background_index).
- Each round has 24 bombs. Taking the first lights the next in the
  round's light order; a lit bomb scores 200 x the multiplier, an unlit
  one 100 x the multiplier (collect_bomb).
- Every sixth bomb puts up a B (multiplier up by one, 500 points); the
  P comes after its own count of bombs and freezes every enemy for 150
  passes; an E (extra life) can come on round indexes 3, 7, 11 and 15
  after the sixth bomb, with a random number below 10 of 256
  (maybe_offer_extra_life).
- A frozen enemy scores 100 times its slot number, 100 for slot 1 up to
  600 for slot 6 (frozen_scores, indexed by hit_slot), whatever the order;
  the points sprite it leaves shows 100, 200, 300 and up in the order they
  are taken (frozen_taken, points_frame). So the figure shown and the
  points added differ unless the enemies are taken in slot order.
- Robots walk; at the bottom of the screen they turn into the next of the
  round's five morph types (walk_robot, morph_types).
- Before round 10 robots move on every other pass; types 2 and 6 before
  round 11; the bird before round 6 (round_bcd compared in BCD).
- The fire-bomb bonus (fire_bomb_bonus): 20 lit bombs give 20,000, 21
  give 21,000, 22 give 22,000 and 23 give 50,000 on the bonus screen, but
  add_fire_bomb_bonus adds only the first of the bonus's three BCD bytes,
  so 21 and 22 add 20,000. *live*: with lit_taken poked to 21 at the end
  of round 1 and the score at 0, the screen said "21000 POINTS" and
  "GIVING YOU A SCORE OF 020000" (reference/fire-bomb-bonus-21.png).
- Round indexes 14, 16 and 17 take their enemy types and starting places
  for end_power from round_types_table entries that belong to layouts 4,
  1 and 0, while they draw layouts 9, 3 and 2; their bombs and light
  orders are round index 1's, 1's and 2's, so round 18 repeats round 3.
- end_power: faces left frozen (type 7) get their saved type back where
  they stand; every other slot 1-6 (eaten enemies, waiting robots, empty
  slots) takes its type and position from round_types_table. The P
  freezes every slot 1-6 except empty ones and waiting robots ($0E).
- All 18 light orders are single loops through the 24 bombs.

## Data tables

- round_layouts (`$33BF`, 20 entries, 18 used): platform lines of six
  bytes (length, colour, character, step, screen offset), six zero
  bytes, seven slot types, 14 bytes of positions and five morph types.
- bomb_lists (`$38CA`, 21 entries, 18 used): entries of five bytes
  (shape, gap, count, screen offset), ending `$FF`.
- light_orders (`$3DAE`, 19 entries, 18 used): 24 bytes each.
- screen_rows (`$3C68`): 26 records of three bytes (row address on
  `$5000`, the y of a sprite standing on that row).

## Sound

- Six tunes, each with a starter that sets three voices' order lists and
  the tempo: in-game (`$8400`, start_game_tune), power (`$8C4F`: the P,
  the name entry and the fire-bomb bonus), round clear (`$8D59`), one
  nothing starts (`$8F25`), game over (`$8FF5`) and title (`$9119`).
- Patterns: a duration (`$01-$C7`) and a pitch byte per note, commands
  `$C8-$DA`, drums `$F6` with a length, ending 0. The drum commands
  `$F7-$FA` have bare RTS handlers and no pattern uses them.
- Sound effects 1-7 (play_sound_effect): the game asks for 3 (a frozen
  enemy taken, Jack hit), 6 (P or B taken, a name letter fixed, the
  power period ending) and 7 (the E taken); 1, 2, 4 and 5 are not asked
  for by any instruction found.

## The listing's error rate

- Sample seed 1612: 60 of the listing's 753 comments drawn and checked by
  an Opus 5.5 checker (claude-opus-5-5) that wrote none of them. 14 were
  wrong (23 %, 95 % interval 14 % to 35 %): one wrong (frozen_scores was
  read as the nth enemy's score, where the code indexes it by slot) and
  13 wrong in a detail: units (frames for passes of the music player,
  which runs twice a frame), a wait of six seconds called five, label
  names in comments that were never given, a sky row the picture covers,
  the letter's state byte one past its table, colours and conditions on
  sound effect 6. All 14 were corrected, with every other comment that
  said the same (the music timers, the round_types records, the bomb
  gaps, the type-2 frames). An audit of every comment is recommended.

## Live tests

- The load and title, round 1's start and play (reference screenshots).
- The fire-bomb bonus with 21 lit bombs (above).
- Each round's first screen, reached by setting round_index, round_bcd
  and background_index and ending the round before (Maps).
