# Mayhem in Monsterland — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

This file holds what is true of the game as a whole and of the engine.
Each part's own facts are in `parts/<id>/facts.md`.

## Build

The Apex disk release, two sides; no version string was found.

## Memory layout

| Thing | Where |
|---|---|
| The engine (`game`) | `$0200`-`$59FF` and `$B100`-`$FFFF`, the RAM under the I/O chips included; its `$5A00`-`$A8FF` as loaded is copied to `$B100`-`$FFFF` before `$1800` runs (orientation) |
| The current land, or the ending | `$5A00`-`$B0FF`, loaded from side 2 by name (`$CC00`-`$CC17`, `$CF10`) |
| The land's character set | `$7800`-`$7FFF`, inside the land's file; VIC bank 1, `$D018` = `$1F` or `$2F` (`$19AA`, `$19AE`) |
| The two screens | `$4400` and `$4800` (`$1A1C` fills both; `$19AA`/`$19AE` choose one) |
| VIC bank | 1, `$4000`-`$7FFF`: CIA 2 port A bits 0-1 = `%10` (`$198A`-`$1991`) |
| Level index | `$CF89`: 0-4 the lands in order, 5 the ending (`$CBB0`, `$CC00`) |
| Lives | `$CF81`-`$CF82`, decimal digits (`$BDC7`-`$BDD3`); *live*: 03 at the start |
| Magic still needed | `$CF83`-`$CF85`, decimal digits; *live*: 0 1 0 at the start of Jellyland |
| Time | `$CF86`-`$CF88`, decimal digits, set from the land's table at `$9044` (`$BD3E`) |
| Continues | `$CF8A` (`DEC` at `$3EAF`) |
| Joystick, decoded | `$1BDE`-`$1BE2`: up, down, left, right, fire, 0 when pressed (`$1AB7`) |
| Frame flag | `$1B3B`, set by the raster interrupt, consumed by the play loop (`$2088`, `$1E9B`) |
| Pause flag | `$1BC5` (`$2222`) |
| Raster-chain register save | zero page `$0C`-`$0E` (`$206B`, `$2081`) |
| Scroll position | coarse column `$0F` (0-40 scrolling right, wrapping at `$29`, `$20C1`; 0-39 scrolling left) and fine scroll `$10` (0-7) (`$2088`, `$2162`) |

## Timing

The play loop runs once per frame at most: it waits for `$1B3B`, which the
raster chain sets in `$2088` (unless `$1BC9` holds it off).

The play-time raster chain, from one recorded frame of Jellyland
(`work/frame-jelly.json`) and the handlers' own writes: `$20F8` sets
`$213D` for line `$2F`; `$213D` sets `$2162` for line `$30` and waits in
the NOP slide `$B17A` for it; `$2162` sets `$21EE` (line `$52`), then
`$2210` (`$72`), `$2222` (`$92`), `$229C` (`$B2`), `$22BA` (`$D2`),
`$18C1` (`$EE`), `$22E9` (`$FA`), and `$22E9` sets `$20F8`. Each handler
writes the hardware vector `$FFFE`/`$FFFF` directly (`$2077`).

## Controls

Joystick in port 2, read once a pass by `$1AB7`. Pause is read in the
raster handler `$2222`: RUN/STOP with the stick centred pauses; RUN/STOP
released with the stick moved resumes. While paused the play loop reads
Q (keyboard row 7, column 6) to quit (`$1EAB`-`$1EBC`).

## Graphics

VSP scrolling: the playfield scrolls sideways by delaying the video
chip's fetch, not by copying characters. `$2162` enters the NOP slide at
`$B182` + column/2 and then writes `$12` and `$1B` to `$D011` on line
`$30` (*live*: one recorded frame shows the two writes five cycles apart
on line 50). `$213D` and the NOP slide make that interrupt land on an
exact cycle.

The score panel at the bottom is all sprites. `$18C1` → `$18D3` →
`$19C2` sets extended colour mode (the frame shows `$D011` = `$5B` on line
242) while `$D016`'s multicolour bit is still on, a combination the video
chip cannot display, so it shows black and every word and number on the
panel is drawn by sprites 0-5 (`work/screens`: the recorded frame drawn
with the sprites switched off shows nothing in the panel).

