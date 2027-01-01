# Paperboy — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshots named in `orientation.md`; *simulator* means the
game's own routine was run on the kit's 6502 from the play snapshot.

## Build

Elite Systems' disk release of 1986, PAL. The boot file `PAPERBOY` loads
five more, `.1` to `.5`, each with the KERNAL's LOAD. The files are in
memory byte for byte at the hand-over to `$0834`, except the last eight
bytes of `.3`'s copy, `$FFF8` to `$FFFF`.

## Memory layout

| Thing | Where |
|---|---|
| The loader's copy of the working tables, kept to start each day from | `$0334`–`$07EE` (`save_tables`, `restore_tables`) |
| Report, attract sequence, name entry, messages | `$0834`–`$107C` |
| Obstacles: day lists, actors, paths, shapes, mover | `$107D`–`$1A3E` |
| Rider, papers, collisions, panel, jump | `$1A3F`–`$2B38` |
| Scrolling, new edges, endings, set-up, main loop | `$2B39`–`$3208` |
| Working tables and variables | `$3209`–`$386D` |
| Raster chain and sprite multiplexer | `$3900`–`$3FFD` |
| Street strips, 65 characters to a row | `$4000`–`$98DF` |
| Text and newspaper characters, exchanged with `$E800` | `$98E0`–`$A0DF` |
| Newspaper page | `$A0E0`–`$A4C7` |
| Music driver, tunes and effects | `$A5FE`–`$BFD0` |
| Sprites | `$C000`–`$DFFF`, `$F500`–`$FF3F` |
| The two screens | `$E000`, `$E400` |
| Street characters | `$E800` (exchanged with the text characters) |
| Training course characters; 160 are used, the room after them holds more sprites | `$F000` |

`$01` is `$35` in play: RAM everywhere but the I/O area.

## Timing

- `run_day` (`$30DB`) does one half of its work when the raster chain
  raises `frame_top` and the other when it raises `frame_middle`, so one
  pass is one frame, 50 a second.
- `run_course_timer` (`$2812`) counts one second every 17 calls, so the
  80 seconds of the training course last about 27 real ones (80 × 17 / 50.1).
- `play_music` (`$B06A`) is called once a frame in play and once an
  interrupt on the text screens, where `attract_interrupt` runs three times
  a frame (twice for the name entry; the operand at `$09C2`). The driver has
  one tempo, four calls to a step, so the main tune is three times as fast
  on the title screens as in play: 149 steps against 50 in 200 frames
  (*live*).

## Controls

Port 2 (`read_joystick`, `$1BE3`). Up pedals, down brakes, left and right
lean and steer, and fire throws one paper a press. RESTORE during play
starts a new game (`restore_pressed`). Held together, down wins over up
and left over right (*simulator*). The week can only be finished day by
day. `current_day` moves on in `end_of_course` and `run_day` alone.

- Speed is measured in 256ths of a pixel a frame. `pedal` adds 9 until
  the high byte reaches 2. Starting a step at 511 gives 520. `brake`
  takes 8 off a speed above 20, so 21 falls to 13 before the next step
  brings it back to 20. `coast_along` takes 1 off even at 20, then sets
  19 back to 20 on the next call (*simulator*).
- `lean_delay` allows one change of lean every five calls, `straighten_delay`
  one every ten. The rider can steer on the way up and on the way down
  a ramp jump. Both steering routines would require `air_time` and
  `fall_time` together to prevent the turn. `move_jump` sets the second
  only as the first reaches zero. The fall gains a pixel per frame in
  speed every seventh call to `fall_back`.

## Graphics

- Two multicolour character screens, copied one row down and one column
  left in four parts while the other shows (`scroll_street`).
- The street is stored upright, in strips 65 characters wide, and is
  drawn slanted: every screen row starts one character farther along its
  strip than the row above (`draw_new_edges`).
- The score, lives, papers and bonus are sprites in the upper and lower
  borders, which the raster chain keeps open (`show_score`, `$39F1`;
  `show_papers_and_bonus`, `$3A8F`).
- The street's sprites are sorted by height each frame and handed to the
  eight hardware sprites from the top down (`sort_sprites`, `place_sprite`).

## Mechanics

- The street (`first_street`, `$3759` at work) is 20 houses with a garden
  strip after each and the crossroads after the eleventh. Ten take the paper
  (types 1 to 5) and ten do not (6 to 10). Only the five subscriber designs
  have the mailbox, the doorstep and the counted windows.
- Points: doorstep 100, mailbox 250, bundle 50; on the training course a
  target 250 and a small target 50.
