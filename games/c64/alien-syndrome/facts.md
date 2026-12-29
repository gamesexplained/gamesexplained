# Alien Syndrome — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- PAL G64 of the original disk, 40 tracks. Two files in the directory
  listing (`*`, `$02`) and 54 more as hidden directory entries of type 0,
  named by one byte; the drive's half of the loader looks a name up in
  directory sectors 18/1, 18/4, 18/7, 18/10, 18/13, 18/16 and 18/2, in that
  order. Files `$70` to `$76` lie partly on tracks 36 to 40.
- Every round's and boss's file is packed and loaded at `$9C00`, then
  unpacked by `unpack` ($3C78) to `$0140`, `$4000` or `$E400`; the
  dispatchers (`$3908`), file D (`$C3CB`) and file E (`$FF00`) load whole.

## Memory layout

| Thing | Where |
|---|---|
| The current part's code and tables | `$0140` up |
| Dispatcher (per round) | `$3908-$3984` |
| Fast loader, unpacker, drive code | `$3A00-$3FBD` |
| Round sprites and characters (VIC bank 1) | `$4000-$7FFF` |
| Status bar screen (VIC bank 0) | `$3C00` |
| Music player and tunes, resident | `$8000-$9BFF` |
| Round tiles and map | `$E000-$FEDB` (map at `$F600`, 42 rows of 54 tiles) |
| Hand-over bytes between loads | `$FF00-$FF6A` |

## Timing

- The clock counts down a second every 50 frames (`count_clock`); its tens
  digit starts at 8, 6, then 4 by `loop_count` (`clock_start`).
- A boss's clock is the round's left-over time plus six tens
  (`setup_boss` in boss 2).
- A player who loses a life is safe for 150 frames
  (`update_player_frames`).

## Controls

- Joystick: eight directions; fire shoots in the direction faced. One
  player plays on port 2; a game started from port 1 is a two-player game
  (`character_select`, `player1_port`, `player2_port`). *live* for one
  player.
- RUN/STOP pauses, F3 turns the music off, F5 on (`read_keys`).
- On a title page, S saves the high-score table to the disk
  (`check_save_key`, `save_high_scores`).

## Graphics

- The play area is drawn in characters, three by three to a tile
  (`draw_map_rows`, `three_rows`, `three_columns`), scrolled with two
  screens; a raster interrupt and two CIA 2 NMIs split the screen between
  the play area (bank 1) and the status bar (bank 0) (`frame_irq_top`,
  `play_area_nmi`, `status_nmi`).
- Aliens share sprite 5 by multiplexing (`sprites_irq`); the players,
  shots and bonus figures use the rest. Round sprites 96 to 255 at
  `$5800` are unpacked and descrambled at the start of the round.
- The title's logo is sprites; its picture is drawn in three steps
  (`run_draw_step`: `draw_picture_rows`, `draw_picture_block`,
  `draw_text_rows`).

## Mechanics

- Each of rounds 1 to 6 holds 16 comrades (`setup_round` sets
  `comrades_left`); a rescue pays by how many that player has rescued since
  last losing a life (`comrade_tens`, `rescued`); the exit opens at 0 (`exit_handler`).
- Weapons: 0 gun, 1 fireball, 2 laser, 3 flamethrower, 4 bomb (`weapon`,
  `weapon_routine_table_lo`); the weapon is kept from round to round
  (`saved_weapon`, $FF64).
- When the clock runs out, each player loses a life and the round starts
  again from its first byte, with the map changes made since the round
  began undone (`time_up_sequence`, `restart_after_death`,
  `restore_round_start`, up to 63 changes at `$B200`). An ordinary death
  leaves the map as it is (`lose_life`). A boss whose clock runs out
  restarts with the clock from `clock_start` (boss 1 `first_start_flag`).
- Scores are five stored digits printed with two zeros after them, so the
  last stored digit is the hundreds (`add_score`, the top score
  0,1,0,0,0 shown as 100000). A comrade pays 100 to 900, then 1,000 to
  6,000 and 8,000 (`comrade_tens`); a bonus box 100, 500, 1,000, 3,000,
  5,000 or 10,000 (`bonus_handler`); the round-complete screen 200 for
  each comrade (`count_comrades`). Against a boss the fireball and the
  bomb do 2 a hit, the rest 1 (`weapon_damage`).
- Only one alien bullet flies at a time (`alien_fire`, `bullet_state`).
- Aliens appear at map tiles the table at `$3000` marks, near the camera,
  up to eight at once (`spawn_alien`, `alien_flags`).
- Bosses: boss 1 has a first form (its eyes) and a second form with
  strength 18; boss 2 strength 29, with a ring of creatures of 9 hits each
  and fliers; boss 3 a walker whose claws take the hits; boss 4 a flyer
  with a pod (strength 29) and a fan of three balls; boss 5 a creature in
  a pit (strength 49) with eight worms of strength 15; boss 6 a hopping
  creature (strength 59) with two babies of strength 5. Round 7 ends with
  its own boss fight in the same load (`boss_fight`).
- After round 7's boss the ending runs; `end_ending` adds one to
  `loop_count` (at most 2) and the game goes on from round 1.

## Data tables

- Tunes: five sets of three track-list addresses at `$92B0`, `$92B6`,
  `$92BC`, `$92C2` and `$92C8`; a track list is two-byte entries (a
  pattern's address; high byte 0 loops, 1 stops the voice, 2 starts a
  fade, `$FF` sets a transpose); a pattern is two-byte notes (the note,
  then the length in bits 0-4 and the instrument in bits 5-7), ending in
  0; instruments are eight bytes.

## Sound

- One music player (`play_music`, `$84E3`) for the whole game, called
  each frame; sound effects take voices 2 and 3 (`start_effect_v2`,
  `start_effect_v3`) or voice 1 (`start_effect_v1`).
- The music data holds two messages from the musician, "RED" of The
  Judges (`judges_message_a`, `judges_message_b`), and "RED DID THE MUSIC"
  (`red_did_the_music`).

## The listing's error rate

See `game.json` "accuracy" and the Source tab.

## Live tests

- The title's logo page sets the VIC to `$41` (screen `$5000`, characters
  `$4000`), sampled in the emulator on 22 December 2026.
- Read checkpoints over the title's attract pages (logo, mission, ranking,
  select) saw no read of `$18FA-$2AF3`, `$3800-$38DE` or `$C747-$CFFD`.
- Every boss and the ending were played through to the next load in the
  emulator.
