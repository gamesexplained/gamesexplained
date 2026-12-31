# Shadowfire — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 22-23 October 2026, one run to Silver

One agent on claude-opus-5-5[1m] did every step, in a Linux cloud
container, starting on 22 October 2026 at 21:30 UTC. The only other
agent was the checker for the `60-verify` sample.

### The image

The contributor asked for the game from archive.org. Two images were
found: the Ultimate Tape Archive's `uta_Shadowfire_1985_Beyond_2440`, a
raw recording of the Beyond cassette with scans of its inlay and
instructions, and a D64 whose disk name and second program (`SHADOWFIRE
TUNER`, 113 blocks) mark it as a crack. The tape was used; the D64 was
never run. One of the archive's screenshots of the item was an HTTP 500
page and was deleted; a fetched page carried an instruction to the agent
in its text, which was ignored.

### Orient

The tape takes about 240 seconds to load with warp on. Its turbo blocks
are not the ROM loader's, and the first decoder written in `work/` took
the ROM loader's own blocks for turbo blocks and read each block's end
address as inclusive. Requiring a 16-byte pilot of `$E3` and reading the
end as exclusive fixed both, and the ten blocks then mapped exactly onto
the hand-over's memory (`orientation.md`).

The search for the hand-over stopped twice in the KERNAL's RESTOR, which
writes the same vectors; stops with the PC at `$E000` or above and the
KERNAL banked in were skipped after that. The last block is a 19-byte
stub that jumps to `$4000`, and a stopping checkpoint there gave
`work/entry.vsf`. Because the start-up copies `$CA00`-`$CFFF` under the
I/O chips and blanks the text screen, the listing is built from the
hand-over rather than from play.

Two things in the emulator cost time. `codemap.py zap` refused while the
stopping checkpoint on `$4000` was still armed (`clear_checkpoints`
fixed it), and left the machine stopped afterwards, so the next joystick
script moved nothing until `vice_execution_run`. The joystick that moves
the cursor is in control port 1; port 2 does nothing. RUN/STOP has no key
name in `vice.py`'s table and is sent as the matrix pair (7, 7).

### Features, text and sweep

`features.md` came from the manual's text at the archive, Wikipedia and
the archive's screenshots. The game's alphabet is its own (digits, then
A-Z, a space at `$24`, `$38` to end a string), with codes from `$80` up
standing for words through a pointer table. A first dump of every word
recursed exponentially through words made of words and hung; limiting
the depth fixed it.

### Annotation

The code is about 14 KB, annotated by hand in files under `work/ann/`
applied with `r2000.py --apply`. Several claims were wrong in the first
drafts and were caught by reading the code again before applying: the
NMI's return address, the F-key scan, the music dispatch's numbering
(tune 0 is the `RTS` at `$1767`), whether moving characters fight, and
"Old game" against "New game" (`$7526` and `$758E`). The data went from 94 % to 100 % through generators in
`work/gen/` that write one comment per record from its own bytes: the
164 locations, the 30 patrol scripts, the 83 pictures, the texts and the
screens. The parts of the bitmap and colour matrix the game draws into
were excluded one window at a time, and the rest of the command panel,
loaded from tape, was included as authored data.

### Verify

Seven things were tested live: the clock passing 00:00 and counting up
with Kryxix executed, the clock's wrap at 99:59, horned guard `$27`
standing still while every other patrol moved, the demonstration ending
by choosing Quit twice (seen four times), the self-destruct running out
after 256 seconds, the mission summary's texts, and the music's arrows
(a third of a second on the up arrow took the pulse width from 0 to
`$11`).

The checker's sample of 80 comments found 14 wrong (`facts.md`, "The
listing's error rate"). Three of its findings became the best
discoveries: the combat routine fills an eight-entry damage table and
reads only entry 0, so every weapon hits the next location as hard as
its own; the search for enemies runs eight records past the end of the
people; and the portrait roll never copies line 0 of each cell. The
annotation had described all three as working, from the code that
writes each table. All fourteen were corrected, with fifteen more that
said the same things.