- Breakage bonus (`$35B0`, two decimal digits, back to 0 each day):
  characters `$69`, `$9D`, `$E5` add 1, `$DC`, `$86` add 2, `$92`, `$8F` add 3;
  a subscriber's small window `$10` takes 4 and the larger `$51` takes 8.
  Each point left is worth 100 at the end of the course, and so is each
  second (`end_of_course`, `$195A`).
- **The guards on those subtractions are one out.** A bonus of exactly 3
  less a small window, or 7 less a large one, becomes 99 (`$20B4`,
  `$20F4`; *simulator*).
- Adding past 99 wraps: 99 and 1 make 00, 98 and 3 make 01 (*simulator*).
- **Doorstep then mailbox at one house scores both**, 100 and 250
  (`$2213` tests `window_broken` and never `house_hit`). Mailbox first, or a
  broken window, shuts the rest (*simulator*).
- A handler for character `$63` (`paper_on_hidden_window`) is never reached,
  and no house contains the character.
- The kerb (`$5D`) stops the sideways movement only (`against_kerb`). The
  drains (`$70`), the ends of the kerbs (`$F2`), fences, walls and stones
  (`$9C`, `$FC` to `$FE`) cost a life.
- An obstacle counts as hit when its position is within a box round the
  rider's, 11 pixels left to 8 right of his body's corner and 6 to 20 lines
  below it, whatever the pixels show (`check_rider_hit`; *simulator*).
- A house with no delivery cancels at the day's end (`cancel_missed`). A
  day without one brings a subscriber back (`add_subscriber`, `$0921`).
  **Only the first five of these rewards work**: the counter that picks the
  house's type then runs 6 to 10, the houses that do not take the paper, for
  good. No new game resets it (*simulator*).
- House 20 starts as type 10 and stays that way. The crossroads occupies
  slot 11, so the last house is in slot 20 at offset 40 of `current_street`.
  `cancel_missed` stops before slot 20 and `add_subscriber` stops before
  offset 40. Even a perfect day cannot change that house.
- Obstacles pile up: `add_day_obstacles` switches the day's pieces on and
  only a new game switches any off. 33 pieces on Monday, then 10, 6, 9, 5,
  12 and 13 more; 88 of 91 by Sunday.
- A crash costs a life and resumes ten rows short of it. A fall on the
  training course costs none, and the day still counts (`end_course_early`).
- A paper flies 4 pixels a frame to the left and ends at the left of the
  picture. The doorsteps of house designs 1 and 4 are so far left that a
  paper thrown at a steady speed, or while pedalling, leaves the picture
  first; braking lifts the paper up the screen and reaches them
  (*simulator*: designs 1 to 5 thrown at from every quarter row, six speeds,
  five lanes). Designs 2, 3 and 5 take a paper at any speed.
- A paper keeps its height on the screen and ends at the left edge, and the
  street moves along its own slant, so a given column of the street always
  crosses the paper's path at the same place. At a steady speed the leftmost
  column `check_paper_street` ever looks at is 17 of the strip's 65, at any
  speed and from any lane; with the brakes on after the throw it is 11
  (*simulator*: all ten designs at a steady speed, seven of them braking from
  top speed, from two to four launch places). 83 of the 180 marked squares on
  the ten designs are left of column 17 (*read*: counted from the strips).
- `check_paper_street` compares the character under the paper with a fixed
  list and never looks at which house or column it is in. The windows out of
  reach are drawn with the same characters as the ones within it (*read*).
- Braking sends papers in flight farther up the screen, pedalling lets them
  fall back (`brake`, `pedal`; *simulator*). `check_tiles` examines one
  paper slot per frame. An empty slot or a miss advances to the other
  slot. A hit that removes a paper at `$203D` skips `next_paper` and
  leaves the same slot selected for the next frame.
- The week has seven days and does not start again (`week_complete`).
- The game keeps the best score and name in memory only.

## Data tables

| Table | Where |
|---|---|
| Order of the houses, as loaded | `first_street` |
| Heights of the strips, rows less one | `$361D` |
| Day lists of obstacle pieces | `$10AD`–`$110B` |
| Actors: pieces, trigger, paths | `$1268`–`$14D3` |
| Shapes and animation phases | `$14D7`–`$1746` |
| Each day's three colours | `$2F9E`, `$2FA5`, `$2FAC` |
| Messages and their alphabet | `$0E4A`, `$1038` |

## Sound

A driver on three SID voices with four tunes: the main one (2,816 steps a
voice), the training course (512), the finish (228, once) and the name
entry (576). The game asks for effects 1, 3, 6, 8, 9 and 10; 2, 5 and 7 are
never asked for, and 4 sounds as 3 does.

