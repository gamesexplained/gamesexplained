# Skool Daze — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`
(`work/entry.sna`, taken at `$6900` after the hand-over).

## Build

No version string or build number is in the image. The tape is the TOSEC
dump named in `orientation.md` (SHA-256 `e7fc17bd…bbda`): a BASIC loader
and one turbo block holding the whole 48K game. `build` in `game.json`
stays empty.

## Memory layout

| Thing | Where |
|---|---|
| Loading picture | `$4000-$5AFF`, loaded with the game; the game draws its own screen over it |
| Cast screen's text line | `$5B00-$5BFF` (the printer buffer), 8 pixel lines of 32 bytes |
| Stack | from `$5CFE` down, over the BASIC loader (`handover` `$5EE0`) |
| Hand-over stub | `$5EE0-$5EFC`; `$5F00-$5FFF` is a stale copy of `$6000-$60FF` |
| Code | `$6000-$7EE3`, `$F300-$FA6B`, `$FE40-$FE7E`, and short routines in page tails (`$xxE8-$xxFF` of pages `$AD-$B8`, `$E4EC`, `$EAE0`, `$EAEB`, `$EDE0`, `$EEE0`, `$EFE0`) |
| Variables | `$7F00-$7FFF` (`view_column` `$7F00` … `rng_pointer` `$7FFE`) |
| Skool tiles | `$8000-$97FF`: three sets of 8 pages, for map columns 0-31, 32-63, 64-95; page = set base + pixel line, offset = tile id |
| Skool map | pages `$98-$AC`, one per row (21 rows): offsets `$00-$5F` tile ids of columns 0-95, `$80-$DF` their attributes |
| Character buffers | offsets `$60-$7F` of pages `$98-$AC`, one page per character |
| Lesson command lists | offsets `$E0-$FF` of pages `$98-$AB`: the list id for each lesson id; page `$AC`: the lesson descriptors |
| Sprite cells | pages `$AD-$B8`, page = `$AD` + 4 × column + row of the 3 × 4 cell sprite; offset = animatory state (`$00-$67` facing left, `$80-$E7` right) |
| Sprite tiles | `$B900-$C8FF` boys, Eric and the pellets; `$C900-$D8FF` the teachers; graphic and mask pages alternate, 8 pixel lines |
| Font | widths at `$D920-$D97F`, pixel columns 1-5 at offsets `$20-$7F` of pages `$DA-$DE`, in ASCII order |
| Names | `$D980`, 14 bytes each: ERIC, BOY WANDER, ANGELFACE, EINSTEIN, MR WACKER, MR ROCKITT, MR WITHIT, MR CREAK |
| Lines reasons | 16 of them, two 16-byte lines each, offsets `$80-$FF` of pages `$DB-$DE` |
| Questions and answers | `$DF00` elements, `$E0F8` capitals, `$E2F0` battles (21 each, 12-byte fields) |
| Board texts | `$E500-$E9FF`: 8 for the boys, 8 for each teacher, 32 bytes each |
| Boxes | `$EA00` screen saved under a box, `$EB00` name box, `$EC00` reason box, `$ED00` lesson box, `$EE00` panel labels, `$EF00` logo; 24 attributes and 192 pixel bytes each (`draw_box` `$7519`) |
| Messages | `$F000-$F2FF`; the stories of the special playtimes at `$FF00` |
| Command lists | `$FADB-$FDEB`; their addresses at `$FE80` (ids `$80-$CE`) and `$FED0` (`$D0-$DE`) |
| Timetable | `$FE00-$FE3F`, 64 lesson ids |

## Timing

- The main loop (`main_loop` `$6767`) runs once per frame at most: it
  waits for FRAMES (`$5C78`) to change. *Live:* 500 passes in 500
  frames during a playtime, with 1500 calls of `move_character` `$6235`
  (three characters a pass) and 500 interrupts.
- The lesson clock `$7FF7` starts at `$1500` (`next_lesson` `$66E6`) and
  falls by one a pass, so a period lasts 5,376 passes, about 107.5
  seconds. *Live:* it fell by 500 in those 500 frames.
- Eric moves when his timer `$7FE8` reaches 0: every 4 passes running,
  9 walking (`eric_finish_move` `$6500`, `$7FE9`).
