# Robin of the Wood — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## What this run was

A Bronze run on 10 December 2026, started at `kit/START.md` on the
contributor's own machine (Ubuntu 26.04.1, Linux x86_64), on their own
copy. The contributor chose Bronze, allowed the web, and asked to be told
when the branch is ready rather than having the pull request opened for
them. The session named no model, so `game.json` records `unknown`, which
is not a proven model: this game cannot reach Silver until a maintainer
samples it on one.

The first two games offered were dropped: Gauntlet for the C64 was
already Silver in `games/c64/gauntlet`, and the contributor said so
before any work started. The image here is the third choice.

## Tools

`get-vice download` installed the newest release, v4.0.0, 21 MB. It was
linked against `libFLAC.so.12` and `libportaudio.so.2`, and Ubuntu 26.04
ships `libFLAC.so.14` and no PortAudio at all. Both were fetched from
`archive.ubuntu.com` (noble's `libflac12t64` from `main`, `libportaudio2`
from `universe` — the component matters, the `main` path 404s) and
unpacked into `tools/vice-libs/`, which the launcher adds to the
emulator's library path. `check-emulator` then passed 57 of 57, which is
the same figure as the recorded v4.0.0 Linux row.

Rust went into `tools/rustup` and `tools/cargo-home` with the kit's own
contained command, and `regenerator2000` 0.9.20 compiled from crates.io
in six minutes fifty seconds. Nothing was installed outside the clone.

## The boot

`vice.reset()` then `vice.autostart()` on the `.T64`: the cracktro at 25
seconds, a keypress, then the trainer menu. `CR` left it and the title
picture drew.

**Wrong turn.** The title picture was taken for a screen waiting on a key
and left alone for twenty seconds, twice. It was waiting: a `space` was
what moved it on, and the game's own menu (`1 keyboard … 4 start game`)
came after a blank screen the run had mistaken for a crash. The lesson
worth keeping is the one `10-orient` already gives — hold a key far longer
than feels sensible — and its other half: a screen that does not move is
often a screen that has not been answered.

## The reading

The vectors were read the obvious way first: `$0314` held `$5414`, which
disassembles as graphics, and the run nearly concluded the vector was
garbage. It is: at play `$01` is `$05`, the KERNAL is banked out, and the
processor reads `$FFFE`/`$FFFA` instead. `$8CCC` disassembles as a real
handler. Reading page 3 first cost ten minutes; reading `$01` before the
vectors would have saved them.

Three routines came out of the handler: the joystick decode at `$408A`
(port 2, not the port 1 C64-Wiki says), the voice-3 effect at `$A62B`,
and the pacing routine at `$A0F2`.

The tape's single file does not sit at `$0801` in the snapshot: 311 of
its 38,817 bytes are equal anywhere. So the loader unpacks it, and where
the program lives is the next run's first question.

## What was not done

Annotation stopped at three routines, because Bronze is defined as
"coverage below 100 %" and stops after `40-sweep`. No comment was sampled
and no page was written beyond the header and what the run learned.

## The controls, and two wrong turns

The session carried on past the commit to settle the input half of
`features.md`, and the first attempt at it was wrong twice over.

**Wrong turn: the wrong bit order.** The test held `0b00001` as "right",
`0b00010` as "left", `0b00100` as "down" and `0b01000` as "up", which is a
guess about the emulator's numbering and not the machine's: on `$DC00`,
bit 0 is up, bit 1 down, bit 2 left, bit 3 right. Every label in the
result was therefore shifted by one line, and the numbers made no sense:
"right" moved a sprite up, "up" moved it right. An hour went into
suspecting the sprite registers, the VICE tool and the game itself before
the labels were checked. The lesson: read the machine's own bit order out
of `c64-reference` before naming a joystick line, and when a decoded
value moves a figure in an unexpected direction, suspect the test first.

**Wrong turn: reading a picture as input.** The previous attempt took a
screenshot after each press and compared file sizes, on a game over
screen that returns to the menu on its own after ten seconds. Port 1
appeared to "work" because a menu appeared a few seconds after a press.
On a live machine, compare a decoded variable or a sprite position, and
screenshot only to confirm.

**The thing that made it possible: getting Robin out of the way.** The
start position is on the path where the guards shoot and the hedgehogs
walk, and the run had already ended on the game over panel once by
leaving him there. One press of up puts him on the upper bank, where the
picture does not change at all across twelve seconds. From
`work/play-safe.vsf` every measurement above was repeatable, and the
emulator could sit still while a script or an agent thought. Do that
first, in this game and in any game that walks its player through
danger.

## What the controls turned out to be

Port 2, all five lines, decoded into `$33` as 1 up, 2 down, 4 right,
8 left, 16 fire. Robin walks 26 pixels a press vertically and 50
horizontally, and a press through an edge flips the screen: the forest
is flip-screen, and the screen he left came back when he walked the
other way. Fire drops his pose four pixels and does nothing else that
was seen.

The video chip answered the screen question in a way the TODO did not
expect: play is a multicolour bitmap (`$D011` `$3B`, `$D016` `$D8`,
`$D018` `$19`), so `$D018` names the bitmap at `$2000` and the colour
matrix at `$0400`, not a character set. The `video` block stays empty
until the menu's text screen is snapshotted.

## The screenshot, and the figure in the corner

The page's first play picture was taken with Robin dying or dead out of
shot, and it was captioned as him: the face and the number beside it at
the bottom left are the lives counter, painted into the bitmap, and no
caption can make them the player. So the picture was taken again, from a
run that put him somewhere the game's creatures cannot reach him first.

The one thing that made it possible was doing the whole boot and the
first presses in a single script (`work/run_safe.py`). The start
position is on the path, and every look taken between "4" and the first
press of up costs him: an earlier attempt in this session stood at the
start while the pictures were being read and ended on the game over
panel. Up twice, then idle, then shoot. Ten minutes later he was in the
same place.

Two runs booted to play ten seconds apart drew the same screen, so the
first screen of play is fixed and not rolled. That was worth checking
before writing a caption that claims to show the first screen.

Chasing a clear picture meant measuring where the sprite lands in the
screenshot, which is worth writing down because it cost time: the VIC's
sprite x is not the screenshot's column. The visible area starts 32
pixels in from the left, the VIC's own starts a dozen pixels in, and the
left of a sprite cell lands at VIC x + 8, not + 32. A template match of
the sprite's bitmap against the frame is what settled it.

## The hand-over

The run carried on to the TODO's first item: find the loader's hand-over
and save `work/entry.vsf`. Reading the file before touching the emulator
was what made it quick. Its first bytes are `10 SYS 2059`; `$080B` copies
256 bytes from `$9ED3` to `$00F0` and jumps to `$014E`, so the depacker
runs from the zero page and its bytes are in the file at `$9ED3`. A
linear disassembly of that block found the tail at `$0146`: `LDA #$37`,
`STA $01`, `CLI`, `JMP $0820`.

**Wrong turn: the first hand-over taken for the game.** A stopping
checkpoint on `$0820`, 15 seconds after the autostart, caught a real
hand-over and saved it. The image looked right — code where the file's
bytes were not — and it was not the game: `$408A` and `$8CCC` held none
of the routines the play snapshot has there. The tell is cheap and this
file records it: compare the candidate image with the play snapshot at
an address the run has already read, before believing it.

**Wrong turn: the snapshot folder's names.** `vice_snapshot_save` writes
into `tools/vice-home/config/vice/mcp_snapshots/`, and a second save
under a name already used does not replace the first. The next capture
picked "the file whose name sorts last" and copied the *old* image back,
so a correct stop at `$4000` looked like the start-up again. The sizes
gave it away: 193,157 bytes against the play snapshots' 193,128. Take the
newest by modification time, and name a capture for the state it holds.

What found the second layer was one store checkpoint on `$8CCC`: the copy
that puts the game in place writes that address, and it stopped the
machine inside a copy loop at `$0181` whose tail at `$0173` is `JMP
$4000`. A stopping checkpoint on `$4000` then caught the game itself, and
`$4000` is `JMP $8C7D`. Three captures, one from a full power-on with
`work/entry_from_power_on.py`, are byte-identical, so the recipe in
`orientation.md` rebuilds it exactly.

Building the listing again with the hand-over as `--entry` changed one
thing: it named 88 stretches of loaded data (42,443 bytes) the ledger
counts as nothing. Building it *from* the hand-over instead was rejected
on evidence: it changes 260 records, all of them variables, which then
hold the loader's leftovers rather than the values the run has measured
and documented — and no commented or named record changes either way.

The one thing left over from this leg is a defect the hand-over explains:
the ledger's 96-byte code block at `$080B` is the release's front end,
walked from the file's `SYS` target, and the play snapshot holds sprite
bitmaps there, so the listing shows `00 brk` 96 times. Re-seeding the
disassembly from `work/entry.vsf` is the fix, and it is the first item
under `TODO.md`.

## The block at $080B

The ledger typed `$080B`-`$08A0` as the game's code, and the Source tab showed
it as 96 `brk` records, because the play snapshot holds zeros and sprite
bitmap there. Two measurements settled it. A counting checkpoint (exec, never
stopping) on the range saw no hit in 30 seconds of play, where the control on
`$4000`-`$40FF` saw 9,377 in five. And the bytes are not code at play at all:
zero to `$087F`, sprite bitmap from `$0880`, copied from `$3746`-`$379F`.
`game.json` now excludes the range, with the reason; the listing shows one
256-byte gap in its place.

**Wrong turn: a hit count without the bytes it hit.** Arming the same
checkpoint on the range *before* the game starts gave 938 hits in 15 seconds,
which read as "the game calls a routine here about once a frame". It does
not: 233 of those came from the copy loop the front end keeps at `$0820`
(`LDX #$E9`, `LDA $0832,X`, `STA $00FF,X`), run once when space leaves the
title picture, and it is what copies the 233-byte copier down to `$0100`
before the game is put in place. The count was right and the reading was
wrong, because the bytes at that address were a different program by the
time the count was read. Read the bytes at the moment of the hit, or time
the window the count covers.

That stub is also one more answer: what the space at the title does is now
settled, and how the trainer menu and title themselves arrive is not
(`TODO.md`).

## The cracktro's key

The last live question in `TODO.md` took one run to settle. A store checkpoint
on `$0820`, the address the next stage lands on, was stopped by the writer at
`$010B`: the cracktro's key wait at `$08AB` (`$DC01` against `$EF`) leaves,
re-initialises the KERNAL (`$FF81`, `$FDA3`, `$FD15`), copies 128 bytes from
`$0BEF` to `$0100` and jumps there. Those 128 bytes move 59,134 bytes,
`$0D20`-`$F41D`, down to `$0801`-`$EEFE` a page at a time and jump to `$0810`,
which is a BASIC program (`1991 SYS 2064`) that copies 160 bytes of its own
helpers to `$0197`.

Two checks made it a fact rather than a reading: a stopping checkpoint on
`$0810` caught the state the new stage begins in, and against that image the
block matched on all 59,134 bytes while the relocator matched on 126 of its
128, the two others being its own incremented operands at `$0107` and `$010A`.

**Wrong turn: comparing against a snapshot taken later.** The first comparison
used `work/menu-stage.vsf`, saved 38 seconds after the same transition, and
found 62 of 3,584 bytes equal. Nothing was wrong with the copy: the program
had been running, and overwriting its own low memory, for those 38 seconds.
Compare with the state at the stop, and keep a snapshot of it
(`work/after-reloc.vsf`) rather than reusing one taken for another purpose.

What the store checkpoint is worth, in one line: it names the code that writes
an address, which is the shortest way to find a loader whose location nobody
knows.

## Naming the data, and the music that was not there

The next item was the 88 stretches of loaded data outside the ledger. The tool
that made it a morning's work rather than a week's is a *load* checkpoint: arm
it over a range, let the game run, and the PC at the stop names the code that
reads it. Twelve ranges, four seconds each, and seven of them named a reader.

`$A275`-`$A5B2` was the surprise. It stopped in the music player at
`$A12B`, and the player is real: voices 1 and 2, notes from a table the code
repoints by writing its own operand (`$A307` at the hand-over, `$A4F3` at
play), frequencies from `$A1A7`/`$A1F4`, stepped against the counter at `$4D`.
The earlier run had looked for a music routine and concluded there was none,
because the block it lives in (`$A083`-`$A19A`) was only ever read as "four
routines the interrupt handler calls".

**Worth keeping: a self-modified operand hides a reference.** A search for
`$A307` finds the instruction, but a search for `$A4F3` finds only the patched
form, and neither finds the table the *next* stage will use. Where a routine
writes into its own instruction, the refs search answers about one version of
it, and the snapshots at different stages disagree.

The other finding worth the next run's time: five of the twelve largest
stretches (16,766 bytes) were read by nothing in four seconds of idle play.
Idle play is not a sample of the game: a screen change, a death, a level or a
tune may be the only path to them, and a run that wants them has to walk the
game rather than watch it.

## The fight

Fire was said to change Robin's pose and nothing else. The contributor, watching
the game, reads the pose as a staff swing, and that is what the code shows: an
attack animation, not a projectile.

Finding it took two cheap steps. The first was a store checkpoint over the
sprite registers and then over the sprite data — and the *first* writer of
`$0830`-`$087F` is not the fight at all, it is the generic copy that refreshes
the figure from `$BBBB` (`$9E19`). **Wrong turn: believing the first store
hit.** A store checkpoint says what writes an address, not that the address is
where the thing you are looking for happens; the hit has to be read.

The second step was a byte-pattern scan of the game image for instructions that
consume `$2F`, the combined input byte: `A5 2F 29 10` is `LDA $2F` / `AND #$10`
/ …, and one site stood out in a typed code block, at `$9878`. From there the
chain is plain: `JMP $9AC0`, bounds check, grid snap, an animation stepper
patched in from a table at `$9AB8`, `$AA` stepped 4 to `$0E` with a frame every
six interrupts, frames from `$83C9`, and a XOR of 16-byte rows into the bitmap
at `$9DBF`.

What settled "no projectile" was the negative from the sprite registers rather
than any code: enable, pointers and positions never change while the swing
runs. Where a run is about to claim a graphic does not exist, that is the
measurement to make.

## The count, and the thing that draws it

The fight left two questions: what sets `$A9` (the weapons) and `$D7` (the
count), and what the attack's call to `$C7C0` actually draws. Both fell out of
one kind of search and one piece of arithmetic.

**The search that worked: byte patterns, not a linear sweep.** A sweep that
decodes every address and keeps the operand finds 93 references to `$87` and
almost none of them real, because two thirds of the image is data read as code
and every false start shifts the instruction stream. Searching instead for the
two or three bytes that *write* a zero-page address — `85 A9` is `STA $A9`,
`C6 D7` is `DEC $D7`, and the indexed and absolute forms beside them — gave a
short list, and the list was the answer: `$A9` and `$D7` only ever move in the
pickup routine, in the swing, and in three clears that sit beside each other.

**Wrong turn: taking a call for the caller's reason.** `$9B33` calls `$C7C0`
straight after `DEC $D7`, and an earlier run read that as the attack drawing
itself into the bitmap — `facts.md` said `$C7C0` "fills `$3A90` upward". It
does not. `$C7C0` writes four 24-byte rows of a *table* at `$C760` into four
bitmap rows and returns early when `$D7` is zero; the swing calls it because
the swing spends a charge, not because the swing draws. Reading the routine
rather than its call site is what showed it, and the check that settles the
question is arithmetic: `$2000 + 168 * 40 + 80`, `$0400 + 21 * 40 + 10` and
`$D800 + 21 * 40 + 10` are `$3A90`, `$0752` and `$DB52`, one place in the
bitmap, the screen and the colour matrix — twelve character cells at rows 21
to 24 and columns 10 to 12.

**What made it a fact: the empty case.** `$D7` is zero in all three play
snapshots, and the 96 bytes those four rows name are zero in all three, while
the table at `$C760` is not. The code says the copy is skipped at zero and the
snapshots say the area is blank: two independent statements of one thing.
The same check found the loose end worth keeping — the twelve colour cells
read `$01`, `$86` and `$B8`, not the `$09` this routine writes, so the
picture's own colours land on the cells afterwards and whether the indicator
survives that is not established.

The rest of the pickup came from reading `$C5FB` from its first instruction:
`$40` names the object, `$42`/`$43` bound Robin's x and `$35`/`$46` his y, the
object's three cells are cleared from both memories, and then `$40` decides
what is handed over — one to `$5D`, which stops at nine, or ten into `$D7`.
That is how `$5D`, a byte nothing had named, turned out to be a capped counter
the pickup moves.

## The shop, and the entry that was off by one

The contributor remembered two kinds of arrows and a weapon that improves, and
asked for the progression to be evidenced. It is in the code, and the shape of
it is a chain of three gates that each refuse unless the one before has been
passed.

