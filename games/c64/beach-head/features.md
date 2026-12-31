# Beach-Head — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Beach-Head instructions for the Commodore 64, Access Software, https://www.mocagh.org/miscgame/beachhead-manual.pdf, read 16 December 2026
- Beach Head (video game), Wikipedia, https://en.wikipedia.org/wiki/Beach_Head_(video_game), read 16 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Six sequences: aerial reconnaissance, hidden passage, general quarters, battle stations, the beach, the final battle | confirmed | entries $6800/$6A0A/$6B0A, $6C29, $7076, $78DE, $811A, $86C9; screenshots in `reference/` |
| Map: steer the fleet; the passage along the peninsula or the main channel | confirmed | steer_fleet_on_map $68B7, check_passage_entrance $69E4 |
| Map: an enemy ship chases the fleet on the first visit | traced | start_enemy_chase $6A32, $6A6D |
| Hidden passage: one ship at a time through mines and torpedoes; left/right turn, forward speeds up, back stops | confirmed | $6C29 onward; check_ship_hit $6EFA |
| Passage ship that gets through scores 3,000 | traced | award_passage_ship $2400 |
| General quarters: anti-aircraft gun against fighters; stick aims, button fires | confirmed | aim_aa_gun $7130, run_plane_slots $2600 |
| Ammunition replenishes slowly | traced | refill_ammunition $3A5D (one round per 32 frames) |
| Damage meter; the fleet is sunk when it fills | traced | update_damage_meter $742F |
| Surveillance (recon) plane worth 2,000 | traced | check_recon_plane_hit $2AD4 |
| Battle stations: range readout LONG or SHORT in metres, 100 m per half degree | confirmed | print_gun_elevation $7F28, $7E99 |
| Holding the stick speeds up the elevation change | traced | speed_up_held_elevation $9118 |
| The carrier tries to escape; 10,000 to sink it | traced | move_carrier_escape $8061, finish_carrier_sinking $7CF1 |
| Up to four ships fit in the harbour; 2,000 for each extra | traced | count_extra_ship_bonus $2410 (20 × 100 points per ship over four) |
| The beach: tanks with constant forward speed, steered side to side, against bunkers, enemy tanks, machine guns and towers | live | start_beach $811A; seen in the demo |
| Beach objects worth 800, 1,000, 400 and 600 | traced | check_shell_hits_object $856F |
| Final battle: ten targets, one white and vulnerable at a time, 2,000 each | confirmed | check_fortress_target_hit $88F2; seen in the demo |
| The fortress cannon never misses once it has the range | traced | step_fortress_cannon $87AF: a fixed countdown, not aimed fire |
| Each tank that reaches the fortress makes the next run harder | traced | the cannon's shot ends the tank; the next restarts the beach with spawn_skip_reload one lower (wait_lower_spawn_reload $9513) |
| Destroying the fortress scores 20,000 | differs | award_fortress_bonus $6684 gives 10,000 × (skill + 1): 20,000 at skill 1, up to 50,000 at skill 4 |
| Four skill levels, one or two players | confirmed | BASIC lines 110-200 poke $9600/$9601; skill tables $BED8-$BF1B applied by $2D68 |
| Commodore key pauses, CTRL aborts | traced | check_pause_key $37E2, check_abort_keys $380C/$381E |
| F, B and T keys at the menu: filter, border colour, top ten | traced | BASIC lines 94-98, 2000, 2600, 575 |
| Demo after about a minute at the menu | differs | BASIC line 85 starts the demo when CIA 2's seconds register reads $30: thirty seconds of that clock (traced) |
| Moving the stick takes over the demo | live | 16 December 2026, from `menu.vsf` during the demo's beach: stick and fire for two seconds cleared demo_mode $9657, GET READY PLAYER ONE showed and the beach restarted under the player's control |
| Top ten saved to disk | traced | BASIC lines 1700-1760, file TOPTEN |

## Beyond the documentation

- Left idle for a minute of CIA 2's clock in a real game, the game ends
  with no score entry and returns to the menu (check_idle_timeout $39DF):
  **live**, 16 December 2026, from `play-recon.vsf` (result code $9608 = 2);
  a full minute of CIA 2's clock is about 72 s on PAL.
- The game sets CIA 1's time-of-day clock for 60 Hz mains ($3000); on a
  PAL machine every wait timed on it lasts 1.2 times as long: **traced**.
- CIA 2's clock ran at five sixths of real time in the idle test: **live**.
- Copy-protection checks during play ($1F4F, $1FD4, $6697) that garble the
  screen when the loader's marker bytes are missing: **traced**.
- After a pause, CIA 2's clock stays stopped ($9102 writes the seconds
  register instead of the tenths): **traced**.
- Fighters cross to the left at half the speed they cross to the right
  (an extra LSR at $26E5): **traced**.
- Battle stations' elevation readout carries a random 0-12 degree offset
  ($97C8, set at $95EE), which the final battle reuses: **traced**.
- A complete earlier version of the fighter engine sits unused at
  $7520-$78DD, and about 35 dead patches in $8C9C-$95F1: **traced**
  (no reference from any code, vector or address pair).
- The points for a destroyed beach object appear as a sprite where it
  stood (shapes $4B-$4E, the numbers 400-1000): **traced**.
- Two messages, CLEAR and DIRECT HIT, are in the text table but no code
  prints them: **traced**.

## Open questions

- What the beach's black slanting shapes (characters $49-$56) and red-and-white posts
  ($63-$65) stand for, and whether the tanks react to them.
- The first column scrolled in on the beach may repeat column $D8 ($31AB reads the column
  before $3186 counts it), and the strip phase $963C is never set; a seam may show.
- Whether two close fighters at once can share sprite 4 ($72D7, $2A11).
- Whether an enemy shot fired over its own shooter can destroy the tank ($856F, $8619).
- The debris reset keyed to sprite 3's shape ($8A9F).
- What $9742, $9749/$974A and lost_tank_tally $9741 are for.
- Which code reaches the CLEAR and DIRECT HIT messages, if any computed offset does.
- What draw_map_diagonal_marks's characters $52/$53 mean on the map.
