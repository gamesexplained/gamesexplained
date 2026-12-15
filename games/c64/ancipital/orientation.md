# Ancipital — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/ancipital.d64`, the TOSEC image "Ancipital (1984)(Llamasoft)" (no
crack or trainer flags), a plain 35-track D64 of 174,848 bytes with no
error bytes. Its directory holds three program files:

| File | Bytes | Loads at | What it is |
|---|---|---|---|
| `ANCIPITAL` | 16,384 | `$0801` | a two-line BASIC program, `SYS2088` then `LOAD"ANC1",8`, with a copy routine at `$0828` and 16 KB of the game after it |
| `ANC1` | 34,816 | `$0801` | `SYS2064` and the rest of the game, `$0801`-`$9000` |
| `TU` | 818 | `$0801` | a fast loader with code for the drive; nothing on the disk loads it |

The same game, byte for byte in its code, is on Llamasoft's own disk of
the compilation Yak's Progress (1985), from the C64 Preservation Project's
G64 `yaks_progress[llamasoft_1985](pal)(!).g64`: menu entry H, Ancipital.
Its memory in play differs from this image's only in variables, in one
byte at `$9000` and in the page `$CF00`-`$CFFF` (below). That page and that
byte are the only places where the TOSEC disk's loader leaves out what the
original holds.

## From power-on to play

1. Hard reset, then autostart `work/ancipital.d64`, file `ANCIPITAL`
   (`autostart()` in `kit/c64/vice.py`). The KERNAL loads it, `RUN` calls
   `SYS2088`, the copy routine moves `$0900`-`$47FF` of it to
   `$9000`-`$CEFF`, and line 1 loads `ANC1` over `$0801`-`$9000`, which
   BASIC then runs from the start: `SYS2064`. About 96 seconds of
   emulated time from the autostart to `$0810` with VICE's own warp.
2. `$0810` sets `$01` to `$36` (BASIC out, KERNAL and I/O in) and jumps to
   `$B800`, the game's first instruction: a stopping checkpoint on `$0810`,
   then one on `$B800`, gives the hand-over, saved as `work/entry.vsf`.
3. The options screen appears a few seconds later. Fire on joystick port
   2 starts a game.
4. `work/play-fruitful.vsf` was saved about four seconds after fire, in
   the first room (0,0), wave "FRUITFUL", after `pause()`.

The listing is built from `work/entry.vsf`: it holds `$0800`-`$0817` as
`ANC1` loaded them, which the start-up overwrites with a sprite's rows.

## Steady state

- `$01` is `$36` throughout: KERNAL ROM and I/O in, BASIC ROM out.
- IRQ vector `$0314` = `$4084`, the game's raster interrupt; NMI vector
  `$0318` = `$4045`, an `RTI` (RESTORE does nothing). The KERNAL's own
  vectors at `$FFFA`-`$FFFF` stay in force, so both go through the
  KERNAL's entry code.
- One raster interrupt a frame, on line 257 (`$D012` = `$01` with bit 7 of
  `$D011` set), in the lower border; CIA 1's timer
  interrupt is turned off (`$DC0D` = `$7F`). The handler ends with a jump
  to the KERNAL's `$EA31`, which scans the keyboard and moves the jiffy
  clock.
- A frame recorded in play (`work/frame-fruitful.json`, `frame.py
  capture`) holds nine writes, all sprite positions on lines 19 to 28: no
  split screen.
- Video bank 0 (`$DD00` = `$C7`), screen at `$0400`, character set at
  `$2000` (`$D018` = `$18`), multicolour text (`$D016` = `$18`).
- Nothing is loaded after the start: one load, one part.

## Checks the emulator failed

None: `check-emulator` passed 57 of 57 on the v4.0.0 Linux release on 15
December 2026.

## The loader, in a paragraph

The BASIC line `SYS2088` copies 63 pages, `$0900`-`$47FF` of the file as
loaded, to `$9000`-`$CEFF`, and returns; the second line loads `ANC1` with
the KERNAL's LOAD, which overwrites the copy routine and runs the new
program from its first line. `ANC1`'s last byte lands on `$9000`, the first
byte of the copy. `TU` is a fast loader (it copies itself to `$CD00` and
sends code to the drive) that nothing loads.
