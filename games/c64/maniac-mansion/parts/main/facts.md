# Maniac Mansion, the program — verified technical facts

Every fact names the routine or table it comes from. Unless marked *live*,
a fact comes from reading the code in the snapshot named in
`orientation.md`.

## Build

- The 1987 English release (`orientation.md` names the files and their
  SHA-256). `COPYRIGHT` loads `1987`, which loads `LUCASFILM`: 38,656
  bytes at `$0400`-`$9AFF`, the whole program, its first 4 KB stored scrambled.
- The 1989 American re-release's program is the same but for
  `$0400`-`$050B`, and its side 2 is byte for byte the same.
- Side 1's first byte is `"1"`, side 2's `"2"`, a saved game's `"3"` (track 1,
  sector 0; check_game_disk, `$5CFC`).

## Memory layout

| Thing | Where |
|---|---|
| zero page: pointers, frame counters, the random number's shift register (`$DD`-`$DF`) | `$0000`-`$00FF` |
| the room's stream decoder (decode_start) | `$0100`-`$019A` |
| the message being shown | `$0200` |
| the disk's sector buffer | `$0300` |
| start-up, restart, main loop, camera | `$0400`-`$077B` |
| the sentence line, its queue and carrying sentences out | `$077C`-`$0FC8` |
| the raster interrupts | `$0FEF`-`$18EA` |
| walk boxes, walking, costumes | `$18EB`-`$30DA`, with keys and messages between |
| masking and the flashlight | `$30DB`-`$335E` |
| rooms: entering, loading, objects, drawing, scrolling | `$33E0`-`$44C5` |
| the disk | `$44D3`-`$4754` |
| the sound engine | `$4755`-`$54D9` |
| the heap; save and load | `$54E4`-`$5D70` |
| the interpreter | `$5D71`-`$6ADD` |
| variables and tables: inventory (`$7031`), object states (`$7301`, 256), the resource index (`$7401`) | `$6ADE`-`$7B7A` |
| the resource heap | `$7B7B`-`$C7FF` |
| two screens | `$C800`, `$CC00` |
| opcode tables, mirror table, row tables, irises, random numbers, under the chips | `$D000`-`$D7FF` |
| the room's character set, decoded | `$D800`-`$DFFF` |
| the actors' sprites, two buffers of four columns | `$E000`-`$EFFF` |
| the interface | `$F040`-`$F7FF` |
| the interface's character set | `$F800`-`$FBFF` |
| variables: actors, sentence queue, script variables from `$FF67` | `$FC00`-`$FFF9` |

## Timing

- frame_irq (`$167A`) runs at raster line `$FB`, the end of a chain that
  starts at line `$29` (raster_top, `$10A1`). It shows a finished frame,
  counts timers and delays, reads the stick and keys, moves the cursor and plays the sound.
- The idle count (`$FE4D`/`$FE4E`) is 7,200 frames, set on any stick
  movement or press and through a cut-scene (read_keys, `$2062`); at 0
  the game pauses itself. Two minutes at 60 frames a second, 2:24 at 50.
- busy_cursor (`$18D1`) shows the snail and stops the timers while the disk works.
- A message stays a base time and the speed (`$CF`) for every letter;
  `+` and `-` take it from 0 to 10 (`$294D`).

## Controls

- Joystick port 1 (read_joystick, `$21A6`). The cursor has weight: its
  speed dies away and the stick pushes it (move_cursor, `$F6B6`).
- handle_key (`$28C2`): F1, F3, F5 the kids; F2 save and load; F7 skips a
  cut-scene that has an override; F8 restarts; space pauses; `+`, `-`.

## Graphics

- The picture is multicolour text: 40 columns by 17 rows of a room up
  to four screens wide, 256 characters of its own decoded into `$D800`.
  Characters, colours and mask are packed streams; build_column_index
  (`$4312`) notes where each column starts in each, so scrolling
  decodes one new column (draw_room, `$404D`). Drawn on the hidden
  screen, shown by the interrupt.
- Actors are four columns of sprites moved down the screen in seven bands
  by the raster chain; four at most in a room's picture (assign_sprites,
  `$3ED3`; a fifth is a fatal error). An actor is eight limbs, each a small
  picture (draw_limb_picture, `$1E91`), mirrored through `$D300` facing left.
