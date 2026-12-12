# Auto Zone on the Commodore 16

## Build

The single packed program in media.json enters at $29C5. The listing
uses the PAL C16 entry snapshot in orientation.md. Addresses, including
the monitor changes in cheats.md, refer to that unpacked image.

## Memory layout

| Address | Use and evidence |
|---|---|
| $00C6, $00D2–$00DF | KERNAL key byte copied at $2207, cloud wrap bytes at $1CF4 and $1D21, pointers and counters for field, crash and prize routines |
| $00E0–$00E1, $00E7–$00E8 | Buggy and course pointers set at $1F1B and $1800 |
| $0314–$0315 | $1C00 installs the interrupt at $1C17 |
| $0332–$0350 | Scores, drive state, clocks and zone numbers, initialised in stages at $1BB0 and $1A00 |
| $036C–$0377 | Keyboard and stick copies, scroll offsets and clocks, high pitch bits for voice one at $036F, see $1C38 and $1A33 |
| $0800, $0C00 | Colour and screen planes, forty cells per row, $1F3B and $1E2A |
| $1000–$17FF | 256 eight-byte characters selected at $1CAB |
| $1800–$2AFF | Code with text, music and tables between routines. $27FA jumps to itself between $27F0 and $27FD |
| $2B00–$32FF, $3300–$3307 | Sixteen strips and eight blank section numbers, $1800 and $296D |
| $3350–$3FFF | 29 sections read by $2021, $2118 and $2128 |

The code passes arguments in registers and RAM. The subroutine calls in
the listing resume at the instruction after the three-byte JSR when
they return. The crash paths leave the caller behind. On a C16, $40F8
in $2928 aliases $00F8. The title's writes at offsets 4 and 44 in $2175
go to $00FC and $0124, clear of the displayed cells.

## Timing and inputs

The main loop at $1909 is free running. The interrupt at $1C17 branches
on TED's programmed line. At 208 it prepares the upper clouds, at 18
the lower clouds, at 34 the road, at 162 the fixed panel. $2300 advances
the clouds once per cycle of these four bands. $1C38 sets the next
comparison, writes $FD to $FF08 and copies the active-low port 2 result
to $036D. $2207 saves $C6 in $036C. $2399 clocks the music before
$23E3 chains to the KERNAL.

$1925 polls the speed every 16 passes. Left (bit 2) at $2180 decreases
$0340 towards zero, right (bit 3) at $2221 increases it towards two.
Both also compare the saved key byte, with $1A and $22 respectively.
Neutral keeps the speed. $2196 and $220F patch the operands below and
prime each counter one short of its limit. $2409 takes its flags from
$1971 and adds a delay. Each drive starts at index two ($1A28).

| Index | Top $1CD3 | Lower $1D28 | Road $1D7D | Water $1EAE | Delay |
|---|---|---|---|---|---|
| 0 | 1 | 2 | 4 | 4 | 5 × 5 |
| 1 | 2 | 3 | 8 | 6 | 6 × 6 |
| 2 | 3 | 4 | 11 | 8 | 7 × 7 |

The four tables start at $223C, $2244, $224C and $2254. The cloud
delays count panel interrupts per two dots, the road counts driving
passes per dot, and the water counts passes per ripple update.

**Live.** In play with keyboard latch zero and $C6 still $40, A, D, J
and L each gave $FB in $036D. The keys 4, 8, 0 and cursor right gave
$F7. X, V, Shift and Run/Stop gave $7F. The latch selects all keyboard
rows and the columns also appear in the joystick read. A accelerated,
4 slowed the buggy again and X started a game and made a jump. Space
gave $EF. These observations apply to the stated boot and keyboard
state, independently of the separate $036C comparisons.

## Road and graphics

