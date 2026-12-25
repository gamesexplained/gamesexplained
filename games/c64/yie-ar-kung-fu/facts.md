# Yie Ar Kung-Fu, Imagine PAL G64

The release and snapshot recipe are in orientation.md. Locations below are in the 64 KB RAM of game6.vsf except where entry is specified. Stage numbers on screen run from 1 to 10. The stage index in RAM is one less.

## Program layout

| Addresses | Use |
|---|---|
| $0400–$0FFF | Title, menu, ranking and name entry. Entry $0400 jumps to $04AF. |
| $1000–$19FF | Ten opponent pages. $A479 copies the first 223 bytes of the chosen page into $B65C. |
| $1A00–$1BFF | Oolong’s poses, offsets, contact points and attack flags. |
| $1C00, $1C03 | Decode a screen or exchange a pair of memory areas. The directory at $1CBA has two arenas, the status strip and a gallery. |
| $2000–$307E, $4400–$6EBF | Second gallery replacements and resident sprite pieces. $BDA8 tests $203F, swapping $107F bytes with $5300 for the other cast. |
| $4000, $43F8 | Character screen and eight VIC sprite pointers in bank $4000. |
| $6EC0–$6FBF, $6FC0 | Reflection buffers and the direction arrow. |
| $7000, $7800 | Two character sets. The court switches to the second set below the status strip. |
| $8000–$9DFF | Sound dispatcher, code, working registers, instruments and sequences. |
| $A000–$C667 | Combat, status, opponent choices and raster handlers. $A003–$A094 are mutable. |
| $C800, $CC00, $E000 | Colour source, screen and bitmap for the title in VIC bank $C000. |

The resident gameplay code uses ordinary subroutine calls. The $8000 jump slot takes its selector in Y. $C398 changes the operand at $C3AD for the next interrupt. An instruction the common listing decoder does not know is the NMOS 6510 B3 F0, LAX ($F0),Y. It reads once into both A and X in the sprite reflection loop. The listing comments explain the byte pairs.

## The stick and the clock

- $0B63 combines the active-low ports for menu input. $BB67 samples only $DC00 in a fight. $BB89 keeps up, down, left, right and fire as bits 0–4 after inversion. $BBC0 translates a command when Oolong faces left. Left and right walking inputs stay in screen directions. The two punches trade places. A right-facing attack chart cannot simply be read backwards.
- At $BB67, any nonzero jump, leap or recovery state ($A04C, $A051, $A069) skips the joystick read. A changed sample can release a previous strike lock. Otherwise a change is remembered in $A04B and returns. A repeat is accepted through $BBB5 once $A050 reaches four. $B980 can set that count to four and enter the reader again within the same turn. Five frames of delay is not a general rule.
- VICE, first Buchu exchange. At $BB67, right with Fire gave mask $18. On the first pass it was merely remembered. On the second read it became the action. $A4CA loads 14 into the recovery and lock for an ordinary strike. $A4FF decrements recovery that same turn. On turns 2–14 there were no reads in the CPU test. On turn 14 the action cleared. An up-and-fire request on turns 9–13 went unseen. Holding it for turns 15–19 started the flying kick on turn 16. The live checkpoint run saw the old mask through the freeze and then the new $11. This is one explanation consistent with the review, not a reconstruction of the reviewer’s play.
- The $A09D loop calls $8000 and waits on $A061. The examples replay logic turns at a nominal 50 Hz, not a cycle-timed emulation of the entire PAL frame. Starting from the handover generator state 1B AD 75 3A at $B4D6, they call $1C00 with A=$F2 and N set, $C5F9, $BD05 and $BDC3, then run $A0A6 to $A0E2 for each turn. Each clip stops before the next bout. They omit the gallery wait, raster-driven effects such as waterfall scrolling, sound playback and end-of-bout handling. Screens are redrawn from current sprite positions and the arena’s measured colour changes.

## Combat and points

Each row uses the right-facing joystick direction. $1A99 supplies the pose and $C64A its award in packed hundreds. $B90C handles the three leaping attacks separately. The manual's controls are in the revised instructions at lines 127–174 of Project 64’s KONAMI10.TXT.

| Input | Attack | Pose | Points |
|---|---|---:|---:|
| Down left | Leaping punch | 7 | 1,000 |
| Down right | Face punch | 3 | 500 |
| Fire and up | Flying kick | 9 | 2,000 |
| Fire and up right | Rising kick | 5 | 1,500 |
| Fire and right | Roundhouse | 4 | 500 |
| Fire and down right | Angle kick | 6 | 1,500 |
| Fire and down | Leg sweep | 2 | 500 |
| Fire and down left | Ground kick | 8 | 1,000 |
| Fire and left | High kick | 1 | 1,000 |
| Fire and up left | Lunge punch | 10 | 1,000 |