**The counting byte that gave the chain away.** `$CCF2` (the magic arrow) tests
`$A9 & $03` against `3` before it will sell anything, `$CCA4` (bit 1) tests
*bit 0 set and bit 1 clear*, and `$CDF8` (bit 0) tests nothing but bit 0. Three
routines, one after another, each refusing on the state the previous one
leaves: reading them in address order would have been luck, but reading them by
their shared prologue — Robin's `$88`/`$87` against the Ent's `$20`/`$21`,
`JSR $CD6F`, a scan for three entries of type 4 in `$1C84` — is what made them
one shop with three counters. All three are called every frame from `$8EB7`,
`$8EBA` and `$8EC0`, so there is no menu: standing there buys.

**Wrong turn, corrected: the stepper index.** Last session's `facts.md` said
`$AA` = 8 patched the swing's stepper to `$75A5`. It does not: the index is
`($AA >> 2) & 3`, so `$AA` = 8 gives entry 2, `$9EDB`, and `$75A5` is data a
few entries past a four-entry table. The tell was that `$75A5` disassembles as
`rol a` / `sta $66AA,y`, and a stepper does not start there. The lesson is the
one the ledger already teaches about tables: read the indexing arithmetic
before reading the entry, and check every entry of a table whose length is
implied by the code — this one is four words, and the three attacks use three
of them.

**What settled "two kinds of arrows":** `$D7` and `$D6` behave differently in
a way no name could fake. `$D7` is decremented by the swing (`$9B31`) and read
by the indicator (`$C7F7`); `$D6` has exactly one write in the whole image,
`INC $D6` at `$CD2A`, and no store or decrement at all. A counter that only
goes up, tops out at three, costs three sacks a piece, needs both weapons, and
ends the game at one place in the forest is the magic arrow; the ten that the
same shop sells with bit 1 and that a swing spends is the quiver.

**What was not found, and should be said plainly:** nothing makes an arrow
travel. The three steppers are one routine with three ends, they redraw the
figure through `$9DBF` and restore the picture from `$1B94`/`$1B9E`, and the
only spatial work on the path turns Robin's own position into a cell. If the
ordinary arrows fly in the finished game, the code that flies them is not on
the path this run read, and `TODO.md` says so rather than guessing.

## What hurts him, and what cannot

The contributor's memory said hedgehogs and soldiers' shots hurt, and
touching a soldier does not. The code answers the last one flatly and
refuses the other two.

**The negative that was easy to trust.** `$D01E` and `$D01F` — the video
chip's sprite collision registers, the first thing anyone reaches for — are
never read anywhere in the image. The one comparison of a creature with him,
the column match at `$BA70`, sets a flag at `$1D0B` and costs no energy. A
search for writes to `$D001`-`$D00F` found only six sites, and they are his
two cells and three creature pairs. So no sprite can
hurt him by touching his sprite, whatever it is drawn as, and a soldier's
sprite passing through him is harmless by construction.

**Where the hurt actually lives.** Following `$F7`, the energy, found four
writes: the new game, the life reset, and one subtraction of five. That
subtraction has one caller, a cell test called once a frame from the player
update, and the test reads a cell's colour nibble and calls it harmful when
it reads `1`. Two of the four cells are tested twice, and the two duplicated
comparisons are the shape of the routine rather than a bug with an effect.

**Wrong turn, twice, on the same address.** The row table at `$976D` holds
`$D800`, `$D828`, … and I read that as the colour matrix, then found code
where the matrix should be, then read the table as pointing into hidden RAM
and the `$D000`-`$DFFF` region as a private cell grid. The snapshot settles
it: the CPU port byte in the C64MEM module reads `$05` at play, so the I/O
area is banked *in* and `$D800` really is the colour matrix. The code bytes
there are what an earlier stage left in the RAM the chip covers, and nothing
reads them at play. The lesson is the cheap one: read the port value out of
the snapshot before theorising about which memory an address means.

**What the cells say.** The `1`s are in 63 cells of the play screens, and 45
of those cells hold `%11` pixels — so the code is a colour the picture
actually shows, not a marker written into an unused nibble. Nothing in the
image writes a `1` into a colour cell: the writes carry `$00`, `$0F`, `$2F`,
`$30`, `$89`, `$1B` or a table's byte. So the harmful cells come with the
level's art, which makes the hedgehog a plausible painted hazard and leaves
the soldiers' shot without a mechanism, since a shot would have to paint a
cell to hurt. `TODO.md` says so, and says it is open.

## The picture library, and the map behind it

The next session picked up the first open item in `TODO.md`: the 9,606 bytes
at `$5419`-`$799E` the listing named as loaded data and nothing explained.

**The search that worked: find the table, not the bytes.** A scan for
sixteen-bit words that land in the region found nothing useful — the region
is 9 KB of near-random bytes and every offset produces "pointers". What
worked was the other direction: scan for *runs* of words that land in the
region and increase, which is what a pointer table looks like and what noise
does not. That found `$43BC`, 85 words pointing at `$4466` and up.

**What made the block lengths certain.** A record's first byte splits into
two counts, and the code at `$9025`-`$90E1` reads them as the bytes in a row
and the rows. Guessing the header length two ways and testing both against
the 81 boundaries between blocks gave one rule that lands exactly on every
boundary — 81 of 81 — which is a much stronger statement than "the records
look regular", and it is what the facts rest on. The rule is the low nibble
of the first byte as rows and a colour byte telling a three-byte header from
a longer one.

**The wrong turn: reading the renderer as a screen loader.** `$8FC0` reads
`$64`/`$65` and composes with three self-modifying loops, and I spent a long
time on the arithmetic of its destination before noticing the destination
was not the question. The question was what the *bytes* are, and for that a
store checkpoint is quicker: arm `$2000`-`$3F3F`, walk, and the first stores
come from `$91A1`, `$91A4`, `$91A7` — the loop right after the composed
buffer, one byte a store. One checkpoint replaced an hour of arithmetic.

**The turn that paid twice.** Looking for what reads `$5E`, the block number,
found `$9011`; looking for what *writes* the screen's number `$89` found one
site, `$921D`, and that routine reads a table at `$E9C0` indexed by `$88` and
adds `$87`. That is the level map, 16 by 20 bytes, in the RAM under the
KERNAL from `$E9E8`; the 41-picture table at `$1294` and its lists from
`$E000` came out of the same read. Two questions in `TODO.md` closed by
following one store.

**What was not settled, and is now said plainly.** `$682D`-`$737C` and
`$7585`-`$799E` are read by code, so they are not unused; what each reader
draws is not known, and `facts.md` gives the readers and not a guess. The
two `$FF` cells of the map would index past the picture table, and the
different path the last four rows take at `$9222` was not followed.

**What it cost.** Coverage went from 5.0 % to 29.8 % — 2,047 of 6,860
bytes. Most of that is one comment at `$4466` reaching a kilobyte under the
ledger's rule, not a kilobyte of work; the honest note is in `TODO.md`, with
`choplifter` as the example of what a picture library described properly
costs. The lesson worth keeping: a pointer table is found by the shape of a
run of pointers, and a renderer's destination is found with a checkpoint,
not with arithmetic.

## The stub the release walks past

The next item asked whether the BASIC line `0 SYS 2061` and the copier at
`$080D` are the original release's own loader, carried in and never run.
The answer is yes, and the evidence is internal: the pieces only fit each
other once they have moved.

**The check that made it a chain.** `$080D` copies its own seven pages to
`$F900` and relocates 187 bytes to `$033C`; the relocated code swaps
`$CA00`-`$CFFF` with `$F900`-`$FEFF`. The start-up at `$0900` calls
`$09EB` and `$09F6` — addresses that only exist because the same swap
brings them in as `$CBEB` and `$CBF6`. A stub written for the crack would
not address its own neighbours through the layout it is about to create, so
the chain is the game's.

