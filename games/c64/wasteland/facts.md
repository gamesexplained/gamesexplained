# Wasteland — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

The game is in 64 parts (`orientation.md`, "The parts"): a resident
engine, the programs loaded over it, nine tile sets and 42 maps. What is
true of one part is in that part's own `parts/<id>/facts.md`, with that
part's addresses. This file holds what spans the parts, and names the
part beside every address it gives: "engine `$25BD`" is the engine's
routine at `$25BD`.

## Build

- The Electronic Arts release on two double-sided disks, four sides,
  with the boot files `PRODOS` and `2.0` on sides 1 and 3 and the game's
  data in raw sectors on all four (`orientation.md`, "The image").
- Written by Alan Pavlish: the start-up's bar reads "Start Utils
  Written by Alan Pavlish" (startup `$81AD`), and its packed text
  "Electronic Arts and Interplay Productions proudly present" and
  "Copyright 1986-88 Interplay Productions." (startup `$84BE`,
  `$8505`).
- The full credits are inside the game, as a poster in map 33: message
  92 of its text block (map-33 `$514F`) reads "A computer software
  poster reads, "WASTELAND!"" and lists programming, design, maps,
  graphics, general help and playtest, 26 credits to 20 people, ending
  "Rated PG-13. Coming soon to a theatre near you." It is one of four
  messages on one wall square (column 20, row 25, class 11), each bump
  showing the next: 91 "Coming soon, "The Radheads!"", 92 the credits,
  93 and 94 two more films, then 91 again (*live*). Map 1's message 26 is a
  gravestone: "Ken St. Andre, 4/28/47--4/28/87." (map-01 `$4300`), shown
  on the graveyard's square at column 27, row 24 (*live*).
  The string sweep of every program part and the decoded text of every
  text block (the 52 blocks' 4,920 messages, 478 the programs' and 4,442
  the maps') find no other credit: the start-up's lines above are the
  only others that name a maker.
- Five people the poster credits are named elsewhere in the maps' text,
  each message shown by squares of its map as it loads (the squares'
  records, read with the Maps tab's port):
  - map 13 message 70, on six wall squares: a wanted poster for Nishan
    Hossepian, "for crimes against computer software";
  - map 33 message 27, at column 7, row 27: "Bill Dugan,
    Representative, Temple of Blood.";
  - map 34 message 76, a wall at column 24, row 13: "Chalked on the
    wall: Dugan, B -- Rad overdose / Christensen, C -- Anthrax / Gonif,
    T -- Cirrhosis";
  - map 38 message 90, a wall at column 1, row 12: a poster of a man
    typing at a computer, "STANCE THE GREAT MAP MAKER";
  - and Ken St. Andre's gravestone, above.
- Side 3 holds an older build of the start-up at track 4, logical sector
  16 (entry `$7E06`, against side 1's `$7F2A`; 2,766 of its 4,096 bytes
  differ), and its own boot sector, named "A JERKVISION PRODUCTION". Its
  credits read "Copyright 1986,87 Interplay Productions." where side 1's
  read "1986-88", and where side 1's start-up calls its title sounds,
  side 3's calls three `RTS` stubs (`$7E03-$7E05`) and writes no SID
  register. Booted, side 3 cannot run: its `2.0` loads side 3's track
  34, logical sector 10 to `$0200-$30FF`, where side 1 has the engine
  and side 3 has other bytes, and the first raster interrupt after the
  hand-over goes through engine `$04F9` into them and halts the
  processor on a `JAM` at `$2931` (*live*). Run over side 1's engine
  instead, with side 3 in the drive, it shows a title picture it unpacks
  from side 3's track 3 and stops at "Computer defense initiative
  activated." (*live*, `reference/side-3-start-up.png`).
- Leftovers: three loads carry copies of other programs' bytes past the
  end of their own code, assembled for other addresses.
  - The Ranger Center's `$8600-$8FFF` is the radio program's
    `$7E00-$87FF`, all 2,560 bytes.
  - The radio's `$874B-$87FF`, and so also the Ranger Center's
    `$8F4B-$8FFF`, is the game's `$874B-$87FF` except two operand bytes
    (`$87B4`, `$87B9`), each 4 lower than the game's: a copy from a
    slightly different build of the game.
  - The start-up's `$860B-$86FF` is the engine's `$0A0B-$0AFF`.

## Memory layout

In play (`parts/game/work/play-map.vsf`), with `$01` = `$35`: all RAM
but the I/O area, both ROMs out.

| Range | What | Part |
|---|---|---|
| `$0000-$00FF` | the engine's zero page; `$02-$0F` are saved with the game | engine |
| `$0200-$30FF` | the engine: two jump tables (`$0204-$044E`, `$04CF-$0504`), its code and its text block (`$29E4-$30FE`) | engine |
| `$3100-$33FF` | the item table: eight bytes an item | game |
| `$3400-$59FF` | the map the party is in: class layer, number layer, record, lists, text and code | map-*nn* |
| `$5A00-$5AFF` | the sector buffer | engine |
| `$5B00-$5BFF` | tables and work space the boot file copies from its `$C17B`, among them the menu bar's text at `$5BAB` | engine |
| `$5C00-$5FFF` | the screen matrix: the bitmap's colours | engine (output) |
| `$6000-$7DFF` | the bitmap, 24 character rows | engine (output) |
| `$7E00-$C5FF` | the program in play: the game, or the start-up, the utilities, the Ranger Center, the radio or the death screen | each its own part |
| `$C600-$C9FF` | the font, the track table `$C930`, the key table `$C953`, the sound player `$C993` and its three sounds | engine |
| `$CA00-$CFFF` | a module, the party-order program, or a picture unpacked for the picture window | module-*n*, order |
| `$D000-$DD7F` | the tile set, in RAM under the I/O area | tiles-*n* |
| `$DD80-$DDFF` | the map window's scroll copy, in RAM under the I/O area | engine |
| `$DE00-$EDFF` | the tile layer of the map, one byte a square, under the I/O area and above it; from `$E000`, a picture asked for with bit 7 set (engine `$2631`) | map-*nn* |
| `$EE00-$F3FF` | cleared by the start-up (startup `$7F3D-$7F55`); the game keeps four 376-byte records from `$EE00` (game `$BBC7`) | engine |
| `$F400-$FBFF` | the game state: party tables, saved zero page, line buffer, character records from `$F500`, written to the disk as the save | engine |
| `$FC00-$FFFF` | the fast loader's computer side, and the hardware vectors in RAM | engine |

The bitmap's 25th character row would be `$7E00-$7F3F`; with `$D011` set
to `$37` (24 rows, startup `$7F55-$7F57`) it is hidden, except that
screen_shake's random vertical scroll (engine `$077A`) brings its top
lines into view for a moment, and the programs load from `$7E00`.

## The disks and the loader

- Every read and write goes through the fast loader (engine `$FF00`),
  installed by the boot file. It moves whole 256-byte sectors with no
  link bytes: a file is a track, a logical sector and a page count, and
  logical sectors run down from there.
- Logical sectors map to physical ones by a table per speed zone: on
  tracks 1-17 logical *n* is physical 10*n* mod 21, on 18-24 8*n* mod
  19, on 25-30 7*n* mod 18, on 31-35 6*n* mod 17 (engine `$FFD3`,
  `$FDEA`, `$FDD8`, `$FFE8`).
- After logical sector 0 the loader goes on to the track below, skipping
  track 18, at the logical sector the table at engine `$C930` gives for
  that track (engine `$FD0B`). The table is laid out as if indexed by
  the track number less one, and is indexed by the track number: track
  17 is entered at logical sector 0, track 24 at 17 and track 30 at 16,
  below their top sectors of 20, 18 and 17. Files are laid out on the
  disks by the same rule: maps 0, 2, 5, 11 and 19 cross one of those
  tracks, and each loads the sectors the rule names, not the ones a full
  track would give (the 42 maps loaded by the game's own `enter_map`
  compared with the image read both ways). The game writes through the
  same routine.
- Directories are on tracks 34 and 35, 64 four-byte entries a sector,
  the fourth byte the side that holds the file (engine `$2790`).
  - File directories, track, logical sector, pages and side: maps
    T35/L14, item tables T35/L15.
  - Stream directories, a start byte, a count of sectors from the base
    track and sector in the directory sector's last two bytes, a count
    of input pages and the side: modules T34/L16, map streams T35/L13,
    tile sets T35/L12, pictures T35/L10 (engine `$2759`).
  - Every side carries every directory. A file stored on several sides
    is read from the side in the drive; one stored on one side is asked
    for by its number (engine `$27C3`).
- Packed streams are unpacked by code the engine loads over the third
  of the font's four pages, `$C800` (glyphs `$60-$7F`, the lower case),
  from T35/L16 for each unpack and replaces from T35/L11 afterwards
  (engine `$0524`).
  T35/L11 holds the same 256 bytes as the third page of the font's own
  file, four pages from T34/L14 (engine `$C800`).
- A disk error prints "I/O ERROR" or "Write protected", then
  ". (RETURN)", on row 23, and RETURN, space or back-arrow retries;
  nothing gives up (engine `$280C-$283E`).

## Play disks and the side check

- Each side's identity is the last three bytes of T35/L8: `$D7 $CC`
  *side* on the masters, `$00 $CC` *side* on copies (`orientation.md`,
  "The play disks").
- The side check (engine `$1897`) reads T35/L8 and wants its byte `$FD`
  to equal `$ED`, its byte `$FE` to be `$CC` and byte `$FF` the side
  asked for; until they are, it prints "INSERT SIDE *n*. (RETURN)". `$ED`
  is 0 in play, so the masters are refused (*live*). The start-up sets
  `$ED` to `$D7` only around the check of side 1 before it loads the
  utilities (startup `$81E4-$81ED`), which is how Copy reads the masters.

## Saving and the persistent world

- Each map is written back to its own sectors when the party leaves it
  (engine `$2856`, from `$25BD`); a map entered by a number from `$80`
  up (the generic maps 5 and 11) never is (engine `$2858`).
- `save_game` (engine `$18EA`) copies zero page `$02-$0F` to
  `$F478-$F485`, sums `$F400-$FBFF` into one byte (engine `$1918`: for
  each page and *Y* = 0-254, the sum plus the byte, then plus *Y* and
  the carry out of that first addition; the carry out of the second is
  dropped, and byte 255 of each page is left out), keeps the sum at
  `$F4FF`, scrambles bytes 0-254 of every page by EOR with (2*Y* mod
  256) EOR the sum (engine `$1944`), writes page *n* to T35, logical
  sector 7-*n*, and unscrambles. The key is the byte at `$F4FF`, saved
  in clear. The start-up reads the eight sectors back, unscrambles them
  and compares the sum (startup `$830E-$832D`), but a sum that does not
  match is accepted: every byte is EORed with twice its offset again,
  which leaves it as stored EORed with the key alone, and the start-up
  goes on with no message (startup `$832F-$834C`). So a save written in
  clear with a key of 0 loads as written, unless the sum the start-up
  forms from it comes out 0. *Live*: member 1's cash set
  to 12,345 in play and saved with S and Y; the eight sectors read off
  the disk image afterwards are this rule applied to memory as the save
  began, all 2,048 bytes, with the key `$6B` the sum as the code forms
  it.
- `save_game` has no side check, so a save lands on the side in the
  drive. It is called by Save (game `$8820`, after asking for side 1),
  by Radio (game `$8802`, before asking for side 1), at the end of every
  map change (engine `$2600`), by modules 1 and 3, by the Ranger
  Center's Start and by the utilities.

## Leftovers and the ending

Run on the committed listings by `test_leftovers.js` unless a line says
live.

- The countdown (game `$82B5-$82DF`) is tested on every pass of the main
  loop: armed flag `$F4F9`, the 24-bit count `$04-$06` less its value at
  arming `$F4FA-$F4FC`, at least 240. Then save_map and action `$84`,
  which loads module 4. No map is tested. A step is worth the units in
  byte `$36` of the map record and puts bytes `$34/$35` on the clock: 1
  unit and 15 seconds on 28 indoor maps, 2 and 30 seconds on ten, 16 and
  four minutes on the world map; maps 38 and 39 count 4 units for two
  minutes, map 40 counts 4 for 30 seconds.
- Module 4 (`$CA00`): sets bit 0 of byte `$4B` in every record
  (`$CA00-$CA1C`), which the radio pays out (radio `$7EBC-$7EFD`).
  Picture 0, the base, with channel 1 held (`$CA27`); the shake; channel
  0 off and channel 1 on (`$CA54`); message 1 in four screens. The kill
  loop (`$CA69-$CB16`) takes every party whose table byte `+$0A` is 16
  to 20: picture 1 for each member, CON 0, "*name* was killed in the
  blast.", remove_member, which closes the gap in the records. With
  survivors: the hilltop (`$CB19`), picture 2, messages 6, 4, 5, and 3
  only when `blast_victims` (`$CB9D`) is not 0. With nobody left:
  messages 6 and 3 in the text window, then the death program. Either
  way the world map's column 2, row 3 becomes class 4, number 2
  (`$CBBA-$CBE2`), message 26. The party being led keeps the lead if it
  lived; otherwise party 0 of the survivors takes it.
- Live, 14 November 2026, from a saved game with `$F4FA-$F4FC` set to the
  count less 240 and `$F4F9` to 1: everyone off the base (hilltop, no
  deaths, play goes on under the picture until a key); three on map 17
  and one in Quartz (three named, hilltop with message 3, play goes on);
  everyone on map 17 (messages 6 and 3, then the Grim Reaper).
- The ending's three pictures are unpacked at `$3400` (module-4 `$CCE5`),
  not through the picture directory. `reference/wasteland-pictures.js`
  carries the bytes found there at `$CCE2`: 3,309, 4,168, and 4,038 bytes.
  The hilltop's header byte 2 is `$20` by then (`$CCD7`).
- Map 17 holds check records 0 (`$3AB7`), 2 (`$3AD1`), and 7 (`$3B1A`),
  and exit 11 (`$3C79`, two squares west of its square), which name each
  other: check 2 passes a party of exactly 2 to check 7 (Acrobat at 3 or
  AGL at 4, used; a fail is 4d6), and sends any other to check 0 (item
  54, the rope, used). No square holds them and no record a square leads
  to names them. Check 0's failure line, message 15 "That is not long
  enough. You need another plan...", was not printed by a Use of another
  item, which printed the game's "That doesn't seem to work."
- Map 17's plain squares of rows 8 to 14, 154 of them, all carry the
  number 255. Map 17's remote change 3 (`$3CE6`) is on column 31, row 0:
  "A rope from above hangs down here.", through exit 7 to column 15, row
  18. Whether a party can walk to it is not known. Exit 12 (`$3C7E`,
  to map 20) and map 16's exit 9 (`$3D05`) are on no square.
- Map 9's exit 5 (`$3D7C`): message 37, the Old Man's walk, to column
  25, row 29 of the same map; on no square and named by no record.
- Map 1: exits 21 to 84 enter map 5 as numbers `$80-$BF`; 30 are on
  squares. Exits 2, 9, 12, and 15 lead to map 1 at columns 57 to 62, on a
  map 32 across, and are on no square.
- Messages that no record a square leads to names, and no `LDA #` in the
  map's code loads: map 13's 20 and 45; 16's 4 and 28; 17's 10, 11, and
  12; 20's 52; 29's 1; 49's 16, 39, 49, 50, and 59.
- Map 23's check 25 (`$3CAD`), on columns 25 to 28 of row 11: flags
  `$C0`, tests AGL at 5, cash below 16, Acrobat at 4, effect CON −8, for
  the party's first member. A cash test passes or ends the member's
  tests (game `$8E73-$8E83`), so Acrobat is never tried.
- A fight's keys (game `$B4BD`): space, H, A, W, R, E, L, U, S. Space
  shows the map view until a key (`$B489`); S is Attack with the group
  list always shown (`$B4A0`). The prompt names neither.
- The utilities' print_report (`$844A`) is the target of no instruction
  or table word. Run with send_report (`$8602`) stopped, it builds 33
  lines a character from `$9000`. An item's name stops at the plural
  mark `$0A` (`$8704`), so "Knife" prints as "Kni"; a character with no
  armour prints "Armor Equipped: Fists". Messages 9 and 42, about a
  printer card's slot, are printed by nothing.
- Map 26's number layer holds what its editor's memory held, wherever a
  square is class 0: 2,200 non-zero bytes on the 2,345 such squares of
  rows 1 to 47, columns 1 to 62. Row 1 from column 2 is the routine the
  C64 game has at `$9A65` (Disband's question about an NPC), with its
  absolute addresses `$2223` lower, its messages 4 higher, and other
  entry points (`$6159` for game `$7F50`, `$0825` for `$022F`, `$089A`
  for `$02C6`). From row 32 the code uses Apple II addresses: `$C000`,
  `$C010`, `$C008`, `$C009`, `$C083`, `$C016`, and `JSR $FDED`.
- Apple II leftovers in the C64 programs: `BIT $C010` at game `$88FF`
  and `$8A31` and utils `$82B3`; game `$C5B3-$C5FF`, 77 bytes of Disk II
  code that nothing reads or calls.

## The maps

- A map in memory is two areas. From `$3400`: the class layer, a nibble
  a square, the high nibble for an even column (engine `$0953`); the
  number layer, a byte a square (engine `$098E`); then the map record,
  at `$3A00` on a 32 x 32 map and at `$4C00` on the four 64 x 64 maps,
  0, 12, 22 and 26. From `$DE00`: the tile layer, a byte a square
  (engine `$0B06`), unpacked from the map's stream.
- The record begins with a `$5C`-byte header: address words for the
  packed text (engine `$1E4F`), the monster names and records (game
  `$9E76`, `$9EA4`), a list of records for each square class 0-15
  (engine `$09B8`), the map's own routines (game `$885C`) and its
  non-player characters (game `$A424`); then the size (`+$2C`, engine
  `$25D3`), the chance of a random encounter after a step (`+$2F`, game
  `$B017`), the tile set (`+$30`, engine `$25EE`), the tile drawn off
  the map (`+$33`, engine `$0B5E`), what a step costs (`+$34` and `+$35`,
  a fraction of a minute and minutes, and `+$36`, ticks of the elapsed
  count, game `$AF32-$AF72`), and 37 message numbers for the phrases of
  combat (`+$37-$5B`, game `$BCE1`, `$BCE5`).
- A square is a class and a number. When the party moves into it or
  arrives on it, its class's handler (game `$ACF3`, a table of 16 words)
  runs on the record that word *number* of the class's list names
  (engine `$09B8`): class 1 shows a message, 2 tests the party (skills,
  attributes, items, cash, party size), 3 and 15 are encounters, 4 shows
  another tile and a message, 5 is loot, 6 an action, 8 a question, 9
  radiation, 10 an exit, 11 a wall that shows its message when walked
  into (game `$915E`), and 12 changes other squares. Classes 0, 7, 13
  and 14 do nothing, and no map uses 7, 13 or 14.
- Radiation shows only at night: a class 9 square is drawn as tile 8,
  the radiation sign, from 18:00 to 05:59, and as its ground the rest of
  the day (engine `$0B80-$0B8A`; *live*). Tiles 0-8, the party, the
  creatures, the loot bag and the sign, are the same bytes in all nine
  tile sets as they load (the nine sets compared byte for byte); maps 0
  and 26 exchange tile 7's bytes with the jeep's or the train's for
  their rides (map-00 `$4FCD`, map-26 `$4EF9`).
- Whether armour stops radiation depends on the square's message
  number. The radiation handler sets `$A0`, "ignore armour", to 1
  (game `$82E7`), but the routine that applies the damage replaces it,
  for each member, with bit 0 of the square record's byte 0 (game
  `$90AF-$90B4`), which is the flag byte of the check squares it was
  written for and the message number of a radiation square. So armour
  counts on radiation squares whose message is even and not on those
  whose message is odd. The radiation records name messages 23 on map
  0, 28, 29 and 30 on map 19, 69, 70 and 71 on map 20, 0 on map 26, 12
  on map 31, and 43 and 0 on map 38 (*live*).
- Records change squares by pairs of class and number (engine `$0A00`).
  An action square's byte `$80` + *n* loads module *n* to `$CA00` and
  runs it; a smaller *n* calls the map's own routine *n* (game `$8845`).
- Nothing checks a list's word before it is used (engine `$09B8`). On
  map 11 the square at column 24, row 13, a wall on the screen, is class
  2 number 2, and word 2 of class 2's list is `$0000`, so its record is
  read from address 0 on: the processor's port registers, then zero
  page. Its flags are the port's direction register, `$2F`, which has
  no checks tested and the move refused; the message it shows is the
  byte at `$0001`, the port, `$35`. So walking into that wall prints map
  11's message 53, "Ah! Fresh air and open spaces once again.", every
  time (*live*). The wall is next to squares the party can walk to from
  the map's exit at column 28, row 0 (a search of the map's classes).

## The portraits

- 75 pictures for the picture window, numbers 0-50, 54-62 and 64-78:
  entry *n* of the directory at T35/L10, or for *n* from `$40` entry *n*
  AND `$3F` of T35/L9 (engine `$2790`). On every side entries 51-53 and
  79-126 are zero, and entries 63 and 127 are each sector's last four
  bytes, which hold the track and sector its offsets count from.
  Sixty-eight pictures are on one side, seven on two to four; where a
  picture is on several sides, its own bytes are the same on each.
- Each was loaded with the engine's own `load_portrait` (`$2631`) in
  VICE, on every side that holds it, and the Pictures and text and Maps
  tabs carry its bytes (`PORTRAIT_BYTES`), from the start of its buffer
  to the last byte the picture code reads. Pictures 0-3
  and 59 are loaded to `$E000`, as their callers ask (`$041C`): the
  doctor (module-0 `$CA15`), the shop (module-1 `$CA1E`), the library
  (module-2 `$CA15`), the Ranger Center (ranger `$7E13`) and the Grim
  Reaper (death `$7E13`). Loaded to `$CA00` instead, they give the same
  bytes up to `$CFFF`. Picture 8 is the radio's (radio `$7EB7`, `$7FA0`)
  and the fights' when no group is in reach (game `$B91E`); picture 11
  the radio's promotion (radio `$7EEB`, `$7FBE`). Every other number but
  37 and 75 is byte 7 of monster records in the maps' tables, 66 numbers
  in all. No code in the 64 parts' listings shows 37 or 75.
- All 75 cover columns 1-11 and pixel rows 16-99, the top of the picture
  window, which `picture_window_open` (`$12CF`) clears down to row 111.
  Twelve use one animation channel, 15 two, 28 three and 20 all four,
  with 2 to 37 frames each, 636 in all. The bytes the picture code reads run from
  the buffer's start without a gap, 630 bytes for picture 64 up to 1,505
  for picture 59.
- A load reads a window of two to five sectors from the entry's start
  byte, and the unpacker decodes all of it, 851 to 1,634 bytes; six
  loads stop at the end of the `$CA00` buffer (`$CFFF`). Each window's
  sectors were read in VICE with the engine's own routines (`$2790`,
  `$FD0B`, `$FD19`), and the page's port of the unpacker turned all 75
  into exactly the bytes the loads wrote.
