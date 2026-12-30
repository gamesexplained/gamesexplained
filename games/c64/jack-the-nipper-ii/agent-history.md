# Jack the Nipper II: In Coconut Capers — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The run, 12 to 15 December 2026

One agent, claude-opus-5-5, ran every step in a cloud container, from the
Ultimate Tape Archive's TAP of the 1987 Gremlin cassette to a Platinum
page. The two subagents, the checker in `60-verify` and the reader in
`75-review`, ran on the same model and wrote none of the listing or the
pages.

### Orient and media

The tape is a KERNAL file (`JACK II`, the boot line and the loader's first
stage) and then a turbo stream of the loader's own. The kit's TAP reader
matched 29 stretches of it as "pages after a 1 bit" blocks, but none held
the bytes the game has at the address the block names: they are the
loader's format read with the wrong rules. `media.json` says so, and the
game was taken from memory at the hand-over (`work/entry.vsf`) instead.
There is no loading picture and no loading tune.

### Coverage and verify

The code was annotated to 100 % of 56,216 bytes, with the JavaScript
port's routines written alongside, so each routine was understood well
enough to run in lockstep before its comment was final. The checker's
sample (seed 1215) found 14 of 70 comments wrong, 20 %. The worst was one
belief written into 19 comments: the fine scroll position counted inside a
tile when it counts inside a character. Every comment holding a wrong
belief was corrected. The checker also found about 2,700 instructions
shown as bytes, code reached only through handler tables and
self-modified calls; they are typed as code now. A full audit is
recommended (`TODO.md`).

### The port

The port runs each interrupt handler whole. Two things in the kit's
lockstep harness had to change for it:

- The frame interrupt makes a random number by adding the timers with
  the carry it finds, with no CLC first. The carry is whatever the
  interrupted code left, which a port cannot work out. `lockstep.js` now
  gives a handler the interrupted code's status register
  (`P.io.irqFlags()`), and `kit/c64/test_lockstep_irqflags.js` tests it.
  On the page the port picks the bit itself.
- The 'vic' comparison read `$D02F`-`$D03F`, which are not on the chip,
  and reported false differences there. It now stops at `$D02E`.

### The pages and the reader review

The reader (claude-opus-5-5, brief in `/tmp/jk/reader-brief.md`, report in
`work/reports/reader-review.md`) read every tab at desktop and phone
widths and listed 20 weaknesses, a list of sentences it had to read
twice, findings missing from the leads list, and leads treated too
thinly. What changed:

- Jack was drawn in high resolution on Graphics and How it works, a pink
  scramble. The reader saw that the play frame and the Overview's
  screenshot both had `$D01C` = `$FE`, so the pages had copied the one
  frame they were taken from. Jack is multicoloured in normal play; every
  picture of him is now drawn so, and the hi-res frame turned out to be a
  bug (below).
- The protection after a death: a burn gives no flash, and the flash
  keeps creatures off but not falls, water, mud or flames. Fixed on How it
  works and in `facts.md`.
- The tricks table names each object under its picture, says what each
  trick does in terms of play, links each creature to its place on the
  Map, and scrolls sideways on a phone.
- Picking up: Jack picks up only while ducking, a naughty object is
  swapped onto the ground, and a new weapon replaces the old one, which
  is lost (`$CE05`). The Map, the Play tab and `features.md` said
  otherwise; corrected.
- The Map's place links now ring the place; the creature table says which
  creatures kill on touch and what each scores when shot.
- The sound player shows each request's number and its tune; How it
  works' frame marks the raster lines it talks about; the unused
  picture `$CD` is drawn large beside the devil's other pictures; the
  never-placed tiles have a sheet of their own; the character set has
  labels; the Overview names the shield.
- Discoveries lost the sentences that described a test, and gained the
  `SRE` in the cheat, explained: it always halves `$C6`, which the game
  never reads.

Left, with reasons in `TODO.md`: the moves stay behind a selector, the
water, mud and flame characters are drawn still, and pattern 11's notes
are not drawn.

The water death's listing comment gave the cyan to the wrong sprite:
Jack's picture moves to sprite 1 in light red and sprite 0 shows the
splash in cyan. Drawing the deaths table showed it; the comment at `$C5B8`
is corrected.

### Jack in stripes

Finding 1 left a question: why was Jack hi-res in the reference frame? The
frame and screenshot were taken from VICE with fire pressed between two
frame advances, and VICE's frame advance always stops on raster line 311,
so every press in the run landed at the same point of the frame.

On the kit's machine, pressing fire at every third raster line of one
frame gave 15 bad starts in 104, all with the press between lines 279 and
9. In VICE, stepping instructions to a chosen line before pressing,
presses on lines 287, 311, 2, 4 and 7 gave the hi-res Jack, and presses on
the 13 lines tried from 14 to 277 did not. The trace:

1. `cold_start` clears the game's variables at `$8030`, which sets
   `map_pointer` (`$02A9`) to zero, and only sets the start position at
   `$8036`.
2. If the frame interrupt's `spawn_creatures` (`$9C06`) runs in that gap,
   it scans the map from `$00D0`. The `$FF` bytes left in the stack page
   at `$01A2`-`$01A5` and `$01AA`-`$01AD` read as tiles of creature type 1.
3. It places three phantom creatures, two slots each. The work overruns
   the frame and the interrupts nest (the stack goes `$E6`, `$D5`, `$C4`).
4. The outer `spawn_into_slots` searches for a free slot with no bound
   (`$9D2D`-`$9D35`) and runs on to slot 24 or 25, where the table at
   `$9F2D` holds `$01`, so `$9DED` clears bit 0 of `$D01C`: sprite 0,
   Jack, is drawn hi-res.
5. Only the credits and game over (`$832D`) set the bit again, and a
   restored checkpoint copies the bit back as it was. It survived 8,000
   frames of play and a death.

The phantoms are cleared later and the game's own creatures still come.
The Play tab never shows the bug: the port's start runs the handler whole,
and 30 starts (10 fire times, 3 seeds) all gave `$D01C` = `$FF`. The
reference frame and the Overview's screenshot were taken again with fire
on line 106, and the bugged capture is kept as
`reference/live-play-start-wrong-mode.png` for the Discoveries section.

Issue #1158 asks for `vice.py` to press input at a chosen raster line; the
lesson is in `kit/lessons/2026-12-15-jack-the-nipper-ii.md`.

### Smaller things checked on the way

- The cheat's damaged `SRE $C0,X` at `$C050` runs with X = 6 every time
  (4,236 runs counted), so it halves `$C6`; A is reloaded by `LDA #$0A`.
- The reset trap at `$8091` (through the CBM80 signature at `$8004`)
  blanks the screen and flashes the border for ever.
- `knock` (`$BFDD`) lets three knocks pass; the fourth overturns the cart
  (death 6).
- The start-of-play scene in VICE (screen hash `c1359430`) is the same
  for early and late starts; the first reference frame had come from a
  later moment and showed a different scene.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