## Shapes that never appear

Found by running `move_obstacles` over the whole street for 4,000 passes
and by comparing every shape list and every pointer the code writes with
the sprites in memory: a running dog (`$6A`–`$6C`), a car (`$7C`–`$7F`), a man
behind a lawnmower (`$1C`–`$21`), a man in a leather jacket
(`$D8`, `$D9`), a break-dancer, two sprites by
two, `$DD` `$DC` over `$DA` `$DB` (`$DE`–`$E1` facing the other way), a second whirlwind (`$57`–`$5A`), a pair of
legs (`$4C`), a fourth step for the burglar (`$13`), and later poses of
the woman with the raised arm (`$71`, `$72`, `$75`, `$76`), whose animation
starts again at every step of her path. The break-dancer's four sprites
are loaded into pieces 44 to 47, the two women who walk together from
Thursday on, and their animation replaces them.

When the motorbike's path ends, its phase list is read one pair too far
and for one frame its pieces show the woman and part of the car. That
frame always falls while the bike is off the left of the picture
(*simulator*: x from -137 to -210 at every end in 2,700 frames).

## The listing's error rate

Sample of 60 comments (seed 86) from 1,044, checked by a fresh
`claude-opus-5-6` agent: 13 were wrong in a detail, 21.7 % (95 % interval
13.1 % to 33.6 %), and none in its main claim. The commonest was one belief
repeated: every pattern of the tunes had its notes named a semitone high.
The others were single details, such as the direction a thrown paper moves
when the bike brakes, or the seated man's legs taken for another object.
All 13 are corrected, and so are the 40 other comments that said the same
things. Four obstacles whose pictures had been misread (the man with the
pneumatic drill, the C5, the dog, the women on roller skates) were renamed
from the magazines' own captions. The listing has not had a full audit.

## Live tests

All in VICE from `work/play.vsf` unless it says otherwise.

- A bonus of 3 becomes 99 by play alone: 816 reads of the joystick, found
  by a search on the kit's machine and replayed read by read in VICE; the
  panel shows 3 after the first throw and 99 after the last.
- Doorstep then mailbox at the first house: 304 reads, found and replayed
  the same way; the score goes to 100, then 350.
- With `next_resubscriber_type` at 5, a day with every house delivered
  prints "PERFECT DELIVERY" and "RE SUBSCRIBER" and leaves the street's 21
  types as they were; with it at 0 the third house becomes type 1.
- Every house missed: "YOUR FIRED". Day 6 finished: "CONGRATULATIONS ARE IN
  ORDER", then the title screens. A new best score: "ENTER YOUR NAME", with
  ELITE offered.
- A fall on the training course: `rider_lives` stays at 1 and the report
  follows. A ride to the finish with 10 seconds left scores 1,000.
- Three crashes end a game.
- Left alone, the bike rolls on at its slowest speed, one row in about two
  seconds, and first loses a life after about 2 minutes 40 seconds.
- `play_music` steps: 149 in 200 frames on the title screens, 50 in play.
- Sunday with all the week's obstacles on, ridden with collisions off:
  every house, the crossroads and the course appear as the data has them.

## Play checks

The port starts with the tables and artwork in the listing. The browser
runs the riding rules in JavaScript. Only the SID driver gets a 6502,
with its own memory containing the sound region. The PAL clock advances
one riding frame per 19,656 cycles. The raster writes are grouped by
sprite slot reuse. The pauses for messages and crashes and the hidden
rebuild after a crash use measured frame counts, not instruction timing.

- `test_play.js` reads the scripts in `play.html`. The reference starts
  at $0834, presses fire at the newspaper and stops at $314E before each
  riding pass. Pedalling and pressing fire every 35 passes gives 24
  throws and two falls in 3,150 passes, through to the training course.
  The score, day, working tables, sorted sprite list and both character
  screens agree. The interrupt can erase a life partway through rebuilding
  the road. The test compares the lives again when the picture returns.
- A second comparison forces the last row and a full delivery record on
  each morning. The games agree through 6,286 passes including the
  count-up and changes of day. This tests the week ending without
  claiming a winning route. Other cases check all 19 messages, the
  newspaper, both dismissals, entry of a new best name and the diagonal
  scroll on 169 lines over nine frames.
- `test_bike.js`, `test_street.js` and `test_tiles.js` compare the
  published routines in isolation with the game's on the kit processor.
  `play-browser.js` enters Play from Overview and checks both keyboard
  and touch controls through the memory used to draw the canvas.
