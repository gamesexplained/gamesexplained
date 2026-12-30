# World Games — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

This file holds what is true across the parts. Each part's own facts
are in `parts/<id>/facts.md`, and every address here names its part.

## Build

- Epyx's release of 1986, programmed by K-Byte, on a disk of two sides,
  from the C64 Preservation Project's PAL G64 images (`orientation.md`
  has the files and their MD5s). Side 1 holds the boot, the shell, its
  unpacker and the world records, the title, the menu, the travelogue
  and four events; side 2 holds the menu, the unpacker and the
  travelogue again, and the other four events.
- Every part but the shell is one file, packed with a byte-pair scheme
  and unpacked in place at `$1000` by the shell's unpacker at `$D000`
  (shell, `$D000`). Slalom has a second file, `J`, not packed, which the
  shell copies to `$E000` (shell, `$0A03`).
- Side 2's travelogue differs from side 1's only in its first two
  bytes; its menu and unpacker are the same as side 1's.
- The parts were written separately: each event has its own variables,
  its own interrupts and its own copy of the music driver, and the
  parts keep their text in four ways (Data tables, below).

## Memory layout

| Thing | Where |
|---|---|
| the boot, over BASIC's main-loop vector | `$02A7`-`$0303` (shell) |
| eight players' records of 32 bytes, the shell's variables in their spare bytes | `$0800`-`$08FF` (shell, `shared_vars`) |
| the shell: jump table, loader, disk prompt, reset | `$0900`-`$0D30` (shell) |
| the world records, 20 bytes an event | `$0E00`-`$0EFF` (shell, `records`) |
| the unpacker as loaded | `$0F00`-`$0FFF` (shell) |
| the part in memory, unpacked | from `$1000`, to its own end (each part's `facts.md`) |
| the unpacker, run with all RAM in view, and its three buffers | `$D000`-`$D0FF`, `$D400`-`$DFFF` (shell) |

A player's record: the name as typed at `+$00`, the event's result as
text at `+$10`-`+$15`, and its score at `+$16`-`+$18`, which the menu's
awards compare as a number (shell; menu, `$157C`). Each event writes its
own result there.

## Timing

- Every part runs from raster interrupts and does its frame's work in
  them; five parts (title, menu, travelogue, barrel jumping, bull
  riding) keep the KERNAL and its vector at `$0314`, the others switch
  it out (`$01` = `$35`) and use the hardware's at `$FFFE`
  (`orientation.md`, "Steady state").
- The events' clocks count frames and do not agree with each other.
  Slalom adds 2 hundredths a frame, right on a PAL machine (slalom,
  `sl_timer`, `$F181`). Log rolling shows a second every 65 or 66 frames, 1.3
  seconds on PAL (log rolling, `lr_clock`, `$3323`). Bull riding's clock
  counts 2 hundredths in 3 frames, so its "8 seconds" is 1200 frames,
  24 seconds on PAL (bull riding, `br_clock`, `$1C9F`).
- The menu's anthem player steps twice a frame (menu, `anthem_step`,
  `$1EA2`).

## Controls

- The menu takes the joystick and fire, or each option's number on the
  keyboard; names are typed (menu).
- RUN/STOP with RESTORE abandons the games from any part and goes back
  to the menu (shell, `nmi`, `$091A`); RUN/STOP alone never breaks a
  load (shell, `never_stop`, `$0B51`).
- Each event learns each player's joystick for itself: the first port
  with anything pressed on the player's first attempt (weightlifting
  `$1779`, barrel jumping `$2334`, cliff diving `$154C`, slalom `$F2DD`,
  bull riding `$1DF6`, caber toss `$195C`), or the port whose button was
  pressed at "PRESS YOUR BUTTON" (log rolling, sumo). With one joystick
  set on the menu (`joysticks`, `$087D`), log rolling and sumo pair each
  player with the computer.
- Bull riding's sixth bull, in practice, is moved by the other
  joystick (bull riding, `br_joystick_bull`, `$22E3`).

## Graphics

| Part | Screen |
|---|---|
| title | multicolour bitmap, a turning globe drawn into it, two sets of credits in turn |
| menu | characters: flags built from a character set, sprites for the frame round the chosen flag |
| travelogue | bitmap above, text below line 114, the title's globe |
| weightlifting | multicolour bitmap, the text rows drawn into it in hires |
| barrel jumping | characters in three bands scrolling at different speeds |
| cliff diving | characters, a cliff 102 rows tall scrolled a row at a time, colours by 5760 bytes of code written at the start |
| slalom | characters, a course of 176 rows of 65 columns, its top row hidden by an invalid mode |
| log rolling | characters, up to 15 sprites in raster bands |
| bull riding | characters on two screens in turn, the sprites turned round as they are copied |
| caber toss | characters on two screens in turn, half the shapes swapped with a second set |
| sumo | multicolour bitmap, sixteen sprites by a multiplexer, one wrestler's turned round as they are copied |