**The measurement that settled "never run".** Comparing the hand-over's
image against play at an offset of `$3600` gave 12 differences in 1,280
bytes, every one of them a byte the code reads and writes as it runs
(`$4020`/`$4021` are the entry's own counter). That is the release's own
placement of the same image, and the `JMP $8C7D` the facts already recorded
at `$4000` is its first instruction there. The original's chain would have
put that page at `$CC00`.

**What stayed open, and why it is written down.** The vector the start-up
writes is `$CC07`, which under the original's layout is four bytes past the
image's entry and is not the start of a handler; `$0837`-`$083B` and
`$08F7`-`$08FF` decode as nothing, so the low pages are not one routine. A
single release cannot tell whether Odin shipped exactly this. Both are in
`facts.md` rather than smoothed over.

**Cost.** No coverage moved: this is prose about bytes the ledger already
counts, so `symbols.json` and `listing.json` are untouched and no export was
needed.

## The cup that was a number

The contributor read `facts.md` and said what a picture could not: the
shape beside Robin's head at the bottom left is not a cup, it is the
number of lives left, and "cup" is what the opening three looks like
when the screen is small.

**Why the eye was fooled.** The numeral is not text. It is a 32-byte
picture copied into the bitmap, eight multicolour pixels across and
drawn in three tones, and it is cut in two: half goes to one character
row and half to the row below, so it straddles the boundary and reads as
a single object only at play size. Rendered as bit pairs and read that
way, a shaded three has a bar on top, a bar across the middle and two
lobes below — a goblet with a highlight.

**The check that settled it.** The table `$F0D4`, already known from the
magic-arrow display, holds ten pointers 32 bytes apart. Decoded as
8-by-16 multicolour pictures all ten read as the digits nought to nine,
one a plain bar with serifs, seven a bar with a tail, four a stroke with
a crossbar. `$C6CA` then indexes that table with `$5D`, the lives count,
and copies the result to `$3BC0` and `$3D00`; the paused machine with
`$5D` at three holds entry three, `$F488`, at exactly those addresses.
Code, data and the live machine agree, which is what makes it a fact
rather than a better guess.

**The arithmetic that had been wrong.** `$3BB0` had been read as two
scanlines above `$3CF0`. A row of the bitmap is 320 bytes, `$140`, and a
character cell 8; `$3BB0` is row 22 column 6 and `$3CF0` the same two
cells one row lower, so the pair is one 16-by-16 picture and not a pair
of lines. That was why a render of the panel had shown nothing.

**The call that showed it.** The paused machine then ran the routine by
hand, which is cheaper than playing until a life is lost: a `JMP` to
itself written at `$02A7`, the return address `$02A6` pushed, and `PC`
put at `$C67B` with `$5D` at two. `$3BC0` and `$3D00` took entry two,
`$F468`, and the screenshot showed a two where the three had been.

**What it opened.** The 48 bytes of the panel's neighbour, `$794F`, are
an arrow lying along the row, and `$C705` copies it once per magic arrow
held; the numeral table prints the magic-arrow count at the top right
and the two counters at rows 11 and 14 from `$4162`'s decimal digits.
The panel's four pictures and the three routines that repaint them are
in `facts.md`, "The status panel".

**Cost.** No coverage moved: this is prose about bytes the ledger already
counts, so `symbols.json` and `listing.json` are untouched and no export
was needed.

## Counting what the listing does not count

The next item in `TODO.md` was the 89 stretches the listing still names as
data outside the ledger, 39,890 bytes. Describing each one by reading it
was not the first move: the question "does the machine ever touch these
bytes, and how" is one checkpoint answers for all of them at once.

**The measurement.** A counting execution checkpoint over each stretch,
then a counting *load* checkpoint over whichever ran nothing, each held
through play from the safe snapshot with the stick moved — walk, climb,
fight. The answer splits the 39,890 bytes: 10,882 run as code (15
stretches), 23,148 are read and never run (12), and 5,860 are neither (62).

**Two ways the first attempt was wrong, both tool traps.** Arming 89
checkpoints at once starved the emulator, so several stretches came back
quiet that later proved busy. And arming on a *running* machine misses
the read that matters most: the first screen redraw happens in the frames
right after a snapshot loads. Pausing before the arm, and ten checkpoints
at a time, turned four "not identified" stretches into code and moved
`$4866`-`$5413`, the picture blocks' tail, from silent to read.

**What it bought.** The four biggest data stretches now have a named
reader: the sprite graphics at `$800E`-`$8CC1` (`$9A01` copies 96 bytes
from `$8189` to `$0820`), the blocks behind the table at `$69ED` in
`$5419`-`$737B` (`$B9C2`), the picture blocks' tail, and the screen data
at `$E000`-`$F8FF`. The 62 silent ones came back silent a second time,
with a longer drive that walked Robin off two screen edges, which is what
lets `facts.md` say the machine did not touch them in twenty seconds
rather than that nothing can.

**Cost.** Still no coverage moved: this names what the ledger leaves out,
it does not add to it. `facts.md`, "Data the ledger does not count".

## The 4 KB that was not there

`TODO.md` had carried `$D000`-`$DFFF` as 4,096 bytes of RAM under the I/O
area that no decoded instruction wrote to, with the question of who did.
The question dissolved on the first read: `$01` is `$15` at play, so the
range is not RAM at all. LORAM on, HIRAM off, CHAREN on leaves the I/O
visible, and the dump is the register file — the VIC's registers mirrored
byte for byte every 64 bytes through `$D3FF`, the SID's every 32 through
`$D7FF`, colour RAM, the two CIAs, and zeros where `$DE00` and `$DF00`
answer nothing.

**What kept the question alive.** The file was in `game.json` as
`coverage.exclude` with the reason "not identified", and the zeros and
`$FF`s in the dump read as a buffer's remains once the range was assumed
to be memory. The one measurement that settles it is the mirror: 64 bytes
of VIC registers repeated byte for byte 16 times, and 32 bytes of SID
registers repeated 32 times, cannot be a buffer anyone wrote.

**The other half.** The game's own code has one `STA $01`, at `$8CBE`
(the image's three others are in the release's loading stages), and it
clears HIRAM and sets LORAM while leaving CHAREN alone — so the I/O is
never banked out and the RAM underneath is never addressed. The
`game.json` reason now says that instead.

## The soldiers were shooting all along

The contributor watched the automated play and said what the notes denied:
soldiers fire, fast, in the direction they walk, with a sound; a staff blow
kills one outright; hedgehogs take no harm.

**What the code says.** The shot is one byte of the bitmap. `$B825` reads
the byte at the slot's pointer, exclusive-ORs it with `$FF` and writes it
back, so the same routine draws and erases it; the pointer starts at
`$2F00` plus the firing creature's column times eight, which is row 12,
the row of the path, and is why the shot crosses the screen along one
line. `$B775` starts it when `$4003 & $0F` reads zero and nothing is
already in flight, `$B847` walks it a character cell a frame to the edge,
and `$5A` takes `$89` for the sound.

**The part the earlier pass could not have seen.** The notes said nothing
wrote the colour `1` that the cell test reads as harm. The shot does:
`$B825` stores `$ED` into the colour cell it occupies, `$ED` being 1 at
every draw, and the cell behind it is restored from the byte saved in the
slot's record. A shot hurts by painting, which is why no sprite collision
was ever needed.

**Checked live, not read.** Counting checkpoints from the safe snapshot
with the stick worked and fire used, 25 s: `$B775` 45 starts, `$B847`
3,441 steps, the colour cells of rows 12 and 13 written 1,484 times, and
`$B7CD` — the other creature kind's firing entry — never. So one kind of
creature shoots and the other does not, which is the first thing found
that distinguishes them.

**What it did not settle.** Which of `$BA90`'s two branches a staff blow
takes. The second branch never ran in 25 s, and nothing in the image
writes the `$A9` the first one tests for, yet `$BADC` and `$BB1E` ran 193
and 187 times, so something reaches the counter at `$1D0B` that the
disassembly does not show. The contributor's hedgehog fits either answer:
a creature the blow test skips, or a cell painted into the screen, which
would be hurtful and unhurtable at once. Both are in `TODO.md` rather than
guessed at.

## The corpse

The notes called the 24-byte picture a struck creature leaves "the
creature's removal", which says what happens to the slot and nothing
about what a player sees. The contributor, watching the automated game,
said what it is: a killed soldier stops dead, falls over, and its corpse
lies there until Robin walks off the screen.

The code agrees on all three. `$B2E3` reads the counter at `$1D0B`+slot
before the walk update and jumps past the whole move, so a struck
creature stops where it stood; `$BADC` steps the counter and draws the
fall from the pictures the table at `$69D7` names; and at 7,
`$BB1E`-`$BB90` copies `$F788` and `$F7A0` into rows 12 and 13 at the
dead creature's column with the cells `$9A` and colour RAM `$0F`. It is
bitmap pixels, not a record, which is exactly why it outlives the
creature: only redrawing the screen removes it, and that is what happens
when Robin leaves.

**The lesson.** "The creature's removal" was true and useless: it
described the data structure and hid the thing on the screen. Where a
routine paints a picture into the bitmap, the notes should say what the
player sees, not which record stops existing.

## A count that was read as a kind

The census of combat routines gave `$B775` 45 hits and `$B7CD` none, and
the notes were changed to say that one kind of creature shoots and the
other does not. That was an inference from a count, not from the code,
and the code says something plainer: the two entries are the **two
directions**. `$B2E8` reads bit 0 of the creature's `$1BAA` to decide
whether to walk left or right, and `$B468` reads the same bit to pick
between the two firing routines, so a creature walking left fires from
`$B775` and one walking right from `$B7CD`. The counts said only that
every creature which fired on that screen was walking left.

**The tell, in hindsight.** `$B775` marks bit 6 of the shot record and
`$B7CD` marks it clear, and `$B847` reads exactly that bit as the
direction. Two routines that set the same variable's direction flag are
not two kinds of anything. Worth remembering: a zero in a hit count is
evidence about the play, not about the code.

## What a count of the corpse means

A second drive, 40 s with the fire button worked, gave `$BADC` 519 hits
and `$BB1E` 519 more — and no attack at all (`$9BF9` never ran), which
was the useful part: `$BADC` and `$BB1E` together do not count kills.
Once a slot's counter stands at 7, `$BADC` falls straight through to
`$BB1E` every frame and repaints the corpse, so the pair measures a
corpse standing on the screen. The earlier 193 and 187 were one or two
dead creatures, not seventy.

The same drive never started an attack, which says the fire presses in
that plan did not take: worth knowing before reading any count of
`$BAA8`/`$BAD4` as "a fight did not reach this branch".

## Looking for the hedgehog's painter

The contributor's lead — a hedgehog turns the scenery brown as it passes
— says it is a routine writing colour cells, since nothing else can
recolour scenery. The obvious instrument is a diff of colour RAM over
time, so `work/cells3.py` samples rows 11-13 every 120 ms on a paused
machine and prints every changed cell with its old and new value.

**It did not work, and the reason is worth writing down.** Whole rows
come back alternating `$20` and `$00`, or `$25` and `$05`: two
populations that differ in the high nibble only, nine flips in five
seconds across every column of the row. That is either the game flashing
a whole row's mc01 colour between visible and black, or the CPU port
switching under the read so that `$D800` sometimes answers as colour RAM
and sometimes as the RAM behind it. Reading `$D800` on a running machine
cannot tell those apart, and a paused read cannot either while the pause
lands at different points in a frame.

**What it leaves.** No colour-RAM sampling until the two populations are
explained. The store checkpoint the item now names is the right
instrument: arm it on the three or four cells that go brown, on a screen
that has a hedgehog, and the PC at the stop is the painter.

## Sprite 0 was the hood

The item said sprite 0 carries only its last three rows and asked what
they draw and what writes them. Both answers were one read of the
snapshot and one of the two store sites: the three rows are the top of
Robin's hood, and two routines write the window — `$99F3`-`$9A0A` copies
96 bytes of standing figure to `$0820`, and `$9E17`-`$9E22` copies 128
bytes of the attack's frame to `$0800`.

**What made it look strange.** Ninety-six bytes is not a whole number of
sprite rows from `$0820`, and `$0820` is not where a sprite's data
starts. Both are true because the figure is byte-shifted into the
two-sprite window rather than aligned to it: what a player sees as one
figure is a 96-byte shape starting two thirds of the way into a row, with
whatever falls above it zero.

## The two branches of the death test, and what they are not

The item asked which of `$BA90`'s branches a staff blow takes. The answer
is neither, and the way there corrected two readings that had been in
`facts.md` since before.

**The readings that were wrong.** `$BA70` was said to call `$BA90` "for a
creature on his row", and `$BA90`'s first branch to test "the colour cell
at the creature's column in row 12". Neither word is right. `$87` is the
map's *column*, so the gate is a map-column match; and `$05E0` is
*screen RAM*, the play row's cell codes — the game is in multicolour
bitmap mode (`$D011` = `$3B`, `$D018` = `$19`, bitmap at `$2000`), so
screen RAM is free for the game to keep its 12-row terrain map in, and
`$05E0` is row 12 of `$0400`, the same cells the bitmap holds at
`$2F00`. Reading `$05E0,y` turned up ten `$A9` codes on one screen, two
columns by five rows, written by nothing in the image: a terrain code,
not a colour.

**The measurement.** Three swings with a creature in Robin's map column
and one to three cells away, `$BA90` running all the while (280 counts
over a 40 s drive), took neither branch: `$BAA8` and `$BAD4` never ran
and no counter moved. `$DF` stayed zero at every 12 ms sample, and the
launch at `$9BF9` was never reached — a swing in this state (`$A9` = 0)
runs `$AA` from 5 to 8 and `$A8` back to 0, with no flying object in it.

**What the branches are.** Following `$DF` showed it is not "an attack is
running": `$9BF9` raises it when an object is launched, `$9866` gives
that object priority over the swing, `$9C0D` and `$9BB7` step it one cell
a frame by exclusive-ORing the cell's eight bitmap bytes at `($AB)`, and
`$AD` — the byte the death test compares against a creature's column — is
that object's column; reaching column 40, or dropping below 0, clears
`$DF` and the object is gone. So the death test is a creature standing in
`$A9` terrain, or a creature in the path of something thrown.

**What is still open.** Where a connecting blow kills. The contributor
saw soldiers die to one hit, the melee path still reads no creature
position and no collision register, and the next places to look are the
`$1BCD` twin of the same test at `$CE9C` (it sets `$FB` and no counter)
and the strike's own bitmap write at `$9DBF`.

**What `$E1` turned out to be.** Not a direction. `$9BE3` — the launch,
reached at the end of the `$AA` = 0 attack's stepper when `$981B` is not
1 — sets `$E1` to (`$76` >> 3) + 3, and `$9C90` uses it as an index into
two 16-word tables: `$982D`, which holds `$2000` + row × 320, the bitmap
address of each of the sixteen rows, and `$976D`, which holds `$D800` +
row × 40, their colour-RAM addresses. So the object flies along a row,
and the death test's window of `$0B`-`$0F` is four particular rows. An
object launched from the row Robin walks on comes out at index 9, so the
window does not cover it: either the window is for other rows, or `$76`
is not the walk-row pixel I take it for. That is written down as open
rather than guessed, and one live read of `$E1` at a launch would settle
it.

The same read answered a question that had been sitting in the notes: his
arrows are not the soldiers' `$1BD0` records at all.

## The staff blow, found by looking for the store

The last run had written "a staff swing takes neither branch" and asked
where a killing blow comes from. The answer was in a store checkpoint:
pointed at `$0400`-`$06CF`, the range the terrain map lives in, it stopped
at `$9E0B` with `$A9` in A during a swing. So the strike *does* paint
`$A9` — but the twenty-millisecond sampling that came before never saw it
because the paint is undone at the end of the swing.

**The strike, in full.** `$9DBF` exclusive-ORs sixteen bytes a row from
the buffer at `$FD90` into the bitmap at `($AE)`, five rows, stepping a
bitmap row between them; on the fifth row it falls through to `$9DFE`,
which writes colour `$05` into the block's ten colour cells and `$A9`
into its ten map cells, and `$9EB6` later puts back the ten map and ten
colour bytes saved at `$1B94`-`$1BA7`. That save area is why the creature
records start at `$1BA8`: the swing's scratch space and the creatures sit
next to each other.

**Why it still did not kill.** With Robin at column 20 on the play
snapshot the block lands on map rows 1 to 5, and the death test reads
`$05E0`, map row 6. The block's base is (`$76` >> 3) + 1, so the row
Robin stands on decides whether the staff reaches the row a creature is
tested in. At `$76` = `$36` = 54 it does not; at `$3E` and `$46` it does.
That was the whole of the earlier miss: the play snapshot has him one row
above the reach, so no amount of swinging from there could connect.

**The end-to-end kill.** With a creature moved into the strike's columns
and `$76` = `$3E`, one swing set the creature's counter — `$BAA8` ran
once, the fall carried the counter to 7 and the corpse's `$9A` cell
appeared in row 12 beside the `$A9` the strike had just written. With
`$76` = `$36` the same swing killed nothing. That is `$BA90`'s first
branch, and it is the one-hit kill the contributor described.

Lessons for next time: a write that appears and is undone within a swing
is invisible to sampling; a store checkpoint on the range is the
instrument. And a hit test that "cannot fire" is worth a second look at
the arithmetic that feeds it — here a single byte, `$76`.

## Naming what the last two sessions read

With the attack and the death test understood, the next thing worth doing
was to put names and comments on them, because coverage counts the bytes
a comment explains and the listing is what a reader sees. Nineteen
routines and tables got a label and a comment through `r2000.py --apply`
(`$9BB7` `step_object_left`, `$9C06` `step_object_right`, `$9C34`
`launch_object_right`, `$9BE3` `launch_object_left`, `$9C59`
`blit_object_cell`, `$9C90` `aim_object`, `$9CE3` `run_object`, `$9CEF`
`run_attack`, `$9D44` `swing_stepper`, `$9DBF` `strike_block`, `$9E29`
`strike_block_origin`, `$9E8C` `map_pointer_from_colour`, `$9E91`
`save_strike_cells`, `$9EB6` `restore_strike_cells`, `$9EDB`
`swing_stepper_hold`, `$BA70` `hit_test_creatures`, `$BA90`
`hit_test_creature`, `$B426` `creature_picture`, `$B44A`
`copy_creature_picture`).

Several of those addresses had been in an unanalysed gap, so
`r2000_disassemble` went to each one first; disassembling them also made
the ledger count the stretches as code, which is why the denominator grew
as well as the numerator: 6,860 tracked bytes and 2,047 explained became
8,761 and 3,058, and the figure went from 29.8 % to 34.9 %. Both numbers
moving at once is worth remembering when a session reports "coverage went
up": the percentage can rise while a hundred new code bytes arrive bare.

## A second batch, and the two runs it exposed

The same `--apply` route named nine more: `$B2E8` `creature_walk`, `$B31C`
`creature_walk_right`, `$B3F4` `draw_creature`, `$B775` `fire_shot_left`,
`$B7CD` `fire_shot_right`, `$B825` `draw_shot`, `$B847` `step_shots`,
`$BADC` `creature_fall` and `$BB1E` `draw_corpse`. Coverage went to 37.2 %
and the listing then complained about two short runs with no type between
code blocks, `$B3E2-$B3E3` and `$BB98-$BBA4`. Reading the bytes showed
both to be instructions the disassembler had stopped short of: `$B3E2` is
`LDX #$0C` and the start of the routine that walks the creature slots to
draw them, and `$BB98` is a five-instruction test against the byte at
`$1B45 + 2 x $88`. Disassembling from each end, and naming them
`draw_creature_slots` and `row_marker_check`, closed both, and the figure
settled at 37.4 %.

One correction of my own making: the first comment I wrote for `$BB98`
called the table entry a word, and the code loads a byte at a stride of
two; the comment was replaced rather than left to mislead.

## The third pass: the play loop's helpers

Six more: `$9AC0` `start_attack`, `$9F1F` `harm_test`, `$9996`
`read_cells_at_feet`, `$C7C0` `draw_arrow_count`, `$B0DD` `enter_play`
and `$B385` `creature_picture_bytes`. The surprise was `$9F1F`, which had
only ever been a name in the facts: it is the routine that takes the five
points, and it does it by reading three colour cells at his column from
his row's colour address plus `$79` and asking each for colour 1. That is
the same `1` the soldier's shot paints, so the harm path is now closed
from both ends - the painter and the reader.

Coverage went from 37.4 % to 45.2 % (4,138 of 9,165 bytes), and the code
from 46.6 % to 66.5 %, because these six are large: `$B0DD` alone is 237
bytes. Data is now the larger gap: 3,828 bytes of it, most in the picture
library and the level tables.

## The fourth pass: the music, the shots' blocks and a wrong type

Three things this time. `$B88F` turned out to be the shot's start - it
saves the cell's colour into `$1BD1,x`, sets the record to the column with
bit 7 on, paints the harm colour 1 and draws the byte - and the block the
coverage list called `a_B897` was an artefact: `$B897` falls inside that
routine's `STA $1BD0,x`, so no disassembly would ever start there. It got
a comment saying so rather than a name pretending it was code.

`$A083` had been a puzzle since the second pass. Its references gave it
away: it writes `$D400`, `$D401`, `$D404`, `$D405`, `$D407` and `$D40C`,
so it is the music's note set-up, patching bytes from `$A235` into its own
SID stores.

And the eight 96-byte blocks the table at `$69ED` names, `$707D`-`$737C`,
were typed as data and commented, which is what the ledger counts. That
took coverage from 45.2 % to 51.2 % (5,088 of 9,933 bytes), code to
71.6 %, and emptied the list of code blocks with no comment.

## The fifth pass: the thing that walks the row

The previous pass left a colour-RAM store watch running for 150 s and it
came back with five writers: the walkers, the screen draw, the strike's own
stamp, and `$AAB5` writing `$09` five times. `$AAB5` looked like the answer
to the hedgehog, so this pass started by chasing it.

**It was not.** `$AA9F` copies eight bytes of a descriptor into `$02`-`$09`
on every call and then does one `LDA`/`STA` pair eighteen times: the same
video-matrix cell and the same colour cell, written again and again with
four `JSR`s to delay routines between the writes. The descriptor is `$1394`
into `$0400` and `$1664` into `$D800`, so it is a wipe that draws one cell
of row 0 at a time, and the caller at `$AA72` runs it once a column, both
ends moving toward the middle (`$AA79` computes `$27` less the column and
calls it again). An execution checkpoint on `$AA9F` over 90 s fired eight
times in a row from `$AA74` with the descriptor unchanged: no patch, no
hedgehog. A stop checkpoint on `$AAB3` for 120 s found no `$09` write at
all, so the five the earlier run caught are still unexplained, and the
difference between the two runs is the `$A9` poke the first one made.

**The lead that did pay was the one `facts.md` had been calling
`row_marker_check`.** Its comment said what the table holds had not been
found. `$1B44`, one two-byte record a map row, holds a pixel x and a byte
packing `$80`, a two-bit phase and the map column. `$BBD0`, the next call
in the main loop, steps that record one pixel a frame — `$BC56` right,
`$BC12` left, wrapping at `$90` into the next column — and only for the
row in `$88`. Twelve seconds from `play-forest.vsf` with the fire button
held moved row 16's record to x 86 while the other nineteen stood at zero,
which is the observation that makes the rest of the reading safe.

**The drawing is a save-and-restore painter.** `$BCA8` points at the three
video-matrix cells of the play row and at the same three cells in the
bitmap (`$2F00` + 8 x column: the display is bitmap mode, `$D018` = `$19`),
builds a 24-byte patch from a 16-byte frame named by `$7555`, shifts it
(x and 3) times with the unrolled rotate chain at `$BD6B`, and XORs it
into the bitmap. `$BD09` erases the last position and falls through into
`$BD23`, which saves the three cell codes to `$1CCE`, writes `$89` over
them and keeps the patch at `$1AD4`; `$BD23` returns early when `$D9`
says the object has just left, so leaving leaves the scenery as it was.
That is the contributor's "temporarily changes the scenery" as code.

**And it is a second way to lose energy.** `$BB98` compares the record's
column with `$87`, his x with the record's x plus or minus twelve, and his
row with `$35`-`$4A`; on a match it does `DEC $F7` — one point, where the
cell test charges five. `facts.md` had said, since the cell test was
found, that it was "the only thing in the game that hurts him". That
sentence is now corrected rather than qualified: two routines take energy,
and this pass is why the wrong one stood for so long.

**What stayed open on purpose.** The shape is still unread: the frames at
`$755D`-`$75B4` are two columns of eight rows of sparse dots, which could
be a hedgehog's back or could be anything else, and naming it the hedgehog
in the listing would be a guess dressed as a fact. The item now names the
instrument — a store checkpoint on `$BD10`, then render the 24 bytes the
store wrote — and the listing says "the walking object" until it is run.

Coverage went from 51.2 % to 52.1 % (5,980 of 11,467 bytes), code to
71.3 %, and the ledger grew because the disassembler typed `$BBD0`-`$BE1F`
as code for the first time.

## The sixth pass: the music, table by table

The queue's top item was 830 bytes at `$A275`, "the music's note tables",
declared as authored data in `game.json` and described by one sentence in
`facts.md`. The player itself had been read in an earlier session
(`$A083`-`$A19A`), so what was missing was the data behind it: the
frequency table, the records and the note tables.

**The record table gave the structure away in ten minutes.** `$A235` is
read by ten `LDA $A235,x` sites in `$A083`-`$A0BC`, each byte stored into a
different operand: the voice 2 reader's address (`$A147`), the voice 1
one's (`$A12C`), `$4A`, `$48`, `$D403`, `$D405`, `$47`, and `$A169`. Ten
bytes, so a record is ten bytes, and `$A083`'s caller at `$A100` builds
its X as `10 * ($46 - 1)`. Twenty-one records fit `$A235`-`$A306` exactly,
and their `next` bytes chain without a gap: 1 to 10 back to 1, 12 to 20
back to 12, 11 into 1 and 21 into 12. Every note table the records name
tiles `$A307`-`$A62A` with no overlap and no gap, which is what made the
rest of the reading safe.

**Two wrong turns, both cheap.** The bytes at `$A1E8`-`$A1F3` do not
continue the high-byte series that ends at `$A1E7`, so the first reading
was that the frequency table ran `$A1A7`-`$A1E7` and this was twelve bytes
of slack. The bytes at `$A19B`-`$A1A6` before `$A1A7` do continue it
downwards, and both stretches are exactly twelve bytes: the tables are 77
entries each, `$A19B`-`$A1E7` and `$A1E8`-`$A234`, and the player's
operands simply enter them twelve entries in, at `$A1A7` and `$A1F4`.
Entry 12 of the high table is exactly twice entry 0, which is what
settled it. The second was `facts.md`'s own sentence, "the operand at
`$A12B` reads `$A307` at the hand-over and `$A4F3` in play": the play
snapshot holds `$A5CB`, not `$A4F3`, and the difference matters, because
`$A5B3`/`$A5CB` are tunes 18 and 19's lines and `$A169` holds `$13`, the
next byte of record 18 alone — so the snapshot was playing tune 18. The
sentence was corrected rather than qualified.

**The tuning needed the platform reference, not a guess.** The reference
says a note table is tuned for one clock and to test both. PAL puts every
entry within 12 cents of equal temperament; NTSC spreads them over 90
cents. So the table is a PAL table, 22 cents flat.

**What went into the listing.** `music_note_params` became
`music_tune_setup` (it applies a tune, not a note) and `s_A0F2` became
`music_frame`; the two frequency halves, the record table and the 21 note
tables were typed as data and described, each note table naming the tunes
that share it; the player's two entry points, `$A1A7` and `$A1F4`, were
commented where the disassembler's own fields already sat. With the tables
typed, `coverage.extra` had nothing left to declare and is now empty, and
the ledger found 58 bytes it had never counted.

Coverage went from 52.1 % to 62.9 % (7,254 of 11,525 bytes), code to
74.0 % and data to 56.9 %.

## The seventh pass: the code map, and a denominator that doubled

The item was the stretch at `$A6BA`-`$B0AA`, 2,545 bytes the earlier
counting checkpoints had found silent: "nothing in 10 s of play". The
stretch holds the only two stores that start a tune, so it had to be read;
but nothing in the typed code called into it, and a hand trace found
twelve code runs and eight gaps without saying which gaps were code the
play never reached.

**The code map answered it.** `kit/c64/codemap.py` reads VICE's
executed-address record, which covers a whole session rather than the
8,192-entry history ring. One script booted to the main menu, zapped the
record there, pressed 4, walked through four screen edges, fought and
waited to be hit, then dumped. The first dump dropped 1,241 instructions
with a note that they lay in RAM under a ROM the port had banked out:
`$A000`-`$BFFF` is BASIC ROM's address, so everything the game runs there
is recorded as ROM execution. `dump --under-rom` kept them, and the map
read 6,678 bytes executed in 134 runs.

**Seeding from every run typed the game, not just the stretch.**
`r2000.py --seed`, fed the stretch's starts, disassembled from each and
walked on through calls and branches, and the walk did not stop at
`$B0AA`: it found 8,679 bytes of the game's own code that the ledger had
never counted — the map drawer at `$8FC7`, the weapon shop at `$CCA4`
and `$CDF8`, the status numerals, the screen change at `$8E54`. The
denominator went from 11,525 to 26,440 and the figure from 62.9 % to
24.5 %, which is the metric behaving as designed: the same understanding,
measured against the game that is actually there. The earlier ledger had
believed the disassembler's block list, and the block list had been
saying "Undefined" about two thirds of the code.

**Two planes came out of the denominator for a reason.** The walk minted
symbols wherever an operand pointed, including into the display: 95 of
them in the bitmap at `$2000`-`$3FFF`, each with a 64-byte span. The
skill's test is whether the plane is loaded or drawn, so it was measured
rather than assumed: between `work/entry.vsf` and `work/play-forest.vsf`,
7,108 of the bitmap's 8,000 bytes differ and all 1,000 bytes of the
colour matrix do. Both are excluded now, with the measurement in
`game.json`.

**The stretch itself.** Nineteen routines named and described: the status
panel's copy (`$A67C`, including the cell-reversed second copy at
`$A710`), the screen wipe (`$AA66`/`$AA9F`), the line and pixel plotters
(`$A923`/`$A9CF`), the keyboard decode and the full matrix scan
(`$ABC2`/`$ACE3`), the menu loop (`$A8A0`) and the tune starts in it. Six
runs are left unread on purpose — `$AC16`-`$ACE2`, `$AE32`-`$AEC8` and
`$AEFE`-`$AF60` never ran in the recorded session — and `TODO.md` names
them. Two thin comments were also restored over word-table halves the
walk had minted labels for (`$1295`, `$43BD`), and one over the patched
immediate at `$8CFE`, so the tables' spans stayed explained.

