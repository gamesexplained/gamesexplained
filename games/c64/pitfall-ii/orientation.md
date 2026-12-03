# Pitfall II — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`pitfall_iiactivision_1984.g64`, 278,234 bytes. Its header says
`GCR-1541`, version 0, 84 half-tracks: a bit-level image of a 1541 disk,
which is what an original with copy protection needs. The disk's name is
`CC`, its ID `00`. The directory shows three files and nothing else; no
used sector lies outside them:

| File | Blocks | Loads at | Bytes |
|---|---|---|---|
| `COPYRIGHT` | 1 | `$02D7` | 47 |
| `1983` | 16 | `$4000` | 3,840 |
| `ACTIVISION` | 65 | `$8000` | 16,384 |

One sector, track 18 sector 9, has a data block whose checksum fails; it
is in no file. Nothing on the disk is a cracker's: there is no intro or
trainer, and the protection described below is intact. As far as the
image can show, it is an original release, not a crack.

## Tools

Emulator: `release v4.0.0, v4.0.0-linux-x86_64-gui.zip` (vice-mcp), in a
cloud container on Ubuntu 24.04.5 x86_64 with no display.
`check-emulator`: 57 of 57 passed on 3 December 2026; no check failed.

## From power-on to play

1. Power on (hard reset), attach the image to drive 8 with VICE's default
   true drive emulation (no `vicerc` was needed), and autostart it. VICE
   types `LOAD"*",8,1` and `RUN`. The first file is `COPYRIGHT`.
2. No menu or trainer. The screen stays blank while the loader works,
   about 60 seconds at normal speed in the v4.0.0 Linux release. The
   game's first instruction, `$8009`, runs about 62 seconds after the
   autostart.
3. The game opens on its attract screen: the first screen of the jungle
   with Harry standing still and credits ("Pitfall II", "Lost Caverns",
   "Designed by ...") cycling at the bottom. **F1 starts a game**; the
   joystick does not. The joystick is read in **control port 1**
   (`$DC01`).
4. Snapshots in `work/`, all saved without ROMs:
   - `entry.vsf`: a stopping execute checkpoint on `$8009` set before the
     autostart (`work/entry.py`), saved at the stop. This is the
     hand-over and the snapshot the listing is built from.
   - `play.vsf`: from `entry.vsf`, 150 frames to the attract screen, F1
     held for 10 frames, 100 frames, joystick right for 60 frames, 10
     frames (`work/play.py`). Score 4000, Harry a few steps right of the
     start, on the first screen.

## Steady state

- The video standard is PAL (312 lines of 63 cycles).
- The game sets the processor port to `$06` at `$8015`: `$A000`-`$BFFF`
  and `$8000`-`$9FFF` are RAM, the KERNAL ROM and the I/O are visible.
- The IRQ vector the KERNAL uses, `$0314`, holds `$9DBC` in play (the
  KERNAL's `$EA31` at the hand-over). The NMI vector `$0318` holds
  `$FCE2`, the KERNAL's reset routine, so RESTORE restarts the machine.
  The video chip has no raster interrupt enabled: in a recorded frame of
  play (`work/frame-play.json`) nothing writes `$D012`. The video writes
  come in bands at lines 39, 101, 149, 197 and 246, re-using the sprites
  four times down the screen.
- Video: bank 1 (`$4000`-`$7FFF`, CIA 2 port A `$C2`), multicolour text
  mode (`$D016` = `$D8`), screen at `$7C00` with a second screen at
  `$7800`: the sprite pointers are written in both, `$7BF8` and `$7FF8`,
  which is the mark of a double-buffered screen. Character set at `$7000`.
- **The program is a 16 KB cartridge image.** `$8000` holds a cartridge
  header: cold and warm start both `$8009`, then the `CBM80` signature
  (`$C3 $C2 $CD $38 $30`). The disk loader puts that image in RAM and
  jumps to it as a cartridge would be started. From the hand-over to play
  not one byte of `$8000`-`$BFFF` changes: the game never writes its own
  program. What changes is the working RAM: `$0000`-`$03FF`,
  `$1000`-`$1AFF` and `$4000`-`$7FFF` (graphics, screens and sprites
  built from the program's data).
- Nothing is loaded after the hand-over. The game is one load.

## The disk's files in memory

| File | Where it lands | What it is |
|---|---|---|
| `COPYRIGHT` | `$02D7`-`$0305`, whole | the boot: its load moves BASIC's main-loop vector `$0302` to `$02E0`, so BASIC runs it at once. It loads `1983` and jumps to `$408F`. Its last two bytes, `$50 $C9` at `$0304`, are the first decryption key |
| `1983` | `$4000`-`$4EFF` | the loader; overwritten by the game's graphics once it runs, so neither snapshot holds it |
| `ACTIVISION` | `$8000`-`$BFFF` | the game. Encrypted on the disk except for the header page's code: `$8000`-`$8FFF` and `$9000`-`$BFFF` are decrypted by the loader, so its bytes on the disk do not match the snapshots |

## The loader, in a paragraph

`COPYRIGHT` is a 47-byte autostart that loads `1983` and jumps to
`$408F`. That checks that the NMI and IRQ vectors still point into the
KERNAL (a freezer cartridge would have moved them), decrypts the page at
`$4100` by adding the two key bytes from `$0304` and XORing (the routine
at `$4030`), and from there checks for a cartridge's `CBM80` at `$8004`,
decrypts four more pages at `$4B00` and calls them, loads `ACTIVISION`
to `$8000`, decrypts `$8000`-`$8FFF`, and patches a few bytes of the
second stage. That second stage, at `$86B2` inside `ACTIVISION`, sends
code to the drive with `M-W` commands, reads track 18 sector 1 with
`U1`, and expects the characters `2` and `0` back from the drive. The
key for `$9000`-`$BFFF` is taken from `$0C00`-`$0C01`, which the checks
along the way count up, so a check that fails leaves a wrong key. Whether
the drive code reads the bad sector at track 18 sector 9 was not traced.
Finally it overwrites the second stage with `NOP`s and returns into
`$8009`. None of it is annotated further, by policy.
