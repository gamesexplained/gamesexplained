# Spy Vs Spy — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 9 October 2026, the Silver run

**Orient.** The image is a G64 of First Star's North American disk. On a PAL
machine the load ended in a loop that bumped the border colour for ever;
reading it showed `wait_ntsc_sync` (`$8E38`), and switching VICE to NTSC
(`MachineVideoStandard` 2, set again after every emulator restart) made it
play. The loader checks for read errors on track 5 sector 0 and track 30
sector 5 and formats the disk when they are missing; it was described in
`orientation.md` and left unannotated.

**Coverage.** The work went by routine and by table, with annotation files
applied by a small script (`work/scripts/annot.py`) and exported after each
session. `coverage.py --live` first failed with `ModuleNotFoundError` for
`ports`: `symbols_export.py` loaded a module by path without its directory on
`sys.path` (fixed in the kit on this branch). Several readings were wrong at
first and were put right as the code around them was read: object 8 is the
gun with its string tied, not the time bomb; `$5D`/`$5F` are the clip edges of
a side door's frame, not climbing states (so `spy_falling` became
`spy_sinking`); the option variables are `$022D` level, `$022F` players,
`$0231` IQ and `$0233` hide; the attract demo replays recorded moves and does
not use the computer player.

**The code map.** `kit/c64/codemap.py` reads VICE's monitor memmap. Loading a
snapshot, or stopping the machine through the MCP server, ended the record:
what ran afterwards was missing, and the first map looked complete while it
was not. A session from boot, zapped after the load and never paused
(`work/scripts/drive_rt.py`, input by wall-clock sleeps) gave the map in
`codemap.json`. The memmap's ROM/RAM column follows the address, not the
banking, so RAM under the KERNAL shows as ROM execution; a parser change for
that was tried and reverted. The monitor socket wedged twice; restarting the
emulator cleared it.

**Verify.** A first sample of 60 comments (seed 20261009) had 12 wrong. A
full audit by a fresh agent rewrote 83 comments before stopping at the
contributor's usage limit; three of its changes were checked against the code
before applying the batch. A second sample (seed 20261010) had 2 wrong
(`facts.md`). Live tests are listed in `facts.md`; the trapulator's prompts
needed the game's state polled between presses (`work/scripts/trap.py`).

**Minisite.** The kit's renderer, frame test and SID player assumed PAL. NTSC
support went into `site/lib/c64.js` (263 lines of 65 cycles, the picture's
first line, the sprite fetch two cycles later, and VICE's NTSC frame starting
at line 12), `kit/c64/frame.py` (line numbers and the test bands) and
`site/lib/sid.js` (the NTSC clock and frame). The music, route search and
scoring were ported and each held against the game's routine in
`kit/c64/cpu6502.js`. The route test (`work/test_route.js`) needs every level
built, and the snapshot held one: it runs the game's own `build_embassy` in
the simulator for each level. The music test is committed (`test_music.js`,
listing bytes only); the route and scoring tests read `play.vsf` and stay in
`work/`.

**Worker restart.** Midway the session's worker restarted, which stopped
both tools; regenerator2000 came back with an empty project. Rebuilding it
with `symbols_import.py` from `symbols.json` and exporting again gave the
same symbol map, apart from `j_FCE2` coming back as `KERNAL_RESET_VECTOR`.

**Frame test after a standard switch.** With the emulator switched to NTSC
and back to PAL, `frame.py test` failed by one pixel on line 138 on a clean
checkout of `main` as well; a freshly started emulator passed.

## 4 November 2026: the Graphics tab

A later run, retrofitting older minisites with a Graphics tab, added
`graphics.html`: the spies walking, holding the club, frozen and rising
as angels, the four traps the game draws over a spy step by step, the
sprites for what a spy carries and for the trapulator, and the plane
taking off. The frames are drawn by `svFrame` from the game's frame and
shape tables, and every card counts in the spy's turns, timed from the
game's own counts. How it works links to the tab from the spies' drawing
and the traps.

`test_graphics.js` matches every frame against `draw_spy_shape` run on
the kit's 6502. The first version differed on frames 46 and 60, which
draw past the box's right edge; the routine stops at the byte that holds
it, and `svFrame` now does too. Forcing an action on the white spy late
in a game found it already knocked out by the computer's spy, so the
test forces it 30 frames in, alone and unfrozen. The angel after the
bucket started a turn out of step with the other traps' until the
cards simulated the action's count as `spy_sinking` keeps it. The random
game drew frame 0 on its first turn, which corrected the tab's claim
that frame 0 is never drawn, and the frame headers' listing comment,
which described three bytes a strip, was corrected to the two the code
reads.

