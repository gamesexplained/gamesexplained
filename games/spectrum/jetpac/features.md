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
- Wikipedia, "Jetpac", https://en.wikipedia.org/wiki/Jetpac, read 12 December 2026, for its references only
- Personal Computer Games, issue 1, June 1983, page 5, "Psst – is this the Ultimate?",
  https://archive.org/details/personalcomputergames-magazine-01/page/n6/mode/1up
- Computer and Video Games, issue 21, July 1983, page 136, review,
  https://archive.org/details/Computer_Video_Games_Issue_021_1983-07_EMAP_Publishing_GB/page/n135/mode/1up
- Crash, issue 3, April 1984, Spectrum guide,
  https://archive.org/details/Crash_No._03_1984-04_Newsfield_GB/page/n63/mode/1up
- Spectrum for Everyone, "Spectrum compatibility issues", https://www.spectrumforeveryone.com/?p=464

## Features

| Feature | Status | Where |
|---|---|---|
| Jetman builds his rocket from three parts, then fills it with six pods of fuel, and flies to the next planet. The base stands on the pad; the middle and the top lie on two ledges | confirmed | part handler `$651F`, fuel spawn `$6630`, rocket `$6707` |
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
| "16 waves of aliens, with four spaceships to assemble, each of which is divided into three sections" (Personal Computer Games) | confirmed | eight alien kinds by the level's low three bits (`$6A64`), four rocket models by its next two (`$6733`); level 16 is level 0 again |
| The game selection "appears after each game is played" (Personal Computer Games) | confirmed | `game_over` `$6155` goes back to `game_selection` `$61F5` |
| Aliens on later planets "become more intelligent and are able to track you with ever increasing accuracy" (C&VG) | differs | only the kinds of waves 5 and 8 steer towards Jetman (`$6AEF`), and wave 4 aims up or down while diving (`$6423`); nothing reads the level to make an alien faster |
| "Re-assemble the ship after five planets. Five levels of different aliens." (Crash) | differs | a new rocket on the fifth planet, after four; eight kinds of alien |
| "Jetpac runs on any ZX Spectrum" (C&VG) | differs | on a 128 the screen goes black once play begins (`$7359`; live in ZEsarUX) |

## Beyond the documentation

Found in the code, not in the manual.

- The level 4 aliens score 55 points however they die: shot, crashed into
  a ledge, or out of time. Left alone they earn the player points
  (`diver_destroyed` `$6481`; seen at 275 points with no shot fired).
- The random number generator never feeds back on itself. As loaded, the
  instruction at `$69D3` reads the last random number (`$5DCE`), but
  `unpatch` (`$698B`), which every new game calls before its first pass,
  makes it read the ROM byte at `$0244` instead.
- Every keyboard read writes to port `$FD` first, which a 48K ignores and a
  Spectrum 128 takes as a paging command: the bottom-right half-row's read
  (`$7359`) sends `$7F` to `$7FFD`, which shows the 128's second screen
  and locks it there, so the picture goes black once play begins
  (confirmed live in ZEsarUX's 128k machine).
- Kind 8 bonus items come half the time; the other four kinds an eighth each.
- Two kinds of bonus item are invisible three quarters of the time
  (`bonus_blink` `$64F9`).
- The code block loads four bytes higher than it runs: the relocator moves
  it down and the last four bytes come from past the end of a 16K
  machine's memory (`relocate` `$5B80`).
- One-byte block "2" puts the main loop's `JP (HL)` into a system variable;
  block "3" sets FRAMES, which the start checks.

## Open questions

- None: every feature above is traced in the code, and the ones marked live were seen.