### Minisite

The pages are built from sources in `work/page/` by
`work/page/build.py`, which inlines the shared blocks from `blocks.js`
into all three. Three ports are held against the game's own code on the
kit's 6502: `test_pictures.js` (83 pictures), `test_music.js` (twelve
buttons, 72,000 frames) and `test_map.js` (all 164 view windows and the
whole map). The music driver gates each note with an `INC` of the SID
control register, and the first probe, which answered SID reads with 0,
played every note silent; the page and the test use the data bus model
in `site/lib/sid.js`. `test_map.js` failed at first because the map
block uses names another block defines: running `sf-data` and
`sf-picture` first and putting what they give on `globalThis` fixed it.

A `vice_snapshot_save` given a `path` wrote nothing: the call takes a
`name` and writes under `tools/vice-home/` (`tool-vice-mcp`, step 4). The
snapshot it was for was not needed.

## 24 October 2026, the contributor's follow-ups

The contributor asked for four things after the Silver merged: a plainer
standfirst, the title music chained as the game chains it, a guide to
winning that had been checked, and a Play tab. They also asked for
research on the Phantom, Zoff's pet. The same model did the work, in a
cloud container.

### The Phantom

The booklet's mission briefing warns of the Phantom. Steve Cain of
Denton Designs told Sinclair User (issue 40, July 1985, page 58) that it
was a bug in the C64 version, one wrong mnemonic, which they had taken
out. Copies from archive.org were compared with the tape. Beyond's disk
holds the tape's three files byte for byte. The Yak Society (dated 30
April 1985), TBC, Radwar and TCI cracks, the last also on a compilation,
were booted in VICE to `$4000` and their memory compared over the game's
bytes: all hold the same program, and the differences are in screen
memory and the loaders' leftovers. So no copy with the bug was found.
Two more images, a crack signed Tuerk and one called FCG, never reached
`$4000` in seven minutes of running and were not compared.

### A player for the guide

The guide's route was checked by playing it on the kit's C64
(`kit/c64/machine.js`), the game's own code steered through its own
input. `work/walk/bot.js` points the cursor at an icon and presses fire,
and `work/walk/win.js` plays the route in phases, saving the machine
after each. What went wrong on the way, for whoever drives this game's
icons next:

- The main loop works out the cursor's cell once a round of the icons
  (`$76`, `$77`), and an icon under the cursor sets `$78` to `$FF` while
  it waits for fire. Pressing fire before that clicked the icon the
  cursor had just left. Holding fire after `$78` cleared carried the
  press onto the next screen and beamed the wrong person.
- A click while the main loop was busy (a portrait rolling in, the iris)
  was lost; the player waits for a pass at `icon_poll` first.
- A team icon is disabled for a moment after an arrival, and a movement
  arrow is disabled while its character fights.
- A patrol's route is not its script alone: six guards walk chains of
  scripts (`+5` bit 7, the chain in `+6`), and `+8` holds only the
  script walked now. Hunting such a guard by its current script sent the
  team back and forth across the ship. The player now runs a copy of the
  machine on with no input to see where a guard will be, and waits at
  the first place on its way it can reach in time.
- Zoff was missed at the armoury while the player chose Manto and opened
  the objects screen. Making those choices before Zoff runs, with the
  cursor waiting on the beacon, catches him.

A game played that way from the snapshot of a new game won once. The
recorded game for the page is played from the listing's own memory at
`$4000` instead, so that a test can replay it from what the repository
holds: the start copies the KERNAL's vectors from `$FD30`, which the
kit's C64 does not have, and the copy is stepped over: only the
KERNAL's routines use them, and the game calls those only to load or
save. The control menu waits for a
function key, and without one the demonstration starts when the title
tune ends; F3 is held for ten frames to choose the joystick. Replaying the
recorded joystick gives the same game frame for frame. `test_solution.js`
replays it and holds the Solution tab's table of stages to the game.

### The Play tab