Two events draw their figures facing one way and turn them round as
they copy each shape: bull riding through tables at `$C100` and `$C200`
(`br_copy_shapes`, `$288B`), sumo through one at `$CC00`
(`su_copy_mirrored`, `$119B`).

Every pose of the eight events, 940 in all, is drawn on the Graphics
tab by each event's own placing routine on the kit's 6502 over its
listing (traced, 3 November 2026):

| Event | Poses | Placed by | Shapes changed during play |
|---|---|---|---|
| weightlifting | 97, eight sprites each | `wl_pose_shapes` `$1E3A`, `wl_pose_place` `$1E8B` | each pose's eight copied to `$4000` |
| barrel jumping | 120 | `bj_draw_skater` `$2394` | none |
| cliff diving | 175 | `cd_draw_diver` `$21C8` | one of three sets copied to `$7000` by `cd_sprite_set` `$10B3` |
| slalom | 67 | `sl_draw_frame` `$8EC6` | the falls' swapped in by `sl_swap_shapes` `$C25E` |
| log rolling | 220 in three sets of 20, 100 and 100 | `lr_build_sprites` `$2445` | a set unpacked by `lr_unpack_set` `$2992` |
| caber toss | 119 | `ct_draw_thrower` `$12F6` | a second set swapped in by `ct_swap_shapes` `$1EB2` |
| bull riding | 52 | `br_draw_bull` `$1E16` | eight copied to `$5400`, mirrored facing right |
| sumo | 90 | `su_pose_right` `$1DB6` | eight copied to `$6C00`-`$6FFF`, the left wrestler's mirrored |

- In weightlifting, barrel jumping, cliff diving, slalom, the caber
  toss and bull riding each sprite's colour, multicolour, double width
  and double height are bits 0-3, 7, 6 and 5 of its shape's 64th
  byte: of the 3,135 sprites in their poses all match but the 24 of
  the three barrel-jumping poses below (bull riding's read from the
  shape before it is copied). Log rolling's 1,029 match too. Sumo's do not: every
  sprite is multicolour, in the wrestler's colour.
- Cliff diving's sets: set 0 holds the dive's shapes (poses 79 to 112),
  set 1 the water's, in place from the entry (the end's poses 113 to
  130 and touching the bottom, 133 to 150), set 2 the pelican's extra
  turns (151 on). Drawn with any other set in place, those poses are
  blank or broken.
- Barrel jumping's poses 66, 87 and 110 point their sprites at `$4000`,
  the character set, with 64th bytes that are not a sprite's; no list
  in the event shows them.
- Weightlifting's poses always have eight sprites; a pose that needs
  fewer points the rest at blank shapes such as `$BE80`.

## Mechanics

- The same hidden test in two events: with the first two players named
  AUTHOR and OFTHEGAME, in either order, barrel jumping shows "WRITTEN
  BY / MATT,JOE, & DOUG" (barrel jumping, `$286A`) and bull riding
  "WRITTEN BY / CHRIS PESTERLING" (bull riding, `br_hidden_check`,
  `$2ED7`) instead of the event. Each then sets `practice` (`$081D`) to
  `$FF` and goes back to the shell. *Live*, both.
- Random numbers come from several places. The shell leaves the SID's
  voice 3 running as noise (shell, `sid_start`, `$0D18`), and
  weightlifting keeps 256 readings of its oscillator at `$0400`
  (`wl_random`, `$197D`). The menu has a generator in the last three
  bytes of the eighth player's record (menu, `random`, `$1AD9`): sumo takes its
  seed from it and log rolling its frame counter. Bull riding, cliff
  diving, log rolling and sumo each add their frame counter to a state
  and shift it with feedback (`br_random`, `$2351`; `cd_random`,
  `$2B20`; `lr_random`, `$2ED8`; `su_random`, `$2B96`). Caber toss's
  inches take a bit from the floating upper half of a colour RAM read
  (caber toss, `ct_show_result`, `$2170`).
- Medals are worth 5, 3 and 1 points; equal results share a place
  (menu, `$157C`). A new world record is saved to the disk after any
  event, practice included (menu; shell, `save_records`, `$0A51`).

## Data tables

Text is kept in four ways:

- screen codes, in the menu and most of the events;
- screen codes with `$C0` added, in slalom, whose letters are the top
  of its character set (`sl_str_time`, `$8264`);
- ASCII, capitals and small letters, turned into screen codes as the
  travelogue prints its pages (travelogue, `text_codes`, `$15A3`);
- ASCII with bit 7 set on each text's last character, drawn into the
  bitmap from a font at `$3800`, in weightlifting (`wl_texts`, `$165C`;
  `wl_print`, `$1D35`).

The title has no text at all: every word is part of its bitmap. The
world records' names are PETSCII (shell, `records`).

## Sound

- One music driver serves the title and every event, each with its own
  copy at its own address: a byte below `$C0` is a note, `$60` a rest,
  the length after it, `$C0`-`$E0` commands, `$FF` the end of a voice
  (title, `play_music`, `$18B7`). Sumo's copy keeps its variables at
  `$B0`-`$EF` and has a jump table of three entries (sumo, `$3300`).
- The copies' top octaves are the same nine times, `$861E` for C to
  `$FD2E` for B (title `$1CB8`, weightlifting `$2CDE`, barrel jumping
  `$A483`, cliff diving `$C578`, slalom `$FA5C`, log rolling `$3EC9`,
  bull riding `$286A`, caber toss `$2894`, sumo `$378F`). `$861E` is
  2093 Hz, the top C, at an NTSC machine's 1.0227 MHz: on a PAL
  machine every note is about 65 cents flat.
- The menu plays the anthems with a player of its own, rows of three
  notes and a length (menu, `anthem_step`, `$1EA2`).

## The listing's error rate

- Sample, seed 20261030: 80 of the 4,243 line comments of all twelve
  parts, in two strata: 60 of the 3,797 written by hand and 20 of the
  446 a script wrote from templates (`work/reports/sample-1/draw.py`).
  The checker, a fresh agent on claude-opus-5-5, found 8 wrong, one of
  them only ambiguous. Barrel jumping's `bj_choose_barrels` said it
  waits for the fire buttons to be up, where it waits for the flags
  that `bj_fire` raises when a button is let go, and `bj_fire` itself
  called them presses. Log rolling's `$EC00` was called the middle
  block of five rather than the fourth, and the rumble's `$36F3`
  counted frames where it counts steps of two frames. Cliff diving's
  `$10EA` named the wrong index register. Sumo's `$A040` gave a range
  of poses that includes one which does not use its shapes, and its
  `su_score_frame` described the force so that it read as one speed's
  size plus the other's signed speed. Weightlifting's `$6D3F` named a
  routine that does not write it and left out one that does. Caber
  toss's `$8D70` put a row of the colour map one screen row too high.
  All eight were corrected, with every comment that said the same:
  `bj_press_button` (`$1EFD`) in barrel jumping, the rise at `$36EB`,
  all eight bytes of the bar's ends in weightlifting, the 20 row labels
  of caber toss's two maps, and the pose lists of 16 shape blocks in
  sumo and 11 in caber toss. The plain rate is 8 in 80, 10.0 % (95 %
  interval 5.2 % to 18.5 %); the hand comments' is 7 in 60, 11.7 %
  (5.8 % to 22.2 %), and the templates' 1 in 20, 5.0 % (0.9 % to
  23.6 %), so the rate weighted by the strata's sizes is 11.0 %. A
  checker misses some, so these are lower bounds.

## Live tests

All on 30 October 2026, in VICE's `x64sc` (PAL) from the vice-mcp
release v3.14.0, from the entry snapshots in `orientation.md`; the scripts are
in `work/scripts/`.

- Both sides boot from their G64 images; the title, menu, travelogue
  and every event's screen were reached (`orientation.md`).
- Menu: key 4 chose practice and key A weightlifting; the S key played
  the anthem of the country under the frame without choosing it, and a
  move of the joystick stopped it (menu).
- Weightlifting: `wl_divide` (`$1DF2`) called with sums of 64, 381 and
  511 gave a high byte of 0, the first judge's delay. `$1482` with the
  weight set to 75, 150 and 225 kg left the factors `$FF`, `$44` and
  `$01`, and with 230 to 250 kg `$A2`, `$00`, `$86`, `$1E` and `$86`,
  bytes of `wl_kg`'s code (`live_wl_kg.py`). Held too long, the limit
  `$44` came to `$4F`, five times the `$43` at `$16F5`; random numbers
  `$00` and `$4E` played script 5, `$4F`, `$80` and `$FF` script 6
  (`live_wl_collapse.py`). With the weight set to 865 kg in a running
  game, the plates' redraw stopped the processor at `$1C63`, on `$F2`;
  at 860 kg the plates were drawn (`live_wl_865.py`).
