# Switchblade — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

TOSEC's `Switchblade (1991)(Gremlin Graphics)(128K).tzx`, 52,995 bytes,
SHA-1 `f2f90e9604d3c69472034ecc4d310755a61c1eb0`: Gremlin Graphics' own
1991 release, not the GBH re-release or the cracked and modified dumps
TOSEC files beside it. The header says "ZXTape!" version 1.10, made with
Ramsoft MakeTZX, and every block is at the ROM's standard speed:

| Block (`media.json`) | Bytes | What it is | Where it goes |
|---|---|---|---|
| 2-3, `( Switch )` | 361 | BASIC program with the first loader in it | `$5CCB`; its code moves itself to `$FF00` |
| 4 | 2,060 | the second loader | `$609C` |
| 5 | 37,537 | the game | `$6B5C`-`$FDFC` |
| 6 | 4,497 | the start-up code and its patches | `$4000`, over the screen |
| 7 | 8,441 | the 128's sound driver and tunes | bank 4, `$C000`-`$E0F8` (128K only) |

The loaders read the blocks with a copy of the ROM's routine of their own
(at `$FF00`), so the emulator's tape traps do not catch them: the tape
plays at real speed, about five minutes, or 51 seconds with the emulator
started at `--emulatorspeed 2000`.

## From power-on to play

1. Start ZEsarUX through the launcher, switch it to the 128
   (`set-machine 128k`), and `smartload` the `.tzx`. A second emulator on
   port 10001 started with `--emulatorspeed 2000` loads it in under a
   minute (`tool-zesarux`, "More than one machine at once").
2. The loader draws SWITCHBLADE and LOADING over red border stripes, loads
   blocks 4 to 7 and hands over to `$4000`, which copies the start-up code
   to `$5C00` and jumps to `$5CFA`: **`work/loader-entry.sna`** is a stopping
   checkpoint on `PC=5CFAH`.
3. The start-up shows the joystick menu: 1 Joystick 1, 2 Joystick 2,
   3 Kempston, 4 Protek or Cursor. Key 4 was held from the hand-over, so the
   cursor keys 5 to 8 and 0 drive the game in every session here. The menu
   writes the chosen reader over `$8529` and the direction decoder at
   `$850C`.
4. The start-up spreads the first 1,260 bytes of block 5 into the top
   halves of pages `$5D` to `$66`, builds its tables at `$6F00` and jumps
   to `$5C4D`, the game's own start: **`work/entry.sna`** (also
   `parts/main/work/entry.sna`) is a stopping checkpoint on `PC=5C4DH`,
   with 4 held through the menu. This is the hand-over the listing is built
   from: every routine is at the address it runs at, and the start-up and
   the menu are still there.
5. The title builds SWITCHBLADE letter by letter, with the GREMLIN logo and
   the music note. Fire (0) starts the story: four captioned pictures
   (about 600 frames), then play in the first screen, on the surface.
   `work/play-start.sna` was saved there, about 2,300 frames after the
   menu.

## The parts

| Part | What it is | Snapshot |
|---|---|---|
| `main` | `$4000`-`$FFFF` as the CPU sees it, bank 0 at `$C000` | `work/entry.sna`, the game's start at `$5C4D` |
| `bank-04` | the 128's sound driver and its tunes at `$C000`-`$E0F8`, and a copy of the interrupt table at `$FDFD`-`$FF00` | the same snapshot's bank 4 |
| `bank-01`, `bank-03`, `bank-06` | blank: every byte `$00` | |
| `bank-07` | the 128 editor's workspace, left by ROM 0 before the tape loaded; the game never pages bank 7 in | |

The game pages only banks 0 and 4 in at `$C000` (`$7FFD` = `$10` and `$14`):
bank 4 for the sound driver, from the interrupt and at a few other calls.

## Steady state

- IM 2 with I = `$FE`; the table `$FE00`-`$FF00` holds `$FD`, so every
  interrupt goes to `$FDFD`, `JP $8456`. The start-up writes the table and
  the jump into bank 4 as well, so they work whichever bank is paged in.
- The stack is `$5C00` down; the main loop sets it again on every pass
  (`$8DFE`).
- Pages `$5D` to `$66` are ten object slots: bytes `$00`-`$81` of each page
  are the object's variables (page `$5D` is Hiro), and bytes `$82`-`$FF`
  hold code and tables the start-up moved there.
- The world map, the screens' tiles and the sprites are in the rest of the
  main block; nothing is reloaded during play.

## The loader, in a paragraph

The BASIC program pokes a copy of the ROM's tape routine to `$FF00` and
loads the second loader, which loads the game and the start-up code, tests
for 128K by writing to bank 4 and reading back, and on a 128 loads the
sound block to `$8000` and swaps it into bank 4 (swapping, so the game
already loaded there comes back). The loader also holds code that saves the
same blocks back to tape, which nothing in the release calls. Nothing of
the loader is analysed further.

## Files mapped onto memory

Searched in 16-byte pieces in `work/loader-entry.sna`:

| Block | Found | Equal bytes |
|---|---|---|
| 5 (37,537) | `$6B5C` | 37,370; the rest are the start-up's patches and tables |
| 6 (4,497) | `$4000` | all 4,497 |
| 7 (8,441) | bank 4 `$C000` | all 8,441 |
| 4 (2,060) | nowhere whole | the start-up code was copied over it at `$5C00` |
| 2-3 (BASIC) | nowhere | overwritten |

## Emulator check

`check-emulator` on ZEsarUX-13.0 (`ZEsarUX_linux-13.0-ubuntu24_x86_64.tar.gz`)
passed 47 of 50 on 12 December 2026; it failed `count-while-running`,
`load-keeps-frame-phase` and `warp`, the three the Linux notes already
record.
