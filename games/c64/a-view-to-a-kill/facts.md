# A View to a Kill — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshots named in `orientation.md`.

The game is five programs, and each has its own facts, listing and
symbols under `parts/<id>/`: `parts/intro/facts.md`, `parts/paris/facts.md`,
`parts/city-hall/facts.md`, `parts/mine/facts.md`,
`parts/finale/facts.md`. An address is always an address in the part
named with it. This file holds what spans the parts.

## Build

Five programs, loaded one at a time from the tape (on the disk from a
menu, each unpacked over the whole of memory), each started at its own
entry (`orientation.md`):

| Part | Entry | Interrupt in play | Screen | Sound |
|---|---|---|---|---|
| intro | `$8020` | `$CC00` | bitmap, banks 1 and 2 | the Bond theme, speech |
| Paris | `$43B0`, then `$5A00` | `$5026` | `$0400` | the theme, effects, speech |
| City Hall | `$1000` | `$4022` | `$0400` | the intro's tune, effects |
| mine | `$5660` | `$1022` | `$4000` | Paris's tune, effects |
| finale | `$8000` | the KERNAL's | bitmap `$2000`, `$6000` | none |

No mission loads the next: the player resets the computer and loads the
next file from the tape, as the intro's last credit line says. The intro
loads the next file itself when its credits end (`load_next_program`,
intro `$C4A7`). ABORT in City Hall (`word_abort`, `$966A`) and the mine,
and RESTORE in the mine (`menu_screen`, `$0C00`, a `JMP start_game`),
restart the section at once.

## The codes

The three later parts start at a KERNAL "PLEASE ENTER CODE" prompt with
the same routine (`read_code`: City Hall `$1088`, mine `$5707`, finale
`$804C`): five characters through CHRIN, compared with a fixed string. A
match stores 1 in `$1BA0`; RETURN before five characters stores 0 and
plays on without the code (the finale goes back to its prompt instead);
a wrong code is read again, with no limit on tries.

| Given by | Where it is shown | Code | Checked by |
|---|---|---|---|
| Paris, on a catch | the telex, Paris `$8140` | CCPHJ | City Hall `$10D8` |
| City Hall, on escape | `mission_complete`, City Hall `$1334` | DB4CT | mine `$5757` |
| the mine, on defusing | `mission_complete`, mine `$0AFE` | ILVCT | finale `$809C` |

- Every code is fixed text. No part computes one from play: there is no
  score, no time or result in them (read in each part's end routine).
- `$1BA0` is the same address in all three parts, and a part reads it
  once, at its end:
  - City Hall (`$7096`): with the code, reaching room 76 with Stacey shows
    DB4CT; without it the game starts again (`$8600`).
  - mine (`$25F2`): with the code, the right bomb digits show the end
    screen, ILVCT on the disk, only IL on the cassette (`win_text`
    `$0A50`, see `parts/mine/facts.md`); without it the bomb goes off, whatever the digits (`game_over`, `$25D0`).
  - finale: written, never read. The ending plays only after ILVCT.
- *Live*, 8 October 2026: CCPHJ, DB4CT and ILVCT were each accepted at
  their prompts. City Hall's end with and without CCPHJ, and the mine's
  with and without DB4CT, behaved as above (`parts/city-hall/facts.md`,
  `parts/mine/facts.md`). Every prompt compares only the first five
  characters typed (finale `$8061`-`$806E`).
- So a part can be played without its code, but only
  Paris gives a code without one: City Hall and the mine can be finished
  only by a player who typed the code that came before.

## Code the parts share

Bytes identical at the same addresses, compared in the unpacked images:

| What | Where |
|---|---|
| the three-voice music driver | intro and City Hall `$C621`-`$C7FE` |
| the Bond theme's notes | intro and City Hall `$E000`-`$E9FF` |
| the second tune's notes | Paris and mine `$E000`-`$FBE6` |
| `read_joystick` | City Hall `$4700`, mine `$17A0` |
| `tick_clock` | Paris `$4170`, City Hall `$6E40` |
| the "OK" sound | City Hall `$6B50`, mine `$3B7D` |
| `read_code` | City Hall `$1088`, mine `$5707`, finale `$804C`, apart from the addresses they name |
| `menu_screen`, apart from its text and addresses | City Hall and mine `$0B00`-`$0D1E` |
| the end text with ILVCT | mine `$0A50`-`$0AFF`, and most of it among City Hall's loader leftovers (ILVCT at `$0AF6`) |

All four playable parts read the joystick in port 2 only (`$DC00`) and
stop CIA 1's timer A, so the KERNAL never scans the keyboard during play;
the keyboard is used only at the code prompts.

## Leftovers

Each part carries bytes nothing in it runs or reads:

- intro: unreachable code at `$9A00`, `$9D00`, `$C500` and `$C5C3`, and
  stale bytes ending in "MOZOOM1000" (`$9FF6`).
- Paris: the file's depacker at `$0800`, and its packed data's tail.
- City Hall: an older code prompt (code "QRS21", `$967B`), an older end
  screen ("WEBL DONE 007 YOUR CODE IS 111122", `$7E5A`), most of the
  mine's end text among loader leftovers at `$0800`-`$0AFF`, and the text
  "MONITOR$C*" left by a machine-code monitor (`$9CF6`).
- mine: stale bytes at `$0D1F`-`$0FFF`, and four map tiles whose bytes
  spell "ZOOM" (`$9FFC`).
- finale: memory nothing in the part reads, holding bytes that match
  Paris's code in part.

The text leftovers end at the top of a page, most at `$9FFF`: disk intro
"MOZOOM1000" (`$9FF6`), cassette intro "MOBOTIMON*" (`$9FF6`), cassette
City Hall "MONITOR$C*" (`$9FF6`), mine "ZOOM" (`$9FFC`), disk City Hall
"TOPZOOM" (`$48F9`-`$48FF`). `$9FFF` is the top of BASIC's memory, where
BASIC stores string values downwards, and a shorter string written over a
longer one leaves the longer one's first letters (MO + ZOOM1000, MO +
BOTIMON*). So these are probably file names held in BASIC strings on the
developers' machines when the programs were saved (MONITOR$C000 is
Commodore's machine-code monitor). Not proven: nothing records how the
files were saved. Paris's map file holds "MON*" at `$9EEF`,
which `patch_map` (`$4140`) overwrites with road at every start.

