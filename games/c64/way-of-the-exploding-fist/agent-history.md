# Way of the Exploding Fist — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 2 October 2026, the Silver run

**Booting.** The G64 loaded under VICE's default true drive emulation
with no `vicerc`, but slowly: about four minutes of warp from a cold
boot to the Melbourne House menu on this container, then 16 seconds of
warp after pressing `1`. The hand-over was found by arming a stopping
store watch on `$FFFE/$FFFF` before the key press: it stopped inside
`$1943`, the vector set-up, and the backtrace led to `$1AED`, whose
return address on the stack (`$E146`) showed it had been entered through
BASIC's `SYS`. A checkpoint at `$1AED` then caught `work/entry.vsf`.

**A misleading first play snapshot.** The first snapshot was taken while
the computer, unopposed, was already winning the bout; a few seconds
later the game was back in the attract mode, and the snapshot saved after
that was attract mode, not play. The usable one was taken 1.2 seconds
after the fire press. The first snapshots also came from a boot after the
emulator's own test program, so the boot was repeated after a hard
reset.

**The web was closed.** Every page fetch (C64-Wiki, the Internet
Archive, Wikipedia) was refused by the session's proxy; the features
list rests on web search summaries and the game's own screens.

**Text was not a problem.** The panel prints plain ASCII codes through
the game's own font, so the strings were found by a plain search; only
`DEMO` is written with immediates.

**Fist II helped little.** A byte map against the annotated Fist II in
this repository placed only the mirror table, the music's note tables, a
few computer-opponent masks and some set-up code: the two games share a
programmer and a few tables, not an engine.

**Six agents.** The traced code ran from `$09A5` to `$3E7F` with two
indirect jumps (the music's order commands at `$0D31`, the computer's
plans at `$2774`); seeding their targets completed the trace. Six agents
took `$0400`-`$0FFF`, `$1000`-`$17FF`, `$1800`-`$1FFF`, `$2000`-`$27FF`,
`$2800`-`$2FFF` and `$3000`-`$3FFF`; the lead took everything above
`$4000` and zero page. Each reached 100 % of its range in 10 to 14
minutes. Their reports corrected the brief in three places: the NMI is
CIA 2 timer B, not A; the raster lines in the brief were where each
vector was written, one handler early; and `$2115`/`$2186`/`$228A` draw
the panel, they are not the fighters' work (`$2808` is). Agents 1 and 6
each found data in a neighbour's range (song order lists and instruments
at `$1007`-`$1158`, raster-handler code at `$2E4C` and `$2F59`), passed on
through the lead.

**The data above `$4000`.** A load watch found the backdrop unpacker
reading `$4000`-`$71FF`; re-implementing both unpackers in Python
reproduced the snapshot's backdrop byte for byte and drew all four
pictures. The fighters' cells at `$8000` and the tables at `$7200`-`$7FFF`
came from agent 6's reading of the sprite builder. The bull's sprites
turned up scattered through memory nobody looks at, past the build
buffers at `$C940`, under the I/O chips, and inside the unused codes of
the font at `$E000`, found by listing the cells of the bull's frames,
which the builder uses as pointers when `$5D` is `$40`.

**Two wrong turns, both caught.** A store watch on `$0200`-`$03FF` from
the hand-over saw nothing, although `$18F8` plainly copies 512 bytes
there; the copy runs from `$18E8`, which the hand-over snapshot stops
just before, so the watch should have fired, and why it did not was not
worked out. The code read settled it. Second, the speech period table
was first credited to the file `m.spchtbl` because the two begin alike;
matching every file against the snapshots showed it is `m.prerun`, byte
for byte.

**The clock.** Agent 4 wrote the bout clock as seconds on the
assumption that the exchange loop runs once a frame. Exec checkpoints
over 250 frames showed it does not (195 passes), and timing the clock
gave 50 to 66 frames a unit, so the comments now say units.

**Live tests** forced the bull round by poking the stage, the wins
needed and the halves, then landing one blow; the bull floored an idle
player, and a crouch followed by down-forward at 28 units felled it at
26. A blow with CIA 2's timer A running crashed the game, as agent 5's
reading of `$2CAE` predicted.

## 21 November 2026, the tabs brought into line

The game kept the tab set it was built with: one How it works page held
the screen, the fighters, the controls, the scoring and the opponent,
and Graphics held only the loading picture. Most C64 games on the site
had moved to Overview, Gameplay, Controls, Maps, Graphics, Music and
Discoveries, and `kit/style.md` asks each paragraph to serve its tab. So
the controls and the move cards went to a new Controls tab, the screen
and the fighters' poses and animations to Graphics (with a picker for
the step viewer, and `?move=` so a move card opens its animation
there), and what was left, scoring and the opponent, became Gameplay.
"The backdrops" became Backdrops, one word as `70-minisite` asks. The
old section links forward through `redirects`. No claim was changed.

## 22 November 2026, the contributor's tab order

At the contributor's request, Gameplay took back the name How it works
and sits after Overview, the build placing it ahead of Discoveries. The
Backdrops tab was folded into Graphics as its third and fourth sections,
before the loading picture, keeping the `backdrops` and `judge` ids, and
`levels.html` now forwards to `graphics.html#backdrops`. The step viewer
gained a picture of the whole fighter that Play animates, moved each
tick by the step's X and Y as `$3837` moves it, both in units of two
pixels; every animation was played in Chromium to check it stays inside
the picture.