- Characters other than Eric move one at a time, three a pass, round robin
  over pages `$98-$AB` (`move_characters` `$6226`); a slow character skips
  every other turn (`walking_speed` `$62B2`).

## Controls

| Key | Action | Routine |
|---|---|---|
| O, P | left, right (run); o, p walk | `key_left` `$6652`, `key_right` `$66AA` |
| Q, A | up and down the stairs | `key_up` `$65E4`, `key_down` `$657F` |
| S | sit or stand | `key_sit_stand` `$6CAF` |
| H | hit | `key_hit` `$F492` |
| J, L | jump | `key_jump` `$F499` |
| 0, F, C | fire the catapult | `key_fire` `$F46E` |
| W | write on a blackboard, Enter to finish | `key_write` `$F650` |
| U | after a special playtime's story, "I understood" | `wait_for_u` `$F778` |

Capital letters run and small ones walk: bit 5 of the key code at `$7FFC`
selects the walking delay. Keys come from the ROM's LAST_K (`read_key`
`$673A`); a Kempston joystick is read at port `$1F` (`read_joystick`
`$67D8`). The control choice (`choose_controls` `$68A0`) asks
"CONTROL KEYS - Normal/Kempston/Cursor/Int2?" when the player answers Y
to the names question; Interface 2 and cursor joysticks are handled by
remapping the digit keys (`$688C`, `$6896`).

## Graphics

- The play area is the top 21 character rows. Each cell is drawn by
  `draw_cell` `$610B`: the skool tile, then each character whose 3 × 4
  sprite covers the cell, ORed through the graphic page and ANDed with
  the mask page.
- Only marked cells are redrawn, from the redraw map `$7F0C-$7F5F`
  (`redraw_marked` `$6992`).
- The view scrolls 8 columns at a time as Eric nears an edge (`$7F00`).
- Writing on a blackboard changes the board's skool tiles in pages
  `$80`/`$88` (`write_char_on_board` `$7142`); a speech bubble borrows
  tiles `$EF-$FF` (`open_bubble` `$734E`).

## Text

The game's text is ASCII in its own proportional font (no private
alphabet). Control codes: 0 ends a text, 2 starts a board's second line,
3 ends a spoken message, `$10-$17` print the names at `$D980` (as the
player may have changed them), `$18` prints "Please Sir - I cannot tell
a lie . . ."; `Q` in a question is replaced by the code of the record
asked about (`next_message_char` `$70D2`, `ask_question` `$7A32`).
Numbers are drawn from a 3-pixel digit picture built at `$D90B`, with a
0 after every number, so the panel shows ten times the stored value
(`print_number` `$76C8`).

## Ports (register census)

| Port | Instruction | What the game does | Routines |
|---|---|---|---|
| `$FE` | `OUT ($FE),A` | the speaker (bit 4) and the border (bits 0-2) | `ring_bell` `$6752`, `give_lines` `$7700`, `play_tune` `$7E17`, `hit_sound` `$EAE0`, `names_screen` `$EDE0`, `buzz` `$FE40`, `sweep` `$FE62` |
| `$1F` | `IN A,($1F)` | the Kempston joystick | `read_joystick` `$67D8` |

The keyboard is never read directly: the ROM's interrupt routine at
`$0038` scans it into LAST_K. No port of the 128K machine is touched.

## Mechanics

- **Characters.** Pages `$98-$A2` are eleven little boys, `$A3-$A6` Mr
  Wacker, Mr Rockitt, Mr Withit and Mr Creak, `$A7` Boy Wander, `$A8`
  Angelface, `$A9` Einstein, `$AA` and `$AB` the two pellets, `$AC` Eric.
- **Command lists.** Each lesson gives every character a list of commands
  (`set_command_lists` `$671B`): go to a place, wander until a signal,
  find a seat, write on a board, teach. Signals (`$7FC8-$7FDB`) are how
  the characters wait for each other; signal `$00` is never raised, so
  "wander until signal 0" lasts the period.
- **Timetable.** 64 lessons at `$FE00`, run in order; a lesson descriptor
  at `$AC00` + id gives the teacher and the room. In a game (phase not 0)
  a playtime is replaced 3 times in 8 by one of three special playtimes
  (`lesson_id` `$F905`, `special_playtime` `$6E33`).
