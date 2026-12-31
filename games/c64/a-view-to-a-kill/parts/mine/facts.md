# The mine: facts

The mine program of Domark's cassette (file D on the disk). Every fact names the routine or table it
comes from, in this part's listing.

## Memory

VIC bank 1: screen `$4000`, the panel's character set `$4800`, the mine's
multicolour character set `$5000`. `$01` = `$36` in play; the interrupt
is `raster_irq` (`$1022`) through `$0314`.

| Range | What |
|---|---|
| `$0A00`-`$0AFF` | `mission_complete` and `win_text`, of whose code only IL fits, at `$0AFE` |
| `$0B00`-`$0D1E` | `menu_screen`, a `JMP start_game`, and the rest of a menu screen nothing reaches |
| `$1000`-`$3FFF` | the code, the panel screen (`$1D50`-`$1F17`), the variables (`$1B00`-`$1BA0`) |
| `$4400`-`$47FF` | May Day's sprites (`$10`-`$1F`) |
| `$5660`-`$575F` | `code_prompt`, `read_code` and "DB4CT" (`$5757`) |
| `$5800`-`$7AFF` | Bond: four stacked sprites, 35 shapes each (`$60`-`$EB`) |
| `$7B40`-`$7CC7` | the music player |
| `$7CD0` | `welcome_page` |
| `$8000`-`$BA97` | the mine: 100 rows of 150 tiles |
| `$BB01`-`$BCB7`, `$BD00`-`$BFFF` | the panel's colours; the objects as placed |
| `$E000`-`$FBE6` | the tune, under the KERNAL: the same bytes as Paris's |

## Start

`code_prompt` (`$5660`) and `read_code` (`$5707`) compare five CHRIN
characters with "DB4CT" (`$5757`): a match stores 1 in `$1BA0` (`$572D`),
RETURN stores 0 (`$5747`), and both go on to `welcome_page` (`$7CD0`) and,
on fire, `start_game` (`$2540`). A second "DB4CT" at `$575C` is never read.

ABORT (`opt_abort`, `$3A90`) and RESTORE (`restart_vector`, `$1764`) go
to `menu_screen` (`$0C00`), which on the cassette is `JMP start_game`: the
mine starts again at once. On the disk it opens a screen of RESTART GAME
and RETURN TO MAIN MENU, which loads the file MENU, chosen with a
pointing hand, sprite shape `$FB` (`$7EC0`); the cassette keeps that
screen's code and the hand behind the jump, never reached.

## The screen

- Three raster bands: the panel at line `$FB` (`irq_panel`, `$103E`, which
  also runs the clock, the music, the stick and the scroll), the mine at
  `$8A` (`irq_playfield`, `$107E`) and its colours and the panel's flashing
  at `$91` (`irq_playfield_set`, `$10B9`).
- The hazards and the belts are stepped by the main loop, once a pass
  (`hazards_and_belts`, `$2CD6`, called at `$2558`): a JMP at `$10CD`
  passes over the calls left in `irq_playfield_set`. The main loop waits 10 × 256
  loops each pass (`$254D`), so it runs about once a frame. *Live*, 8
  October 2026: 494 passes in 503 frames. The hazards step every 8, 9
  and 7 passes, the belts every 2 (`$1B46`, `$1B49`, `$1B4C`, `$1B61`).
- The word strip scrolls a step every 16 × 255 loops (`menu_scroll_step`,
  `$2DFD`), and a wait after fire is let go lasts 128 × 255 loops, about a
  quarter of a second (`short_delay`, `$2E5D`).
- Bond stays in the middle and the mine scrolls both ways
  (`scroll_engine`, `$2156`). `map_to_buffer` (`$1100`) expands the 2 × 2
  tiles into a buffer at `$1400`; `buffer_to_screen` (`$1700`) copies 14 rows
  of 41 characters.
- Collisions come from reading the screen around Bond (`probe_front`
  `$2B4D`, `hazard_test` `$2B93`, `probe_feet` `$2BC1`), not from the VIC's
  collision registers.