The figure is 36.1 % (8,043 of 22,301) with code at 34.9 % and data at
37.7 %, over a ledger twice the size of the one the sixth pass reported.

## The eighth and ninth passes: the display, and what lies in the wood

The queue's top was the display chain, and reading it turned up two claims
in `facts.md` that were simply wrong.

**`$8E54` is not the screen change.** The notes had it as a routine that
draws a screen, called every time Robin crosses an edge. Its only caller
is `$A901`, in the menu, and after the drawing it enters a loop that never
returns until `$D3` says the game is over: it is the whole game, and a
new screen is `$9185` setting `$8F` for `$8F01` to act on. `$9A0D`, which
the notes called "the clear", is `new_game`: it wipes the two sprites and
puts Robin at one of four places the table at `$975D` names, chosen by a
random number.

**`$8FC0` is not a routine, and the store checkpoint had lied.** `$918F`
starts with 32 stores of 160 bytes, zeroing `$2280`-`$367F` - the sixteen
character rows of the play area, which is why the status strip below them
survives a redraw. A store checkpoint over the bitmap at play had stopped
at `$91A1`, `$91A4`, `$91A7`... and the notes had read that as the block
drawer putting a picture on the screen. Those addresses are the clear
loop's own stores, one instruction apart. The drawer is `$8FC7`, and the
run that took the checkpoint had simply never crossed a screen.

**Two small things came out of the same reading.** `$8F47` polls key 3 and
holds `$B8` at zero, which stops the interrupt's per-frame work: the game
pauses and the music plays on. And `$93BF`, which picks the ground, takes
a fresh random number every time a screen is drawn, so a screen's
decoration is not fixed between visits - that is written down as open
rather than claimed.

The ninth pass read what lies in the wood, which the notes had never
looked for: two tables of spots, 48 small things at `$1CDB` and 32 big
ones at `$1CA8`, drawn for the current screen, collected by walking into
them, and each kind put back somewhere random once it is taken. Kind 4 of
the small table is the coin the weapon shop spends three at a time.

**One quirk found and written down rather than fixed.** The routine that
replaces an extra life or an arrow bundle searches 64 spots with
`AND #$3F`, where the drawing scans 32 and the six bytes after the table
are the creature spawn's used flags: an index past 50 would write over the
small things' kinds. Whether play reaches one was not established.

**A check that changed a comment.** `$B21B` looked as though it marked a
slot live in six bytes nothing ever cleared, which would have hung the
game on the second spawn. Reading the routine's first loop again showed
`$B23C` clearing all six before it spawns. The comment went in only after
that, and `facts.md` says what those six bytes are rather than calling them
a gap.

Coverage went from 36.1 % to 46.2 % (10,299 of 22,301 bytes), code 52.5 %.

## The tenth pass: the game-over panel, and a reading that was wrong

The notes said the panel a run ends on counts "gold collected". The
screenshot does not: it reads `area covered`, and the two numbers under it
are `area covered` and `overall`, with the magic arrows above.

**The binary says it in its own words.** The panel's lettering is a table:
`$AE77` holds a count of five and `$AE78` five pointers to rows that
`draw_row` reads, each row a descriptor of column, row, letter count and
then letters that index the letter pictures at `$F0A0`. Decoding them
against the first row, which reads `GAME OVER` and so gives nine of the
codes for free, the five rows are `GAME OVER`, `MAGIC ARROWS`,
`AREA COVERED`, `OVERALL` and `PRESS FIRE`. No gold anywhere. The label
had been read off a 320 by 200 screenshot by eye, and `gold` and `area`
share enough letters at that size to be mistaken.

**What the two counters count.** `$1C70` is twenty bytes, one a map row,
and each byte's eight bits stand for that row's sixteen screen columns two
at a time; `$CDA6` sets the bit as a screen is drawn. `$CDB6` counts the
160 bits, divides by eight and multiplies by five, so the figure moves in
fives and 100 is a whole wood. `$CDDF` divides that by four and adds it
once per magic arrow held plus one, which is `overall`.

**Held live, because a formula read off a disassembly is a guess.** Two
probes went into `work/`: `area_probe.py` crossed one screen edge and
watched `$1C70` go from `$80` to `$C0` in one byte, and `area_panel.py`
poked sixteen bits and two arrows in, ended the run, and read the panel
the game drew: `magic arrows 2`, `area covered 10`, `overall 06`, which is
exactly what `$3E` 10 and `$3F` 6 say. That panel is
`reference/game-over-numbers.png`, and the page uses it in place of the
all-zero one, so a reader can see the numbers doing their job.

`clear_1C70`, the routine that would zero the covered map, has no caller:
the map carries over from run to run inside one session.

Coverage 46.2 % to 47.0 % (10,503 of 22,327 bytes), code 54.0 %.

## The eleventh pass: the map's four directions, and a lead on the Bishop

The worry that started this was a wording one: the notes talked about
moving "climbing" and described the screen changes left and right, which
reads as if the wood were a corridor. It is not. `$9900` takes one off the
map row when the position down the screen passes the top, `$991C` adds one
when it passes the bottom, and both wrap (0 to 19, 20 to 0) and shift the
creature records with them, exactly as the horizontal steps move the
column. Poking the row and letting `$918F` draw it put four different
pictures at rows 14 to 17 of column 1, so the rows are real neighbours.

What the walk does show is why the notes could be misread: holding up on
the first screen of play moves Robin 18 pixels and stops him against a
bank, and holding down stops him at 86. The vertical step is in the code
and the scenery decides whether a player takes it. Both facts are in
`facts.md` now, and "climbing" is gone from the two places it appeared.

A detail that fell out of reading the steps: the two horizontal ones patch
the sprite's walk frame bytes `$981B`/`$981C` to 1 and 2, and the two
vertical ones do not, so walking north or south keeps whatever frame the
last sideways step set.

For the characters, the documentation hunt gave the Bishop's signature:
he walks the forest always with a soldier guard, and killing the guard
pays two sacks of gold. That is the shape of one walker in the image that
is not a creature pair - `$1BCC`-`$1BCE`, stepped by `$B667`, turned by
`$B6C9`, drawn as an object of kind 2 with one of four pictures from the
words at `$69E5` by `$B4E4`, and hit by Robin's flying object at `$CE9C`,
which sets `$FB`. None of that is confirmed on screen yet, so `facts.md`
records it as a lead and `TODO.md` has the plan and the instruments.

Coverage 47.0 % to 47.8 % (10,682 of 22,327 bytes), code 55.4 %.

## The twelfth pass: what a finished run showed

This one began with the contributor reporting ground truths from a longplay
- DerSchmu's "C64 Longplay - Robin Of the Wood", watched rather than played:
the game finished with no dealing but the Ent's shop and the kill of the
Bishop's guard, a white-clad bearded walker met on the hut's row and
nothing coming of it, the Witch never met at all, and the castle entered
once, only to carry the three magic arrows to a room that ended the game.

Recorded as they came, then checked against the code, because a watching is
worth more when the code agrees. The first two fell out of the code and the
captures as the report described them; the other two corrected readings
that had stood for a week:

- The winning test is exactly the three conditions `facts.md` had, and the
  screen that follows is not a new screen at all: `$AF16` reads `$D4` and,
  when it is non-zero, moves the game-over panel's own first-row pointer to
  the "CONGRATULATIONS" descriptor at `$AE82` before jumping into the same
  drawing routine. So "no other effect than switching to the panel" is what
  the code does, and the panel's five rows are the ending's too.
- The winning cell is a room, and the captures were already holding it:
  `work/screens/07_09.bin` draws a white masonry wall with a green arched
  door, inside the built-up region the montage reads as rooms. That is the
  first thing the 320-screen capture has been good for beyond the map.
- The walkers were two, not one. `$B48D` writes both records from one
  placing, ten pixels apart, and each is stepped and drawn by its own pair
  of routines from its own picture table. The notes had been treating
  `$1BCC`-`$1BCE` as "the walker" and `$1D17`-`$1D19` as the same thing
  described twice; they are the pair the documentation calls the Bishop and
  his guard. The row was wrong as well: the notes said "a random row from
  11 to 14", and the placing builds the row by masking one random byte to
  `$0F`, adding that byte's low two bits to it - always even, 0 to 18. That
  matters, because it lets the pair stand on the hut's screen, which is
  where the longplay met its white-clad man.
- The picture was noise at 8 bytes a row because it is 3 bytes a row. The
  mirror routine settled it: `$B63B` swaps each byte with the one two
  further on, three at a time, which is a row reversal for rows of three.
  Read that way the blocks are shapes 24 pixels by 34 scanlines, and
  `work/walker_pictures.py` writes the sixteen out. The notes' "128 bytes,
  not 104" turned out to be the buffer, not the picture: `$B536` copies
  `$68` bytes after the 24 the routine zeroes.

Eight routines and tables were named in the disassembler - `place_walkers`,
the two steps, the two draws, the mirror and the two picture tables - and
the export refused the first attempt, correctly: the disassembler had been
started on the project file, which the last session had left older than
`symbols.json`, so the export would have lost 21 labels. Stopping it,
rebuilding the project from `symbols.json` and the play snapshot with
`symbols_import.py`, and applying the annotations again cost one command
and lost nothing.

The contributor then sent the recording's address and a note from its
description: it is tool-assisted. That changes what the report is worth,
and the notes were rewritten for it rather than annotated around it. A
tool-assisted route goes to the gold bags it knows about, so "the shop is
affordable on bags alone" stays and "a player finds bags that easily" does
not. It walks past the Druid without lingering, so "no heal was seen" is
weaker than it looked: a heal that wants Robin to stand still at the door
would not have fired. And it avoids the Witch on purpose, so her absence
proves the ending does not need her and says nothing about how often a
player meets her. The marker stays *longplay*, and the header, `features.md`
and `TODO.md` each say plainly that this run shows what the game allows and
not what a player runs into.

Coverage 51.3 % (11,468 of 22,337 bytes), code 61.4 %, and the listing 176
comments.

## The thirteenth pass: the Witch, from arming to the last tier

The longplay had left one thing standing: she was never met, and because the
run is tool-assisted that proved only that the ending does not need her. Her
arming conditions had to come out of the code, and this pass took them all
the way through the emulator.

The first reading was `$C055`: called every frame from `$8EB4`, doing
nothing unless `$DD` is set. `$DD` has exactly one writer, `$9319`, the tail
of the screen draw, which sets it when the screen being drawn is the pair
`$A7` and `$A6` - and those have exactly one writer too, `$C03B`, called
once per new game from the set-up at `$8D4A` and again at the end of every
visit. So her screen is chosen, not stumbled on, and re-chosen each time she
has been met.

`$C03B` reads one of six four-byte records at `$C003`. The arithmetic that
picks one is the idiom this game uses elsewhere - one random byte masked
wide, patched into the routine's own `ADC`, then added to a narrower mask of
the same byte - and it lands on records 0 to 5 with records 2 and 3 twice as
likely as the rest. Row to `$A7`, column to `$A6`, and the last two bytes of
each record are read by nothing.

The visit itself: `$DC` counts 32 frames down while the figure is repainted,
then `take_flowers` at `$CC0D` removes every carried entry that is not kind
4, up to six, and the count picks a word at `$C0B3`. Reading was not enough
here, because the branch at `$C097` lands two bytes into the dispatch and
only the emulator could say whether the `SEC`/`SBC #1` in front of it runs.
It does: `work/witch_tiers.py` ran the scene once with each count from 0 to
6, and every landing matched the `2 x (n - 1)` indexing and nothing else. It
also settled the older note's puzzle of the "unchanged" three-flower run -
column 1 row 16 is one of the four random screens, so that run had warped
him onto the screen he started on, one chance in four.

Two corrections went in with it. "Without enough flowers she sends him to
the castle" is one tier in four: the one-or-two tier always lands on column
11 row 6, and only the three-or-four tier may drop him on row 9 column 12,
which the montage draws as masonry. And what she takes is every carried kind
*but* the gold bags - a bag left in the list survived all seven runs - so
"she takes the flowers" is right and "she takes what you carry" is righter.

The twelve names were exported and the listing built again. Coverage
52.4 % (11,767 of 22,466 bytes), code 62.7 %.

## The fourteenth pass: the copy that sits where the CPU cannot look

`TODO.md` had carried one question about the Witch's scene for several
passes: the same code appeared twice, at `$C0xx` and again around `$D8AE`,
and the listing named neither as a copy of the other. The question written
down was whether anything reached the second by a computed jump. The
answer turned out to need no jump at all.

The first useful move was to stop reading the two clusters as code and
compare them as bytes. At the hand-over, `work/entry.vsf`, the block from
`$BCCE` to `$C2B5` - `object_erase`, `object_paint`, `object_frame_shift`,
the whole warp machinery and `witch_scene` - appears at `$D639`-`$DC20`
with all 1,512 of its bytes identical. At play two of them differ:
`$D9B2` reads `$00` where `$C047` reads `$01`, and `$DB1B` reads `$EA`
where `$C1B0` reads `$60`. Both are bytes the running game writes into
itself, the `ADC` immediate `arm_witch_screen` patches and the blank's
`RTS` that the fixed and shop tiers bend. So the second copy is the image
as it stood before the game began patching, which makes it a second,
independent witness to those two writes rather than a second routine.

