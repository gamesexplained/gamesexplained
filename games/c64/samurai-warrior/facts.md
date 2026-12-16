# Samurai Warrior — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- Firebird disk, 1988, PAL; the C64 Preservation Project's G64, SHA-1
  `adf909f9a773a867cfb2f70de5a79d7fdc76305d` (`orientation.md`).
- The loader unpacks the game and returns with RTI to `$3C2A`, inside the
  title's wait (`title_menu`), with `$01` = `$35`: the KERNAL and BASIC
  switched out, I/O in. The game's own cold start is `cold_start` at
  `$3800`, reached by the developers' start-up code left at `$0C00`
  (`dev_boot_leftover`), which loads files named PIC., BNK1A, BNK2B,
  BNK3B and BNK4A and jumps to `$3800`. The released loader never runs it.

## Memory layout

| Thing | Where |
|---|---|
| Zero page: pointers, figure state (`$56`-`$6E` by figure 0-3), camera `$A4`-`$A5`, scroll `$B4`-`$BD`, karma `$C9`-`$CB` (BCD), ryo `$F1` | `$02`-`$FF` |
| Sprite buffers for the four figures (10 buffer columns of 5 blocks) | `$0200`-`$0BFF` |
| Portrait's sprite buffers (over the developers' start-up code) | `$0C00`-`$0D7F` |
| Frames: nine piece tables of `$CF` entries | `$0F00`-`$163F` |
| Title logo and menu text, menu words | `$1640`-`$16FF` |
| Area 15's record and lists | `$1700`-`$17FF` |
| Piece addresses, two sets (low `$1800`/`$1900`, high `$1A00`/`$1B00`) | `$1800`-`$1BFF` |
| Tile addresses of the tile set in use | `$1C00`-`$1CFF` |
| Multicolour mirror table | `$1D00`-`$1DFF` |
| Multiplexer timer counts by sprite Y | `$1E00`-`$1FFF` |
| Panel font and the logo's characters | `$2000`-`$23FF` |
| Panel screen, message colour copy `$2590`, figure variables `$26C0`-`$2756` | `$2400`-`$27FF` |
| Two playfield screens (swapped as the screen scrolls) | `$2800`, `$2C00` |
| Character set in use: 0-191 swapped per tile set, 192-255 shared | `$3000`-`$37FF` |
| Code: start-up to messages | `$3800`-`$6171` |
| Words and the 42 messages | `$6172`-`$6677` |
| Character animation, tile set swap | `$6678`-`$674D` |
| Figure scripts with action, frame and control tables; figure type tables at `$550B`-`$5722` | `$674E`-`$78E4` |
| Areas: records, layers, objects, spawns, ground and colour tables | `$78E5`-`$84CF` |
| Packed sprite pieces: first set `$84D0`-`$B430`, second `$B431`-`$CFF2` | `$84D0`-`$CFFF` |
| Hidden tile set (characters, tile addresses, tiles) under the I/O area | `$D000`-`$DFFF` |
| Music driver; order lists, patterns, 28 instruments | `$E000`-`$EFFF` |
| Tiles of the tile set in use | `$F000`-`$FF6A` |
| Demo's recorded controls | `$FF70`-`$FFD6` |

## Timing

- The main loop (`main_loop`, `$3869`) waits for the raster interrupt at
  line `$FC` (`frame_top_irq`) to count a frame in `$16`, then runs one
  pass per frame counted, with 9 or more counted as 6. A pass steps the
  four figures (`figure_step`), then the message timer and the character
  animation.
