# Mindfighter — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- The engine is SWAN (the guide's "System Without A Name"). Its tape
  header template, SAVE_HEADER `$7E27`, holds `TGSWANV1.0`; Tim Gilberts
  is one of its three named authors.
- One engine for the 48K and the 128K: it asks the ROM (`$004B`, IS128)
  which it runs on and, on the 128K, pages bank 1 for pictures and bank 3
  for OOPS (PAGE `$85F3`).
- Four parts on tape, `MINDF000.A` to `MINDF003.A`, each a database
  loaded whole at `$9600`; on the 128K each `.A` has a `.B` of extra
  pictures loaded into bank 1 at `$C000` (LOAD_PART `$7C7F`).

## Memory layout

| Thing | Where |
|---|---|
| The screen, the loading picture at the hand-over | `$4000-$5AFF` |
| The engine's font, 96 glyphs of 8 bytes, six pixels wide | FONT `$607C` |
| The bold font | FONT_BOLD `$637C` |
| The window frame's graphics (UDG) | `$667C` |
| The icons' pictures, eighteen of 72 bytes | ICON_PICTURES `$6694`, `$6A54` |
| The engine's code, its tables between | `$6CAB-$8A2F` |
| The condacts' handlers, 125 words | CONDACT_TABLE `$7495` |
| The tape's messages | TAPE_TEXTS `$7D58` |
| The input line (over INIT, which runs once) | LINE_BUFFER `$89F0`, 205 bytes |
| The twelve icons on the icon screen | ICON_TABLE `$89CC` |
| The story's flags, 256 (IX = `$8C93`, F(n) at IX+n) | `$8C93-$8D92` |
| Where each object is | `$8D93-$8E92` |
| The picture buffer, 28 bytes by 64 lines | `$8E93` |
| The part's database | `$9600` up, to `$FFA3` in part 1 |
| 128K: the part's extra pictures | bank 1, `$C000` |
| 128K: 32 positions kept for OOPS, 512 bytes each | bank 3, `$C000-$FFFF` |

The database at `$9600`: a header (`$9600` is 10 in every part; `$9601`
the check byte, 1 when the load finished; the object and bold characters;
the counts of objects, places, messages and system messages), twelve
table addresses at `$9609`, then the vocabulary at `$9621` (each word its
first five letters inverted, its number and its type: verb, adverb, noun,
adjective, preposition, conjunction, pronoun).

## Timing

- The game has no timer of its own: it runs on the ROM's frame
  interrupt (IM 1), which counts FRAMES and reads the keyboard.
- The prompt has a time limit: `WAIT_KEY_TIMED` (`$8144`) waits 64 frames
  for each unit in flag 48 (1.28 s a unit at 50 frames a second). F(49)
  says which waits use it: bit 0 off times the typed line, bit 1 the
  "More..." waits, bit 2 the "press a key" waits. Process 1 entry 0 of
  part 1 sets flag 48 to 200 and F(49) to 6 at the start, so all three are
  timed. When the time runs out, the line ends with F(49) bits 7 and 6
  set; with nothing understood `TURN_LINE` (`$6E8D`) prints system message
  35, "Time passed.", and runs process 2 again (*traced*).