- Where the next picture's packed bytes start inside a window (67
  pictures), the bytes up to there are the picture's own: they decode to
  the bytes the picture code reads and one more, made from the stream's
  last bits, for 64 of them. For three they decode further, to bytes
  nothing reads: picture 39's 15 read as ASCII "SITIONOMONPR#PR",
  picture 60's are `$08` and 17 zeros, and picture 62's are 199 bytes of
  no structure the picture code uses. For the other 8 nothing in the
  window marks where the picture ends. The pages carry none of these
  bytes past the last one read.
- The engine's picture code (`$0586`, `$05C5`) was run on the kit's 6502
  simulator beside the page's port for every portrait, 400 steps each,
  the bitmap compared after every step: no difference
  (`test_portraits.js`, which needs only committed files).
- Byte 7 of a monster's record is also the index of its pronoun in the
  engine's table at `$5B00`, 79 bytes: 0 he, 1 she, 2 it (game `$9EBC`).
- The GIF a page makes runs from the base frame to the first step from
  100 on where the picture is the base frame again: 100 to 340 steps for
  the 76 pictures (the title 298, the Grim Reaper 340), about 14.5 to 49
  seconds at the 6.9 steps a second measured on the title, and none has
  to stop with a jump.

## Text

- Every program has its own packed text block; the engine prints from
  the one `$43/$44` points at (engine `$1DFB`). The engine's is
  `$29E4-$30FE`, messages 0-169, and `$30FF` is a spare byte.
