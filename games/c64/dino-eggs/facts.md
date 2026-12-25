# Dino Eggs — verified technical facts

Current truth for this game. Every fact names the routine or table it
comes from. Unless marked *live*, a fact comes from reading the code in
`work/entry.vsf` (`orientation.md`). A *pass* is one turn of `game_loop`.

## Build

One program of 31,616 bytes, `$0400`-`$7F7F`, written with an assembler on
an Apple II: its texts have the high bit set, and `source_fragment` holds
a piece of the source in Apple character codes. No version or build
string was found.

## Memory layout

| Thing | Where |
|---|---|
| Loading screen, later the tile map and working tables | `$0400`-`$07FF` |
| Main program | `$0810`-`$1D94` |
| Packed shapes, unpacked to `$8600`-`$9F9F` | `$2000`-`$30E0` |
| Level builder, slab, story, tunes | `$31F7`-`$4920` |
| Crawlers, boulders, spiders and their shapes | `$4FFD`-`$5FD4` |
| Interrupt, screen, panel, messages, drawing | `$6000`-`$6F5F` |
| Actions, scenery (packed), keyboard | `$7000`-`$7EC9` |
| Screen and bitmap, first page | `$8000`, `$A000` |
| Screen and bitmap, second page | `$C000`, `$E000` |
| Character ROM, copied | `$CE00`-`$CFFF` |

Six stretches, 2,829 bytes in all, are what stood in the author's memory:
`author_memory_1` to `author_memory_6`. `source_fragment` is 1,023 bytes
of source text for `$7C52`-`$7D35`, with the names SS (the tile map),
BABY, BABIX, SPIDVD, BUMP, GETIND, ONLEV? and SCON.

`author_memory_3` repeats every 256 bytes with 4 to 14 bits in a hundred
different, the look of RAM after power-up.

## Timing

- NTSC. `raster_irq` runs twice a frame. `wait_and_redraw` holds each pass
  to three frames (*live*: 40 passes took 122 frames, 2,085,621 cycles, 19.6
  passes a second).
- 256 passes are 13.0 seconds. Hatching, the fires and the messages run on
  that count; new spiders and crawlers are tried every 32 passes, Dino
  Mom's timer every fourth.

## Controls

Joystick in port 2, or the keys Z down, A up, `:` left, `;` right, SPACE
fire. RUN/STOP pauses. RESTORE starts a new game at any time (`restore_key`,
*live*). F5 and F7 are read into `input_bits` and no instruction found
tests their bits.

Fire jumps; a jump cannot be steered (`jump_input`). Fire on a ladder
drops off it. Fire with down does what the tile offers (`tile_action`).

## Graphics

- Two bitmap pages drawn in turn, in multicolour, with the panel always
  shown from the first page without multicolour.
- Sprites: Tim on two (the second shows him at the other edge),
  hatchlings on three, spiders on three. Snakes, centipedes, boulders,
  fires, cages and Dino Mom are drawn in the bitmap.
- Dino Mom's leg is twelve characters wide. Its rows are 96-byte copies of
  the program itself, from `$0C00`, `$0D00` and `$0E00` in turn (`leg_pages`,
  `draw_foot`; *live*: rows of a leg on both pages matched those bytes but
  for the two edges).
- A boulder's colour is the low half of a program byte read through
  `boulder_colour_ptr`, which points anywhere from `$0800` to `$0FFF`.

## Mechanics

- Levels are built at random by `build_level` from the level's row in each
  table. After level 9 the game stays on level 9 rules.
- Fire: a piece of wood brought to another makes a fire of energy 9, which
  loses one every 256 passes and ends 2,304 passes after it was lit, about
  117 seconds (*live*). Energy 8 to 2 kills whatever stands in it; 9 and 1
  do not (`check_fire`). Jumping over it with wood in hand, or adding wood at
  energy 1, puts it back to 9.
- One fire holds Dino Mom's timer still and sends her back up, two on
  level 9 (`run_mom_timer`, `move_foot`; *live* on levels 0 and 9).
- An egg can hatch only while a fire burns, once every 256 passes, on a
  storey with no hatchling (`hatch_egg`).
- A loose hatchling on Tim's own ledge walks towards him (`walk_dino`).
- A running jump cages a hatchling 6 to 10 double-width pixels ahead, 4 to 10
  for the upright kind; from nearer Tim touches it (*simulator*, 25 distances
  for each kind).
- From 99 % the clock takes 393 passes to zero after one bite, 197 after two,
  99 after three; from level 6, 197 and then 99 (*simulator*).
- `drop_boulder` gives none to three eggs alike, and wood in one push of eight
  when it may (*simulator*, 4,000 pushes for each of five cases).
- Touching a snake, centipede, spider or hatchling sets the health clock
  to 99 % and costs the load, one point an egg. The clock then loses 1 %
  every four passes, every second pass after another touch or from level
  6, and every pass after that (`touch_tim`, *live*). In the time warp it
  gains 2 % a pass. A touch has no effect inside the warp (*live*).
