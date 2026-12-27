# Uridium — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 10 October 2026: getting the image to load

The contributor's G64 autostarted in VICE (v3.13.2 Linux release, all 57
emulator checks passed) to the loading screen and stopped there. Six
minutes of sampling the program counter gave `$C234`/`$C237` every
time: `LDA $DD00 / BPL`, the fast loader waiting for the drive. VICE's
text monitor on the port above the MCP port (6511) reaches the drive with
`device 8:`; the drive sat at `$0391`, `BIT $1800 / BPL`, waiting for
ATN. A deadlock, the same to the cycle on a second boot with no polling,
so not the instrument.

The C64's loader code at `$C200`-`$C22F` had been overwritten with
data. A stopping store checkpoint on `$C22F` named the writer: the
loader's own `STA ($AE),Y` at `$C2E1`, 18 seconds in. Logging every
load address the loader received (`$C329`, `$C331`) showed a first
file to `$C800` that loaded cleanly and a second whose address read
`$6168`, which then ran on over the loader. The main file's chain is
184 sectors, 46,592 bytes: it cannot start at `$6168`. Its first two
bytes on the disk are `$97 $9E`; XORed with `$97` they are `$0900`,
and the next ones decode to `SEI / LDA #$0B / STA $D011`.

The `$C800` stage sends drive code encrypted with `$74` (the XOR of the
drive ROM's `$F510`, `$F556`, `$C118`: `$A5 ^ $A9 ^ $78`). Decrypted
(`work/drv0300.bin`), it reads track 39, finds a sync followed by raw
`$69 .. $A9`, times the next ten syncs with a 9-cycle loop, and sends a
byte with one bit per sync 3 to 10, set when that sync is at least as
long as sync 2. On this G64 those syncs are 24 or 25 bits long, all but
equal, and the byte came out `$FF`. `$97` needs syncs 4, 5 and 7 to be
shorter than sync 2. Wrong turns first: the drive ROM revision (the
1541-II's key bytes `$F576`, `$F577`, `$F510`, `$F556`, `$C118` all
equal the 1541's), the video standard (PAL), badlines (`$D011` = `$1B`,
no sprites).

The fix writes a copy of the image with those eight sync units rewritten
and leaves everything else alone. With it the main file loads to
`$0900`-`$BEFF` in 20 seconds and equals the bytes on the disk XORed
with `$97`. The script, for anyone who has the image:

```python
"""Write work/uridium-t39.g64: the contributor's G64 with the ten sync marks the protection
times on track 39 given lengths that measure the signature $97.

The protection (drive code decrypted from the $C800 stage, key $74) finds the sync followed by
raw bytes $69 .. $A9, then counts the length of the next ten syncs. Sync 2 is the reference;
syncs 3..10 each give one bit, set when that sync is at least as long as the reference, first
bit highest. The image's syncs are all 24 or 25 bits, which a 9-cycle counting loop cannot tell
apart, so the emulated drive reads $FF. Units here: long = 33 bits, short = 16 bits, the
reference left at 25.
"""
import struct, sys
src, dst = sys.argv[1], sys.argv[2]
key = int(sys.argv[3], 16) if len(sys.argv) > 3 else 0x97
d = bytearray(open(src, "rb").read())
n = d[9]
offs = struct.unpack("<%dI" % n, bytes(d[12:12 + 4 * n]))
o = offs[(39 - 1) * 2] + 2
t = d[o:o + 6250]
marker = bytes.fromhex("ffffff695959a9a9")
m = t.find(marker)
assert m >= 0, "marker not found"
syncs = [i for i in range(m + 8, m + 200) if t[i:i + 3] == b"\xff\xff\xff" and t[i - 1] != 0xff]
# syncs[0] is sync 1 (the 31-bit one, $0500), syncs[1] the reference ($0501), syncs[2:10] the eight bits
first = syncs[2]
assert all(syncs[k + 1] - syncs[k] == 9 for k in range(2, 9)), syncs
LONG = bytes.fromhex("ffffffff5555555555")
SHORT = bytes.fromhex("fffe55555555555555")
for i in range(8):
    bit = (key >> (7 - i)) & 1
    p = o + first + 9 * i
    d[p:p + 9] = LONG if bit else SHORT
open(dst, "wb").write(d)
print("wrote", dst, "signature $%02X" % key)
```

## Verify and the pages (10 October 2026)

The independent check of 60 comments (seed 1986) found 8 wrong. Because
13 % is a bad first sample, every comment was read again against the
others and the bytes, which found 13 more: the collision flags were
described as "bit 0 edge-on", when bit 0 marks the end-on frames of a
half-loop and the edge-on frames are the ones with no flag at all (one row,
three columns); `copy_enemy_shapes` copied the tile set, not sprites, and
became `copy_tile_set`; `level_setup` leaves the Manta facing left, not
right. The page's draft carried the collision mistake and was fixed with
the listing.

The sound driver and the map builder were ported for the page and
compared with the game's code in `kit/c64/cpu6502.js`; `test_ports.py`
keeps the comparison. A first mutation of the driver (`& 15` to `& 7` on
the mode) passed the test because every mode value agrees under both
masks; a change to the tempo failed it, as it should.

## The music page and the piece sheet (10 October 2026)

The contributor reported that none of the sound effect buttons played.
The driver port had passed its comparison with the game, but that test
set the effect requests itself, one frame after the switch to effects
mode. The page made its requests on the same frame as the switch, and the
switch runs `sound_reset`, which clears `$91`-`$93`: every button was
silent while the title tune, which needs no request, played. The port
now counts the page's request frames from the first frame after the
switch, and `test_ports.py` renders every button of the page through the
SID model and fails if one is silent; with the old driver it reports 0 of
27.

The sound sections moved to their own page, `music.html`. For the piece
sheet, the map port records where it lays each piece; replaying those
placements rebuilds all 16 maps exactly, and that is in `test_ports.py`
too.

## The Overview tab (12 October 2026)

At the contributor's request the opening section, "The game", became its
own Overview tab (`index.html`), and the rest of How it works moved to
`how-it-works.html`, renumbered from 01. The page sources in `work/page/`
were renamed to match, and `test_ports.py` now reads the map builder from
`how-it-works.html`.

## The map viewer scrolls (15 October 2026)

At the contributor's request the Maps / levels viewer draws each map as
one strip of 512 columns in a window that scrolls sideways, with 1× and 2×
zoom, a slider and drag to scroll, after the Maps tab of Mayhem in
Monsterland, in place of four wrapped strips of 128 columns. The page
sources in `work/page/` were brought up to date with the footer and the
`data-listing` block the site added to the committed pages, and assembling
them reproduced those pages byte for byte before the change.

## Four mechanics explained in depth, and a Discoveries tab (15 October 2026)

At the contributor's request How it works gained sections on the stars,
the shots and bullets, the waves' flight paths and the take-off, and the
site gained a Discoveries tab. Each new widget runs a port of the game's
routine, compared with the routine in the 6502 simulator before it went
on the page; `test_ports.py` keeps all six comparisons.

The take-off was recorded frame by frame in the emulator. It took four
attempts to get a clean recording: marking the level as landed from the
play snapshot landed the Manta at the start of Zinc, so the take-off
crossed the whole hull and crashed into it; waiting for the chamber by
its variables pressed fire before the chamber existed; and fire pressed
during the eight readings `wait_fire_release` makes at the start of each
step was ignored. A landing placed over column 408 after 150 frames of
play, and the chamber stepped frame by frame, gave the 568-frame record.
It showed the vaporising overtaking the Manta, which the listing and the
page had described as happening behind it.

Tracing the routines found six comments wrong: `vaporise_column` and
`random_heights` called the per-row column offsets heights, and the
destruction was said to follow the Manta; `new_wave`'s side byte was
described by an intent the code does not show; `fighter_move` tested
shot codes `$10`-`$1F` (it tests every code below `$20`) and was said
to turn fighters round at the edge (it notes the edge and switches them
off). `$8D` and `make_stars` were completed with the star counts.

The site now embeds the listing pieces each page names in its
`data-listing` block, so the new widgets' tables, sprites and paths were
added to it; a browser test compared every canvas drawn from the
embedded pieces with the same canvas drawn from the whole listing. The
block as the site wrote it had left out `$32F5`, the half-loop heights
the Manta widget reads.

A `hit_feature` path that ends another shot found inside a target looks
up the shot's slot without masking off `$10` (`$2B35`). It was not put
on the Discoveries tab: every target is made only of target characters,
so no shot can sit inside one without hitting it, and the path looks
unreachable.

## Homing mines (16 October 2026)

The page and `facts.md` had said mines appear "while no wave is flying",
read from `spawn_mine`'s `$6C` bit 7 test the wrong way round: the test
skips the launch when bit 7 is clear, and bit 7 is set from a wave's
launch until `wave_control` finds its sprites gone. Recorded live, mines
appeared with fighters on the screen and in the wait after them, never
between `wave_control`'s reset and the next wave; and since a mine counts
in `$6C`, it holds that wait open. `spawn_mine` also leaves the slot's
vertical fraction `$A4C8` as the last user left it, which would give a
mine a downward drift of a pixel a frame; the simulator shows the effect,
but in twelve live mines the fraction was always 0, so it is noted here
and not published.

## Release and reception (16 October 2026)

The Overview gained two sections from primary sources read in scans: ZZAP! 64 issue 11 (the
ratings, the reviewers' complaints, and the Braybrook interview's 17 and 50 updates a second), Crash
issue 35 (the Spectrum advertisement naming Dominic Robinson), Popular Computing Weekly of 20 March
1986 (the Gallup chart), and Computer and Video Games issue 66 (the Golden Joysticks). Spectrum
Computing gave the Spectrum release date, price and reviews. The release date of the C64 version,
The Last Starfighter and the Virtual Console release rest on Wikipedia and Nintendo World Report.
The Gold Medal in ZZAP! 64 issue 11 went to Mercenary, and the advertisement there calling a game a
"gold medal winner" means Paradroid, so the page claims no ZZAP! award for Uridium. Spectrum
Computing's "2nd Game of the Year" at the Golden Joysticks was left out: the C&VG report read here
does not name the runner-up for that award.

## Typed data no label reached (21 October 2026)

The ledger once counted data only inside a label's span, and 544 bytes at
`$75C8`-`$77E7`, typed as bytes, were past the 64-byte reach of the label
before them: coverage read 100 % and the listing held none of them. They
are the rest of the status font's bottom halves, `$B9` to `$FC`, which
start-up builds after the hand-over, so they match nothing in the
hand-over and the check for copied data did not find them either. They
now have a label, `font_status_bottom_b`, and a comment of their own.
The eight bytes at `$16B4`, never reached, are typed as code: they
decode as four instructions that run into `land_now_flash`, which both
branches into this code enter after them. The listing was rebuilt from
a play snapshot remade from the archive.org copy of the disk image,
whose SHA-1 matches the contributor's (`orientation.md`); 61 bytes of
running state differ from the first snapshot (zero page, `$A401`-`$A48D`
and `$FFFE`), because it was taken at another moment of play.

## Graphics tab (7 November 2026)

`graphics.html` runs the game's own routines on the kit's 6502 over the listing and records the
eight sprites a frame at a time: `manta_animate` for the twelve manoeuvres, the start of a life's
wait at `$0CB4`, `launch_sequence`, `manta_explodes`, and `enemies_frame` for an explosion and a
homing mine, each with the routine's frame wait (`wait_frame`, `frame_tick`, `frame_coast`)
standing in as a hook that records and returns. `thicken_shapes`, `level_colours` and
`copy_tile_set` run first, so the shadows, the colours and the level's characters are the game's.
Fighters and bullets are stills, since a wave keeps its shape. `test_ports.py` runs the recorder on
all fifteen Dreadnoughts and checks that every routine ends and that every shape holding a picture,
and no blank one, is drawn. Found on the way: bullets, mines and explosions never set a colour
(`sprite_put`), and the Manta turns while the game waits for fire. The fuel rod chamber's
characters are left off the tab: the colours its screen gives each cell were not traced.

## Controls tab and the fuel rod chamber on Graphics (11 November 2026)

Added a Controls tab (`controls.html`), the standard Controls page the site model gives a game, built
from the controls already documented in `facts.md` and the source: the joystick (`read_stick`,
either port; up and down change height, left and right are throttle, and fire held for seven frames
then up or down rolls the Manta), fire starting a game from any attract screen (`title`), the title
function keys (`option_keys`, `volume_keys`, `colour_keys`), and pausing with RUN/STOP, with CLR/HOME
abandoning the game (`read_pause_keys`, `pause_check`). Each entry names its routine and address.

Cleared the Graphics tab's open item: the fuel rod chamber now has a section of its own. The colours
its screen gives each cell were traced by running the game's own code on the kit's 6502 &mdash; the
hull wipe (`shift_rows_left`/`_right`) then `fuel_rod_chamber` (`$114E`), stopped at its play loop.
The wipe leaves every panel cell at colour `$F8`, so the fourth multicolour is black (the slots), and
`chamber_fade` fades the three backgrounds to white, light grey and dark grey. The section draws the
chamber rebuilt from memory (it matches `reference/fuel-rod-chamber.png`) and the chamber's own
character set `$80`-`$BF` (`$D200`, copied to `$7C00`). `gxChamber` in the page is a standalone
function like `gxRecord`, and `test_ports.py` runs it to check the backgrounds, the character copy,
and that the wipe left every cell at colour 8. The countdown digit and the flashing bonus are drawn
only once play reaches the panel, so they are blank in the still, which the caption says.

## Gold curation (11 November 2026)

chunkypixel curated the Silver to Gold, section by section, with the agent
as hands. The Overview's standfirst and first lede, which an earlier edit had
put into a marketing tone, were rewritten to `kit/style.md`: a warm but plain
standfirst that leads with the hook (every collision read from the map's
characters, never the video chip's registers) and a factual lede for the
strafing-run section. On Discoveries, the Stars entry (only ten of sixteen
stars drawn) and the Shots entry (two characters on alternate frames) were cut:
both restated mechanics the How it works tab already explains beside their
steppers, rather than the player-can't-see-it corner cases Discoveries is for;
the three routines that set the star count were folded into How it works so
nothing was lost. How it works, Controls, Discoveries, Levels, Graphics and
Music were read and left as they stood. `copy` is `human-edited`, `steward`
`chunkypixel`. The curation made no changes to the kit.

## The hall of fame's bug (23 December 2026)

Porting `enter_hiscore` for a Play tab showed the comparison at `$181B`
testing the digits where the position was meant. Poked scores showed the
effect in VICE, which made it a lead and not a discovery, so a player was
written for the kit's C64 that tries ten ways of moving the stick a
second or two ahead and keeps the best. Random play reached about 4,300
points and the table needs 5,000; the look-ahead passed that in 40
seconds of play. The second game has to end inside the first one's
hundred, and the shots still in flight as the Manta was lost kept adding
to the score, so the player lost its spare lives first and climbed on
the last one, going back a few seconds after each crash. The recording
is one unbroken run of stick positions, replayed from the start.

The equal scores came out of running every score against the loaded
table: only 10,000 and 11,000 went wrong there.

## The Overview rebuilt to the Overview rules (21 December 2026)

chunkypixel asked for the Overview to follow `kit/skills/core/70-minisite/overview.md`.
The page gained four sections: where the history meets the code, the
makers, how it was made, and other people's work. Its sentences now
link into the other tabs.

The sources were read off the scans, downloaded from archive.org from
the shell (the item's `metadata` lists the PDF; `pdfimages` gives the
page images; `page/nN` in a link is PDF page N + 1): ZZAP! 64 issue 11's
review (pages 100-101, a Sizzler, the three reviewers' initials) and
Gary Liddon's interview (pages 55-57); Mike Bevan's "The Making Of:
Uridium" in Retro Gamer 106 (pages 34-39); Popular Computing Weekly's
charts page of 20 March 1986; and Computer and Video Games issue 66's
Golden Joysticks report. Braybrook's "Looking Back" articles came from
his blog's feed.

What changed on the way:

- The Roll of Honour in C&VG 66 lists Uridium as runner-up for Game of
  the Year as well as winner of Arcade Game of the Year; the earlier
  history entry left the first out because the report's text did not
  name it.
- ZZAP! 64 made the review a Sizzler, which the page now says.
- Nintendo World Report (21 February 2008) gives no Virtual Console
  release date, only that Uridium was planned, so the page says that.
  The C64 release date, the "Commodore 64 and 128" and the Spectrum
  release date rested on Wikipedia or a database and were cut. The
  Spectrum reviews stay, with the page saying they rest on Spectrum
  Computing alone.
- The Last Starfighter, Uridium 2's publisher and year, and Dominic
  Robinson now rest on Retro Gamer 106 instead of Wikipedia and a Crash
  advertisement.

The six rows of the history-and-code table were checked against the
listing's bytes. The manoeuvre tables reach all twelve sequences, and
every drawn Manta frame is in one, against Braybrook's memory that some
went unused. `new_wave` picks a filler wave at random with no count of
time in the air, against ZZAP! 64's "progressively meaner". `fire_control`
fires on the release as well as the press, as Braybrook's "Uridifire"
says and Controls already showed. Turner's "anti-Rignall" routines were
not identified, and the page says so.

## The Play tab (23 December 2026)

chunkypixel asked for a Play tab, uploaded the disk image again, and asked
for the Dreadnought picker to wait (`TODO.md`). The port was written from
the listing before anything was run beside the game, and the first
lockstep got as far as the first pass of play.

**What the lockstep found in the port.** The map column's two bytes read in
the wrong order (`$30`/`$31` run high byte first); `++` and `--` on a byte,
whose value in JavaScript is 256 or -1 where the byte wraps, so the
chamber's countdown never moved; and a byte kept in a variable before it
wrapped, which put a generator port's flash a page away. The last two came
to light only once memory was compared at every checkpoint. Compared at
the start of each pass of play, as at first, the chamber ran a step wrong
and the game and the port parted 600 frames later.

**A difference that was the game's.** After a session of deaths the two
halls of fame differed. The port compared scores properly and the game
does not (`$181B`, `facts.md`). It was then shown in VICE.

**An old measurement put right.** The notes said play dropped one frame in
twenty, from 382 passes in 400 frames of `play-level1.vsf`. That snapshot
stands in the launch, before the play loop starts, so the count took in the
launch's last frames. Counted from the first pass, there is one a frame.

**Input in the lockstep** first changed on the frame, and a pass that ran
over the frame's end read the stick on either side of the change. It now
changes at a checkpoint.

**VICE** v4.0.0's Linux build needs shared libraries the container had not
got. They were unpacked from Ubuntu's packages into `tools/`, with nothing
installed.

**The reader review** (`75-review`, on `claude-opus-5-6`, the Play tab
alone, since the other tabs are curated) found thirteen things. Fixed:
every key was held nine frames in play, which swallowed quick taps of fire
and turned a tap with the stick pushed into a roll, so the sticks are now
held two frames and only the C64's keys longer (`play-browser.js` taps six
times in 42 frames); the thumb joystick flew only player 1; Escape paused
the game on the way out of full screen; the keys had no touch control; and
sentences on the landing, the start, the random numbers and what differs
from a C64 were put right. Left for the steward: two rows of
`controls.html` (`TODO.md`).

On 23 December 2026 CI failed `play-browser.js` once in ten slowed runs, with
11 changes of fire counted for six taps. The first tap had run into the shot
before it, which the page still held down. Repeated runs also failed at the
pause, before and after that was put right: the Manta, left to fly on by
itself, was blowing up when P was pressed, and `manta_explodes` does not look
for RUN/STOP. Both were faults of the check, not of the page. It now makes the
taps and the pause in the Manta's first frames of flight, counted in the
game's frames, and passed 20 slowed runs of 20, five at a time.

## Scenes on every tab (26 December 2026)

chunkypixel asked for the pages to be brought up to the newer
`70-minisite` guidance, animations above all, and for Overview, Play and
the hall of fame's section to be left alone. The widgets drew lines, boxes
and numbers where the game has ships, and most were still until a button
was pressed.

The Play tab's port made it cheap to do better. It starts on any
Dreadnought in 30 ms, so one script (`port/page/scene.js`) sets the real
game down in the middle of a flight, and each section stages its rule with
it. The How it works page's four small ports (the waves, the shots, the
stars and the mines) and its recorded take-off went, with their tests.

**What drawing it found.** All fifteen maps drawn one above the other
showed GOOD ZAPPING... TURKEY. beyond the last ship, which no note had, and
Tungsten's second runway. Asking what can end a flight, by listing every
store into `manta_lost`, showed that the fighters cannot, and that on the
flight home nothing can: the page and `facts.md` had both said a wall
still kills there.

**What the checks caught.** The scene of the Manta on its edge never
rolled it: `fire_hold` reads 1 after every frame and never 0, so a stick
that waited for 0 never pushed. And the picture was cut a line too low: put
back together, the layers matched the video chip's picture only from line
83 (`test_scenes.js`).

**The reader review** (`75-review`, on `claude-opus-5-6`) found thirty
things, eleven of them wrong statements, and all were fixed. The best was
that the flight home from the last Dreadnought passes over the message, so
that everyone who finishes the ship sees it, where the page had said that
few would. Others: the arrowheads are where the runway begins; the stick
pushed right looks like CLR/HOME and not RUN/STOP; no status line lies
below the playfield; the Manta on its edge fires one shot and not two; and
effect `$02` is never played, which now has a button. The two rows of
Controls that disagreed with the code were put right.

The words are an agent's and await the steward's pass (`TODO.md`).