- A block is a 60-byte alphabet, then a table of words, each the offset
  from the table to a group of four messages, then the groups. Codes
  are five bits, lowest bit first (engine `$291D`): code `$1E`
  capitalises the next letter, `$1F` adds `$1E` to the next code, and
  the code whose alphabet byte is 0 ends the message (engine `$28F4`).
- Control codes in the text (engine `$1F42`, `$1F64`): `$0A` singular
  or plural on the count `$38`, `$0B` the current character's name,
  `$0C` his or her, `$0E` him, her or it, `$0F` the count, `$0D` a new
  line, `$05` and `$06` wait for RETURN, space or back-arrow (wait_return,
  engine `$2501`).

## The paragraphs

Run on the game's code by `test_paragraphs.js` (the engine's, the game's
and a map's listing on the kit's 6502), not in the emulator. What the
booklet's paragraphs say was read from the scan of the paragraph book at
archive.org (`vgmuseum_ea_wasteland-paragraphbook`); the booklet's text
is in no listing and is not committed.

- 83 messages on 21 maps name a paragraph by number, 82 different ones:
  map 27 names paragraph 124 in messages 6 and 70. Map 15's terminal
  cites seven more without the number in the sentence: its message 61 is
  "Read paragraph" and messages 22 to 28 are the numbers 52, 40, 100,
  63, 70, 91 and 101. So the game cites 89 of the booklet's 162
  paragraphs, and 73 are named by no message.
