# Varmit on the Commodore 16

## Build and conventions

PAL C16, 16 KB. The file and route to the unpacked image are in
[orientation.md](orientation.md). Addresses below refer to the snapshot
at $2B95. The $1000–$10F6 preamble contains runs of 128 zeroes, 96 $FFs,
16 spaces and seven zeroes. The jump sequence begins at $10F7. The
ledger covers 12,041 bytes through $3FFF. It includes 4,420 bytes of
instructions and 7,621 of data. The live code map records a subset.

$D8–$E8 serve as scratch, pointers and input. The rectangle routine
$2DA6 takes width at $DA, column and row at $DC/$DD, height in X and
initial character in Y. It increments the character after each write
unless it is space. $2A4C sets the rectangle for the miner. Many copies
use the address immediately before a table with indices counting down
to one. No inline argument convention is needed for the traced calls.
$0332 and $0333 index rooms and layouts from zero. Reader-facing numbers
start at one. Coordinates are character cells from zero at top left.

| Contents | Addresses |
|---|---|
| Score and TOP, most significant packed decimal pair first | $0334–$0336, $0337–$0339 |
| Lives and outstanding nuggets | $0365, $0366 |
| Music gate, volume, ticks remaining, next note | $0368, $036A–$036C |
| Miner origin, pending pose, direction, ladder links, animation phase, climbing and short flags | $036D–$0376 |
| Half count, hand and pass counter | $0377–$0379 |
| Path cursors, last indices and active masks | $037F–$0381, $0385–$0387, $038B–$038D |
| Width, height, X, relative Y and glyph arrays, each three bytes | $0391, $0397, $039D, $03A3, $03A9 |
| Decimal mine on welcome, path direction, jump and step index | $03AF, $03B0, $03BD, $03BE |
| TED attributes, displayed codes and glyphs | $0800, $0C00, $2000 |
| Prize and motion sources | $1200–$166F |
| Music, paths, pickup and centre tables, then 16 skylines | $2C08–$2DA5, $3100–$337F, $33F2–$35FF, $3600–$3FFF |

## Frame and clock

$2A00 selects the RAM font and installs $2A33. The register census
finds 67 direct instructions naming 17 registers. $2A75 selects
$00/$08/$48 above the divide and sets up the next interrupt at the
line in $2A8A. $2A8E switches to $06/$36/$46 below, reads $FF08 with
$FD and schedules line $FF. $304E samples $FF1E for the choice of
$BA or $BC. The first compare at setup is line ten. The title uses
$3A and the end tally uses $1A.

$17BE, $181A and $11F7 count 240 passes twice per clock step.
$3014 tests for hand eight before pickup. From zero that is 3,840
updates. $1A1C takes control, sweeps the second voice six times per
line and reduces the split to $3A, then jumps to $19A4. The miner's
height plays no part here. $3083 delays with an outer count of 255
and an inner count of 40 in the first circuit.

Live from the first room, a 480-frame window beginning inside a frame
gave 192 polls, 958 raster entries and 479 music ticks. With the machine
aligned by frame stepping, a further 500 complete frames gave 201 polls,
1,000 raster entries and 500 music ticks. The main loop and the music
have different time bases. Forcing counters 1,7,239 at $0377 gave hand
8 and a sweep to the loss routine in 75 video frames in that trial.

## Controls and collisions

$3000 calls $FF9F, takes $C6 and bypasses the horizontal test during a
climb. $1709–$177A try left, right, up and down, with active-low stick
bits 2,3,0,1. The keyboard tables are Z C B M period, X V N comma
slash, Q R I @ plus, S F K colon asterisk. $1FEA checks
$0543 and $3380 tests bit 4 of $E8. $1E65 tests the modifier byte or
stick up, then the ladder and jump flags. Live, Shift, Control and
Commodore each reached $339C. Port two fire gave $E8 = $7F with
$0543 = 1, and up gave $FE with $0543 = 0. Both began jumps on
open ground. Plus ($36) climbed from row 15 to 14. Right cursor ($33) stayed on row 15.

The miner spans two columns. $2DF3 and $2E16 cross the edges at 0
and 38 via $29BB and $29E6. The rooms form a ring. $1A40 and $1A73
test for exactly $59 at column 19 from 21 going left or 17 going
right, selecting the gallery for unsigned rows 0–9, 10–15, 16–255.
Shaft travel at X = 19 uses $2E45 and $2E93 with $0372 and $0373.
$11E1 releases the horizontal lock at rows 9, 15, 21. Live from
(1,9), 18 X polls then six S polls reached (19,15). Six Q polls
returned to (19,9). Walking left at the start reached room 16.