$1D76 advances one dot at a time. After eight it waits at $1D9C for
the next programmed line to be 162 and moves columns 0–38 to 1–39
on rows 4–19. $2021 reads the section number through $E7 and $2118
adds 112 per section to $3350. $2128 takes one column of fourteen
cells with a stride of eight and places it at $0CF0 with a stride of
forty. Within a design the rightmost column arrives first. The first
section of the strip ends up on the right. Row numbers in the section
descriptions start at zero within each design, six rows below the top
of the display.

$1800 starts at $2B00 + 128 × $033D. $2156 counts the column down
from seven. On underflow it advances the pointer and decrements $033F.
This count starts at zero, reaches $FD after three sections during
setup, then $7C after 132 in total. $195C takes the finish then.
Section 8 of zone 1 is sky between two copies of design 0. Positions
61–63 have three copies of design 8 between two copies of design 1.
Each 128-byte zone includes adjacent copies of 8.
The extra four sections on the left come from the following strip or
the blank tail. The finish depends on what has entered the screen.
The buggy sits twenty columns in. In the title loop $296D the pointer
wraps at $3306 instead.

$1F3B paints sky from the bottom up in bands of 1, 2, 3, 4, 5 and 5
rows. $20E8 supplies the sky hue in its low nibble, the panel hue in
its high one. $20F8 supplies cloud inks and $2108 the road inks, split
at $2005. $1C83 selects black and the two patched shared colours. $203B
copies four rows of clouds from $2047. $1CCC and $1D21 wrap them in
independent pairs. $1E2A draws the panel from $1E4A and water from
codes 2–4. $1EA7 rotates alternate lines starting at $1025, one to
eleven lines at a time. $1E9B restores 24 bytes from $1158.

$182A rolls the lines of $9F down and the bits of $A4 right every
16 calls. Every eighth update $186F swaps $8A–$8D from $16D8/$16F8
and $7B from $18B1/$18B9. $1915 halves the fine scroll for $1EEF
to choose one of four 4 × 2 poses, codes $3A–$59. $2175 erases two
cells to the right after a shift and $1976 clears the old row after
vertical movement. $2478 substitutes four pairs of strips from $24C7
and $24D7 for the crash cloud.

## Mechanics

$1F1B sets $E0 to $0CB4 + 40 × $033C. This puts the top left at
screen column 20, row 4 plus the height index. $21B5 accepts fire
(bit 7 low) with $0341 clear. $1AE0 and $21C4 set flight, clear
descent ($0343) and start the clock. Every 56 passes $21CC moves up
one row, switches to descent if already at zero, or moves down. Row
14 leads to $22A0. $1F1B precedes the vertical decision, so the
pointer for tests on that pass still refers to the drawn position.

$227F tests when $0343 is set. One of the four codes at offsets
80–83 at least $E5 suffices to clear flight. Four lower values set
flight and descent. Only at phase seven does $194D call the impact
tests. $27FD sends row 14 straight to $18CB. Otherwise $18C1 requires
flight and descent. $18CB scans offsets 81–83 in order, returning
on a support code, continuing past $20 and crashing on another code.
$18E0 and $230B require $20 at offsets −1 and 39. $2317 requires four
spaces overhead during flight from height index two down the screen.
$18DD jumps to $2430 on impact.

The score at $0332–$0334 and record at $0335–$0337 use two decimal
digits per byte, most significant pair first. $2346 counts to 128 in
$0349, then adds five by five single decimal additions. $2376 compares
the pairs in order. $1DCB and $1DFA draw digits and reflections.
$1BB0 gives four buggies, zone index zero, display 01 and a fresh
score. $29C5 clears the record too. $24EE takes one buggy and restarts
the course with the score retained, or displays ZEROED OUT!! and takes
the wipe via $251E.

