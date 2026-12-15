# Tir Na Nog — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.
*Lockstep* marks a fact the JavaScript port reproduced pass for pass
against the game's own code (`port/test/lockstep.js`, 518 saved states).

## Build

The original Gargoyle Games tape of 1984 (`orientation.md`). No version
text or build number is in memory; the save header's type and name are
"TNN" and a letter the player gives (`save_vars` $8EAB).

## Memory layout

| Thing | Where |
|---|---|
| The BASIC loader's stack (CLEAR 24099) | below $5E24 |
| View and hero group, jump table | $5E24-$6CFB |
| Drawing group, jump table | $6CFC-$7B0B |
| Creatures and objects group, jump table | $7B0C-$891B |
| Text, doors and options group, jump table | $891C-$9033 |
| Shape table, 256 entries of 4 bytes | $9034-$9433 |
| Shape bitmaps, 201 shapes | $9436-$DF7E |
| Main group, jump table (start, blit, hidden treasure, creature lists) | $DF82-$DF8D, code $F395-$F535 |
| Variables | $DF8E-$E00F |
| Area table, 23 records of 26 bytes | $E010-$E265 |
| Area names | $E266-$E389 |
| Substituted shapes | $E38A-$E3E7 |
| Scenery, buildings, paths and the Sidhes' records | $E3E5-$EF14 |
| Cells of the loose objects' lists | $EF15-$EF90 |
| Objects | $EF91-$F34A |
| Hidden treasures | $F34B-$F394 |
| Play buffer, 64 lines of 34 bytes | $F608-$FE87 |
| Font block (CHARS = $FC00) | $FD00-$FFFF |

## Timing

- `main_loop` $F489 runs one pass every fourth frame (12.5 passes a
  second), timed by FRAMES ($5C78); the ROM's interrupt counts it.
  *Lockstep.*
- A pass: `blit` $F429 copies the buffer to the screen's middle third,
  `erase_hero` $80D0 takes the hero off, `sky_motion` $7BDF moves the sky,
  `hero_step` $65BF does the rest. Between passes the loop reads keys 6, 5
  and 4.
- The wraith is drawn only while FRAMES is below $33 and the high byte is
  even: 51 frames of every 512 (`wraith` $88C7). The shifter's shape follows
  FRAMES modulo $4000 (`shifter` $7A64).
- A message stays 45 passes (`message` $89AF); a face's line stays 200
  passes (`face_says` $6C2F).

## Controls

`read_rows` $76F8 reads all eight half-rows; `read_controls` $770D turns
them into the control byte $DFBA:

| Bit | Keys | Does |
|---|---|---|
| 0 | X V N SYMBOL SHIFT | walk right |
| 1 | Z C B M | walk left |
| 2 | A D G J L | turn the camera one way |
| 3 | S F H K ENTER | turn the camera the other way |
| 4 | CAPS SHIFT, SPACE, 1, 0 | thrust |
| 5 | Q E T O U | take |
| 6 | W R Y I P | drop |
| 7 | 2-5, 9-6 | choose an object; 2 and 9 together cancel |

`main_loop` reads 4 (walk-on switch, `walk_on` $DFB1), 5 (pause) and 6
(options) on the half-row $F7FE and $EFFE, with no SYMBOL SHIFT.

## Register census

The game's only port is $FE (`IN` and `OUT` taken from every decoded
instruction; nothing else is read or written).

| Port | Instruction | What the game does | Routine |
|---|---|---|---|
| $FE in | `IN D,(C)` | the eight keyboard half-rows | `read_rows` $7700 |
| $FE in | `IN A,(C)` x6 | keys 4, 5, 6 between passes | `main_loop` $F4BD-$F4ED |
| $FE in | `IN A,($FE)` with A = $7F | SPACE after a save or load: give up | `load_block` $8FDE |
| $FE out | `OUT ($FE),A` | border black | `clear_lower` $7C45, `options` $8ED6, `load_block` $8FD9 |
| $FE out | `OUT ($FE),A` with $0F | border white, MIC bit set, before LD-BYTES | `load_block` $8FD2 |

The beeper is driven only through the ROM's BEEPER at $03B5. No joystick
port (Kempston $1F, Sinclair through $FE half-rows 1-5 and 6-0 aside) is
read as one: the "corner" and top-row keys are read as keys.

## Graphics

- The scene is drawn into the play buffer and copied to the middle third
  of the screen (rows 8-15); the top third is the sky and horizon, the
  bottom third the panel.
- A column of the scene is drawn by `draw_column` $6F22: scenery, the paths
  that cross the hero's, his own path, buildings and loose objects, each
  XORed in at a height set by its distance (`draw_object_col` $6DE8).
  Walking draws one new column every second unit and shifts the buffer
  four pixels (`scroll_step` $5ECF). *Lockstep.*