- A question square (class 8, game `$88E3`) of the typed kind holds a
  list of words, and the square takes the pair of the first word the
  typed line equals (`$8944-$8985`). The line holds 16 characters
  (input_line, engine `$1D06`). The maps hold 67 such question records
  with 186 words between them. Map 23's question 4 lists IRWIN JOHN
  FINSTER, 18 characters: the line stops at IRWIN JOHN FINST and the
  game takes it as a wrong answer.
- Ten words on those lists come from paragraphs the game never cites.
  Map 4 (21,2): AZRAEL (paragraph 5) and MORS (161) make the square
  action square 7, which runs `swap_everyones_sex` (`$4206`: bit 0 of
  `+$18` of every character record in use is flipped) and then does what
  KAPUT (49) does. Map 39 (16,31): PHOENIX (33) and CLOVER (149) run
  `infect_every_character` (`$3C58`: bit 1 of `+$28`, Wasteland Herpes)
  and then open the door as KESTREL (71) does. Map 27 (14,3): MORTAR
  (50) and ATOM (154) lead to check square 13, which prints "You've
  entered the self destruct code by mistake." and takes 20d6 of CON from
  every member; MOTEKIM (124) frees the prisoner. Map 8 (7,5): LADYBUG
  (75) and LIZARD (92) show "Read paragraph 42." and no more;
  CATERPILLAR (57) shows "Read paragraph 39." and leaves a bag with a
  Shovel. Map 34, question 8: BUZZARD (18) and PASTEL (73) leave loot
  bag 6, item 63; DIPSTICK (129) leaves loot bag 5, item 62.
- Items 62 and 63 are both printed as "Bloodstaff" and their eight
  bytes are the same. Three check squares tell them apart when one is
  used on them: map 33's check 10 (the verification table), map 34's
  check 1 (the bishop) and map 38's check 22 (Charmaine). Item 62 is in
  loot bags 28:0, 33:8 and 34:5; item 63 in 27:2, 28:8, 28:13, 31:5,
  32:7, 33:2 and 34:6. Map 33's bag 7 also holds item 62, and is only
  the template `refill_bar_bag` (`$3E03`) copies into bag 8.
- Three messages that name a paragraph were not traced to a square: map
  4's 96 ("Read paragraph 35.", the success message of check square 41),
  map 36's 67 ("Read paragraph 162.") and map 25's 85 (shown by the
  map's own code, as the map's facts say). Whether a party can reach the
  first two is open.

## Screen and controls

- The screen is a multicolour bitmap at `$6000` with its colours at
  `$5C00`, in VIC bank `$4000` (*live*: `$DD00` = `$86`, `$D018` =
  `$79`, `$D011` = `$B7`, `$D016` = `$D8`). The start-up writes `$D011`
  as `$37` (startup `$7F55-$7F57`, `$7F91-$7F93`); bit 7 reads back as
  the high bit of the raster line, which was past 255 when it was read.
  Text is drawn into the bitmap from the 6-pixel font at `$C600` (engine
  `$1F03`).
- The one interrupt is the raster interrupt (engine `$2947`), which
  scans the keyboard; the NMI vector ends in an `RTI`, so RESTORE does
  nothing (engine `$2966`).
- Keys are read through the table at `$C953`: Apple II-style codes with
  bit 7 set, no shifted keys, no repeat, one new key per interrupt
  (engine `$29BD-$29D4`).
- Menus are a bar of words with hidden keys (engine `$1B36`, `$1BBF`):
  the game's bar is "Use Enc Order Disband View Save Radio", and its
  hidden keys I, J, K and L move the party, back-arrow and space (game
  `$7F18`).

## The NPCs

- Fourteen records can join: every entry of the 42 maps' lists 17 (the
  non-player characters, map record word `+$28`), copied whole to the
  first free record by Hire (game `$A424-$A433`). test_npcs.js holds the
  page's table (`party.html`, `#wl-cast-t`) and the widget's NPCS
  against the maps' bytes.
- Nine of them carry a hidden skill, number 36 to 48, at level `$FF` in
  the last skill pair (`+$BA/+$BB`); no two share one, and no other pair
  of any NPC record is above 35. The skills page and a Use show only
  skills below 36 (engine `$11A7`), skill_level searches all 30 pairs
  (engine `$1392`), and a check square's skill pair at difficulty 0
  passes on the skill alone (game `$8EAE`). Squares that ask for them,
  counted from the maps' bytes (flags bit 6 set): 36 Mayor Pedros 7, in
  maps 2, 3, 4 and 6; 37 Dan Citrine 87, 4 in map 6 and 83 in 27 other
  maps whose only pair is skill 37, 60 of those with an effect on CON;
  38 Ace 3, maps 0, 4 and 34; 40 Covenant 1, map 40; 48 Redhawk 1, map
  49 (with item 69, the Grazer bat fetish, as the other pair). Skills
  39 (Felicia), 41 (Jackie), 42 (Ralf) and 43 (Christina) are asked for
  nowhere. Map 41's check_22 asks for a skill 129, which no record holds.
- No Ranger can hold a skill above 35: the Ranger Center's list stops at
  35 (ranger `$8502`), and the eight libraries of the 42 maps (records
  starting `$82`, skills from `+$10`) offer nothing above 35.
- square_checks (game `$8E14`) on the simulator, map 1's cactus (class
  2 number 5, CON − 1d6 for each member who fails), 1,000 runs for a
  party of a Ranger and Dan Citrine: the Ranger got the effect every
  time without a throw, Dan 107 times, exactly the runs where his throw
  was under 5. His father's cell in map 6 (class 2 number 30) passes on
  every run with Dan in the party and fails on every run without.
- Hire (game `$A435-$A4B2`): with `+$31` = 0 (nine of the fourteen) no
  dice; otherwise (CHR + IQ)/2 + CHR + rank of the hirer + the open 2d6
  against the NPC's (CHR + IQ)/2 + `+$31` + rank, a throw under 5
  failing. On a join `+$31` becomes the hirer's CHR (`$A492`), the only
  store to `+$31` in the code.