- **Lines.** `give_lines` `$7700`: 10-80 (100-800 on screen), only when
  the teacher stands in the view; Eric's go to `$7FC6`, Angelface's and
  Einstein's to the score, Boy Wander's nowhere. At 1000 (10000 on
  screen) Eric is expelled (`expel_check` `$F9BB`).
- **Phases.** `$7FEA`: 0 demonstration; 1 hit the 15 shields; 2 the
  shields flash and the safe can be opened; 3 put the shields out again;
  then a new term (`next_phase` `$F8B4`). Shields hang on rows `$9A`,
  `$A0`, `$A6` and are worth 10, 20, 40 (`hit_shield` `$6DEF`); a full
  set is worth 200, the safe 100, putting them out 500.
- **The combination.** `new_combination` `$F855`: Mr Wacker's letter
  (A-P) first, the other three teachers' (A-Z) in a random order. A
  teacher knocked down in phase 2 shows his letter (`teacher_down_letter`
  `$F955`, `show_letter` `$F970`), Mr Creak excepted; Mr Creak only when
  his birth year, the year of one of the 21 battles, is written on the
  board of his classroom (`birth_year_check` `$F6D7`). His check and his
  question about the year run in phase 1 or 2 (`creak_check_due`
  `$F8F6`, `creak_question` `$F923`), so his letter can be had before the
  shields flash. Eric opens the safe by jumping to row `$A1`, column
  `$0A` with the combination written on a board (`jump_reach` `$F726`).
- **Blackboards.** Key W starts Eric writing only at the top floor's
  columns `$2C-$2F` and the middle floor's `$1C-$1F` and `$2B-$2E`
  (`key_write` `$F650`): the Reading Room, the White Room and the Exam
  Room by the room tables at `$7790` and `$779C`. A board someone wrote on
  and nobody wiped gets four used slots in its record, so nothing Eric
  types there counts for the combination or the year.
- **Reaching a shield.** Character rows `$9B`, `$A2` and `$A9` stand
  1, 2 and 3 rows below the shield rows `$9A`, `$A0` and `$A6`.
  `eric_jump_up` `$F51E` raises Eric one row and tests that row
  (`jump_reach` `$F726`, then `$6DE2`): the top floor's shields. Standing
  on a knocked-down boy (`eric_on_a_boy` `$F563`) Eric is one row up, and
  a jump from there (`eric_on_a_boy_count` `$F5AB`) tests the row above:
  the middle floor's. A pellet that meets a teacher lying knocked down
  (state bits 0-2 at 7) rises (`pellet_rise` `$6DC6`, offset `$71` set to
  5 and counted down before each move): four rows up, testing the cell
  at its row + 1, so from row `$A9` it tests `$A9` to `$A6`, the bottom
  floor's shield row on its last move. Traced in the port's code, which
  runs in lockstep with the game; not tried live.
- **Pellets.** `launch_pellet` `$7057` sets offset `$71` to 13;
  `pellet_flight` `$6D1C` counts it down before each move and stops at
  0, so a pellet moves 12 columns, and tests for a character only when
  the count is below 8, on moves 6 to 12. On the top and middle floors it
  stops at column `$39` or `$26`, the wall between the classrooms.
- **Sitting.** A boy sent to find a seat sits only facing left
  (`seek_seat` `$6C7C`, `at_chair` `$6BF0`), knocking off whoever sits
  there (`sit_on_chair` `$6B7D`). Eric sits on a chair only facing left;
  otherwise on the floor (`key_sit_stand` `$6CAF`).
- **A knocked-down character's list waits.** `move_character` `$6235`
  runs the interrupting routine at offset `$6F-$70` instead of the
  per-move routine and command list while there is one, so a character
  knocked down by a pellet (`pellet_hit` `$6D84`, 20 counts of
  `knocked_down` `$6A46`) stops his list for that long.
- **The demonstration.** Phase 0: Eric follows the last little boy (`$A2`)
  about and sits when he sits (`read_eric_key` `$F5DA`); a key starts a
  game (`demo_interrupted` `$7DFA`).

## Data tables