The port is in `port/src`, one file to a part of the game, and runs
beside the game's own code in `kit/c64/lockstep.js`
(`port/test/lockstep.js`): from the first instruction with and without a
key, and from the 82 moments of play `port/scripts/gen-states.js` saves
from the demonstration and the Solution tab's game. What went wrong on
the way:

- The interrupt saves 24 zero-page bytes the main program draws with and
  puts them back. The lockstep took the replayed handler's writes of
  them as its own, and the port drew on with the game's pointers. The
  lockstep now gives such a byte back to the port (case 19 in
  `kit/c64/test_lockstep.js`).
- The portrait roll's raster wait exits onto the head of its copy loop,
  and the lockstep stopped there ten times a wait (case 20).
- Long routines (a screen's drawing, the view map, the frame round an
  icon) hand the page's clock back with `{ cycles: 0 }`, so that the
  controls answer while they run. The lockstep counted each as a stretch
  of the game's work and ran the game on with the input of the moment;
  it now passes them over (case 21).
- The page's clock: each routine's own cycles fitted to the game's
  (`port/scripts/fit-cost.js`, `port/cost.json`), the interrupt's
  routines timed alone, and the video chip's stolen cycles charged by
  line. The clock paid for a long routine all at once and ran past the
  end of the frame (34,000 cycles at the iris); it now pays up to the
  frame's end and carries the rest. Over 3,900 frames the
  demonstration's screens and tunes come within 4 frames of the C64's,
  and the cursor is where the C64 has it on every frame of the Solution
  tab's first 3,000.
- Driving the page's own icons in `test_play.js` met the same timing as
  the guide's player: fire counts only once the icon's frame has been
  drawn (`$78` set to `$FF`), the cursor's cell lags the cursor by a
  few frames, and an icon at the screen's edge is reached at the edge of
  its rectangle, two cells a step.

Porting the code meant reading all of it, and 15 of the listing's
comments said something the port showed wrong; they are corrected in
place, and `facts.md` and the How it works page with them where they had
the same claim (the time lock stops the clock's roll and the ticker
too). The port's own notes had names crossed: Kryxix called "the
general", Manto and Maul's gravestone given to Syylk and Sevrina, the
44th kill called the 34th. The memory decides those (the name tokens at
`$81B1`, the records from `$CA0E`), and the notes now follow it.

## 3 November 2026: the Graphics tab

Aaron Bell asked for Graphics tabs on the minisites a human had not yet
edited, following the site's standard for them.

