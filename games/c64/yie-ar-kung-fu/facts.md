# Yie Ar Kung-Fu — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`. *Live*
is the emulator; *machine* is the kit's model of the C64 running the
game's own code from a snapshot.

## Build

Three original releases were compared byte for byte: the 1985 tape
(Imagine), the 1986 European disk (the one analysed) and the 1986
American disk (Konami).

- The European and American disks hold the same program but for the title
  picture, one character of the menu and seven instructions (next line).
  The first 443 bytes of the American title code were still scrambled in
  the memory read, and were not compared.
- Seven instructions of the European disk read address `$B7`, the
  KERNAL's length of the last file name, where the American disk and the
  tape have the constant 0: `$81C8`, `$860D`, `$8926` (the three voices),
  `$BD05` (`build_mirror_table`), `$BDC3` (`clear_bout`), `$C5DA`
  (`write_score`) and `$C607` (`write_best_score`). The disk's own loader
  leaves 0 there. With 7 in it the best score is written seven places to
  the right, over the player's score line, and the bout never begins;
  with 1 the game returns to the title (*live*). It is a trap for a copy
  loaded by name.
- The tape's title code pulls the serial bus's attention line and reads
  the data line back once a frame. A disk drive that is switched on
  answers, and the title then exchanges twelve pages of its own code with
  the fight's through `swap_graphics`, record 1, and crashes (*live*: with
  a drive present the program counter ended in the title picture). The
  loader shows "REMOVE PRINTER AND DISK DRIVES". On the disks record 1 is
  still in the table and nothing asks for it.
- The tape's fight code calls a 12-byte routine at `$BD35` on every pass:
  if CIA 1's register `$DC02` does not hold `$E0`, as the tape loader left
  it, the routine stores `$30` in the processor port, which removes the
  video and sound chips. It reads the register with `LAX`, an undocumented
  instruction. The disks have neither the call nor the routine.
- Under the chips at `$D000–$DFFF` both disks still hold the tape's fight
  code for `$A000–$AFFF`, all 4,096 bytes of it, the call to the trap
  included. The tape loader keeps it there because its music plays from
  `$A000`, and copies it down at the end.

## Memory layout

`orientation.md` has the map. The variables of a bout are `$A003–$A094`;
`clear_bout` clears the first 119 of them. The lives, the score and the
two-player store follow.

## Timing

- One pass of `fight_loop` a frame, 50 a second: 250 passes in 250 frames
  against Buchu, the Chain and Blues (*live*). `wait_frame` takes one off a
  counter the interrupt raises, so a slow pass is made up by a quick one.
- The title swaps its picture for the high-score table every 256 frames.
- The name entry gives 20 seconds for each letter, on CIA 1's
  time-of-day clock and its alarm (`restart_name_clock`).

## Controls

- `read_stick`: joystick port 2 in the fight, both ports on the title and
  the menu. A new position is obeyed on the pass in which it is first seen
  (*live*: fire + right for one, two, three and five passes, a roundhouse in
  the first pass each time). `read_stick` has a wait: it takes the position
  only when `stick_steady` has counted to 4, up to five passes. But
  `fly_player` runs on the ground too, and there it ends at `$B980` by
  setting the counter to 4 and calling `read_stick` a second time.
  *Machine*, with that call taken out: a tap of one pass is taken only when
  the counter happens to be due. The counter is not started again by a new
  position, so even alone it would not filter out a brushed corner. Left and right are swapped when Oolong faces left,
  so moves are "towards" and "away".
- Holding the stick does not repeat an attack (`attack_held`).

| Stick, facing right | Move | Pose | Points | Manual's points | Lands on an opponent |
|---|---|---|---|---|---|
| fire + up | flying kick | 9 | 2000 | 2000 | yes |
| fire + up-right | rising kick | 5 | 1500 | 1500 | passes over |
| fire + right | roundhouse kick | 4 | 500 | 500 | yes |
| fire + down-right | ankle kick | 6 | 1500 | 1000 | never |
| fire + down | leg sweep | 2 | 500 | 500 | yes |
| fire + down-left | ground kick | 8 | 1000 | 1000 | never |
| fire + left | high kick | 1 | 1000 | 1000 | never |
| fire + up-left | lunge punch | 10 | 1000 | 1000 | never |
| down-left | leaping punch | 7 | 1000 | 1500 | passes over |
| down-right | face punch | 3 | 500 | 500 | yes |

