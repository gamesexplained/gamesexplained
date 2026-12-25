# Batman — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.
Addresses are part 1's (`parts/bird`); part 2's (`parts/fete`) are given
where a fact is about part 2 or differs.

## Build

Ocean's 1988 PAL disk (G64). LOADER (`$0316`) loads F (`$1000`), which
loads PICCY to `$4000`, shows the menu and loads BAT1 or BAT2 to
`$0620-$FFFE`, then `JMP $0620`. Each part is the whole program; nothing is
loaded again (`media.json`, `orientation.md`).

## Memory layout

| Thing | Where |
|---|---|
| Start of the program (`game_start`) | `$0620` |
| Enemy sprite frames, 64 bytes each | `$5300-$773F` (`enemy_frames`) |
| Floor data, header at `$8000` | `$8000-$BFFF`: block definitions, character sets, room records, block maps, room indexes |
| Play character set (copied per floor by `load_floor`) | `$C000-$C7FF` |
| Play screen | `$C800-$CBE7`; sprite pointers `$CBF8` |
| The four enemy sprites, filled at run time | `$CD80` (`enemy_sprites`) |
| Batman's sprite frames | `$E000-$F17F` |
| Music driver and tunes (identical in both parts) | `$F180-$FFD7` |
| Utility screen and text screens (video bank 1) | screen `$4800`, characters `$4000` |

## Timing

- A raster interrupt (`raster_irq` `$0B33`; part 2 `$0C27`) runs the
  screen in bands; one band a frame counts `frame_count`, runs the sound
  driver (`play_sound` `$189B`) and reads the controls.
- `check_energy_out` (`$0677`) drains one point of energy every 256
  frames (when `frame_count` is 0), and in part 2 also runs floor 3's gas
  (`gas_drain`).

## Controls

- Joystick in port 2, read by `read_controls` (`$0A10`). Five keys are
  read as well and ORed into the same byte (`key_rows` `$46F7`,
  `key_cols` `$46FC`, `key_bits` `$45A1`): RETURN fire, X right, Z left,
  / down, ; up.
- Stick left or right walks (`move_left` `$2D86`, `move_right` `$2E30`);
  up goes through the way up (`move_up` `$2678`); down drops through the
  floor gap (`move_down` `$26FF`); up or down with left or right climbs a
  rope or crouches (`move_up_left` `$2795`, `move_down_left` `$2935`).
- Fire with left or right punches, or throws the batarang once it has
  been used (`attack_left` `$2BF2`, `item_flags` bit 0); fire with up and
  a side is a high attack (`attack_high_left` `$2AC1`), with down and a
  side a low one (`attack_low_right` `$2998`).
- Down with fire opens the utility screen (*live*): five icons,
  back to the game, sound, restart, drop and use (`icon_routines`
  `$12F4`), and twelve belt slots (`belt_items` `$0C16`, `$18` empty).

## Graphics

- Each room is a panel of 4-by-4-character blocks drawn by
  `draw_room_panel` (`$1F56`; part 2 `$2175`) at the place byte 1 of its
  record gives; the screen behind is dimmed so older panels show through.
  Up to four panels make the view (`view_rooms`).
- Multicolour characters: the two shared colours per floor are
  `floor_colours` (`$8012`), each character's own colour a nibble of the
  floor's colour table at `$8245 + floor x $80` (`draw_block`).
- Batman is three sprites built from his frames at `$E000`; enemies are
  copied (and mirrored through `flip_table` at `$0200`) from
  `enemy_frames` into four sprites at `$CD80`.

## Mechanics

- Room records (floor data): eight bytes each, then any caption's text,
  then `$FF $FF`. Byte 0 flags (bit 5 dark), byte 1 the panel's place,
  bytes 2-3 the block map, byte 4 the ways out, bytes 5 and 6 the gap and
  the way up, with bit 6 of each a lock (`lock_down` `$1EF7`, `lock_up`
  `$1EF6`), byte 7 the link to another floor.
- Rooms are numbered in rows of eight (floors 0, 2 and 3) or sixteen
  (floor 1) (`floor_row_mask` `$8026`); the room index for each floor
  (`room_index_ptrs` `$801E`) maps a room number to its record, `$FF` for
  none.
- Items: 24 per part, their names at `$80DA` (12 characters each), their
  starting places at `$807A` (floor, room, column, row), where each may be
  used at `item_places` (`$145D`, `$FF` anywhere), and the routine for each
  in `item_routines` (`$142D`). `item_allowed_here` (`$140E`) checks the
  place; `icon_use` (`$13C8`) calls the routine and, when it reports
  success (carry clear), adds the item's `item_points` once.
- `item_points` add up to 100 in both parts. Part 1's TRUMPET and part 2's
  HARMONICA always fail (`use_tune` `$157F`, part 2 `use_harmonica`
  `$16EC`: `SEC` after asking for tune `$0F`), so their points (1 and 7)
  are never given.
- Part 1's ending: the GAMES DISK, used in room `$27` of floor 2
  (`use_last_item` `$1520`), prints COMPUTER STOPPED. Before it, the SET
  OF TOOLS fixes the Batcomputer (COMPUTER OPERATIONAL!) and the CONTROL
  DISK then shows THE =GAMES= PEOPLE PLAY in the Batcave (room `$0A`,
  floor 0); without the tools it shows BATCOMPUTER OUT OF ORDER!
  (`use_computer_disk` `$14F6`, `use_computer_part` `$1510`).
