# Potty Pigeon — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`potty_pigeon[cosmi_1986].g64`, from the C64 Preservation Project's 10th
anniversary collection of G64 images on archive.org
(`C64_Preservation_Project_10th_Anniversary_Collection_G64.zip`, member
`c64pp-g64-zip/p/potty_pigeon[cosmi_1986].zip`), sha256
`e4c0904dc939a056a43b7ead348fc5d9322a1033b6bcefbbab1e380a0f72a71c`.
The header is `GCR-1541`: a bit-level image of a protected original disk,
which needs VICE's true drive emulation (the default). Disk ID `1A`.

It is Cosmi's American disk release of 1986, not Gremlin Graphics'
British release of 1984. The directory holds four programs:

| File | Track/sector | Loads at | Bytes | What it is |
|---|---|---|---|---|
| `POTTY` | 16/0 | `$0801` | 1,287 | BASIC boot program with the disk check |
| (CDI between control characters) | 16/10 | `$0801` | 289 | BASIC program that types the next commands |
| `ALL` | 19/10 | `$0800`-`$9FFF` | 38,912 | the game: character set, code, sprites, map, music |
| `TOP` | 17/11 | `$C000`-`$CFEF` | 4,080 | the main loop and more game code |

To tell the release's own changes from the game, the same memory was
compared with a crack of the Gremlin release ("cr ABC", archive.org item
`Potty_Pigeon_1984_Gremlin_Graphics_cr_ABC`) at the title screen. The two
agree except at the places listed under "The Cosmi changes", below, and
one byte of the character set: `$0DF2`, row 2 of character `$BE`, a tile
of the house at map columns 221-231, is `$AB` here and `$6A` in the crack.
Every other row of that tile is `$6A`. Which copy changed it is not known,
since the crack is not Gremlin's own disk. That crack was used for these
comparisons only.

## From power-on to play

1. Hard-reset the machine, attach the G64 to drive 8 and autostart its
   first file, `POTTY` (`vice.py`'s `reset(rpc, "hard")`, then
   `autostart(rpc, "<image>", 1)`).
2. `POTTY` runs its disk check, loads the second program and runs it. That
   one prints `LOAD"ALL",8,1`, `LOAD"TOP",8,1` and `SYS25753` and puts
   HOME and three RETURNs in the keyboard buffer, so the KERNAL types the
   three lines itself. No menu, no trainer. With warp on, the game's first
   instruction (`$6499`) is reached about 27 seconds after the autostart.
3. The title screen comes up a few seconds later: the trees, "PRESS SPACE
   TO START", the letters of POTTY PIGEON flying in and a scrolling
   credit line. SPACE or fire on joystick port 2 starts play at once.
   Keys 1 to 9 start play at that level instead.
4. Snapshots in `work/`:
   - `entry.vsf`: a stopping checkpoint on `$6499` (the `SYS` target), RAM
     only. `$01` is `$37`. This is the hand-over, and the listing is built
     from it.
   - `play-round1.vsf`: in play, level 0, a few seconds after SPACE.
   - `crack-abc-title.vsf`, `crack-play.vsf`: the Gremlin crack, for the
     comparison only.

The hand-over and the play snapshot hold the same program: `ALL` and
`TOP` land whole in both. They differ in variables, the screen, the
sprite pointers and the `$A000`-`$A1FF` ground buffer the game fills at
start-up.

## Steady state

- Emulator build: release v4.0.0, `v4.0.0-linux-x86_64-gui.zip`
  (vice-mcp). `check-emulator`: 57 checks passed, none failed.
- `$01` = `$37` at the hand-over. At start-up the game runs `dec $01`
  (`$1F36`), so in play `$01` = `$36`: BASIC ROM out, KERNAL and I/O in.
  The game keeps the KERNAL: its interrupt handler ends at `JMP $EA81`.
- VIC bank 0. `$D018` = `$12`: screen at `$0400`, character set at
  `$0800`-`$0FFF`. Multicolour text (`$D016` = `$18`). Sprite pointers at
  `$07F8`; the sprite shapes are at `$2000`-`$3FFF`.
- Interrupt vector `$0314` = `$1000` in play, `$5F6F` on the title screen.
  NMI vector `$0318` = `$1385` (`JMP $6305`, RESTORE). Both handlers run
  on raster interrupts, with a band number in `$0FFF`: the title handler
  sets five background shades; the play handler moves the sprites between
  bands (clouds and birds above, cars below) and runs most of the game's
  logic in pieces, band by band. A frame recorded with `frame.py capture`
  (`work/frame.json`) shows the play handler's bands starting on lines 0,
  84, 120, 157, 176 and 180.
- The main program is a loop at `$C000` in `TOP`. It scrolls the
  landscape and moves the pigeon, waiting on raster line `$D8` each pass.
- Nothing is reloaded: one load, no parts.

## The Cosmi changes

Found by comparing the two releases' memory, and confirmed live:

- Cosmi added a pause key. Its code sits at `$9C40`-`$9CB0`, in a
  leftover copy of `TOP` inside `ALL`, and the game's interrupt calls it
  through new jumps at `$100F`, `$1017`, `$1173`, `$15B4`, `$15F2` and
  `$1C38`.
- At `$C001` the main loop's first call became `JSR $9C75` (the pause
  check). In the Gremlin release it is `JSR $CF29`: the in-game tune and
  the twig and nest routine. Cosmi put `JSR $CF29` at `$9C72`, the three
  bytes in front of `$9C75`, so the intended call was probably
  `JSR $9C72`. As released, `$CF29` never runs: with the pigeon held over
  a twig for 40 passes it never picks it up, and with the two bytes at
  `$C001` changed to `$72 $9C` it picks it up within 4 passes. The crack
  of the Gremlin release, unchanged, picks it up too.
- `$64A8` reads `LDA $8003,X` where the Gremlin release has
  `STA $8003,X`, so the reset trap's `CBM80` signature is never written.
- `$9FF2`-`$9FFF` holds the text `N:DEMO DISK,64` where the Gremlin
  release has more of the old copy of `TOP`.

## The loader, in a paragraph

The disk is the KERNAL's own format and the game loads through the
KERNAL's LOAD. The only protection is in `POTTY`, a BASIC program that
opens the drive's command channel and reads track 3 sector 0 and track 35
sector 0, expecting the drive to report error 20 (header not found) and
error 21 (no sync) from tracks the mastering left bad. A copy that reports
anything else prints `error 50` or `error 30` and stops. Its REM lines are
full of DELETE characters, which hide the program when it is listed. Then
it loads the second program, which
types the loads and the `SYS` for the KERNAL through the keyboard buffer.
Not annotated further, by policy.
