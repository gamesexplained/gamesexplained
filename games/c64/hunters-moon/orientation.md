# Hunter's Moon — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/hunters_moon.g64`, 325,814 bytes, SHA-256
`0df6abb7a96323f3b7de2cfea205985ae5e1345b60261e35df28fb3ec98296f7`,
supplied as `hunters_moonthalamus_1987pal.g64`. The header reads
`GCR-1541`, version 0, 84 half-tracks: a GCR image, so the drive's own
processor is emulated (VICE's defaults already do; no `vicerc` was needed).
Every sector decodes with a good checksum (`kit/c64/disk.py`).

The directory is Thalamus's own disk: a boot program `LOADER`, the
pieces of a fast loader (` CYBERTURBO"`, `"TURBO`, `TURBO`), a BASIC
`MENU`, the game as one file `HUNTER'S MOON` (46,195 bytes at `$0801`),
a demo `SERPENT+SAMPLE` and four pictures (`ALIEN PIC`, `XENOPHOB PIC1`,
`HAWKEYE PIC1`, `HUNTER'S PIC`). Two entries are directory art: a
one-byte file named to look like a `BLOCKS FREE.` line, and a second
`HUNTER'S MOON` whose chain leaves the disk. C64-Wiki lists the demo and
the four pictures as extras on the original disk. No trainer and no
cracker's intro appear anywhere on the way to the game.

The game file starts with a BASIC line, `SYS 2075 TRILOGIC V2.9`: it was
packed with Trilogic's packer, the one that saves memory frozen by their
Expert cartridge. The packed file restores the whole of RAM, the colour
RAM, the video, sound and CIA registers and the processor's registers,
then returns into the program at `$190C`. That address is the game's own
cold start (C64-Wiki's cheat restarts the game with `SYS 6412`, which is
`$190C`), and the state there is clean: the stack pointer `$FF`, the
registers 0, `$01` = `$37`.

## From power-on to play

1. Hard reset, then attach and autostart `work/hunters_moon.g64` (the first
   file, `LOADER`). About 30 seconds of emulated time later the menu
   reads `THALAMUS / MENU / 1. HUNTER'S MOON ... SELECT 1-6`.
2. Press `1`. The menu asks `NORMAL LOAD / TURBO LOAD`; press `N` (warp
   on for the load). The title screen, `Hunter's Moon / BY MARTIN WALKER /
   ©THALAMUS 1987`, comes up within about 45 seconds of warp.

   The faster route, used for every snapshot here, skips the disk:
   hard reset, put `work/hm.prg` (the game file, extracted with
   `kit/c64/disk.py extract`) straight into RAM with `inject()` in
   `kit/c64/vice.py`, and run from `$081B`, the BASIC line's `SYS`. A
   stopping execute checkpoint at `$190C` catches the hand-over; it is
   saved as `work/entry.vsf` (PC `$190C`, `$01` = `$37`). The unpacker
   takes about 20 seconds of real time to get there.
3. From `entry.vsf`, run: the title is up after a few seconds. Fire on
   joystick port 2 shows `PILOT ONE / PREPARE FOR LAUNCHING`; fire again
   and level 1 starts (`L 001` in the lower bar).
4. `work/play-level1.vsf`: saved a second or two into level 1, the ship
   at the bottom of a diamond of sixteen worker cells round one starcell.

## Steady state

- `$01` is `$35` in play: the KERNAL and BASIC ROMs are out, the I/O is in.
  The game writes its own vectors at `$FFFA` and `$FFFE`.
- NMI `$1AF8`, an `RTI` (so RESTORE does nothing). IRQ `$1AF9` in play,
  set at `$1A0B`; the title runs its own handler at `$8F80`, set at
  `$8DD9`. The KERNAL's `$0314` still holds `$EA31` and is never used.
- The play handler is one routine that runs four times a frame: `$19`
  counts 3 to 0, and each pass takes its next raster line from the table
  at `$9E36`. Lines 60 and 250 rewrite `$D011` in the frame recorded with
  `frame.py capture` (`work/frame-play1.json`).
- Video bank 1 (`$DD00` = `$C6`, bits 0-1 = 2): the screen and sprites are
  at `$4000`-`$7FFF`.
- Nothing is reloaded: the game is one load, and the disk is never read
  again after the title appears.
- `entry.vsf` and `play-level1.vsf` differ in 1,810 bytes, all of them
  variables, the screen at `$4500`-`$47FF` and tables the game fills as it
  starts a level. The listing is built from `play-level1.vsf` with
  `entry.vsf` as its hand-over.

## Files on the disk, in memory

| File | Where it lands | How |
|---|---|---|
| `HUNTER'S MOON` | the whole of RAM | packed; its unpacker rebuilds memory and returns to `$190C` |
| `LOADER`, `TURBO`, ` CYBERTURBO"`, `"TURBO`, `MENU` | nowhere the game keeps | loaded before the game, overwritten by it |
| `SERPENT+SAMPLE`, the four `PIC` files | not loaded on the way to the game | separate items on the menu |

## The emulator

`release v4.0.0, v4.0.0-linux-x86_64-gui.zip`, in a cloud container on
Ubuntu 24.04 x86_64 with no display. `check-emulator`: 57 of 57 passed on
3 December 2026; no check failed, so no workaround applies.

## The loader, in a paragraph

`LOADER` (`$02A7`) copies the KERNAL into the RAM beneath it, loads
`TURBO` into that copy at `$E000` and jumps on; the menu then loads the
chosen program either through the KERNAL or through the fast loader. The
game file's own unpacker (Trilogic V2.9) runs in three stages: a copy of
itself into zero page at `$0008` that unpacks most of memory and checks
two bytes on the stack at `$0490`, a stage at `$094B` that writes the
saved colour RAM and chip registers and unpacks the rest, and a last one
at `$A0CD` and `$01EA` that restores zero page, wipes itself and returns
with `RTI` to `$190C`. Not annotated further, by policy.
