# 1942 — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- Elite Systems' release with the credits below the title picture and the
  boxed panel, on a 1986 PAL disk. The loading picture reads "© Japan
  Capsule Computers (UK) Ltd 1984".
- `reset_header` at `$8000` carries `-> S.M.G. JUNE/JULY 86`. The
  high-score table opens with SMG, GJF and AEB (`high_scores`). The
  title credits Stephen Green with coding and graphics.
- The Cutting Room Floor describes two releases, and in one a message and
  a demo at `$B8E7` and `$B700`. In this image `$B6A2`-`$BA5F` holds bytes
  of Commando in their place. No other text was found by the string
  sweep in PETSCII, screen codes or with the credits' offset of 10.

## Memory layout

| Thing | Where |
|---|---|
| Program, first part | `$0A50`-`$2EFC` |
| Variables and tables | `$0CB4`-`$1441`, zero page |
| Two character sets to copy from | `$3000` landscape, `$3800` title |
| Panel characters, six sprites, screen | `$4000`, `$4280`, `$4400` |
| Character sets in use | `$4800` sea or title, `$5000` land |
| Sprites | `$5800`-`$7FFF` |
| Reset hook, message screens | `$8000`, `$8030`-`$8D53` |
| Landscape pieces, their records | `$9000`-`$B22F`, `$B230`-`$B6A1` |
| Waves, scripts, pictures | `$BA60`-`$C90E` |
| Title picture | `$CA00`-`$CC7F` |
| Sound driver, tunes, effects | `$E000`-`$FBC8` |
| Leftovers of Commando | `$0A0E`, `$B6A3`, `$C910`, `$CC80`, `$FBCC`, and part of `$4400` |
| Leftovers of Ghosts 'n Goblins | `$D000`-`$DFFF`, `$FC02`-`$FFF9` |

The leftovers were compared byte for byte with the listings of those two
games in this repository, at the same addresses. The files `.5`, `.4` and
`.3` are whole ranges of memory, `$0850`-`$3FFF`, `$4000`-`$CFFF` and
`$D000` up, so whatever lay between the game's parts was saved too. An
earlier Ghosts 'n Goblins disk had files `.4` and `.5` of the same sizes
(track 12, sector 13).

`text_sprites` holds 19 sprites of a ninja (pointers `$ED` to `$FF`) when
the game starts; `clear_text_sprites` wipes them before the title.

`$01` is `$35` in play (*live*: port reads `$35`). The video chip uses the
second bank, `$4000`-`$7FFF`; `$DD00` is written once, by `start_up`.

## Timing

- One raster interrupt chain of four handlers a frame: `irq_play_top`,
  `irq_play_colours`, `irq_play_wave`, `irq_panel_and_play`. The last
  does the frame's work; the main loop moves shots and checks them.
- The main program works in passes: one a frame, from line 86 or so, that
  moves the shots and checks every collision (a median of 5,200 cycles, about
  a quarter of a frame), and one for each row the landscape moves. That one
  copies 22 rows of 38 characters and takes a median of 27,600 cycles, 1.4
  frames, while about six interrupts come and go. It moves the player's
  shots a row too, on top of the frame's own.
- While the plane explodes, `check_player` works out the picture with an
  `SBC` and no `SEC` before it, so the carry the shots left counts: a picture
  of the explosion is now and then skipped or shown twice.
- `wait_x` turns X times X times, not X times 256.
- The landscape moves one pixel a frame, so a row takes 8 frames (*live*:
  80 frames moved it 10 rows). A stage took 2,365 to 2,739 frames in a run
  through all 24, about 50 seconds each at 50 frames a second.

## Controls

- Joystick in port 2 (`irq_panel_and_play` reads `$DC00`). The plane moves
  three pixels a frame, between lines 135 and 219, so it never leaves
  the lower part of the screen. One volley for each press of fire, at least nine
  frames apart (`shot_wait`).
- SPACE rolls (row 7, bit 4 of the keyboard). RESTORE goes back to the
  title through `nmi_restore` (*live*).
- Hidden: initials `ESL` unlock a pause on the Commodore key; `T+Y`
  unlock a stage select on the high-score screen, the left-arrow key held
  down stepping from 24 to 1 (*live*, both entered with the joystick).
  The pause works in play and does nothing during GET READY.
- A reset restarts the game through `reset_header` (*live*).

## Mechanics

