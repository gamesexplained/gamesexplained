# Platoon — verified technical facts

What is true of the game as a whole: how its parts follow one another, and what they share.
Each part's own facts are in `parts/<id>/facts.md`, where one exists; the rest are in each
part's listing.

## The four programs

| Part | File | Section | How it ends |
|---|---|---|---|
| load1 | OVL1, side 1 | the jungle and the village | the trapdoor, with the torch and the map, loads LAY2 (load1 `$B09F`, `$3D74`) |
| load2 | O1, side 2 | the jungle and the village, a second copy | as load1 |
| load3 | O2, side 2 | the tunnels, then the dugout | dawn in the dugout loads LAY3 (load3 `$1BD2`, `$C3F6`) |
| load4 | O3, side 2 | the jungle maze and Barnes's bunker | every ending loads LAY1, which loads O1 (load4 `$C06A`, `$C111`, `$3DC2`) |

Each program fills memory from `$0400` and nothing is carried between them.

## What every part shares

- A copy of the same music driver at `$E000`: `sid_init` `$E0DE`, `start_tune` with Y = 0, 10
  or 20 (`$E20F` in loads 1 and 2, `$E222` in loads 3 and 4), and `play_music` once a frame
  (`$E395`, `$E3A8`). Three tunes in each part. `test_music.js` runs all nine through the
  page's player (the game's own driver on the kit's 6502, as sid.js runs it) against the driver
  run directly, 3,000 frames each.
- Where each tune starts: load3 tune 0 at `$04C0` (title) and `$B718` (end screens), tune 10
  at `$04D3` (tunnel play), tune 20 at `$1A50` (the dugout); load4 tune 0 at `$0490` (title)
  and `$C072` (end screens), tune 10 at `$1B62` (jungle play), tune 20 at `$3027` (Barnes's
  bunker on screen).
- load3 rooms: ten rooms, found by matching the map pointer, column, and window against
  `$1859`-`$1881`; all ten stand on map squares of code 3. Each has eight message numbers at
  `room_objects` `$19D1` and box edges at `$1891`/`$1931` (right edge 0: no box).
  `next_object_box` `$0D57` ends rooms 1-9 at `cpy #$0F`, `#$17` ... `#$5F`, one box short of the
  next room's first, so box 7 of rooms 1-9 is never tested; rooms 4 and 6 have a box there
  ("Looks like a stool to me").
- load3 tunnel attacks: scripts `attack_ahead` `$C2B1` (kind 1, from water ahead; a hit jumps to
  step `$11`), `attack_side` `$C2EE` (kind 3, from step 1 down the passage or step 5 from a side
  passage), `attacker_death` `$C2D5` (kind 4); pairs of picture and frames. Pictures 14-17 and 20
  are in `show_attacker`'s tables but in none of the scripts.
- M turns the music on and O turns it off, handing the voices to the sound effects (load1
  `$08A5`, load3 `$26D0`, load4 `$1DE9`).

## The listing's error rate

Sample 1: seed 41015, 60 comments drawn from the 3,172 comments of all four listings, checked
by one checker on claude-opus-5-5[1m]. 15 of the 60 were wrong in a detail or outright: a pause
flag read as a frame wait (load4 `$056F`), a sound tick read as a tune start (load4 `$C016`),
timer operands read as appearance delays (load3 `$22AA`), sprite positions given the wrong axis
(load4 `$0F19`), a CIA mask said to stay off (`$0400`), and smaller slips in counts and
targets. All 15 were corrected, with the other comments that said the same (the load2 copies
and load4's sprite table `$0F16`-`$0F24`). At 15 in 60 the 95 % interval for the rate is about
15 % to 37 %, a lower bound since a checker misses some. An audit is recommended.

## Live tests

- 7 October 2026, load1: holding Z, A, C, H and 1 changed `$2BC8` from `$EA` to `$60`
  (`parts/load1/facts.md`).
- 15 October 2026: `test_music.js`, every SID write of nine tunes over 3,000 frames, the page's
  player against the driver on `kit/cpu/cpu6502.js`: no difference.
- 22 October 2026, load4: setting the program counter to `$28E2` from the jungle started the
  unused Space Invaders game, with its shields, rows and bombs (`reference/hidden-invaders.png`).

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- Holding the five keys in the emulator changed `$2BC8` from `$EA` to `$60` (7 October 2026); N writes the `$EA` back.

### graphics.html

- The cassette's own bytes, recorded in VICE once the picture was in, and drawn as the video chip draws them.

### music.html

- `test_music.js` checks every tune: each write to the sound chip, over 3,000 frames, matches the game's own code.