The other directions without fire: up jumps, up with a side jumps that
way, down ducks, left and right walk.

## Graphics

- Two fighters of three sprites each (body, legs, arm or foot), one sprite
  for a weapon or missile, one for the star of a blow. Every sprite is
  drawn facing one way. The two fighters always face each other, so one of
  them is mirrored on every pass (`mirror_fighter`) through a table of
  every byte with its four pairs of bits reversed.
- Two sets of opponents' sprites: Buchu to Chain at `$5300` with the other
  five at `$2000`, exchanged byte by byte by `swap_graphics`. The common
  sprites and Oolong's stay.
- Blues has no sprites of his own but the ones he shares with Oolong, in
  blue.
- The arrow under Oolong is the sprite of his legs used a second time, at
  line `$F2`, by `band_arrow`: it shows the direction of the stick.
- The Chain's chain is drawn in the background: `draw_chain` swaps each
  floor character on its row for the same character with a chain across.
- The waterfall is characters rotated a row at every fourth frame
  (`run_waterfall`; 12 moves in 50 frames, *machine*).
- The sprites are used twice in a frame in two places: the arrow, and the
  history screen, where the lower row of opponents takes the sprites of the
  upper row (`draw_lower_portraits`).
- Under the title's code and after the packed pictures lie pieces of
  earlier copies: 69 bytes of the history screen at `$3400`, 180 of the
  mountains at `$34F1`, 35 and 13 of the history screen from `$36E0`, 156 of
  the mountains at `$3762`. Every one of these runs is the same as the
  finished picture.
- `band_temple_roof`, a change of colours for the temple's roof, stands
  after the last of the three lists of bands and never runs. The temple's
  seven that do run were counted 50 times each in 50 frames (*machine*).
- Shapes no pose uses: `$3E` (Buchu's body turned sideways), `$44` (test
  stripes), `$50` and `$51` (a pair of legs lying), and two empty ones.

## Mechanics

- **Four attacks never land.** `test_player_attack` at `$A528` reads
  `pose_attacks` with the move's number where the table is by pose, as
  `start_attack` reads it. For moves `$14`, `$15`, `$16` and `$1A` the byte
  is 0 and the test ends. *Machine*: 0 hits for those four over ten
  opponents, twelve opponent moves, both facings and 70 distances, where
  the others hit; 0 hits in 285 throws of them in 40,000 passes of random
  play. The emulator agrees for the ground kick. They
  score nothing against a fighter, but `swat_missile` uses the pose, so
  they knock a throwing star or a fan away and score. With the four bytes
  set to 1 each lands: high kick at 12 to 21 steps, lunge punch 11 to 21,
  ground kick 7 to 23, ankle kick 7 to 24 (a step is two pixels). Working
  attacks for comparison: roundhouse 10 to 19, leg sweep 3 to 20.
- **Two more pass over the opponent.** The rising kick and the leaping punch
  are tested once, near the top of the jump, when Oolong stands 17 or 18
  lines up. Their striking points are then at lines 187 and 191, and the
  highest point of any opponent on the ground is at 196, which reaches four
  lines up. The flying kick, tested at the same height, strikes at 198.
  *Machine*, with the stick alone: 0 blows in 2,744 rising kicks and 2,956
  leaping punches thrown from inside 34 steps at the ten opponents, against
  265 in 2,748 flying kicks. *Live*: against Fan, standing, at ten
  distances from 6 to 33 steps, neither lands and the flying kick lands at
  three. Only an opponent off the ground could be met, which leaves Blues in
  the middle of a leap: 622 leaps with each attack gave no blow. So four of
  the ten attacks ever do damage in practice: the flying kick, the
  roundhouse, the leg sweep and the face punch.
