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