## Bond

`player_control` (`$2700`) runs one of six states in `$1B25`: standing,
walking, jumping, falling, climbing and hurt. A fall of `$41` passes or
more hurts (`$29FE`). A hurt lasts 30 passes, each taking `$30` more
clock ticks (`$2B2C`-`$2B38`), about 29 s of the clock per hit. There are
no lives and no score.

## The clock

The clock starts at 90:00:00 and counts down two hundredths a frame
(`clock_tick`, `$1C20`); at zero (`$1B24`) the part starts again at
`$2540`. PAUSE sets `$1B80`, which the interrupt tests at `$106C` to skip
the clock; the music plays on.

## Items and words

Fire opens the item list (`item_menu`, `$2E80`) and then the words
(`action_menu`, `$2D00`): RETURN, EXAMINE, USE, GET LIFT, WINCH UP, WINCH
DOWN, PAUSE, ABORT. EXAMINE finds an object at Bond's feet or just ahead
(`$36F6`).

- Dynamite and lighter: the dynamite marks a rock fall within -8 to
  +5 tiles (`$3827`); the lighter removes it with a shake and a flash
  (`$39E0`, `$1170`). Blasting rock fall 3 frees May Day (`$3E00`).
- The conveyor handle reverses the conveyor belts (`$3A0D`), which carry Bond
  (`$1900`, `$2CA3`).
- Planks bridge one gap, always the same one (`$3970`, `$8656`); a rope
  hangs from Bond's tile (`$38D8`).
- The lift is called with GET LIFT and ridden with the stick (`$3A95`,
  `$3C01`).
- The winch takes four parts (`$1B90`). WINCH DOWN needs May Day freed and
  Bond at row `$0D` in the right of the mine (`$3F23`); WINCH UP needs the
  four parts and five digits entered, wherever Bond is (`$3F8E`).

## The bomb

- Numbered items enter digits: the item's type minus 2, so 1 to 7
  (`$389C`-`$38D3`), and only in the right half of the mine above row `$55`
  (`$389E`-`$38A8`).
  Each is stored at `$1B73` + the count (`$1B78`).
- The detonator (object 50) can be taken only with four winch parts and
  five digits (`$375B`).
- `end_check` (`$25E0`) runs when Bond reaches map column `$15` carrying it.
  It compares the five digits with 6, 7, 1, 3, 4 (`$26F0`) and then reads
  `$1BA0` (`$25F2`), its only reader. The right digits with the code
  entered go to `mission_complete` (`$0A00`): "CONGRATULATIONS 007 /
  MISSION COMPLETE / YOUR CODE FOR THE NEXT PROGRAM IS", then the code,
  and a loop at `$0A4D`. The cassette sets the code's line four places
  further right than the disk, so only IL fits before `$0B00` and the
  text has no `$FF`: the copy prints 26 bytes of `$0B00`-`$0B19` as stray
  characters up to the `$FF` at `$0B1A`. *Simulated*, kit's `machine.js`
  on the cassette listing, 15 December 2026: the screen read IL and the
  stray characters. *Live*, VICE 4.0.0, 15 December 2026: the mine loaded
  from the cassette's .tap (fourth file) and sent to `$0A00` showed the
  same. The disk shows ILVCT (*live*, VICE). Anything else goes to `game_over` (`$25D0`),
  four flashes of the explosion and a new start.
- So the mine cannot be won without City Hall's code: after RETURN at the
  prompt, even the right digits set the bomb off.
- *Live*, 8 October 2026, storing five digits and starting `end_check`
  directly: 6 7 1 3 4 with `$1BA0` = 1 reached `$0A00`; the same digits
  with `$1BA0` = 0, and 6 7 1 3 5 with 1, both reached `game_over`.
- MI6-HQ gives the detonator combination as 32768; the code this part
  checks is 67134.

## Music and sound

