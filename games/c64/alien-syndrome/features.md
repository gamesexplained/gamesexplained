# Alien Syndrome — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Alien Syndrome", https://c64-wiki.com/wiki/Alien_Syndrome, read 22 December 2026
- The Cutting Room Floor, "Alien Syndrome (Commodore 64)", https://tcrf.net/Alien_Syndrome_(Commodore_64), read 22 December 2026
- Zzap!64 38 (June 1988), contents and index, text of the scan at the Internet Archive, read 22 December 2026
- Games That Weren't, "Alien Syndrome v1", https://www.gamesthatwerent.com/gtw64/alien-syndrome-v1, read 22 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| One player, or two at once | confirmed | title `character_select` notes the port fire came from; `two_players` ($FF59); live with one player |
| One player on port 2, the team on port 1 | confirmed | `character_select`, `player1_port` ($FF5A), `player2_port` ($FF5B) |
| Pick Ricky or Mary | live | title `character_select`, `draw_select_page`; colours in `player1_colour` |
| Rescue every comrade, then the exit opens | confirmed | round `comrade_handlers`, `comrades_left` ($6C), `exit_handler`, `closed_exit_handler`; live in round 1 |
| 16 comrades in round 1 | confirmed | `setup_round` sets `comrades_left` to 16 in every one of rounds 1 to 6 |
| A clock; at 0 each player loses a life and the round starts again | confirmed | `count_clock`, `time_up`, `time_up_sequence`; the start set by `clock_start` and the loop count |
| Five weapons: gun, fireball, laser, flamethrower, bomb | confirmed | `weapon_handler`, `fire_weapons`, `weapon_gun` to `weapon_bomb` |
| Question-mark boxes give bonus points | confirmed | `bonus_handler`, `bonus_tens`, `bonus_hundreds` |
| A small map of the station shown from wall switches | open | the maps draw MAP panels on the walls (round 2, live), but no routine was found that shows a map: the ground handlers are the floor, holes, walls, the comrades, the exit and its sign, the weapons and the bonus box, and nothing reads the joystick or the panels for a map |
| A boss at the end of every round | live | the six boss parts and round 7's own boss fight (`boss_fight`), each watched to its end in the emulator |
| Bomb useful against some bosses | confirmed | boss 2's `shot_hits_ring` and others: a bomb hits only once it has burst; boss 6's `flame_hits_boss` takes 3 a burst |
| F3 music off, F5 music on, RUN/STOP pause | confirmed | round `read_keys` |
| High scores saved to disk | confirmed | title `check_save_key` (S on a title page) and `save_high_scores` |
| Seven rounds, then the game starts again faster | confirmed | `end_ending` adds one to `loop_count` (at most 2); `clock_start`, `fire_delay_table`, `spawn_delay_table` by loop count |

## Beyond the documentation

Found in the code, not in the manual.

- The musician's two messages and "RED DID THE MUSIC" inside the music
  data ($890D, $8DB1, $9AF7), which TCRF lists.
- Running out of time costs each player a life and starts the round
  again, the map put back as it was when the round began: the comrades
  and the boxes taken come back (`restart_after_death`,
  `restore_round_start`).
- Each boss spells a name in sprite letters as it arrives (ASOPHY,
  HUGGER, TACAPY, MINNOW, YOCOTIE, MINENOR; `arrival_frames`), and
  round 7's map has the word Stoat written in tiles beside its room.
- The aliens shoot more often and come faster on the second and third
  times through: shots 100, 75, then 0 frames apart, new aliens 110, 32,
  then 1 frame apart (`fire_delay_table`, `spawn_delay_table`).
- RESET while the game is in memory runs `reset_trap`, which fills every
  page of memory with $5A before restarting the machine.
- Leftovers in memory the title never uses: an earlier assembly of the
  boot's drive upload in the select page's character set, and file D's
  bytes between its two packed pictures.

## Open questions

- The station map from wall switches: C64-Wiki describes it, and the C64
  maps draw MAP panels, but no code that shows a map was found. Walking
  into a panel in the emulator would settle it.
