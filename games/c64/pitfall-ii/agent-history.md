# Pitfall II — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 3 December 2026, claude-opus-5-5, for chunkypixel

**Setup.** A Claude cloud container on Ubuntu 24.04.5. vice-mcp v4.0.0
needed five runtime libraries (and libpcap's three) unpacked into
`tools/vice-libs`; `apt-get download` found them only after an
`apt-get update`. regenerator2000 0.9.20 compiled with the proxy's
certificate. `check-emulator` passed 57 of 57.

**The loader.** The G64 autostarted through its protection in about 60
seconds with VICE's defaults. The first stop chosen, the entry of the
`ACTIVISION` file at $86B2, was a second loader stage that talks to the
drive; it returns into $8009, the start of a 16 KB cartridge image with
its own CBM80 header, which became the hand-over (`entry.vsf`). The
program never writes its own bytes, so the listing is built from the
hand-over. RAM at $0400-$3FFF held bytes the loader left; a read straight
after a hard reset showed VICE's fill pattern there, so they were
excluded as not the game's.

**Starting a game.** Fire on the joystick did nothing on the attract
screen: the game reads the keyboard backwards and wants F1, found by
reading the input routine at $8521. The joystick is port 1.

**Annotation.** A code map from four minutes of random play seeded the
disassembler; Harry's 30 state handlers, reached only through `jmp
($00A2)`, were seeded from the tables at $A401 and $A41F. Their names
came from a frame-by-frame trace of `harry_state` under scripted input
(`work/trace.py`) as much as from reading them. The data was identified
by rendering it: the 46 templates and the authored rows into the cavern's
map (`work/map-full.png`), the 51 packed sprite records into 102 shapes,
the tunes by parsing their streams. Coverage reached 100 % with the
runtime buffers and the loader's leftovers excluded.

**The sample.** The checker was started on claude-fable-5-2, which failed
at its first call for lack of usage credit, then on claude-opus-5-5.
It found 13 of 65 comments wrong in a detail. The two that mattered most:
the two floor tables (one lists ledges, the other holes, and flag bit 7
means "the band has a floor", which six comments had as "a shaft"), and
the map's picture table being three rows ahead of its floor and contents
tables, which the first comments missed. Both are in the run's lesson
file. All 13 were corrected with their siblings.

**Live tests.** The ending, a creature's touch, pause, RESTORE, idle
silence and the 87-minute screen blank were each run in the emulator
(`facts.md`, "Live tests"); the blank took 262,000 frames under warp,
about 20 minutes of wall clock.

**Pages.** The listing holds the cartridge as handed over, without the
row strips and sprite slots the game builds at start, so every page runs
the game's own start-up code ($80AC-$822D) on the kit's 6502 to make
them. The music and sound-effect players run the game's own driver; the
rebuilt frame matched the emulator in all but one pixel.

**Reader review.** One reader on claude-opus-5-5 read the built pages
(`work/reports/reader-review.md`). Fixed: the credit sprites were drawn
left and right swapped; the score example quoted 191 frames for 1,372
points, which is 196 (the slip was in `facts.md` too); the band picker's
wall flags read as drawn walls, now "Harry cannot leave by that edge",
which is what the code tests; the rat's capture rule, its throw without a
push and the fact that every balloon is a bat now have their own
paragraph; the frame's band lines are labelled; the unused templates are
labelled; test reports moved off the pages into `facts.md`; a Discoveries
section on the straight fall that does not drift (lead 17); the states
table no longer pairs 24 with 25, and wraps on a phone. Answered without
a change: the Map's counts and the band picker show no sprites because
the map above draws each band's creature and item; the Discoveries on
the ending, the waterfall and the rat have no picture of their own, the
first two being on How it works and Graphics.

**Tabs reorganised at the steward's request.** Following Uridium's
layout, the pages now open on an Overview (`index.html`): the game,
moved from How it works, then the release and the reception, researched
on the web with sources under each section (Wikipedia, David Crane's
interview at The Atari Compendium, C64-Wiki, Lemon64, Home Computing
Weekly 90, Zzap!64 26). How it works moved to `how-it-works.html`, with
section ids for linking. Music and Sound effects moved to a Sound tab
(`sound.html`, after Graphics); `test_music.js` reads the driver from
there. How it works' Controls section was folded into a Controls tab
(`controls.html`, after Discoveries), which adds what each state does
with the stick, the fire release, the keys and the idle counters, read
from `read_stick` and the state handlers. Zzap!64's 1987 review says a
score of zero kills Harry and restarts the mission; the Overview notes
that the code has no such rule.

**Overview brought up to the new Overview rules (kit 0.0.405).** The
Overview now runs: the game, a table of what was said beside what the
code does (four rows), the makers, and the reception with a table of
marks. Every score and quotation was read off the scanned pages on the
Internet Archive: Home Computing Weekly 90 (page 22), Commodore User 15
(page 71) and Zzap!64 26 (page 35). Two figures the earlier page took
from Lemon64, Computer and Video Games' 9 out of 10 and Your 64's 3 out
of 5, were not found in the scans searched (C+VG 38 to 42, Your 64 4 to
10) and are left off; Commodore User's "4 out of 5" was four separate
marks with no overall, and is corrected. Facts that rested on Wikipedia
alone (the 2600's chart place and sales, its price, the CES showing) are
off the page. The old `#release` link redirects to `#people`.

**The score widget shows the float.** Under the newer rule that a widget
shows the thing it is about, How it works' score section swapped its
distance slider for the first screen, rebuilt from the recorded frame:
a click hits Harry there, and the page moves him back to the cross as
`st_hit` does, with the score counting down in the game's own digits
(`draw_score`). Reading `st_hit` for it showed that the float moves
`harry_x` a step of two screen pixels a frame, which `facts.md` and the
section's text now say.

The retrospective for the Overview pass added `kit/scripts/scan_find.py`,
which does what this pass and Wizball's did by hand: it searches a scan's
`_djvu.xml` and names the leaf holding a review. The two Lemon64 scores
that the scans did not show are listed in `TODO.md` for a later search.

## 23 December 2026: the Play tab

A new branch from `main` after the Overview pass merged, to make the
Play tab and take the game to Platinum. The port is in `port/`, laid out
as `games/c64/potty-pigeon`'s: one file of routines a group (`src/`), the
page's machine (`page/runtime.js`), the scripts that time the game and
fit the pacing, and the tests (`test/`).

Nothing outside the cartridge image is read before the game writes it,
which a run from `work/entry.vsf` with the rest of memory zeroed showed;
so the tests start the kit's C64 from `listing.json` alone, cycle for
cycle the same as from the snapshot, and the page carries the image with
its instructions zeroed.

The routines were written from the listing and tested one by one beside
the game's own (`test/units.js`), on moments of play shaken at random. All
34 agreed at the first run but `move_creatures`: when the rat pushes Harry
off the screen, `go_right` leaves X at the new column, and the game's loop
goes on from there. The port now does the same, and two comments were
corrected (`$999A`, `$99DF`, and `copy_block`'s bytes 1 to 240 at `$9545`).

In the lockstep the first divergence came from giving the keys at frame
starts (`onFrame`): the port runs a stretch before the game does, so F1
pressed in the middle of a stretch reached only the game. Given at pass
starts (`onPass`), where the main loop reads them, 600 passes ran
identical from the cold start. The only other difference was one bit of
`$D010` after F1: the new game's set-up runs two frames, the interrupts of
that stretch are replayed at the port's next yield, after `main_body` had
read the register. A checkpoint before the read (`$8663`) fixed it.
Sessions aimed at the ladders, the river, the balloons' shaft, the rat and
a won game, and one that puts a standing Harry into states random play
seldom reaches, brought the sessions to all of Harry's states.

The pacing was fitted with Potty Pigeon's scripts, adapted. They leave out
any stretch that polls, and here every pass polls twice (the raster wait
and the wait for the bands), so the first fit priced almost nothing until
each polling loop had a checkpoint on both sides. Counting Harry's states
and the creature types per call brought each stretch within about 360
cycles of the game's on 98 % of the stretches.

The page was checked in Chromium (the first screen, F1, Harry walking and
jumping, no console errors), and `test_play.js` holds the published page
beside the game on the kit's C64 and runs its own port in the lockstep.

## 31 December 2026: the tabs beside Play

chunkypixel asked for every tab but Overview and Play to be brought up to
`70-minisite`'s guidance on demonstrations. The pages had drawn stills, one
slider's worth of widgets and tables. They now run the Play tab's port from
a place in the cavern (`port/page/stage.js`, after `games/c64/gauntlet`'s),
so every rule shown is the game's.

The cavern drawn from above came first and was held to the game's screen,
which found the Map tab's trunks in the wrong colours. The leads in `TODO.md`
were then tried on the stage. The rat's throw without a touch and the tall
jump became sections of Discoveries: a random search on the port found a
stick route from F1 to the rat's right side, and the balloon turned out to
pass just out of an ordinary jump's reach. The slip of `move_creatures`
after the throw stays a lead.

Playing the scenes corrected what the pages said: speeds given in pixels were
in `harry_x`'s steps of two; the celebration is as long as the opening tune,
960 frames and not 760; the score box shows 0 and does not go blank; a
straight fall can be moved seven times on its way down the last column, not
once or twice; and the 42 pictures are used by the 256 cells with the jungle's,
35 of them by the map's 232. Seven listing comments had the step of two as
one pixel and were corrected.

The reader review of `75-review` was made by the agent that wrote the pages,
since one agent is the default and the contributor did not ask for another.