The first count was one short, and the check that caught it was the one
this run keeps earning its keep with: a second scan of the whole range
rather than the two sites already known. Four bytes differ, not two. The
third site is `$BCE1`-`$BCE2`, the operand of the `LDA` at `$BCE0`, which
reads `$8D $75` at play and `$BB $BB` in the twin. It is not a third
patch of the same kind: `object_draw` writes that operand on every call,
`$BCD5` taking a low byte from the pointer table at `object_frames` and
`$BCD8` the high byte from the next address, so the live copy holds
whatever the last call put there and the twin holds the `$BBBB` the image
ships, an address nothing reads. Two lessons, both cheap: a claim that
"the only differences are these" wants a full scan behind it, and a
routine that rewrites its own operand makes every byte of it time-stamped
by the last caller.

Reachability, then, in three passes. `work/twin_reach.py` reads
`listing.json`'s instruction boundaries and prints every `JSR`, `JMP` and
`JMP (abs)`, every call operand the game patches, every push followed by
an `RTS`, and every target in `$D800`-`$DAFF`: none of the five patched
operands names a duplicate (their targets come from `$958D`, `$979F`,
`$9AB8`, `$A905` and `$C0B3`), there is no `JMP (abs)` at a boundary, and
the only two raw matches for `$D6xx`-`$DCxx` in the image are the
`CPY #$20` / `BNE` pair of the copy loops. The first version of that
script decoded the image linearly and reported a dozen hits, every one of
them a false positive from bytes that are not instructions; the listing
already knows where instructions start, and the answer is only in that.
The two `STA $FFFE` sites, `$0939` and `$FEE1`, are in the start-up chain
this release never runs.

The second pass was the machine rather than the code, and it closes the
matter on its own. `$D639` is in the RAM underneath the I/O area. The CPU
sees that RAM only when CHAREN is clear; at play `$01` reads `$15`, and
the game's one `STA $01`, at `$8CBE`, writes a value that leaves CHAREN
set. An address in `$D800`-`$DBFF` therefore answers from colour RAM and
anything below it from open bus. Even a call would not run these bytes.

Where such a block comes from took an instrument: `work/shadow_writer.py`
boots the release from `work/ROBINOTW.T64` with the key recipe older
scripts had worked out - space at 25 s, return at 61 s, space at 85 s,
`4` at 100 s - and samples the under-I/O RAM through the emulator's own
memory read, `bank="ram"`, every two seconds. It is VICE's uninitialised
pattern until t≈87 s. There `$01` reads `$00`, ROMs and I/O both out, and
the block turns into the code in one sample. That is the relocator at
`$0100` copying 59,134 bytes of `$0D20`-`$F41D` down to `$0801`-`$EEFE`.
A plain copy cannot create a duplicate: the unpacked image held these
1,512 bytes twice, `$196B` apart, before the loader touched it. Why is a
question about Odin's packer and not about the game, and it is recorded as
open.

The block's labels all belong to the live copy, so nothing there needed
renaming.

The last question in that corner of `TODO.md` turned out to be a one-byte
answer with a whole routine behind it. `$8CFE` is not a variable: it is the
operand byte of the `LDA #$01` at `$8CFD`, and the `BEQ` right after it
tests it, so the byte is a switch. It is 0 for as long as a screen is being
drawn and 1 while play runs, and three pairs of writes turn it:
`$8E61`/`$8E89` in `play_game` around the first `$918F`,
`$8F07`/`$8F13` in `redraw_if_asked`, and the warp's `$BF97` and `$BFFF`
around `witch_blank`. What it switches is the routine at `$985F`, which the
interrupt calls once a frame from `$8D01` and which nothing had named: it
zeroes `$37`, runs the harm test, and then branches three ways - the walking
object through `run_object` and out to the movement tail, a swing under way
through `run_attack` and a return, or `start_attack` when fire is held -
before reading the joystick's four bits and taking the step tables for a new
direction. It is now `play_tick`, with the switch beside it named
`play_tick_gate`.

The eight bytes at `$FD20` had a shorter answer, and it was already in the
listing: they are the warp destination's record - row, column, the picture
pointer the draw reads at `$BE69` and `$BF29`, and the two pointers its tail
walks from `$BEBC` - and the readers are `$932F`, `$9ACE`, `$BE69`, `$BF29`
and `$BEBC`, which is what the note beside `choose_warp_destination` already
said. No symbol changed for it, so only `TODO.md` gained the answer.

Both were exported and the listing built again. Coverage 52.6 % (11,822 of
22,466 bytes), code 63.2 %.

## The fifteenth pass: the last two warp questions, and one wrong fact

The two questions left on the warp list were a code path and an address,
and neither needed a new idea, only a read of the right bytes.

Which warp the empty-handed road takes: `take_flowers` leaves its count in
`$F0`, and `$C097` sends a zero down `$C099`, which clears the weapon and
the quiver, redraws the two markers and falls into `witch_tier_random` at
`$C0A5`. That body calls the blank without writing `$60` over the byte at
`$C1B0`, so the blank runs on into `witch_warp_random` and one of the four
screens at `$C16A` - the same road the three-or-four tier takes, which
`work/witch_tiers.py` had already measured for a count of zero. The
measurement existed; what was missing was the sentence joining it to the
code.

Who calls the `$9FC0` copy: nobody, because it is not code. It is the
operand of the `LDA #$60` at `$9FBE`, in the routine at `$9F8E` that runs
when the energy has gone, and its only route in is `$8EF3`. The routine had
been described in `facts.md` for passes without a name, so it is `lose_life`
now.

Reading it closely turned up a fact that was wrong, which is the part worth
recording. `facts.md` said `$C1B0` was "not a flag" but the high byte of a
`JSR $4111` in the blank's frame loop, and that bending it to `$4160`
lengthened the wait. It is nothing of the kind: `$C1B0` is a one-byte
instruction in its own right, reached by the `BMI` at `$C1A6` when the
nineteen-pass counter runs out. The image ships `$EA` there, a NOP, so the
blank falls through into `witch_warp_random`; a caller that wants the blank
back writes `$60` over it first. The `JSR $4111` is one instruction earlier,
at `$C1AA`, and its operand bytes are `$11 $41` - the `$41` this note had
mistaken for the flag. A reminder that "the byte at an address is not a
flag" cuts both ways: reading the surrounding instructions is what settles
which it is.

`work/lose_life.py` then watched a life go, twice, from the safe snapshot.
It pokes `$F7` empty, waits, and reads `$5D`, `$F7`, `$87`/`$88`, `$75`/`$76`
and `$D3`/`$D4`: the lives go 2, 1, 0, the energy comes back to `$26` after
each of the first two, the screen stays (1, 16) at (80, 66), and the second
loss leaves `$D3` 1 and `$D4` 0 with `$B8` cleared, so play has stopped. A
loss spends about three seconds in the blank, which is why the safe
snapshot's own `$B8` reads 0 and `$C1B0` reads `$60`: it was taken during
one.

Retyping came out of the same reading. The tier bodies at `$C0AC`, `$C0D9`
and `$C100` had been typed as data - the patched `JMP` at `$C0D6` names
them only at run time - so the listing drew them as bytes even though they
are the instructions the Witch's tiers execute. They decode cleanly: the
fixed tier writes `$60`, blanks, restores `$EA`, sets column `$0B` row `$06`
x `$50` y `$40`, warps and arms her screen; the shop tier does the same with
the pair saved at `$20`/`$21`; the six tier sets the energy and jumps to the
shop's. 85 bytes moved from the data side of the ledger to the code side,
and the listing now shows the instructions behind `$C0D6`.

Coverage 53.0 % (11,903 of 22,466 bytes), code 64.0 %.

## The sixteenth pass: the documentation arrives

The contributor downloaded the game's own documentation from Lemon64 - one
page of instructions, uncredited there - and asked for the lore to be put
right across the notes and the page. It was worth doing: the page had a
story the game does not tell, and a control the notes had read wrong.

What the page says, in its own words: England under "William and his
conquering Norman hordes", Robin a Saxon in Lincoln green; the Sheriff of
Nottingham holding a silver arrow "engraved with characters as ancient as
the very forest ... the 'Shaft of Power' of the Saxon nation", and offering
it as the prize of an archery tournament at Nottingham castle on the third
Sunday, with his soldiers in the woods and orders to shoot on sight; the
proclamation ending "Long live Prince John, Regent of all England". The
last section is a note to Robin - "Scarlet and I have hidden quivers of
arrows in secret places around the forest" - and it names the keepers: the
witches who want woodland plants as tribute, an ancient hermit who can cure
all ails but "will allow no weapons near his home", and the old Forest Ent,
who holds the sword, the bow and "3 charmed arrows which will ensure that
you are not recognised at the Tournament", for "3 bags of gold for each
weapon ... the tithes stolen from the holy church by the evil Bishop of
Peterborough".

So the hermit is the walker the notes have called the Druid - that name is
C64-Wiki's - the Bishop is the Bishop of Peterborough, and the three magic
arrows of the code are the charmed arrows that get Robin into the
tournament unrecognised, which is what the castle room at row 7 column 9
is. The wiki's king, and its blue castle, are not in the game's own
instructions at all; the page's lede had a father who kept the arrow and was
killed for it, which is in neither source and is gone.

The same page caught a control. It lists RETURN as "Pause/Restart Game",
and `pause_key` at `$8F47` drives row 0 low and tests column 1 - which the
matrix in `kit/skills/c64/c64-reference` names RETURN. The notes had said
key 3, which is row 1 column 0 and does nothing. `work/pause_keys.py` held
each key in turn from the safe snapshot: RETURN took `$B8` from 1 to 0, CTRL
set `$D3` to 1 - `$8F17` drives row 7 and tests column 2, CTRL - and 3,
SPACE and Q left both alone. C64-Wiki's "Enter pauses, CTRL restarts", open
in `features.md` since the first pass, is what the machine does.

The lore went into `facts.md` as a section of its own, "What the
documentation says", with each claim against the routine it lands on; the
feature table's five rows that carried the old names were rewritten, the
pause row moved from open to live, and the page's lede and documentation
paragraph were rewritten in its own voice. `game.json` gained the Lemon64
link as the manual. No byte, no routine and no symbol changed: the code had
the mechanics right, and it was the names around them that were wrong.

## The data every screen is built from

The picture library had been in `symbols.json` since the second session, but
only its first kilobyte was counted: a comment reaches 1,024 bytes from its
symbol, so one comment on `$4466` could not describe 8,135 bytes of blocks,
and the ledger left the rest of the library out. The way through was to stop
treating the blocks as one thing and describe them one at a time, the way
`choplifter` does its shapes. Reading the blocks straight out of the play
snapshot gave each one's header - the high nibble of byte 0 is 5 in all 82,
so a row is always 40 bytes, and the low nibble is the row count - and the
blocks' own boundaries landed the header and picture of every block exactly
on the next one, which is what made the lengths certain rather than assumed:
85 numbers in the table, 82 pictures, three pairs sharing one.

Two traps cost time. The table at `$1294` read as junk at first, and the
reason was the snapshot: it is filled in once play starts, so the hand-over
snapshot holds whatever the images had there, and every list looked like
garbage until the read was made from `work/play-forest.vsf`. And the row
lists at `$EB28`-`$F04D` looked unindexed - the code read a table at `$126C`,
walked it, and drew something - because the step at `$9222` sends map rows
16 to 19 straight past it, so a run that only looked at those rows sees
nothing use the lists at all.

Everything was then typed and described: the 41 picture lists, the 16 row
lists, the 20-word row table, all 82 blocks, and the map's own 20 row
pointers and 320 bytes, which had never had a label each - the map's rows
appear as `a_E9F8`-style strays because the code names them one row at a
time, and a stray symbol with no comment owns nothing. Coverage went from
53.0 % (11,903 of 22,466) to 69.2 % (24,174 of 34,949), data from 37.8 % to
72.2 %, and the stretches the listing cannot count fell from 49 and 23,469
bytes to 48 and 10,964.

## The picture banks

The three stretches the last pass left as the largest data outside the
ledger - the sprite graphics at `$800E`-`$8CC1`, the walk pictures at
`$79E0`-`$7DA1` and the frames behind the tables at `$69ED`, `$75BD` and
`$799F` - turned out to be one system: fixed-size pictures, each named by a
word table, each copied whole into a sprite window. What made them hard to
see was that the tables are not read the way a table usually is. The bank at
`$799F` is indexed by `$97EF[$93] + $92`, a base per "kind" plus a frame, so
a disassembler looking for `LDA $799F,X` with a small X sees one entry in
use and the rest as data nothing touches. The attack's two tables at `$83E5`
and `$8401` are switched on a byte (`$981B` = 2), and the chosen word is
written into the operand of a copy instruction at `$9E1A`, so neither table
appears as a table at all.

Two things paid off. The first was arithmetic: the 13 pictures of 128 bytes
and the 13 frame scripts add to exactly the length of `$841D`-`$8C7C`. The
second was running the unpacker: `$9B47` reads ten rows, each a run of up to
eight bytes that `$FF` cuts short, and a script's length is not its byte
count but where the tenth row ends. Simulating it over each of the 13
scripts landed every one exactly on the next block's first byte, which is
what makes the lengths facts rather than estimates.

The pictures themselves were checked by drawing them: 128 bytes as two
21-row sprites of three bytes is Robin, standing or striking; 96 bytes at
`$0820` is the same figure without the empty rows above the hood. That is
also how the two code fragments in the stretch were caught - the bytes at
`$8C7D` are the vector set-up, not picture data, and decoding it explained
where the game's `$FFFA`-`$FFFF` values come from. They read `$8C80`,
`$8C80` and `$8CCC` in the play snapshot, which is the routine's own work
still in memory.

Coverage: 30,995 of 43,273 explained (71.6 %), code 64.3 %, data 74.8 %,
and the stretches the listing cannot count fell from 48 and 10,964 bytes to
41 and 4,411.

## The top of memory

The next pass went after what the listing still could not count at the top
of memory and found two tables that had been hiding in plain sight. `$F0A0`
holds 26 words, 32 bytes apart, and the routines that read it - `$AE37` for
the panel's lettering, `$A86C` for the cells the shadow matrix names - copy
two 16-byte halves each. That is what fixes a glyph at 32 bytes: the table
names 26 of them from `$F108` to `$F447`, and the numeral table at `$F0D4`
names ten more of the same size from `$F448` to `$F587`, which agrees with
what `facts.md` already said about the digits being drawn as pictures.

The pass also corrected its own previous reading. `$69CD` had been typed as
eight words; its four entries stop at `$6E75`, and the four at `$69D5` name
two more 104-byte pictures at `$F7B8` and `$F820`, the first of them three
times over. That is how the export had come to show two creature pictures
where three labels had been applied: the disassembler keeps one name per
address, and three entries of one table pointing at the same block is a fact
about the table, not three pictures.

The multicolour glyphs were not legible in a plain bit render, which is
worth remembering: a 2-bit-per-pixel picture read as one bit per pixel is
noise. What settled the size was the code's two 16-byte copies, not the
pixels.

Coverage: 33,237 of 44,700 explained (74.4 %), code 64.3 %, data 78.5 %,
and the stretches the listing cannot count fell from 41 and 4,411 bytes to
40 and 3,311.

## The code that starts a play screen

Reading the stretch between the play tick's gate and the block renderer paid
for itself in one routine. `$8DA2` walks the picture lists from `$E000`,
writes each list's own address into the 41-word table at `$1294` and steps
`1 + 2 x count` bytes to the next, stopping on the `$FF` at `$E9BD`. That
answers a question left open two passes earlier - why the table reads as
junk from the hand-over snapshot - and it says the three `$FF` bytes are not
padding but a terminator.

One thing went wrong and is worth writing down. Typing `$8D31`-`$8E53` as
code let the disassembler follow its `JSR`s, which grew the ledger from
44,700 to 46,274 bytes: the new blocks were counted but unexplained, and the
figure fell from 74.4 % to 73.3 % even though 684 more bytes were explained.
The fix was to comment the routines the retyping had exposed - `$8DD3`
(sound), `$8E22` (three lives, no weapons), `$8D4A`, `$8D72` - rather than to
revert the typing, because the bytes were always the game's code and the
old figure had simply not counted them. A retype is a change to the
denominator, so it has to come with the comments for what it exposes.

Coverage: 34,589 of 46,274 explained (74.7 %), code 64.6 %, data 78.8 %,
and the stretches the listing cannot count fell from 40 and 3,311 bytes to
32 and 1,737.

## The walking figures

The queue's top item was `$CE9C`, and reading it turned the corner on a
question that had been open since the walkers were first seen: they are not
sprites. The routine copies two 24-byte strips from `$F788` and `$F7A0`
straight into the bitmap at `($B6)`, writes `$9A` into the six cells the
figure covers and `$0F` into their colour cells, and rubs it out again with
`$CBF1` when `$FC` is set. That also told us what `$F788` and `$F7A0` are,
which had been listed as unknown picture data.