The revised diagram says ANGLE KICK and its score list says ANKLE KICK. It prices that kick at 1,000 and the leaping punch at 1,500. The two entries go the other way in this build. $A69E awards a landed attack. $A6DF handles a clash. $B12D deflects a projectile and uses the same awards without draining the thrower’s energy. In the Star clip wait 59 turns and then hold down-right and Fire. On turn 67 the score changes from 000000 to 001500. Star is still at 16 units. In VICE a run from the forced second-stage setup showed $1A, $00 $15 $00 at $0380 and $0D $0F at $A070. A repeat at the same nominal stop count was still scoreless at that stop. The page’s deterministic turn count comes from the CPU test.

$A515 and $A54B compare a point from the player pose with points on an opponent. In ordinary non-wrapping coordinates, one horizontal test accepts offsets greater than −4 and at most +4. X units are two pixels. It is possible for parts of the pictures to touch without the tested points meeting.

$B819 installs eight energy cells per side. $A070 and $A071 start at 15 and zero is still alive. $B86C and $B8C1 halve the old value for the cell and use its low bit for the tile, then decrement. In VICE a forced zero followed by the next drain produced $FF and $A072=1. The number of decrements per encounter varies.

## Stage rules

- $B293 compares horizontal positions using $B743. For an opponent to the right the ordinary approach continues at equality. On the left equality is already close enough. A special move or recoil can take precedence. The ten thresholds in pixels are 40, 40, 60, 32, 40, 48, 32, 56, 44 and 40. $B44C is the attack delay, $B441 the count loaded into $A076 for movement between attacks, $A716 a delay on taking a hit. These are control values, not seconds.
- $B3D2 uses the twelve entries at $B423 for ordinary opponents. Chain takes slot zero. Blues uses sixteen entries at $B430 with eight possible slot values. $B22C gives one special handler per opponent. Tonfun's goes directly to RTS. The common fighting code still runs. The Star and Fan projectile handlers are different. Fan has phase and curve tables at $AA58–$AA7F.
- VICE stage test. From first.vsf, set $A07E to each of 0–9 and substitute JSR $BDC3 for JSR $A140 at $A09E for one call only. Restore the bytes at $BDC3 entry. The 41-turn checks in test_fights.js hold opponent positions and actions against those ten VICE runs. These are independent starts, not a recording of winning the tournament.
- The switch at index four in $1C0D and $BE24 changes arena and music for Chain. The five-per-gallery split and cast exchange at $BDA8 change for Club. $A202 returns to Buchu after Blues. The circuit count saturates at three. A references search found the direct increment, test and decrement at $A215–$A21F. Whether the next pass is faster remains open.

## Bonuses

- $C5B4 adds three packed decimal bytes to $0380–$0382, low pair first. $C626 compares bit 1 of the high pair to $A081. It belongs to the ten-thousands digit. At 80,000 that bit has fallen from 1 to 0. At 100,000 the digit changes from 9 to 0, both with the bit clear. At 120,000 it rises again. The code remembers a change even at the ceiling of eight spares.
- In VICE the score, remembered bit and pending award were set immediately before the addition, redirecting the display call at $A0DC to $C5B4. Adding 500 to 19,500, 39,500, 59,500, 79,500, 99,500 and 119,500 gave 5, 5, 5, 5, 4 and 5 spares from four. The page tests this ordinary addition path in isolation. A naturally played crossing at 100,000 has not been recorded.
- A perfect takes another path. $A185 requires $A070=15, adds 10,000 times the displayed stage and calculates extra lives separately before updating $A081. With the pending award cleared (see the final blow below), forced victories on stages 1, 2, 3, 4, 9 and 10 in VICE from zero points gave 10,000 through 40,000, 90,000 and 100,000 respectively. $A1CD then drains remaining energy for 200 points per unit, including the drain from zero.

## Graphics and sound

$BA1B doubles stored X for the video chip. $1A00 provides three pointers per pose. $BD05 builds a reversal table for four pairs of bits in each multicolour byte. The mirror loop also reverses byte order along the three-byte row. $6EC0 is scratch space. The sheet shows the stored components, with one selectable individual colour and shared colours 10 and 0, plus the single-colour arrow.

Frame captures rebuilt with C64.renderFrame matched VICE on all 104,448 pixels at the waterfall and on a settled frame in the courtyard. The first courtyard attempt differed on 482 pixels over the moving sprites. Frame two matched exactly. The waterfall trace changes the background on lines 74, 115 and 256. The second arena uses more bands and changes the character set. The Graphics tab uses trimmed captures of the two matched frames.

