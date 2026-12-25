# On-Court Tennis — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

A G64 image (header `GCR-1541`) of Gamestar's American disk of 1984, for
NTSC machines. The directory reads `ONCOURT VER3`, identifier `64`, with
two files: `TENNIS`, 1,920 bytes at `$01C0`, and `FILE`, 44,927 bytes at
`$1000`. There is no trainer and no cracker's intro.

SHA-256 `05c65ddfebdedbb91dbf0942fe4399bd57e671e11fcf1d2dfdb5a3088bc42041`.

## From power-on to play

1. Set the machine to NTSC (`MachineVideoStandard` 2), do a hard reset and
   autostart the image. VICE's default drive emulation runs it.
2. The screen stays blank and blue for about two and a half minutes at
   normal speed while `FILE` loads through the KERNAL.
3. The title comes up by itself: GAMESTAR PRESENTS ON-COURT TENNIS. After
   about four seconds the first menu replaces it. F3 surface, F5 players,
   F7 on; F3 player 1, F5 player 2, F7 on; F3 match length, F7 play. A
   match starts on that key. The one-player stick is in port 1.
4. Snapshots, in `work/`: `entry.vsf` at the game's first instruction,
   `$2010` (a stopping checkpoint there before the autostart, with warp
   on), and `play1.vsf` as a match starts. The listing is built from
   `entry.vsf`.

`entry.vsf` holds the same bytes from `$1000` to `$BF7F` as `FILE` decoded
by hand (each byte less the decoded byte before it, starting from `$89`),
so either will do.

The emulator passed all 57 checks of `check-emulator`.

## Steady state

- The KERNAL's interrupt vector `$0314` holds `$2217`, `raster_interrupt`,
  from `start_game` on. The main program only waits for F3 with F5.
- `$01` is `$36`: BASIC out, KERNAL and I/O in.
- Video bank 1 (`$4000`-`$7FFF`): characters at `$4000`, screen at `$4800`.
- Code and data fill `$1000`-`$BAF6`; variables are at `$0800`-`$08B9`.
  The whole game is in memory, and the disk is not used again.

## The loader, in a paragraph

`TENNIS` loads over the stack page, so the LOAD returns into its own jump
to `$0800`. It decodes the rest of itself, asks the drive to read a block
on track 35 and one on track 36 and repeats each until the drive answers
error 20, loads `FILE`, decodes it in place, writes `$48` into the four
registers of CIA 1's clock, which stops the clock, clears itself from
`$0800` to `$0920` and jumps to `$2010`. `check_loader_mark` looks for
that `$48` twice a frame. Not annotated further, by policy.