The loading screen shows the front-end character set at `$5000`
(`$D018` = `$15`, set at `$CBE4`): swap 3 (`$CBF0`) moves the set from
`$7800` to `$5000` and Mayhem's sprite images to `$7800`, swap 4 puts
those images under the I/O chips while the land loads, and swap 5
(`$CE39`) brings both back.

Mayhem's walk: `$EE9E` steps the outline through the eight walking
images (base plus 0, 2 ... 14) each time the counter `$1B50` runs out,
and reloads it with 4 minus the scroll speed `$1BD7` (`$EF24`-`$EF2F`),
so the image changes every 5 minus the speed calls, and every call from
speed 4. A charge steps its outline 0, 1, 2 one a call (`$EF08`-`$EF1C`).
The Graphics tab plays both at one call a frame, the most the play loop
runs (Timing).

## Mechanics

The rules of play (touching, stomping, items, stars, the clock, the
tally, sad and happy) live in the engine: `parts/engine/facts.md`.

## Data tables

Each land's file holds its map, tiles, two character sets, two colour
tables, a parameter block at `$9000`-`$9199`, its object list at `$A000`
and its own tunes; the layout is in `parts/jellyland/facts.md`, and each
other land's facts give only what differs.

## Sound

One music driver, the engine's at `$033C`-`$0A6F`, plays all 24 tunes;
the intro carries its own copy. `parts/engine/facts.md`, Sound.

## How accurate the listing is

Three random samples of the listing's line comments were checked
against the bytes and the code by agents that wrote none of them
(`work/verify/`, kept out of the repository).

| Sample | Seed | Drawn from | Size | With an error | Rate (Wilson 95 %) |
|---|---|---|---|---|---|
| 1, after annotation | 20261009 | all eight parts, 5,500 comments | 80 | 12 | 15 % (8.8-24.4 %) |
| 2, after a full audit | 20261010 | all eight parts, 5,501 comments | 80 | 10 | 12.5 % (6.9-21.5 %) |
| 3, after a second audit of the engine | 20261011 | the engine, 1,675 comments | 40 | 3 | 7.5 % (2.6-19.9 %) |

Every error found was a wrong detail; no comment misdescribed what its
routine or table is for. Sample 1's were "no reader" claims that missed
an indexed read, conditions left out, and template sentences in the land
files; an audit of every comment followed, and 1,101 of 5,540 were
rewritten, 877 of them in the lands. Sample 2 found the lands, the intro
and the ending clean (0 of 44) and 9 errors in 36 engine comments: loop
bounds, a second case left out, and indexed accesses credited to one
cell; a second audit of the engine on those patterns rewrote 344 of its
comments. Sample 3's three were one reversed sentence shared by 65
colour-memory cells, all 65 since rewritten, and a disassembler name
claimed at an address where none is shown. Each sample's findings were
applied before the next was drawn. How the audits went is in
`agent-history.md`.

## Live tests

- Controls, from `parts/engine/work/play.vsf` with each input held 40
  frames (`work/controls.py`, `work/ramdiff.py`): up jumps (sprites 6 and
  7 rise 66 lines and fall back); right and left change `$1BD9`/`$1BDA`
  by +2 and -2 and set `$1B5E` to `$01` and `$FF`; down sets
  `$1B62`/`$1B63`; fire alone changes nothing tracked; right+fire, without
  the charge power-up, gives exactly what right does.
- The clock (`work/verify`, from `parts/engine/work/play.vsf`): over 750
  frames, with non-stopping checkpoints on the time routine `$37E9`, the
  last raster handler `$20F8` (control) and the play loop, `$37E9` ran
  750 times and `$20F8` 749, and TIME fell from 206 to 196. One unit of
  TIME is 75 frames, 1.5 seconds on PAL: Jellyland's 250 units are 6
  minutes 15 seconds.
