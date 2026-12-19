# Rescue on Fractalus! — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

- Activision's European disk (1985, PAL), the C64 Preservation Project's
  G64 (`orientation.md`). Fourteen files; the game itself is ACTIVISION
  (`$18C0-$7F40`), CODE1 (`$8800-$9FFF`, and its last 4 KB at
  `$D000-$DFFE`, the RAM under the I/O chips), CODE5 (`$C000-$CFFE`),
  CODE6 (`$E000-$FFF7`) and CODE7 (`$B400-$BFFF`). `media.json` answers
  every file and stray sector.
- The game starts at `jump_table` (`$18C0`), 35 `JMP`s; a second table of
  29 at `$E000` (`jt_*` labels). The code calls through both.
- The listing is built from the hand-over snapshot and covers 45,089
  bytes, all described. What it leaves out, and why, is in `game.json`
  under `coverage`.

## Memory layout

| Thing | Where |
|---|---|
| Landscape heights, 16 × 16 points, bit 7 = high ground | `$0200-$02FF` |
| Variables | `$0300-$03FF`, `$0900-$12FF` |
| Unrolled drawing code, glyph pointers, object map (`$0400`), grid tables, built at start-up | `$0400-$18BF` |
| Bank at `$4000`: screen `$5C00`, sprites `$5400-$5FFF`, bitmap `$6000-$7F3F` | message line rows 0-1, view rows 3-13 from `$63C0`, panel rows 14-24 from `$7180` |
| Bank at `$8000`: screen `$8000`, sprites `$8400-$87FF`, bitmap `$A000-$BF3F` | view from `$A3C0`; the panel is drawn only in the bank at `$4000` |
| Sound player and scripts | `$9180-$9F96`, state `$9F97-$9FFF` |
| Title, launch, tunnel, return to the mother ship | `$B400-$C39B` (CODE7, inside the second bank's bitmap below the view) |
| Landing, figures, score screen | `$C39C-$CDB9` |
| Score screen's font, sign font, old score screen | `$D000-$DD08` (under I/O) |
| Projection maths, landscape maker, Jaggi face, fonts, torpedo pictures | `$E000-$FFF7` |

## Timing

- PAL, 50 frames a second. `frame_loop` (`$1BCE`) draws one bank while
  the interrupt shows the other, then swaps: two halves, one per bank.
- A new view about 3.6 times a second in flight. *Live:* from play1.vsf,
  `prepare_view` (`$2A87`, once a view) ran 109 times in 1,500 frames,
  between 17 and 20 times in each 250.
- Levels: the title offers 1 to 16 (F3 and F5); play climbs to 99
  (`next_level_range`, `$BF30`).
- `flight_jobs_c` (`$324D`) runs every fourth frame and adds one point
  to the score each 13 of its runs, 52 frames, unless the ship is
  landed: about a point a second.
- `wait_50` (`$1ED3`) is one second.

## Controls

- Joystick in port 2 (`read_controls`, `$38F9`). Keys (`act_on_key`,
  `$397F`, table `$90A2`): L land, A airlock, B boosters, S systems,
  `.` and `,` thrust, SPACE pause. On the title (`$396F`, table `$905A`):
  F1 start, F3 and F5 the starting level, F7 the demo.
- Typing AUTHOR on the score screen shows `JACK L. THORNTON`
  (`score_screen_key`, `$CB21`; the word at `$CB43`, the name at
  `$DCF9`). *Live.*
- Pausing stirs the random seed (`pause_loop`, `$3C3F`): how long the
  game is paused changes what comes next. SPACE does not pause while a
  Jaggi is at the window (`pause_game`, `$3993`, `$0FD9`).
- A with a Jaggi aboard shows AIRLOCK JAMMED and leaves the airlock shut
  (`act_on_key`, `$3A23`).

## Graphics

- Two hi-res multicolour banks; the view is drawn by unrolled code built
  at start-up (`build_column_code`), filled column by column
  (`fill_ground`).
- The panel picture is static (`panel_picture`, `$7180`); its numbers
  and lights are colour RAM and small bitmap edits (`panel_numbers`,
  `$4CE0`; `show_light_column`, `$4C84`).
- The artificial horizon is sprite frames `$50-$5A` (eleven bank angles)
  and `$5B-$5E` (the line for the pitch) (`artificial_horizon`, `$8DE1`).
- The torpedo is sprite 5 (`draw_torpedo`, `$C777`); the running figure
  and the Jaggi's face are drawn into the bitmap of the bank at `$8000`
  over a copy of the landscape from the bank at `$4000`
  (`figure_runs_to_ship`, `$E892`; `jaggi_attack`, `$EA9E`).
- The ridges: `draw_fractal_edge` (`$2B67`) splits each projected ridge
  line at its middle until every piece is one column wide. At each split
  the two end points' tags are added with the carry set (`$2BD8`); when
  the sum's bit 7 is clear the middle point stays on the line, when it is
  set the middle point moves by half the piece's width, down with the
  carry clear (`$2BEE`) and up with it set (`$2C08`). Read in the code.
- Night: from level 16 the time of day (`$18B9`, level - 16, at most
  23) picks the sky and ground colours (`sky_colours`, `$8DA9`;
  `time_of_day_steps`, `$8DD1`).

## Mechanics

- **Landscape.** `build_landscape` (`$E6BF`) makes a new map for every
  mission, kept only when a level is repeated: all 256 points high
  (`$80-$BF`), then canyons dug two points at a time by a maze
  generator's backtracking walk from a random point. It checks the two
  points ahead and only one beside, so canyons can touch and meet.
  `flatten_quarter` (`$E79D`), on level 1 and on one other mission in
  eight, lowers 50 % to 94 % of the points in one quarter of the map
  (rows 0-7, columns 0-7) to valley height.
- **The map's edges.** The digger steps through the map as one row of
  256 points (an 8-bit index), but the game draws and flies it as a grid
  that wraps each row and each column on itself (`ground_height`,
  `$48CC`, and the projection at `$8A5E` mask the column to 0-15). So a
  dig over the left or right edge lands one row off. In the digger's
  view every valley point is joined to the start; on the map as drawn,
  over 9,363 seeds (every seventh, level 5), 5,910 maps (63 %) are one
  network of valleys and the rest are split into 2 to 7, and every map
  has at least one dig over a side edge (4.5 on average). Valley points
  per map: 129 to 180. Checked with the page's port (`test_landscape.js`).
- **Objects** (`place_pilots_and_guns`, `$1FD0`): eight pilots (sixteen on
  level 1) on valley points below `$30`; from level 4 one empty wreck
  (value 1); a gun (`$64`) on each high point a random number below the
  level's gun density picks (four times the level, none on level 1).
  From level 6, now and then, `turn_one_object` (`$2050`) turns the
  empty wreck into a Jaggi (`$80`).
- **Pilots, aces and Jaggi** (`landed_systems_off`, `$C39C`): the wreck's
  map value decides who runs out: `$C8` a pilot (white), `$C9` an ace
  (purple, IT'S THE ACE!), `$80` a Jaggi (green, or white like a pilot
  when the random byte `$10` is above the level's `$0F6B`: never on
  levels 1 to 10, where it is 255, one time in eight from level 11, and
  three times in four from level 21, where it is 64). Replacement pilots
  (`place_next_pilot`, `$C6AB`) exist only when the quota is six or more
  (level 8 and up), and the last of them is the level's one ace.
- **Pilot aboard** (`pilot_aboard`, `$C663`): 200 points and 28 energy, or
  2,000 points and 60 energy for an ace.
- **Closed airlock.** A pilot knocks (sound `$1B`) and loses patience
  (`$104B`); when it runs out the pilot dies (PILOT KILLED!). A Jaggi
  attacks the window (`jaggi_attack`, `$EA9E`): its face rises into
  view, and it has a random 1 to 4 blows plus the level's `$0F6A`; when
  they run out it breaks in and the game ends (`jaggi_breaks_in`,
  `$ED6C`). Turning the systems on with a figure outside kills it: PILOT
  KILLED!, or for a Jaggi ALIEN KILLED and 100 points.
- **Open airlock and a Jaggi.** ALIEN IN SHIP!; every eight frames it may
  bang, knock the ship and add to the shaking (`alien_aboard`, `$C623`),
  until docking kills it (ALIEN KILLED, `$BD6E`).
- **Guns** (`draw_landscape`, `$2171`; `gun_fire`, `$26EC`): the aim error
  `$4D` grows with how far the ship's bank and climb differ from 15 steps
  before (the history at `$09A4-$09EE`) and falls by the level's `$1043`
  each time; below `$20` a gun starts to lock on and the six lock-on
  lights fill (`lock_on_lights`, `$4B98`). An ordinary shot misses by an
  amount from `$4D`; at full lock (`$74` = 7) the shot hits: the ship
  shakes (`$39` = 16).
- **Energy** (`use_energy`, `$4A0F`): falls faster with thrust and with
  the systems on, and by one step every other frame while the ship
  shakes, so a full-lock hit costs 16 steps and a saucer ramming the
  ship (`saucer_hits_ship`, `$44C6`, `$39` = 32) costs 32. Shaking with
  no energy left loses the ship.
- **Torpedo** (`move_torpedo`, `$42DE`): a gun scores 100 and breaks the
  guns' lock-on (`$4D` = `$28`); a Jaggi's ship scores 100 and shows
  ALIEN KILLED; a wreck with a pilot shows PILOT KILLED!; an empty wreck
  goes without a word. A saucer scores 250 (`torpedo_hits_saucer`,
  `$458F`).
- **Mother ship.** On one descent in eight (`setup_cockpit`, `$1F28`,
  `$38` = 1) energy below 14 calls it at once (`frame_second_half`,
  `$1CCD`). Otherwise it is called after `$0F66` pilots are aboard
  (quota / 2 + 1), or after any pilot on a repeated level, with a random
  delay of 8 to 63 seconds (`$095C`, counted down about once a second), an eighth of that once the quota is met
  (`call_mother_ship`, `$C6C3`). B without it shows NO MOTHER SHIP.
- **Scoring at the mother ship** (`return_to_mother_ship`, `$BD25`): 500 a
  pilot up to the quota and 1,000 a pilot over it; a completed level
  that is not a repeat scores 200 × the level × the levels climbed since
  the last completed one. Short of the quota the level is repeated with
  the quota left; the next choice is level - 3 to level after a failure,
  level + 1 to level + 4 after a success (`next_level_range`, `$BF00`).
  Choosing a lower level clears the score.
- **Demo droid** (`droid_steer`, `$463A`): a random name of letter, digit,
  letter, digit (`$185D-$1860`), picked once per power-on.

## Data tables

- `message_addresses` (`$3D82`): 24 messages; their text from `$3C46`,
  ASCII - 32, last letter with bit 7 set.
- `sound_scripts_lo` (`$95B4`) and `sound_priorities` (`$9624`): 56 sounds.
- `saucer_picture_addresses` (`$CE98`): 74 saucer pictures.
- `big_font` (`$F96A`): the message line's 64 characters; the score's
  digits are characters 16 to 25.
- `score_font` (`$D000`), `sign_font` (`$D770`): the score screen's and
  the level sign's characters.

## Sound

- One player (`sound_player`, `$918C`) runs three voices from byte
  scripts with sixteen commands (`do_script_command`, `$91DD`).
- Four tunes, each three sounds, one a voice:
  - the loader's jingle (`$2F`-`$31`), whose scripts are in the LOADER
    file at `$1500`-`$1562`; the loader starts it at `$1304` and waits
    for bit 7 of `$14B8`, which the jingle's last command sets, 170
    frames in;
  - the title (`$28`-`$2A`, `play_title_tune`, `$B400`), which repeats
    every 1,280 frames from frame 641 and writes message 22 or 23 to
    `$91` every 160 frames; on the first title screen
    `show_title_message` (`$BC7A`) shows it, RESCUE ON FRACTALUS! and
    ©1985 LUCASFILM LTD. by turns;
  - level complete (`$25`-`$27`), which sets `$D3` on its first frame
    and clears it on its last, the 154th; `return_to_mother_ship` waits
    for that at `$BECF`;
  - the score screen after a game (`$22`-`$24`), which sets `$D4` and
    clears it 728 frames in; `score_screen` waits for that at `$CA30`
    and then starts the title tune, so the rest is never heard.
- Sounds that read bytes the game changes as they play: the engine
  `$2B`, the launch tunnel `$06` and the boosters `$36` read their pitch
  at `$18B3`/`$18B4` (from the speed at `$4040`, or `tunnel_speed_up`);
  the saucer's hum `$08` its pulse width at `$0301`/`$0302`
  (`saucer_sound_width`), its pitch sweep fixed; the bay's `$17` and
  `$18` their pitches at `$18BB`-`$18BE` and their length at `$18BF`;
  the SYSTEMS ON buzz `$1F` lasts while `$33` is not 0, the scraping
  `$20` while `$FE` is not 0; a footstep `$19` takes its release from
  `$0952`, the range at landing.
- Seven sounds share an empty script (`sound_00`, `$9687`): among them
  `$07`: an ordinary gun shot starts sounds `$07` and `$02`, so only `$02`
  is heard.
- Calls to `return_only` (`$9136`), a lone RTS, sit where sound calls
  would be (`stub_calls`, `$460E`; `saucer_hits_ship`).

## Unused things in the game

- An older score screen: the table "HIGHEST SCORING ACES", "NAME LEVEL
  SCORE" and eight entries (JACK T 7 35000, S HALES 4 17000, D FOX 5
  10000, LOREN 3 2037, DRAGON 3 1138, PSL 3 525, GARY 2 421, K ROSE 1
  327) at `$DAE0`, and the routine that draws it (`old_score_screen`,
  `$DBE4`, run from `$ABE4` after the copy), which nothing calls. It
  reads the table from `$6900`, where the release has start-up code.
  *Live:* with the table copied to `$6900` and `$ABE4` called on the
  score screen, it draws the screen in `reference/old-high-scores.png`.
