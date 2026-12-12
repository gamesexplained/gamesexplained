# Jetpac — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The cassette inlay's instructions, as World of Spectrum transcribes them,
  https://worldofspectrum.org/pub/sinclair/games-info/j/Jetpac.txt, read 12 December 2026
- Wikipedia, "Jetpac", https://en.wikipedia.org/wiki/Jetpac, read 12 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Jetman builds his rocket from three parts lying on the ledges, then fills it with six pods of fuel, and flies to the next planet | confirmed | part handler `$651F`, fuel spawn `$6630`, rocket `$6707` |
| A new rocket every fourth planet; the others start with the rocket already built | confirmed | `start_level` `$60A9` |
| Eight kinds of alien, a new kind each planet, the eighth followed by the first again | confirmed | `alien_types` `$6A64`, `alien_frames` `$6945` |
| Bonus items (gems, gold and others) worth extra points | confirmed | `spawn_bonus` `$65DF`, `bonus_item` `$6498` (250 points each) |
| One or two players, taking turns | confirmed | menu `$6201`, `swap_players` `$616A` |
| Keyboard or Kempston joystick | confirmed | `read_left_right` `$733E`, `read_kempston` `$733A` |
| Keys (inlay): left Z X B M, right X V N SYMBOL SHIFT, fire on the second row, thrust on the numbers row | differs | left is Z C B M; thrust is the Q-P row; the number row hovers (`$742D`); fire is the A-ENTER row (`$7374`) |
| Pause | confirmed | CAPS SHIFT held, `end_of_pass` `$69BD` |
| Five lives; an extra life each time the rocket takes off | confirmed | `$6707` adds one; `place_jetman` `$619A` takes one each time Jetman appears |
| Points: 25 to 80 an alien by kind, 100 a part or pod picked up, 250 a bonus item | confirmed | `add_score` `$70F9` and its callers |
| A high score kept between games | confirmed | `update_high_score` `$6398` |

## Beyond the documentation

Found in the code, not in the manual.

- The level 4 aliens score 55 points however they die: shot, crashed into
  a ledge, or out of time. Left alone they earn the player points
  (`diver_destroyed` `$6481`; seen at 275 points with no shot fired).
- The random number generator stops feeding back on itself after the first
  frame: a patch writes the ROM address `$0244` where the program held
  `$5DCE` (`unpatch` `$698B`).
- Every keyboard read writes to port `$FD` first, which a 48K ignores and a
  Spectrum 128 takes as a paging command (`read_left_right` `$733E`).
- Kind 8 bonus items come half the time; the other four kinds an eighth each.
- Two kinds of bonus item are invisible three quarters of the time
  (`bonus_blink` `$64F9`).
- The code block loads four bytes higher than it runs: the relocator moves
  it down and the last four bytes come from past the end of a 16K
  machine's memory (`relocate` `$5B80`).
- One-byte block "2" puts the main loop's `JP (HL)` into a system variable;
  block "3" sets FRAMES, which the start checks.

## Open questions

- What a Spectrum 128 does with the writes to port `$FD` (see above).
