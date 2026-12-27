# Arkanoid — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 5 October 2026: run on claude-opus-5-5, kit 0.0.60

**Orient.** The upload is a G64 of Imagine's disk. VICE's defaults loaded
it through the custom fast loader with nothing changed; at warp the
hand-over came about 76 s after autostart. Polling the program counter
every 0.2 s while it loaded showed the loader living in the stack page
(`$0130`-`$01D8`); a disassembly of that page during the load showed the
exit, `JMP $9400`, and a stopping checkpoint there gave `entry.vsf`.
`c1541 -read` then showed the main file, `arkaniod`, is the whole of
`$0400`-`$FFF9` exactly as it sits at the hand-over, so no unpacking
happens after the load.

**The start-up hides its path.** `$9400` and `$095A` are written with
undocumented `NOP`s, so the disassembler's flow trace stopped at once.
The code after `JSR $B9C3` at `$095D` (`LAX $F004`, `JMP $F000`) looks
like the continuation and never runs: `$B9C3` leaves by `JMP $F000`.

**Running the game in the kit's simulator found the code.** The
simulator (`kit/c64/machine.js`) started at `$9400` stalled in `$5F42`,
which waits for CIA 1's serial port to finish shifting a byte, a part of
the chip the simulator does not model. A hook at `$5F5C` that writes the
value VICE leaves in `$BA65` and resumes at `$5F83` got it past. Then
five scripted sessions (attract mode, a joystick game with random input,
two-player keyboard, mouse, paddles) executed 5,816 instruction addresses,
765 of them outside what the flow trace had found. Seeding the
disassembler with every one raised the code from 13.6 KB to 15.3 KB.
The input menu stalled the first script: fire on port 2 brings the menu
up from the title, and only fire on port 1 (after J) starts the game.

**Network.** Every page fetch was refused by the session's proxy (C64-
Wiki, Wikipedia, the Internet Archive and its Wayback Machine,
c64online); web search summaries were the only outside source.

**Annotation, in two waves cut short.** Nine agents on disjoint ranges
used up the session's usage limit within about nine minutes; the
container restarted before the limit reset, and the disassembler was
rebuilt from the agents' logs with `r2000.py --replay`, which restored it
exactly. A second wave of five agents on larger ranges reached 97 % and
hit the limit again; after the reset the one unfinished agent was
resumed, and the run continued as a single agent. One agent corrected an
early claim of this run: the start-up does not decrypt `$BA0A`, it
scrambles a second protection check that is plain code in the file.

**Verify.** The round index `$093D` and the bricks-left count `$0455`,
set in round 1, take the game to any round at the next brick broken;
that gave the references for rounds 2, 3, 4, 10, 18 and 33. The lives
cheat and the extra-life threshold were tested with checkpoints and pokes.
A capsule's letter could not be read from the multicolour table and was
read from a zoomed screenshot instead (green, C).

**Minisite.** The page's sound driver, run in a small 6502 interpreter
from `listing.json`, stopped on the ending tune at `$2A27`: the byte there
is the opcode of a `BIT` skip trick that no agent had typed, so the
listing left it out. Four such gaps were typed and described, and every
tune then matched the simulator's recording write for write. The play
tick rate (two driver ticks a frame, one on the title) was measured live
with checkpoints before recording.

## Typed data no label reached (22 October 2026)

#455 made the ledger count typed data, and bytes under a line comment,
that no label reaches, and the listing then left out 84 bytes (#468):
the silver and gold brick table `metal_pos` runs from `$03AA` to
`$0453`, and its labels' spans stop at the memory-map edge at `$0400`. A
line comment at `$0400` describes slots 43 to 84. The original disk
from the C64 Preservation Project, the same image as the contributor's,
reached `$9400` with the listing's bytes except two in zero page (`$00`
and the jiffy clock at `$A2`), which were written back from the earlier
listing into `work/entry.vsf` before the rebuild; the unpatched snapshot
is `work/entry-raw.vsf`.


## Controls, more Graphics and the sound effects (20 November 2026)

