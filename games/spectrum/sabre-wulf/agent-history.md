# Sabre Wulf — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026, claude-opus-5-5, one session, Platinum asked for

**Start.** The contributor's standing answers to `kit/START.md`: tier Platinum, web lookup yes,
the image from archive.org (TOSEC), open the pull request and file the asks, commit under their
noreply address, branch `game/spectrum/sabre-wulf`, installs yes. ZEsarUX 13.0 and SkoolKit 10.2
went under `tools/` as `kit/spectrum/INSTALL.md` says. ZEsarUX needed `libsdl1.2debian` from apt,
which is outside the repository; it was installed with the contributor's standing yes and is
the one thing the run left outside `tools/`.

**Orient and media.** The TOSEC tape is a BASIC program holding Speedlock 1, then three turbo
blocks: the loader's own, the loading picture and the game, stored complemented. The hand-over
came from ZEsarUX loading the tape at real speed with a breakpoint at `$6000` (about 55 seconds of emulated time; `work/scripts/handover.py`).
Two things the loader leaves are load-bearing: a `JP (HL)` at `$5CB0`, through which the main loop
reaches each slot's handler, and $7D in FRAMES's middle byte, which `$995A` checks before the game
starts. Any copy of the machine built from the listing's bytes needs both, or it returns to the
ROM. The JS pages met this twice (the port's `test/lib.js` and later `port/page/draw.js`).

**Sweep, coverage and verify.** One agent, no fan-out. A control file grew from the sweep's tables
(the handler table at `$9B3E`, the sprite table at `$BF84`, the plan table at `$6066`) and twelve
ZEsarUX sessions gave the code map (`codemap.json`): 6,884 of the 7,511 bytes of code ran. The rest
was traced. 555 described blocks, 100 % of 35,937 bytes. The checker sample (65 comments, seed
1212, a cold session of the same model) found 16 wrong in a detail, all in the written stratum:
the 41 jungle-graphic comments shared one wrong layout, and a chaser that comes level with Sabre
Man takes his y as its y speed, which the comment had missed. That one became a Discoveries bug.
The rate is over the kit's mark, so `TODO.md` recommends an audit. The pause keys were wrong in
the listing and the notes at first (it reads two half-rows at once) and were fixed the same hour.

**The port.** Every routine written again in `port/src/` on the game's own memory, each handler
held alone to the game's code on random states (`port/test/slots.js`), then the whole program in
the kit's lockstep from the hand-over through the menu, play, game over and a new game, on every
control option (`port/test/lockstep.js`, `coverage.js`). The lockstep found the port's mistakes;
none of them was a wrong comment in the listing, so the `play` row in `accuracy` corrects 0.
Four duplicate labels were renamed. The game has no fixed frame: its main loop runs flat out and
only Sabre Man waits for FRAMES, so the Play tab paces the port by costs fitted on the game's own
T-states (`port/scripts/fit-cost.js`, `cost.json`), and `test_play.js` holds the published page
beside the game in the lockstep.

**The Spectrum 128 question.** The tape will not load in 128 mode. Run on the kit's machine as a 128
from the hand-over, the game's keyboard writes to port `$FD` reach the paging port, the menu text garbles,
and the first pause check shows the 128's second screen, black. Recorded in `facts.md`, kept off the pages.

**Evidence from ordinary play.** The kit wants a `Bug:` shown in a state ordinary play reaches.
`work/scripts/bugs-probe.js` and `secrets-probe.js` hook addresses in the lockstep's `boot`
scenario (menu, seeded random player, new games after each game over, no pokes). One trap here:
a hook on the machine fired twice for one arrival, the second time with registers that did not
fit. The lockstep's `lookahead()` copies the machine, hooks included, and runs the copy ahead to
the next stop, so a counting hook also counts the copy's run. The probes now count each frame
once and check the registers; the counts in `facts.md` are after that fix. Filed as a kit ask.

**Pages and the wrong turns in the copy.** How it works, Discoveries, Map and Graphics are built
from `port/how`, `port/disc`, `port/maps`, `port/gfx` by `port/scripts/build-pages.js`; every widget
runs the port's own routines. Statements that were wrong in the first drafts, all caught before
the pull request:
- the death noise "about three frames", measured on stand-in ROM bytes; with the real 48K ROM it
  is 0.37 to 1.78 frames;
- "eight rooms appear in two of the amulet's sets": seven, 23 distinct rooms;
- a chaser "jumps up to 7 pixels": 3 to 7 down or 7 to 8 up;
- the immortals "move towards Sabre Man": the rhinos, the wolf and a charging hippo walk; the
  natives and a sleeping hippo jump rows (`$A630`);
- missing amulet pieces "in grey": the first colour set is red, and `$96B2` picks the second;
- the hippo "jumps on its first turn": it starts awake (type $A0) and only roams asleep.

**Reader review (`75-review`).** A separate agent on claude-opus-5-5, briefed with `reader.md`,
read the built site (report in `work/reports/reader-review.md`). It found six statements wrong
or unclear (five lives, death length, the pass counter undefined, timing, treasure spots, the ROM
motive), testing method left in the Discoveries prose, weak demos (the fire, the orchid, the
sprite strip, the frame's differing pixels, the Graphics tab's one-family selector, the loading
picture, the map on a phone) and six leads missing from the list. All fixed, except the optional
128 note, left off because the tape cannot load on a 128. New: a Discoveries section on the
natives' jumps, the Graphics cast grouped by part in play with each facing animated on its own,
the loading caption explaining the black-on-black load, and a Map paragraph on the game-over
share. The leads list (`work/minisite-plan.md`) records each outcome.

**Checks.** `site-browser.js` drives all four tabs in Chromium (every widget, the sound, the
animation, the loading picture, a 375-pixel phone). `copy_lint.py` found nothing after the edit.

## 29 December 2026: the Sound tab

The music and sound effect sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
`port/scripts/build-pages.js` builds the page from `port/sound/`. Edits
made to the published pages since the run had never reached the files in
`port/` they are built from, so those were first brought up to date from
the pages.