Three voices of note triples (frequency high, frequency low, length) from
`$E000`, `$EAD1` and `$F755`, stepping after three frames and then two
(`mus_tempo_phase`, `$7B21`; every third frame on the disk), and
looping when voice 1 reaches `$EAD1` (`music_play`, `$7BAB`). `sound_ok`
(`$3B7D`) and `sound_fail` (`$3B9C`) borrow voice 2 from the tune. No
speech.

## Shared with the other parts

`read_joystick` (`$17A0`) is City Hall's `$4700`; most of `win_text` is
in City Hall's loader leftovers; the tune is Paris's. Only port 2 is read
(`$DC00`); CIA 1's timer A is stopped, so the KERNAL never scans the keys.

## Open

- Digits have no limit (`$38AA`-`$38B1`): the 14th lands on `$1B80` and
  stops the clock (*live*, cassette mine in VICE, 14 December 2026: pause
  flag set to a digit value, clock held). The 46th lands on `$1BA0`, but
  `end_check` also needs the count to be exactly 5 (`$25E0`), so a wrap
  after 256 would be needed, and digits 174-256 overwrite `clock_tick`'s
  code at `$1C20`-`$1C72` (VICE: 1 at `$1C20` made the clock count up).
  Whether a full lap can survive is not known.
- With `$1B16` = 0, touching some lit hazard glyphs spins the main loop for
  good at `$2BAB`-`$2BB7`: nothing in the loop or the interrupt writes
  `$0335` or `$1B16` (their only writers are `$2B96` and `$3A4B`). The
  cassette's file also holds 2 at `$1B16`, so neither release can reach it.
- The GEIGER meter (`$3000`) reads (`$C7` - row + column) / 21, rising to
  the right and upwards, always shown. The manual (cassette release) says
  the Geiger counter, if found in City Hall, is shown in the mine and
  shows how close Bond is to the bomb; the code ignores City Hall and the
  detonator (object 50 at column 136, row 29). Thirteen NOPs at
  `$3011`-`$301D` may mark a removed test.
- `welcome_page` does `LDX $FF`, `TXS` (`$7D1D`), putting 7 in the stack
  pointer; `LDX #$FF` was probably meant. `start_level` resets the stack.
- A new start does not clear `$1B16`, May Day's freed flag `$1B96`, or the
  per-type counters `$1B11`-`$1B23`.
- The planks' handler compares with `$54`, which no object is, so the
  branch at `$8651` never runs.
- The map holds four tiles at row 54, columns 88 to 91 (`$9FFC`-`$9FFF`),
  whose bytes spell "ZOOM" in PETSCII, on the disk and the cassette. The
  same word ends a page of memory in the intro (`$9FF6`, "MOZOOM1000") and
  in City Hall (`$48F9`, "TOPZOOM", inside the torch icon). Probably a
  file name held in a BASIC string when the file was saved
  (`../../facts.md`, Leftovers).
- `type2_count` (`$1B16`) reads 2 straight after the mine is loaded from
  the disk and started (VICE), and the cassette's file holds 2 too, so `hazard_test`'s endless loop at `$2BAB`
  never runs and the helmets (objects 40 and 41) change nothing.
- EXAMINE's upper test (`$3727`) subtracts 5 from the object's column; for
  object 40 at column 3 it wraps to 254, so object 40 can never be
  examined or taken (VICE: refused from every column 4 to 10).
- Object 48 (the number 7) lies in a pit two steps wide. Jumps end on its
  floor; a rope fired there takes Bond out (the steward's recording of a
  complete play, 2021). A rope tried from one spot in it in VICE could not
  be climbed, so where he stands matters. Blasting rock fall 14, the
  pit's floor, also drops Bond to a pit where a rope can be climbed (VICE).
- A sixth digit makes `code_count` 6: EXAMINE then refuses object 50, and
  with object 50 carried the end check at map column `$15` lets play go
  on (VICE).
- `fall_drift_period` and `fall_drift` start at 1 on a fall, but the count
  that slows the drift is `idle_timer` (`$1B66`), which runs 7 to 1 every
  few passes whether Bond stands or walks, so a fall from the same place
  can land in different places.