- The title's lives cheat (Jellyland `$9EF9`, `work/verify/cheat2.py`),
  two runs from `work/title.vsf`. Control: a game started, TIME poked to
  001, the clock ran out, and lives went from 03 to 02. Test: with the
  cheat's position (the operand at `$9F18`) set to 24, the 25th key of the
  sequence (1) wrote `$60` over `$BDC1`; the same clock run-out left lives
  at 03. Typing all 25 keys through the emulator's key matrix registered
  too unreliably to finish the sequence, so the first 24 steps were taken
  from the code, not typed.
- The missed extra life (`work/verify/million.js`, the engine's
  `score_add` `$350B` run in `kit/cpu/cpu6502.js` on
  `parts/engine/work/play.vsf`): from 900,000 points, event 14 (100,000)
  makes 1,000,000 and the lives stay 03; from 990,000, event 10 (10,000)
  makes 1,000,000 and the lives go to 04; event 15 (1,000,000) from
  900,000 gives a life too.

## Text

The engine stores its text as ASCII capitals (`$20`-`$5F`) and draws it
in a big font of 2×2 characters: `$B817` turns each letter into an
index (digits + `$2B`, punctuation through `$B80D`/`$B812`, M and W wide)
and takes the letter's four character codes from the glyph map at
`$B6D5`. No screen-code copy of a string was found by the
letter-difference search (`30-text`). The same glyph map is in the intro
at `$7500` (read by `$8964`-`$897B`) and in the ending; the 47 bytes the
string sweep first noticed (`$B705`, `$7530`, `$B080`) are its letters m
to x.

The intro has two fonts of its own, both drawn as holes in hires cells
over black colour RAM, so the raster colour bars colour the letters: the
big font (characters `$00`-`$68`, glyph map `$7500`, printed by `$88D8`,
proportional) and a small one (characters `$90`-`$AB`, `$888F`). Its
strings are screen codes, with `1` and `2` drawn as brackets.

String sweep, engine: `$B93B` "STATUS : HAPPY!", `$B94B` "STATUS : SAD",
`$B95B` "GAME OVER", `$B965` "CONTINUES : *", `$B973`/`$B982` "CONTINUE :
YES"/"NO", `$B990` "STAGE  COMPLETE", `$B9A0` "TIME BONUS : *** X 100",
`$B9B7` "SUPER TIME BONUS", `$B9C8` "STAR BONUS : *** X 500", `$B9DF`
"SUPER STAR BONUS", `$B9F0` "SKID BONUS  : ** X 1000", `$CB90` "LOADING :
JELLYLAND", `$CEFD` "LOADING . . . ", `$D77D` "MAGIC DUST QUOTA : 10",
`$D793` "STAR QUOTA : 113", `$3FE3` "BONUSDUST ", and the protection's
text at `$46C1`-`$475B`. Each land's file has its own quotas at `$916F`
and `$9185`, the stage card's name at `$913C`-`$913F`, the next land's
"LOADING :" line at `$9151`, and Theo's speech at `$974C`, hyphenated
into syllables.

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- The port was run beside the game's code in a 6502 simulator, with the keyboard answered from the keys held, over 400 runs of 600 frames: sequences typed with wrong keys, keys held for several frames and two keys at once.
- In the emulator, the 25th key wrote the `RTS` and a stage whose clock ran out then left the lives at 03, where the same stage without the cheat lost one; the first 24 keys were set from the code there rather than typed.
- Run beside the game's code in a 6502 simulator, from every pair of digits with the tens 0 to 10 and the units 0 to 9 and from the game-over value, both ports left the same digits as the game: 224 cases.
- The protection screen, a screenshot from the emulator.
- Run beside the game's code in a 6502 simulator on the play snapshot, the port left the same score and lives, and gave the same extra lives, in 27,648 cases: 432 scores (every digit at 0, 8 and 9, all nines, and 400 at random, weighted to 9) with each of the 16 awards and four multipliers.

### how-it-works.html