- **The guard is looked up for the wrong fighter.** `land_player_blow`
  decides whether a blow at an opponent's first point is stopped by reading
  `opponent_attacks` with the number of Oolong's pose, where the table is by
  the opponent's. So the face punch is always stopped by Club's shield, the
  leg sweep never is, whatever Club is doing. The effect on play is small,
  about one blow in sixty lands that should have been stopped.
- Two of the six whose flag is set, the roundhouse and the rising kick, read past
  the end of the table, at `$1B41` and `$1B42`, into bytes left in memory
  when the program was assembled (`$FF` and `$FD`). The flying kick and the
  leg sweep read the bytes just after the last pose, which hold 1. All
  three original releases have the same bytes there.
- **Energy** is 16 units, 15 down to 0, and the blow that takes it below 0
  wins. Every blow takes two units, one as it lands and one on the next
  pass (`finish_opponent_hit`), so eight blows beat anybody (*machine*).
  At 6 units of Oolong's the alarm tune starts.
- **A blow** is one test at the moment the attack starts, or in the air
  two steps from the top for the three flying moves. The striking point is
  compared with four points of the other body, within four steps across
  and 4 or 8 lines up and down. Against the point the opponent strikes
  with, the two clash: points and a white star, no energy (but see the guard,
  above).
- **Opponents.** Each walks in until within its own `reach`, attacks,
  waits, keeps away for a while and comes again. The attacks come from
  fixed lists, `attack_order` for nine of them and `blues_attack_order`,
  and an attack that landed is used again next time. The Chain always
  takes its first. The heights of thrown stars, fans and chains come from
  one fixed list of sixteen that the three share. Star throws only after a
  blow has landed, hers or Oolong's: that is what sets `star_wait` running. Only the moment of
  Buchu's dive is random: about one chance in 32 on each pass.
- **Buchu always dives at the same height.** `dive_heights` has three, 196,
  176 and 204, and `start_dive` asks `random_below` for one of them. The
  generator moves on by a single bit a call. The dive begins only when the
  number before was below 8, so the next is below 16, and 16 times 3 is less
  than 256: the choice is always 0, line 196, where he walks. *Machine*: 2,128
  dives of 2,128. *Live*: 16 of 16.
- **The difficulty never rises.** `next_opponent` counts the rounds won in
  `rounds_won` and nothing else reads it, so after Blues the same ten come
  back the same. `unused_skill_ramp` works out a number from 0 to 7 from
  the opponent's energy, throws it away and stores 127; nothing reads what
  it stores. A search of every operand that can reach the four addresses
  found no other reader, and a watch on them in play saw only the
  routine's own reads (*live*).
- **PERFECT** gives the stage number times 10,000 and is added in one go.
  The bonus life at every 20,000 is worked out separately for it, at
  `$A19F`: half the opponent's number, plus one when the score's
  ten-thousands digit is even afterwards. On stages 2, 4, 6, 8 and 10 that
  is one life short when the score's ten-thousands were odd. *Live*: a
  PERFECT on stage 2 from 10,000 gives no life though it passes 20,000; on
  stage 4 from 10,000 it gives one and should give two. *Machine*, with the
  stick alone from the first bout: a PERFECT on stage 4 takes 114,600 to
  154,600, past two multiples, and gives one life.
- **No bonus life at 100,000.** `award_bonus_life` compares one bit of the
  score's ten-thousands digit with the last value it saw. The bit changes
  at 20,000, 40,000, 60,000 and 80,000, but 8, 9 and 0 all have it clear, so
  100,000, 200,000 and every other hundred thousand pass without a life.
  *Live*: blows from 19,900 and 119,900 give a life, one from 99,900 does
  not. *Machine*: the stick alone, from the first bout, takes the score
  from 99,700 to 100,200 on stage 4 with no life given.
- Energy left at the end scores 200 points a unit. Five lives to start,
  at most nine.
- Two players: each has lives, stage and score of their own, and turns
  change when one loses. A player with no lives left enters the high-score
  table on the spot and the other plays on alone.