$27F0 sends index 15 to FREE!! at $280A. $285C backs the buggy pointer
one cell at a time as the pitch rises. $2893 ends the escape with the
wipe at $2580. Earlier zones take $261F, display ZONED OUT! and add
one buggy up to nine at $26A4. $2724 darkens four prize cells six
columns apart. $2755 increments the selector modulo four before
testing fire. $2772 patches $2782 and $2784 from $19C4 and $19C8.
For visible prizes 0010, 0250, 0500 and 1000 the indices are 1, 2,
3 and 0, giving 1 × 10, 2 × 125, 4 × 125 and 8 × 125.
$27D6 increments the binary index and separately adds one in decimal
to $034E. Its compare with $10 uses A from $27CF, still $30.

## Text

$22AB copies the title ($1AF3), byline ($22D1), copyright ($1A97)
and start instruction ($22DF). $29EE copies the forty cells at $2A25
starting at $0D19. $1B24 copies twelve bytes from $1B37 including the
first two bytes of the following routine, then $1B41 replaces the last
two cells with the zone digits. $26E3 draws the prize title, EXTRA!
and amounts from $19E6, $2AC0 and $19CC. $19F6, $2512 and $19B8 hold
the finish, loss and escape messages.

The glyphs at $1000 give H L I S C O R E at $05–$0C, A W B Y M at
$13–$17, copyright and blank at $1E–$1F, sky at $20, F X at $2E–$2F,
digits at $30–$39, N Z at $E3–$E4 and D U T ! at $EC–$EF.
$0D–$12 and $18–$1D supply the reflections of SCORE and AWSOM.
$1EDF subtracts $0F for the reflected buggy count.

## Sound

$2399 advances through 64 pitch bytes at $1AA0 with high bits two
via $036F and $1CA2. $1A7E selects the first note and sets the first
wait to eight interrupt calls. The reload is 48, twelve PAL frames.
$23B2 sets $FF11 to $54. $23D1 reads $FF0E twice on its short path.
$1AE0 starts voice two at $300, $28B7 adds or subtracts one per
pass in flight and sets $3FE on the ground. $2987 feeds the course
pointer’s low byte into the title noise. $2A75 uses the changing colours in the
interlude. $1B59 raises two pitches together, $25CA fades arrival
noise and $24AD samples the horizontal beam via $24E7 in a crash.
$251E sweeps the loss chord. $2724 plays the prize pitches from $19C0
and $285C raises the escape pitch.

## Live tests

- Over 256 frame boundaries from the first $1909, 1,021 hits on
  $1C17 matched 1,021 on $2399. The drive entered $1909 another 3,216
  times, $2180 ran 201 times and $2355 ran 25 times. The start was
  partway through a frame. Consecutive notes in play at $23BC were
  about 426,816 ticks apart, twelve times 35,568.
- From the first $1909 hold left to the first or second $2196 then
  release, or leave the stick alone. Between successive $2172 stops at
  pointers $2B04 and $2B05 each speed gave eight hits at $1D97.
  Fast, middle and slow gave 256, 512 and 704 passes and 10, 20 and
  25 points. The slow clock went from 63 to 127 and carries its
  half interval forward.
- From play advance 333 frames and stop at the next $1909. Advance
  one frame and stop at the next $1909 repeatedly. After 12 such
  steps $E0+80 through +83 held $20 $20 $20 $F6. Left and fire for
  three frames then neutral for 45 landed with $0341 clear at $2B0B.
  Fire alone reached the crash noise. After 17 steps the same combined
  input still landed. After 18 the four bytes were $20 and the same
  input crashed. Holding fire from play reached $1AE0 four times.
- Four hands-off attempts gave 215, 430, 645 and 860. The stack
  pointer at the first $1909 of each was $F6, $F4, $F2 and $F0.
  Each jump to $2430 left a two-byte return address. Both scores read
  860 at the next title. See cheats.md for tests of the monitor edits.
- At $23FA set $033D to 0 through 15 and $034E to the matching
  displayed zone in packed decimal. Run to $1909 then hold left for
  40 frames, fire for six and coast for 58. All sixteen ran. A second
  set of captures used 15, eight and fourteen frames.