- Refusals: a Use tests the byte for its kind against `+$31` (game
  `$8D83-$8D95`), a trade `+$2E` against the taker's CHR (engine
  `$0F63-$0F85`), both through npc_obey_check, whose target is 15 for
  every byte but `$FF` (the engine's facts). Only Redhawk (map 36) has a
  byte of `$FF`, his trade byte. test_npcs.js runs the page's port
  beside the original code for every byte and 38,528 checks, trades and
  hires, with no difference.
- In a fight an NPC chooses its own line and fire mode (game
  `$B50B-$B589`, as above), the automatic-fire chance growing with the
  characters who are not conscious: `$B4F8` = `$FF 9 7 5 3 0 0 0`.

## The rules

Run on the game's code by `test_rules.js` (the engine's, the game's and
a map's listing on the kit's 6502, with module 0's or the Ranger
Center's laid over them where a routine of theirs runs), not in the
emulator.

- Tests in the check records that a square of the 42 maps leads to,
  following every class and number a record's change names: Perception
  122 on 33 maps; Picklock 69; Climb 32; Acrobat 25; Swim and Gamble 21;
  Pugilism 18; Brawling 15, all on map 20; Electronics 13; Silent move
  and Safecrack 11. Clip pistol, Knife fight, Rifle, Assault rifle, SMG,
  Combat shooting and Energy weapon have none. Knife throw (map 2), AT
  weapon (map 33), Forgery (map 23), Clone tech (map 13) and Cyborg tech
  (map 22) have one each. Attributes: ST 138, LK 128, AGL 51, IQ 35, DEX
  30, CHR 8, SP 5. Also 1,054 tests for an item, 30 for cash and 25 for
  the party's size. Three records' lists have no end mark and are
  counted up to the first pair that means nothing: map 3's check 5, map
  18's check 15 and map 41's check 22.
- A skill pair fails without a throw when the member's level is 0
  (game `$8EA2-$8EA7`).
- Skill 17, Combat shooting: `$FF` in both tables (ranger `$8513`,
  module-2 `$CC7D`), IQ 31 and base cost 7; in no library's list, the
  skill of no item (item record byte 5), in no check pair and in no NPC
  record. It is the only skill whose attribute is SP (engine `$0DD8`).
- The sex byte `+$18` is tested by map 2's checks 9 and 10 (map-02
  `$3C35`, `$3C42`) and map 32's check 13 (map-32 `$3C2D`), each at
  difficulty 1, which passes a woman (engine `$0D0A`). Map 35's check 12
  (map-35 `$3BC0`) tests the rank `+$24` at 10. Run: the men's door of
  map 2 at (19,24) prints its second message when any conscious member
  is a woman; the women's door at (23,25) refuses the step for all 15
  parties with a man in them; map 32's question at (12,9) answers a
  party of four, a woman alone, a man alone with $30 and a man alone
  with $200 with messages 21, 64, 22 and 20, the last taking $50 and
  setting bit 1 of `+$28`.
- The disease bits are set by game `$8318` (radiation, bit 0) and by one
  routine in each of maps 5, 11, 24, 25, 32, 39 and 49, found as the
  bytes `A0 28 11 66 91 66`. The action records that run them hold the
  numbers 1 (maps 32, 39), 2 (5, 11), 3 (24, 25), 4 (5, 11, 49) and 5
  (5, 11): nothing sets bits 6 and 7, which module 0 names "D6" and
  "D7" (run: `$CC04` with A = `$FF` prints all eight).
- The health clock, run on map 1 (2 units and half a minute a step) for
  four members at MAXCON 30: a healthy member at 20 has 21 after 120
  steps; bits 0 to 3 leave 20 at 20 after 1,440 steps and −5 at −5 after
  2,400; bits 4 to 7 each take 4 in 128 steps; with bit 4, a member at
  20 is below 0 after 640 steps and dead after 1,440, and CON goes from
  1 to −1. A member at −15 is dead after 288 steps with no bit or bit 3,
  and after 576 with bit 5 or bit 7: the branch for bits 4 to 7
  (`$B7A8`) comes before the test for a CON below −10 (`$B7B3`) and
  takes two points on every fourth tick (`$B834`), where the code it
  skips takes one on every tick (`$B83C`).
- The doctor, run on map 1's record (map-01 `$3BC1`, $5, $30, $70) with
  bits 3 and 4 set and $500: C before the exam does nothing; E leaves
  $470; C and 4 leave $400 and bit 4; back to "Who wants treatment?" and
  the same member again, C does nothing until a second E. One Y on the
  heal screen at CON −1 leaves CON 1 for $5.
- The Ranger Center's skill list sets the list's extra key `$BE` to
  `$92` (ranger `$83FE`); the skills page in play sets it to `$D2`, R
  (engine `$1090`). The key table `$C953-$C992` has `$D2` and no `$92`.
  Run: `$80B5` on a member with IQ 14 and 30 skill pairs leaves no pair
  and 14 skill points.

## The monsters

Run on the game's code by `test_bestiary.js` (the engine's, the game's
and a map's listing on the kit's 6502), not in the emulator.

- A map's record lists its monsters: 398 records with a number in them
  on 39 of the 42 maps, 371 when records with the same name and the same
  eight bytes are counted once. Bytes 0/1 are a 16-bit number that sets
  the hit points, the mark for running and the experience; byte 2 the
  skill (attacks a round in melee, added to the two dice of a shot);
  byte 3 the d6 of damage; byte 4 the most in a wandering group (high
  nibble) and the armour (low); byte 5 the damage bonus (high nibble)
  and the weapon class (low, 1 hand to hand, 2-13 guns); byte 6 the kind
  1-5; byte 7 the portrait and pronoun (game `$9EA4`).
- Hit points are number / 4 + a roll of 1 to its low byte + 256 x a roll
  of 1 to its high byte, a roll of "1 to 0" being 0 (game `$9483-$94B9`,
  engine `$24C4`). Experience for a kill is the number x (armour + 1)
  (game `$A9E8`).
- A wandering group: after each step a group appears on 1 roll in the
  header's byte `+$2F`, of a kind from 1 to byte `+$31`, in one of the
  first `+$32` entries of the class-15 list (game `$B015`). 23 maps have
  a chance above 0.
- Three maps change those bytes from their own code. Map 43 (mine):
  `$3E39` adds 1 to the kinds, from 13 up to 16, after silver is taken
  from the vein at (2,3), and `$3E2A` takes 2 off the 70, down to 2,
  after the vein at (26,21); `$3E48` refills either bag. Kinds 14-16,
  the Gecko, the Skink and the Shell Cougar, are in no meeting of any
  map. Map 20 (reactor): the panel at (21,24) runs `$405C` on a pass
  (one kind fewer, down to 1) and `$404D` on a failure (one more, from 6
  up to 11); the screen at (28,22) runs `$403C` on a pass (2 added to
  the 70, up to 98, with "Interval Reduced.") and `$402B` on a failure
  (2 off, down to 2, with "Interval Increased."). Map 19 (assembly): 22
  security monitor panels in three sorts, 8 adding a group (`$3CEE`), 9
  taking 2 off the 60 (`$3CFD`) and 5 adding a kind (`$3D0C`, from 5 up
  to 10); 12 command consoles behind cage doors, 4 each undoing one step
  of each (`$3D1B`, `$3D2A`, `$3D37`). The engine writes the map back
  when the party leaves (engine `$2856`).
- Hit points are not kept with the map. The scan before a round drops a
  group the party can no longer reach (game `$94CC`), and the next scan
  that finds it rolls hit points for every monster the map counts as
  alive (game `$936E`); the counts are written back after each round
  (game `$B9F2`).
- A hostile, moving line of hand-to-hand monsters that are not animals
  plans to run when its average hit points are below half the number
  (game `$8448-$8461`). A lone monster rolls below that on a roll under
  a quarter of its number: 63 of the Pit Ghoul's 255 rolls. The line's
  sum goes through engine `$079D`, which reads its addend as signed and
  holds the sum at 0, so hit points of 32,768 or more count as 0. Only
  the Night Terror (map 23, number 32,000, 8,256 to 40,000 hit points)
  can roll so high: 31 of its 125 rolls are under 16,000 and 29 are
  32,768 or more.
- The Night Terror's meeting is peaceful (record byte 9, bit 1), and a
  peaceful group gets no plan and makes no attack; a Ranger's attack
  clears the bit.
- Eleven meetings are in a map's list with no square, change or routine
  that names them (maps 12, 18, 25, 34, 35, 41 and 49), and 18 monster
  records are used by no meeting of their map and cannot wander there;
  the Bestiary tab lists both.

## The items

Run on the game's code by `test_items.js` (the engine's, the game's, a
map's and module 1's listing on the kit's 6502), not in the emulator.
The stock counts of item-table files 1, 2 and 4 were read from the
master disks on 14 November 2026 (side 1 T26/L2, side 2 T33/L16, side 4
T33/L16, three sectors each); file 0 is the table in the game's listing
(`$3100-$33FF`), and the four differ only in each record's byte 2 and
in record 94.

