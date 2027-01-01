# LED Storm — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 31 December 2026, claude-opus-5-6

The whole run, from an empty folder to Silver, was one agent. A fresh agent
checked the sample of comments and another read the finished pages.

- **The game in the simulator.** `wait_frame` and `release_keyboard` return
  at once, and everything else in `play_loop` runs from the listing in the
  kit's 6502 (`harness.js`). That gave more than the emulator did. An
  autopilot tried a dozen stick movements every few steps, looked 25 steps
  ahead and kept the best, and it drove all nine stages to the finish. Stage
  9 took six attempts, because fuel decides it: the one that got through
  gave distance more weight than fuel.
- **The barrier's bug** was first seen in the contact tables, then with
  protection poked in, and last with the joystick alone: a search for a drive
  that takes the B capsule and still has protection at the next stone.
- **The end of a drive.** The recordings ran on after the last row, where the
  game stops laying road and repeats the last strips. The page drew the middle
  of the stage there. `test_rides.js` found it by comparing the characters on
  the screen, and the drives now end at the last row.
- **Silent effects.** The page's effects matched the game's writes to the
  sound chip exactly and were silent, because a tune's first frame sets the
  volume. The test made the same start as the page, so it passed.
  `sid_check.js` heard it.
- **An off-by-one in the fuel sum**: `start_stage` begins a step into a row.
  The page's sum was one step short until the test ran all 54 drives.
- **The sample** found 10 of 80 comments wrong in a detail. Most came from one
  mistake, the actor slots numbered from the wrong end, in the comments of the
  tables they index.
- Zzap!64's picture of a green stage with a JUMP plate looked like a
  difference from the released game. It is the road of stage 3 as it is.
- **The reader review** (a fresh agent on claude-opus-5-6) found eleven
  weaknesses and four leads left out. All were fixed. Seven were errors of
  fact in the copy, such as a barrier that "destroys any traffic" when the
  juggernaut, the convoy and the lorries still wreck the car, a rival that
  jumps before gaps when he only takes off from ramps, and two lorries
  driving together when the game picks one. The flag gate, which the leads
  list had put aside as invisible to a player, became a section, and the
  phrase that no tune calls got a button.
- **Applying an early batch of annotations again** wrote its older text over
  four later corrections, and coverage fell by 22 bytes. `symbols_export.py`
  refuses such an export. The cure was to apply the later batches after it.

## 1 January 2027, claude-opus-5-6: the Play tab

One agent ported the whole game in one session, by hand, and ran it beside
the game's own code.

- **No emulator was needed.** The game starts from the listing's memory at
  `$0400`. It calls one KERNAL routine, `$FF84`, and a return stands in for it.
- **The ground under an actor below the picture** is read from wherever the
  next table happens to point, even from the chips. The first ports read RAM
  there and the rival drove differently. Bytes the interrupts change turned
  up in the same way, one at a time, down to the sprites' counters in zero
  page, which a falling car reads past `$FFFF`. That one took a third seed.
- **An `||` that was not there**: `rival_avoid_walls` reads the second square
  only when the first is clear, and each read of a chip can be a random number.
- **Averages that hid the work.** A routine that does nothing on most frames
  and a lot on a few was charged its mean, and the page ran late just there.
  Splitting it into its parts (`take_new_list`, `background_step`, the
  dissolves' steps) put play on the same frame as the C64.
- **Blanked code that is data.** The page carries no program, and blanking the
  code took the first byte of `dissolve_wait` with it, which the game rewrites
  and the port reads. The letters then appeared at once.
- **A pixel test that compared two kinds of chance.** The lockstep gives both
  sides the same made-up values for the chips' moving registers. The page
  reads its own chips, and the pictures of stage 9 differed until the C64
  beside it did too.
- **The reader review of the new tab** (a fresh agent on claude-opus-5-6)
  found ten weaknesses, and all that were this game's were fixed: the key list
  left out the carrier, and on a phone what the stick and fire do; the
  differences table named the wrong stage; the silent gift of fuel was hard
  to follow on the Sound tab and became a section of Discoveries. It also
  noticed that SKY CITY 009 is printed off centre. Left alone: the site's
  Contents button covers a key on a phone, which is the site's.

## 1 January 2027, claude-opus-5-6: Aaron's notes on the pages

- **The flag gate's bug was not there.** Aaron saw that the right flag stood
  too far out. It was where the game puts it, 184 pixels from the left one,
  but the widget drew the gate on a stretch of road without gates, and its
  rule took the gate for 46 pixels wide. The section said that a car to the
  right of both flags scores, which was read from `check_flag_passed` alone,
  and the test held only that routine. The car's place on the screen never
  changes, so by the time it is right of both flags the left one has left the
  screen and is skipped. The test now moves a gate with the game's own steps
  across the whole screen. A claim about play needs the whole path played.
