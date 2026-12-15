# Attack of the Mutant Camels — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

Llamasoft's cassette, as the Ultimate Tape Archive keeps it (item 8843): two
files in the KERNAL's own tape format, CAMELS (a BASIC boot program,
$0801-$0855) and AMC (the game, $1000-$38BF, 10,432 bytes). HesWare's
cassette (item 16261) holds the same AMC byte for byte. The title screen
calls the game ADVANCE OF THE MEGACAMELS (title_options_text, $2C4F) on both
tapes; a disk copy in the TOSEC set has those 27 bytes replaced with ATTACK
OF THE MUTANT CAMELS and is otherwise the same program.

## Memory layout

| Thing | Where |
|---|---|
| Entry (SYS 4096) | start_program, $1000 |
| Title and options | show_title $2B5F to start_from_title $2DB6 |
| A life's start | start_life $1400, start_life_part_2 $1F00 |
| Main loop | main_loop $1500: 16 JSRs and a JMP back, no wait |
| The interrupt | game_interrupt $1AA8, through the KERNAL's vector $0314 |
| Hyperwarp | start_hyperwarp $2516 to end_arrival $270A |
| Character set (64 characters) | game_charset $2000-$21FF |
| Mountains, four rows of 40 | mountain_row_1 to mountain_row_4, $2200-$229F |
| Camel tables (a player's camels) | $22C8-$22F7 |
| The sector tables, 31 entries each | march_delays $2A50, bolt_delays $2A70, homing_delays $2A90, rocket_delays $2AB0, nasty_counts $2AD0 |
| Sprite shapes $C0-$E2 | $3000-$38BF |
| The two players' stores | $38C0 (player 1), $39C0 (player 2), 52 bytes each |
| Screen, colour | $0400 ($D018 = $18), $D800 |
| Row address tables | row_addr_lo $0340, row_addr_hi $0360 (build_row_tables) |

The KERNAL, BASIC and the chips stay banked in all game ($01 = $37).

## Timing

- The main loop never waits for the frame or the beam: a pass follows the
  last at once, so the game's speed is the processor's. *Live*: 14,443
  passes in 500 PAL frames in sector 1 (28.9 a frame, about 680 cycles a
  pass with the interrupts).
- count_pass_step counts $1D from 8 down to 1; most of the loop's
  routines act in one step of those eight.
- The interrupt is CIA 1's timer A as the KERNAL leaves it, about 60 a
  second. *Live*: 598 interrupts in 500 frames, game_interrupt's every
  sixteenth (36 calls of tick_animation, $1AAF) in the same frames.
- Until the first game starts, the vector holds $EA34, which the boot
  program set (POKE 788,52): the KERNAL's handler after its clock update,
  so the clock $A0-$A2 stands still on the title. game_interrupt ends at
  $EA31, which counts the clock.

## Controls

- The joystick is read in port 1, at $DC11 (a mirror of $DC01):
  read_stick_move_ship, fire_button, title_fire_check. Port 1 shares its
  lines with the keyboard's columns, and the KERNAL's scan leaves row 7
  selected ($DC00 = $7F), so the keys of row 7 act as the stick: *live*,
  1 moves the ship up, ← down, and SPACE starts the game from the title.
  CTRL and 2 are left and right by the same wiring.
- The title reads the KERNAL's last key $C5: F1 (4) toggles one or two
  players, F3 (5) the starting sector, F5 (6) collisions with camels
  (title_keys). Each waits for the key to be let go (wait_key_release).
- The options are kept on the screen, not in variables: the players'
  digit at $0706, the sector's digits at $071B-$071C (the sector also in
  $07), and YES or NO at $0767-$0769; start_with_options and
  options_to_game read them back from there.
- Pause: the Commodore key alone in the KERNAL's shift flags ($028D = 2)
  with F1 ($C5 = 4) whitens the border and background until F1 is let go
  and pressed again (commodore_key_check, pause_check). *Live*.

## Graphics