The same pass had to correct the table at `$69D5` for the third time: it is
eight words, read by `$CED6` as `2 * (kind - 1)` from `$1BCC`, and its last
words `$F888` and `$F788` are the two strips the drawing routine copies. A
table's true extent is what its reader's index can reach, not what its
first writer assumed.

Coverage: 35,245 of 46,274 explained (76.2 %), code 69.6 %, data 78.8 %.

## Four more of the code queue

`$9319` turned out to be the hook a screen's draw leaves for the special
screen: it blanks the object record at `$B0AB` and compares the map pair
with `$FD20`/`$FD21`. `$B9DA` finishes `$B9B0`'s copy by translating its 96
bytes through the table at `$0300`, and `$C1EB` rubs a single column out of
two buffers at once. Coverage: 35,490 of 46,274 (76.7 %), code 71.4 %.

## Two more

`$B499` is the step inside `place_walkers` that picks the first figure's
start from the creature table and the sixteen entries at `$B208`, and
`$CBA9` fills a two-cell column. Coverage: 35,637 of 46,274 (77.0 %), code
72.5 %.


## The minisite, and three things the earlier passes had wrong

The minisite was started before the interruption and its How it works page
survived: sections on the wood, one screen, Robin, damage, the shop, the music
and the ledger. This pass read it against the notes and the machine and found
three claims that did not hold.

- **"Robin is the only sprite the game switches on"** was in the page and in
  facts.md, from an annotation at `$B0DD` that said the three creature pairs
  "stay switched off". Live at the play snapshot `$D015` reads `$0F` for 236
  samples of six seconds, `$03` for 29 and `$00` for 128 while a screen draws:
  each live creature slot copies 128 bytes into `$0880`, `$0900` or `$0980`
  and ORs `$0C`, `$30` or `$C0` into `$D015`. The page, the fact and the
  annotation are corrected.
- **The four diagonal steps were typed as an undefined stretch**, so
  `listing.json` carried a `gap` at `$997A`-$9995 and the Source tab showed
  zeros where the game has four 8-byte routines. The annotation beside them
  was right all along; the block type was not. Typing them as code added 28
  bytes, and a live check of a diagonal on the stick (up and right for one
  second) took `$75` from 80 to 97 and `$76` from 66 to 49, with the two single
  steps and the diagonal each running 17 times under checkpoints.
- **The reach widget was a row too tall.** The swing paints five rows,
  (`$76` >> 3) + 1 to + 5, and the widget tested six, so it said a swing from
  y 48 would reach a creature on row 12 when the game's own test cannot.

The listing was rebuilt from the corrected symbols, so the ledger moved from
35,637 of 46,274 to 35,563 of 46,302: the retyping added 28 bytes of code and
the rebuild found 74 fewer explained bytes elsewhere. The page's figures are
the new ones.

`test_screen_render.js` was written to hold the page's renderer to the game:
82 picture blocks tile `$4466`-$682C exactly, the derived mirror table matches
the 64 bytes of `$0300` the listing annotates, and 255 cases of the game's own
`draw_picture_block` on the kit's 6502 leave the same bitmap and colour shadow
as the port.

The whole-screen claim in that note did not survive the next pass. It said
"rows 2 to 17 agree byte for byte on three mirrored screens and three plain
ones", and the comparison in `work/render.py` counted `k // 320 < rows`, which
is bitmap *lines* 0 to 17: the lines above the play area, blank on both sides.
It proved nothing. A second pass on 16 December 2026 held the whole picture
against the machine with the processor parked, and found something else the
same page had wrong.

- **A picture is stored a tile at a time.** One byte written at `$2005` with
  the processor stopped changes the eight pixels of the sixth line of the tile
  at row 0, column 0; `$2000 + 41 * 8` does the same for the tile at row 1,
  column 1; `$2000 + 40 * 40` for row 4, column 0. Tile (row, column) is the
  eight bytes at `$2000 + (row * 40 + column) * 8`, one byte to a line, four
  fat pixels across - not a scanline at a time, which is how the page had read
  it. The picture therefore looked like scattered dashes on every canvas.
  Corrected in `rwPixels` on both pages that carry it, and in the words of the
  "One screen" section: a block is five tiles wide and one to four tall, not a
  strip one to four scanlines tall.
- **The colours.** The %11 pixels take the colour RAM byte at `$D800 + row *
  40 + column`: setting that byte to 6 turned the twelve %11 pixels of tile
  0, 0 blue and nothing else. The %01 and %10 pixels take two further colours
  that the block's own data gives, not `$D022`/`$D023` - poking either to 6
  changes nothing, while a tile of `$55` bytes shows one colour and `$AA`
  another. The page draws every lit pixel in the tile's colour and says so.
- **What the rebuild gets right.** With the machine stopped on the screen at
  row 16, column 1, the page's `rwScreen` leaves 771 of the 1000 tiles byte
  for byte what the game's drawing left at `$2000`-$3F3F. Every tile that
  differs is in one drawn object on rows 1 to 8, columns 15 to 24, or in the
  panel on rows 18 to 24, which the page does not draw. That is the claim the
  page's caption now carries, and `facts.md` carries the measurements.

The canvas sizes were wrong too: the Graphics tab drew every figure at three
pixels a pixel in a canvas three times too big, so each one sat in a corner.
The banks now fill their canvases exactly (24 by 32 at twelve pixels).

`pages-browser.js` was added in the same pass and passes: it drives all four
tabs, holds the map byte `$17` at row 16 column 1 and the wrap at 20 rows, the
reach at y 48 and 56, the shop's three-bag order and its band, the picker and
the two `$FF` cells, the Witch's five tiers and the panel's arithmetic, and
checks every canvas is drawn and every tab fits 375 and 768 pixels.

The Maps and Graphics tabs and the Discoveries page were written in this pass,
`game.json` now names the four tabs, and the build publishes them. What no
browser here could do is in `TODO.md`: the screenshots and the browser check.

## The pictures were half out of step, and the music was turned down

The contributor reported two faults in the minisite on 16 December 2026: the
animated pictures of Robin and the walkers looked as if their left and right
halves were swapped, and the music player made no sound because its volume
read 0. Both were real, and chasing the second one turned up a third fault
that would have kept the page silent even with the volume fixed.

- **A picture is the window, not the picture.** The 96-byte walk pictures are
  copied to `$0820` by `$99F3`, and the page drew each one as 32 rows of three
  bytes from its own first byte. The window at `$0800` is two sprites of 63
  bytes, so `$083F` is never displayed and the lower sprite's first row is
  `$0840`: a bank saved in the window's order has its rows two bytes apart
  from where the bytes alone put them, and drawn from byte 0 each row lands
  one row over from the one above. A scan of all 35 walk pictures, the 8
  walkers and the 12 creature pictures over placement offsets 0 to 32 put
  offset 32 first on every family (row-to-row change 2.30 bits a byte against
  2.46 for the picture read on its own), and a live dump of `$0800`-`$087F`
  with the sprites on showed a coherent figure only in the window's rows: the
  hood's point in sprite 0's last three rows, the body in sprite 1. The page
  now builds the window and draws its 42 rows, skipping byte 63 of each half,
  for Robin's walk, the swing, the creatures and the walkers. The walker's
  picture goes 32 bytes into the buffer at `$1BDC` (`$B9B0` clears 32 and
  copies to `$1BFC`), which no note had said before.
- **The volume.** The game's `sound_init` at `$8DD3` writes `$D418` = `$1F`,
  and `facts.md` had called that register `$D417` — the filter routing the
  image never writes. The image holds two stores to `$D418` and no other, so
  a page that runs only the tune's driver feeds the chip volume 0: the notes
  are written and nothing is heard. The page's driver now writes the same
  five registers `$8DD3` does, in its `init`.
- **The gate, which was the second silence.** With the volume in, a render of
  the driver through the kit's SID model was still exactly zero. A trace of
  the player's own writes showed why: `$A13D` stores a waveform byte in the
  voice's control register and `$A142` does `INC` on the same register to
  switch the gate on, and the page's `io.read` answered 0, so the `INC` wrote
  `$01` — gate on, no waveform — where the chip's bus read gives `$11`. The
  driver's zero page was missing too: the play screen sets `$47` = 1, `$53` =
  `$FF` and `$46` = 1 at `$A8B8`, and `sound_init` leaves the voices'
  waveform bytes `$4F` = `$40` and `$50` = `$10`. With both in place, two
  seconds of tune 1 render at peak 0.725 and rms 0.069; with `$D418` put back
  to 0, or the bus read put back to 0, the same two seconds are silent.
  `test_music.py` is that measurement, run as a kit test.
- **Three wrong turns corrected in place.** `$D417` became `$D418` in
  `facts.md` and in the comment on `$8DD3`; the walker pictures' destination
  became `$1BFC`, 32 bytes into the buffer, in eight comments, the picture
  table's comment and the facts table; and the note that made `$CE9C` a
  drawing routine was replaced with what the bytes say — `$CE9C` reads a cell
  and sets `$FB` and copies nothing, while the two 24-byte strips belong to
  `$CF0D` (a frame number of 7) and to `draw_corpse` at `$BB40`. The same
  bullet had the `$FC` flag rubbing a figure out; `$CBF1` twice with `$04` is
  the Bishop's two sacks of gold, which the facts' own section on the Bishop
  says.
- **What the check holds.** `pages-browser.js` now also insists that no ink
  appears in the top ten rows of the walk canvas — the window's empty top,
  where a picture drawn from its own first byte would show — and that the
  player's volume reads 15 once a tune is started. `test_music.py` renders
  the page's own driver text, so a driver edited into silence fails before
  the page ships.

## 17 December 2026: the pull request's review, and where the colours came from

Air's comment on pull request #1166 asked for three things: coverage at
100 %, the sprites' colours, and the widgets that did not work or filled
the screen. The colours were the interesting one.

- **Every sprite on the Graphics and How it works tabs was drawn with the
  pixel pairs mapped wrongly.** Both pages treated `%10` as `$D026` and
  `%11` as the sprite's own colour. The game's own screen said otherwise:
  its picture has a green tunic, a brown hood and a light red face, and the
  registers say `$D025` = 9, `$D026` = `$0A` and `$D027` = 5. Counting the
  pairs in Robin's window at `$0800` gave 51 `%01`, 34 `%10` and 14 `%11`,
  and counting the same window's colours in the emulator's screenshot gave
  51 brown, 34 green and 14 light red: `%01` is `$D025`, `%10` the sprite's
  own colour and `%11` `$D026`. Both pages now use that order, and
  `work/sprite_colours.py` re-runs the comparison and fails on any other
  arrangement.
- **A first attempt to measure it with a test sprite on the emulator
  produced nothing useful**, and cost an hour: writes to `$D000`/`$D001`
  through the monitor's `>` command were sometimes lost when the machine
  was left running between two commands, and a hard reset clears the VIC's
  registers a moment after it is asked for. One `>` command can write a run
  of registers (`> d000 50 50`), and that is the shape to use. The lesson
  is the chapter's: measure the game's own output before inventing a rig.
- **The creature slots have colours of their own** that the placing code
  writes as constants: `$0F` at `$B41B`, `$02` at `$B50A` and `$01` at
  `$BA45`, into `$D029`/`$D02A`, `$D02B`/`$D02C` and `$D02D`/`$D02E`.
  The Graphics tab shows them, and says that which kind reads which
  pictures is not yet read.
- **The walker's picture is not a sprite's.** It is painted into the
  bitmap, so it takes the colours of the cells it covers; the page now
  draws it as a shape in one colour rather than pretending it wears a
  sprite's pair.
- **Sizes.** The swing view was laid out at 818 by 1432 pixels in the built
  page, and the walk pair at 430 by 600 each: a canvas set to `width:100%`
  takes the width of its column whatever its own pixels are. The figures
  are now drawn at 144 by 252 and capped by `max-width`, side by side with
  their controls.
- **The dead widget.** The Maps tab's two layer buttons changed nothing on
  the screen the page opens on, because rows 16 to 19 draw no path list at
  all. They are now out of use on those rows and live on the others, and
  `pages-browser.js` asserts both states.
- **Coverage.** Ten more runs described: the shop's two gates, the
  interrupt set-up at `$8C81`, the game-over panel's row copy at `$AE32`,
  the third walking figure's draw at `$BA21`, and five operand addresses
  the disassembler minted inside commented routines. 76.8 % to 78.5 %.
  The rest of the queue is 705 runs: most are the same kind of operand,
  and the 64-byte data blocks in the loader's pages need a decision about
  what the game leaves there in play before they can be described or
  excluded.
- **One wrong claim corrected in place.** `index.html` ended its first
  section with "The last life ends on the game-over panel." twice.

## 17 December 2026: what the bytes below the game were

The contributor read the memory dump and brought five readings of the
stretch under `$1000`, with the instruction to verify each before
believing it. Four held and one was half right, and checking them settled
what the ledger had been calling "no comment on `f_0900`" since the first
pass.

- **`$07F8`-`$07FF` are the eight sprite pointers.** Confirmed from three
  directions: the VIC-II reads them at the screen base plus `$3F8`;
  `$DD00` reads `$97` at play, which puts the bank at `$0000`-`$3FFF`, so
  `$20`-`$27` is `$0800`-`$09FF`; and the game writes all eight, `$9A4B`
  and `$9A50` for Robin's pair and `s_B0C3` at `$B0C3` for the three
  creature pairs. Found by scanning the raw byte stream for stores into
  the page: the listing calls `s_B0C3` a subroutine but never worked out
  that its six `STX $07Fx` are the pointers.

- **`$0900`-`$09BF` is a tape routine, and it is not the game's.** The
  contributor was right that it is mastered-tape code and never runs.
  What it is took reading: it sets device 1, calls SAVE for the block at
  `$CC49`, then silences the SID, sets CIA2's timer A to `$0096` and plays
  a delta-coded stream from the tables at `$CE00`/`$CF00` out through
  `$D401`, with an NMI vector at `$CC07`. The proof that it is foreign is
  not that nothing names it - the game is one file and its entry is
  `$4000` - but that the helpers it calls are not where it expects them:
  `$CBEB` and `$CBA2` land in the middle of two of the game's own
  routines. It was written against a memory image that this one does not
  match, so it is a leftover of whatever mastered the tape.

- **`$0900`-`$09FF` is also live sprite data**, which the finding did not
  say and which matters more than the code: the page is the second and
  third creature slots, behind pointers `$24`-`$27`, and `$B16E`/`$B1B9`
  copy a creature's 128 bytes over it when a slot is used. The play
  snapshot shows the mechanism: `$08C0`, the first slot's second sprite,
  holds a creature's picture while `$0900` still holds the tape routine,
  because no creature has taken the second slot yet. So the bytes are
  "left over" and the addresses are in use.

- **`$0A00`-`$0FBF` renders as Robin swinging, and it is not the file's.**
  The rendering was right and the provenance was not: at the hand-over
  `$0A00` holds code, and in play it holds twelve mirrored copies of
  Robin's thirteen attack pictures, which `$96FA` builds at every
  `screen_setup`. Each byte goes through the pixel table at `$0300`, each
  result is stored where the table at `$8401` says, and `$972F` swaps the
  first and third byte of every three-byte row to turn the picture round.
  The thirteenth goes to `$FDE0`. They are read: `$9B90` tests `$981B`,
  which the step-left routine at `$995A` sets to 2, and patches the source
  of the copy at `$9E19` to the mirror, so a swing to the left is drawn
  from `$0A00` and a swing to the right from `$841D`.

- **`$1000`-`$105F` is a row buffer, and `$1216` onward is zero because
  the game zeroed it.** `$9605` and `$9670` shift rows through
  `$1000`-`$105F` while a screen is drawn, and `$4229`-`$424A` stores zero
  over all sixteen pages of `$1000`-`$1FFF` at every `screen_setup`. The
  contributor's "nothing references it" was half right: nothing references
  it by address, which is why the listing shows no reader, but it is read
  all the same through pointers the game sets up. A checkpoint armed on
  the range from the hand-over caught the first read at `$B4D1`.

- **The measurements, and the tool that made them.** `work/low_memory.py`
  does the five jobs: which routine writes a range, whether anything reads
  it, whether anything runs it, and from which snapshot. The answer to
  "does anything run `$0900`-`$09FF`" needed a boot from power-on with the
  tape's own keys, the sequence `run_boot.py` already had: a checkpoint on
  the page and one on `$4000`, then space, RETURN, space and 4. The
  `$4000` checkpoint stopped once - the game was reached - and the page's
  ran zero times, through the cracktro, the trainer menu, the title, the
  menu and twelve seconds of play.

- **Coverage.** The four ranges the game writes or clears before reading
  them are now excluded, each with its routine named: `$0000`-`$00FF`
  (`$4215` clears it at every screen), `$0200`-`$03FF` (`$96E1` and
  `$96B0` build both tables), `$0A00`-`$0FFF` (`$96FA` fills it) and
  `$1000`-`$1FFF` (`$4229` zeroes it). The sprite area at `$0800`-`$09FF`
  stayed counted and is now described, because the game does not write all
  of it. Together with four comments outside those ranges - the pointers,
  the two empty slots, the status panel's two 160-byte pictures and the
  thirteenth mirror - the figure went from 78.5 % to 84.1 %, 36,551 of
  43,442 bytes.