- `graphics.html` plays the three things that move by the game's own
  code on the kit's 6502 over the listing's bytes: the iris
  (`iris_open`, `$45E2`, and `iris_close`, `$4646`) over the attack craft,
  each circle shown after the cycles it takes; the monitor
  (`show_portrait`, `$48B1`) for each portrait in turn, a roll a frame as
  `roll_monitor` (`$49A3`) waits for line `$64`; and the cursor's sprite.
  It then draws all 156 pictures (149 and the seven portraits' bitmaps)
  with `draw_picture` (`$42D9`) on the 6502, grouped, each with its note.
- The iris takes about 73 frames of the 6502's time to open and 94 to
  close, before the interrupt and the video chip take theirs.

## 11 November 2026: the tape's ledger

Aaron Bell asked for a tape reader for the C64's media ledger, and this
tape was the first read with it (`kit/c64/tap.py`).

- `media.json` lists the tape's 12 items: the boot program and its
  header, and the ten turbo blocks. Blocks 6, 7 and 10 are in the listing
  byte for byte, block 1 too, and every byte of block 9 that the listing
  holds is equal. The other blocks are the loading picture and the two
  sets of video registers around it.
- The table in `orientation.md` gave the boot program's addresses as
  `$044E`-`$0617`. The tape's header says `$02A7`-`$030C`, 101 bytes over
  BASIC's vectors, and the table now says so. It also gave the short
  pulse as about 272 cycles; the TAP's byte for it is `$23`, 280.
- The notes called the loader scrambled without having read it. The boot
  program's own code was run on the tape's bytes in the kit's 6502, which
  left the turbo loader in the clear at `$0351`. It agrees with the
  format the earlier run had worked out from the pulses in every
  particular, and adds three: the timer's value, the count of ten blocks,
  and that the `$44` after each block is never read.
- The loading picture was drawn from blocks 2, 3 and 4 as a check, and
  is the picture of `reference/web-tape-loading-title.png`. It is on no
  page (`TODO.md`).
- Block 4 carries 3,072 bytes below the bitmap that nothing uses. They
  were set beside the game's bytes at `$1400`-`$1FFF` and share no run
  of 12 bytes or more with them. What they are stays open.

## 11 November 2026: the loading picture on the Graphics tab

Aaron Bell asked that loading screens and loading music be shown
wherever a game has them, the screen on Graphics and the music on How it
works, as the exception to keeping loaders off the pages.

- `graphics.html` has a third section, the loading picture, drawn from
  the tape's blocks 2, 3 and 4, which the page carries as data.
  `media.json` now answers those three blocks `data` with that page;
  block 5, the video registers, stays the loader's.
- `test_loading_picture.py` holds the page's bytes to the hashes
  `media.json` took from the tape, and the page's decoder to the
  multicolour rule.
- What the section says of the load is read off the loader's code and
  the tape, not watched in an emulator. The loader clears bit 4 of
  `$D011` as it starts (`$035C`) and increments `$D020` after every bit
  (`$03DA`). Block 5 sets `$D011` to `$3B` and block 8 to `$0B`. Summing
  the TAP's pulses at 985,248 cycles a second gives 64 seconds before
  block 5 has loaded, 143 seconds from there to the end of block 8, and
  43 seconds from there to the end of block 10.
- The tape has no loading music: the loader's 163 bytes write to no
  sound register.

## 11 November 2026: the 3,072 bytes below the loading picture

The contributor asked what the bytes at `$1400`-`$1FFF` of the tape's
block 4 are, which the ledger had left as a question in `TODO.md`.

- The first look found nothing. Only 365 of the 3,072 bytes equal the
  game's bytes at the same addresses, no 16-byte run of them occurs in
  any block, and they are not a character set or sprites.
- What gave them away was a byte histogram: most bytes lie between `$40`
  and `$7F`, and seven offsets hold `$FF` in every page. Exclusive-or
  with the game's bytes gave `$40` and `$60` far more often than anything
  else. Counted a bit at a time, six bits of the eight agree with the
  game about nine times in ten, bit 6 is nearly all ones and bit 5
  follows the address's lowest bit.
- A search of the whole game with bits 5 and 6 left out then placed the
  other leftovers: the 24 spare bytes of blocks 2 and 3 are the game's
  bytes at `$0FE8` and `$13E8`, and the first 68 bytes after the bitmap
  are `voice1_effect` with its variables at other addresses. The last
  124 bytes matched nothing and are in `TODO.md`.
- The cause (memory that lost power for a moment) is an inference from
  the pattern of the damage. `facts.md` says so, and the Discoveries tab
  calls it the likeliest story.
- `discoveries.html` gained section 15 with the two fonts drawn side by
  side and the count for each bit, worked out on the page from the 3,072
  bytes it carries and the listing. `test_tape_leftover.py` holds those
  bytes to the tape and the page's figures to the listing.
- `kit/scripts/media.py`'s help still listed a loading picture under
  `loader` after the rule changed; it now reads as
  `kit/skills/core/12-media` does.

## 19 December 2026: the Overview

- The old first page moved to `how-it-works.html` with its section ids, and `game.json` redirects each old `index.html#id` there. A new `index.html` tells the story around the game: Denton Designs, the making, the reviews against the code, the Tuner and the sequels, and others' maps and covers. Its sources and leaves are in `facts.md`, "Overview sources".
- Zzap!64's sound comment ("adjustable tone") matches `music_up` and `music_down` stepping `$1603`. STIL's note that Turrican's tune covers Shadowfire from 0:37 matches the frame where the title ring reaches tune 2.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