- Shapes: the table at $9034 gives each an offset from $9436, a height in
  cells and a width in bytes; bit 7 of the width says which way the
  bitmap faces now, and `flip_shape` $751F mirrors it in place when it is
  needed the other way.
- The hero is drawn over the scene with a mask (`pose_masks` $7F87):
  what lies under him is kept, cut by the mask and his picture ORed in
  (`draw_hero` $7FAA). With the torc chosen, the OR at $80BC is replaced
  with two NOPs and only the hole is drawn.
- Outdoors the horizon is the sky's colours for the camera's side
  (`sky_colours` $6352) with shapes $D1-$D6 drawn on it; it moves one
  pixel a step, a quarter of the view's speed. Indoors the wall's top
  (shape $D1) moves four pixels, with the view.
- The game's font: characters from Q are its own (Q to ` are ogham
  strokes, a to z its lettering); below Q, `print_char` $8CFE prints from
  the ROM's font.

## Mechanics

- Areas: 23 records ($E010), each with scenery, buildings, two path lists,
  the cell of its loose objects, a rotation, the record of its Sidhe (read
  and moved in place), horizon, sky and ground colours, four neighbours, a name and a table of substituted
  shapes. Rooms behind doors use the templates at $893D (area $32) and
  passages $894D (area $33).
- Positions are in units of four pixels; records keep them halved. An
  area runs from 5 to $1FB units; past either edge `cross_edge` $61B8
  moves to the neighbour. *Lockstep.*
- Objects: x/2, y/2, shape, flags, link, name and description. Flags:
  bits 0-1 strength, bit 2 keeps the wraith off (the book), bit 3 undoes
  the torc (the cauldron, the crystal), bit 4 digs (the spades,
  the halberd, the feather), bit 5 sends the Sidhe home in the Forest of
  Cern (the harp), bit 6 keeps the description off the panel until the
  object is dropped at Cnoc Suil (area 13), where it is not put down but
  vanishes and its description is printed (`drop_object` $7E90: the four
  stones, quartz, feldspar, mica and flint, whose descriptions are
  riddles), bit 7 shows the hidden doors (the crystal).
- Doors: 12-byte records after a building's pieces; +5 is the shape of
  the key that opens it (`exits` $89E0). Doors drawn with shapes $38 and
  $40 carry a sign: the character $60 + (the key's shape - $8C) of the
  game's font, so the door the honeycomb opens shows b, the bones' door x,
  the ring's door o (a ring) and the ice's door | (a snowflake)
  (`column_buildings` $722A). *Lockstep.*
- Hidden doors: seven doors have bit 7 of +4 set. `column_buildings`
  $722A draws each of them as plain wall unless a carried object has flag
  bit 7, which only the crystal (shape $7C) has. The door still goes on
  the list of doors stood by ($DFF9, $DFFB) before that test, and
  `exits` $89E0 never reads bit 7, so the hero walks through a hidden
  door without the crystal when he carries its key (live test below).
  The seven: Forest of Cern $E6F4 (key the pin, into a room), Plain of
  Lies $EAAC (no key), Tir Clachan $EC2F (key the book, whose
  description reads "ciuin, clachan"), Slige Warrens $EB1F (key the
  daisy, a passage), Ruad's Retreat $EE1C (no key) and $EE31 (key the
  crystal itself, to the Plain of Lies), and the nameless area 20
  $EE9E (no key, to the Reading Room).
- Shared maps: the Plain of Lies, Lon Liath, Tir Clachan and the Slige
  Warrens (areas 4, 6, 7, 8) point at the same buildings, scenery and
  paths, with rotations 0 to 3; areas 2, 3, 9, 10, 11, 12, 14 and 15
  share a second set. Scenery is tagged with an area (flags bits 0-5)
  or 0 for every area sharing it, and doors with +6 the same way; the
  tables at +22 and +24 of the area record swap shapes per area
  (`swap_shape` $6DC0). *Lockstep.*
- Death: a creature sets `reform` $E003 and the hero's shade re-forms at
  the gateway, dropping everything (`reform_step` $690A).
- The Sidhe (`sidhe_move` $82F6) runs the paths towards the hero's
  segment, calls "sidhe!" within 20 units and kills within six; a thrust
  with a strength of 2 or more stuns it (`sidhe_struck` $826E).
- Hidden treasures (`hidden_treasure` $F395, table $F34B): with the camera
  looking along X and the hero within five units, the first object on his
  carried list (the last one picked up) is asked for when it has flag bit
  4; put down there, it is taken and the treasure appears: the half torc,
  Calum's hammer, the stone of Fal, the oak leaf.
- The seal (`seal_stone` $8DB6): the objects put down before it cut the
  letters "o", "g", "a", "m" (Nuada's sword, Lugh's spear, the stone of
  Fal, the cauldron); Calum's hammer then completes it and "gu leir"
  flashes (`seal_flash` $6CCC). The ogham stone (`ogham_stone` $8DFC)
  takes the bottle, the candle, the bucket and the goblet for "nene".

