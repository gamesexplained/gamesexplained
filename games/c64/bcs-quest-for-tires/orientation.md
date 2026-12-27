# B.C.'s Quest for Tires — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`quest.g64`, a GCR image of Sierra On-Line's 1983 disk (its header says
`GCR-1541`; the disk is named `(C) 1983 SOL INC`, id `BC`). SHA-1
`c318ed84345820c084d835860536769c446badb3`. The directory holds one file,
`QFT`, 96 bytes that load at `$02A4`. It is the protected original, with
no cracker's intro or trainer: one sector, track 18 sector 18, has a bad
checksum on purpose, and the loader asks for it.

## From power-on to play

Emulator: VICE, release v4.0.0 (`v4.0.0-linux-x86_64-gui.zip`), PAL.
`check-emulator` passed 57 of 57.

1. Power-cycle, then autostart the image. VICE's default true drive
   emulation loads it, in about a minute of real time.
2. The credits (yellow screen) and then the empty "HERO'S LIST" show for
   a few seconds each.
3. The attract screen: Thor standing on the grass, "GAME OVER" in the
   panel. F1 or fire (port 2) starts a game. F3 asks for the level, F5
   for one or two players, F7 pauses.
4. Snapshots, in `work/`:
   - `entry.vsf`: a stopping checkpoint on `$5C00`-`$9FFF`, armed before
     the load, stops at `$6000`, the loader's jump into the game.
   - `play.vsf`: `entry.vsf` loaded and run for 1,200 frames, F1 held for
     12, then 120 frames more: the first meadow, progress 32.

The program, `$5C00`-`$9FFF`, is byte for byte the same in both. The
listing is built from `play.vsf`, whose variables have been set up.

To see a later scene, write its step less one to `scene_index` (`$4044`),
`$FF` to `progress` (`$401A`) and 0 to `prepare_count` (`$405E`). An RTS
(`$60`) at `check_obstacles` (`$9861`) keeps Thor from crashing.

A picture taken with warp on can be a stale one, because warp skips
drawing: turn it off and run a few frames first.

## Steady state

The KERNAL stays in and BASIC is out (`$01` = `$36`). CIA 1's timers are
stopped. The raster interrupt goes through `$0314` to a chain of twelve
handlers, `split_sky` (`$7231`) at line 0 first; each writes the next
one's address. The main loop is `main_loop` (`$7F78`), paced by a delay
loop rather than the frame. NMI (`$0318`) points at `$6000`.

Nothing is loaded after the start except the hero list, one sector read
into `$4300` at start-up and written back at the end of a game that makes
the list. The game is one part.

## The loader, in a paragraph

`QFT` loads over BASIC's vectors at `$0302`, reads track 18 sector 2 to
`$0400` with a block command and jumps there. That code asks for track 18
sector 18 and goes on only if the drive reports a read error, reads its
table from track 18 sector 4, then reads 68 sectors from track 20 sector
0 on, sixteen to a track, to `$5C00`-`$9FFF`, each checked against a
one-byte checksum in the table, and jumps to `$6000`. Not annotated
further, by policy.

## The disk in memory

| On the disk | In memory |
|---|---|
| `QFT` | `$02A4`, the boot program; not part of the game |
| track 18, sectors 2 and 4 | `$0400`, the loader and its table; overwritten by the screen |
| tracks 20 to 23, sectors 0 to 15, and track 24, sectors 0 to 3 | `$5C00`-`$9FFF`, the whole program: 68 of 68 pages equal |
| track 34, sector 15 | `$4300`, the hero list |