## The copies

Every fact here comes from Domark's PAL cassette (the contributor's
recording, `work/tape.tap`, not committed). Each part's listing is built
from `work/tape.vsf`: the disk listing's memory with every byte the tape
loads laid over it, so bytes the tape does not load (screen RAM, some
zero page) keep the disk's values. Facts first found on Domark's
uncracked PAL disk were rechecked against the cassette's code; a cracked
copy was studied as well. The About tab lists where the three differ.
The cassette was compared with the disk on 14 December 2026, all five
programs:

- as the crack: City Hall (gauges, two multicolour Bond sprites, thin
  letters, red/yellow blink, item 45 weight 2), no ABORT screen in City
  Hall or the mine (mine `$0C00` is `JMP $2540`), music compare 2 instead
  of 3 (Paris `$7AB9`, mine `$7BB9`, intro and City Hall `$C6B9`), the
  Paris locator call intact (`$5099` jumps to `irq_sound`, `$51E9` is
  `LDA $02E0`; ran 534 times in 10 s in VICE), intro `$90CD` NOPs;
- as the disk: Paris landing table, damage limit, altimeter reload 21
  (`$531E`), police; mine pace (`$254E` 10, `$2E5E` 128, `$2558` JSR) and
  map; credits text; the whole finale;
- the cassette's own: intro last line "RESET MACHINE AND....LOAD YOUR
  FIRST MISSION...." (`$947E`), and the end loads the next tape file and
  jumps to `$0800` (`$C4B3`); Paris lacks the disk's CIA interrupt
  switch-off at `$4F5A`.

Bytes that differ only because the game changes them in play were left
out: Paris's 31 roadblock-site cells (arrows and junctions on the tape,
cleared at start), the mine's play buffer and counters.

## Live tests

| Test | Part | Result |
|---|---|---|
| each code at its prompt | City Hall, mine, finale | accepted |
| four intro boots, start moved a tenth of a second each time | intro | the credits scrolled in all four (`parts/intro/facts.md`) |
| Bond's room set burning, with and without CCPHJ | City Hall | the DB4CT screen; a new game |
| `end_check` run with set digits, with and without DB4CT | mine (disk) | ILVCT; `game_over` |
| `mission_complete` `$0A00` run (kit simulator, and VICE 4.0.0 after loading the mine from the .tap, 15 December 2026) | mine (cassette) | IL, then 26 stray characters from `$0B00`-`$0B19` |
| ABORT in City Hall | City Hall (disk) | `menu_screen` |
| a chase with sound option 3, 30 s | Paris (disk) | no call of `locator_beep` |
| the same on the cassette, 10 s | Paris (cassette) | `locator_beep` 534 calls; lamp colours 2 and 4 |
| rooms 1-4 burning, room 5 at 14, one fire pass | City Hall (disk and cassette) | rooms 17-19: 13, 1, 254; `$0404` = 1 |
| room 8 drawn with door codes 0-7 (kit simulator) | City Hall | 0 and 6 wall; 1-5 and 7 same as 4 |
| pause flag set to a digit / `$1C20` = 1 | mine (cassette) | clock stops / clock counts up |
| the instruction page | Paris | no music |
| main-loop passes against frames | mine | 494 passes in 503 frames |

## Bond's figure after a drink

- With `bond_energy` (`$1B5B`) at 128, `draw_bond_figure` (`$8915`, city-hall) run on the kit's
  6502 fills all 42 rows (energy 41 already fills them all: a value of n fills n + 1 rows), then
  its index wraps below zero and the extra rows write Bond's outline over `$3480`-`$34FF`,
  Stacey's shapes, and the full figure over his own again. The same pass then redraws Stacey's
  figure (she is in Bond's room) or clears her shapes (she is not), so the screen shows Bond full
  and Stacey unchanged. At a point about every 20 seconds, the figure first loses a row 88
  points later, about 29 minutes.

## The police follow the player's arrows

- `car_cell_update_case3` (`$4E80`, paris) writes `junction_marks` (`$4EC8`: $18 up, $12 right,
  $14 down, $16 left) into a junction cell ($12-$19) when the car moves one block (3 cells,
  `block_step_lo`/`_hi` $4EC0/$4EC4) out of it. `police_ai` (`$4C00`) reads the cell under each
  car ((Y / 8) x 126 + X / 8 + $9372: one row down and four columns left of the sprite's place)
  and takes a junction marker's low three bits as its heading.
- `test_police.js` runs `police_ai` on the kit's 6502 over a map whose junctions hold the arrows
  of a drive (right, down five blocks, right, from the start block 16,18): the car passes
  through every block of the drive in order. It turns as it enters a junction's centre cell, so
  it runs four pixels off the middle of the road.
- The live heading tables at `$69A0`-`$69BF` are filled from `$68A0` by `init_game`; the listing
  holds zeros there, so a run from the listing copies them first.