## 11 November 2026, the Overview and Controls tabs

The contributor asked for an Overview tab before How it works, and a
Controls tab. The How it works page moved from `index.html` to
`mechanics.html`, as other games with an Overview have it, and
`game.json`'s `redirects` send each of its old section links on.

The Overview's release and reception rest on Wikipedia, C64-Wiki and
scans of Commodore User on the Internet Archive. A search snippet put the
magazine's review in "issue 15, February 1985"; the archive dates issue 15
December 1984, and the scan of page 66 gave the scores (4, 4, 4 and 3 out
of 5). The same page's Screen Star award went to Zaxxon, not to Spy vs
Spy. MobyGames and Lemon64 refused automated requests (HTTP 403).

The container was new and the disk image was gone, so the controls were
checked in the kit's 6502 simulator rather than in the emulator. Reading
`read_controls` showed that it leaves keyboard row 7 selected between
calls, so row 7's keys read as the port-1 stick, and that it tests each key
by its whole row. `features.md` had said Space is not read on the options
screen; the simulator shows SPACE reads as port 1's fire, which the options
screen takes from either stick, and the row was corrected.

## 20 November 2026: the Music tab

The contributor asked for a Music tab after Graphics, with the music
section moved there from How it works. `music.html` carries the section
unchanged, with its driver port, tune data and player, and a hero that says
what the page plays. How it works lost the section and its scripts, and its
sections were renumbered, with the two "section 07" references moved to 06.
`game.json` forwards `mechanics.html#the-music` and the older
`index.html#the-music` to `music.html#the-music`, and `test_music.js` now
holds the port on `music.html`. The effects player and the 33 unreached
bytes between the tunes stay in `TODO.md`.

The contributor then asked for a Levels tab before Graphics, with the
embassy and the computer's spy moved there. `levels.html` carries both
sections with the map viewer, the level table and the route search, and its
hero names the eight embassies (6 rooms on one floor up to 36 on two, read
from `level_rooms` `$BC91` and `level_map_lo` `$BC71`). The Traps table on
How it works was filled by the embassy code, so it now reads the room
counts from the listing itself. How it works runs 01 to 07.

## 4 December 2026: the Discoveries tab, the sound effects and the computer's goals

The contributor asked for a Discoveries tab after How it works, with How
it works' sections 04-07 moved there, and for four TODO items to be
reviewed. `discoveries.html` carries the trapulator bug, the manual table,
the PAL lock-up and the leftover symbol table, renumbered 01-04, with their
scripts; the last section's heading gained `Secret:`. `game.json` forwards
the four sections from `mechanics.html` and the older `index.html` links,
and the Levels tab's link to Traps now points at Discoveries.

The disk image was not in the container, so nothing ran in VICE. The kit's
model of the C64 (`kit/c64/machine.js`) runs the game from the listing, so
the time bomb was timed there: 198 of the owner's turns, 10.2-10.9 s of
NTSC cycles, and a bomb set in an empty room never went off. The manual
table on Discoveries gained the time bomb.

The effects were read from `play_sfx` and every store to the two spies'
effect slots. The first port counted the length alongside the gate time;
`test_sfx.js` showed that the game counts the length only once the gate
has dropped, and the port was corrected. The Music tab's Sound section
plays all nineteen with a table of what starts each. No effect is more
than one note, so the laugh stays a question for a listener.

The level tables settle the ladder and the hole: every slot 4 leads from a
room with map bit 7 clear to one with it set, and `spy_climb_step` takes a
spy on slot 4 up the screen. The labels `rec_link_down` and `rec_link_up`
say the opposite; renaming them needs the snapshot, so they are in
`TODO.md`. The Levels tab now draws the upper floor above the lower, with
▲ for a ladder and ▼ for a hole.

`cpu_choose_goal` turned out to be a table lookup, so the Levels tab shows
the whole table, with the states no game reaches greyed, and `test_goal.js`
holds it to the routine. Reading the Graphics tab for the time bomb showed
its card draws action type 5 where the game uses type 0; that is in
`TODO.md` for a decision.

