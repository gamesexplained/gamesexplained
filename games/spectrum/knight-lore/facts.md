# Knight Lore — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- One 48K load: the game is the 30,720 bytes at `$6100`-`$D8FF`, entered
  at `$6100` (`entry`: `DI`, `LD SP,$5BA0`, `JP start`). Speedlock 1
  loads it scrambled and decodes it as it arrives (`media.json`).
- The game never enables interrupts (*live*: IFF1 and IFF2 are 0 at
  every pass of every recorded run). There is no interrupt handler of
  its own and the ROM's never runs, so FRAMES stops counting at the
  hand-over.
- A 48K game with no paging of its own. `read_keys` $B5F7 writes A to
  port `$FD` before each keyboard read (`OUT ($FD),A`, so the port's
  address is A × 256 + `$FD`), which a 48K Spectrum ignores. Why it does
  is unknown. On a Spectrum 128 whose paging is not locked (a game loaded
  with the 128's Tape Loader) that address is the paging port `$7FFD`
  whenever A's bit 7 is clear: `pause` $D50E and `read_any_key` $D111
  read with A = `$7E`. *Live*, on the kit's model of the 128
  (`kit/spectrum/machine.js`, `tools/zesarux/128.rom`): the whole tape,
  loaded through the menu's Tape Loader, reaches the game's menu as on
  the 48K; `0` starts a game, and on its first pass `end_of_pass`
  ($B018) calls `pause`, whose read writes `$7E` to port `$7EFD`. That
  puts bank 6 over the game's code at `$C000`, shows the other screen
  (bank 7, blank) and locks the paging, and the program runs off into
  the ROM. Before that, the title tune's key reads (A = 0) page the
  128's editor ROM in, which the game survives. The same run on the 48K
  model starts the game. In 48 BASIC, which locks the paging, the
  writes do nothing. Not tried on a real 128.

## Memory layout

| Thing | Where |
|---|---|
| Variables (seed, pass counter, random byte, lives, days, controls, inventory) | `$5BA0`-`$5C07` (`seed` $5BA0, `pass_count` $5BA2, `rnd` $5BA5, `control_mode` $5BA4, `days` $5BB9, `lives` $5BBA, `charms_done` $5BBB, `quest_won` $5BC3, `inventory` $5BD8) |
| Stack | down from `$5BA0`, reset for every object record (`pass_loop` $AFBD) |
| Rooms visited, one bit a room | `rooms_visited` $5BE8, 32 bytes |
| Object records: 40 of 32 bytes | `$5C08`-`$6107`: Sabreman's legs `$5C08`, head `$5C28`, the two movable-object slots `$5C48` and `$5C68`, the room's own from `$5C88` |
| Font, 40 characters | `font` $6108 |
| Rooms | `room_table` $6251, 128 records; `background_table` $6CE2, `object_groups` $6BD1 |
| Movable objects (charms, extra lives) | 32 entries of 9 bytes from `$6FF2` |
| Sprites | `sprite_table` $7112 (188 types), 104 sprites from `$728A` to `$AF6B` |
| Code | `$AF6C`-`$D8DD` |
| Picture buffer | `$D8F3`-`$F0F2`, drawn into and copied to the screen |
| Shift and mirror tables | `$F100`-`$FFFF`, built at each new game (`build_tables` $D69E) |

An object record: +0 type (the handler and the sprite), +1 to +3 X, Y
and Z, +4 to +6 half-sizes, +7 flags (bit 0 in a doorway, bit 1 moving,
bit 3 may pass doorways, bit 4 to be drawn, bits 6 and 7 mirrored and
upside down), +8 room, +9 to +$0B speeds on X, Y and Z, +$0C what it
bumped into on each axis, +$0D a counter or state of the handler's own,
+$18 to +$1F the rectangles drawn this pass and last.

## Timing

- One pass of the main loop (`pass_loop` $AFBD) runs every one of the
  40 records through its type's handler (`handler_table` $B096), then
  `end_of_pass` $B000 draws what changed and waits a while when little
  was drawn. *Live*: in play a pass takes a median of 2.4 to 2.6 frames
  (168,700 to 179,600 T-states) in four recorded games of 2,400 passes
  each, a tenth of passes under 1.9 frames and a tenth over 3.7; a pass
  that enters a room and draws it whole is longer.
- The game is slower when more is on the screen: nothing but the
  drawing paces it.
- The sun or moon moves one pixel every eighth pass (`sun_moon_tick`
  $C397), from X $B0 to $E1, 392 passes; a day is a crossing of the sun
  and one of the moon (`day_night_flip` $C3FF), 784 passes, and forty
  days are 31,360 passes, about 26 minutes at the median pace.

## Controls

- `read_controls` $D022 returns bits of C: 0 left, 1 right, 2 forward,
  3 jump, 4 pick up or drop, 5 any key. None while the quest is won or
  he stands on the cauldron.
- Keyboard (`read_keyboard` $D0C8): Z, C, B, M turn left; X, V, N,
  SYMBOL SHIFT turn right; A to ENTER (two half-rows) walk forward; Q to
  P jump; 1 to 0 pick up or drop.
- `control_mode` $5BA4 bits 1 and 2 choose the keyboard, a Kempston
  joystick (`read_kempston` $D077, port `$1F`), a cursor joystick
  (`read_cursor` $D09C) or the Interface 2's (inline at $D03E); bit 3 is
  directional control, where a joystick's direction is the way to face
  (`player_turn` $C89F).
- Rotational turning makes a quarter turn and then waits two passes, so
  a held key turns him on every third pass (`turn_rotational` $C8F2).
- CAPS SHIFT or SPACE on its own pauses (`pause` $D50E): it waits for
  the release, another press and its release, with a blip each way.
- Picking up or dropping, once per press (`pick_up_drop` $C00E), leaves
  the rest of that pass's controls zeroed: the blip's routine
  (`snd_blip` $B4A3) returns with C at 0.

## Graphics

- Every object is a masked sprite drawn into the buffer at `$D8F3`
  (`draw_sprite` $D718), the stack pointed at the sprite's bytes and
  popped two at a time, shifted to the pixel through the tables at
  `$F100` and mirrored in place when its flags ask (`flip_sprite`
  $D865). The changed rectangles are copied to the screen.
- Sprites are stored bottom row first, a mask byte and a picture byte
  for every byte of width; the first byte's bits 7 and 6 record which
  way the sprite lies now.
- Objects are drawn back to front by a pairwise depth sort over the
  objects to draw (`depth_sort_draw` $CEBB), 27 cases by Z, Y and X
  (`sort_table`).
- A room's colour is one attribute for the whole play area (room
  record, bits 0 to 2); the panel's window round the sun and moon is
  coloured on its own (`colour_panel` $D2EF).