- 95 records of eight bytes at `$3108`; the bytes are in
  `parts/game/facts.md`. Kinds (byte 3 >> 3): 1 hand weapons, 2 pistols
  and thrown weapons, 3 the Flamethrower and M17 carbine, 4 rifles, 6
  submachine guns, 7 assault rifles, 8 and 9 rockets, 10-12 energy
  weapons, 13 explosives, 14 ammunition, 15 armour, 16 gear, 17 Clay
  pot, Fruit and Jewelry, 18 the quest items 58-90. No item is of kind
  5, which three shops deal in and the fight code lets fire bursts
  (game `$AC04`). Items 70-72 have prices and no names; item 70 holds 5,
  rolls 3 dice and is loaded with Power packs.
- Seven shop records on six maps (module 1, `$CA00`): map 1 `$3BD4`
  Q. Emporium (file 2), map 8 `$3CE0` Trading car (0), map 9 `$3D12`
  AG. store (0), map 10 `$3F6F` Store (1), map 21 `$3C17` Market and
  `$3C2D` Blackmarket (4), map 32 `$3DF0` Thrift shop (2). All sell at
  the price; maps 8, 9 and 10 pay three quarters and the rest half. A
  shop offers to buy only the kinds in its record. Only maps 1 and 32
  share both a file and kinds, so an item sold to one is listed by the
  other.
- A sale adds 1 to the item's count up to 255 (`$CB2C`), a purchase
  takes 1 off with no floor (`$CC12`), and the buy list shows every
  count that is not 0 (`$CC5D`). The shop writes the file when a member
  leaves the buy or sell list (`$CB51`, `$CC38`, engine `$26D6`) and
  saves the party only at "Who wants to enter?" (`$CA85`, engine
  `$18EA`). Between the two the disk has the sale and the saved party
  still has the item. A party of one leaves by `$CA98`, past the save.
- Never stocked in any file: Proton ax, RPG-7, Red Ryder, the five
  energy weapons, Power pack, Power armor and Pseudo-chitin armor.
- item_reorder (engine `$1005`) counts a line for every key, RETURN,
  space, R and back-arrow included (`$1015`), so the slots it notes for
  the held weapon (`$1026`) and the worn armour (`$102C`) are one too
  high for each such key pressed before the item is picked. It never
  clears the two notes: a member with no weapon or no armour gets the
  slot noted in the last sort that moved one. The armour class `+$1A`
  is not touched, and unequip_slot (`$10D8`) clears it only when the
  slot that leaves is the noted one. A suit of Power armor sorted with
  a RETURN before its pick can be traded on while its armour class 14
  stays; four members end at 14 from one suit. A fight reads only
  `+$1A` (game `$A8B2`).
- Anything that is not kind 15 can be held as the weapon (engine
  `$10A2`). Crowbar, Pick ax, Shovel and Sledge hammer roll 3 dice with
  no skill; with all skills at 0 four members with Crowbars fought as
  four with Axes did, for the same dice.
- Bags: 469 on the 42 maps. Eleven hold a class in place of an item,
  all class 14: map 28's bags 1-10 (1-7 of the item) and map 24's bag 2
  (1-10). loot_square (game `$9194`) picks the item evenly from the
  class and writes it into the bag. A bag's money is two bytes, each
  rolled from 1 to its value.
- No check square, map code or shop asks for Book, Hand mirror, Map,
  Toaster, Clay pot or Jewelry. Bloodstaffs 62 and 63 are the same
  eight bytes; 4 bags hold one and 7 the other, and the same three
  squares take either.

## The walk to the ending

What `solution.html` says, held by `test_solution.js`. The walk runs on
the kit's 6502: the game's move, Use, Disband and countdown routines,
with fights taken as won, throws of the dice taken as passed and noted,
and no wandering monsters.

- The ending is module 4, loaded by countdown_check (game `$82B5`) on
  the main loop's pass when `$F4F9` is set and the clock has gone on 240
  since the self-destruct was armed, whatever map the party is on. A
  step on the reactor level is 1 count and a step on the world map 16.
- Base Cochise's square on the world map, column 2, row 3, is class 4
  number 1 (`tile_01`, map-00 `$4D4D`) as the map is stored, and so is
  the Sleeper Base's, column 59, row 7. Two class 12 squares change
  them: `remote_01` at (0,63) (`$4F21`), where map 25's exit lands a
  party once Max is complete, makes them exits 33 and 32; `remote_03`
  at (1,63) (`$4F35`) is where the Guardian Citadel's helicopter lands.
  Both squares are walled in by class 11 squares.
- The helicopter asks for skill 29, Helicopter pilot, twice (map 42
  check_13 and check_14). One library of the eight teaches it, the
  "Chopper Sim" on map 15, at IQ 19 (module 2 `$CC6C`), and none of the
  14 NPC records holds it. So Max is on every road to Base Cochise.
- The walk: 66 legs, 1,748 moves (1,732 steps and 16 turns on a
  square), 21 fights, 12 of the 42 maps (0, 12, 38, 24, 25, 35, 36, 16,
  17, 19, 18, 20), 12 charges of explosive, four ropes, and the same
  moves on every run of random bytes tried. With every die at its
  lowest the walk's bags hold 8 charges, and it stops at the glass wall
  round the reactor's core.
- The Temple of the Mushroom Cloud's inner doors open to EINSTEIN or
  OPPENHEIMER. A deadfall trap (map 24 check_28, 4d6 of CON; map 25
  check_10, 4 CON) asks for skill 37 and is sprung once. The river
  squares of map 24 run sewage_infects_party (`$3DD4`): Sewer rot,
  `+$28` = 8.
- The dying Guardian's bed (map 36, column 1, row 8) gives a Nova key
  whether its throw passes or fails.
- Base Cochise's inner door (map 16 check_11, `$3B2F`) takes Secpass B
  and nothing else. Two bags hold one, map 23 loot_03 and map 42
  loot_11. The dome wall takes Climb at 4 or a Rope (6d6 of CON on a
  slip), a weapons pod's cover takes five explosives (no Mangler), and
  a Rope lowers the party into map 17 and stays hanging there.
- The reactor: pressing a station's button with all four keys in shuts
  four panels, and a party shut in has no path to another station or
  to the escape pod. Four parties of one, made with Disband (game
  `$99EE`), press red, yellow, green, blue and arm it. Two parties do
  it too: the Cylinder Closing System (map 20 check_65, `$3E97`:
  Electronics at 4, Luck at 7, IQ at 8) opens the panels again without
  undoing a button.
- Map 19 loot_00 (`$3CB9`) holds 2 Power armor, 10 LAW rockets, 10
  RPG-7 and 20 Power packs, none of them thrown.

## Live tests

- Side 3 booted on its own; side 3's start-up run over side 1's engine
  (`$7E00-$8DFF` replaced at the hand-over, side 3 attached): above.
- The masters refused in play, the Copy utility's copies accepted
  (`orientation.md`, "The play disks").
- Space in play: `$6A` from 0 to 1 and the roster drawn over the
  bottom of the map window.
- I, J, K and L in play move the party north, west, south and east
  (party position `$57/$58` before and after each key).
- The joystick: from play-map.vsf, a stick held on control port 2 for
  two seconds in each of the four directions and on fire, with
  checkpoints that do not stop on reads of CIA 1's port A (`$DC00`) and
  port B (`$DC01`) and, as the control, on the interrupt handler
  (engine `$2947`). The party stayed at column 55, row 62 (`$57/$58`),
  and in each hold port A was read 0 times against 203 or 204 reads of
  port B and as many interrupts; I then moved the party north, to row
  61. The same stick on port 1, whose lines are port B's, moved nothing
  either, but up brought up the first member's character sheet and fire
  turned it to the items page, as keys of the keyboard would.
- The click of a step: from play-map.vsf, L, L, K and J pressed with
  checkpoints that do not stop on step_done (game `$AE26`), play_sound_16
  (engine `$0741`) and play_sound (engine `$C993`). The three steps the
  party took called each once; K, which the map refused, called none.
- The play screen captured with `kit/c64/frame.py` and drawn by
  `site/lib/c64.js`: 0 of 104,448 pixels differ from the emulator's
  picture, with the roster hidden and shown.
