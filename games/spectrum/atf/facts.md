# ATF: Advanced Tactical Fighter — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`.

## Build

The original Digital Integration tape (TOSEC, SHA-256 `de778eb6…`). A
BASIC loader, a 1,283-byte second stage and one 49,139-byte block that
fills `$4000`-`$FFF2` with the loading screen and the game, each byte
decoded as it arrives (`orientation.md`). One load, 48K and 128K alike:
the only 128K difference is the sound chip, found by `$E73C`.

## Memory layout

| Thing | Where |
|---|---|
| Loading screen | `$4000`-`$5AFF` (cleared by `$C050` at a game's start) |
| Landscape buffer, 256 cells of 8 across | `$5B00`-`$5BFF` (`$C69C`, `$C6FC`) |
| Message queue, a ring of 256 bytes | `$5C00`-`$5CFF` (`$B868`; pointers `$FF06`, `$FF08`) |
| World map: 64 rows of 32 bytes, four 2-bit cells a byte (128 x 64 cells of 16 units) | `$5D00`-`$64FF` (`$6830`, `$C66A`) |
| Object table: 64 records of 6 bytes (type, Y, X, strength) | `$6500`-`$667F` (`$876C`) |
| Gains and losses of each side by kind | `$6680`-`$669D` (`$7273`, `$C94C`, `$D427`) |
| Code and tables | `$66A0`-`$DFFF`, `$F000`-`$F2E4` |
| View buffer, 80 lines of 32 bytes; the war's scratch at `$E000`-`$E8FF` between sorties | `$E000`-`$E9FF` (`$BF36`, `$C029`, `$CDD2`, `$D28B`) |
| Loaded there and run once before play: the loader's second stage, the AY and beeper title tunes, the security check | `$E000`-`$EFFF` |
| Font, 96 characters, six pixels wide | `$F2E5`-`$F5E4` |
| Landscape perspective tables | `$F5E5`-`$F904` |
| Island pieces: small, medium, large | `$F905`, `$FA05`, `$FB05`-`$FF04` |
| Variables | `$FF05`-`$FF99`; stack from `$FFF0` down |
| Interrupt: IM 2 table of 257 `$FF` bytes, JR at `$FFFF`, JP `$831F` at `$FFF4` | `$8200`, `$8301` |

An object record: +0 type (bits 0-2 kind: 0 base, 1 land force, 2 sea
force, 3 communications base, 4 factory; bit 7 enemy; bit 6 known to the
player; bit 5 the base the ATF stands on; `$FF` empty, `$FE` destroyed
this sortie), +1/+2 Y (0-1023), +3/+4 X (0-2047), +5 strength (0-255).
Objects 0-15 are bases, 16-31 land forces, 32-47 sea forces, 48-55
communications bases, 56-63 factories (`$876C`).

## Timing

The interrupt (`$831F`) runs every frame (50 Hz): counts frames in
`$FF54`, flashes the sky red while the hit counter `$FF52` runs, counts
the sortie's clock `$FF72` up every 90 frames, and plays one frame of
sound (`$C96A`). The flight loop (`$805E`) is not tied to the frame: a
pass calls 23 routines and takes as long as they take.

## Controls

`$F000` reads the keys into `$FF1B`: bit 0 fire, 1 up (7, dive), 2 down
(6, climb), 3 right (8), 4 left (5), 5 thrust down (A), 6 thrust up (Q).
Q, A and SPACE are always read from the keyboard; the rest from the
cursor keys, a Kempston joystick or Interface 2 (`$FF56`). The switches
(`$AF0C`) act once a press: T, C, U, SYMBOL SHIFT, L. H holds the game
(`$8702`). CAPS SHIFT, SPACE and the ten digits together for 24 frames
restart the program (`$831F`).

## Graphics

- The view: 80 lines of 20 bytes drawn into the buffer at `$E000` and
  copied to character rows 8-17, columns 2-21, with the stack
  (`$BF36`).
- The landscape: a grid of five rows of eight points
  (`$C190`), from tables for the 16 steps through a landscape row
  (`$F5E5` lines, `$F635` hill heights, `$F685` columns), drawn as
  dots or, with terrain lines on, as lines (`$C390`, `$C06C`).
- The ATF: five pictures of 32 x 16 pixels with masks for nine banks
  (`$D5A5`), five shadows (`$D837`); the undercarriage patched in
  (`$AFEF`).
- Targets: five kinds at six distances (`$D989`), a hit flash
  (`$D9C5`); aircraft and missiles from `$9B4C`-`$9E71`.
- Terrain colour: paper blue (sea), green, yellow or white by the map
  cell under the aircraft (`$C8B7`), swept in from the horizon
  (`$C7D6`).

## Mechanics

- Flight (`$8E0C`): thrust 0-31 (Q, A), speed follows it a step every
  fourth pass, three quarters of it with the undercarriage down; below
  speed 8 the ATF sinks. Bank -4 to 4; altitude 0-38. Fuel burns at 8
  x the speed a pass.
- Damage (`$9262`): four figures from 100, `$FF28` power, `$FF29`
  control, `$FF2A` weapons, `$FF2B` defence.
- Interceptors (`$94BF`): each look, on a random half of passes (a
  quarter with terrain following), takes the next of the 64 objects; an
  enemy object of any kind within 700 units sends one with a chance of
  (rating + 2) / 8; four at most (`$FF7A`).
- SAMs (`$B09A`): a chance scaled by height; J jams; one that arrives
  destroys the ATF.
- Weapons: cannon (20 points an interceptor), ASRAAM (15), Maverick
  locked on from the database (`$A454`).
- Between sorties (`$CCF6`): strengths grow (`$CD08`), land and sea
  forces move towards the best-scoring enemy object (`$CDD2`), every
  object attacks the nearest enemy in range (`$D28B`), and installations
  get built (`$7EFE`). An installation left with no strength changes
  sides half the time; a force is destroyed.
- The war ends when one side has no land and no sea forces (`$D48C`).
- The world wraps: X at 2048 units, Y at 1024 (`$D099`, `$B976`).
- The security code for question q (`$E800`): a 16-bit shift register
  (`$EA4A`) seeded with (q's high byte OR low byte) x 256 + low byte,
  stepped 255 - (3q mod 256) times (256 when that is 0); the answer is
  its low 10 bits, less 32 when over 999.

## Data tables

See the listing: the menus at `$6A8D`-`$6C98`, the arming weights at
`$8C8E`, the war's tables at `$D249` and `$D441`, the sine table at
`$AAB5`, the arctangent table at `$BA95`.

## Sound

- Effects (`$C96A`): on the beeper, the highest-numbered of the effects
  asked for in `$FF58` plays (6 NO FUEL's bleeps, 5 a rasp from its own
  code `$C9FB`, 4 a missile's launch from the ROM's bytes `$CA34`, 3 the
  cannon from its own code `$CA65`, 2 a click); with the sound chip,
  `$7CFB`, which also plays the engine (1). The beeper's loops run inside
  the interrupt and hold the game up while they play.
- The title tune plays once, on the first title (`$7105`): on the sound
  chip three channels (tune, bass, drums on noise) from four patterns
  (`$E243`, `$E4DA`), on the beeper the tune channel alone from the same
  bytes (`$ED29`).

## The listing's error rate

Sample 1, seed 20261212: 60 of the listing's 564 comments, drawn by
`sample.py` and checked by a second session of claude-opus-5-5 that
wrote none of them. 10 were wrong in a detail and none in their main
claim: the order of two pattern tables (`$7717`), the number of bar
glyphs (`$79B5`), a factory's try counted as a success before it found a
place (`$7F3C`, and the same at `$7F31`), when the automatic landing and
terrain following drop the pilot's climb and dive and what `$FF22`
counts (`$8E0C`), which scanner slot an aircraft leaving the view turns
away (`$9797`), an unused noise routine's timing and bits (`$CA9A`), the
wing order of the ATF's pictures (`$D5B7`), the sound chip's silent
mixer setting (`$E429`), the size of the shift register (`$EA6C`), and
where leftover font letters lie (`$FF05`). All 10 were corrected, with
the comments that repeated them. The rate is 16.7 %, 95 % interval
9.3 % to 28.0 %, an estimate; the checker may have missed some.

## Live tests

- *live* The security check: question 178, answer 221, accepted
  (`work/security.sna`, `work/entry.sna`).
- A copy of `$E800`'s sums in Python (`work/scripts/code.py`) gives 221
  for 178, and matches the code sheet's photograph for questions 67-84
  and 105-122, 36 of 36.