- At 0 % Tim becomes a spider, wanders for 62 passes, and a life is lost
  (*live*).
- Being crushed or burnt also costs a life. A fall does no harm.
- Three lives; a fourth only if the score is 200 or more when the third
  ends (`end_life`; *live*: 199 ended the game, 200 did not).
- `drop_boulder` decides what a boulder hid only when it is pushed, except
  for the power flower. Wood comes only when fewer than two pieces are
  left and one of the three fire slots is free.
- Leaving: at `leave_timer` `$38` all boulders drop, at `$31` loose hatchlings
  die, at `$20` each egg left costs a point, those the boulders hid included.
  Nothing left earns the bonus.
- The foot's column is drawn from 29 without regard to Tim. It hits him when
  4c - 3 < x <= 4c + 44 for column c, so 12 columns reach him in mid-screen
  and none at x = 0 or 157 to 159 (`move_foot`; the game's code run on every
  column).
- Pressing down and fire in the warp with wood in hand destroys the wood
  (`press_at_warp`; the game's code run).

## Scoring

| Event | Points |
|---|---|
| Egg warped (*live*) | 2 |
| First, second, third hatchling of one trip (*live*) | 6, 8, 12 |
| Spider whose thread Tim cut, once it has fallen off the bottom (*live*) | 1 |
| Crawler crushed by a boulder (*live*) | 1 |
| Crawler or spider that dies in a fire or by touching Tim (*live* for the spider in a fire) | 0 |
| Level left with nothing behind (*live*) | 10, on level 9 50 |
| Egg poisoned, or left behind (*live*) | -1 |
| Hatchling killed or carried off | -10 |

The score can go below zero (*live*).

## Data tables

| Level | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| Boulders, plus 0 to 3 | 6 | 7 | 7 | 8 | 8 | 9 | 9 | 10 | 11 | 11 |
| Nests, plus 0 or 1 | 3 | 4 | 5 | 5 | 6 | 6 | 7 | 7 | 7 | 7 |
| Wood | 3-4 | 3-4 | 3-4 | 3-4 | 3-4 | 3-4 | 3-4 | 3-4 | 3-4 | 5-6 |
| Mom's first delay, passes | 640 | 640 | 640 | 576 | 576 | 576 | 544 | 544 | 448 | 448 |
| Spider chance in 256 | 18 | 80 | 224 | 28 | 88 | 232 | 36 | 96 | 240 | 248 |
| Crawler chance in 256 | 18 | 80 | 208 | 34 | 96 | 232 | 40 | 112 | 240 | 248 |

A boulder that hides the flower is one more than the table gives. A power flower
comes on one level in two from 0 to 4, one in four from 5 to 8, one in 256 on
level 9; it is never hidden on 0 and 1, half the time on 2 to 6, nearly
always on 7 to 9 (`flower_chance`, `flower_hidden`).

Spiders carry off hatchlings from level 3 (`spider_at_ledge`). Centipedes
under the ledges come from level 3 and on them from level 6
(`add_crawler`).

## Sound

No driver runs in the background. `play_tune` plays eight tunes on voice
1 and stops the game while it does. The effects are written straight to
the chip by the routines that need them.

## The listing's error rate

A sample of 60 of the 676 comments (seed 24121), checked by a second agent on
`claude-opus-5-6`, found 13 wrong in a detail, 21.7 % (95 % interval 13.1 % to
33.6 %), and none wrong in what it was about. The checker may have missed
some. The 13 were corrected, with six other comments that shared their errors:
which levels a flower table's bytes belong to, what the tunnel's size counts,
where Tim's height is measured, which messages overlap, a sound's waveform and
length, a label (`flip_voice_1`), and conditions left out of `choose_warp`,
`boulder_lands`, `start_flash`, `copy_tim` and `scenery_level_9`. The order of two
tunes in `tune_notes` was corrected at the same time. A second reading of the
level builder and the crawlers' drawing by the author of the comments
corrected 13 more, among them what `lay_upper_row`, `complete_row_ends` and
`draw_crawler` do.

## Live tests

`test_pages.js` holds the pages' figures to the game's code; `pages-browser.js`
opens every tab.

All on an NTSC machine, from `work/settled0.vsf` to `settled9.vsf`.

- Scores: eggs, hatchlings, thread, crushed snake, spider in a fire,
  bonus on levels 0 and 9, leaving six open and hidden eggs behind.
- The health clock on levels 0 and 6, a second bite, a touch inside the
  warp, the whole devolution.
- The fire from 9 to 0; Tim burnt at energy 4 and unharmed at 9.
- The foot against one and two fires; Tim smashed; the leg's rows against
  the program's bytes.
- A hatchling caged by a jump; the power flower's egg limit.
- The third life at 199 and at 200 points.
- The disk check: with its first status character changed from 2 to 0, the
  machine reset. RESTORE during play.