$17AC admits the crouch outside column 19 if bit 1 is set or the
stick byte equals $FD. $177E clears the top 16 bytes. $3068 computes
the short flag from a zero at $22E9. Exactly $14 at $2308 skips jump
processing. $1E8A applies $10F7 as up, up, five holds, down, down.
A live Shift jump gave rows 8,7,7,7,7,7,7,8,9. Movement continues.
$1DA8 tests each enabled object of width w and height h at origin
(u,v) against X−w+1 ≤ u ≤ X+1 and Y−h+1+short ≤ v ≤ Y+2,
with byte wrap. $1E25 jumps to loss. The check follows the pickup,
hazard update and jump, ahead of the clear test at $308D.

## Rooms and art

$2800 takes room r's 160 cells from $3600 + 160r. $1FDF also uses
room 12 at $3CE0 beneath the title. $1F57 places the $C8–$FF logo
in four rows of fourteen, with $1FA2 credit, $1FB0 signature, $1FB8
copyright line and $1FCC prompt. $2000 holds copyright, codes 1–26
are capitals and $21–$34 are the left and right digit halves.
$2AB4 uses the panel at $34F2. $2ACF displays three pairs as six
digits. $2B1F and $2B4D rebuild the faces and dollar signs.

For layout m, $2829 takes $3580 + 8m + (r mod 8), high nibble first
for r < 8. $2865 indexes $355C/$3568/$3574 with that pattern. The
three pairs start with $1F for open, $59 for wall or $53 for ladder.
$1183 and $119A turn the last two pairs into flags. $1100 repairs
the rungs. The first four mine rows use patterns 1–4, all wall-free.

$16D3 and $1CE1 take $3300 + 16(m mod 8) + r. Bits 0–2 select
the occupied galleries in the first eight layouts and bits 4–6
in the second eight. $1D02 and $1D4D select types and paths by room.
$32C0 and $32E0 pack upper and middle choices in the low and high
halves. $32D0 and $32F0 give the bottom choices. The upper path
uses three bits. $3188/$3190 index pages $31/$32. $32B8 gives
inclusive limits 38,29,0,0,31,31,38,38. $1C6B moves along these
streams, counting down after crossing right, up after crossing left.
Add 7,13,19 for the screen row ($1C27, $1E00).

$1CD3/$1CD7/$32B4 give bat $71 (3×1), loaded tub $69 (2×2),
rock $6D (2×2), cart $63 (3×2). $1AA6 alternates the live
pictures when $0374 equals two. $2980 uses $2964/$29B5 for
pairs of walking and climbing poses, $1400–$14BF and $1520–$157F.
The six cells at $22E8 change underneath the miner on screen.

## Gold, lives and records

$1F27 clears points and layout, gives four lives, ten targets and
welcome number 01. $1EFD copies sixteen bytes from $33F2 + 16m
to $354C. All sixteen layouts have ten nonzero low fields and
sixteen nonzero high fields. Slot 1–6 uses $3540/$3546, left
then right on each floor. $1823 accepts X = 8,9,10 or 28,29,30,
with the wall test's three row bands. $186D and $1884 patch
$192D for 250 or 100 decimal additions. $18D1 consumes the low
nibble and one target. $18E2 consumes the high nibble.
$1ECC copies 32 bytes at $1200 + 32m to $22A8. In mines 3,6,9,12,16
all 32 equal the nugget at $2278. Live with mine 3 selected before
setup and the miner placed on each object, $16 became $06 then $00,
points 0,100,350 and remaining gold 10,10,9.

$19A4 leads to DEC $0365 at $19FE. A retry goes to $30AE,
bypassing $30AB. $1E30 clears $0368–$038F and resets the room
and position. The prize list, points and target survive. $03B0
also survives, selecting path direction at $1D98 and $1C88.
$1ECC clears the jump flag. Its index is set on the next jump.
Live after a forced timeout with both starting objects collected,
the new attempt had three lives, nine targets, 350 points and
$354C = 0 at (1,9). Forcing the last loss from there gave 850.

$1B08 and $1B6C award 256 times (8 − hand). $2945 wraps the
layout at 16 and writes $88 to $3084. $03AF advances separately
in decimal. Live with layout sixteen, hand six and target forced
to zero, 1,750 became 2,262 and the next setup gave layout zero,
display 17, delay 136. $2FA2 and $1670 award 4 × 125 per layout
down to and including index zero after the last life. This counts
the current circuit. $33CD requires all three byte pairs to be
at least their counterparts before $31A0 copies the score. Live
calls rejected 000100 over 000099 and 010000 over 009999, and
accepted 000150 over 000050. $2AFB clears TOP at initial startup.

## Sound