- Sprites: 0 the ship ($CA facing left, $CB right), 1 the bullet ($CC),
  2 the bolt ($D0, $D7, $D8) and in the hyperwarp the rocket ($DB-$DE),
  3 to 6 the camel ($C0-$C9 and the walking head $D9, $DA), 7 the
  scanner's box ($D1). A death shows $D2-$D4 and the debris.
- Shapes $CD-$CF are an older bolt: only old_bolt_mover and
  old_bolt_shapes, which no instruction reaches, name them.
- The title's logo is sprites 0 to 3 with shapes $DF-$E2: $DF and $E0
  hold the odd rows of the picture, $E1 and $E2 the even ones, and the
  two halves move in from above and below, wrapping round the screen,
  until they meet (title_logo).
- The mountains are four rows of 40 characters (mountain_row_1-4),
  drawn from the column $10 and scrolled a character at a time
  (scroll_mountains).

## Mechanics

- Camels: six a sector. Each has 16 hits ($22DF) a shield level and six
  levels ($22E7), 96 hits in all; its colour follows the level
  (shield_colours: yellow, then light grey, blue, red, light green,
  light grey). One point a hit (score_hit). Destroying a camel scores a
  bonus of 100, doubling with each camel destroyed up to 6400
  (award_bonus, $68 in hundreds); a life's start sets it to 100
  (start_life_part_2). *Live*: a camel destroyed with $68 at 16 scored
  1600, the next 3200.
- A hit counts when the collision sample $95 holds the bullet with sprite
  3 or sprite 4 and none of the camel's other sprites ($0A or $12 once
  masked with $7A, move_bullet). The sample is a read of $D01E once in 32
  passes (sample_collisions), so it gathers everything that touched in
  between.
