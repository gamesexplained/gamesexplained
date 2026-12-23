# Qix — TODO

Tier: Silver (100 % coverage on the ledger, facts and features complete,
the minisite built with a player for all eleven tunes, verify done with
a sample checked by a second agent). Copy is `agent-draft`.

## For Gold

- A human pass over the page, section by section (`kit/style.md`).
- The 375 generated comments ("part of a table, referred to by a routine",
  "variable N of game_vars") are true but thin: describe the variables of
  `game_vars` ($1550-$15D2) and `music_vars` ($E009-$E071) one by one.
- The sample found 13 % of hand-written comments wrong in a detail; the
  six were fixed and the edge-walk names audited. The Qix's movement
  routines, audited against the port, held six more wrong comments, so
  other families read only once may hold as many. Draw a second sample
  before calling the listing measured.

## Open questions

- What the 500 points for trapping a Spritz are: no such constant was found.
- What `TITLE1` and `TITLE2` are (both loaded at `$7F00` during boot and
  overwritten by `ALIEN` before the game starts).
- Why the game loads `TAITO` between levels when nothing runs it.
- The purpose of the unreferenced bytes at `$B6A8` and `$C853`-`$C9FF`.
- Test in the emulator whether a line drawn fast and finished with fire held
  scores as slow (double), as the code says (facts.md, controls.html): the
  points follow the fire button at the line's last step only. If it does,
  it is a Discoveries section.
- What effect 2, which nothing plays, was meant for: play_sfx lets it cut
  into another effect, as it does the alarm and a death.
- Which tune is which in play (title is tune 10; the end-of-level tunes
  are shuffled): a name for each would help the music section.

## Ideas for the page
- Any British review of the C64 version: the Overview pass of 21 December 2026
  searched only American magazines of 1989 (Compute!, Compute!'s Gazette, Commodore
  Magazine, RUN, Info, Computer Gaming World and VG&CE).

- The Qix viewer (How it works, section 02) runs both Qix on two-Qix levels, but has no
  drawing: a split, which ends the level, and the claim it scores could
  be shown by letting the reader close a line across the field.
- The Sparx's edge walk, stepped on a small drawn field, showing the
  junction choice towards the Qix.
- The spiral death trap from the attract demonstration, replayed from
  `demo_spiral_dirs`/`demo_spiral_len`.

## The Play tab (branch `game/c64/qix-play`)

The aim is Platinum: every routine ported to JavaScript and held in lockstep
with the game's own code (`kit/skills/core/70-minisite/play.md`).

Done: `port/test/lib.js` starts the game at `$8000` from the listing alone and
stands in for its three loads, so the lockstep needs neither the disk nor an
emulator. The title, the menu, play, a game's end, a level's end and the end of
the demonstration all run on it.

What the port has to know:

- **Size**: about 21,200 bytes of code in 252 called routines: 13,600 the
  engine, 2,100 below `$2000`, 1,800 the title and demonstration, 500 the sound
  effects, 3,200 the music player.
- **A pass** starts at `$8A73`. Its checkpoints are the calls at `$8A7B`,
  `$8A7E`, `$8A81`, `$8A84`, `$8A87`, `$8A8A`, `$8A9D`, `$8AAA`, `$8AAD`, `$8AB8`,
  `$8ABB` and `$8ABE`; the wait for the interrupt's tick (`$B2`) is at `$8AA1`.
- **Raster waits**: wait_48 and its entries (`$1A7F`), the menu (`$810D`),
  wait_frames_or_input (`$81FE`), sound_off's fade (`$87E7`),
  wait_bottom_sprites_off (`$9053`) and demo_wait_frame (`$C4A6`).
  level_complete (`$163F`) and drive_error_wait (`$1C66`) poll the stick.
- **Interrupts**: irq_play (`$8392`), the menu's chain (`$820A` and the two
  after it), the demonstration's (irq_demo) and level_complete's own (`$1688`).
  RUN/STOP's pause waits inside irq_play (pause_check).
- **Random numbers** come from the cycle CIA 1's timer is read on, which a port
  does not have. In the lockstep, hand it the numbers random_range and
  shuffle_tunes gave the game, in order; on the page, draw them from its clock.
- **Routines that drop their return address** (two `PLA`s: claim_check,
  demo_wait_frame's fire) and next_level's return through a pushed address leave
  the routine that called them: find them all before splitting the port up.
- **PAL or NTSC**: `$02A6` tells the start-up which. The kit's machine is PAL, so
  the lockstep and the page run the game's PAL path; the analysis ran on NTSC.
- **The Qix** is already ported (`mechanics.html`, QixMover) and can seed
  qix_step and the line routine.
- **The loads** become copies of data on the page: the title's picture, menu,
  font, sprites, tunes and tables, and never the program.

Then: the lockstep with the game's code standing in, the routines by group
(drawing and field; Qix; walkers, roamers and Fuse; marker, claim and fill; panel
and scores; title, menu and demonstration; sound), the pace, the page with the
site's switches and a thumb joystick, a level picker, `test_play.js`,
`play-browser.js`, the `play` row in `accuracy` and `platinum` in `game.json`.
