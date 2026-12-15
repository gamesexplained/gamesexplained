# Jack the Nipper II: In Coconut Capers — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- One load from cassette: a KERNAL file `JACK II` (`$0801`-`$0990`, a
  `SYS2064` line and the loader's first stage), then the game in the
  loader's own turbo format. The loader jumps to `$8010` (*live*,
  `orientation.md`).
- `$8000`-`$8008` is a cartridge header, `CBM80` at `$8004`, with both
  vectors at `reset_trap` (`$8091`), which blanks the screen and flashes
  the border for ever. `set_vectors_and_video` (`$80A8`) puts NMI at
  `$8090` (an `RTI`: RESTORE does nothing), reset at `$8091` and IRQ at
  `irq_entry` (`$80A0`) into `$FFFA`-`$FFFF`.
- `$01` is `$15` in play: RAM under the BASIC and KERNAL ROMs, the chips
  at `$D000`-`$DFFF`. The music driver and its data run from
  `$E000`-`$F1FF`, under the KERNAL.
- Credits on the title screen (*live*, `reference/live-title.png`):
  programming Andrew Green, graphics Terry Lloyd, game concept Greg
  Holmes, music Ben Daglish, assistance Rob and Chris; Gremlin
  Graphics, 1987.

## Memory layout

| Thing | Where |
|---|---|
| Boot line and loader's first stage | `$0801`-`$0990` (overwritten by the buffer) |
| Variables and tables in RAM | `$02A7`-`$063F` (`clear_game_variables`, `$8AD8`, clears `$02A7`-`$02FF` and `$0340`-`$063F`) |
| Objects' table, live copy | `$0500`-`$05EF`, 40 records of six bytes, from `object_records_start` (`$F880`) |
| Checkpoint copy | `$03E1`-`$05EF` and `$05F0`-`$06DF` (`save_checkpoint`, `$BCFC`) |
| Character buffer | `$0880`-`$0EFF`: 32 rows of 52 characters, decoded from the map |
| Tile set | `$0F00`-`$1EFF`: 256 tiles of 16 characters (four rows of four) |
| World map | `$1F00`-`$3F7F`: 40 rows of 208 tiles |
| Rope pictures | `$4000`-`$43FF` |
| Screen | `$4400`-`$47E7`, sprite pointers `$47F8`-`$47FF` |
| Playfield character set | `$4800`-`$4FFF` |
| Panel character set | `$5000`-`$537F` |
| Sprites | `$5380`-`$7FFF`, pictures `$4E`-`$FF` |
| Game code | `$8000`-`$CFFF` |
| Music driver | `$E000`-`$E833` (`start_tune` `$E000`, `music_play` `$E003`, `tune_playing` `$E006`) |
| Music data | `$E834`-`$F1F3`: note table, instruments, sequences, tune table, order lists, 60 patterns |
| Title logo sprites | `$F200`-`$F43F`, swapped with the sprites at the same pictures for the credits (`swap_title_sprites`, `$8DD9`) |
| Game tables | `$F44E`-`$FD5F` (ropes, credits frame, passage colours, throw arc, cart paths, object records, Jack's animation tables) |
| Panel | `$FD80`-`$FE1F` characters, `$FE20`-`$FEBF` colours (`draw_panel_once`, `$8B17`) |

## Timing

- PAL, 50 frames a second. Four raster interrupts a frame through
  `$0314`, from `raster_bands` (`$810B`): `sprites_band` (`$8302`) at
  line `$30`, `game_frame_band` (`$814C`) at `$CC`, `panel_band` (`$823A`)
  at `$D6`, `border_band` (`$8259`) at `$F6`.
- The whole game's frame runs inside `game_frame_band`, with interrupts
  on again (`CLI`) so the next bands interrupt it: scroll, creatures,
  touches, deaths, Jack, then `music_play`. The main loop (`main_loop`,
  `$8B9F`) only decodes the map, saves checkpoints and draws the panel.
- When the map decoder has not filled the buffer in time
  (`buffer_not_ready`, `$876A`), the frame's game step is skipped; the
  music still plays.
- `random_tick` (`$CFC9`) adds CIA 1's two timers and the carry of the
  interrupted program to a running sum at `$08`, once a frame: the
  random byte depends on where the main program was when the interrupt
  came.

## Controls

Read by `jack_standing` (`$8FBA`) and the other states from `$DC00`
(joystick port 2), and by `main_loop` from the keyboard.

- Left and right walk. From standing, any input but the way he faces is
  taken four frames late (`$02CA`).
- Up jumps straight up, up-left and up-right jump that way
  (`start_jump`, `$908B`). At a liana, up and down climb (`$92C4`).
- Down ducks; ducking on an object picks it up (`pick_up`, `$CD4C`).
- Fire uses the weapon pocket; fire while ducking uses the naughty
  pocket (`use_item`, `$C7CE`).
- Falling, a fresh press of fire between the fall's frames 30 and 49
  opens the nappy as a parachute (`jack_falling`, `$971C`); up is not
  needed.
- The Commodore key pauses; fire goes on, RUN/STOP while paused ends the
  game (`main_loop`, column 7 of `$DC01`). No other key is read: CTRL
  does nothing.
- Fire on the credits screen starts a game (`credits_screen`, `$8DA4`).

## Graphics

- Video bank 1 (`$4000`-`$7FFF`). The playfield is 20 character rows in
  multicolour text with the set at `$4800`; `game_frame_band` switches to
  the panel's set at `$5000` for the bottom rows.
- The world scrolls in every direction a half pixel at a time:
  `scroll_view` (`$83B6`) moves the view, `redraw_if_moved` copies the
  buffer to the screen each time the view crosses a character, and
  `decode_map_to_buffer` (`$896C`) decodes an 8 by 13 tile window into
  the buffer each time it crosses a tile.
- Jack is sprite 0 and never moves on the screen: the world moves under
  him. Sprite 1 is what he throws or shoots; sprites 2-7 are six
  creature slots (`$0340` type, `$0346` part, `$034C`/`$0352` map
  address).
- `animate_charset` (`$B962`) animates five groups of three playfield
  characters (`$94`-`$A2`: water, mud, deadly floors) by copying
  pictures into the set.
- Text (the credits at `credits_text`, `$8EE5`, and "SORRY WIMP BUT ITS
  GAME OVER" at `$C37D`) is stored as ASCII capitals and printed by
  `print_text` (`$8EAD`) in the panel's set, each code less `$20`, a
  space left as `$20`; `$F0` and a column start a new row, `$FF` ends
  it. Two codes print other than as ASCII: `$5C` is the © and `$60`-`$69`
  the digits 0-9, the panel's characters `$40`-`$49` that `draw_score`
  and `draw_lives` use too (the credits end "© GREMLIN GRAPHICS 1987",
  *live*, `reference/live-title.png`).
- Dark passages (`dark_passage`, `$B78A`): a passage character
  (`$FA`-`$FF`) behind Jack fades the area's colours in four steps,
  jumps the view 32 steps and fades the new colours in.

## Mechanics

- **Lives**: 9 at the start (`$0499`). `lose_life` (`$C79C`) ends the
  game only when the count is already 0, so a game takes ten deaths.
  `draw_lives` (`$CFBB`) draws a single digit and skips values of 10 or
  more.
- **Tricks**: ten, counted at `$046E`. Each one (`trick_done`, `$CF7B`)
  gives 10,000 points, a life, its sound and a bar of the Naughtyometer
  (`draw_naughtyometer`, `$CF9D`, ten characters at `$477E`).
- **Score**: seven digits at `$0466` (`add_score`, `$CF58`). Tricks add
  at the hundreds, a creature's points (`creature_points`, `$AF30`) at
  the tens, so the last digit is always 0.
- **Winning**: touching the way-out creature (type 24) with ten tricks
  done sets `$04B9`; `game_won_check` (`$C2CB`) warps the view 200 steps
  right, shows Jack walking out and plays tune 4 three times, then a new
  game starts. With fewer than ten tricks the same creature kills him.
- **Deaths** (`dying`, `$C3AC`, by type): 1 fell too far (50 frames of
  fall, `jack_falling`), 2 a deadly floor, 3 a deadly ceiling, 4 mud,
  5 water, 6 the mine cart overturned, 7 a creature. Death 2 ends
  without calling `lose_life`: it costs no life. After a death Jack goes
  back to the last checkpoint (`checkpoint_if_safe`, `$BC89`). Every
  death but a burn also sets `flash_timer` (`$04B7`) to 150: he flashes
  for 150 frames, and no creature can kill him in that time.
- **Protection**: the flash, a dark passage and the shield (object 8 in
  the weapon pocket) keep every creature but the way out from killing
  him (`creature_touch`, `$C039`).
- **Creatures**: 26 types, from map tiles `$E0`-`$FF` (type =
  `(tile AND $1F) XOR $1F` + 1), spawned by `spawn_creatures` (`$9C06`)
  as the view nears them. Types 5-19 are deadly to touch (13 only while
  its picture is `$4E`), 22 and 23 always, 20 once awake (`$04A2` = 2).
- **Objects**: 40 on the map (`object_records_start`, `$F880`): two mine
  carts, six extra lives, and 32 objects of 12 kinds for the two pockets.
  Picking one up swaps it with what the pocket held (`pick_up`): a
  naughty object is left on the ground in its place; a weapon's record
  gets the empty picture `$70` (`$CE05`), so the old weapon is lost.
  Weapons 7, 10 and the shield 8 have 16 uses.
- **Mine carts**: objects 1 and 2 carry Jack along fixed paths
  (`ride_path`, `$C0F7`; 42 steps each at `$F72E` and `$F7D7`). Natives'
  carts knock him; the fourth knock overturns him (`knock`, `$BFDD`).

## Data tables

- `world_map` (`$1F00`): 40 rows of 208 tile numbers. The view reaches
  map row 32 at most (the limit `$083C`), so `$3F80`-`$3FFF` is never
  read. 239 of the 256 tiles are placed somewhere; `$5F`, `$87`, `$9F`,
  `$A4`, `$A9`, `$BF`, `$D4`, `$D9` and `$DD` never are, and `$DE`-`$E5`
  are empty.
- `object_records_start` (`$F880`): six bytes an object: map address,
  number, pocket (0 naughty, 1 weapon, 2 used at once), picture,
  colour.
- `throw_arc` (`$F69E`): four bytes a step of a thrown object's flight.
- `creature_points` (`$AF30`): points in tens for types 0-20.

## Sound

- Ben Daglish's driver, at `$E000`. `start_tune` takes a tune number;
  `music_play` runs once a frame from `game_frame_band`.
- 26 tunes in `tune_table` (`$E94C`), six bytes each (three order-list
  addresses). Tune 0 is the in-game music, restarted whenever nothing
  plays; tune 1 the credits screen's; tune 4 the way out's; tune 12
  (`$0C`) the game over. The rest are sound effects. Tunes 15-25 give
  voice 3 tune 0's first order list (`$E9E8`).
- 60 patterns (`patterns_1`, `patterns_2`); pattern 11 is never named
  by any order list. 17 instruments of nine bytes.
- The main program asks for a sound with a priority (`$04BC`); a lower
  priority than the sound playing is dropped (`main_loop`), and
  the table at `$8D8C` turns the priority into a tune number.
- A pick-up asks for its object's number plus 7. Tune 8, the mouse's,
  plays F♯ E D twice and then A G G F♯ twice on voice 2: the opening of
  "Three Blind Mice". Tune 9, the pineapple's, plays A F♯ D D D,
  D D D D C♯ D E, then G E C♯ C♯ C♯, C♯ C♯ C♯ C♯ B C♯ D on voice 1:
  "Agadoo" ("push pineapple, shake the tree"). The notes are read from the driver's
  frequency writes on the site's 6502 (`sound_effect_tunes`, `$8D8C`).
- `test_music.js`: the page's player against `start_tune` and
  `music_play` on the listing's memory, all 26 tunes, 9,009 frames, the
  same SID writes in the same order on every frame.

## The listing's error rate

Sample `sample-1215`, seed 1215, drawn from the listing's 832 comments:
60 of the 725 written by hand and five from each of the two families of
comments on self-modified operands (56 and 51 comments). The checker ran
on claude-opus-5-5. 14 of the 70 were wrong, all among the written ones:
20 % (95 % interval 12 % to 31 %), and 20 % weighted by the strata's
sizes; the checker may have missed some. What was wrong: a position
inside a character taken for one inside a tile (the same belief was in
19 comments, all corrected), a cart's ride given to the wrong cart, a
list of Jack's states, a routine taken for a fold of a distance
(`ninth_bit_flag`, `$B3CE`), rows and conditions of the deadly ceiling,
the second sprite of a native's cart (his spear), and things left out
(a checkpoint saved, a second source of the animated characters). All
14 were corrected, with every other comment holding the same belief.
The checker also found about 2,700 instructions shown as bytes: code
reached only through handler tables and self-modified calls. It is
typed as code now.

## Live tests

- The boot, the credits screen and the start of play, in VICE
  (`orientation.md`, `reference/live-title.png`,
  `reference/live-play-start.png`, fire pressed on line 106).
- 9 lives in the panel at the start of play (*live*,
  `reference/live-play-start.png`).
- A frame of play a second after Jack lands (fire pressed on line 106,
  32 frames on), recorded in VICE (`work/frame-play.json`) and drawn by
  `C64.drawFrame` on How it works, matches VICE's own screenshot in all
  104,448 pixels (`kit/c64/frame.py compare`).
- The areas' colours: the Map tab's rule (`test_map.js`: six areas of
  at least 500 characters, each touching passage characters of one
  number) gave the colours VICE showed in 55 saved states, every one.
- Burning on a deadly floor costs no life, on the game's own code
  (`port/test/lib.js` boot with `kit/c64/machine.js`): fire on the
  credits, then right held from frame 200 to 320 of play; death 2 at
  frame 269 of play, over at frame 356, lives still 9 and
  `flash_timer` 0. The port gives the same at frames 268 and 355.
- C64-Wiki's invulnerability POKE (`$C04F`-`$C051` = `$4C $57 $C0`), on
  the game's own code with 6,000 frames of scripted play (seed 3):
  without it, 15 deaths (14 of type 2, one of type 7) and 8 lives left;
  with it, `flash_timer` stays at 150 from the first death that sets it
  to the end, and `$4CB7` goes from `$AA` to `$A4`.
  The POKEs also leave an undocumented `SRE $C0,X` at `$C050`, run on
  every frame `flash_timer` is not 0: X is 6 there on all 4,236 runs in
  that play, so it halves zero-page `$C6` (the KERNAL's keyboard-buffer
  count, which the game's code never reads or writes) and changes A, which
  the `LDA #$0A` after it loads again. It does no harm.
- Jack drawn in stripes (Discoveries, `#stripes`): `clear_game_variables`
  (`$8AD8`) zeroes `map_pointer` (`$02A9`) and `start_position`
  (`$8B50`) sets it to `$20A8` after `hide_all_sprites`. When the frame's
  interrupt runs `spawn_creatures` in that gap, it scans from `$00D0`;
  `$FF` bytes at `$01A2`-`$01A5` and `$01AA`-`$01AD` (left in the stack
  page at the hand-over) read as creature tiles of type 1. Three are
  placed, two slots each; the work overruns, the interrupt nests (stack
  pointer `$E6` → `$D5` → `$C4`), and the outer `spawn_into_slots`, whose
  free-slot search has no bound (`$9D2D`-`$9D35`), runs to x = 24 and 25.
  `f_9F2D,24` and `,25` are `$01`, and `$9DED` clears bit 0 of `$D01C`:
  Jack (sprite 0) is drawn hi-res. Only `b_8320` (`$832D`, the credits
  and game over) sets the bit again; `restore_checkpoint` copies it back
  from `checkpoint_multicolour` (`$8CD1`).
  - On the game's own code (`port/test/lib.js`), fire pressed at every
    third raster line of one frame (104 starts): 15 went wrong, those
    pressed from line 279 to line 9. Jack stayed hi-res through 8,000
    frames of scripted play, a death included.
  - In VICE (`entry.vsf`, 250 frames, then `vice_execution_step` to the
    press): lines 287, 311, 2, 4 and 7 went wrong; 14, 77, 106, 132,
    158, 189, 205, 224, 236, 246, 258, 268 and 277 did not.
    `vice_frame_advance` stops on line 311, so every whole-frame press in
    VICE goes wrong (`reference/live-play-start-wrong-mode.png`).
  - The Play tab, started with fire at ten moments from frame 20 to
    frame 200 and three seeds each: Jack multicolour every time.