- Process 2 (entries 3 and 4 in parts 1 to 3, 5 and 6 in part 4): after a
  time-out (`TIMEOUT`, F(49) bit 7), `LET 255 173, PROCESS 64` and, when
  flag 48 is more than 39, `MINUS 48 20`; after a line typed in time,
  `LET 48 200`. The waits are 200, 180, ... 40, 20 units, then 20 for
  every later one: 256 s down to 25.6 s (*live*, `port/test/idle.js`, 23
  time-outs from the start of part 1 on the 48K, the game's code in
  lockstep with the port: 12,814, 11,534, 10,253 ... 1,294 frames
  between them). A line typed with flag 48 at 160 set it back to 200
  (*live*, the game's code).
- Process 64 run with flag 255 at 173 is Robin's own turn, the process
  that process 2 entry 36 runs for each other character every turn (flag
  255 names the character's block of flags, 173 Robin's). For Robin,
  entry 9: `CHANCE 50, PROCESS 65, PROCESS 10`: process 65 picks a
  direction by chance (verb 2, then 3, 4, 5, 10, 11 each by a smaller
  chance), keeps it if `MOVE` finds an exit that way that is not to place
  37 or 42, and process 10 moves Robin there and `DESC` describes the
  place. `DESC` runs process 2 again with the time still out, so Robin
  can take a second step at once (*live*: after the tenth time-out at the
  Viewpoint, "Robin scrambled down the rubble mound." and then "Robin
  scrambled up the rubble mound.", the game's code).
- The players' guide shows "Time passed." only as the answer to WAIT; it
  does not mention the time limit.
- The key click is BEEPER for 3 cycles at `$C8` (`$7F6D`); with the
  interrupts off it takes 6,715 T-states (*live*, measured on the ROM in
  `port/test/t-rom.js`).

## Controls

- Letters, digits, space and the punctuation the story's words use;
  DELETE (CAPS SHIFT 0) and the cursor keys left and right edit the line
  (INPUT_KEYS `$7F3C`); EDIT (CAPS SHIFT 1) brings back the last line
  when the line is empty (INPUT_EDIT `$7F0A`).
- ENTER on an empty line opens the icons (ICONS `$87A4`); the cursor
  keys move the pointer and ENTER picks (ICON_LOOP `$87F6`).
- SPACE answers "More..." and "Press any key"; BREAK (CAPS SHIFT and
  SPACE) stops a tape search or, on the 128K, the wait for a printer.

## Text

- Every string is stored with each byte inverted (XOR `$FF`) and ends at
  the byte that inverts to `$0A` (PRINT_TEXT `$7E51`). Inverted, the
  letters are plain ASCII: the font at `$607C` holds glyphs `$20` to `$7F`
  in ASCII order.
- In a string, `$0D` ends a place's description in BRIEF and is a space
  otherwise; the object character (`_` in every part, `$9602`) prints the
  name of the object the sentence is about; the bold character (`@`,
  `$9603`) turns bold on and off.
- Bytes `$80` and up are tokens: token `$80 + k` is string `k + 1` of the
  part's token table (whose first string is a lone `$FF`, unused).
- Lines are 40 characters of six pixels each (PLOT_GLYPH `$83EE` shifts
  each glyph into place with one of four routines).

## Graphics

- A place's picture is decoded into the buffer at `$8E93` (PIC_DECODE
  `$86CB`) from the part's list at `$961F`, or on the 128K from bank 1's
  list at `$C000`, then copied to the screen in the window above the
  text.
- The icon screen draws twelve 24-by-24-pixel icons in two rows of six
  (ICON_BUILD `$894D`); a switch icon shows its other picture when its
  bit of F(29) is set.

## Mechanics

- The story is a database of processes run by the engine's
  interpreter (RUN_PROCESS `$6EEB`, NEXT_ENTRY `$6EFD`): each entry has a
  verb, a noun and a list of condacts, PAW's conditions and actions.
- F(29) holds the player's switches: bit 3 the icons up, bit 4 SILENCE,
  bit 5 BRIEF, bit 6 TEXT, bit 7 SCRIPT.
- Flag 58 names the part the story wants; `$8BD0` the part in memory.
  PART_LOAD (`$7C70`) loads the part flag 58 names when it is not the one
  in memory, called by a new game (RESTART `$6D6D`), by the condact PART
  (A_PART `$7487`, which then goes on with the turn's processes, every
  flag kept) and by a position loaded from RAM, tape or OOPS.
- RAMSAVE keeps flags and objects (`$8C93-$8E92`) in 512 bytes below the
  stack (A_RAMSAVE `$7B84`); OOPS on the 128K keeps the last 32 turns in
  bank 3 (OOP_SAVE `$7A70`, A_OOPS `$7AA2`).

## Data tables

Per part, from the twelve addresses at `$9609`: the tokens, the
processes, the objects' texts, the places' texts, the messages, the
system messages, the connections (exits), the vocabulary, the objects'
starting places, their words, their weights and kinds, and the pictures.

## Sound

The key click is the only sound (`$7F6D`, BEEPER). The game never writes
the 128K's sound chip; on the 128K it reads it only through the ROM, for
the keypad and the printer's ready line.

## Ports

Every I/O access, from the decoded instructions of all five listings:

| Port | What the game does with it | Routine |
|---|---|---|
| `$7FFD` | pages bank 1 (pictures) or 3 (OOPS) at `$C000` on the 128K | PAGE `$85F3`, the only `OUT` in the game's code |
| `$FE` | keyboard, border, key click, tape: only through the ROM (KEYBOARD, BEEPER, LD-BYTES, SA-BYTES) | ROM |
| `$FFFD`, `$BFFD` | never by the game; the 128K's ROM uses them for the keypad and the RS232 printer | ROM |
| `$FB` | the ZX Printer, through the ROM, for SCRIPT on the 48K | ROM |

## The listing's error rate

Sample, seed 1988: 95 comments drawn from the 6,202 of the five listings
(60 written one by one, and five from each of the seven templates the
database's comments were written from), checked by a checker on
claude-opus-5-5 that wrote none of them. Five were wrong in a detail and
none wrong in its main claim: 5.3 %, with a 95 % interval of 2.3 % to
11.7 % (Wilson), 3.1 % weighted by the strata's sizes; the checker may
have missed some. That is over the mark of one in 30. The five were
CONNECTION `$7765` (the carry the other way round), ERROR_HANDLER `$6CC9`
(not every error comes there: a part's load has its own handler),
TAPE_HEADER `$7DED` (LOAD_PART and an error do give the workspace back),
WINDOW_ONLY `$85BE` (it runs on into WIN_COLOURS) and a message of part 2
whose quoted text had its double quotes turned into single ones, as every
text comment the template wrote had. All five were corrected, the
template's quotes in every comment it wrote, and four comments the
checker found wrong outside the draw: C_PARSE `$72C2` (true and false
the other way round), START_TAPE (it starts at `$7E37`, the header's last
byte, and TSAVE prints it from there), TAPE_FLAGS `$7DDE` (`$7E36` is the
header's sixteenth byte) and ERROR_3 `$6CBF` (`$0055` is the ROM's
ERROR-3). An audit of every comment, and a new sample after it, are
recommended.

## Live tests

- `port/test/lockstep.js` runs the game on the kit's Spectrum beside the
  port and compares memory at every turn: the opening, tape saves and
  loads of all four parts, SCRIPT, and 60 random lines in each part, on
  the 48K and the 128K.
- `port/test/whyme.js` (*live*, 48K, on the game's code beside the port,
  identical at every turn): a position saved in part 1 and changed into
  the state that the end of part 1 leaves (flag 58 = 1, flag 221 bit 7)
  loads part 2, which prints "He regained his human form." and asks for
  word 4 of line 8 on page 122. `SLEEP` gets "Sorry! That's not correct!"
  four times in a row with no new question and no end. `WHY ME` gets no
  answer, and then `SLEEP` and `WAIT` play as usual ("Robin fell asleep.",
  "Time passed."). Process 0 entry 1 (WHY, ME): `CLEARB 233 2, NOTURN`, the
  same in parts 2 to 4.
- The same harness, lines `SCORE` then four lines of `XYZZY`: `SCORE`
  (verb 244, above the answer) gets "Sorry! You must enter the required
  word to continue with the game..." and takes one off flag 243; each
  `XYZZY` gets "I didn't understand that." and a new question, flag 243
  counting 1, 2, 3; the fourth prints "Another game?" (the question
  process's `PLUS 243 1, GT 243 3, END`). A wrong word never brings
  process 2 back, since each of process 0's answers ends with `NOTURN`
  (`A_NOTURN` `$7B05` goes on at `$6E8D`); a line with no word the game
  knows goes back to process 2 (`TURN_LINE` `$6E8D`).
- `port/test/tenletter.js` (*live*, 48K, from the opening): `BRIEF`, then
  `SAVE TAPE` as `FRED`: F(29) is `$20` after the save. As `ABCDEFGHIJ`:
  F(29) is `$00`, BRIEF lost. `TAPE_NAME` `$7DBA` returns from inside its
  copy loop when the name fills ten places, before `TAPE_FLAGS` `$7DDE`
  stores F(29) in the header's sixteenth byte (`$7E36`), and `TAPE_DONE`
  copies that byte back after the save.
- The same harness, lines `SCRIPT`, `LOOK` (*live*): on the 128K the first
  letter sent to the printer waits in ROM 0's RS232 loop; BREAK prints
  "Error 21" (report L), a key, and the title of a new game
  (`ERROR_HANDLER` `$6CC9`, then `RESTART` `$6D6D`). On the 48K the game
  goes on with no printer and no error.
- `whyme.js` on the 128K (*live*): after a save to tape, loading a position
  of part 2 loads `MINDF001.A`, then the tape is searched for
  `FRED     B` until BREAK, which prints "Unable to load 'MINDF001.B'.
  Rewind cassette." and loads `MINDF001.B`. `LOAD_PART` `$7C7F` takes the
  `.B` header from `WORKSP` (`$7CD5`), the save's 34 bytes of workspace,
  which `TAPE_HEADER` `$7DED` took and nothing gave back.

## The pictures, per part

Places with a description, and the picture each shows on the 48K, from
`PLACE_PICTURES` `$6BA4` and the part's list (`port/page/ui.js`, held by
`test_pages.js`): part 1, 45 places, 20 their own, 25 picture 1 in place of
2, 3, 4, 6 or 7; part 2, 36, 1 and 35 (6, 8 to 11); part 3, 16, 9 and 7;
part 4, 10, 10 and 0. On the 128K every place finds its own picture.
103 places in all (place 33 in parts 1 and 2, place 106 in all four).
Fifteen pictures, 1 to 14 and 16; picture 1 packs into 1,085 bytes, and
picture 10 is stored unpacked (1,800 bytes with its header).

## The Play tab's pace

`port/cost.json` holds each routine's own T-states, measured on the game's
code by `port/scripts/profile.js` (the kit's profiler) over a random game
in part 1 on the 48K and one in part 2 on the 128K. `test_play.js` replays
the opening (48K), the tape script and SCRIPT (128K) on the page's machine
with each key the game took: the turns start within 15 % of the game's
time from the first. Measured: the opening at most 8.1 % ahead and 4.4 %
at the end; the tape script 6.7 %; SCRIPT 14.7 % at most (the printer's
wait) and 10.4 % at the end. The turn that opens the icons is the one
that runs furthest ahead (about 47 frames); its cause is not found.

## Found after the reader review

- PLUGH (verb 59, part 1 only): process 0 entry 34, `NEWLINE, MESSAGE 48,
  NEWLINE, PLUS 175 20, DONE`. Message 48 is "Mindfighter - Storyline &
  characters Copyright (c) 1988 Strange Obsessions." Flag 175 is Robin's
  health: 50 at the start (process 1 entry 0), `INFO` reports it through
  process 43 (more than 190 "was feeling healthy.", more than 130 "felt
  normal.", more than 60 "was tired.", else "was very weak."), and at 0
  process 2 prints "Robin felt the cold darkness of death sweep over
  him." and ends the story (process 76 in part 1). `PLUS` stops at 255.
  Three PLUGHs took flag 175 from 50 to 110 and INFO to "was tired."
  (*live*, the game's code). SLEEP adds 10 (process 0 entry 32);
  METAMORPHOSE EAGLE needs more than 39 and takes 5 (process 0 entry 24,
  process 71). The players' guide does not mention PLUGH.
- A save or load name of ten characters or more without a space leaves
  `$7E36` from the last tape operation with a shorter name. When that was
  a save from the icons, the byte has F(29) bit 3 set ("icons up"): after a
  later ten-letter `SAVE TAPE` typed at the prompt, the main loop shows
  the icons again (`$87E3`) with no typed line under them. The exit icon
  then returns to `$8C93`, which `RESTART` left on the stack, the processor
  runs the flags as code, passes `$0038` and reaches address 0: the
  Spectrum starts again (48K: the copyright screen; the 128K, in 48 BASIC,
  the same) about 44 frames later (*live*, the game's code on both
  machines: ENTER, the medium icon to TAPE, SAVE as FRED, the exit icon,
  `SAVE TAPE` as ABCDEFGHIJ, then the exit icon).
- `RESTART` (`$6D6D`) clears the flags, so flag 58 is 0, and `PART_LOAD`
  loads part 1 when another part is in memory (`$8BD0`): a new game in
  parts 2 to 4 asks the tape for `MINDF000.A` (*traced*).
- `END` (`$7A4F`): "Another game?"; any answer other than N starts a new
  game (`$6CFA`); N prints system message 14 (the copyright line) and
  resets the Spectrum after 50 frames (*traced*).
- `SAVE DISC` and `LOAD DISC` (noun 254) answer "Invalid device! Please
  select another." on the Spectrum (*live*, the game's code); the guide
  offers disc "if you have the appropriate hardware".
- The vocabulary types `HIM` (noun 29, all parts) and `HER` (noun 30,
  parts 3 and 4) as nouns: only `IT` and `THEM` are pronouns. The players'
  guide uses HIM and HER as pronouns.
- Place 66 has picture 11 in `PLACE_PICTURES` and no description, exits
  or object starts in any part; no exit and no condact with 66 as its
  number leads there. Whether arithmetic on a place flag can reach it is
  not settled.
- Places that no exit leads to (connections `$9615`): part 1 places 0,
  18 and 106; part 2 places 77 and 106; part 3 places 101 to 104 and 106;
  part 4 place 106. No exit joins the ship (part 1 places 45 to 49) or the
  air vents (part 2 places 65 and 74 to 82) to the rest of their part
  (the page's map computes these from the table).
- Place 18 (Remains of a Shelter): the table gives place 17 no exit down.
  `EXAMINE THE RUBBLE` at place 17 prints system message 89 "By chance,
  Robin moved a few rocks to discover a way down." and sets flag 211
  bit 7 (process 31 entry 2); `DOWN` at place 17 then runs process 10
  entry 67, which sets Robin's place to 18. Before the examine, `DOWN`
  answers "Robin couldn't go down - only south." (*live*, the game's code,
  48K: D, E, S, S, S, E, S, N, N, N from place 1).
- `METAMORPHOSE EAGLE` sets Robin's place by `LET 253 n`: part 1 process 71
  entry 2 at places 42 and 44 to place 45 (the deck); part 2 process 71
  entries 3 and 4 at places 34 and 35 to places 74 and 78 (the vents)
  (*traced*).
- Part 3: `SOUTH` at place 88 prints messages 121 and 122, waits for a key
  and moves Robin to place 101 (process 0 entry 28). Process 1 entry 1
  (place more than 100 and less than 106) adds one to flag 38, waits for a
  key and describes the next place; at place 104 entry 0 comes first, sets
  the characters' flags and runs `PART 3`, which loads part 4 (*traced*).
- Place 0 holds only MINDFIGHTER after its BRIEF mark. Process 1 entry 0
  (`AT 0`) gives the flags their starting values, prints system message 14,
  waits for a key and moves Robin to place 1 (`GOTO 1`). Place 106 is "This
  story is over. LOAD a saved position, OOPS, or QUIT to begin again." in
  every part; process 76 (part 1) clears flags 175 and 48 and moves Robin
  there; process 2 runs it when flag 175 is 0, among others (*traced*).