## Data tables

| | Buchu | Star | Nuncha | Pole | Chain | Club | Fan | Sword | Tonfun | Blues |
|---|---|---|---|---|---|---|---|---|---|---|
| attacks within (`reach`, steps) | 20 | 20 | 30 | 16 | 20 | 24 | 16 | 28 | 22 | 20 |
| keeps this far off (`keep_distance`) | 16 | 18 | 20 | 10 | 18 | 16 | 15 | 24 | 16 | 5 |
| keeps away for (`dodge_time`, passes) | 6 | 6 | 3 | 2 | 5 | 5 | 4 | 4 | 4 | 3 |
| holds an attack (`pause_after_attack`) | 20 | 19 | 14 | 13 | 16 | 15 | 15 | 14 | 14 | 13 |
| waits after a hit (`pause_after_hit`) | 6 | 5 | 5 | 4 | 3 | 3 | 2 | 2 | 1 | 1 |
| walks back after a hit (`walk_after_hit`) | 20 | 28 | 34 | 28 | 12 | 20 | 26 | 10 | 0 | 0 |
| walking speed (`walking_speed`) | 128 | 208 | 224 | 96 | 128 | 224 | 192 | 255 | 255 | 255 |

`dodge_time` and `pause_after_attack` have an eleventh entry each, 3 and
13, that no opponent uses.

## Sound

- Martin Galway's driver at `$8000`, called with a command in Y. Command 0
  runs a frame. Nine tunes of three voices in `tune_voices` and seventeen
  effects of 31 bytes at `$8EB2`. An effect takes a voice from the tune.
- The tunes: the mountains, the temple, the low-energy alarm, a defeat,
  the fighting history, a win, the name entry, the end of the game and the
  title.
- The tape has one more, played by its loader from `$A000` with a driver
  of its own. The loader sets the chip's volume; the driver never does.

## How the pages are checked

The widgets run the game's own code, from the listing's bytes, on the
kit's model of the machine, so they need `cia:true`: the game chooses the
screen's memory bank through `$DD00`. A picture from a bout against Buchu
and one from a bout against Club were compared with the emulator's: 104,448
of 104,448 pixels the same in each. Beside the pages, `test_blow.js` holds the hit test of
the attack picture to the game's routine, `test_music.js` the players to
the chip's registers as the emulator recorded them, `test_perfect.js` the
table of lives, and `test_widgets.js` what each picture says it shows.

## The listing's error rate

A sample of 70 of the listing's 1,333 comments, drawn with seed 1985 and
checked by a fresh agent on `claude-opus-5-6`, found 12 with a wrong
detail, one of them wrong in its main claim: 17 % (95 % interval 10 % to
28 %). It is an estimate, and the checker may have missed some. All twelve
are corrected, and so are the comments that shared their mistakes: the
note counts of every phrase of the scores are gone, the settings a score
loads say that they are a sweep or a chord, and the same lines for the
other two voices are put right. The rest of the listing has not had an
audit.

## Live tests

| Test | Result |
|---|---|
| Passes and frames counted by checkpoints for 250 frames against opponents 0, 4 and 9 | 253/252, 250/250, 250/250 |
| `$B7` = 0, 1 and 7 before the first bout | plays; back to the title; the best score out of place and no bout |
| PERFECT on stage 2 from 10,000 and from 0, stage 4 from 10,000 | +0, +1 and +1 lives |
| Score 19,900, 99,900 and 119,900, then a blow | +1, +0 and +1 lives |
| The four dead attacks with their bytes set to 1 | each lands |
| Rising kick and leaping punch at Fan, standing, at ten distances | 0 blows; roundhouse and flying kick 3 each |
| Fire + right for 1, 2, 3 and 5 passes, standing | a roundhouse in the first pass, each time |
| The height of sixteen of Buchu's dives | 196 each time |
| The original tape with a disk drive on | crashes from the title |
| The original tape without a drive, then `$DC02` changed in a bout | plays; the picture turns pink and black and freezes |