- **The pages had to stop reading the work area.** Excluding
  `$1000`-`$1FFF` took its bytes out of `listing.json`, and the Levels tab
  and the How it works tab drew the wood's path from the row table at
  `$126C`, which lives there: the browser check caught it at once with
  "the path adds to the picture", because with the table zeroed both layer
  buttons drew the same picture. Both pages now walk the sixteen row lists
  at `$EB28` themselves, sixteen steps of `1 + 2 x count` per row, which is
  how `$92F1` builds the table, and the walk was checked against the table
  in the play snapshot for rows 0 to 16 before it went in.

- **What went wrong on the way.** The emulator's `joy` call reaches no
  game here: holding left and fire on four different play snapshots left
  `$981B` at 1 and the player still, so the probe could not make Robin
  swing. The mirror's reader was settled by reading the code instead, and
  the page's provenance by the boot checkpoint. A first, plain boot probe
  armed its checkpoint and then waited 240 seconds at the cracktro's key
  wait without pressing a key, which is 240 seconds spent proving nothing.

## 17 December 2026: the win condition, and what it does not ask

- **The win is one test of three values and nothing else.** `$8F2C` reads
  `$D6` (magic arrows), `$88` (map row) and `$87` (map column) and sets
  `$D3` = 1 with `$D4` = `$FF` only at 3, 7 and 9. `$8EF6` calls it every
  pass of the play loop, so the test belongs to the frame and not to a
  door: whatever brings Robin to row 7 column 9, the next pass ends the
  run.

- **Nine scenarios, and seven of them are nothing at all.**
  `work/win_condition.py` pokes the three values from `work/play-safe.vsf`
  and arms a checkpoint on every store to `$D4`, so a scenario that stops
  names the ending it reached. With 0, 1 or 2 arrows on the cell no store
  happens: no message, no barrier, no death, the loop simply keeps going,
  which is the answer the contributor asked for. One column short, one row
  short and three arrows at the start of the wood are the same nothing.

- **A win on the last life wins.** `$8EF6` runs the death test, then
  `lose_life`, then the win test in the same pass, so a run whose energy
  runs out standing on the winning cell gets `$D4` = 0 from `$9FA7` and
  `$FF` from `$8F44` before the loop reads `$D3`. Held live with `$F7` at
  0 and `$5D` at 1, and again with two lives.

- **The room is not the marker.** Picture 33 sits at nine map cells - six
  straight (row 3 columns 8 and 12, row 4 column 6, row 7 columns 6 and 9,
  row 9 column 8) and three mirrored at `$A1` (row 4 columns 10 and 11,
  row 7 column 7) - and only row 7 column 9 wins. A player who reads the
  room as the goal will walk through the door eight other times and be
  told nothing.

- **The ending's frame, and the only lit pixels in the game.** Reading the
  panel's tail to close its last bare bytes found `ending_lines` (`$AF77`)
  painting a frame twice: `$0C` along the top and bottom colour-RAM rows
  and down the first and last column, then four lines through `line_draw`
  along the edges of the bitmap, from the endpoint pairs at `$AF61`. The
  plotter `pixel_plot` at `$A9CF` masks a pixel's two bits away, so the
  lines `aim_lines` draws during play wipe pixels out; `ending_lines`
  patches the mask instruction at `$AA0B` to `ORA $AA11,X` for its four
  lines and puts `AND $AA15,X` back afterwards. That patch is the only
  writer of a lit pixel in the image.

- **Two comments were wrong and are corrected in place.** `pixel_plot`'s
  said the row's low two bits picked the mask and stopped there; it is the
  column's low two bits, and the row's low three bits are added to a base
  from the 25-word table at `$982D` that walks the bitmap `$2000`-`$3F3F`
  in 320-byte steps, which is how 40 four-pixel strips of eight rows are
  laid out. `ending_lines`' said it restored the pointers "as it goes";
  it stores the `AND` once, after the last line.

- **Coverage.** The last 42 bare bytes of the ending are described - the
  high halves of the panel's row table at `$AE79`, the eleven glyph
  indexes the disassembler had typed as code at `$AEB4`, and the frame and
  its two patch operands at `$AF61` - and the two blocks are typed as data
  so the Source tab stops showing glyph indexes as instructions. The
  figure went from 84.1 % to 84.7 %, 36,832 of 43,509 bytes.

## 17 December 2026: the cast gets its names, and the hedgehog its page

- **The contributor was right about the hedgehog and the pictures say
  which one it is.** Every moving thing had been called a walker or a
  creature, and neither word was the game's. Rendering the banks settled
  it: the eight 96-byte pictures at `$707D` are a man walking with a hat
  and a cloak, the sixteen 104-byte pictures at `$69FD`-`$707C` are two
  kinds of sheriff's man (twelve with a crossbow at the side, four in a
  plumed hat), and the four 16-byte frames at `$755D` are a small round
  animal with a spiny back, a snout and short legs, eight rows tall and
  two cells wide. That last one is the thing `$BBD0` walks along Robin's
  map row, XORs into the bitmap at `$2F00` and charges a point of energy
  for: the hedgehog, and the only true creature in the wood.

- **The rename, and what it cost.** `symbols.json` now names the hedgehog
  cluster `hedgehog_*` (it was `object_*`), the men `character_*` (they
  were `creature_*` and `walker_*`), and the pages and the notes follow.
  The pages' one `sym()` call for a renamed symbol,
  `character_walk_picture_table`, was updated with it. `facts.md` and
  `features.md` were rewritten in place; `agent-history.md` keeps the old
  names, since its earlier entries describe the sessions that used them.

- **Four pictures the ledger had not described.** The four 104-byte
  pictures at `$6EDD`, `$6F45`, `$6FAD` and `$7015` had been left bare at
  64 bytes each, and `$F7B8`, `$F820` and `$F888` had been called "character
  pictures 12 and 13", which they are not: the sixteen slot pictures run
  `$69FD`-`$707C` with no gap, so `$6EDD`'s four are pictures 12 to 15,
  and the three at the top of memory are the frames a dying character
  falls through. Describing them took the figure from 84.7 % to 85.4 %.

- **Two reviews, read rather than recalled.** Lemon64 refuses automated
  access, so its reader review of 14 October 2025 by CheekyCommodoreGamer
  was read from the Wayback Machine's copy of 26 April 2026; it says
  "hedgehogs are far deadlier than the Sheriff's men!" and repeats, in its
  summary, "Hedgehogs are more dangerous than the guards". Zzap!64's
  review was read at everygamegoing.com, which carries it, and calls them
  "cute little hedgehogs". Both are quoted on the Graphics tab, whose new
  second section draws the four frames with the game's own sub-cell shift;
  C64-Wiki's advice about walking a little high or low of the path is in
  `facts.md` with the quotes.

- **What went wrong on the way.** Six layouts of the 96-byte bank were
  rendered before the right one was found, because the pictures are not a
  bitmap in any order but the last 96 bytes of a two-sprite window, copied
  32 bytes into the buffer at `$1BDC`. The page's existing
  `rwWindowFigure` had the answer in it all along.

## 17 December 2026, later: the cast panel, and the Hermit's cure

The contributor read the cast panel on the Graphics tab and reported four
things wrong with it, all of them display mistakes rather than analysis
mistakes: the four pictures behind `$69E5` came out as the upper half of a
figure, the eight 96-byte pictures at `$707D` were captioned a "walking
man" and drawn in one grey, the hedgehog came out in reverse video over a
grey third cell, and the soldier's palette was in doubt.

The first and the last needed the same check and gave different answers.
All sixteen 104-byte pictures go through `copy_character_picture` (`$B44A`),
which clears 24 bytes of a 128-byte window and copies the picture after
them, so a picture is drawn eight rows down a window of two sprites - and
that is how the page already drew all sixteen. The four therefore were
right, and the drawing was left alone; what changed is the copy, which
said the four were the Bishop on no evidence, and the thumbnail sheet,
whose canvases are 42 rows now and which draws the four with the colour of
the slot they wear. A first attempt at the four as rows of three bytes,
which is the layout a 104-byte picture looks like from the outside, put
them back as a different wrong shape and was taken out again. The
contributor's reading is the better one and stays a reading: the window
draws a bearded figure in a tall pointed hat with a staff, and the game
never names a picture.

The hedgehog was the page's own doing, twice over: a grey block stood for
the third cell the sub-cell shift needs, which is not what the game puts
behind the animal, and the frame's 1, 2 and 3 were painted in three
colours, so the spines came out white on grey. It is brown on black now,
with the lighter brown for the highlights, which is what the contributor
sees in play.

Naming the row walker went further than the drawing. `$B9B0` builds a
128-byte window at `$1BDC` - 32 bytes of a 0..31 ramp, then the 96-byte
picture - and `$B9DA` translates each byte through the table at `$0300`
and reverses every three-byte row in two loops that skip byte 63, which is
the byte a sprite does not display. So it is a sprite window and not a
picture painted into the bitmap, and the figure wears the shared pair
`$D025` = `$09` and `$D026` = `$0A` plus whatever colour the slot was
placed with. `$B41B` places the first slot with `$0F`, the light grey,
which is the white the longplay's capture shows on him. That is the
Hermit: the record at `$1C8C`-`$1C8F` is his, and the cure reads it.

The cure is `hermit_heal` at `$CE64`, called every pass of the play loop
from `$8ECB`, four instructions after the shop's three gates. It asks four
things - Robin's row `$88` is `$22`, his column `$87` is `$23`, the
Hermit's own column byte `$1C8D` under its high nibble is Robin's column,
and the box test at `$CE39` returns the carry set - and then does `INC
$F7`, capped at `$26`. That single increment is the whole of the
documentation's "though thou be near death can cure thee of all ails", and
it is the only `INC $F7` in the image; it is also why the longplay met the
Hermit and came away with nothing, because he heals one point a pass while
Robin is standing still inside the box, and a tool-assisted route does not
stand still. `$CE39` patches its own operands from the hut's picture byte
`$937E`, the same trick the shop's `$CD6F` uses.

Two comments went in with the symbols (`hermit_heal`, `hermit_box_test`),
and the symbols were renamed to match: `character_walk_picture_00`-`07`
are `hermit_picture_0`-`7` and their table is `hermit_picture_table`. The
figure went from 85.4 % to 85.5 %.

## 17 December 2026, the coverage pass

The maintainer's comment on the pull request asks for another pass towards
100 % explained, so this one worked `coverage.py`'s queue from the top
rather than following a feature. It started at 85.5 % with 6,298 bytes
bare in 361 runs, most of them small: the disassembler had split eleven
tables at their first byte and named the rest `f_XXXX`, and the queue
counted each fragment as its own undescribed thing.

The biggest single run was the release's own support page. `$4000` is
`jmp startup_vectors`; `$4003` is the random generator, which counts
`$4020`/`$4021` and folds it with the timer at `$DC04` and a byte of
`$81CA`; `$4036`, `$4044`, `$4052`, `$4060` and `$406E` are five copies
of one four-instruction routine, each adding the byte in A to a different
sixteen-bit pointer; `$40D2` and `$40F1` fill screen memory from `$0400`
and colour RAM from `$D800` in four chunks of 250; `$4111` is the pause
the game spends seven calls in; `$412E` scans five keys of the keyboard
matrix into `$2F` through the three tables at `$414F`, `$4154` and
`$4159`; `$4162` splits a byte into hundreds, tens and ones for the
panel's numbers; and `$4190` clears `$2000`-`$3FFF` by patching its own
store operand. `$402E` holds eight one-bit masks, and the first search
over the plain `lda`/`sta` forms found no reader at all; widening the
search to every absolute addressing mode found two, `mark_area` at
`$CDA6` and `area_percent` at `$CDB6`, which set and count the bits of the
covered map at `$1C70`. The comment was corrected before the commit, which
is the whole reason the skill asks for the search rather than the guess.

The rest of the pass was data whose structure the code already gives: the
tails of the table at `$69BD`, the corpse words at `$69D5`, the four
pictures at `$69E5`, the Hermit's eight at `$69ED`, the slot records at
`$737D`, the hedgehog's frames and the bitmap frames' table, the attack
tables at `$83C9`-`$8401`, the thirty-five-word figure bank at `$799F`,
the small things' 48 columns, rows and cells at `$C256`-`$C2B6` and the
big things' 32 at `$C4B3`-`$C4F3`, the four 24-byte patterns of the arrow
indicator at `$C760`, the control tables at `$AD1A`/`$AD4A`, the eight
carried-list records at `$CB11`, the corpse's two strips, and the panel's
arrow and head at `$794F`-`$798F`.

Sixty-four comments took the figure from 85.5 % to 88.5 %: code 81.1 %,
data 91.8 %, 5,003 bytes still bare in about 330 runs.

## 17 December 2026, the targets the last pass listed

The next run took the list the coverage pass left in `TODO.md` rather than
hunting the queue again, and it moved the figure from 88.5 % to 91.5 %
(code 83.7 %, data 94.9 %, 3,705 bytes bare in about 290 runs) with
twenty-four comments.

The five 112-byte blocks at `$C81B`-`$C9DB` were the largest thing on the
list and turned out to be the weapons: `draw_weapon` at `$CA7B` clears
four bitmap runs at `$3B10`, `$3C50`, `$3D90` and `$3ED0`, draws the four
14-byte cell pictures that hold the lettering of the strip, and then fills
the runs from the five blocks - three rows of the sword when `$A9` bit 0
is set, and the bow's top row plus an OR of its second row when bit 1 is.
The bow is ORed into the row the sword occupies, not exclusive-ORed, and
that is worth saying because the two weapons can then be seen together.
The first search for readers of those addresses returned two false
positives, at `$9E9D` and `$B4C0`, which are operands of instructions the
disassembler had decoded inside a data block; the real readers are the
`lda $C8FB,y`-style instructions inside `$CA7B`, and finding them meant
reading the routine rather than trusting the scan.

The rest of the list: the Witch's four bitmap rows at `$FD28`-`$FD70`
with `draw_witch_figure` at `$C127`; `$BF0F`, which steps the figure that
walks the picture itself through the five frames at `$75BD`; `$A00F`,
which is the dissolve of Robin's own sprite pictures when the last life
goes, and the index list at `$9FDF` it walks; `$4332`, the clear of the
1,440-byte letter buffer at `$1394`; `$CD37`, which spends three bags of
gold out of the carried list; and `$C3C7`, which is not a routine at all
but the immediate operand of a `lda` that `place_small_items` patches, so
the disassembler had split a routine at its own operand.

Two comments from the previous pass were corrected while reading: the
tables at `$78A7`/`$78A8` and `$78AF`/`$78B0` are not word tables but
byte pairs, a pointer split low and high and two colour bytes, and the
big things are the same shape at `$C47B`-`$C480`. The three row entries
at `$F04E`, `$F5D6` and `$F754` are written up as never followed, which
is what rows 16 to 19 drawing no second list means.

## 17 December 2026, the row tables and the last named targets

This run took the rest of the list: 91.5 % to 92.4 % (40,216 of 43,509,
code 85.2 %, data 95.6 %, 3,293 bytes bare in about 280 runs) with nine
comments.

Four of them are word tables and their readers. `$8F75` points at the
bitmap rows from `$2000` forty bytes apart, `$8F95` at the rows of the
letter buffer at `$1394` five bytes apart, `$976D` at the colour RAM rows
from `$D828`, and `$982D` at the rows of a picture block, `$2040`, `$2180`
and on, 320 bytes a row. The first two are read together at `$9126`; the
last two by `$99A5`, `$9CBF`, `$9E3D`, `$9F2E` and `$A7ED`. Each was
found the same way: search the address in every absolute addressing mode,
then read the routine that came back.

`$B9B0` is the window builder behind the Hermit and it settles a question
the graphics page raised: it writes a ramp of 0 to 31 into the 32 bytes at
`$1BDC` and then the 96-byte picture at `$1BFC`, where `copy_character_picture`
writes 24 zeros and a 104-byte picture. Two pieces of code build the same
slot's window in two different shapes, which is why the Hermit's picture
does not line up with the character pictures'.

The rest: `$9B90`, which patches the attack's source pointer from `$83E5`
or `$8401`; `$B1CA`, which places the three figures on a new screen;
`$A03A`, the dissolve's counter and the two clearing loops after it; and
`$9561`, a clear that only acts on row 11 column 11 of the map.

`$AC26` was the last of the named targets and is a routine the
disassembler had typed as data: it clears `$45`, calls `$CE41` and draws
eighteen entries through `$A7D8`, and no jump or call in the image names
it. It is written up as code that never runs, which is a different claim
from a gap and had to be checked rather than assumed.

What is left has no shortcuts: every remaining bare run is its own
symbol, so there is no tail to fold into a described neighbour, and the
work is one reading per run - the code between `$94CC` and `$C513` first,
then about 250 small fragments, most of them an operand byte of an
instruction that patches itself.

## 17 December 2026, the code between $94CC and $C513