$1912 and $2B9D run on the high compare. A countdown of eight
sets voice one to $3FE. The event uses an index into $2C38
(low) and $2C08 (high). $30B7 selects 30 notes at $2D6A with
$2D88 durations totalling 1,088 ticks and volume decaying to two.
$339C selects 80 at $2CB8 with $2C68 lengths totalling 1,536
ticks and a steady 15. The shared register $FF12 keeps its other
bits. Step sounds at $2A5C/$1A0F use $C0 or $E8 according to
whether the row has reached 17. $18F0 gives a pickup priority on
voice two. Gold gets 32 passes and a prize ten. The flood,
life loss and bonus routines write their own sweeps.
The tune writes $50 plus the volume to $FF11, so voice two stays
on noise under both tunes. $30B7, $1E55, $18FE and $2A6E park it
at $3FE, where plus4emu, VICE and YAPE hold it still and silent.
Footsteps and pickups are therefore noise. The flood's $2F is the
only square on voice two; life loss and the bonus write $4F.

## The listing's error rate

Seed 20261212 drew 60 of 283 comments. An independent gpt-6.3-astra
checker found two wrong details. Both were corrected. The estimated
pre-correction rate is 3.3% (Wilson 95% interval 0.9% to 11.4%).
The checker may have missed errors. Plus is the fifth up key at
$1752. The 80-byte copy at $2AB4 starts with two pickup offsets and
continues with 78 status cells. The panel label at $34F2 now also
explains the boundary. This was a sample, with a full audit outstanding.

## Live tests and the page checks

- From the title at $1FEA, start on Shift. For the first life hold X
  for 18 reads at $300C, S for six, then Z. For the other three use
  Z. The first loss reached $19A4 at poll 173 in room 13 at (26,15)
  with 450 points. Each subsequent loss came on poll 98 in room 14
  at (20,9) with 550. After the bonus TOP was 1,050. Start again and
  hold X on all four lives. Each loss occurred on poll 251 in room
  seven at (18,9) with 800 points. At $1FEA the score read 1,300 and
  TOP still read 1,050. The same eight losses and totals occurred on
  the kit CPU in test_varmit.js. The test supplies the ROM key result
  at $3000, omits the waits, and runs the two games consecutively.
- Two Z polls then one X poll from (1,9) crossed left and returned.
  The upper mask was now one and the bat at (37,9). The fresh entrance
  clears it at $1E30 and skips $2F00. A separate live climb with
  18 X, six S and three plus polls reached (19,12).
- The opening frame three frames after the stationary snapshot gave
  zero differing pixels out of 64,000 in the 320×200 window at (32,47)
  in reference/opening.png. $FF06/$FF07 read $1B/$90 and $FF13/$FF14
  read $21/$0F. The split appeared at window row 184. The motion
  sources matched $1400, $14C0, $1630, $1580 and $1600. The page test
  retains the hash of this RGBA window.
- test_varmit.js takes the functions from the pages. It checks 256
  rooms, 40,560 active positions in both directions over 40 steps,
  all 416 pickups, 78 bat cases, 30,000 pair comparisons and three
  cross-pair examples. The levels view uses the edge entrance setup.
  Choosing the matching pattern and entering from the other side
  changes the order in which the path is read.
- The sound test compares register and value pairs with hashes from
  plus4emu. One circuit matched all 1,208 title and 1,846 play writes
  for voice one and volume. The play capture starts with the event
  index set to zero and countdown one. The two isolated pickup effects
  matched 252 and 76 pitch writes after folding DEC to its final write
  as in the capture. The player spaces effects by 20 updates a second.
  The checks render all five choices and test the samples for sound.

- The 98 bytes between the end of the play notes and the title
  melody divide into 49 plausible lengths at $2D08 (782 ticks) and
  49 pitch indices at $2D39 (3–13). Live read checkpoints across
  $2D08–$2D69 saw zero data reads in 1,100 frames of title or
  1,550 of play. The title and play controls recorded 60 and 162
  reads of their respective tables. For the reconstruction, keeping
  the title's envelope and $2D pages, set $2BAE = $08, $2BB4 = $39,
  $2BCF = 49 decimal, $036B = 1, $036C = 0. One loop on the kit
  CPU matched 978 voice-one and volume writes in plus4emu. The
  intended pairing and purpose are unknown.
- In a mine-three trial, two left polls then one right poll from
  the entrance reached room one through $2F00. The middle mask was
  $02, the tile $69, X = 4 and the offset one (row 14). Placing
  the miner at (4,15) and entering $1DA8 reached $19A4. The other
  direction of entry gives row 16 on the first step in the viewer.
  Mine one, room ten has the middle bat on path two at column 14.
