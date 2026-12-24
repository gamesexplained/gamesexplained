# Citadel — agent history

One agent on `claude-opus-5-6` did the run on 22 December 2026, in a cloud
container. A second agent checked the listing's sample, and a third read
the finished site.

- **Loading.** The disk is a repacked copy, with files packed by a tool signed "2075 TRILOGIC V3.2". The game was
  taken at its entry at `$1000`, before play overwrites anything, and the
  listing was built from that image with a play snapshot beside it.
- **Hatches and guns.** The surrounds of the two were named the wrong way
  round in the first listing. The test that compares the page's maps with
  the game's own caught it.
- **Holding fire.** A first check on four levels was written up as if it
  covered the game. It was run again on 13 levels in the simulator, which
  confirmed the rule and gave the seventh city as its exception.
- **The Destroyers' clock.** Nothing in the game starts the clock it
  reads. The writer was the unpacker, found with a checkpoint on stores
  from a cold boot (`kit-feedback.md`, "Candidates").
- **Chamber's hum** was first described backwards: it restarts when the
  forcefields come back on.
- **The sample** (seed 2212) found 7 of 60 comments wrong in a detail,
  over the mark. All were corrected.
- **The reader review**, on `claude-opus-5-6`, reported 30 weaknesses and
  6 missing findings. All six findings were checked and added. Among the
  weaknesses were real errors: a demo said that a fixed gun "can come
  closer", and the pages let the Hazard exception read as permanent. Checking
  the homing shot, which the page said "turns to follow you", showed that it
  turns once, on one axis; the listing's comment was wrong as well and was
  corrected. The figures from tests moved from the pages to `facts.md`. The
  unused Monitor and the two decks of random traps got pictures and a
  control. Left as it was: the dome keeps its section on Graphics, with
  links from Discoveries.
- No `codemap.json` was recorded; `check_listing.py` is what holds the
  typing.

## The Play tab (24 December 2026)

The contributor asked for a Play tab. One agent on `claude-opus-5-6` ported
the game from the listing, and another read the finished tab. No emulator was
used: the kit's C64 ran the committed listing from `$1000`.

- **The sort on the stack.** `sort_sprites` points the stack at a page of
  its own inside the interrupt, once a frame. The kit's C64 took that for a
  handler that restarts the program and dropped the interrupt. The kit has an
  option for it now (`kit-feedback.md`).
- **The first run beside the game** matched through the title's pages, and
  the first 1,500 frames of play came after some ten corrections. Most were of
  two kinds: a counter that goes from `$FF` to 0 in a byte and to 256 in
  JavaScript, and the start of a level, where the listing's comments on
  `change_level` and `enter_level` were wrong.
- **The interrupts and the main loop.** The main loop goes round some 50
  times a frame, and nearly all it reads is written by the frame's interrupt. A
  checkpoint at each of its calls was not enough: a test on `frame_phase` and
  the work it leads to have to be two stretches. After that the only
  difference left was the interrupt falling inside a step, so the sessions
  hold it to the step's end and allow no difference at all, and a second kind
  of session leaves it where it falls.
- **A session that hung** waiting for fire to be let go was the test's own
  doing: the port had read the stick before the title's interrupt had.
- **Two bugs of the game** came out of the port: the score that changes with
  the name, seen as one byte with two uses while porting `draw_high_scores`,
  and the name lost when the tune ends. Both were then run on the game's own
  code.
- **The page's timing** was set by comparing each write to the video chip
  with the C64's: the raster interrupt's fall on the same cycle, and the
  timer's within the jitter of the C64's own.
- **The reader review**, on `claude-opus-5-6`, found no fault in the port and
  17 things around it. Sixteen were fixed: among them a City list that could not
  start the city it showed, a joystick below the edge of a phone's screen, a
  sentence that left out Hazard's exception, and the score bug told as a loss
  when it always adds points. Left: P and Q pressed within a tenth of a second,
  where the game sees only the first (`TODO.md`).