- Every map entered with the game's own `enter_map`, its pages, stream
  and tile set measured with two fills (`orientation.md`, "The maps").
- The save: member 1's cash set to 12,345 in play, S and Y pressed, the
  eight sectors of T35/L7-L0 read off the disk image afterwards and
  compared with the rule above applied to memory as the save began: all
  2,048 bytes agree, key `$6B`.
- The credits poster: the party put north of map 33's poster wall with
  the game's own `enter_map` and K (south, into the wall) pressed five
  times, with RETURN through the credits' six screens; the messages came
  91, 92, 93, 94, 91, and the clock did not move.
- The gravestone: the party put on map 1's grave at column 27, row 25
  and I pressed; on the square north of it the game printed "The
  gravestone is inscribed: Ken St. Andre, 4/28/47--4/28/87."
- Map 11's wall with no record: the party put at column 23, row 13 with
  the game's own `enter_map` and L (east) pressed three times; each
  press printed message 53 and left the party, the square (class 2,
  number 2) and the clock as they were. The processor read `$2F $35` at
  `$0000-$0001` throughout.
- Radiation by the hour: the party put at column 57, row 38 of the
  world map and the view redrawn with the game's own `redraw_view`
  (game `$AC8C`) at 5:00, 6:00, 12:00, 17:00 and 18:00. The 36
  radiation squares around the building at columns 57-58, rows 36-37
  showed the sign at 5:00 and 18:00 and plain ground at the other
  three.
- The idle turn: play-map.vsf run for 3,000 frames with no key, with
  checkpoints that do not stop on the main loop (game `$7E63`), its
  idle turn (game `$7E93`) and, as the control, the interrupt handler
  (engine `$2947`): 2,999 interrupts, 58,486 passes of the loop (19.5
  a frame), three idle turns, and the clock from 1:24 to 1:36, four
  minutes a turn on the world map. So with no key pressed a turn
  passes about every 840 frames, 17 seconds on a PAL machine.
- The main loop's pace: play-map.vsf run for 1,000 frames in chunks of
  50, with the same checkpoints: 1,001 or 1,002 passes of the loop in
  every chunk (20.02 a frame) with `$9F` = `$FF` (no radiation in
  view), and 471 in the one chunk that held an idle turn. The port of
  the loop on the page makes 21.19 passes a frame on a processor that
  has every cycle; giving the video chip 1,075 cycles a frame brings it
  to 20.02, and the Geiger counter's player on the Sound tab
  runs it so.
- The attribute roll: from the Ranger Center creating a character,
  SPACE rolled 32 attributes; each ended as a model of the broken
  exchange loop predicts, and 21 came out below the best three of
  their five dice (ranger `$8382-$83C0`; `parts/ranger/facts.md`).
- Radiation and armour: from play-map.vsf, every member's armour class
  set to 30 and CON to 200, the party stepped west onto the world map's
  radiation square at column 55, row 38 (record message 23, 5d6). With
  the message left at 23 the armour roll (game `$A8C5`) was skipped for
  all four members and they lost 22, 23, 16 and 14 CON; with it poked
  to 22 the roll was taken four times and nobody lost any.
- The dice in play: from the Ranger Center's attribute screen
  (play-create.vsf), SPACE pressed 125 times after random waits of 0.05
  to 0.5 s; a checkpoint at ranger `$8390` read the five dice of each of
  1,000 attribute rolls: 1,043 ones, 869 twos, 786 threes, 727 fours,
  749 fives and 826 sixes (even dice: 833 each), and two neighbours
  equal 699 times in 4,000. From play-map.vsf, a stub threw 4,096 pairs
  of dice with roll_2d6_open's instructions between them (engine
  `$084A-$0850`), each after the seed was moved 1 to 256 times as
  read_key moves it: 869 doubles, 21.2% (fair dice: 16.7%).