- When a charm is accepted the screen's inks cycle sixteen times
  (`flash_screen` $C2A5).

## Mechanics

- 128 rooms on a grid of 16 by 16 (`room_table`): the room number's high
  four bits are its row and the low four its column; an exit adds or
  takes one or 16 (`try_exits` $CA70).
- The start room is one of four (`start_rooms` $D1E2: $2F, $44, $B3,
  $8F), picked by the seed. The seed is the low byte of FRAMES at the
  hand-over (`start` $AF6C) plus one for every turn of the menu's loop
  (`menu` $BD0C) and the pass counter's low byte at each new game
  (`restart` $AF7F).
- Fourteen charms, each of seven kinds twice (`charm_order` $C27D),
  turned by four to seven places at every new game
  (`rotate_charm_list`). The quest is won at the fourteenth
  (`charm_judged` $C245, `quest_complete` $C2CC).
- The 32 places for charms (`scatter_charms` $C47E, the table at
  `$6FF2`, each in a room of its own) get types $60 + (e AND 7), e
  counting on by one from place to place from seed + R: four of each of
  the seven charms ($60 to $66: diamond, poison, boot, chalice, cup,
  bottle, crystal ball) and four extra lives ($67) in every game.
- The start room and the turn of `charm_order` both come from the
  seed's low two bits, with no change to the seed between them, so in
  the first game after loading (the list as loaded) the start room
  fixes the order the cauldron asks in. *Live*, 24 starts from the
  hand-over: $2F with 4,5,6,3,5,0,6,1,2,4,0,1,2,3; $44 with the list
  turned five; $B3 six; $8F seven. In those runs each start room also
  came with one layout of the 32 places. The list is never restored,
  so later games turn it further.
- A charm dropped over the cauldron rises to height $98, drifts to the
  centre, falls and is judged (`charm_in_cauldron` $C1F1).
- Five lives (`restart`); a little Sabreman adds one (`extra_life`
  $C1AB). The days passed (`days` $5BB9, binary-coded decimal) start
  at 0, and the game ends when the fortieth has passed, at the moon's
  fortieth setting (`day_night_flip`).
- Man by day, wolf by night: the change waits until he stands on
  something, neither jumping nor leaving the room (`start_transform`
  $C306), and takes eight frames, one every fourth pass, each picked by
  the refresh register (`transform_frame` $C357).
- Man and wolf share the legs, the jump (`start_jump` $C948, an upward
  speed of 8) and the sizes; only the drawing offsets differ. *Live* on
  the port, the same jump from the floor (Z 128) as man and as wolf:
  141, 145, 147, 147, 145, 141, 135 on successive passes, a peak of 19
  for both.