- Barrel jumping: screenshots 11 frames apart differed only at the
  flags and the prompt.
- The hidden credits in barrel jumping and bull riding, with the names
  poked into `$0800` and `$0820`
  (`reference/barrel-jumping-hidden-credits.png`,
  `reference/bull-riding-hidden-credits.png`).
- Cliff diving: the end of a dive called with scores 101, 100, 102, 99
  and 1 started the gull's list for 101 only, and not after a fault
  (`live_cd_gull.py`).
- Slalom: the head-on hit fell with the frame counter at 0, 50 and 99
  and bent the flag at 100, 150 and 255 (`live_sl_flag.py`); the final
  heat kept the slower time in two of five pairs (`live_sl.py`); as a
  run began, the best time's colour loop wrote 1 to `$DC4D` down to
  `$DC47`, with colour RAM at `$D847`-`$D84D` already 1
  (`live_sl_colour.py`).
- Log rolling: `lr_step` wrapped from -122 to `$FFFF` and held 127
  forwards (`live_lr.py`); `lr_clock` showed a second after 65 or 66
  calls and held at 9:59 (`live_lr_clock.py`).
- Bull riding: the clock counted 10 hundredths in 15 frames.
- Caber toss: 64 reads of `$D800` gave colour 6 with upper bits that
  changed (`live_ct_inch.py`); three throws in play each read the speed
  up's entry from `$1DC7` (`live_ct_release.py`).

## Overview sources

The Overview (`index.html`) rests on these. Every score, quotation and
name was read off the page image, not the archive's text layer.

| Source | Where | What it gave |
|---|---|---|
| Zzap!64 issue 19, November 1986, pages 20-22 | `zzapp_64_issue_019_600dpi`, leaves n19-n21 (leaf n = page n + 1) | Gold Medal; presentation, graphics, sound 99 %, hookability 98 %, lastability and value 97 %, overall 98 %; comments by P.S., GP and JR (Paul Sumner, Gary Penn, Julian Rignall, by the initials on their caricatures); "one of six heights"; "eight gruelling seconds"; the bagpipe quote |
| Zzap!64 issue 22, February 1987, page 68 | `zzapp_64_issue_022_600dpi`, leaf n67 | high scores: cliff diving 101, weightlifting total 370 kg, barrel jumping 17, log rolling 594, bull riding 89, sumo 340, all Gary Penn; slalom 42.9 (Tim Croton); caber 37' 6" (a reader) |
| Commodore User issue 39, December 1986, pages 56-57 | `commodore-user-magazine-39`, leaves n55-n56 | Ferdy Hamilton; Screen Star; 9 overall; "Only the crazy Germans"; the flags-and-trees and bagpipe quotes |
| Computer and Video Games issue 63, January 1987, pages 18-19 | `Computer_Video_Games_Issue_063_1987-01_EMAP_Publishing_GB`, leaves n17-n18 (page printed on n20 as 21); the text layer of `ComputerAndVideoGamesIssue063Jan87` is the readable one | Game of the Month; reviewer Tim (Tim Metcalfe in the masthead box); 9, 9, 9, 9; the Lumberjack quote |
| Computer Gaming World issue 35, March 1987, page 14 | cgwmuseum.org `cgw_35.pdf`, PDF page 14 | Rick Teverbaugh; the strength, slalom and log rolling quotes |
| Matt Householder's comments, 6 January 2026 (`#comment-1030192`) and 27 April 2026 (`#comment-1053266`) | filfre.net, "The Evolution of the (Epyx) Games", 19 June 2015 | chose the events, first design document, ABC's Wide World of Sports, Germany, caber scored on distance, airline sponsor, Bob Vieira's Lumberjack tune |

Ties to the code checked for the Overview, 19 December 2026:

- Caber toss tune 1, run on the part's own driver over its listing for
  1,500 frames: voice 2 is gated once on A3 and its frequency never
  changes; voice 3 holds A4; voice 1 plays the melody with changes two
  frames apart (grace notes).
- Log rolling tune 7 starts at `$1104` and plays until the bout starts
  (`lr_join`, `$2F0E`).
- The menu's line "NELSON S.  PICK YOUR COUNTRY" (`pick_country_text`,
  `$3CE9`, the text at `$3CEF`) is at `$3CAF` in the menus of Summer
  Games II and Winter Games; Summer Games' resident has "B.B.MCGHIE" at
  `$3559`. The country codes from USA to BRA are the same in all four.
  Of the World Games menu's 13,312 bytes (`$1000`-`$43FF`), 8,945 match
  Summer Games II's menu in runs of 32 bytes or more (difflib, runs of
  one repeated byte left out), 67.2 %.
