# R-Type — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The run

One session of claude-opus-5-5, in a hosted cloud container with no
display, on 15 December 2026, to Platinum, with a tab comparing the C64
version's code. The tape is two sides: SpeedLock 4 on side 1, the
game's own turbo loader for the eight levels on side 2. The kit's 48K
machine (`kit/spectrum/machine.js`) played the whole tape, and
`scripts/route.js` reaches every level from it, so each level became a
part with its own snapshot.

The port came before most of the listing's comments: one JavaScript
function for each routine, checked alone against the game's routine,
then run in lockstep on every level. Two things in the game needed the
kit's lockstep to grow: each level's code loads over the last, so an
`LD A,R` address or a read hook counts only while that instruction is
there; and the random walk after a boss reads memory the game's stack
passes through, so the port reads it as the game did. The lockstep found
boss_killed clearing 512 bytes past the map in the port. The listing's
comments were then written from the port's, which is why the play step
corrected none.

## The sample

A second session of the same model, briefed cold, checked 65 comments
(seed 1215) and found 10 wrong in a detail. The commonest kind was a
count off by one or a timing described the wrong way (aliens moved on
odd passes, when they move every other pass and are drawn every pass).
Each was corrected wherever the listing said the same. One doubt was
measured and did not hold: the random walk after a boss stays in the ROM.

## The pages

The scroll race on the C64 version tab first timed the Spectrum with
Pape's figure of 4 or 5 frames a pass; the measured run from level 1's
start to the boss's stop took 3.78 frames a pass, so the race plays the
measured steps, frame for frame. The C64's figure comes from its code
(a pixel every second frame), not a measurement.

The lives counter's disguise (`facts.md`, Mechanics) turned up while the
cheats were being written: the obvious poke address, $7AA0, appears in
none of the three routines that change or test it.

## The reader review

See the section below, added when it ran.
