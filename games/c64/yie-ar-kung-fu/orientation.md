# Yie Ar Kung-Fu — orientation

How to get from an original disk to the analysed state.

## The image

A G64 of the original 1986 European disk (Imagine, protected; the
mastering notice on track 17 reads "MASTER DATE 18/02/86 NO:014.007.1 //
PROTECTED BY XROM SYSTEM"). It is not a crack and has no trainer. The
directory is made of joke entries ("(C) 1985", "OCEAN SOFTWARE", "XROM
SYSTEM BELG", "TEQUILA SUNRISE", "KUNG FU C64/128"); the one that starts
the game is `KUNG`.

Two other releases were read beside it: the 1986 American disk (a G64,
NTSC, with Konami's name on the title picture) and the original 1985 tape
(a TAP from the Internet Archive), which has to be loaded with the disk
drive switched off.

## From power-on to play

1. Autostart the G64 on a PAL C64 with a true 1541: `LOAD"KUNG FU",8,1`
   is the manual's line.
2. The screen stays black for about 55 seconds, then the title picture
   appears. (The American disk takes about 22 seconds on an NTSC machine.)
3. The loader jumps to `$0400` with `$01` = `$36`. A stopping checkpoint
   there gives `work/entry.vsf`, the hand-over.
4. On the title, press fire on either joystick; on the menu, press fire
   again for one player. In play only port 2 is read.
5. The fighting history shows for a few seconds and the bout begins:
   `work/play1.vsf`, taken in the first bout.
6. `work/fight0.vsf` to `work/fight9.vsf` are the ten opponents in play.
   Each was reached by writing the opponent's number to `$A07E` and
   setting the program counter to `start_bout` at `$A095`.

The emulator was the kit's VICE; its full emulator check passed all 57
tests.

## Steady state

- In the fight `$01` = `$35`: both ROMs out, the video and sound chips in.
  The interrupt vector at `$FFFE` points at `screen_interrupt` (`$C398`),
  a raster interrupt whose handlers each set the line of the next. On the
  title the ROMs are in and the program polls the raster.
- The video chip uses bank 1: the screen at `$4000`, character sets at
  `$7000` and `$7800`, sprites from `$4400`. The title uses bank 3.
- Nothing is loaded after the start. All ten opponents, both backgrounds
  and the music are in memory at once, with the second set of opponents'
  sprites at `$2000`, exchanged with the first at `$5300`.

| Range | What it holds |
|---|---|
| `$0400–$0DB2` | the title, the menu, the high-score table and the name entry |
| `$1000–$19FF` | the ten opponents' records |
| `$1A00–$1B4C` | Oolong's poses, points and moves |
| `$1C00–$1D22` | the screen unpacker and the sprite exchange |
| `$2000–$307F` | the second set of opponents' sprites |
| `$3600–$3FFF` | the four packed screens |
| `$4000–$43FF` | the fight's screen and sprite pointers |
| `$4400–$6EBF` | sprites |
| `$7000–$7FFF` | the two character sets |
| `$8000–$9DFC` | Martin Galway's sound driver, effects and scores |
| `$A000–$C654` | the fight |
| `$C800–$CFFF` | the title picture's colours |
| `$D000–$DFFF` | under the chips: an older build of `$A000–$AFFF` |
| `$E000–$FFFF` | the title picture's bitmap |

## The loader, in a paragraph

`KUNG` loads into the stack page and starts a fast loader of its own that
does without the directory. It reads tracks 3 to 16 sector by sector,
undoes an EOR with `$B6`, expands runs of a repeated byte and fills memory
from `$0400` to the top, the RAM under the ROMs and chips included. Not
annotated further, by policy.