- At $1909 from play set $033E/$033F to $00/$7D and $E7/$E8 to
  $83/$2B. After the final column the pointer was $2B84. From 20
  points at the finish each choice at $2761 gave 30, 270, 520 or
  1,020 at $27AB. Fire held from $27F0 gave 30. Four buggies became
  five and nine stayed at nine.
- In separate tests of zones 1 and 16, set $18DD to $60 at the first
  $1909 to let the field continue through impacts and hold left. Both
  reached $27F0 after 1,032 shifts, 129 section advances and 258
  five-point awards. The interrupt control at $1C17 counted 13,309
  and 13,385 respectively. Pointers were $2B84 and $3304. Zone 1
  reached $2761. Zone 16 reached $2836, then $2580 with pointer $3306.
  This tests the course lengths and endings, with collisions bypassed.

## Checks on the figures

The first-gap demo starts on the way to the first gap in zone 1. Stop
at $1909 after 4,664 completed passes. The road has brought in 77
columns, the row is 3 and the vertical clock holds 1. The five stick
changes reach the drive after 4,668, 4,756, 4,844, 4,915 and 4,931
passes. A single low fire sample at $21B5 starts each attempt, with
left held or the speed unchanged. The page slows time to five
milliseconds per pass. test_zone.js runs the original course setup
and driving loop and compares 5,045 states, including the crossing
and the crash cases. Accelerating from the third starting point gives
row zero after 168 passes, descent selected after 224 and the first
downward step after 280. The raster wait is allowed to finish immediately.
It also checks all 16 × 132 × 8 inserted columns, all 14 cells in
each, 458,752 colour samples across the zones, 24 score intervals
from the observed initial counts and the four prize calculations.

For the rebuilt frame start at the one-square case in the live test,
advance one frame with the stick neutral, then take the server
screenshot. The displayed area starts 32 pixels across and 47 down.
The four horizontal positions are 4, 4, 3 and 0. The top strip has
moved 14 characters, the score is 190 and 79 columns have arrived.
The figure uses $1D97 for each insertion, the game's panel, buggy,
and colour routines, and the 24 water bytes at that instant. The C16
renderer and the screenshot differ at 0 of 64,000 pixels. The test
keeps the hash of the RGBA pixels. The graphics viewer times the
scenery from the measured 704 passes in 1,990,813 ticks. Consecutive
calls at $2478 took about 157,600 ticks per crash pose.

The tune player runs $2399 to $23E3 with the counters from $1A00.
It plays just voice one, starting at the first note with the high
bits in place. The sound effects use the writes to $FF0E through
$FF12 captured by plus4emu with the initial values prefixed. The
eleven clips start on the title or at $29EE, $1B59, $25CA, $1AE0,
$2430, $261F, $2724, $280A, $251E and $2580. test_zone.js checks
every pitch against the table and renders all twelve selections.

The interlude copies the colours from $2A4D to $0919–$0940.
$2A75 rotates $0918–$093F. The final shade stays put. $225C stops
the screen clear before $0F1F. The eight glyphs beginning at $12D0
follow the four poses. $19E2 holds XTRA before the bonus title.
$26E3 reads $19E6–$19EF. $26F3 uses the full word from $2AC0.

## The listing's error rate

Seed 16121987 drew 80 of 289 comments for a separate gpt-6.3-astra
checker. Four details were wrong (5.0%, Wilson 95% interval 2.0–12.2%).
The course descriptions contributed 0 of 20 from 45, the rest 4 of 60
from 244, a weighted estimate of 5.6%. The checker may have missed
errors. All four were corrected. In section 17 the shafts use $9F,
the ice can repeat $EA, the first note waits eight calls, and the
colour rotation starts one cell before the copied palette. The rate
describes the sample before correction. A full audit and a fresh sample
would measure the remaining errors.