- mask_actor (`$30DB`) hides an actor behind the room's foreground;
  a room changes behind an iris (`$D68B`).
- In the dark all sprites turn dark grey and the picture is not drawn
  (raster_top, lights at `$FEAB`); with the flashlight a patch of 6 columns
  by 4 rows follows the cursor (flashlight_patch, `$328B`).

## Mechanics

- **Interpreter.** run_scripts (`$5D71`) runs script slots 1 to 15 once a
  pass, each until it waits. 256 opcodes through the tables at
  `$D000`/`$D100`.
- **Sentences.** Six places (`$FE25`; push_sentence, `$0B56`), the newest
  first. A sentence whose object is not in the kid's hands gets a "Pick
  up" sentence put on top (queue_pick_up, `$0EE1`).
- **Inventory**: one list for all the kids together, places 1 to 44
  (find_inventory_place, `$5FCF`), each object's owner in its state byte.
  With all 44 taken the search returns 45: the object's record address goes
  into the next table and into current_slot, and its number into the first
  byte of the address table. *Live*, `work/inv45.py`, the list filled by hand: with
  43 taken the key from under the mat appears in the inventory; with 44 it
  leaves the porch, is the kid's (state `$A3`) and is never listed, and the
  game plays on. The scripts let a kid pick up 49 objects, not all of them in
  one game (`pickupObject`), so 45 at once is out of reach of ordinary play.
- **The heap.** When full: compact, throw out unused resources
  (free_some_resource, `$5AE3`), unlock a costume (`$567B`), and last move a
  kid the player is not moving to the gate, room 44 (exile_a_kid, `$568D`).
- **Save** (`$5C3B`): one saved game to a disk, on fixed tracks from 5.
- **Random numbers**: a 24-bit shift register (`$D7D4`).

## Bugs in the program

- A seventh sentence stops the machine: a loop storing the border colour
  (sentence_overflow_stop, `$0F14`). op_do_sentence (`$6724`) does not check for
  room either.
- disk_write's test for a refused sector (`$4547`) is never met:
  bus_write_sector always returns with the carry clear, so a save the
  drive would not take goes unnoticed.
- nearest_box (`$1A9B`) leaves two bytes on the stack when a room has
  no walk boxes; second_object_is (`$625D`) compares a background
  object's number and never its kind; find_free_slot (`$5EC0`) returns 16, one
  past the last, when all are taken; actor_enters_room (`$3911`) writes past its tables
  for a fifth actor. None of these was seen to do harm in play.

## Data tables

- actor_colours `$F0C0`, actor_mouths `$F0D9`, actor_names `$F0F2`, message
  colours `$D672`: actors 0 to 24. verb_text `$F1AC`: the verbs are the
  interpreter's own, not the scripts'.
- third_colour_pixels (`$D400`): a table nothing reads. Code nothing
  calls: `$25EA`, `$2E78`, `$50AF`, `$4668`.

## Sound

- Seven channels: three voices, three pulse widths, the filter
  (channel_registers, `$4755`). A sound names the parts it needs and a
  priority; start_sound (`$4D0A`) takes voices from sounds of the same or lower
  priority, or puts the sound off. One background sound can be kept
  aside and brought back (swap_background, `$51A5`).
- While music plays (`$4816`) play_sound_frame (`$481B`) calls the player
  in the heap (call_music, `$48C7`).

## The listing's error rate

A sample of 60 of the listing's 1,083 comments (seed 1987), checked on 31
December 2026 by a fresh agent of the same model that wrote none of them:
46 right, 13 with a wrong detail, 1 wrong (`key_found`, `$2059`). All 14 findings
held when read against the code. 23 % of the sample, 95 % interval 14 to
35 %. The 14 were corrected, with 22 more comments and 12 labels that shared a
mistake: lists of opcodes that stopped at four, "changing" borders, names of
routines since renamed, and high and low bytes swapped. An audit of the whole
listing is recommended.

## Live tests

- VICE, `work/boot.py`: from power-on to the gate, side 2 asked for once.
- ScummVM: the three solutions and the deaths (`facts.md`).