Brought the tabs in line with the other C64 games: a Controls tab (the
menu, the four device readers, a widget comparing the joystick's step
with the paddle's halving, and the Neos mouse bug); the Graphics tab
now opens with every animation at the game's rates, all 104 play-screen
shapes and the intro's bank-1 sprites, with the loading picture after
them; the Music tab gained a player for the twelve sound effects, run on
the game's own driver, and `test_effects.js`. The listing could not be
rebuilt (no snapshot in `work/` in this container), so four listing
comments that the code contradicts are listed in `TODO.md` instead.
Reading the effect callers corrected an earlier guess: sprites 0 and 1
take the Vaus's X each frame and sit over it.

## The bricks (21 November 2026)

The contributor found nothing on the site about the bricks: their colours,
points or graphics. Added a Bricks and a Silver section to the Levels tab
and a Bricks section to the Graphics tab, all drawn from the listing.
Running `draw_wall`, `brick_hit` and `silver_shine` on the kit's 6502
showed that a silver brick counts a hit only when its shine ends, so hits
8 frames apart or closer never break it; that silver is worth 100 in
every round, because its colour RAM gives white's entry; and that gold's
face is the second shared colour, light blue. `test_bricks.js` holds the
table and the silver port to the game's routines. The emulator's MCP
server refused connections in this session, so nothing was tried live.

## The Overview rewritten from its sources (21 December 2026)

The contributor asked for the Overview to meet `kit/skills/core/70-minisite/overview.md`.
The earlier page rested on wikis and search summaries, because the review
sites would not open. This pass read the reviews off the scans on
archive.org instead: Commodore User 42 (page 17), Zzap!64 24 (pages 38
and 39), Zzap!64 59 (page 55) and Commodore Force 9 (page 15). The scans
settled Zzap!64's April 1987 score at 80 %, which the old page had left
out because two wikis disagreed. Two marks on the old page were not
confirmed and were dropped: 87 % in Computer and Video Games (issue 102's
only Arkanoid page is a tip for Arkanoid II), and 66 % in Commodore Force
7, whose text layer has no Arkanoid and whose first twelve pages, looked
at, show none (the rest of that issue was not read page by page). The September 1993 mark is too blurred on the scan to
read, so the page quotes the comment instead. Mark R. Jones's memoir LOAD
DIJ DIJ gave the people: Collier's room, Mark K. Jones's first project,
and Collier's assembler. Galway's interviews gave the drums, which
`drum_81` bears out: it writes a counter to the volume register with
delays from a table, and plays no recording.

## The How it works page renamed and six sentences reworded (21 December 2026)

`mechanics.html` is now `how-it-works.html`, the name the kit's template uses. `game.json` sends the old address to the new one, keeping any `#section` on the end, and the old `mechanics.html#quirks` redirect now starts from `how-it-works.html#quirks`. Every link inside the game, `facts.md` and `ending-browser.js` follow the new name.

Six sentences on the Discoveries, Graphics, Levels and Music tabs that `copy_lint.py` flagged for building a claim on "no" or "nothing" now state the same fact directly. None of the facts changed.

## The Play tab (24 December 2026)

The contributor asked for a Play tab and for the kit's requirements to be
looked into first. The game's own code booted from `listing.json` in the
kit's C64 and played round 1 within minutes, so no disk image or emulator
was needed. The port (`port/src`, eight groups) was written routine by
routine from the listing. It ran in step for 2,500 frames after two
fixes: `++M[a]` giving 256, and one operand read in place of its twin
(`$FC17` for `$F976`). Longer sessions then showed the laser firing on the
wrong edge of the button. Two more came from interrupts inside others:
the multiplexer's place in its list, and an enemy near the bottom of the
screen reading the sprite pointers as if they were bricks.

The port showed five comments wrong, now corrected: `fire_prev` and
`fire_laser` (a press for a release), `drum_play` (the drums play in the
ending too), `move_balls` (the time's floor also acts when it equals the
speed) and `ball_enemy_h` (which passes at the left wall; the Discoveries
entry was rewritten). In Chromium the menu, round 10 and Doh's round were
looked at by eye, wide and on a phone; the rest is held by `play-browser.js` and
`test_play.js`. Written by one agent; no separate reader reviewed the new
page.

CI then failed `play-browser.js` in two of its first four slowed runs, at the
right arrow and at the moving ball. The check pressed keys by the test
machine's clock, so on a slowed machine the ball, which launches itself, was
lost before the Vaus had been moved, and a Vaus that is blowing up answers no
control. The fault was the check's, not the page's. It now runs the page on
its own clock (`pageClock`), as the kit advises for anything that plays out
over time.

## The pages rebuilt round live demonstrations (26 December 2026)

The contributor asked for every tab but the Overview and Play to meet the
minisite skill's "Design the demonstrations". Written on claude-opus-5-6 by
one agent. The scenes run the Play tab's port on a small stage of its own
(`port/page/stage.js`), which plays the game's loop a frame at a time and
draws a close-up, so that the pages needed no second copy of any rule.

Playing the port for hours, with counters on suspected oddities, gave most of
the new Discoveries: the undone S capsule, the clock that a catch sets back,
and the enemies on the sprite pointers. It also showed that ordinary play
reaches the left-wall bug, which had rested on an enemy held in place. The
page's "all at once" extra lives had rested on a score set by hand, and no
simulated game gave two lives together, so that claim is gone.

Two mistakes on the Graphics tab came to light. The Vaus's halves were drawn
24 pixels apart instead of 8, which gave the laser Vaus a gap, and the four
"scattering pixels" said to be unused are the burst of a laser shot. The
protection section moved to `orientation.md`, since the skill gives a
protection no section. The sheets of all the sprite shapes went too, because
nearly every shape now plays in an animation; the unused ones have a section.

## The enemies that never came in (27 December 2026)

The contributor saw no enemies in the enemies scene on How it works. The
three slots for enemies share one timer, and each that is empty adds one to
it. The scene followed the third slot and cleared the other two. With all
three empty the timer goes up by three a frame, and from where the scene set
it, it always ran out on the first slot, which the scene then cleared. The
browser check had passed because the gate opened and shut, so the picture
changed. It now waits for each of the four kinds to come in and take aim.
The scene lets only the third slot run. That check then found a second fault:
the only gap in the wall's top row was one brick wide, and in five simulated
minutes no enemy got below it. The wall now has wider gaps, which bring an
enemy to its dive in 9 to 17 seconds.

The contributor also asked for the background's tiles in more detail. Drawing
them one by one showed that Doh's tile, which the Graphics tab had drawn as
four rows, is three, and that one of the four shaded copies is a drawing of
its own.
