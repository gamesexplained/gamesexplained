# Qix — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The loader (10 October 2026)

The image is a North East Crackers crack. Its directory looks like six
files, but every entry but the intro points at one 426-byte stub; the real
files start at the track and sector kept in each entry's side-sector field.
On PAL the intro's loader jammed the CPU at `$0154` (after a long SPACE
press) or waited for ever at `$0181`. Turning on the drive's own processor
(`Drive8TrueEmulation=1`, `TrapDevice8=0` in vicerc) did not help. Switching
the machine to NTSC did: the loader's two-bit transfer is timed for NTSC.
Decoding the files' stream format statically failed (the first bytes feed
self-modifying code), so the loads were mapped instead by logging each
segment's address at the loader's segment start (`$02B1`), which also
showed when the game loads `ALIEN`, `SCENE` and `TAITO` later.

## Choosing the image

The hand-over (`entry.vsf`, at `$8000`) lacks the music player, which the
start-up copies from `$4000` to `$E000`; play overwrites `$C000`-`$FFFF`
and `$6000`-`$7FFF`. A snapshot on the title, eight seconds after the
hand-over, holds everything at once, and was analysed and listed.

## The code map

The first code map, recorded through a boot, play, two- and one-player
games and the attract demonstration, held 307 addresses of the KERNAL's
LOAD and serial code: the game banks the KERNAL in for its loads, and the
memmap marks by address. A second map of the title music alone, and a
trace of the music player through its three 21-entry dispatch tables,
separated the player's code from the KERNAL's; the KERNAL addresses were
dropped from `codemap.json` (the raw dumps stay in `work/`).

## Annotation

One agent annotated all of it. The tracer twice ran from inline text into
`$4000` (the print routine's arguments decode as JSRs); typing the
arguments as bytes after every trace fixed it, and the arguments must be
typed again after any later trace. Several first readings were wrong and
were corrected before the checker saw them: the Sparx's diagonal movers
are the Spritz roamers; `$A4A9` animates sprites rather than moving the
marker; the level hints show on levels 2 and 4, not from level 9; the
flag `$23` marks a fast line, not a slow one; and the split doubling is a
bug. About 300 data and operand symbols were described by a script from
their cross-references, to finish the ledger; those comments are thin.

## Verify

Live tests: the music's frame skip, the pause, slow and fast draw speeds,
the lives and requirement at the start, and a level end with the
requirement poked to 1 %. The scoring port and the music player were
checked against the game's code in `kit/c64/cpu6502.js`. A second agent
checked 60 sampled comments: 6 of 45 hand-written ones were wrong, all
fixed (see `facts.md`).

## Interruption

The worker restarted part way through verify and the contributor's usage
limit paused the run; the files, snapshots and the exported symbols
survived, and work continued from `symbols.json` with the listing rebuilt
from the snapshot.

## The Qix's movement (10 October 2026, after Silver)

The contributor asked for a deep dive on how the Qix moves and a viewer
for it. Reading qix_step and the routines around it line by line found
six of their listing comments wrong: the fallback takes the oldest trail
line, not the newest; the line-length test has a maximum and no minimum;
erase_segment clears pixels rather than XORing them; a bounce's
new_turn_time writes `$0273`, which nothing reads, so it does not restart
the countdown as the comments said; the timer's turn reverses each speed
rather than re-randomising it; and qix_reset's speeds are overwritten
before use. The facts' summary of the Qix had the length and the pull
wrong too: the pull is added only at a bounce.

Each reading was then tested in VICE from `play-round1.vsf`. Poking `$6F`
did not hold, because level_params runs again at every round start after
a lost life; poking level 1's entries in the level table did. A colour-3
wall poked into the `$E000` plane kept the Qix on its side, but a convex
box gave no fallbacks, which need a concave field: a peninsula gave five,
each onto the line of eight steps before. A colour-1 pixel planted under
trail lines of different ages showed the erase kills (five of six). The
port, `work/page/qixmove.js`, was compared step by step with three
recordings that captured every random number qix_step drew (stopping on
the generator's return at `$A5F2`): 1,000 steps, all equal, on the first
attempt for the first 300. The disassembler project was not updated:
`symbols.json` was edited directly (`work/editsym.py`) and the listing
rebuilt from the snapshot, as for the checker's fixes.

Asked to continue, the run added Qix 2. Reading qix2_check_line beside
Qix 1's found one line that differs: at `$982F` it loads Qix 1's y2.
The two-Qix recording at first timed out on its first step and then
showed qix2_step never running: `$BB`, like `$6F`, comes back from the
level table at every round start, so level 1's entry at `$1210` had to
be poked as well. A second attempt recorded 400 steps; the port with the
slip matched all of them, and without it drifted at step 288.

## 4 November 2026: the Graphics tab

A later run, retrofitting older minisites with a Graphics tab, added
`graphics.html`. Its cards run the game's own sprite_anim on the kit's
6502 over the listing, in a round's colours picked from the game's
table, and its burst runs marker_burst and round_intro, timed by the
cycles their delay loops take. How it works keeps its table of enemies
and links to the tab.

`test_graphics.js` runs the attract demo on the kit's machine and checks
the tab against it. Two things it found that the run had wrong: the
burst from the marker's starting place takes 105 moves, not the 92 of a
trial from another place, so the captions' times became 1 and 1.1
seconds; and the real flight is about a tenth slower than the routines
alone, not a few per cent, since the interrupt takes its share as well
as the video chip. A first try also counted shape `$2C`'s padding byte
and found it not empty; the 63 bytes of the shape are.

## 20 November 2026: Overview, Controls, Music and Discoveries tabs

The contributor asked for the page to match the newer games: an Overview
before How it works, a Controls tab and a Music tab. The single page was
split, as Spy vs Spy and Gauntlet were split: How it works moved to
`mechanics.html`, with game.json redirects for each old section link. Its
secrets and bugs, and the loading section, went to a new Discoveries tab,
the controls section became a Controls tab, and the music section a Music
tab. `index.html` is the new Overview. The page's scripts were cut apart
by a script in the scratchpad, so each page carries only the data and
code its own widgets use.

The Overview's research found two contemporary reviews in the Internet
Archive's scans: Info 28 (Mark R. Brown, unimpressed by the speed) and
Computer Gaming World 64 (Russell Sipe, on strategy). MobyGames,
Lemon64, C64-Wiki and StrategyWiki refused or lacked the page; Lemon64's
score for the Info review comes from search results. One retro site
credits the C64 version to Threshold Research, against the loading
screen's Alien Technology Group; the page gives both.

The Controls tab runs read_stick on the kit's 6502, and its test found
that every port read in the program is the same exclusive OR of both
ports. The exclusive OR makes two sticks held the same way cancel. While
checking the drawing rules, the run found that the points follow the
fire button only at a line's last step (draw_advance at `$99BF`, the
check at `$9994`), so a line drawn fast and finished slow should score
double. A try on the kit's machine model went wrong (the marker left the
edge while walking it and died), and VICE was not installed in this
container, so the claim stays a lead in facts.md and TODO.md.

