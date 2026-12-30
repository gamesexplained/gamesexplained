# Switchblade — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. Facts
marked *port* are also held by the Play tab's port running in lockstep
with the game's own code (below, "Live tests").

## Build

- Gremlin Graphics' 1991 tape, TOSEC `Switchblade (1991)(Gremlin
  Graphics)(128K).tzx`: a BASIC loader, a second loader, the game
  (37,537 bytes at `$6B5C`-`$FDFC`), the start-up code (4,497 bytes,
  loaded at `$4000`) and, read only on a 128, the sound bank (8,441
  bytes for bank 4). `orientation.md` and `media.json` list the blocks.
- One tape, two versions. The loader tests for a 128 by writing bank 4
  and reading it back. On a 48K Spectrum the start-up calls the 48K story
  at `$5D4F` (`CALL $5D4F` at `$5CFD`), which shows its pages once and
  then plays them again until fire is pressed on the last one; the sound
  is the beeper's, from `$853F` (`beeper_48k`, `beeper_effects_48k`). On a
  128 the hand-over writes NOPs over that call, copies the AY's sound code
  over `$853F`-`$85E0`, and bank 4's own copy of the story
  (`intro_pages`, `$D3D0`) is shown before every game.
- The 48K story's bytes lie in the object pages (`story48_*`, `$5D4F`
  on): in play they are the objects' variables, so on a 128 nothing of
  them is read, and on a 48K they are overwritten once play starts.
- The listing is the 128's hand-over (`work/entry.sna`, PC `$5C4D`):
  main part `$4000`-`$FFFF` with bank 0 at `$C000`, and part `bank-04`,
  the sound driver and the 128's story.

## Memory layout

| Thing | Where |
|---|---|
| Screen and the panel (rows 22 and 23 of the bitmap and colours) | `$4000`-`$5AFF` |
| The 128's paging routines left by ROM 0 | `$5B00` (`rom_paging_copy`); the list of a room's things and creatures is built over them at `$5B01` (`room_objects`) |
| Start values of the game's variables | `$5C00`-`$5C37` (`initial_vars`), copied to `$6642` by `start_game` |
| Title, cheat and new game | `$5C42`-`$5CF9` |
| Object slots | pages `$5D` (Hiro), `$5E`-`$65` (creatures and things), `$66` (a message or a thrown weapon); bytes `$00`-`$81` of each are the object's variables, `$82`-`$FF` tables the start-up moved there (templates, points table, frame sets) |
| Game variables | `$6642`-`$6679` (`game_vars`): energy `$6642`, meter rate and least `$6644`-`$6647`, throws `$6649`, weapon `$664B`, pause `$664C`, lives `$664D` (BCD), Fireblade pieces `$664E`, move `$6650`, shield `$6651`, game's end `$6652`, score `$6653`-`$6656` (BCD), panel texts from `$6657` |
| The room being played | six pages of 220 cells, `$6700` (floors and areas) and the four tile layers `$6800`-`$6B00`, `$6C00` the cells' colours |
| Visited and taken bits for every room | `$6D00`-`$6EFF`, two words a room (`load_room_bits`, `save_room_bits`) |
| Tables the start-up builds | `$6F00` (outline masks), `$7000` (row starts, letter places) |
| The map and the rooms' pointers | `$7048`-`$70EE` (`map_columns` and its counts), `$7102` (`room_pointers`) |
| Object type templates | `$7200` (`template_pointers`), templates in the object pages and at `$65A6`-`$65FF` |
| Room-building tables, animations, paths, font | `$72FE`-`$7F0C` |
| Panel strings, the big creature's picture, the high scores and texts | `$7F0D`-`$8319` |
| Code: text, interrupt, controls, drawing, objects, movement, rooms, title | `$831A`-`$A927` |
| The 127 rooms' records | `$A928`-`$D103` (room 73's runs on over `$C000`) |
| Tiles (174), frame sets 1 to 23 | `$D104`-`$FD97` |
| Interrupt jump and table | `$FDFD` (`JP $8456`), `$FE00`-`$FF00` (all `$FD`) |
| Panel routines in bank 0's top page | `$FF01`-`$FFFF` |
| Sound driver, tunes, effects, the story (bank 4) | `$C000`-`$E0F8` |

The game pages only banks 0 and 4 in at `$C000`: `$7FFD` = `$10` and
`$14` (`sound_init`, `sound_irq`, kept at `$8450`).

## Timing

- IM 2 with I = `$FE`; every interrupt goes to `$FDFD` and `irq`
  (`$8456`): `frame_timers` in play (while the operand at `$845F` is 0),
  then `sound_irq`, every frame (50 a second on the 128).
- `frame_timers` counts the frame number (the word at `$8473`), counts
  down every active object's timer (`$1D`) and word timer (`$1E`, unless
  paused), reads the controls once (kept at `$850D`), and charges or
  lets go the combat meter. *port*
- `main_loop` (`$8DFE`) runs as often as it can: each pass runs each
  active slot, and `object_step` picks which object moves by whose timer
  at `$1D` has run out. So the speed of play is set by the frame timers,
  and a pass that finds no object due does nothing: the number of passes
  in a frame varies with how much there is to draw. *port*
- `random` (`$A632`) turns the frame counter's word fifteen times; the
  interrupt also moves it, so a random number depends on the frame a
  call falls in.

## Controls

- The start-up's menu (`joystick_menu`, `$6A7B`) offers 1 Joystick 1,
  2 Joystick 2, 3 Kempston, 4 Protek or Cursor; it writes the chosen
  reader (fourteen bytes from `$6B0A` + 14 x the choice) over
  `read_controls` (`$8529`) and the direction decoder over
  `read_direction` (`$850C`). *live* (all four choices played in lockstep)
- Fire held charges the combat meter (`$6645`) by the rate (`$6644`) up
  to `$20`; let go, the move is a punch below 9, a high kick below `$19`,
  else a low sweeping kick (`frame_timers`, `$6650`). *port*
- P pauses (message 3, PAUSE GAME) until P is pressed again; P with fire
  held ends the game (`pause`, `$6682`). *port*
- On the title, left chooses music and right the sound effects
  (`title_music_toggle`, `$859E`; `$8455`). *port*

## Graphics

- The room is 220 cells, eleven rows of twenty; a cell is twelve pixels
  across and sixteen lines down, so the room fills 240 by 176 pixels above
  the panel (`row_starts`, `cell_screen`, `black_cell`). Each cell
  has four layers of tiles (`$6800` back to `$6B00` front) drawn into a
  column buffer and packed onto the screen (`draw_cell`, `pack_rows`).
- Tiles: 174, 24 bytes each, at `$D104` (`tile_addr`). Sprites: frame
  sets 1 to 23 (`frame_sets` at `$6082`, five bytes each, which
  `frame_set_copy` copies to an object's `$15`-`$19`). Set 1 small creatures, 2 big creatures, 3 tall
  warriors and Hiro's walk, 4-6 Hiro's blows and climbing, 7-8 thrown
  weapons and sparks, 9 points figures, 10 the four messages, 11 the
  GREMLIN logo, 12-23 the pieces the title's SWITCHBLADE is built from.
- A frame is stored as three-bit values, eight to three bytes
  (`unpack`, `$8BC8`); `unpack_mirror` turns a frame round through the
  table at `$7A00`.
- The loading screen: the second loader (block 4, at `$609C`) draws
  the SWITCHBLADE logo, 48 rows of 26 bytes from `$622B`, at rows 64 to
  111 and columns 3 to 28, and LOADING, seven letters from a strip 59
  bytes wide at `$673F`, at rows 120 to 126 and columns 12 to 18, every
  attribute `$47`. The second loader draws it first (`$609C` calls
  `$61B2`), before it loads anything: the logo, then 32 bytes of a strip
  of seven rows of 59 bytes (`$670B`-`$68A7`) at `$48E0`, which show
  COPYRIGHT GREMLIN GRAPHICS 1991. After a pause (`$621F`, E=5) it
  shifts the strip left four pixels, 80 times (`$61DD`, RLD), which
  brings LOADING (`$673F`) to columns 12 to 18. Then `$612F` loads block
  5 through the copy at `$FF00`, sets every attribute to 0 (`$6139`), so
  the screen goes black, and loads block 6 onto the screen at `$4000`.
  *live* (kit/spectrum/tapeload.js's whole-ROM run on the 128: the
  screen at the tape load's cut shows the copyright line, 100 to 37,000
  bytes into block 5 LOADING with attribute `$47`, and from the end of
  block 5 every attribute 0; the code read in block 4 with SkoolKit's
  `sna2skool.py -o 0x609C`. The Graphics tab's drawing from those bytes
  is the same bitmap as the screen during block 5, byte for byte, as
  `tap2sna.py` showed).
- Self-mapping: a room's cells belong to areas (`$6700`, bits 2-7). Only
  cells of lit areas are drawn; the rest are black (`hide_unseen`). As
  Hiro walks into a cell of an unlit area it is lit, drawn and its
  creatures woken (`room_edge`, `area_visible`, `spawn_area`), and the
  lit bits are saved per room (`$6DFF`).
- The final room's big creature is a 48 by 61 pixel picture at `$7F7D`
  (`big_picture`, `big_picture_2`), drawn 80 lines tall from `$7F23` by
  `draw_big`. To make blank lines above and below it, `final_room_in`
  moves the panel's Fireblade strings (`$7F1D`, 96 bytes) and the
  cursor and high-score strings from `$80EB` (144 bytes) to `$6E00` and
  `$6D00` and clears where they were; `final_room_out` puts them back.
  *port* (the final scenario, below)

## Mechanics

- **Hiro's energy** is `$20` (`$6642`). `lose_energy` (`$9615`) takes A
  from it unless the shield is up; at none he loses a life, the shield
  goes up for `$AA` frames and the start values come back from
  `initial_vars`: 10 bytes, `$6642`-`$664B`, which takes away the
  weapon and its throws; 7 bytes, keeping both, while a Medusa-type is
  out in the room (`$9A59`, set by `spawn` for types `$25`-`$29` and
  cleared when one dies or a room is entered). A creature's touch costs
  4, a type `$2D` touch 8, each frame of a hurt 2 (`hiro_touch`,
  `count_hurt`). While Hiro is mid-blow (`$5D34`) only a type `$2D`
  touches him (`hiro_touch`). A fall of `$14` lines or more hurts by the height less
  `$11`, at most `$0E` (`land`). *port*
- **Blows.** With bare hands (`$664B` 0) the blow is tested against
  every creature from a box one cell in front of Hiro at chest height
  (lower for the sweep) (`touches`, `hit_one`). With a weapon the move
  throws it (`hiro_attack`): its power comes from the meter, and each
  throw costs one of `$6649` unless a Medusa-type is out in the room
  (`$9A59`). A bare-handed blow's power is the move (`$69E1`, from
  `$6650`: 1 punch, 2 high kick, 3 low sweep), because Hiro's own `$13`
  is 0 (`hit_one`; 0 in all 293 saved moments of play); a thrown weapon's
  is its template's byte 5 (3, 3, 1, 3, 0, 3, 3 for weapons 1 to 7,
  types `$40`-`$46`), and weapon 5's 0 falls back to the move too.
  Striking a type `$19` or `$1A` turns it into `$1C` or `$1D`
  (`hit_one`, from `$5ED6` and `$5EDA`). *port*
- **Things to pick up** are types below `$23` (`hiro_touch`). `reward`
  (`$98B6`): types below 7 points; 7-`$10` a letter of EXTRA or BONUS;
  `$11`-`$17` a weapon; `$18` a piece of the Fireblade; `$19`-`$1F`
  power-ups (meter least up 2, meter rate up 1, more throws or 50 points
  with bare hands, the two resets at 400 points each, full energy, the
  shield). *port* (`t-reward.js`, every type)
- **EXTRA and BONUS.** A letter lights its place on the panel
  (attribute `$47`). EXTRA all lit gives a life and message 1 (EXTRA
  LIFE); BONUS all lit gives 10,000 points and message 2 (BONUS POINTS);
  each word then goes back to unlit (`letter`, `$9997`). *port*
- **The Fireblade.** Each piece is 10,000 points and counts at `$664E`;
  only the sixteenth makes the Fireblade the weapon, with 50,000 more
  (`blade_piece`, `$9908`). The panel draws the blade from six
  characters for each count (`blade_strings`, `panel_fragments`). *port*
- **Doors.** Six doors are listed at `$76D2`: rooms `$7B`, `$5D`, `$3A`,
  `$08`, `$27` and `$88`. The map's rooms run 1 to 127, so the door of
  room `$88` (136) never stands. A shut door stops Hiro facing it at
  its column (`door_blocks`). In rooms `$27`, `$3A` and `$5D` a
  Medusa-type creature (types `$25`-`$29`, which make other creatures
  along their paths) guards the door; when it dies, the door goes
  (`enemy_dies`, `door_clear`). *port* (the door scenarios)
- **Room 112** has a Medusa-type (`$28`) and a door creature (`$2A`)
  and is not in the list at `$76D2`, so only the door creature's touch
  (knock-back, `hiro_touch`) holds Hiro there; the guardian's death
  kills the door creature as in the other three. **Room 8** is in the
  list (column `$48`, side 1) and has neither, so its door never opens.
  Guardians and door creatures are in rooms 39, 58, 93 and 112 and no
  others (`test_maps.js`). A Medusa-type makes type `$2D` creatures as
  steps of its path (`path_spawn`, `$947D`); no room lists one.
- **Rewards in the rooms.** A room's list of things (`room_objects`)
  lays ladders, ropes and blocks: kinds 0 to 5 by bits 5-7 of the
  thing's byte, tiles `$19`, `$1A`, `$8C`, `$8C`, `$8D` and `$19` from
  `thing_kinds` (`$7BD8`). Tile `$8C` is the block a blow or a thrown
  weapon breaks (`block_kind`, `cell_pickup`), for 10 points (`$CE`);
  the low five bits of its byte are the type that comes out
  (`break_block`). Over the 127 rooms the lists hold 97 blocks and 128
  ladders or ropes, and the lists of creatures 185 things that float in
  (kinds below `$23`), the sixteen pieces of the Fireblade and the orbs
  (`$20`-`$22`: 1,000, 2,000 and 5,000 points) among them. Type 6
  (7,000 points, entry `$A2`) is in no room. (`test_maps.js`)
- **Havok and the weapons.** Havok (type `$25`, energy 42 at `$5E13` in
  room 123) loses energy only to thrown weapons: `hit_one` (`$970A`)
  returns before the energy for a Medusa-type hit by Hiro himself (page
  `$5D`), and a thrown weapon's power (its `$13`) comes off whatever the
  weapon. *live* on the game's code (`port/test/havok.js`, from the saved
  moment `r-13-14`, fire pressed four fiftieths in 24, energy and throws
  kept full, 6,000 fiftieths): weapons 1, 2, 6 and 7 (the Fireblade)
  took 3 a hit and won in 14 hits (at fiftieths 3,211, 371, 2,667 and
  2,705); weapon 4 took 3 a hit and left him 6 after 12 hits; weapons 3
  and 5 took 1 a hit and left 12 and 13; the fists, a high kick held
  twelve fiftieths in 24, took nothing. The moment has no piece of the
  Fireblade (`$664E` 0), so the wins with weapons 1, 2 and 6 are wins
  without it; only `blade_piece` and `panel_fragments` read `$664E`
  (every instruction naming `$6640`-`$6656` checked).
- **Room 122.** Rooms 122 (row 19, column 19) and 123 point at the same
  record, `$CF88` (`room_pointers`). Room 122 has no room above it or to
  its left, and room 123's door, at column 52 on its left, never opens:
  room 123 has no door creature, so Havok's death ends the game
  (`enemy_dies`). Put in room 122 by hand, the game draws the surface's
  sky round it (`rubble`, `$A039`, for every room but 123) and the
  face with the panel's strings above and below it, which only the way
  into room 123 clears (`final_room_in`). *live* (screens saved in
  `reference/room-122.png` and `room-123.png` from the game's code)
- **The end.** In room `$7B` (123) the big creature, type `$25`, is a
  Medusa-type too; when it dies with no door creature left, the game is
  won (`$6652` 1), 20,000 points for each life left, then the picture
  dissolves (`big_object`) and the end message is printed: THE DAWN HAS
  COME AND MY WORLD IS SAFE, FOR NOW..... (`$82E0`). *port* (the final
  scenario)
- **High scores and the cheat.** A score that reaches the table is
  entered with a grid of letters (`hiscore`, `name_entry`). At the next
  title, a name in the table equal to SLOPPY (`$8214`) lets keys 1 to 4
  choose the start: 1 room 40 (row 6, column 13 of the map), 2 room 66
  (row 9, column 18), 3 room 113 (row 15, column 14), 4 room 114 (row 15,
  column 20), from the words `$0D06`, `$1209`, `$0E0F` and `$140F` (B the
  column, C the row, counted from 0 as in `map_columns`); with no key,
  the usual start, room 4 (row 0, column 3) (`cheat_name_scan`,
  `start_game`). *port* (the over-key and over-nokey scenarios)

## Data tables

- `points_table` (`$5D82`): entries `$82` to `$CE`, a figure and three
  BCD bytes each; `add_score` reads `$5D00` + E.
- Templates: things (four bytes, `$5DD2`, `$5E82`), creatures (eighteen
  bytes, `$6182`-`$64ED`), thrown weapons (seven bytes, `$5EF9`,
  `$5F82`), all found through `template_pointers` (`$7200`).
- The map: 127 rooms in twenty rows (`map_columns`, `map_row_counts`,
  `map_row_offsets`); each room's record (`room_pointers`) holds its
  walls, blocks, areas, things and creatures (`build_room`,
  `room_objects`). The word for room 0 at `$7100` is the last two bytes
  of `clear_cells`, never read as a room.
- Rubble rooms take the low two bits of ROM bytes as random numbers
  (`rubble`, from `$0101` less the room's number); the page carries
  those bytes (`rom-excerpt.json`, ROM 1, `$0087`-`$00CC` and
  `$00F8`-`$013D`).
- `score_table` (`$8119`): ten entries, JEFF C, LINDA, SIMES, DANGERSTU,
  GREGGS, JAMIE, RAY, MONTY, FUNGUS and KEV.

## Sound

- The 128's driver is in bank 4: three tunes (`tunes`, `$CCF1`): 0 the
  title's, 1 the game's, 2 a new game's, which `sound_requests` follows
  with tune 1 (as `$81`, repeating) unless the effects were chosen. *port*
- Fourteen effects (`effects`, `$CF60`) play on the AY's first channel
  when no tune is playing (`start_effect`); the game asks for one at
  `$8454`.
- What asks for each effect:
  - `$00` Hiro is hurt by a creature or a trap (`hiro_touch` `$9801`,
    `held_touch` `$9854`).
  - `$01` Hiro lands after a long fall and is hurt (`land` `$90C3`).
  - `$02` A creature dies (`enemy_dies` `$97A8`).
  - `$03` A guardian dies and its door goes (`enemy_dies` `$97A8`).
  - `$04` Havok is beaten, and again at every sixteenth step as his face
    fades (`enemy_dies` `$97A8`, `big_object` `$872B`).
  - `$05` A piece of the Fireblade joins the blade on the panel
    (`panel_fragments` `$FF3C`).
  - `$06` A guardian or Havok sends out a creature; a power-up or speed-
    up shield, struck, turns into its reset shield (`path_spawn`
    `$947D`, `hit_one` `$970A`).
  - `$07` Hiro's footstep, on two frames of his walk (`step_sound`
    `$9BA2`).
  - `$08` Hiro picks something up (`reward` `$98B6`).
  - `$09` A creature turns to face Hiro (`face_hiro` `$9087`).
  - `$0A` Hiro strikes a blow (`strike_anim` `$9104`).
  - `$0B` Asked for as Hiro lets fire go, and replaced by `$0A` straight
    after; on the title, each stroke of SWITCHBLADE as it lands
    (`strike` `$90EC`, `attract_pass` `$A766`).
  - `$0C` A blow wounds a creature without killing it (`hit_one`
    `$970A`).
  - `$0D` A blow or a thrown weapon breaks a block (`cell_pickup`
    `$9E61`).
  The driver reads the request once a fiftieth of a second, so a strike
  sounds `$0B` only when the interrupt falls between the two requests.
- `envelopes` writes the first channel's pitch doubled, an octave below
  the note asked for, and the noise from the override or from the low
  byte of the last pitch played with noise.
- The driver's own entry table at `$C000` (`JP start_tune`, `JP
  play_frame`, `JP start_effect`) and `stop_tune` (`$C00A`) are never
  called; the game calls the routines themselves.
- Note lists 42 to 44 are each just their end mark, and no pattern names
  them.
- The driver sets registers 11 to 13 to 1, 0 and 0 as each tune starts
  and never turns the AY's envelope on in a volume (`test_play.js`
  checks that no channel plays through it).

## Code the trace never reaches

`kit/spectrum/codemap.py` (`work/codemaps.sh`) types as code what ran,
plus these entries, each a place no run of the game reaches:

- `$8CBA`, inside `copy_wide`: a run of LDIs entered by the `JR` at
  `$8CB8`, whose displacement `copy_rows` writes for the width of the
  window; the widths play reached ran `$8CC8`-`$8CCC`.
- `$8E81` (`hiro_busy_31`): `LD H,$5D; LD L,$31; LD B,8` and a jump into
  `obj_busy`'s loop. Nothing calls it.
- `$A1E6` (`floor_off`), the sixth entry of `more_shapes`' table at
  `$75EF` (`$75F9`); no room's record asks for it.
- Bank 4 `$C000`-`$C010`: the driver's jump table and `stop_tune`
  (above).

## The listing's error rate

A sample of 65 of the listing's 757 comments, seed 20261212 (`sample.py
draw`; five of them from the 125 rooms' records one script wrote, 60
from the 632 written one by one), checked by a fresh checker on
claude-opus-5-5 with `kit/skills/core/60-verify/checker.md`: 19 wrong in
a detail and none wrong in the main claim, every finding confirmed
against the code. That is 29 % (95 % interval 20 % to 41 %), 26 %
weighted by the strata (none of the five room records was wrong), well
over the mark of 2 in 60; the checker may have missed some. What was
wrong: the meaning of a byte or bit taken from one use (bits 6 and 7 of
an object's `$20`, which mark its box cut at the room's edge, read as
"being knocked"; bit 1 of `$02`, falling, read as hurt; `$664B`, the
weapon's number, read as its power; `$6671`, the panel's characters, read
as a frame set; the operand at `$88AE`, the room's number, read as a mark
of rooms with their own colours); `final_room_in` described as moving the
final room's data in, where it moves the panel's strings out; the
arpeggio table's header byte read as a step; a register pair's row and
column swapped (`box`); entry numbers off by two (`walls_across_5`); the
trap's animation named for what it catches; and where a rubble room's
`$37` and `$43` go. All 19 were corrected, and with them the comments
elsewhere that said the same (`hiro_free`, `head_probe`, `set_tune`,
`final_room_out`, `thing_templates_1` and `_2`, `alive_bits`, now
`off_room`), and four the checker found outside the sample
(`layer_patterns_data`, `rubble_rows`, `meter_bar`, `draw_object`). The
listing has not had a full audit.

After the sample, the widgets of the Map, Graphics and Discoveries tabs
showed two more comments wrong, and both were corrected: `animate`,
where a creature with no list of frames shows its frame `$0A` held for
`$0C`, and `rubble` (`$A039`), which draws the surface's open sky over
rubble, read as a cave's roof and floor.

## Live tests

The Play tab is a port: every routine of the game written again in
JavaScript (`port/src`) and held to the game's own code by
`kit/spectrum/lockstep.js`, the game running on the kit's 128 beside it,
compared pass by pass and frame by frame (every bank, `$7FFD`, the AY's
registers and the writes to the ULA and the AY).

- Recorded play: 293 moments of play saved in `work/states`: 164 from
  four long sessions with made-up input (`port/test/sessions.js`), and
  129 with Hiro put in each room of the map by the game's own
  `enter_room` (`port/scripts/room-states.js`), so that every room's
  creatures run. Each is run on for 1,000 passes with the sessions'
  player.
- The forced scenarios (`port/test/forced.js`), the paths play seldom or
  never reaches, each in lockstep and each reaching every target it names:
  the title left for six rounds of its attract mode and score pages;
  climbing on, up or down and off a ladder in five rooms; game over with
  a high score, the name SLOPPY entered with a letter rubbed out, and the
  next game started from the cheat's key 3 and from no key; the final
  room won, its picture dissolving, the end message, the high score and
  the title; the three doors guarded by a Medusa-type opened; the last
  letter of EXTRA, the last of BONUS, and the Fireblade's sixteenth piece.
- Routine by routine (`port/test/t-*.js`, `check.js`): each routine run
  alone on the game's code and on the port from the moments the
  sessions call it, all memory, every bank and the chip writes compared;
  `t-reward.js` with every type of thing and the panel set so that each
  word and the Fireblade complete.
- `test_play.js`, beside the page, runs the published page in node in
  CI: the menu, the title and its music, a game started, Hiro run, jumped
  and striking, and P pausing.

### The other tabs

Each tab's widgets run the port's own files, the same bytes as
`play.html` (`kit/scripts/port_check.js`, `sameBlock`), and each has its
own test beside the page, run in CI on the listings and the ROM excerpt
alone:

- `test_maps.js` (Map, and the Discoveries tab's SLOPPY rooms): each of
  the 127 rooms entered by the port and by the game's own `enter_room`
  (`$95C3`) gives the same screen and the same lists of things and
  creatures, 127 of 127; the doors' rooms and the sixteen rooms with a
  piece of the Fireblade are read from the same bytes.
- `test_graphics.js` (Graphics): the 360 frames of the 23 sets unpacked
  by the page as by the port's `unpack`; each set's count against where
  the next begins; the creatures' kinds against the rooms' lists; the
  six screens of the 128's story against `intro_pages` run on the
  game's code.
- `test_music.js` (Sound): the page's player
  against `sound_requests` on the game's code, every write to the AY,
  call by call: tune 0 for 8,509 calls, tune 1 for 10,104 and tune 2 for
  146, the same; each of the 14 effects the same, and silent after.
- `test_frame.js` (How it works, one frame and the combat meter): the
  first frame of a game from `start_game` to the second pass of
  `main_loop`, 0 of 49,152 pixels and 0 of 768 attributes different;
  the meter's widget against `frame_timers` for 1,080 settings (rate 1
  to 3, least 0 to 16, fire held 1 to 40 fiftieths), the same blow and
  meter each time.