Later the same day the contributor gave the disk image. `media.py scan`
listed its eight files; four matched the listing whole, and the other four
were answered by hand: `SPY` and `S0` the loader, `S1` the title picture
(byte for byte the cassette's loading picture on the Graphics tab, its
colours at `$4000` and `$4400`, not in `S2` as `orientation.md` had said,
now corrected) and `S2` the play screen's picture, 4,321 of whose bytes
play leaves in place. The vice-mcp v4.0.0 release passed 57 of 57 checks
once five libraries it needs, and three they need, were unpacked from
Ubuntu's packages into `tools/vice-libs/`, where the launcher looks; nothing
was installed on the system. New `entry.vsf`, `options.vsf` and `play.vsf`
were saved as `orientation.md` says.

In VICE on NTSC the time bomb took 12,052,400 cycles, 11.8 s, and 7 s off
both clocks, against 10.2-10.9 s on the kit's model, which runs a PAL
raster; the Discoveries row now says about 12 and 7. On level 3 the
computer's spy climbed the ladder in room 3 to room 13 and dropped through
the rug there back to room 3, which settles the floors. The two pairs of
swapped labels were renamed in `symbols.json` and the listing rebuilt with
`listing.py --recomment`, which changes names and comments only; the
listing's bytes are those of the October snapshot.

## 21 December 2026: the Overview rebuilt to the Overview rules

The Overview (`index.html`) was rebuilt to `kit/skills/core/70-minisite/overview.md`.
The old page took the release history, most of the reviews and the
sales of the Nintendo version from Wikipedia. The new one is read off
scans on the Internet Archive: Computer Entertainer, November 1984
(page 119); Commodore User, issues 15 and 24; Electronic Games, January
1985 (pages 60-64, Game of the Month, with a profile of Mike Riedel in
his own words); Ahoy!, issues 15 and 28; Antic, May 1985; Crash,
issue 19. The makers' words come from that profile, from Richard
Spitalny's piece in GamesBeat (1 August 2012) and from Vintage is the
New Old (19 January 2017).

Three things the old page had that the scans changed or could not
support: Commodore User's number 13 in September 1985 is in its chart
for all machines, not the Commodore 64 chart; the review in Video, the
Your Sinclair list and the Nintendo sales rest on Wikipedia alone and
were dropped (First Star's own history page, the source of the sales,
could not be fetched); the composer credit rests on the High Voltage SID
Collection and C64-Wiki, and the page now says so.

The new History and code section sets six claims against the code
(`level_rooms`, `start_up`, `furniture_contents`, `iq_swing_rate`,
`record_switch`, `shake_screen`), all from facts already in `facts.md`.
The archive's leaf numbers run one behind the printed page in
Electronic Games, Ahoy!, Commodore User and Crash, and two behind in
Antic; each link was checked against the page number on the scan.

## 23 December 2026: the Play tab

The game was ported to JavaScript for the Play tab, routine by routine from
the listing, by one agent in a cloud session on the contributor's fork. The
contributor asked for an NTSC game and supplied the disk image of October
again, the same bytes.

The kit's C64 ran PAL frames only, and on it the game hung in
`wait_ntsc_sync` as it does on a PAL machine. With a frame of 263 lines of
65 cycles it ran from the listing's memory, so the machine and the lockstep
got an `ntsc` option, and no emulator was needed.

The demonstration, which replays recorded moves from a fixed random seed,
was the first test and stayed identical from the third correction on.
Where the port went wrong, in the order it was found:

- the carry between two bytes of a shape comes from the shape's byte, not
  from the byte as drawn;
- `build_embassy` reads two tables with X = 2, so what the listing called
  the back and front doors' flags are the ladder's and the hole's;
- three tests of the computer player were turned round;
- a shape's index is eight bits and wraps. Only one thing in the game is
  tall enough to show it: the winner drawn for the first time in his own
  half after an escape from a room both spies were in. The forced escapes
  found it once they were allowed in shared rooms.

The first pictures were blank: the tests started the video chip with every
register 0, and the game only sets bits in the modes the loader leaves it.
The missing display also hid the cycles the chip takes, so the first pace
was measured on a machine that ran too fast.

Two forced sessions broke the game itself. A spy put by poke on a ladder
that was shut climbs back down through a floor with no hole, into room
127. In play the shut ladder cannot happen under him: `search_door` leaves
a door alone while a spy stands in it.

The listing's comments were corrected in `symbols.json` and, text for text,
in `listing.json`, since the snapshot the listing was built from stays on
the October session's machine; its bytes have not changed.