92.4 % to 93.4 % (40,625 of 43,509, code 88.0 %, data 95.7 %, 2,884 bytes
bare in about 270 runs) with ten comments, all of them routines the passes
before had listed but not read.

Two are the status panel's drawing: `$CC48` fills a 16 by 20 block from
`$3900` with the pattern at `$CC94`, and `$CC69` draws the energy bar by
writing the character `$A2` into screen memory from `$0720` once for each
point of `$F7` and zeroing the rest of the row - so the bar is screen
cells, not the bitmap.

`copy_character_picture` at `$B44A` turned out to do more than its name:
it copies the 104 bytes after the 24 zeros, steps the window pointer `$80`
on, and then reads the soldier's record and jumps to `fire_shot_right` or
`fire_shot_left`. A soldier placed on a screen takes his shot in the same
call, which is why the pair is never seen without one.

The rest: `$B5A7`, the operand `character_a_step` patches with the frame
number and the walking-off-the-end branch beside it; `$B90C`, the four
bytes `$B8FC` that seed the Hermit's bounds and frame; `$B34D`, the search
over the twelve positions round Robin; `$BCE2`, the tail of the hedgehog's
step; `$92F1`, which builds the row table at `$126C`; `$9B23`, which picks
the attack by what is carried; and `$9D88`, which shifts the attack's
script buffer down a row.

One of those was not code at all in the usual sense: `$92F1` had been typed
as data by the disassembler and is the routine that fills `$126C`, which is
worth knowing because the row table's contents then need no separate
explanation.

## 17 December 2026, the helper, and what it bought

93.4 % to 94.6 % (41,166 of 43,509, code 89.8 %, data 96.7 %, 2,343 bytes
bare in 239 runs) with fifteen comments, and for the first time a tool of
this run's own: a scratch script that prints, for every bare run, the
symbol at its address, the bytes, the commented routine round it and every
absolute reference to it. Doing the same by hand cost most of the last two
passes; the script is forty lines and turned the queue into a list to
review. It is written up in `kit-feedback.md` as a candidate for
`kit/scripts/`, because every game that gets past 90 % will want it.

What it found, in the order the queue gave it: `$9597`, the picture
decoder that brings a block into `$1000` and translates every byte through
`$0300`, with `$4229` clearing that buffer first; `$424B` and `$426D`, the
release's own screen build - the sprite registers cleared and the border
flashed, then sixteen sixteen-byte blocks expanded from `$10EC` into
`$2280`; `$81CA`, which turns out to be part of the random generator's
diet, because `random` exclusive-ors a byte of the picture bank into every
number it draws; `$BC2D` and `$BCBF`, the hedgehog's step and draw tails;
`$A148`, where `music_frame` writes voice 2's frequency to `$D407`/`$D408`
and voice 3's high byte to `$D40B`; `$E9C1`, the high half of
`map_row_pointers`; `$C01B`, a ramp of 0 to 31 that the warp shuffles by
reading it at two patched operands; `$C2E6`, `$C337` and `$C513`, the three
places a screen's spots are emptied or filled a byte at a time; `$BE5D`,
the warp's destination choice; and `$9B62`, the start of an attack.

The random-generator finding is the one with consequences beyond coverage:
the game's numbers depend on the picture in memory, so a plan drawn from a
snapshot with different pictures in `$799F` would not match another run's.

**17 December 2026, a pass over the operand bytes.** The helper listed
thirteen runs, and seven of them turned out to be bytes the routine above
writes into its own code rather than instructions: `$B408` (the fallen
character's number, stored there by `$B3F9`), `$B7B2` and `$B80A` (the two
shot numbers, `$B79A` and `$B7F2`), `$B53D` (the low byte of the picture
address, `$B529`), `$AA7D` (the column the screen wipe mirrors, `$AA76`),
`$C087` (how far the witch's sprite build has got, `$C067`) and `$C5CF`
(which pair of blocks the big-item copy moves, `$C5B4`). Each reads as
nonsense under a disassembler, which is what made them look hard; the way
to find one is to search for a store to the byte's own address rather than
for code that reads across it. `facts.md` carries the table.

The other six were ordinary: the twenty-six screens `random_spot` leaves
alone at `$9428`, the fill of the hedgehog's cell table at `$439B`, the
mark's two halves at `$94EC` and `$951A`, the walk-picture picker at
`$99E8` and the pair of waits `bitmap_blit` spends between quarters of the
picture at `$BEF3`. Thirteen comments, 94.6 % to 95.5 % (41,541 of 43,509,
code 92.2 %, data 96.9 %), 1,968 bytes bare in 226 runs. The next list is
headed by the two `unread_code_b` tables at `$97A0` and `$97C0`, which need
reading as their own thing rather than as fragments of the routine round
them.

**17 December 2026, the top of the list from the last pass.** The two runs
the listing called `unread_code_b` tables were the interesting find:
`$97A0` and `$97C0` are the high halves of two tables of addresses that
`play_tick` copies over its own operands, so there is no call to any of the
eight walk routines and the bytes read as junk. `facts.md` now has the
section. The routine they sit in was not unread at all — `$8D43` calls it —
so it was renamed `decode_attack_pictures` and given a comment.

The rest of the pass named the hedgehog's sixteen-byte picture at `$758D`
and the seeding of its twenty slots at `$BC90`, the six sprite pointers
`start_play` sets at `$B0C3`, the four twenty-four-byte lists `play_strips`
copies at `$AAD2`, `$AAEA`, `$AB08` and `$AB20`, the column clear at
`$C23E`, the strike-mark wipe at `$A05E`, the zero-page clear at `$4215`
(which parks `$30` in an operand before clearing, then puts it back), the
picture copy's tail at `$B756` and six more patched operands: `$A12D`,
`$9548`, `$B58E`, `$9DA9`, `$A8F0` and `$C312`. Twenty-two comments,
95.5 % to 96.7 % (42,076 of 43,509, code 94.2 %, data 97.8 %), 1,433 bytes
bare in 204 runs.

Four runs stay hard on purpose: the block shuffle at `$9605` writes a byte
into the opcode of the store below it, the second hedgehog picture at
`$7575` has one reference and no reading yet, `$BBBB` is the address the
snapshot happens to hold in a `jsr` that is always patched first, and the
pointer tables at `$696D`-`$69A9` are read only by a routine at `$A67E`
that has not been read.

## The pass of 18 December 2026: coverage to 100 %

The contributor asked for the remaining gaps to be closed. The emulator
and the disassembler were both stopped, and the launcher would have rebuilt
the project from `symbols.json` anyway, so this pass worked from the three
files that are committed: `symbols.json` for what is known, `listing.json`
for the disassembly and every cross-reference, and `work/play-forest.vsf`
for the bytes. That is the loop `50-coverage` describes with the last step
replaced: `symbols.json` edited directly, then `listing.py <game>
work/play-forest.vsf` to rebuild, then `coverage.py` to measure. Every hand
edit is named in `TODO.md`.

Three small tools carried the pass, and each is the shape of a kit script
that does not exist yet:

- `work/covqueue.py` prints the bare runs with, for each, the symbol that
  owns it, the instruction its bytes belong to, and every instruction that
  names the address. The queue's own wording ("no comment on `a_9634`")
  names a fragment; the instruction under it is what says whether the
  fragment is an operand byte, a variable, or a table's first byte.
- `work/frag.py` prints, for each bare run, the chain of symbols inside it
  and the block type it lies in. This was the discovery of the pass: most
  of the 96 runs were not separate work at all but one table the
  disassembler had cut at a byte an operand named, and each cut symbol
  started a span of its own, so the run could only be closed by either
  writing a comment on every fragment or deleting the fragments. Deleting
  them and describing the table once closed 300 bytes in one batch, and
  the chain printout is what makes the choice visible.
- `work/unc.py` prints, for each stretch on the listing's "data the ledger
  cannot see" list, the block it lies in and the symbol before it. That
  list is printed under the coverage figure but is easy to read as advice
  rather than as work: it was 25 stretches and 1,244 bytes, and six of
  them were code reached only through a patched `jmp`, including the bow's
  whole attack at `$9CF2`.

Two traps took time. Typing a block to give a symbol the long reach also
counts every other byte in it, so typing the 608-byte block at
`$C81B`-`$CA7A` to describe 56 bytes made 350 bytes bare at once: the fix
is `block.py`, which splits the covering block instead of retyping it.
And a `"type"` key in the edit file meant a symbol's type in one branch of
the writer and a block's type in another, which silently turned the bow's
attack block from code into data and moved 82 bytes from the code column
to the data one; the block types were checked against the ledger's two
totals afterwards.

The pass added 85 comments and deleted 79 fragment symbols. Coverage went
from 96.7 % to 100.0 % (43,794 of 43,794 tracked bytes at the time), and
the uncounted list from 25 stretches, 1,244 bytes, to nothing, which took
the denominator to 45,116 bytes with every one of them explained. No
comment of this pass has been sampled by a second model, and none of the
four "hard on purpose" runs listed at the end of the previous entry is
still bare: `$9605`'s self-patched store is described as a swap through an
immediate, `$7575` is the hedgehog's second frame, `$BBBB` is an entry
three operands are patched to, and the tables at `$696D`-`$69A9` are the
ground band's colours, read by `status_panel_draw`.
## The pass of 18 December 2026: naming the zero page

The contributor asked for the zero-page variables to be named, the
essential ones if not all of them, so this pass worked the 205 addresses
the ledger had as `zpa_01`-style placeholders and named every one, with a
comment on each saying what the code does to it and which routines do it.

No disassembler was running, so the reading came from the snapshot. Two
helpers did most of the work and are worth keeping. `work/zp.py` decodes
every block `symbols.json` types as code from `work/play-forest.vsf` and
counts the accesses to each zero-page address, with the routine each
access lies in; its `census` output is a table of reads, writes and the
routines that do them, and that table is what split the area into groups
before a line of code was read. `work/ctx.py` then printed the accesses
to one address with three instructions of context and the routine's own
header comment, which is what turned "`$A2` is used by the hedgehog" into
"`$A2` is the hedgehog's record: the low nibble its map column, the high
bits the phase of its walk".

The listing's existing comments carried a lot of the answer already, so
the pass began by collecting them: `work/zpdoss.py` gathers, for every
address, every comment in the listing and every line of `facts.md` and
`features.md` that names it. That docket said at once which addresses
were already understood (`$A9` the weapon, `$F7` the energy, `$33` the
decoded stick) and which were blank.

What the pass found:

- **Six scratch pointers, not variables.** `$02`-`$0B` and `$14`/`$15`
  are six 16-bit pointers with an adder each, and no routine keeps a
  meaning in one: the same pair is the screen fill, a picture source and
  a column wipe in three different callers. They are named
  `copy_pointer_one` to `copy_pointer_six` for what they are, and each
  comment lists where its routines point them. `$14`/`$15` is the pair
  nothing uses: its adder at `$407C` has no caller and no instruction
  reads or writes either byte. `$11` has no access at all, so its symbol
  is `unread_pointer` and says so.
- **`$30` is two flags.** `read_joystick` tests it to choose the keyboard
  path or control port 2, and `play_strips` tests the same byte to choose
  one of two pairs of strips round the play row. That also corrects two
  committed names: the title menu's entries at `$AC16` and `$AC1E` were
  `music_off` and `music_on`, from a comment that read the call to
  `play_strips` as a music switch. Nothing in the music player reads
  `$30` - `music_frame` reads `$46`-`$53` - so they are now
  `keyboard_mode` and `joystick_mode`. `play_video_setup` sets the byte
  to `$FF` at `$8D7D`, which the old comment did not mention.
- **The decoder writes `$70` twice.** At `$95D1`-`$95D7` it loads `$C8`
  and `$10` and stores both into `$70`, where the second store was meant
  to be `$71`: the pair it builds for the second half of the buffer is
  never `$10C8`. The bytes were checked against the snapshot rather than
  trusted from the disassembly, and the tail at `$9642` works on `$10C8`
  by absolute address, so the slip does no harm.
- **Five bytes are written and never read**: `$38`, `$39`, `$8E`, `$EC`
  and `$EF`, with `$DE` a sixth. Each is named for what the code does to
  it and its comment says nothing reads it, rather than being given an
  invented purpose.

The pass added 207 comments and renamed 207 symbols, plus the two menu
entries. Nothing was deleted and no byte changed type, so coverage stayed
where the previous pass left it: 100.0 %, 45,116 of 45,116 bytes.

Two things a later pass can take. The listing's own build note still
lists 38 routines that keep the disassembler's name (`s_4036`, `s_4044`,
`s_4052` and the rest), which are the six adders and the release's own
support code; they are in `TODO.md`. And the `$70`/`$71` slip, the six
unread bytes and the unused `$14`/`$15` pair are all harmless, so none of
them needs a code change: they are in `facts.md` under "The zero page".

## 19 and 20 December 2026: the maintainer's check and the Silver pass

A maintainer (air) asked for Silver, with ten notes on the pages. The run
was on claude-opus-5-5, which is proven, and it did the maintainer's check
the unrecorded model needed.

- **The check.** A sample of 65 (seed 61219) found 36 wrong, so the whole
  listing was audited: 1,032 comments in six ranges, one checker
  each, and every claim in `facts.md` and `features.md`, with 661
  corrected. A second sample (seed 61220) found 4, which were corrected
  with two more comments that made the same claim.
- **The original tape.** `kit/c64/tap.py` reads the original `.tap`, so
  `media.json` lists its eleven blocks: the Arc of Yesod preview that opens
  side one, the loader, the loading picture in three blocks, and the game.
  Block 5 holds the code that shows the picture, which is where its cyan
  background and grey border come from.
- **The pages run the game.** The old pages carried JavaScript copies of
  the drawing routines, and their counts were wrong in places (38 pictures
  and 116 mirrored screens on the map, where the map uses 37 and mirrors
  114). Every widget now boots the listing's bytes from `$4000` in the
  kit's machine (`reference/robin-page.js`). Two things had to be learned
  first: the listing is the game as it stood in play, and the game patches
  86 bytes of its own code on the way there, so those are put back from
  `work/entry.vsf` or the start-up builds the hedgehog's table a row too
  low; and the box tests are 20 pixels times a byte wide, not 16, which a
  first guess had wrong and the shop scene showed.
- **Finds.** The crowned figure C64-Wiki calls the King was open in
  `features.md`; run whole, his screen refuses the sword, two soldiers
  walk in, and Robin is put in the castle's blue rooms with nothing lost.
  The two `$FF` map cells stop the processor on `$42` at `$958D` if Robin
  is put there, and walls keep him out. The Hermit's cure never looks at
  the weapons the instructions say he forbids. The winning room's picture
  is used nine times, and a strip of rubble is the only difference.
  The unarmed swing is a wooden staff, the quarterstaff of Computer
  Gamer's review; an
  early draft of the Graphics text called it bare hands until the
  pictures were looked at closely.
- **The Overview** is from the cassette inlay, the four magazines of 1985
  and 1986 read off their scans, Planet Sinclair's 1997 interviews with
  Odin's staff, and the High Voltage SID Collection, whose credit for the
  music differs from the staff's own.
- **The reader review** (`75-review`, claude-opus-5-5, a reader that
  wrote none of the pages, its report in `work/reports/reader-review.md`)
  found ten weaknesses, thirteen sentences it had to read twice and four
  findings in the notes that no page used. Fixed: the swing scene gained
  the bank, where the blade passes over a soldier (y 46; the swing kills
  only for y 56 to 95); the staff and the sword kill on the same frame,
  which became a Discoveries section; the score on the end panel is
  explained, with the panel's MAGIC ARROWS beside the instructions'
  "charmed"; the Bishop's guard comes back with two more bags each time;
  the four pictures no map byte names (29, 30, 39 and 40) are drawn on
  Maps, and the castle's range of pictures was corrected; the hedgehog's
  four frames are drawn large on Graphics; the strip under the wood is
  labelled once on How it works; the Overview no longer says the longplay
  shows the Hermit; every sentence in the table was rewritten. Left, with
  the reason: the two missing screens are not marked by a wall on Maps,
  since the walls are scenery the screens around them already draw (the
  How it works buttons that step onto them are now named "Step through
  the map", and the screen's line says walls keep Robin out); the flowers that may run short
  went to `TODO.md`, because nobody has played a long game to see it.

## 21 December 2026: the run's model

The session that made the run named no model, so `game.json` had
`unknown` until the contributor answered a maintainer's question on the
pull request (#1166, 21 December 2026): the run was made with DeepSeek
v4.1 Flash hosted by Mistral, in the Mistral Vibe harness that the
commits' co-author trailers name, as a test of how an open-weight model
does with the kit. `game.json` now records it as
`deepseek/deepseek-v4.1-flash`, the id `games/c64/chiller` already uses
for the same model, with the host in `model`. The model is not proven,
so nothing changes for the tier: the maintainer's check of 19 and 20
December is what made the game Silver. In the same answer the contributor
named what the model got wrong, and the entries above bear each one out:
the King was still open in `features.md` at 100 % coverage until the
maintainer's pass ran him, the run's pages drew every lit pixel of a map tile
in one colour, and one of its kit asks (#1237) was closed because
`kit/c64/INSTALL.md` already said it.

## 30 December 2026: the Sound tab

The music section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