## The Overview rebuilt from the sources themselves (22 December 2026)

The October run could read only search summaries, so the Overview's
credits and part of its reception rested on them. This pass, under
`kit/skills/core/70-minisite/overview.md`, read the pages themselves:
every score, price and quotation was read off the scanned page and each
link now opens that page; *Commodore User* 22 and *Computer and Video
Games* 46, both new, were found with `scan_find.py`. Barnett's own
account came from the tsumea interview and *Edge*'s retrospective
(reprinted from EUG 67), which the October run did not have. A new
section sets six claims beside the code: the 600 sprite images, scoring
by quality of the blow, pixel-perfect collision, the leg sweep, the bull
and the digitised shouts. Each section ends with its sources, and the
prose links into the other tabs. The *GamesMaster* 1996 placing and the
September and October 1985 chart dates, which only Wikipedia gave, were
left out; the early copies without the bull stay, said to rest on
Wikipedia, because the Discoveries tab points to the Overview for them.
`kit-feedback.md` was left as it was.

## The Play tab (23 December 2026)

The contributor asked for a Play tab and uploaded their disk image. The
port was written from the listing in one pass, 203 functions, before
anything was run beside the game, and the first lockstep that got past the
set-up matched for 146 passes: the first difference was the X register the
speech routine saves at `$3E`.

**Starting from the listing.** The committed listing is a play snapshot,
and the game started on it at `$1AED` ran off into the KERNAL. Its set-up
copies the speech periods from `$C700`, which in play is a sprite buffer.
They were put back from `$0200`, and the disk's `m.prerun` has the same 512
bytes.

**The speech's timer ran nine times too fast** on the kit's C64, whose timer B
counted cycles where the game has it count timer A. The kit's machine now
does that (`kit/c64/test_machine_chain.js`).

**Raster waits.** The first harness told the lockstep which line each wait
ends on. `$21CA` waits for line 254 to pass, and the music's interrupt at
255 keeps it until about line 273, so that failed. The waits became plain
checkpoints at the instruction each loop lets the game on to, with the
line kept for the page's clock.

**The page's handlers count their own cycles**, read off the code, because
the multiplexer's writes have to land on the right line. The first
comparison of pictures showed the pointers written in the wrong order
against the vector, two instructions apart, which no comparison of memory
could show.

## Five tabs rebuilt (26 December 2026)

The contributor asked for How it works, Controls, Graphics, Music and
speech, and Discoveries to meet the minisite guidance of late December,
leaving the Overview and Play as they were. The old pages had cards of
still poses, tables of masks and a hit test shown by a slider and a bar.
With the whole game ported three days before, each mechanic could be shown
by the game itself, so one stage was written that runs the port for a page
(`port/page/stage.js`), with the page's marks drawn over its picture.

**The port paid for itself as a laboratory.** Playing thousands of
exchanges without drawing them turned up what reading had not. A player
who only throws low kicks beats the 10th Dan; asking why led to the plans.
A test meant to show a slip in plan 7 found that the plan never starts, and
so the block that looks for backward blows on the wrong side. The note that
the block "accepts a backward blow between fighters facing the same way"
had been right and had hidden the bug. A test of the ring's floor failed for
one blow only, which is how the flying kick's second test was found.

**What two notes called unknown is a scene.** `$4D`/`$4E` and
`$D200`-`$D3BF` stood on separate lines as a standing figure and as sprites
of no known use. Drawn side by side they are a man breaking a plank.

**Two bytes were missing from the listing.** The judge's fan would not
appear in the dojo. `$2000`-`$2001` were typed Undefined, though the comment
two bytes earlier gives their values. The Play tab had shipped without the
fan on two backdrops, and its lockstep could not see it, because the game's
own code was started from the same listing. The bytes came back from the
contributor's disk.

**Dropped from Discoveries:** the crash on CIA 2's timer A, which only a
poke has shown; the list of three slips, of which one became a section and
two are not seen in play; the open questions, which About lists; and the
section on this copy of the game. Their links forward.

There is no Levels tab, by the contributor's choice of 22 November: the four
backdrops are on Graphics, and the ranks on How it works.

**The reader review** (`75-review`, the first of these tabs): one reader that
wrote none of the pages, started under the harness's model alias "opus",
on the five tabs. It found 14 claims wrong or overstated and 8 passages hard
to follow; all but one were fixed. The worst were the strips for the two
backward blows, drawn for an opponent with his back turned too; the
computer said to have no advantage, where it turns faster than a stick can;
and a bout's length, which the page's own clock contradicted. Asking why the
8th and 9th Dans resist the low kick, which the reader wondered, was settled
by giving the 8th the 6th's patience. Left as it was: the heading that says
the 7th Dan never blocks a punch, which is true.

**A held key that the demonstration took back.** CI ran the browser check ten
times on a slowed machine, and it failed twice: the down arrow did not crouch.
The page was wrong. A key pressed while the Controls demonstration was in a move of
its own set the stick once, and the demonstration's script wrote over it until
the move ended, so the key did nothing until it was pressed again. What the
reader holds is now the fighter's stick on every frame. The check had passed
where it was written because the key fell between two moves, and because it
read the word "Crouch", which the demonstration shows by itself; it now
presses in the middle of a move and looks at the fighter.