- **The boys' board lines** (`$E500`) name two Microsphere games,
  "WHEELIE" and "SKYRANGER". Outside sources, read 12 December 2026:
  Wheelie, Microsphere, 1983
  (https://spectrumcomputing.co.uk/entry/5670/ZX-Spectrum/Wheelie);
  Skyranger, Microsphere, 1984
  (https://en.wikipedia.org/wiki/Microsphere_(software_company)).

See the memory layout. The command lists are 2-byte routine addresses
followed by their parameters, ending in a 0 byte; ids `$80-$CE` are
indexed at `$FE80`, `$D0-$DE` (the special playtimes) at `$FED0`.

## Sound

All sound is the speaker bit of port `$FE`: the bell (`ring_bell`
`$6752`), the two buzzes of a lines box (`give_lines` `$7700`, `buzz`
`$FE40`), the tunes (`play_tune` `$7E17`, note table `$7E07`; the
opening tune at `$7E61`, "Au clair de la lune" at `$7EB2`), footsteps
(`click` `$FE52`), and the sweeps (`sweep` `$FE62`) for a pellet and
Eric knocked down, and sixteen of them for a shield (`shield_sound`
`$E4EC`).

- **Three sounds run with the interrupts off**: the bell (DI at `$6752`,
  EI at `$6765`), a tune (DI at `$7E17`, EI at `$7E20` once the tune
  ends) and a shield (DI at `$E4EC`, EI at `$E4FD`). FRAMES stands still
  and the keyboard is not scanned while they play; every other sound runs
  with the interrupts on.
- **The bell lasts 4,601 toggles.** `ring_bell` sets H to `$11` and
  counts HL down, and its one caller, `next_lesson` (`$66FD`), leaves L
  at `$F9` from HL = `$7FF9`: `$11F9`. *Measured* by
  `port/scripts/record-sounds.js` with L at `$F9`, 12 December 2026:
  2.86 seconds of the Spectrum's time.
- **The bell, the tunes and the lines box are slowed by the ULA**, because
  their loops are in the contended RAM below `$8000`. *Measured* on the
  kit's 48K Spectrum (`kit/spectrum/machine.js`, which models the
  contention), 12 December 2026: a stretch of the bell or a tune takes
  1.518 times its uncontended T-states while the ULA reads the 192 lines of
  the picture, and the lines box 1.365 times (`port/scripts/costs.js`,
  over two games). Each note is therefore about a musical fifth lower
  (two thirds of the frequency) during the picture than during the border, a warble at 50 Hz: for the opening
  tune's first note the speaker's half-period was 2630 T-states in the
  picture and 1728 in the border (`port/scripts/record-sounds.js`).

## Bugs

- **The jump is silent but for a click.** `jump_sound` `$EAEB` calls
  `$F562` where the sweep at `$FE62` was meant. `$F562` is the
  displacement byte (`$48`, run as `LD C,B`) of the `JR NZ` at `$F561`,
  the last instruction of `eric_jumping` `$F533`, and the processor runs
  on into `eric_on_a_boy` `$F563`. With H at `$03` it reads a row and column from the ROM (`$0361` =
  `$C6`, `$0362` = `$20` in the 48K ROM), finds no boy lying there, and
  returns; only the click at `$FE52` follows. *Live:* one jump ran
  `$EAEB` once, `$F562` once, `$FE52` once and `$FE62` never.

## The listing's error rate

**Sample, seed 20261212.** 65 comments drawn from the 779 in the listing
(60 written by hand, 5 from the 51 comments on padding between routines,
which share one template), checked by a second session of
`claude-opus-5-5` briefed cold with `60-verify/checker.md`. 10 were wrong,
every one confirmed against the code: one wrong and nine wrong in a
detail. The route of a GOTO on the destination's own floor had been
described as the route from the bottom floor, and the walls at columns
`$26` and `$39` taken for staircases (`$6496`, and `$63BE` with it); the
random routine was said to change HL', where it saves HL and changes
nothing but A, the flags and its pointer (`$61A1`); a boy facing right
never finds a chair (`$6C7C`); `$6E3F` had a caller it does not have; the
catapult's state keeps only the facing bit (`$702C`); the writing on two
of the three boards is yellow, not white (`$715F`); `$7519` had two more
sources; Eric's board record is cleared only on a clean board (`$F650`);
in phase 2 a jump away from the safe does nothing (`$F726`); and a boy
knocked off his chair gets up one column to the left (`$6C64`). All 10
were corrected, with the comments that said the same. The rate is 15.4 %
(95 % interval 8.6 % to 26.1 %, Wilson), over the mark of 2 in 60; the
checker may have missed some. An audit of every comment is recommended.

## Live tests

ZEsarUX 13.0 over its remote protocol, from `work/play-playtime.sna` (a
playtime in a game), 12 December 2026:

- breakpoints counting without stopping at `$6767`, `$6235` and `$0038`
  for 500 frames: 500, 1500, 500;
- the lesson clock `$7FF7` read before and after: `$1289` to `$1095`;
- key J held 6 frames, breakpoints at `$EAEB`, `$F562`, `$FE62`, `$FE52`,
  `$F499`: 1, 1, 0, 1, 1.

The kit's 48K Spectrum (`kit/spectrum/machine.js`, running the game's own
code with the 48K ROM), from the game's start at `$6900`: SPACE in the
demonstration, N at the names question, then no key but U, held once
the story had been told. 12 December 2026, the demonstration ended at
different passes (60, 62 and 200) to reach each special playtime:

- **Mumps** (lesson `$F3`, the first playtime of the game): the story
  began at frame 1073; signal `$1D` (Angelface on Eric's place, bit 5
  of `$7FCB`) rose at frame 3057, and Mr Rockitt's message became
  "You have mumps ERIC..." (`$FA96`) at frame 4382; the game then
  returned to the demonstration.
- **Einstein** (`$F4`): the story at frame 2223; signal `$1D` (Einstein in
  the study) at frame 5465; Mr Wacker's "TAKE 2000 LINES YOU NASTY BOY"
  (`$DE00`) at frame 6357, and Eric's lines 200 at the next period.
- **The pea-shooter** (`$F5`): the story at frame 2823; Boy Wander lowered
  signal `$1A` at the fire escape at frame 6078; Mr Wacker's `$DE00` at
  frame 6810. Mr Wacker can only go on past the fire escape while `$1A`
  is raised, so he had arrived first.
- The screens in `reference/story-*.png` are these runs' screen memory at
  chosen frames, drawn at twice the size.

## The Play tab's port

- The whole game, 339 routines and entry points, is ported to JavaScript
  in `port/src/`, with the ROM's interrupt routine (FRAMES, the keyboard
  into LAST_K); `play.html` is built from it (`port/scripts/build-play.js`).
- *Live* in lockstep with the game's code on the kit's Spectrum
  (`port/test/lockstep.js`): 136 saved moments of play (the
  demonstration, names, cursor and Kempston games) for 600 to 1200 passes
  each, every byte of memory equal at every pass; and two games from the
  start in `test_play.js`, 1500 passes on the keyboard and 1200 on the
  Kempston stick with the cast shown, every pass equal.
- The page's clock keeps the game's pace by the measured cost of each
  stretch of code (`port/cost.json`): over those two games it took 47.1
  and 127.3 seconds of the Spectrum's time where the game took 47.1 and
  127.0 (0.04 % and 0.19 %).
- The random number routine (`random` `$61A1`) XORs FRAMES with a byte
  from a pointer that walks all of memory, ROM and code included. The page
  carries the game's data, an excerpt of the ROM (`rom-excerpt.json`) and
  no code; for the bytes it does not carry it reads fixed stand-in values,
  so its random numbers differ from the game's where the pointer passes
  over code.
- The port's reading of the code changed 26 listing comments
  (`accuracy`, step `play`; the story is in `agent-history.md`).
- *Live*, `test_pages.js`: the eleven sounds the pages carry equal a new
  recording of the game's routines edge for edge, and the skool block's
  drawing of the demonstration's first frame equals the Spectrum's screen
  at all 49,152 pixels.

## Leads

- `key_down` (`$657F`) tests bit 6 of Eric's status `$7FFB`, a bit that
  no routine sets (`eric_flags` lists bits 7, 5, 4, 3, 2 and 0-2), so its
  branch never runs. Not shown on the site: nothing reaches it in play.