- Double experience for melee kills: from play-map.vsf, the party put
  in map 1's graveyard at column 27, row 25 with the game's own
  `enter_map`, every member's weapon cleared so that all four fought
  with fists, and K (south) pressed: "3 Shambler Ghouls appear at 14
  feet." With every member ordered to attack each round, ten melee
  rounds (game `$7F64`) brought three kills. Each kill was worth 40
  experience (engine `$1C-$1E` at game `$8163`), and each killer's experience
  went from 0 to 80 across the two adds at game `$8163` and `$8166`.
  The screen named the kill ("KIT hammers the Shambler Ghoul for 6
  points of damage killing it.") and printed no experience.
- The unlucky throw: from play-map.vsf, the same graveyard (map 1,
  column 27, row 25, `enter_map`), every weapon cleared, then Hell
  Razor (record `$F500`) given LK 3 (`+$10`) and a Throwing knife
  (item 15) in slot 1, equipped (`+$BD`, `+$1F` = 1); K brought "2
  Shambler Ghouls appear at 14 feet." With every member ordered to
  attack, the first throw stopped at game `$A7E7`, where weapon_damage
  has written the roll into its two `ADC` operands (`$A7EC`, `$A7F0`):
  the roll was 10, and 2 and 0 were written there, the roll of a 1 and
  a 1. weapon_damage returned 65,535 (`$A7F3`: X:A = `$FFFF`), the kill
  path at game `$A6E5` ran, and the screen read "Hell Razor attacks
  and hits 1 Shambler Ghoul for 65532 points of damage spinning it into
  a dance of death." (reference/unlucky-throw.png).
- Who can make that throw: the luck bonus is −3 for LK 3 or 4, −2 for
  5 or 6 and −1 for 7 or 8 (game `$A7C3`); weapon_damage adds it to the
  roll with plain `ADC`s (`$A7EA-$A7F0`), while the melee path adds it
  through num2_add_clamped (engine `$07C6`), which stops at 0. Of the
  item table's thrown and fired weapons the Throwing knife has the
  fewest dice, 2 (item 15, byte 6); every other gun and rocket has 3 or
  more (the Mangler's and Sabot rocket's 2 × dice − armour is never
  fewer than their dice), and explosives take no luck (`$A054`). So only
  a 1 and a 1 on the knife with an LK of 3 or 4 goes below 0. No loot
  record of the 42 maps names item 15 or a random class-2 item (43
  records, scanned with the levels page's port); Christina, NPC 1 of
  map 32 (`$40AE`), carries one in her slot 3. The ranger roll gives an
  LK of 3 or 4 for 261 of the 7,776 ways five dice fall (3.4%), the best
  three of five for 6. The highest hit-point seed of any named monster
  in the 42 maps is the Night Terror's, 32,000 (map 23, monster 1),
  which gives at most about 40,000 hit points (game `$9483-$94B9`).
- The pictures' pace: the title run from the start-up's play-title
  snapshot for 2,000 frames with no key, with checkpoints that do not
  stop on the animation tick (engine `$05C5`), the calls that pass its
  flags (engine `$05DA`) and the channels' step (engine `$05E6`), read
  every 50 frames. While the title's picture moved, the engine called
  the tick 3,508 to 3,553 times in 50 frames, every call passing the
  flags, and the channels stepped 7 times, about 7 steps a second; in a
  later stretch of the same sequence 2,624 to 3,176 calls and 5 or 6
  steps. Between the two the flag at engine `$AC` was 0 and nothing moved.
- npc_obey_check on the original disk: on 8 October 2026, side 1 of
  the C64 Preservation Project's G64 booted to the title in VICE
  (release v3.13.2, check-emulator: 57 passed, 0 failed), and a stub at
  `$3200` called the engine's `$021F` 256 times for each of six cases,
  with a record at `$3300` (`+$29` = 1) and the byte at `+$2C`. With a
  byte of 10 and A = 20 the target `$71/$72` read 15 after every call,
  and the call refused 39 times; with a byte of 0, 54. A = 0 refused 220
  and 223 times, a byte of `$FF` all 256. The stub's calls follow one
  another by a few hundred cycles, so its random bytes are not the
  game's in play, and the counts say nothing about the odds.

## Comment sample

- Before the audit: seed 1988 drew three comments from each of 21 strata
  out of the 11,532 line and side comments that the 64 parts' listings
  hold as their own (`work/lead/sample.py`): one stratum for each
  annotator's range, and one for the maps' descriptions that a decoder
  wrote, 7,973 comments (69%). Three agents that wrote none of the 63
  checked them against the bytes: 48 were right, 14 had a wrong detail
  and 1 had the code wrong, so 15 of 63, 23.8% (Wilson 95% interval
  15.0-35.6%). Weighted by the strata's sizes the rate was about 52%,
  because two of the three generated descriptions drawn carried an error
  of their template. The details were callers and paths left out,
  counts, the keys a prompt takes, and a field read alike for every
  value of a flag; the one wrong comment had taken an operand's value in
  the snapshot for a constant (map 49's poisoned needle, said to miss
  its target: the member comes from an operand the game writes when a
  Use begins). All 15 were rewritten to agree with the code.
- The audit: 22 agents that wrote none of the comments then checked all
  11,532 against the bytes, the hand-written ones by range and the
  generated ones by template, and rewrote 2,441: 424 of the 3,559
  hand-written comments and 2,017 of the 7,973 generated ones. Of those,
  627 had the code wrong and the rest a detail. The generated
  descriptions' errors came from their templates: a check square's tests
  said to run when the party arrives, where with bit 7 of its flags
  clear they run on a move onto the square, and with bit 6 clear only on
  a Use; readers cited for a field they read only for some values of a
  flag; encounter ranges given without their unit (feet, ten to a
  square); exits said to lead to maps 128 and above, where the game
  loads map 5 or 11; the armour roll that bit 0 of a record's first byte
  decides left out; and map bytes that a BIT in the game or the engine
  addresses, said to be read by nothing, where the BIT runs and reads
  them, to no effect. The hand-written ones' were the sample's kinds.
  The lines of these facts files and of the pages that repeated such a
  claim were rewritten with them.
- After the audit: seed 6510 drew a second sample the same way, three
  from each of the 20 hand-written strata and 20 from the generated one,
  and four more agents that had written and audited none of it checked
  the 80: 77 were right, 3 had a wrong detail and none had the code
  wrong, 3.75% (Wilson 95% interval 1.3-10.5%). Of the hand-written
  comments 3 of 60 were wrong in a detail, 5.0% (1.7-13.7%); of the
  generated ones none of 20 (0-16.1%); weighted by the strata's sizes,
  1.25%. The three: one of the game's three instructions that address a
  byte left out (death `$7E0C`); the skill list's header said to print
  on row 2, where the new line it opens with puts it on row 3 (module 2
  `$CC63`); and play_sound's last write said to start the note, which
  sound 11's does not, its control byte `$A4` having the gate bit clear
  (engine `$C993`). All three were rewritten, and so were five
  neighbouring comments of the death screen that left out the game's
  instructions in the same way.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### combat.html

- In the emulator, two Mutants on the world map fought twelve rounds against a party with one Ranger unconscious, and all 25 of their blows went to Rangers on their feet.
- In the emulator, 64 steps on the world map took a party left behind from 6 CON to 22 and the walkers from 5 to 13.
- Roll runs the game's own check, ported from the engine (`$0C29`, `$0D0A`) and tested against the original code on a 6502 simulator: 27,324 skill checks over every skill, levels 0 to 10 and difficulties 0 to 31, and 3,072 attribute checks, with the same random bytes, gave the same results and used the same bytes.
- Fire runs the game's routines, ported and tested on the simulator against the original code with the same random bytes: the hit roll with every item in the table (15,360 cases), the damage with every item against armour 0 to 15 and beyond (10,368), the hits of bursts and automatic fire (5,436), and the range targets for every distance (606).
- The second comes from the pairs the engine's own code threw on the simulator (`$24E3`), taking each repeat to fall the way a first pair does.
- The kill is worth 40 here, as each Shambler Ghoul was in the emulator.

### discoveries.html

- Screens from the emulator, in order.
- Both screens are from the emulator.
- In the emulator, Hell Razor with an LK of 3 and a Throwing knife, against the Shambler Ghouls in map 1's graveyard.
- The dice widget's two measured sets were labelled "In the emulator" and "On the simulator", and its text called them "in the emulator, 4,096 throws" and "on the simulator, 2,000,000 throws".
- In the emulator, a stub in play threw 4,096 pairs with the game's own routines and the same instructions between the two dice as the throw itself (`$084A-$0850`), each pair after the seed had been stirred 1 to 256 times, as waiting for a key stirs it.
- On the simulator, the engine's code threw 2,000,000 pairs on the kit's 6502 simulator from random moments: a random raster line, cycle, timer value, and seed for each.
- The game's dice do it 13.1% of the time on the simulator and 12.9% in the emulator.
- In 5,000 dice from the Ranger Center's attribute rolls, watched in the emulator, ones came up 1,043 times, fours 727, and sixes 826, where fair dice give 833 of each.
- In the emulator, booted from the original side 1, the engine's own check ran 256 times with a byte of 10 and a CHR of 20: the target it computed was 15 on every call, where 15 + 5 × 10 is 65.
- On the kit's 6502 simulator the port and the original code were given the same random bytes for 38,528 checks, trades, and hires, and gave the same answers, left the same bytes in the record, and used the same random bytes.
- The port was run against the original code on a 6502 simulator for every one of the 7,776 ways five dice can fall, comparison by comparison, and again for 3,000 throws with the game's own dice routine; every slot and every sum matched.
- Watched in the emulator, 32 rolls at the Ranger Center ended slot for slot as the loop predicts, and 21 of them came out below the best three of their dice.
- In the emulator, the party stepped onto the world map's 5d6 square with every member's armour class set to 30.
- Every step onto the square was run in the 6502 simulator with the game's own code (`$AD5B`): each is refused, and message 53 is shown.
- The game does the same in the emulator.
- The pictures are from the game in the emulator, and How it works animates them.
- The ending was run in the emulator three ways, from a saved game with the countdown set to its last step.
- The page runs the routine on the kit's 6502 for the four Rangers the game starts with, and shows the text it builds, stopped where the routine would send it to the printer.

### disks.html

- The order is the engine’s own arithmetic (`$FFAC`, `$FD0B`), ported and run against the original on a 6502 simulator for every pair of track and sector bytes, 131,072 cases, and for every file through the game’s own read and write calls, with no difference.
- The port matched a save the game made in the emulator, byte for byte (cash 12,345, sum $6B).
- The sum, the scramble, the save and the start-up’s check were each run against the game’s own code on a 6502 simulator, 1,549 cases, with no difference.
- The game’s check ran on a 6502 simulator over 6,912 combinations of the three bytes, `$ED` and the side asked for, then from the start-up’s Utils and in play on all four sides of the masters and the copies.

### how-it-works.html

- Two frames of play, recorded in the emulator a moment apart, and drawn here by the site's model of the video chip from the 9,001 bytes it reads: the colours at `$5C00`, the bitmap at `$6000`, and one byte at `$7FFF`, with the colour memory.
- Drawn the same way, every one of the 104,448 pixels of each frame, border included, matches the emulator's own picture.

### levels.html

- The port was checked against the game's own code, run in a 6502 simulator on each map as the game loaded it: every square of all 42 maps, and a ring of squares off each map, at seven hours of the day.
- That is 455,952 squares, with no difference.
- The tile drawing was checked against every tile of the nine sets, and the view against a frame recorded in play, pixel for pixel.

### party.html

- On map 1's cactus every member is tested, and on the kit's 6502 simulator the game's check code (`$8E14`) ran it 1,000 times for a party of a Ranger and Dan.

### pictures.html

- The port was run beside the engine's own code on the kit's 6502 simulator, the bitmap compared after every tick or every step: 1,088 cases and 5,649,956 ticks on the title and portraits 0, 1, 3, 6 and 8, and 400 steps of every one of the 75 portraits and of the ending's three pictures, with no difference.
- The emulator's screenshots of the title and the Ranger Center show the same pictures.
- The decoder and the printer are ports of the engine's own routines, checked against the game's code on a 6502 simulator for all 4,920 messages in the 52 blocks: 0 differences.

### sound.html

- Each port keeps the routine's timing to the cycle: a test ran the game's own code on the kit's 6502 simulator beside the port, 1,789 runs and 172,557 SID writes, and every write came in the same frame, at the same cycle, with the same value.
- The loop goes round about a thousand times a second, 20 times a frame by a count in the emulator, so the clicks come at random, faster as the radiation gets nearer.