- Part 1: the DART, used in room 5 of floor 3, puts the PASS CARD in play
  on floor 3 (`use_shape_2` `$170A`); the PASS CARD and the LOCKPICK open
  doors on floor 1 (`use_door_room_19` `$1596`, `use_door_room_12`
  `$1586`); the DOOR KEY unlocks ways up and down (`use_passage_key`
  `$15A6`); the FLASH LIGHT lights dark rooms (`dark_mask` `$1DB5`); the
  ROPE, used in room `$1D` of floor 3, hangs a rope there
  (`shape_1_state` `$1726`, read at `$208F`); the FALSE NOSE keeps enemies
  off for 255 counts of eight frames (`use_shield` `$1727`); the TRAINIES
  make Batman faster for a while (`use_speed` `$169D`); food adds energy
  (`use_energy` `$1732`); the DAGGER and the HAND-GRENADE take eight points
  of energy (`use_poison` `$148F`).
- Part 2: MONEY starts the fruit machine in room `$33` of floor 2, which
  puts the JOKER CARD in play when its three reels match (`$077A`);
  HAMMER+NAILS stops the loose plank on floor 2 (`move_plank` `$06DE`);
  the GAS MASK stops floor 3's gas (`gas_drain`); SHADES, the LIGHT BULB
  and the FLASH LIGHT between them light the dark rooms of floors 0, 2 and
  3 (`use_light` `$15AF`, `light_bits` `$15D7`). An unlit room is drawn
  with its floor's dark character in its dark colour (`dark_chars` `$1F29`,
  `dark_colours` `$1F2D`): 0 on black for floors 0, 1 and 3, but `$CD`, a
  solid block, in white on floor 2, so floor 2's unlit rooms are a white
  glare that the SHADES clear (*confirmed* on the kit's 6502 by drawing
  every room with its floor unlit, held by `test_rooms.js`). Part 1's
  tables are all 0. Wandering enemies start in part 1 on floor 1 (type 2,
  room `$16`) and floor 2 (type 1, room `$32`), in part 2 on floor 3 only
  (type 4, room `$24`) (`wanderer_start_rooms`/`_types`, part 2
  `start_wanderer_rooms`/`_types`); `move_wanderer` moves one between
  rooms. The
  WIRE CUTTERS cut ten wires on floor 3 (`wire_rooms` `$46CA`,
  `use_wire_cutters` `$1849`), after which the type-1 wandering enemy
  appears in room `$29` of floor 1, and beating it drops the ROPE
  (`enemy_beaten` `$34A2`); the ROPE ends the game, YOU HAVE RESCUED ROBIN
  (`use_rope` `$1879`). The FALSE TEETH must be in before food works
  (`use_food` `$18DE`); the CLOGS speed Batman up; the CAMERA shows
  SMILE! and the EARS HELP ME! and HEAD FOR THE COAST!.
- Enemies: up to four at a time, nine types per part, four types per floor
  (`spawn_types` `$323D`: none on floor 0), one picked at random every
  sixteenth frame (`spawn_enemy` `$30E1`). Each type takes a number of
  hits (`enemy_hits_start` `$3D06`: 7 for type 1, 4 for types 2-4, 2 for
  the rest). A beaten enemy runs off and adds a point to each energy bar
  that is not full (`enemy_run_off` `$3310`).

## Data tables

| Table | Where | Read by |
|---|---|---|
| Item names, 24 x 12 screen codes | `$80DA` | the utility screen |
| Item starting places | `$807A` | `new_game` (`$3D72`) |
| Item use places | `$145D` (part 2 `$154D`) | `item_allowed_here` |
| Item points | `$1475` (part 2 `$1565`) | `icon_use` |
| Enemy types by floor | `$323D` | `spawn_enemy` |
| Enemy first frames by type | `$3CF1` | `draw_enemy_sprites` |

## Sound

- The driver at `$F180-$FFD7` plays tunes made of up to 40 sections
  (`section_routines` `$F203`, `section_lengths` `$F255`); a section that
  ends names the next. It is called once a frame through `play_sound`,
  which passes on the tune asked for (`tune_request`, part 2 `$1A92`) as
  `music_request` (`$F180`).
- The game asks for tune `$12` at the start (`$0628`; sections `$12`, then
  `$13-$26` round for ever, a loop of 194.6 s after an opening of about 5 s), `$13` on leaving the utility screen (`$1388`;
  sections `$13-$26`), `$0A` at GAME OVER (`$06AC`; sections `$0A-$0D`
  round, a loop of 41 s), `$0F` for the TRUMPET or HARMONICA (193 frames) and `$01`
  (silence). Tunes 2 and 3 (sections 3-9 round, a loop of 28.8 s; tune 2 six semitones
  lower) and `$10` (sections `$10`, `$11`, 257 frames) are never asked for
  (*confirmed* on the kit's 6502 from the listing, every section followed
  for 20,000 frames).

## The listing's error rate

Sample `sample-2122` (seed 2122): 70 comments drawn from both parts'
2,000, checked by one checker on claude-opus-5-5. 19 were wrong in a
detail (27 %, 95 % interval 18 % to 39 %; weighted by strata 26 %), none
wrong outright. Seven of the 19 were labels in part 2 named with part 1's
addresses; all 120 such labels were renamed. Every finding was read
against the code and held; all 19 were corrected, with the same claims
elsewhere in both parts. No full audit has been done.

## Live tests

- The loading picture drawn from PICCY's bytes as a multicolour bitmap
  (bank 1, screen `$5C00`, bitmap `$6000`, colours from `$4000`, black
  background, as F's routine at `$11AD` sets them) (`reference/loading-picture.png`).
- The room panels on the Maps tab are drawn by the game's own
  `draw_room_panel` run on the kit's 6502 over the listing. For part 1's
  Batcave (floor 0, room `$0A`) all 684 cells of the panel and its frame
  matched the emulator's screen and colour memory a few seconds into play,
  character for character and colour for colour.
- Every tune on the Music tab is the game's own driver run on the kit's
  6502; `test_music.js` holds the page's player to `play_sound` write for
  write.