## Data tables

See the memory layout; every table is described in the listing.

## Text

The game prints with RST $10 through `print_char` $8CFE, which points
CHARS at the ROM's font ($3C00) for codes below $51 and at the game's
($FC00) from $51. Texts end with ^ ($5E); + starts a second line. Codes
are ASCII, with the ROM's control codes (AT $16, INK $10, PAPER $11,
BRIGHT $13) for position and colour.

String sweep (`kit/cpu/strings.py`): the options texts ($8EDB-$901A), the
area names ($E266), the creatures' calls ("cernos!", "dhomnuil!",
"nathair!", "sidhe!", "gu leir", "treasure", "locked"), the faces' lines
($6B65-$6C2C) and the objects' names and descriptions ($EF91-$F394). One
scroll's text, "UVWXYYVWXZ[\]Q__", prints in the ogham strokes; another
reads "ykwbik mk koibr qehi eixvq hbtxvq".

## Sound

Six short beeps through the ROM's BEEPER ($03B5): the area's name (10
cycles, HL $15E), the shade re-forming (10, $FA), a face starting to
speak (5, $154), taking an object (5, $320), dropping one (5, $190) and a
message (5, $2BC). No music; the tape loads with the ROM's tones.

## The listing's error rate

Sample 1 (seed 1984): 60 of the listing's 638 comments, drawn by
`sample.py` and checked by a checker on claude-opus-5-5 that wrote none of
them. 7 were wrong (11.7 %; 95 % interval 5.8 % to 22.2 %), over the mark
of 2: one wrong outright, the record the area table points to at +11,
which is the area's Sidhe and not a speaking face (with the other seven such
records and the variable at $DFEA); six wrong in a detail: a label one
branch early ($6B7A), which crossing-path pass hides which part of the
hero's path ($70EE), the routine that writes a passage's length
(through_door, not exits, with the four other comments that said the
same), the hero's heading (in the camera's frame, not the compass's), an
empty path list described as holding paths (with the three other empty
lists), and which carried object a hidden treasure asks for (only the
first on the list). All 7 were corrected, with the others that said the
same thing. An audit of every comment is recommended.

## Live tests

- The port's lockstep: 518 states from scripted play (walking, every
  creature, the faces, digging, the treasures, the ogham stone, the
  edges), each run 150 passes against the game's own code, all
  identical.
- `test_play.js`: the published page's machine against the game's code
  for 1,500 passes, a save to tape and a load back, and the page's pace
  against the game's.
- The serpent in Ceardach Calum (area 2), from (420,200) with the camera
  at 0, walking towards it (X): killed at frame 157 with the daisy
  carried, with the daisy chosen, and with nothing carried. Walking away
  (Z): no death. With the whole torc chosen he walked to Y 320 and the
  serpent stayed asleep; with the half torc chosen, or the torc chosen
  and the cauldron carried, he was killed. Scripts on the kit machine
  running the game's code, 15 December 2026.
- The hidden door in the Slige Warrens ($EB1F, at 222,234): from
  (222,242) with the camera at 0 and Z, or at 2 and X, with the daisy and
  no crystal, $E004 became 1 at once and he went into the passage
  (422,268). Without the daisy nothing happened. Rendered with the port,
  the door shows as wall, and as a door with $DFCE bit 7 set.
- The hero's walking cycle: poses 1 to 14 in turn, one a pass; when he
  stops, 4, 15 and 16.
- The room behind the snowflake door ($EB84, Slige Warrens, key the ice):
  walking it to its end stops the hero at Y 193 (the room's path runs 100
  to 196); the take key from all four camera sides takes the sting (192)
  and never the scorpion ($F17D, at 204, with no name).
- The face of Cern (room behind $E6B0): carrying the antlers to Y $84
  and dropping them leaves the harp on the room's list in their place,
  and the gift's flag byte ($6A41) is cleared.
- Cnoc Suil: the quartz dropped there leaves no list, carried or lying,
  and the panel shows "words of power / in a shower"; dropped on the
  Central Plain it lies on the ground.
- Key 4 alone, and SYMBOL SHIFT with 4, both turn $DFB1 (walking on) to
  2.
- The daisy's route: through the hidden door $EB1F with the daisy, the
  passage comes out in Ceardach Calum at (428,268). Turned to the camera
  0, the serpent woke at once (Y 268, 24 from its line at 244); walking
  to Y 264 and taking the cauldron, then standing 600 frames or walking
  away (X), he was unharmed; walking towards the serpent (Z), killed at
  frame 40.
- The guardian in the red room behind $EA2F (Plain of Lies, floor colour
  2): walking in to Y 193 and back to the door, with a sword only, or a
  sword and the sapphire, amethyst, emerald or diamond, $E003 ran $14 to
  $1D and then 2 (killed, the objects gone); with a sword and the ruby
  ($2A), $E003 ran $0A to $11 and he walked out carrying both.