- One frame of Jellyland, recorded in VICE with every write to the video chip and the sprite pointers during the frame, drawn line by line with the state in force when the beam got there: at column 1, where it was recorded, 104,448 of 104,448 pixels match the emulator's own picture.
- Each screen below is one frame recorded in the emulator: memory as the frame began and every write to the video chip during it, drawn again here.
- Checked two ways: the port prints the six strings the recorded stage card and loading screen show into the same cells the game did (480 screen cells, all equal); and it agrees with `$B817` itself, run in a 6502 simulator, on every character from `$20` to `$5F` alone, every pair of them, and 2,000 random strings, 6,160 strings in all.
- The order of the columns, repeats included, is the order the game's own scroller produced them when it was run in a 6502 simulator from each land's starting point to the end of the map and back to its first column: the same in every column of all five lands.
- Run beside the game's own code in a 6502 simulator for 6,000 frames, more than three whole cycles, the port kept the same counters and copied the same images on the same frames.
- Checked against the intro itself, run whole in a 6502 simulator on the intro's snapshot with a model of the raster's timing: at 11,493 frames of the roll call (all but the 18 whose interrupt finds a page half set up) the screen, colour memory, character set, sprite registers and colours agree with the port.
- Drawn, the Megasaurus page with its names in matches the emulator's screenshot intro-megasaurus-sad.png in all but 76 of 64,000 pixels, one raster line at the foot of the name's colour bars.
- Four of the pages at full brightness match the emulator's screenshots (Steve Rowlands, Ollie Alderton, Tracy Matheussen, John Twiddy) in every one of their 64,000 pixels.
- Checked against the intro run in the simulator, frame by frame: screen, colour memory, both sprite sets and the registers of each half agree in all 954 frames; the drawings at frames 216 and 640 match intro-mayhem-tv.png and intro-apex.png in every pixel.
- One frame of Jellyland, recorded in the emulator with every write to the video chip, its bank and the sprite pointers, and memory as the frame began; drawn here by the site's renderer.
- It matches the emulator's picture of the same frame in all 104,448 pixels.
- One frame of the title, recorded and drawn as the play frame is: 11 of its 104,448 pixels differ from the emulator's picture, all on line 202.
- The recording keeps memory as the frame began, and two of the card's handlers scroll characters on screen before the beam reaches them; drawn from that memory, 860 pixels differ from the emulator's picture.
- It matches the emulator's picture in all 104,448 pixels.

### sound.html

- Run beside the game's code in a 6502 simulator, on the snapshot of the part that holds each tune and started the way the game starts it, the port made the same writes to the SID, in the same order, in every frame of all 24 tunes from the first frame to the driver's end command and past it: 8 057 196 frames.

### index.html

- Every score, price, date and quotation from a magazine was read off the scanned page on the Internet Archive: Commodore Format 26 to 38 and 45 (the item commodore-format-hii-pdf-000), Commodore Force 12 and 64'er of August 1994. The diary's first nine parts were also read in Codetapper's transcription, which agrees with the scans where both were read.
- The ties between the diary and the code were traced in the listings, not observed in play: the speed table from `$CF19` gives 3 at entry `$20`, where walking stops (`$3322`), and 8 at entry `$5D`, where charging stops (`$3370`); the thresholds `$9021` and `$9020` are `$2F`/`$39` in Jellyland, `$2F`/`$3C` in Pipeland, `$33`/`$43` in Spottyland, `$3C`/`$49` in Cherryland and `$4A`/`$4C` in Rockland, so characters `$16`-`$17` are walls and `$4C`-`$4D` are background in every land; the lightning byte `$903D` is 1 in Jellyland and Rockland and 0 in the other three.
- The face at a platform's edge: Simon Forrester's review (Commodore Format 38, page 62) describes it, and `$E253` is the code that picks the second outline when one of the two characters under Mayhem is solid. It was not seen in the emulator.
- Warren Pilkington's article on the Commodore Format Archive (26 September 2020) gives his fix as the operand of the `LDA #$00` at `$BDD1` changed to 9 (`POKE 48594,9` from an Action Replay), the instruction that Discoveries names; the listings printed in Commodore Format 45 were not typed in.

### levels.html

- Checked against the game: that order is the one the engine's own scroller gives, run in a 6502 simulator from the land's start to both ends of the map, and the 40 × 24 window each land's play snapshot shows matches its screen and colour memory cell for cell.