- A pose's wait is 9, 3, 6 or 7 passes (`step_waits`, `$4CB8`).
- Raster chain in play: `$FC` `frame_top_irq`, `$112` (line 274: `frame_top_irq`
  sets `$D011` bit 7, the compare's ninth bit) `timers_start_irq`, which waits
  for line `$113` and clears the bit, `$28` the portrait, `$E8`-variable line (`$41` plus 8 per message row,
  `message_lines` `$610B`) the playfield's start, `$7A` `shadows_copy_irq`,
  `$E4` `sprites_hide_irq`, `$EA` `panel_end_irq`.
- The sprite multiplexer moves each figure's sprite pair down in bands of
  21 lines with CIA timers: CIA 1's timers A and B for pairs 0 and 1 (IRQ),
  CIA 2's for pairs 2 and 3 (NMI); half a band is `$028C` cycles on CIA 1
  and `$0296` on CIA 2 (`timer_periods`, `$444F`).
- `cmd_face` (`$4D97`) waits for raster line `$B3` in the main program
  when a figure turns round.
- The title waits 200 × 3 frames, about 12 seconds, before the demo
  (`title_menu`, counter `$DD`).

## Controls

- Port 2's stick always; port 1's stick or five keys, chosen with F3 on
  the title (`controls_read`, `$3A17`; keys `key_columns`/`key_rows`/`key_bits`).
- Usagi's scripts see the controls with left and right swapped when he
  faces left (`usagi_input`, `$5195`), so their tables read "back" and
  "forward". Two control tables: peaceful `$6A67` and fighting `$6AA7`.
- F1 toggles PRACTICE and GAME, F3 JOYSTICK and KEYBOARD, F7 or fire
  starts; in play F1 restarts and F7 pauses (`keys_check`, `$38DC`).
- `keyscan` (`$3A73`) is meant to skip the shift and control keys: its
  three tests are chained so only left SHIFT (column 1, row 7) is
  skipped; CTRL (column 7, row 2) and right SHIFT (column 6, row 4) are
  returned as keys. `name_keys` gives both `$FF`, so they type nothing in
  a name; held, they hide any key the scan would have reached after them.

## Graphics

- A frame is a 3 × 3 grid of pieces, each one sprite block (24 × 21
  multicolour pixels), from the nine `frame_*` tables. Frames `$00`-`$CE`;
  a figure whose type uses the second set (`type_piece_set`, `$56EF`, held
  in `$2738`) reads frame + `$7E` and the second set's piece addresses.
- Pieces are run-length packed: a byte below `$80` copies that many
  bytes, `$80` + n repeats the next byte n times, 63 bytes a piece
  (`piece_unpack`, `$4715`). Mirrored frames go through `pair_mirror`
  (`$1D00`) and `mirror_index` (`$48D6`).
- Each figure uses one sprite pair (`figure_pair`, `$4CB0`: 0, 2, 3, 1).
  Blocks 1 and 3 of each buffer column join the pieces above and below
  (`half_copy`), because the multiplexer moves the pointer on half way
  through a band. A frame wider than two sprites borrows figure 3's pair
  (`wide_test`).
- `piece_place` (`$464F`) writes the flip cache only when the piece number
  matches, so after a piece is unpacked mirrored into a block the flip
  cache can still say unmirrored. Not seen on screen: open.
- The scenery is seven layers of tiles plus objects, built one column at a
  time (`column_build`, `$5976`) into the hidden screen, which is copied
  shifted one column (`screen_prepare`) and shown when the fine scroll
  passes a column (`scroll_flip`). Colour RAM is shifted in place
  (`colours_scroll`).
- Two tile sets are in memory: the one in use at `$3000`/`$1C00`/`$F000`
  and the other under the I/O area at `$D000`/`$D600`/`$D700`;
  `tileset_load` (`$66FA`) swaps them. Tile set 0: areas 0-5, 9, 10, 15;
  tile set 1: areas 6-8, 11-14, 16, 17.

## Mechanics

- Figure scripts: a pose byte (below `$50`; bit 7 means a speed byte
  follows), a byte of wait (bits 6-7) and height change (bits 0-5, bit 5
  down); commands `$50`-`$7D` through `command_low`/`command_high`
  (`$5139`/`$5167`); `$66` removes the figure (`figure_step`, `$4916`).
- Events: a stroke sets bit 3 of the target's flags and its action
  (`cmd_strike`); a call sets bit 2 (`cmd_call_near`, `cmd_call_close`).
  A figure takes an event only when its listening mask (`$6E`) has the
  bit; an action of 8 or more reaches only Usagi. Usagi's action table
  (`$6A43`) has 18 entries; the ground gives him events 8 to `$10`
  (`ground_event`), and `cmd_karma_down` gives him event `$0F` when his
  karma reaches zero.
- Strokes: a figure other than Usagi strikes only at Usagi; Usagi strikes
  at figures 1-3 in turn (`cmd_strike`, `strike_test`). Usagi's distance
  bands from a figure, measured from where his speed takes him
  (`distance_band`, `$5206`): 0 for 25-44 pixels, 1 under 52, 2 under 122,
  3 further.
- Karma carried into the next game (`karma_rebirth`, `$3CC7`): the karma
  left from the last game picks the start. *Live* (`work/scripts/rebirth.py`,
  15 December 2026): under 50 starts area 1 with 2 karma; 50-99 area 2
  with 25; 100-129 area 6 with 50; 130-189 area 15 with 70; 190 or more
  area 14 with 95. Finishing the game ($AC = `$FF`) or the demo clears it
  (`game_over`).
- High scores (`hiscore_table`, `$3D05`) start with five Zen masters:
  JOSHU 200, MUMON 150, NANSEN 100, HYAKUJO 50, UMMON 25.
- Ryo prints as one digit, or 1 and a digit from 10 up (`ryo_print`), so
  20 or more would print wrongly.

## Data tables

- Areas (`area_low`/`area_high`, `$78E5`/`$78F7`): 18 records of 28 bytes.
  Next areas (and the second exit): 1→5/2, 2→6/3, 3→4, 4→6, 5→6, 6→15/7,
  7→8, 8→15/7, 9→14, 10→14, 11→16/12, 12→13, 13→16/12, 14→11, 15→10/9,
  16→16/17, 17 ends the game. Area 0 is the practice ground.
- Stages (`$55`): 0 for areas 0-5, 1 for 6-13 and 15, 2 for 14, 3 for 16-17.
- Figure types: 44, with tables at `$550B`-`$5722` (`fig_spawn`).
- Messages: 42, made of 160 words with alternatives picked at random
  (`message_show`, `word_next`); text is ASCII less `$2F`. A message
  takes up to 5 rows, and the panel ends lower and the message stays
  longer for each row it takes (`message_lines`, `message_times`).

## Sound

- A three-voice driver at `$E000`, run once a frame from the raster chain
  (`music_tick`). Tunes and sounds are asked for in `$FF` (`tune_start`):
  tunes below 7 only when not already playing. Each tune or sound is a set
  of tracks with priorities; a track takes the voice playing the lowest
  priority (`voice_pick`).
- Each instrument has a modulator (triangle, square, ramp up or down) for
  pulse width, vibrato and filter; voice 3's oscillator and envelope
  (`$D41B`, `$D41C`) are read as two more modulators (`modulators_step`).

## The listing's error rate

A sample of 80 of the listing's 844 comments, drawn with seed 1988, was
checked one by one against the code by a fresh agent on `claude-opus-5-5`
that had written none of them: 60 from the 548 written by hand and 20
from the 296 that scripts wrote for the figures' scripts, frame tables,
areas and packed sprite pieces. It found 21 wrong, 26 % (the 95 %
interval runs from 18 % to 37 %), well over the mark of 2 in 60.

- 11 of the 20 generated comments were wrong, from three faults in the
  scripts that wrote them: a script shared by several figure types named
  only some of them; pose steps were counted ahead of the commands they
  follow; and the packed sprite pieces carried two sets of comments cut at
  different places, left over from an earlier pass. The scripts were fixed,
  the old piece comments removed and every generated comment written again,
  not only the 11.
- 10 of the 60 written comments were wrong in a detail: the title logo
  takes in YOJIMBO as well as USAGI; which block above or below a join
  `$4823` and `$482D` hold, and which routine writes them; the portrait's
  entries in the join table (`$484A`); the mirror flags at `$48B8`, which
  can be stale; the flag `$5414` tests, which holds the exit only; the
  voices of tune 6 (`tune_voices`); and three comments that named a
  routine by a name the listing does not use. A search for every such
  name then fixed 13 more, and `type_piece_set` (`$56EF`), first read as
  each type's sprite priority, turned out to choose its set of sprite
  pieces.

All 21 were corrected. A rate this high means more wrong comments are
left than the sample found: an audit of the whole listing on a proven
model is recommended before the listing is trusted in detail.

## Live tests

- Boot to the title and play from the G64 with autostart (`orientation.md`).
- Each of the 18 areas entered by setting `$AC` and `$AE` and walked
  right (`work/scripts/areas.py`), screenshots in `reference/`.
- Karma carried into the next game, five bands (`work/scripts/rebirth.py`):
  see Mechanics.
