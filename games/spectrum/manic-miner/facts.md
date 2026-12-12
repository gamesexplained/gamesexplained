# Manic Miner — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- The tape is Bug-Byte's original release, TOSEC `Manic Miner (1983)(Bug-Byte).tzx`
  (SHA-256 `c2fc1173…ba21d`): a BASIC loader `ManicMiner` (autorun at line 10),
  `mm1` (768 bytes at `$5800`) and `MM2` (32,768 bytes at `$8000`), all at the
  ROM's speed (`orientation.md`).
- `MM2` is the whole game: it fills `$8000`-`$FFFF` and nothing else is loaded.
  The game starts at `$8400` (`begin`), called by line 30's `RANDOMIZE USR 33792`.
- `mm1` is 768 bytes of `$38` for the attribute file. Line 20's `PAPER 0: INK 0: CLS`
  made the screen black, so the ROM printed `Bytes: mm1` black on black; `mm1` turns
  every cell white with black ink, which shows that message, and the ROM's
  `Bytes: MM2` after it is printed in black on black, a black bar on row 3 (*live*:
  the hand-over snapshot's screen).
- TOSEC's other copies of the Bug-Byte tape (`[a2]`, `[a3]`, `[alternate cover]`)
  hold the same `MM2` byte for byte; `[a]` differs in one byte, at `$A63D` (in the
  title picture). `[a]`, `[a3]` and `[alternate cover]` carry a MANIC logo in their
  attribute block instead of the plain `$38`. The Software Projects re-release
  differs from this `MM2` in 7,053 bytes and was not analysed.

## Memory layout

| Thing | Where |
|---|---|
| working attribute buffer, built each frame | `$5C00`-`$5DFF` |
| clean attribute buffer, the cavern's layout | `$5E00`-`$5FFF` |
| working screen buffer, background plus sprites | `$6000`-`$6FFF` |
| background screen buffer, the cavern drawn once | `$7000`-`$7FFF` |
| cavern buffer: the current cavern's 512-byte record | `$8000`-`$81FF` |
| Willy's eight frames (`MANDAT`) | `$8200`-`$82FF` |
| screen-buffer address of each of the 128 pixel rows of the play area | `$8300`-`$83FF` |
| entry, variables, texts, the two tunes | `$8400`-`$85CB` |
| code | `$85CC`-`$934B` |
| leftover assembler source, never read | `$934C`-`$9CFF` |
| stack, growing down from `$9CFE` into the leftover source | |
| title scroll message | `$9D00`-`$9DFF` |
| title screen colours, rows 8-23 | `$9E00`-`$9FFF` |
| title picture, top two thirds of the bitmap | `$A000`-`$AFFF` |
| 20 caverns, 1 KB each: 512 bytes of colours, then the 512-byte record | `$B000`-`$FFFF` |

The top third of the title screen's colours is The Final Barrier's own first 256
bytes (`$FC00`), and the top third of its picture is The Final Barrier's sky and
garden: `START` and `draw_cavern` both use them.

## Timing

- The game turns interrupts off at `$8400` and never turns them on: nothing but the
  main loop's own work sets its speed.
- *live*: in Central Cavern a pass of the main loop (`LOOP`, `$870E` to `$870E`) took
  295,735 to 309,171 T-states with the in-game tune on (mean 300,862 over 30 passes,
  about 11.6 passes a second at 3.5 MHz) and 264,768 to 278,158 with it off (mean
  275,444, about 12.7 a second). The tune's note (`play_note`, 768 loops) is most of
  the difference: the game runs about 9 % faster with the music off.
- *live*: Eugene's Lair 302,166-315,112; Skylab Landing Bay 301,798-314,976; Solar Power
  Generator 317,805-328,745 T-states a pass, tune on.

## Controls

From `on_floor`, `check_jump`, `check_pause`, `check_break`, `check_music`:

- Left: O, U, Q, E, T or 5 (`$DFFE`, `$FBFE`, `$F7FE` read and merged into one byte).
- Right: P, I, Y, W, R or 8.
- Jump: any key on the bottom row (port `$7EFE` selects both half-rows), 0 or 7.
- Kempston joystick: left, right, fire, when `kempston_check` found an interface on
  the title screen (`KEMP`).
- Pause: any of A to G; any key on another row resumes (port `$02FE`). *live*
- Tune on and off: H, J, K, L or ENTER, one toggle per press (latch in bit 0 of
  `$845C`). *live*. `START` sets the latch but leaves bit 1 alone, so a tune switched
  off stays off in the next game.
- Quit to the title: CAPS SHIFT and SPACE together.
- Both directions at once keep Willy doing what he was (`dir_table`), which is why
  pushing against a conveyor does nothing: a conveyor under either foot counts as its
  direction held down.

## Graphics

- Every frame is built off screen: `refresh_buffers` copies the clean attributes and
  the background bitmap into the working buffers, the sprites are drawn there, and
  `frame_end` copies the 4 KB bitmap and 512 attributes to the top two thirds of the
  screen.
- Sprites are 16 x 16, drawn by `DRWFIX`, which can test each byte against what is
  already there: guardians, Eugene, Kong and the Skylabs are drawn with the test, and
  a set pixel under them kills Willy. Willy himself is ORed in by `draw_willy`
  (no test).
- `draw_cavern` finds a cell's tile with `CPIR` over all 72 bytes of the tile table,
  pixel rows included, so a colour that matched a pixel byte first would draw the
  wrong eight bytes. In all 20 caverns every cell outside The Final Barrier's top third
  matches a tile's colour byte first; the top third's colours match no tile, or a
  pixel byte, and the title picture is copied over them.
- Horizontal guardians in caverns 8, 9, 11-15 and 17-20 (counted from 1: every cavern
  from Miner Willy meets the Kong Beast on, except The Endorian Forest and The Sixteenth
  Cavern) use guardian pictures 4-7 for both directions (`draw_hguardians` sets bit 7 of
  the picture's offset unless `SHEET` is below 7, or is 9 or 15). So in those caverns a
  guardian walking right shows the same frames as one walking left, and pictures 0-3
  are free for the vertical guardians, Kong Beast or the Skylab.
- Title: Willy beside the logo cycles through frames 0, 2, 4 and 6 (bits 1-2 of the
  scroll position), two facing right and two facing left.

## Mechanics

- Willy's height (`$8068`) is in half pixels: 16 to a cell row.
- Jump (`move_willy`): 18 passes, the height changing by (count AND `$FE`) - 8 each,
  -4 to +4 pixels: up 20 pixels and back to where it started. He can land on
  something under him only when the count reaches 13 and 16, which are on cell
  boundaries 2 and 1 cells above the start. In Central Cavern a jump to the right from
  the floor lands on the ledge at count 13, on its 14th pass. A wall cell over his head ends a jump in a fall.
- Fall: 4 pixels a pass. A fall that starts by walking off an edge counts from 2, one
  that follows a jump from 6, and landing with the count at 12 or more kills
  (`on_floor`). So walking off, a drop of 4 cells (32 pixels, count 10) is survived
  and 5 cells kills; after a jump, 2 cells below the take-off height is survived and
  3 kills.
- Items (`draw_items`): a touched item is found by its cell's ink being white, which
  `check_cells` gives to every background cell Willy covers. 100 points each. *live*
- Extra life every 10,000 points: a carry into the ten-thousands digit
  (`carry_digit`). *live*: the score set to 9,900, one more item gave 10,000 and a
  fourth life.
- Portal: Willy's top-left cell must be the portal's exactly, after every item is
  taken (bit 7 of `$808F`). *live*
- Air bonus: one point a tick of air left, counted with a tone (`air_bonus`). *live*
  (Central Cavern finished with the air at `$39`: 1,379 points).
- Air: the air byte `$80BC` is the low byte of the bar's end on screen row 17, `$3F`
  (column 31) when full, and the air is gone at `$24` (column 4). A tick takes 4 off
  the clock, and a cell of the bar goes when the clock wraps. Caverns start with the
  clock at `$FC`, `$F8`, `$F0` or `$80`, so they last 1,761 to 1,792 ticks.
- Kong Beast caverns (8 and 12): the left switch must be flipped first; until it is,
  the right switch is not even tested. The left one opens the wall at column 17,
  one pixel row a pass, and moves guardian 2's right limit from `$6F` to `$72`
  (*port*: 9 passes after the flip). Standing on the right switch first does nothing. The
  right one drops Kong: 100 points a pass, 25 passes, then he is gone. *live*: score
  +2,500, `$80DB` 0 → 1 → 2.
- Eugene: between heights 1 and `$57`; once every item is taken he goes down to
  `$57`, over the portal, and stays, changing colour with the clock. *live*
- Solar Power Generator: the beam takes 4 ticks of air at once from each of Willy's
  cells it crosses (four `decrease_air` calls), on top of the normal tick. *port*:
  standing at row 3, column 23 a pass takes 9 ticks (two cells); falling through the
  beam between rows, 13 (three cells).
- Death: the screen's colours step from `$47` to `$40` with a falling tone, then a
  life goes. Game over shows Willy on a plinth with the boot coming down on him
  (`FEET`), then GAME OVER flashing.
- Cheat: typing 6031769 in play sets `CHEAT` to 7 for the rest of the session
  (nothing resets it). Then 6 held with 1 to 5 picks a cavern as a binary number,
  and a boot is drawn after the reserve lives. *live*: 6+1+2 gave cavern 3 (`SHEET`
  3), 6+3 cavern 4, 6+1+2+3 cavern 7.
- The Final Barrier's ending runs only in a game without the cheat and outside the
  demo; then the game goes on at Central Cavern with the score kept. *live*: Willy
  drawn in the garden by the house, the swordfish where the portal stood.

## Data tables

- Each cavern's record is copied to `$8000` (`NEWSHT`); its fields are labelled in the
  listing. Leftovers past the tables' ends: The Bank's item table is cut to 3 by an
  `$FF` in record 4, an item at row 6, column 19, with a fifth item at row 13,
  column 30 after it; The Sixteenth Cavern's fifth item (row 5, column 26) has `$FF`
  for its colour; Skylab Landing Bay's horizontal guardian table starts with `$FF`
  and the 20 bytes after it are The Endorian Forest's first three guardians, byte for
  byte. None of these is ever read.
- Three caverns with no vertical guardians keep a picture for elsewhere in the 32
  spare bytes at record offset `$E0`: Central Cavern the swordfish (ending), The Cold
  Room the plinth (game over), The Menagerie the boot (game over and the cheat's
  marker). Eugene's Lair keeps Eugene there.
- Kong Beast caverns leave horizontal guardian slot 3 empty (colour 0) and use slot 4.

## Sound

All through the beeper, bit 4 of port `$FE`, with bit 3 (MIC) flipped with it and the
border colour kept in bits 0-2:

- Title tune (`play_tune`): The Blue Danube, 95 notes, two square waves mixed on the one
  bit; the piano keys on the title screen light for each note's two pitches. In 36
  notes the two counts are one apart (128 and 129, say), so the two waves beat; one note
  has both counts equal; in the other 58 the counts are 1 to 24 semitones apart, most
  often 2 to 5. The piano's 32 keys are 8 counts wide, so in 48 notes both counts light
  the same key.
- In-game tune (`play_note`): In the Hall of the Mountain King, 64 notes of two passes
  each, one note per pass of the main loop.
- Effects: jump (pitch from the jump's height), fall (lower as the fall goes on), death
  (falling with the screen's colours), Kong's fall, air bonus, the boot and the ending.

## The listing's error rate

Sample, seed 20261212: 88 of the listing's 615 comments, drawn in three strata (20 of the
244 cavern-record comments a script wrote, 8 of the 192 comments on the leftover source,
60 of the 179 others), checked by a second session of claude-opus-5-5 that wrote none of
them. 6 were wrong in a detail, all in the written stratum but one: three called the air
byte a column when it is the low byte of the bar's address (`$3F` is column 31), one said
a fall at `start_fall` starts only by walking off an edge (crumbling floor that has gone
starts one too), one said `move_right` tests one cell where it tests two or three, and one
left Skylab Landing Bay out of the exception to the vertical guardians. All 6 were
corrected, with every other comment that said the same: the 20 cavern air comments, the
air bar's, and the clock's, which also named the portal among its readers when nothing in
`check_portal` reads it. The rate is 6.8 % (95 % interval 3.2 % to 14.1 %), 4.4 % weighted
by the strata's sizes; the checker may have missed some. A full audit is recommended.

## Live tests

All on ZEsarUX 13.0 from `work/play-cavern1.sna` and its successors, 12 December 2026,
with the scripts the run kept outside the repository:

- music key, pause, every item of Central Cavern, the 10,000-point life, the portal and
  the air bonus;
- the cheat code, three teleports, Eugene with and without items, Kong's two switches
  and fall;
- The Final Barrier's ending (`SHEET` set to 19 before `NEWSHT`, the items' colours set
  to 0, Willy put on the portal).

## The Play tab's port

- Every routine of the code at `$85CC`-`$934B` is written again in JavaScript
  (`port/src/mm.js`). `test_play.js` runs it beside the game's own code on the kit's
  Spectrum, memory compared at the start of every pass: 1,000 passes of random keys,
  900 with the cheat and its teleports, 500 with a Kempston interface, and 1,650 that
  take every item and portal of all twenty caverns to the ending. All identical. The
  port's own tests (`port/test`) run 84,000 passes and compare every write to the
  beeper.
- The page's pacing (`port/cost.json`, fitted on the game's passes): over 600 passes
  with the same keys, the frame each pass starts in on the page is within 0.38 % of the
  game's; the first pass starts at frame 111.4 on the page and 111.3 on the game.
- The page carries the game's data and the ROM's font, with the code blanked; it runs
  the same as on the whole memory through 5,000, 6,000 and 10,913 frames of play.

## The other tabs

All drawn and played by the same port on the listing's memory (`port/page/view.js`):

- The caverns drawn by the port after 31 to 33 passes (2 in the Kong Beast caverns) match
  the emulator's screenshots in `reference/` in every pixel for caverns 1, 2, 4, 6, 10, 15
  and 16 (counted from 1). The others differ in 44 to 284 pixels, all in the reserve
  lives' walk, the items' colour step and the end of the air bar, which depend on the
  pass the picture was taken at.
- Title tune from `play_tune`: 95 notes, 30,426 changes of the beeper, 20.25 s.
- Effects as the port plays them: the jump 1.73 s, a fall from row 4 to death 1.35 s,
  the game over 4.81 s, the air bonus in Central Cavern 2.36 s, the ending 8.68 s.
- Air in passes, `(air - $24) x 64 + clock / 4 + 1`: 1,792 for a clock of `$FC`, 1,791
  for `$F8`, 1,789 for `$F0` and 1,761 for `$80`.
- Guardian pictures: a run of every cavern through the port (400 passes in the demo's
  mode, Kong's switches flipped in caverns 8 and 12) draws all eight of every cavern's
  pictures. Caverns 10 and 16 have no vertical guardians.
- Drops in Central Cavern from row 7, column 2 with P held: walking off lands with the
  fall counter at 10; jumping off lands at 14 and dies.
- Skylab Landing Bay with its horizontal guardians' end byte changed to The Endorian
  Forest's `$46`: the third guardian, at row 13, column 8, meets pixels of the cavern on
  the first pass, and the pixel test kills Willy, who is at row 13, column 29.