- Butch Badorsik: a web search on 19 December 2026 found no page with
  the name.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- Secrets, quirks and bugs in the eight events, each checked in the emulator or traced in the code, with the evidence beside it.
- `wl_plates` (`$1985`) and `wl_strip` (`$1C31`), held by `test_widgets.js` to the game's code for every weight and every strip, with the lifter standing, as while a weight is chosen: the bar's line, `$2F`, is `$31`.
- Checked in VICE on 30 October 2026: with the weight set to 860 kg the plates were drawn, and at 865 kg the processor stopped at `$1C63` and stayed there.
- Seen in VICE on 30 October 2026, with the two names in the first two players' records.
- Checked in VICE on 30 October 2026: with the weight set to 230, 235, 240, 245 and 250 kg, `$1482` left `$A2`, `$00`, `$86`, `$1E` and `$86` in `$4B`.
- The rule of `sl_keep_result` (`$F20C`) from `$F24D`, held by `test_widgets.js` to the game's routine on 23,600 pairs of times.
- Checked in VICE on 30 October 2026 with five pairs: it kept the slower time in two of them.
- Checked in VICE on 30 October 2026: 15 frames moved the clock on 10 hundredths.
- Checked in VICE on 30 October 2026: three throws, with fire held 10, 30 and 90 frames, each read `$1DC7`.
- Checked in VICE on 30 October 2026: with the counter at 0, 50 and 99 the skier fell, and at 100, 150 and 255 the flag bent.
- A clean dive from the top level in VICE on 31 October 2026, its score set to 101 just before the game showed it: the gull flies in at the top right.
- Checked in VICE on 30 October 2026: the end of a dive called with scores of 101, 100, 102, 99 and 1 started the gull for 101 alone, and not for 101 after a fault.
- `lr_step` (`$2183`) as `test_widgets.js` holds it to the game's routine, for every speed in both directions.
- Checked in VICE on 30 October 2026: called with -121 it gave -128, and with -122 and -128 it gave $FFFF.
- Checked in VICE on 30 October 2026: called with sums of 64, 381 and 511, it gave a high byte of 0 each time.
- Checked in VICE on 30 October 2026: `$16F5` held `$43` and the limit came to `$4F`; random numbers `$00` and `$4E` played script 5, and `$4F`, `$80` and `$FF` script 6.
- The random numbers are 256 readings of the sound chip's noise, taken once as the event starts (`wl_random`, `$197D`), and they are not spread evenly: in a table read in VICE on 30 October 2026, 160 of the 256 were `$4F` or more.
- The S key was tried in VICE on 30 October 2026: it played the anthem under the frame, and a move of the joystick stopped it.
- Checked in VICE on 30 October 2026 as a slalom run began: the loop wrote 1 to `$DC4D` down to `$DC47`, and colour RAM at `$D847`-`$D84D` already held 1.

### graphics.html

- Every pose is made from the listing's bytes by the event's own code, run on the kit's 6502 in this page, with the video chip's registers caught as the code writes them.

### how-it-works.html

- Recorded in VICE as the thrower runs up with the caber, and drawn by the site's C64 library line by line, with each register as it was when the beam reached it.
- 0 of the 104,448 pixels differ from VICE's own picture of the same frame.
- `test_widgets.js` holds the page's lift, judges and plates to the game's routines, frame by frame.
- Checked in VICE on 31 October 2026 in a snatch at 75 kg, both ways.
- Seen in VICE on 31 October 2026, in a bout played with the stick, the lean read from `$0F70`.
- `test_widgets.js` holds the page's sum to the game's routine for every speed and lean, either side of 0:30.
- Seen in VICE on 31 October 2026: each bull chosen in practice and caught at the same frame in the chute, the pictures the same pixel for pixel above the text row.
- `test_widgets.js` holds the page's rule to the game's routine for every bull, every move and every pair of random numbers.
- A throw in VICE on 31 October 2026, its landing set to a good one by hand (the caber's pose, `$3C`, made `$10` as it touched the ground), then measured by the game; the sprites' places read from the video chip as `ct_show_result` ran.
- `test_widgets.js` holds the page's sum to the game's routine on thousands of totals and lengths.

### sound.html

- `test_music.js` holds every button to the game's code over the part's whole listing, every write to the sound chip in order, for a minute of each tune or until it ends.
- `test_music.js` holds every button to the menu's code, write for write, to each tune's end.