- 24 stages, counted down in `stages_left`; after LAST 1 STAGE comes LAST
  24 again (*live*, a full lap played on the kit's machine). There is no
  ending.
- Two stages in a row share a landscape (`stage_landscapes`) and each has
  its own list of five waves, six on stages 20 to 17 (`stage_waves`).
- Points: a small plane 50, the last of a formation 200 more; a volley
  that hits a medium or big bomber 100, the giant 200; destroying them
  1,000, 2,000 and 5,000; the pickup 100 (`add_score` and its callers).
- Hit points: medium 12, big 16, giant 16 (`reset_hit_points`). The wide
  gun takes two at a time.
- A pickup appears when `planes_to_pickup` small planes of its wave are
  shot. What it does is `stages_left` modulo 4: 0 wide gun, 3 every enemy
  on the screen explodes, 2 wingmen, 1 rolls back to three (*live*, all
  four, `take_pickup` called at stages 24, 23, 22 and 21).
- The wide gun stays from stage to stage until a life is lost
  (`lose_life`). Picking up the wingmen puts it aside, and `next_stage`
  gives it back (`wide_gun_kept`).
- Two stages have no pickup, 11 and 1: no wave of theirs has a count.
- While a wingman flies, `load_wave` counts each wave in `wave_size` and then
  `free_wingman_sprites` empties its slots 3, 4 and 8, so those enemies count
  against the percentage and cannot be shot (*live*, the kit's machine with
  the wingmen spared: on stage 22, 31 counted and 24 present; on stage 18, 30
  and 23).
- With the wide gun a hit takes two hit points and scores once, so the giant
  gives 6,600 in all instead of 8,200, a big bomber 2,800 and not 3,600, a
  medium one 1,600 and not 2,200.
- No script turns towards the player before the fifth wave of stage 17.
- Wingmen take over the sprites of small planes 3 and 4 and of the second
  medium bomber, which vanish (`free_wingman_sprites`).
- An extra life whenever the 100,000s digit changes, up to six on the
  panel (*live*). The score wraps after 9,999,999 (*live*).
- A death from the third wave on restarts at the second wave, earlier
  ones at the stage's beginning, and refills the rolls (`lose_life`).
- After a stage: 100 points for each per cent shot down and 1,000 for
  each roll left (`show_stage_bonus`).
- After every fourth stage `fire_bonus` goes up by one; every lap adds
  one to the planes a pickup takes (`pickup_extra`), so a wave of seven
  whose pickup takes five can still give it on the third lap. No wave has
  more than seven small planes and none asks for fewer than three, so from
  the sixth lap on no pickup can appear (from the tables; not played).
- The giant is in stages 17, 9 and 1.

- When the big bomber fires, `enemy_fires` uses Y for a random number and
  then stores the has-a-shot mark at that number, 0 to 3, instead of slot 10.
  The shot clears slot 10's mark when it ends, so small planes 0 to 3 stay
  marked and cannot fire until shot down or until the stage restarts
  (*live*: on stage 21, with nothing shot down, the last formation of seven
  fired from three slots; with Y kept, from all seven).

## Data tables

- Landscape record, 8 bytes, stored last first: map address less one,
  last row, repeats, two colours, background, flags (bit 0 character
  set, bit 5 stage end, bit 6 next wave).
- Wave: a 12-bit mask of slots, the count for a pickup, a pointer to each
  enemy. Enemy definition, 11 bytes: script, picture lists, colour, pace,
  may fire, delay, Y, X. Script step, 7 bytes: frames, speeds in X and Y,
  two acceleration timers, flags, chance of firing. All 24 stages parse
  with these formats and cover `$BA60`-`$C90E` but for one script step at
  `$BB8F` that no script names.
- `skipped_delay_check`: the big bomber's delay is not tested before a
  shot can hit it. A bomber given a delay of 200 lost a hit point while
  invisible (forced). All five waves with a big bomber give it 0.

## Sound

- One driver for three tunes (`play_title_tune`, `play_stage_end_tune`,
  `play_game_over_tune`) and twelve effects, three of which (8, 9 and 10)
  no code starts. An effect takes the first voice from the music.
- The driver has code for vibrato, pulse-width modulation, alternating
  waveforms and drums, and variables for two effects, a slide and one
  more, that no code performs.

## The listing's error rate

Sample of 23 December 2026, seed 19420: 60 of the 1,138 written comments and
25 of the 505 generated ones, checked by claude-opus-5-6, which wrote none of
them. 9 of the 85 had a wrong detail and none was wrong about its subject:
a flag that stays set longer than stated, a variable with a second use, a
general statement false for two enemies, a timer's first value, the timing of
a colour change, a limit off by two lines, a row number, a reason, and a value
said to be unread that one routine copies. All nine were corrected, with two
more comments that made the same mistake about the plane's limits. The share
of all comments wrong before those corrections is between 5.7 and 18.9 per
cent (95 % interval), so the listing is worth an audit.

## Ports

- `test_waves.js` holds the wave viewer's movement and fire to the game's
  own code over all 37 waves, 66,600 frames, every field of every enemy
  and shot.
- `test_music.js` holds the music player to the game's own driver: 20,269
  frames of the three tunes and twelve effects, every write to the sound chip.
- `play.html` is the whole game: `port/src/` holds every routine the game
  runs, one function to a routine or to a part of one, on the game's own
  memory. Left out: `restart_on_reset`, which needs the KERNAL, and
  what nothing runs (`draw_second_panel`, `skipped_delay_check`, the spare
  instructions).
- `port/test/lockstep.js` runs the port beside the game's code from `$0A50`.
  Fifteen sessions (the title, random play, the hidden pause and stage
  select, whole stages, the giant's stages, pickups and wingmen, shots at
  their thickest, lives lost, the name entry with both sets of initials,
  scores that carry, RESTORE, the page's stage picker) of 3,000 to 12,000
  frames each stay the same in all of RAM but the stack, in colour RAM and
  in the registers written to the VIC-II and the SID.
- `port/test/routines.js` holds 30 routines to the game's on random states,
  the sound driver's unused commands among them but for `$DF` up, which its
  table does not have.
- The page against the kit's C64, from the first frame of play with the
  plane kept rolling and the same stick: 1,319 of 1,500 pictures the same in
  every pixel, and never more than one frame of play apart. The title and
  the high scores change within seven frames of the C64's over 2,600.
- One frame of LAST 20 STAGE drawn by the page's code from the snapshot was
  compared with the emulator's picture: none of 104,448 pixels differs.

## Live tests

- VICE v4.0.0: reset in play, RESTORE in play, the pause key locked and
  unlocked, wingmen and wide gun forced on and photographed.
- The kit's machine (`kit/c64/machine.js`): score, extra life, wrap and
  pickups by calling the routines; a play-through from power-on by a bot
  spared from hits, through 24 stages into the second lap, then two name
  entries. 5,900 of the 6,132 instructions ran; the rest are the unused
  parts of the driver, `irq_idle`, `nmi_restore` and rare branches.