- The bullet's call into read_collision_sample lands on the high byte of a
  JMP ($24E6), so the processor runs two instructions made of the jumps'
  bytes (ORA $7E4C,Y and AND #$EA) before the real code: *live*, the code
  map records instructions starting at $24E6 and $24E9.
- Bolts: once in $5E passes (bolt_delays by sector) a camel in view may
  fire. Whether it may depends on the KERNAL clock's lowest byte $A2:
  bolt_chance fires when $A2 is below 2 in a signed comparison, that is
  for $A2 at 0, 1 and $82-$FF, 128 of every 256 interrupts, about two
  seconds on and two off. A bolt homes on the ship a line every $52
  steps (homing_delays); every $58-th bolt (nasty_counts) is a nasty one
  ($55 = $FF), which homes every step and destroys the ship at once.
  The ship has four shields ($61); each normal bolt takes one and
  flashes the background. *Live*: a nasty bolt forced with $5B = 1
  destroyed a ship with all four shields.
- Collisions with camels, when the title's option is YES ($FD = $FF):
  the ship is destroyed when the sample holds the ship and neither the
  bullet nor the bolt (collide_with_camel).
- A camel's sign reaching the scanner's column 38 ($04C6 = $24) leaves the
  player in play one life, writes SECTOR DEFENCES PENETRATED and destroys
  the ship, so that player's game ends (camels_got_through). *Live*.
- Six camels destroyed: the sector goes up (to 31 at most) and the
  hyperwarp starts (sector_cleared, start_hyperwarp). *Live*.
- Hyperwarp: the ship dodges rockets (sprite 2) at heights taken from
  the raster line ($D012, set_up_rocket); touching one destroys it
  (warp_through_rockets reads $D01E). The ship drifts left as the steps
  come sooner and sooner ($25 one lower each step, warp_scroll) until it
  reaches $40 across, then flies off and arrives in the next sector.
- Lives: five jets each. A game of one player gives player 2 one life,
  and a game of two gives player 2 six; the first life's start of a game
  counts the lives like any other (count_lives, count_down_lives), which
  takes that extra life and gives the turn to player 1. In a game of
  two the players take turns at each death (switch_players), and
  swap_player_state saves and loads each player's camels, march
  position, sector and camels left in their store. *Live*.
- Game over: both players' scores are compared with the high score
  (check_high_score) digit by digit with a signed comparison. The high
  score starts as the text " LLAMA " ($1077), whose first character is a
  space ($20); any digit ($30-$39) compares greater, so the first game
  over replaces LLAMA with that game's score, even 0000000. *Live*.
- Sector speeds: set_sector_speeds loads, by sector 1 to 31, the march's
  delay, the bolts' delay, the homing delay, the hyperwarp's rocket delay
  and the count of bolts to a nasty one. The tables do not only get
  harder: march delays go 80, 70, 60, 50 for sectors 1 to 4 and back to 80
  at sector 5; sector 22 makes every bolt nasty, and sectors 23 and 24
  go back to one in three.
- Debris after a death: the pieces' lines share $45 with the interrupt's
  countdown (fly_debris), which the interrupt moves on too; the death ends
  when its step count $20 runs out (count_debris_steps).

## Data tables

| Table | Address | Read by |
|---|---|---|
| scroll_delays (by speed) | $22A8 | place_by_speed |
| camel_colours, camel_columns, camel_hits, shield_levels | $22C8, $22D7, $22DF, $22E7 | the camel routines, swap_player_state |
| star_columns, star_rows | $2300, $2310 | draw_stars, twinkle_star |
| head_shapes | $2320 | show_head_shape |
| start_columns, start_hits, start_shields, shield_colours | $2417, $241F, $2427, $242F | reset_camels, hit_camel |
| score_flash_colours | $245E | flash_score |
| march, bolt, homing, rocket delays; nasty counts | $2A50-$2AEF | set_sector_speeds |

## Sound

Every sound is written straight to the SID by the routine that makes it;
there is no music and no sound driver. Voice 1 carries the engine
($19 high byte), the bullet's falling noise and the camel's destruction;
voice 2 the bolts, a shield hit and the hyperwarp's exit; voice 3 the
footsteps and a hit.

## The listing's error rate

Sample, seed 1215: 60 of the listing's 445 comments drawn at random and
checked by a fresh checker on claude-opus-5-5. 4 were wrong in a detail:
$22's comment called it the count to the next scroll step, where it counts
to the next count of $24; $0767's called it the first letter of YES or NO,
where it is a space before NO; $22F0's left new_game out of the routines
that copy those bytes; and $2AF0's said the first life of every sector
skips the count of lives, where only the first after a hyperwarp does.
All four were corrected, with the two comments that shared the third
belief ($22C8, $22D0). The rate is 6.7 %, 95 % interval 2.6 % to 15.9 %
(Wilson); the checker may have missed some. The sample is over the mark
of 2 in 60, and an audit of every comment is recommended.

## Live tests

In VICE 3.10 (vice-mcp v4.0.0), from the hand-over and the sector 1
snapshot, 15 December 2026:

- Penetration: $04C6 poked to $24 at the start of a game: SECTOR DEFENCES
  PENETRATED, the ship destroyed, game over, the high score LLAMA
  replaced by 0000000.
- Hyperwarp: $69 at 1 and the camels' hits and shields at 1; one camel
  destroyed: the warp ran, and with the rocket's collision branch
  bypassed the ship arrived in the next sector (sector 13 to 14; the
  bonus 1600 and then 3200 scored).
- Pause: Commodore + F1 whitened the border; $1D stood still over 250
  frames; F1 again let it go on.
- Two players: player 1's death gave the turn to player 2 ("PLAY PLAYER
  TWO"), lives 4 and 5; a nasty bolt ($5B poked to 1) destroyed player 2's
  ship with four shields, and the turn went back to player 1 with player
  1's camels where they had been.
- SPACE at the title started a game; the keys 1 and ← moved the ship up
  and down.
- Rates: 14,443 passes, 598 interrupts and 36 calls of tick_animation in
  500 frames of sector 1.
- Code map: every instruction the sessions ran, recorded in codemap.json;
  what never ran is the leftover code named as such in the listing,
  box_step_right (start_life always sets the ship facing left first), and
  fly_debris's early end.