- Dropping an object puts it where he stands and lifts him 12 onto it
  (`drop_object` $C0B2).
- Things that touch him with their harm bits set kill him
  (`make_deadly` $B85C, `collide_x` $CB9A and its twins). The cauldron's
  sparkle becomes a hunter only when he arrives as the wolf
  (`cauldron_magic` $B8DA, `wolf_hunter` $B92C); the chasing ball flees
  the man (`chasing_ball` $B5FF, its JR rewritten each pass).
- A charm pushed inside another object is destroyed by the depth sort
  (`sort_inside` $CFE1).
- A room has two records for loose objects (`load_movables` $C525). A
  drop needs an empty one ($C081): when both are in use nothing is
  dropped; in room $88 only the first is looked at. `load_movables`
  would run on over the room's records with a third loose object in
  one room, which drops cannot make; the 32 starting places are in 32
  different rooms.
- The rating at the end counts rooms visited plus twice the charms
  delivered, times $A41A / 65536, so 128 rooms and 14 charms make 100
  (`calc_rating` $BC10).
- The random byte (`rnd`) is stirred at every pass with the byte at the
  address the pass counter holds (`end_of_pass`), so over the first
  16,384 passes of every 65,536 it reads the ROM. The counter goes up
  only in play and is kept by `restart`.

## Data tables

- `handler_table` $B096: 188 handler addresses, one a type.
- `sprite_table` $7112: 188 sprite addresses, 104 different sprites.
- `room_table` $6251: 128 rooms, each a number, a length, an attribute
  (colour and size, `room_sizes` $6248), background lists and object
  placements.
- `start_rooms` $D1E2, `charm_order` $C27D, `note_table` $B332, the
  four tunes at $B20E, $B218, $B239 and $B253.
- An ASCII "COPYRIGHT 1984 A.C.G." at $D8DE that nothing reads.

## Sound

- The beeper only, toggled in software loops; the border is written
  black by the same writes (`snd_click` $B4ED).
- Four tunes (`start_tune`, `game_over_tune`, `victory_tune`,
  `title_tune`), each a byte a note: bits 0 to 5 the pitch from
  `note_table`, bits 6 and 7 the length; $FF ends it (`play_note`
  $B2DA). The title tune plays once per load and a key stops it
  (`play_tune_once` $B2B6); the menu then reads the same key, so 0
  pressed during the tune starts the game at once (*live*: from the
  hand-over, 0 at frame 150 starts a game with no turn of the menu).
- Effects: footsteps (`snd_step` $B4BB), jumps (`snd_jump` $B441),
  bumps pitched from position (`snd_bump` $B454), sparkles pitched from
  the ROM at $1234 (`snd_sparkle_fade` $B403), the transformation
  (`snd_transform` $B472), a ball's landing buzz from the ROM's first
  bytes (`snd_rom_noise` $B42E) and a portcullis crash read from memory
  as noise (`snd_noise` $B489).

## The listing's error rate

A sample of 65 of the listing's 722 comments (seed 1984: 5 of the 127
on routines with families, 60 of the 595 others), drawn by
`kit/scripts/sample.py` and checked by a reader who wrote none of them
(claude-opus-5-5): 59 right, 6 wrong in a detail (`snd_bump`,
`snd_roll`, `print_lines`, `portcullis_drop`, `sort_behind`,
`read_controls`). That is 9.2 % (Wilson 95 %: 4.3 to 18.7 %), over the
mark of 2 in 60, so an audit is recommended. The six were corrected, with
the comments that shared each belief. The port then showed four more
wrong (`door_guide`, `player_turn`, `turn_rotational`,
`charm_in_cauldron`), corrected too.

## Live tests

- The port (`port/`) runs every one of the game's 230 labelled routines
  in JavaScript. `port/test/lockstep.js` runs it beside the game's own
  code on the kit's Z80 and compares memory at every routine's end:
  boot to play, 600 passes in 3,207 frames, identical; 134 runs of 100
  passes from states in every room, identical; six recorded games of
  300 passes, identical; four scripted games (lives lost to the end,
  forty days, the wolf with pause, the quest won through the summary
  to the menu), identical.
- The page's pacing (`port/page/runtime.js`, `port/cost.json`) is
  fitted to 1,067,285 timed stretches of 21,359 passes: a median error
  of 0.4 % a stretch; on a held-out game, 0.7 %. `port/test/t-page.js`
  runs the page's clock beside the machine: 400 passes from the
  hand-over end 4 frames apart in 2,210 (0.2 %).