The Music tab gained the sound effects: the effect player at `$B800`
runs on the kit's 6502 from 1,080 bytes of the listing. Its reset clears
the SID's volume, which play sets once at its start, so the page's
driver writes `$4F` after it. Effect 2 is never asked for: every caller
of play_sfx loads its number directly, and no effect's script starts
another, which was checked by watching sfx_load. The Qix's hum switches
between effects 3 and 4 with the length of the turn timer, so a change
of hum means a long straight run.


## 21 December 2026: the Overview rebuilt to the Overview rules

The Overview was rebuilt to `kit/skills/core/70-minisite/overview.md`. The old page had three sections and a list of sources, leaned on Wikipedia for the arcade history, and gave Info's score from Lemon64 because the text layer had lost it. `scan_find.py` searched Compute!, Compute!'s Gazette, Commodore Magazine, RUN, Info, Computer Gaming World and VG&CE for 1989 and found four reviews the old page lacked: Compute! 113 (Neil Randall), Compute!'s Gazette 78 (Joe Poggiali), RUN 72 (Bob Guerra) and VG&CE December 1989 (Michael Holda). Every score, price and quotation was read off the page images: Info's three stars are on the scan.

Four remarks in those reviews led into the code, and they became the table where history meets the code: the reload after every game (Randall), the split bonus said to double and then triple (Poggiali; the code doubles each time and only the low byte), five high scores saved to disk (Poggiali; the C64 program keeps one in memory and never saves), and the Stanford spiral (Sipe; every bounce adds the level's pull towards the marker). VG&CE names Alien Technology Group as the converter, and the Game Developer Research Institute's record of Threshold Research, the Pfeiffers' company, dissolved in 1983, explains MobyGames' other credit. Removed: the Japanese earnings and Keith Egging's words to Electronic Games, which only Wikipedia gave, Lemon64's score, and the over-long quotations from Info and Computer Gaming World.

## 23 December 2026: ground work for the Play tab

The contributor asked for a Play tab and supplied the disk again. No emulator
was used. The crack's stream format, which the first run had given up on
decoding, came out by trying both readings of a segment's count: it counts the
stream's bytes, not the bytes they unpack to, and that gave SCENE the 37
segments logged live. A first comparison with the listing differed in 1,431
bytes, all from one mistake: `$D7 $01` is the byte `$D7` on its own, not a run
with a value after it. Decoded right, 24 bytes differ, all variables.

`port/test/lib.js` starts the game on the kit's machine from the listing. Reading
random_range for it showed that its comment was wrong: the noise and CIA 2's timer
are read and thrown away. The comment and `facts.md` are corrected; it is the
first wrong comment the port has found, for the `play` row's count.

## 23 December 2026: the Play tab

The whole game was ported to JavaScript, a routine at a time (`port/src`), and
run in lockstep with the game's own code from `$8000`. The page paces it by the
cycles each routine costs the game (`port/scripts/time-routines.js`).

What took time:

- The noise the tests hand both sides was too regular at first, and
  shuffle_tunes looped for minutes looking for a tune it had not used.
- The tune at the end of a level writes `$1881` from its interrupt while the
  main program writes it too. Three more checkpoints and one function for the
  write (`P.store`) settled which came last.
- The page ran 44 frames ahead on the way from the title to a game. The title's
  interrupt comes on raster line 251, the line the sound's fade waits for, and
  on the C64 the interrupt sometimes takes the line away from the loop, which
  then waits a whole frame. The page now loses two frames in seven there.
- Two demonstrations could not be compared for long, because each side shuffled
  its tunes by its own chance. With the same numbers on both, the pictures
  matched but for the step a sprite's flicker is on.
- Taking the edge away from under a line, to reach chased_down, sent the game
  itself into an endless search. That routine is checked alone instead
  (`port/test/routines.js`, finish_line).

The pace corrected `facts.md`, which had 23 passes in 100 frames from the
emulator: the game's loop makes 50 on the kit's machine, with PAL's frame and
with NTSC's. How the 23 was counted is not known.

The disk's stream format, read for the ground work, also opened the three files
nobody had looked into. They are the original's loading screens.

Nobody but the agent that wrote them has read the Play tab's copy and the new
Discoveries section.

## The pages against the newer guidance, 31 December 2026

The contributor asked for every page but the Overview and the Play tab to be
brought up to `70-minisite` as it stood that day (kit 0.0.426). The model was
claude-opus-5-6. How it works, Discoveries and Controls were written again;
Graphics and Music kept their viewers and players and gained sections. The
demonstrations run the Play tab's port on a small stage of their own
(`port/page/stage.js`).

Reading the old copy against the port found six claims that were wrong, all
written before there was a port to try them on:

- A line was said to count as fast or slow by the fire button at its last step.
  One step with fire up is enough to make it fast. `TODO.md` had the check open.
- The Sparx were said to take the branch nearer the Qix at a junction. Nearly
  always one of a pair turns left and the other right.
- The Qix was said to move 14 times a second, and to start each life in the
  middle. It moves 25 or 30 times, and goes on from where it was.
- The level table let the second pair of Sparx in after some runs of the bar.
  That pair is always there, and the count is for when it may chase.
- The trail was said to kill "up to eight steps late" when you draw across it.
  Drawing across it kills at once. Late kills do happen, and counting them in
  three million frames of play showed where: straight after a death, by lines
  that are listed and no longer drawn.
- The Fuse's burnt line was said to kill. It is painted on the screen alone.

Looking for the first of these led to three findings no note had: the pattern
that names the tune, the lives kept back, and the Fuse that never goes out from
level 11. Five comments in the listing were corrected to match.

A Levels tab was left out: every level is the same empty field, and what changes
is a row of settings, which How it works shows as a table with the level played
beside it.

### The reader's review

One agent on claude-opus-5-6, which had written none of the pages, read the five
tabs at a desktop's width and as a phone, and tried the claims it doubted. It
found fifteen things and all were settled. Six were wrong: the level scene said
every enemy was out while the Spritz were still waiting, two Qix were not said to
move at half speed each, 1,000 points were called more than a typical claim, the
marker was said to die with the Qix "on the other side of the field", the alarm
had the wrong name on its button, and the Fuse was given four shapes. The scene
of the Spritz never showed one walled in, nor said what that is worth: it now
plays a capture and a line after it. The rest were a table's hidden columns on a
phone, an icon, a caption that came back too soon and five sentences. It found no
finding missing but the Qix's turns and the Spritz's wait, which the pages now
give.