A reader that wrote none of the pages (claude-opus-5-6) read the finished
site and drove the Play tab, with keys and by touch. It found these things
wrong. Each was checked against the port's code, held, and was fixed:

- a sprung door trap costs 40 points and 30 seconds, where the pages gave
  furniture's 80 and 20;
- the manual table denied that SPACE starts the game;
- Graphics drew the time bomb with an animation nothing sets off, and showed
  it as something carried;
- How it works introduced the computer's spy, which is on Levels;
- the Play tab's list was wrong on where traps go and when the Trapulator
  opens, and its caption linked the traps to the wrong tab;
- short presses were lost in the open Trapulator, which looks at the stick on
  every fourth turn. The page holds a press there until the game has seen it.

It also named the "flinch" as the laugh the manual describes: the spy who
shows it is the one the trap did not catch. Club hits wearing off, the unused
explosion and how to pack the briefcase went on the pages. The random bytes
the computer's debugging can write into the monitor's frame stayed in
`facts.md`: they never changed in five games. The larger pieces it asked for
are in `TODO.md`.

On 24 December 2026 chunkypixel played the white spy on the Play tab and found
him facing the wrong way: right faced left, and left faced right. The memory
the page and its tests started from had all 66 of the spies' shapes turned
round, where play had turned ten (`facts.md`, "The start"). Both sides of the
lockstep shared it, so no comparison showed it. The start is now held to the
checksums of the disk's files. The Graphics tab had taken the same ten shapes
as unturned, and drew the black spy's side views backwards; that is fixed too.

## 31 December 2026: the tabs rebuilt round the port

The contributor asked for every tab but the Overview and Play to be brought up
to the kit's guidance of the day (kit 0.0.426), animations above all. The Play
tab's port made it possible to show the game itself: `port/page/stage.js`
starts the port in a scene of the page's own, `scenes.js` lays the scenes out in
the game's records and moves the sticks, and `show.js` draws a crop of the
screen with the page's marks over it. The six pages carry the port through
`port_pages.py`.

What the scenes found that reading had not:

- **A page was wrong.** Levels said the computer, with three items packed and the
  white spy holding the fourth, goes to the middle of its room for ever. Staged,
  it put the briefcase in a television and came for the white spy. The table's
  entry had been read as a place to go, and its flag, which makes it press fire
  until its hands are empty, had been passed over. The "stalemate" asked for as
  a Discoveries section in the review of 23 December does not exist.
- **A detour that costs nothing.** A scene built to show the computer going round
  a trap showed it walking in. The way round was as short as the way through,
  which the unsigned subtraction at `$9DDE` makes 254. With one two rooms longer
  it goes round.
- **Traps it set itself.** Played 1,200 times against a white spy who stands
  still, the computer at IQ 1 and 2 set no traps at all, and on level 8 at IQ 3
  and up was caught by eight of its own a game.
- **The recorder works.** Moves recorded with `record_switch` on play back turn
  for turn.
- **The 33 bytes between the tunes** were no tune. The pitches `37 40 19 29 34 39`
  stood four bytes apart, and the bass ends on them, three bytes apart.

Wrong turns: three of the Controls lessons did nothing at first, because the
rooms were laid out after the spies had been put in them and the map of what
stands where was the old one; only the test of what each lesson leaves behind
showed it. The rooms on a plan were first drawn by the scene's own port, whose
clock ran on as they were drawn; a port of its own on a copy of the memory draws
them now. A first line on the clock page, that the clock stands still while a
penalty is paid, was wrong and never published (`tick_clock` counts on between
the seconds it takes).

No emulator ran. `test_stage.js` holds every scene to what its page says, and
`pages-browser.js` drives the pages, wide and on a phone.

A reader that wrote none of the pages (claude-opus-5-6) then read the six tabs.
Its best find was one the notes had missed: the items are dealt out room by room,
so the briefcase is always in the lowest-numbered room of the five, and on level 1
usually in the room the spies start in. It is the first section of Discoveries
now. It also found, each checked against the port and fixed: the stun is seven
seconds, not eight; the penalty is paid before it, not during it; a remedy is
fetched from up to three doors away, not two rooms; a way round one door longer
fails as the equal one does; the order the computer fetches in is shuffled more
than once a game; and when the computer breaks off a fight. Its other findings,
on wording, tables on a phone and what packing means, were fixed too.