$8000 uses Y as an even offset into $800F. Requests 0, 2, 4, 6 and 8 advance, reset, check activity, set volume and select voices. The other twenty commands consist of nine tune requests and eleven effects. $80D2–$80EA overlap LDY immediate instructions with BIT operands. The selected offset gives three stream pointers at $8E7C. $B86C starts the warning at six before a drain unless the game is paying out energy. $C626 selects $30 on earning a life. The same strike sound is used by the name editor. The two players on the page run only the disk's original driver and data.

## Tests

Run `node test_fights.js` and `node test_sound.js` in this directory. The first checks all ten stage starts, both input timings, the projectile interception and all 50 score boundaries at each of nine life counts. The second runs the sound function in a fresh JavaScript context against direct calls on the listing for up to 5,500 ticks per command, comparing 368,657 timed register writes. All 20 selected sounds opened a voice gate at nonzero volume. Separate runs on entry.vsf matched the listing’s writes over the same window.

### Additional leads

$1C12 reads a stream of character codes with five controls. $FB repeats a tile, $FC moves the cursor, $FD skips 20 input bytes, $FE changes the colour and $FF ends the picture. Chain draws links with tiles at $ACAF. The chain tip moves two stored X units out and four back. The transitions in the animation clips represent the logic turns, with one set of screen data saved for each turn.

The table of points above is nominal. A leap can test a saved action while $A69E looks up the current action. Whether all the moving attacks earn their nominal points whenever they connect is open. The $06F3 high-score area initially displays Tonfun at 009000. A scratch record for the incoming score contains BLUES at 010000 in the play snapshot. The sorter moves the name, score and stage together. No claim of an unlock follows from that record.

Following the sound streams from their nine entries left a ramp at $9387, 31 bytes at $9ACC and three at $9DFD outside that walk. These fragments are not established as separate tunes. The code-like data under I/O at $D000 includes references back into the $A000 range. Its origin is unresolved. See media.json for sectors with no single verified destination.

## The listing's error rate

A fresh gpt-6.3-astra checker assessed 60 of 718 comments drawn with seed 631310. Three had a wrong detail, an estimated 5.0% before correction (95% Wilson interval 1.7%–13.7%). The checker may have missed other errors. The minimum observed was 3 of 718, or 0.4%. All three were corrected. Three poses at $4800 use a diagonal with Fire, the overlapping sound settings at $97F3 are spaced four bytes apart in memory but can be read out of order, and $BBE7 uses a temporary pose for an attack leap. This was a sample. A full audit is recommended.


## Jumping past Buchu

The facing table at $BBC0 has an exception. After 46 idle turns, the three bottom directions with Fire on turn 47 give commands $16, $12 and $1A, in order from left to right. Jump right for 42 turns, then stay neutral for four. Oolong has crossed Buchu and faces left (stored positions 120 and 97). Now the same directions give $1A, $12 and $12. The $1A input takes the same leg sweep as straight down. None of the 32 entries produces $16. This means the ordinary joystick translation cannot select the ground kick while facing left. The test uses the standard opening and inputs, with no position changes by the test.

## Replaying the examples

The same CPU script with no joystick input gives Pole a 32-pixel gap on turns 92 and 93, 30 on 94, and Oolong 14 units on 95. Chain takes Oolong to 14 with the anchors 154 pixels apart on turn 24. Against Star an angle kick held from turn 72 scores on 73, while holding it from 75 leaves the score at zero and Oolong with 12 units on turn 80. These are one-based positions in the deterministic examples on the page.

## The final blow in a perfect

With the default Buchu start, leave the joystick neutral on turns 1–107. On turns 108, 123, 138, 153, 168, 183, 198 and 213 give the command for two turns. Alternate face punch ($0A) and leg sweep ($12), staying neutral between them. The eight awards are 500 each. On turn 213 Buchu's counter reaches zero. On 214 the extra drain at $B8B8 takes it to $FF. Oolong's counter still reads 15. This sequence changes only input.

The last call through $A6A8 left $05 at $C5B2. $C5B4 clears $C5B1 alone. The victory cue ends with 004000 still on the scoreboard. $A199 sets $C5B3 to $01 and adds again with the $05 intact. Thus 014500 at $A1CD and 017700 by $A202. This explains why the live forced victories with zero award bytes show only the base stage bonus. The Stages test runs the last half of the fight loop from $A0E2 and supplies the frame flag at $BCE1 and $A465. It lets the SID driver and all 64 waits between energy payments run. The exact 214-turn sequence is for the demonstration, not a timed joystick recording in VICE.
