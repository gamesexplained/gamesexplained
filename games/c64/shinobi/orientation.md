# Shinobi — orientation

How to get from the contributor's own copy to the analysed state.

## The image

`shinobi[virgin_1989](pal)(!).g64`, a G64 (the header reads `GCR-1541`) of
the original Virgin Games disk, PAL. Disk name `SHINOBI`, id `TO`. Eight
files: `BOOT`, `A7`, `SHINOBI` and `MISSION1`-`MISSION5`. 21 sectors on the
disk cannot be read by the drive's DOS; the boot program checks for that
(below). The contributor's second image, `shinobi[virgin_1989](pal)(alt).g64`,
holds the same `A7`, `SHINOBI` and `MISSION1`-`5` byte for byte; only its
`BOOT` differs (235 bytes, loads at `$0316`), so the game itself is the
same in both.

## From power-on to play

1. Hard reset, attach the G64 to drive 8 and autostart it (VICE autostart
   loads the first file, `BOOT`, at `$02A7`).
2. `BOOT` reads the drive's error channel after a `U1` block read of track
   1, sector 0, and goes on only when the drive answers error 21; then it
   loads `A7` at `$0801` and jumps to `$0810`.
3. `A7` copies its second half to `$C000`-`$E5FF`, shows the loading picture
   (the masked ninja, `reference/loading-screen.png`), waits for fire or
   about twenty seconds, then copies a small loader to `$02A7`, which loads
   `SHINOBI` through the KERNAL at `$0801`-`$C201` and jumps to `$1904`.
   That jump is the hand-over: `parts/engine/work/entry.vsf`.
4. `$1904` sets the mission number (`$FCC0`) to 1 and calls `$3E97`, which
   opens `MISSION1,P,R` and reads it into memory (below). Then the title
   screen ("PRESS FIRE TO PLAY", `reference/title-screen.png`).
5. Fire on joystick port 2 starts play (`parts/mission-1/work/play.vsf`).
   Everything from power-on to the title takes about three minutes at
   normal speed with the KERNAL's own loading; warp is fine.

## The parts

A resident engine and five mission files, each loaded over the same two
ranges. The loader at `$3E97` reads the file's two-byte header, then
`$0500` bytes to `$6400`-`$68FF` and `$3FF0` bytes to `$C000`-`$FFEF` with the
processor port at `$00` (all RAM). Each mission file is 17,666 bytes; its
last 16 bytes are never read.

| Part | File | Ranges | Entry | Route |
|---|---|---|---|---|
| `engine` | `SHINOBI` | everything else | `parts/engine/work/entry.vsf` at `$1904` | step 3 above |
| `mission-1`..`mission-5` | `MISSION1`..`MISSION5` | `$6400`-`$68FF`, `$C000`-`$FFEF` | `parts/mission-<n>/work/entry.vsf` at `$1916`, just after the load | below |

The route to mission *n*: load `parts/engine/work/entry.vsf`, stop at
`$1911` (two `NOP`s right after the store of 1 into `$FCC0`), write *n* to
`$FCC0`, run to `$1916` (the load is done; save `entry.vsf`), then write 1
to `$9011` (the flag that tells the title not to reload mission 1) and run;
fire on port 2 at the title starts mission *n*, saved as `play.vsf` ten
seconds later. The game itself moves on with `INC $FCC0` and the same
loader at `$B00F` when a mission is won, and reloads mission 1 at `$904E`
after a game over on a later mission.

## Steady state

`$01` is `$25` or `$35` in play (RAM with the I/O). The game sets the
hardware vectors in RAM: IRQ `$FFFE` = `$1E87`, NMI `$FFFA` = `$284F`.
The VIC-II looks at bank 1 (`$4000`-`$7FFF`: `$DD00` = 2), screen at
`$4000`, sprites pointers at `$43F8` and `$47F8`.

## The loader, in a paragraph

`BOOT` is a 234-byte protection check and loader of `A7`; `A7` is the
loading picture with its own little player and the loader of `SHINOBI`.
Both use the KERNAL's own serial routines (no fast loader); the missions
are read a byte at a time through `CHRIN` by `$3F40`.

## Emulator

Build: release v4.0.0, v4.0.0-linux-x86_64-gui.zip. `check-emulator`: 57
passed, 0 failed.
