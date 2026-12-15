# Potty Pigeon — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki has no page for the game (searched 15 December 2026).
- Wikipedia, "Potty Pigeon", https://en.wikipedia.org/wiki/Potty_Pigeon, read 15 December 2026: written for the ZX Spectrum by Shaun Hollingworth as Percy the Potty Pigeon, published by Gremlin Graphics in 1984; the C64 version by Antony Crowther; on the C64 the pigeon collects twigs to build a nest; reviews in Crash (70 %), Sinclair User (6/10), Commodore User (13/20).
- Steam, "Percy the Potty Pigeon (C64/Spectrum)", https://store.steampowered.com/app/2283170/, read 15 December 2026: a 2023 re-release of both versions by Pixel Games UK. "Swoop down into traffic to pick up twigs from the road, then return to the nest while dodging an increasing number of enemies"; drop eggs on enemies and traffic for bonus points.
- Retro Video Gamer, review of the C64 version, https://www.retrovideogamer.co.uk/pottypigeonc64/, read 15 December 2026: the theme from All Creatures Great and Small plays in the game, a funeral march when the pigeon dies.
- Lemon64 and MobyGames refused the fetch (HTTP 403) on 15 December 2026.
- No manual or inlay for the Cosmi disk release was found. The game's own screens are the main source: the title screen, the panel (SCORE, LIVES, HI-SCORE, TIME), "LEVEL n" in the attract mode and "GAME OVER".

## Features

| Feature | Status | Where |
|---|---|---|
| Title screen: PRESS SPACE TO START, the title's letters fly in, a credit line scrolls: WRITTEN BY A.CROWTHER, IDEA BY LISA MATHER AND TONY CROWTHER, DEATH TUNE BY BEN DAGLISH, GRAPHICS BY A.CROWTHER | live | `$6007` title loop, `$5F6F` title interrupt; PRESS SPACE TO START at `$6148`, the credit line at `$6378`-`$6477` (screen codes); reference/title.png |
| SPACE or fire on joystick port 2 starts play | live | `$6201`, `$623A`, start at `$621A` |
| Keys 1 to 9 on the title screen start play at that level (not documented anywhere found) | live | key table `$64CB`, scan `$64E6`, `$650A` stores the level in `$562C`; key 0 is not in the table |
| Attract mode shows each level in turn with "LEVEL n" | traced | `$60B5` loop, `$60DE` steps `$562C`, text at `$60F1` |
| The pigeon flies at a fixed place on the screen; joystick up and down move it (2 pixels a pass, `$3C` to `$DA`) | confirmed | `$1485`, `$14BA`, `$14CE`; the keys drive every row but row 2 ($DC00 = $04), so every key in column 2 moves it up and every key in column 7 down except D and X, the two on row 2 that a $FB would have chosen alone: D and X tried live, no move; A and V moved it |
| Left and right set the landscape scrolling: each push speeds it up in that direction or slows it, 8 speeds | confirmed | `$133C` turns the stick and keys into `$CB` = `$0C` or `$17`; `$C168` changes `$17BB` (direction) and `$17BC` (speed) |
| Fire or SPACE drops a dropping (the Steam text says egg); it falls and splats | confirmed | `$14FD` state machine on `$17C1`, `$5654` starts it |
| Dropping on cars, cats, birds and the plane scores | differs | The dropping scores on a car (20, `score_car_hit` `$C82C`), the cat (50, `$C873`) and the rival pigeon (10, `$C8E1`). Birds are knocked down by flying into them (`$C966`) and score 10 when they land (`$5DC8`). Planes and balloons cannot be hit: touching one kills the pigeon (`$C9BB`, `$C9FC`) |
| Pick up a twig from the ground and carry it to the nest; the nest grows | differs | `$56B1` and `$57D4`. In this Cosmi release they are never called (`$C001` calls `$9C75` where the Gremlin release calls `$CF29`), so the pigeon never takes a twig: held over a twig for 40 passes, `$5624` stayed 0. With `$C001`-`$C002` changed to `$72 $9C` it took the twig within 4 passes |
| A level ends when the nest is built; the next is faster with more enemies | differs | `$6260` steps `$562C` when the nest's right half `$40C9` reaches `$51`. Unreachable in this release, for the reason above; levels 1 to 9 are reachable only by the title keys |
| TIME bar runs down; when it is empty the pigeon dies | live | `step_time_bar` `$CB79`: a step every 120 frames (10 steps counted in 1,200 frames), 132 steps from full to empty, 5 minutes 16 seconds; then `start_dying` |
| Enemies: cars on the road, cats, birds, a plane; more as the level rises | live | level set-up `$5996`-`$5B96` reads `$562C`; reference/level-*.png |
| Lives (the panel shows 2 at the start); a hit makes the pigeon fall to the ground with a sound and the funeral march | live | `$CBE3`, `$CBFB`, tune `$CC3F` |
| GAME OVER, letters falling, back to the title; high score kept | live | `$CD70`, `$62CE` high score |
| In-game tune (All Creatures Great and Small, by the review) | differs | `$CF29` two-voice player; never called in this release, see the twig row |
| Pause: added by Cosmi | live | `$9C75`. Any of F3, S, F, H, K, colon or C= pauses; any of F5, E, T, U, O, @ or Q resumes. `=` does nothing |
| RESTORE | live | NMI `$1385` jumps to `$6305`, which resets the stack, banks BASIC back in and goes back to the title; pressed in play, the title came back |

## Beyond the documentation

- The Cosmi release never runs its own twig and nest routine or its
  in-game tune (above). Only the title keys reach a later level.
- `$6499` was meant to write the `CBM80` reset signature but reads instead
  of writing (`$64A8` is `LDA` where the Gremlin release has `STA`).
- `ALL` carries an older build of `TOP` at $9600-$9FFF and a
  disassembler at $7800-$84FF, left over from development.
- The music data at `$8500`-`$90B2` holds two tunes: the death tune
  (`$8500`-`$886B`) and the title tune (`$8900`-`$90B2`), whose melody and
  bass the unused in-game player also plays. What lies past each tune's
  end is not read.

## Open questions

- What the sprite frames no code shows were drawn for: a snail
  (`$C9`-`$CA`), a man with a handcart (`$CB`-`$CD`) and a coin turning
  into a 100 points sign (`$ED`-`$F2`). The walker is the ferret
  (Gremlin's advert, 1984: "starving ferret").
