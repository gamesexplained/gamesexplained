# Driller — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 2 November 2026: the run, in one session

A Platinum run in a hosted Linux container with no display, kit 0.0.292,
ZEsarUX 13.0 and SkoolKit 10.1 under `tools/` (SDL 1.2 came from apt,
outside the repository, as the Linux notes say). The emulator check
passed 47 of 50, the three failures the notes already record.

**The image.** TOSEC's original 1987 Incentive tape. Its three turbo
blocks are not encoded: they land in memory byte for byte as they are on
the tape, so a script cuts them out of the `.tzx`, and TOSEC's `.z80` of
the game differs from the snapshot only in variables.
The game starts at `$97A4` and asks for a word from the manual before
play; the 128 words sit in a table at `$ABC1`, each letter stored as one
of four bytes, so a search for the words as text finds none of them. A
`JR $6B12` the loader leaves at the start of the game is the trap behind
a wrong answer: the right answer writes a `PUSH IX` over it.

**The order of work.** The port came first and the listing's comments
second. The 3D renderer was ported routine by routine (culling, the view
matrix, the multiply routines the game writes into itself, clipping,
projection, the painter's sort and the span filler), each run beside the
game's own code on moments of play saved from ZEsarUX. Then the rest:
keys, sensors, the object scripts, the console, the interrupt, movement,
the laser, drilling, the main loop, the information screen, the control
options and the security question. The comments in the listing were
written from the port's understanding of each routine, which is why the
`play` row in `accuracy` found nothing to fix.

**The lockstep.** The whole port runs in lockstep with the game from the
hand-over (`port/test/lockstep.js`). Three things took the most rounds:

- The interrupt moves bytes the main program reads in the middle of a
  pass (the sensors' beam counts, the minutes, the shield). The port reads
  each through `irqByte`, and `IRQ_BYTES` lists them, so a read gets the
  value the game would have seen at that point rather than the value at
  the pass's start.
- The ways out of play (the clock, the energy, the shield, abandoning
  from the information screen) were seldom reached by the recorded
  sessions, so the lockstep forces each as a scenario and follows it
  through the game over, the demonstration and the menus.
- Six saved moments failed late in play by one byte at `$8A21` or
  `$8A46`. The port was right: while it waits for a sensor's beam, the
  main program writes the very value the interrupt had just left, and the
  kit's lockstep restores a stale value when a byte still holds what the
  interrupt wrote. A checkpoint at each end of every beam wait clears the
  record and fixed it; the kit's side is issue #729.

After that, 150 passes from every saved moment taken between two passes
were identical in the game and the port, with no routine standing in for
the game.

**Pacing.** The page runs the port at the game's speed by a cost model
of the game's own T-states (`port/scripts/fit-cost.js`, whose header
holds the commands that made `port/cost.json`). On a moment with a sensor
in view the page ran ahead, because the interrupt draws the sensors'
beams and that work is not the main program's; the interrupt got counts
of its own work (sensors and beams) and a fit of its own.

The first fit priced every routine together by non-negative least
squares, and held within 6 % on random play. The page's pace test, which
holds a round of keys rather than pressing them at random, found a moment
where the page ran 13 % fast: held, a look up fills the view with faces,
and the fit had priced the face sort at nothing. `own-cycles.js` hooks
the game at every routine the port names and measures each one's own
T-states. The sort is a bubble sort, 473,000 T-states a call in that view
and 14,000 in an ordinary one, and the span filler, which nearly every
view fills alike, had its cost put on the drawing routines it moves with.
The port got counters for the work inside the heaviest routines (the
sort's comparisons and swaps, the rotation's multiply steps, the edges'
rows by their slope), and `price-routines.js` prices those routines, and
nine whose cost a call is steady, from the measurements; the rest is
fitted around them. Pricing every routine at its mean a call was tried
and was worse, off by 17 % on one moment: a routine with a loop of its
own (the faces it draws, the steps it takes) has no single price.

On 2,399 passes it was not fitted on, the median error of a whole pass
is −0.1 %, and seven in eight are within 5 %. Over 60 passes from each
of 153 moments, with random keys and with the held round, 296 of 306 runs
are within 5 %; the slowest are in Mitral, up to 9 % slow, where no
pricing tried brought them under 6 %. `port/test/t-page.js` plays the
built page against the game on 16 saved moments and checks the pace is
within 5 %: the widest is 4.4 %.

**A freeze in Mitral.** The same pace test hung on a moment from which
its held keys walked off the edge of the moon into Mitral. A sensor there
hits every five frames, and the interrupt plays the hit's sound, longer
than a frame, inside its handler. The page's clock ran an interrupt for
every frame start it had passed, so each hit was followed by interrupts
run back to back, each of which could hit again. The Spectrum loses a
frame start that passes while the handler runs with the interrupts off;
the page now does the same, stops with a message rather than freezing if
an interrupt ever runs 100,000 times in one stretch, and `test_play.js`
gives a sensor a hit at every interrupt.

**The sample.** 75 of the listing's 262 comments, drawn with seed
20261102, went cold to a second session as checker before any was
changed. It found 14 wrong in a detail (a field of a sensor's record, where a divide's rounding happens, how
many cycles a sound effect plays); each was checked against the code and
corrected. That is over the mark, so `TODO.md` recommends an audit.

**The discoveries.** None of them came from the documentation. Each
area's object scripts were decoded into words and sorted by what they
pay; the ones that add a large score or show and hide objects in other
areas led to Trachyte's million, the number on Obsidian's wall and the
four switches that open the way to Trachyte. A walk of the graph of exits
found Mitral, which has none. Trachyte's shots were found by a search over
the port's own `run_scripts`, which reached 21 states and found that four
shots is the shortest. Each picture on the Discoveries tab is the port
drawing the view after those scripts have run.

**Claims caught before they reached a page.** "The way back from Mitral
is through its own doors" was false: Mitral has no exit. The probe lands
at Mitral's entrance 7, not 6. "Only the jet can fly
that high" became the probe's own height limit of 4 cells. A claim about
when sensors fire, and one about an artefact of the painter's sort, were
cut because neither could be shown with the port.

**Pages.** `port/scripts/build-pages.js` builds How it works, Maps and
Discoveries from templates, with the port and a data pack in which the
code's bytes are blanked. Two things that look like bugs and are not: a
full-page screenshot in Playwright left the first section blank, which is
`content-visibility` in the screenshot only; and a hook on `io.out` did
nothing, because the port keeps a copy of the `io` it is given, so a page
hooks `P.io.out`.

## 3 November 2026: Fast CPU

Aaron asked for Fast CPU on the Play tab, and for a reading of whether
the Fast CPU guide (`kit/skills/core/70-minisite/fast-cpu.md`) fits a
Spectrum game and still reads clearly after its rewrite.

**What was built.** Plug-in points in the port (`port/src/core.js` lists
them): a step's share for the walk and the jet's rise and fall, a turn's
share with the view built at a fractional angle from the game's own sine
table, the crosshair's pixels by the pass's time, the keys read, a
command taken or passed over, and the script of an object walked into
run once a step. The page's machine (`port/page/runtime.js`) runs the
main loop's own work free on Fast CPU's ticks, 60 a second in T-states,
with the waits, the sounds and the interrupt in the Spectrum's time, and
everything outside play at the Spectrum's speed. The table is
`port/page/fast-table.js`; `test_fast.js` holds the page.

**What the tests caught.** Switched on while the main loop waited for a
key, the first step went through whole; the runtime now takes the loop's
own work from the last checkpoint passed. The keys-read plug-in point
ran before the check for the clock's minute, so a held switch could act
again after the minute's pass; it now runs after it. The laser's sound
holds the loop 12 ticks, longer than K at every Speed, so a repeat
counted in ticks fired every loop and slowed a walk with the laser held
to 96 ticks a step against the Spectrum's 51; `site/lib/fast-cpu.js` now
counts repeats and once-a-step jobs in loops. Entrance numbers found by
searching an area's objects were not entrances (their angles read 127);
the tests jump only to the places the game's own scripts name.

**Measured for the page.** The quickest Spectrum pass in play, 7.21
frames, set 1× at K 8. Walls: 186 of 201 three-step walks ended where the
Spectrum's did, 4 more than 64 units away, none at another height. The
crosshair went 60 pixels in 0.609 s against the Spectrum's 0.633 s. The
laser held fired every 0.317 s at 1× against 0.334 s.

**Found in play, fixed the same day.** Aaron found that with Fast CPU
on, FIRE did not seem to shoot and I often closed the information screen
at once. The laser did fire: the game draws its four lines, plays its
sound for 0.189 s with the processor and rubs the lines out in one
stretch, and the page showed memory as it stood after the stretch, so
the lines never reached the screen. The runtime's `fastFrame` now shows
the frame the beam took at real time while the clock is more than a frame
ahead of it; the lines show for 10 refreshes (0.167 s). A key that came up
within its least hold of three frames was let go only between loops, and
the information screen runs none, so a tap of I stayed down until the
screen's own wait of 25 frames ended and then closed it (after 0.7 s in
Chromium). The page now lets keys go after each refresh too.
`test_fast.js` gained the beam part, and `port/test/fast-browser.js`
presses the keys in Chromium; it failed on the old page and passes on
the new.

## Follow-up: the media ledger (10 November 2026)

Driller is the first Spectrum game through the kit's media ledger,
`media.json`, which lists everything on the tape and says what each item
is. The Spectrum had no reader for it, so this follow-up wrote one,
`kit/spectrum/media.py`, and tried it on the run's own tape (the same
SHA-256 as `orientation.md`, from archive.org's TOSEC set).

- The tape holds five items: the BASIC program `DRILLER`, the code file
  `load`, and blocks 6, 7 and 8, which have no header. The scan found
  block 7 whole in the listing at `$6B12` and block 8 at `$4000`, the
  addresses `orientation.md` gives.
- `DRILLER`, `load` and block 6 are answered as the loader. Block 6 was
  drawn as a screen to check it: it is the loading picture, reading
  DRILLER introducing FREESCAPE.
- Listing the BASIC to its end showed what lines 40 to 80 are. They are
  never reached, and they are the lines that saved the tape's first two
  files: `SAVE "DRILLER" LINE 10` and `SAVE "load" CODE 32768,448` match
  the two headers. Line 80 then loads `mast0`, which the tape does not
  have.
- Nothing is open. The disc version stays outside the ledger, as it
  stays outside the listing: only the tape was examined.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
