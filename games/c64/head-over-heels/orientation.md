# Head Over Heels — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`head_over_heels[ocean_1987](pal).g64`, a G64 (GCR) image of the Ocean
disk, PAL. The header reads `GCR-1541`; `kit/c64/disk.py` reads it as a
normal DOS disk (683 sectors, one with a bad checksum) with three files
and no sector outside them:

| File | Type | Blocks | Loads at |
|---|---|---|---|
| `LOADER` | PRG | 1 | `$0314` (237 bytes, over the KERNAL's vectors) |
| `F` | PRG | 5 | `$4000` (1,025 bytes, a fast loader) |
| `HEAD O HEELS` | PRG | 218 | `$0830`-`$DFFF` (55,248 bytes) |

No crack intro, trainer or title picture: the disk boots straight into
the game's own menu.

## From power-on to play

1. Hard reset, attach the image as unit 8 and autostart it (`LOAD"*",8,1`).
   About 40 seconds at normal speed (8 with warp).
2. The game asks "Select joystick": Cursor up/down moves the arrow,
   the Commodore key selects. "Joystick" (the default) reads control port 1.
3. Main menu (Jon Ritman, Bernie Drummond, "Translated by Colin Porch"):
   Commodore key on "Play the game".
4. The "Blacktooth Empire" screen of five planets shows for a few seconds;
   the Commodore key skips it. Play starts with Head in his cell.
5. `work/entry.vsf` is the hand-over: an exec checkpoint on
   `$0830`-`$3FFF` and `$4400`-`$DFFF` armed after the fast loader starts
   at `$4000` stops at `$5B07`, the game's first instruction, with the whole
   file in RAM. `work/play-round1.vsf` is taken in Head's first room.

## Steady state

- Hand-over at `$5B07`: `sei`, `cld`, both CIAs' interrupts off, stack reset,
  then `jsr $0B9B`, `jsr $A0F7`, `jsr $6060`.
- In play the processor port `$01` is `$30` (all RAM) or `$35` (I/O in),
  and the game uses the hardware vectors in RAM: NMI and RESET `$A1C0`
  (an `rti`), IRQ `$95E1`. The KERNAL vectors at `$0314` are not used.
- VIC bank 3 (`$DD00` low bits 0): the hi-res bitmap at `$E000`-`$FF3F`,
  its colour matrix at `$C000`-`$C3E7`; `$D011` = `$3B`. Sprites are off in
  the first room: everything is drawn into the bitmap.
- Controls are read from `$DC01` (keyboard columns, and control port 1).
- Nothing is reloaded: the whole game is the one 55 KB file, unpacked.
  Between the hand-over and play only working storage changes: zero page,
  `$0200`-`$082D`, some tables in `$0870`-`$32AB`, the colour matrix and the
  bitmap.

The emulator: release v4.0.0, v4.0.0-linux-x86_64-gui.zip
(`tools.py status`); `check-emulator` passed 57 of 57.

## The loader, in a paragraph

`LOADER` loads over the KERNAL vectors so that it runs as soon as LOAD
returns; it loads `F` to `$4000` through the KERNAL and jumps there. `F`
is a fast loader that copies itself into the stack page and `$0600` and
loads `HEAD O HEELS` to `$0830`, then enters the game at `$5B07`. Not
annotated further, by policy.