- `copy_view_to_bank4000` (`$BC32`): never called.
- Two copies of the fast loader on the disk, `  1985 L ` and `  1985  R`.

## The listing's error rate

Sample `sample-1217` (seed 1217): 60 of the 664 comments, drawn at
random, checked by a checker on claude-opus-5-5 that wrote none of them.
16 were wrong (26.7 %, 95 % interval 17.1 % to 39.0 %; the checker may
have missed some): mostly details. Callers and readers (a routine said to
run from every frame interrupt; bytes said to be control inputs), a
variable named for the wrong use (the guns' aim error read as the ship's
height and as a shock; a ground colour read as the sky), lights counted
the wrong way round, a wrong count (eight bytes for 504, 32 settings for
31), off-by-one table bases (frame tables numbered from 1), and a routine
that only calls a lone RTS read as restarting voices. All 16 were
corrected, with every other comment that said the same (the danger
lights, the guns' firing, `knock_ship` and its callers, the Jaggi's
tables). A full audit is recommended (`TODO.md`).

## Live tests

- AUTHOR on the score screen: `JACK L. THORNTON` at `$5F54`
  (`reference/author-easter-egg.png`).
- The old score screen, drawn by its own routine
  (`reference/old-high-scores.png`).
- The landscape of play1.vsf: 153 valley points, one connected network
  in the digger's view and on the map as drawn,
  with the passages of a maze two points apart.
- F1, F3, F5, F7, the score screen, the demo, landing, systems, pause and
  RESTORE (`orientation.md`).