- For a controlled test of event order, I selected mine one, room
  eight through $2F14 from the room to its right. After eight steps
  the bottom bat was at (8,21). Setting the miner to (9,21) and
  $0366 to one before the next poll gave 250 points, zero targets
  and a collision at $19A4 with the bat at (9,21). The retry at
  $3000 showed three lives, zero targets and clock hand zero. The
  following update reached $1B08. This tests ordering in a prepared
  position. The keyboard route below takes the gold one column earlier.
- The panel preview runs $2ABE through the copy loop and stops before
  $2AC9. $FF07 is shown with the 40-column bit set to expose $99
  at $0C4F and $AD at $0C50. Normal play uses $90, hiding both.

## Following the first mine through the last pickup

The key counts in `approach` in discoveries.html start at the first
$3000 after Shift on the title. One count is one call of $FF9F there.
I replayed the keys from a fresh boot of the PRG on PAL plus4emu,
changing the held key at $3000. No changes to RAM or the program
counter were needed. test_varmit.js replays the same input with the
kit CPU, substituting the result of the ROM scan and skipping delays.
The first nine hits on $18D1 on that machine were:

| Read | 105 | 202 | 359 | 552 | 617 | 719 | 861 | 1,176 | 1,371 |
|---|---|---|---|---|---|---|---|---|---|
| Room | 3 | 6 | 9 | 14 | 15 | 13 | 10 | 1 | 5 |

On the bottom floor heading right, the bat passes twice in rooms
eleven, fifteen and three. The route ducks at columns 15 and 29.
In plus4emu, continuing right instead of the second duck put both
origins at (33,21) at $19A4 four reads later, on reads 939, 1,114
and 1,289 respectively. $1C8D wraps the cursor to the far end of
the path after column zero. test_varmit.js checks each alternative.

On read 1,460 the miner was in room eight at (0,21), the bat at
(37,21), score 3,250, four lives and one nugget. $0377–$0379 read
0,3,20. $354C–$355B read 00 30 00 00 00 30 00 35 00 50 40 00 00 00
30 00. I saved that position, released the keys for the indicated
number of reads and held X. After the contact test I released X.

| Wait | Last move | Miner and bat columns | $0366 | What happened in plus4emu |
|---|---|---|---|---|
| 0 | 8 | 8,29 | 0 | $1B08 with hand 3. Five steps paid 1,280. Mine two started on 4,780 with four lives. |
| 19 | 8 | 8,10 | 0 | Clear to $1B08. |
| 20 | 8 | 8,9 | 0 | Read 1,488 reached $19A4 at 3,500. A fresh life gave hand 0. Read 1,489 reached $1B08. Eight steps paid 2,048. Mine two started on 5,548 with three lives. |
| 21 | 8 | 8,8 | 0 | Contact at $19A4 with 3,500. |
| 22 | 7 | 7,8 | 1 | Contact before pickup. On the next life the first update returned to play with one target, score 3,250. |

$18D1 removes the target before $1DA8 checks the bat. The loss goes
through $19FE to $30AE, skipping the new list at $30AB. $1E30 clears
the clock. Only then does $3090 test the count. To test the last life
I first lost three lives with Z twice, X once and 36 idle reads per
life. After the same route and a wait of 20, $2FA2 ran with 3,500
and zero nuggets. The title showed 4,000 and the checkpoint at $1B08
had zero hits. Waiting 22 gave 3,750.

The page starts on the crossing into room eight. The test checks all
23 wait settings against the full walk with four lives and one. The
picture hash covers all 44 lower strips in the five rows above, before
the walk and after each move. Each strip is rows 152 through 199 of
the 320-pixel frame rendered from a plus4emu snapshot at $3000 or
$1DA8. The page trims eight pixels at each side.

## What the next room remembers

Live from the 5,548 start of mine two, holding X reached loss in room
three on read 100 with $03B0 = 1. Holding Z instead lost in room
sixteen on read 20 with $03B0 = 0. Both retries had $038B–$038D clear.
There were zero reads and zero writes to $03B0 from $19A4 to $3000.
Two Z reads followed by one X gave two writes and four reads in
either trial. $2F1E stores 0 before the visit to room sixteen. $2F26
stores 1 before the return. Both visits gave the same positions, the
upper rock at column 1 in room sixteen and the bottom rock at column
37 back in room one. The former direction survived the loss but did
not choose either path.

The map joins columns 1–38 and rows 2–24 from each redraw at $2800.
The six pairs at $3540/$3546 locate the upper left cell of each load.
Mine eight uses the two ladders in room one and a middle wall in
every other room. All sixteen bytes at $3462–$3471 have both fields
outside slots 3 and 4. In plus4emu, selecting index 7 before $30AB,
then X for 18 reads and S for six reached (19,15). From there 50 Z
reads stopped at (21,15) in room sixteen. In a separate run 50 X
reads stopped at (17,15) in room two. These are the tests at $1A40
and $1A73.
