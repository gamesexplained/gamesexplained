# Buggy Boy — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/buggy_boy.g64`, 286,164 bytes, sha256
`39f430684acb4f8f5a2ab72e54bf10cf5bef9912bf3b6beb2666d0656600f8fe`. The
header reads `GCR-1541`, so it is a GCR image of a protected original, not
a plain sector image. The contributor named it as Elite's 1987 release.

The directory is a picture drawn with file names: a box of `£` and `¤`
border characters around the lines `PARA-PROTECT` and `BUGGYBOY`, 16
entries in all. Every entry points at the same 1,307-byte file (two bytes of
load address, then 1,305 bytes loaded at `$00AE`-`$05C6`). The disk's map
marks 317 more sectors as used that no file holds, on tracks 1, 2, 4-17
and 19-22 (`media.json`). Nothing in the image says it is anything but
the original: no cracker's name, intro or trainer.

## From power-on to play

1. Power-cycle the emulator (hard reset), then autostart the G64 in VICE
   with the drive's own processor running (VICE's defaults did it; no
   `vicerc` needed). Autostart types `LOAD"*",8,1`.
2. The boot file loads over the stack and BASIC's vectors and runs itself
   (below). With warp on, the game's first instruction at `$0800` ran about
   41 seconds after the autostart; the title screen, with its high-score
   table, follows at once.
3. Fire on **control port 2** opens course selection (Offroad, North,
   East, West, South); up and down move between them, fire starts the
   race. In the race, **up accelerates**. A fire press on port 1 does
   nothing.
4. Snapshots, all saved without ROMs, on the PAL machine:
   - `work/entry.vsf`: the machine stopped on `$0800` by an execute
     checkpoint armed before the autostart. The listing is built from it.
   - `work/play-offroad.vsf`: about 15 seconds into the Offroad course,
     holding up, with the speed at 135 km/h.

The emulator was `release v4.0.0, v4.0.0-linux-x86_64-gui.zip` (vice-mcp),
on PAL, and `check-emulator` passed 57 of 57 on 17 December 2026, so no
workaround applies.

## Steady state

The game runs with `$01` = `$35`: the BASIC and KERNAL ROMs banked out,
I/O in. It handles its own interrupts through `$FFFE`. On the title screen
the vector holds `$0C91`. In a race the raster interrupts are a chain,
each handler writing the next one's address into `$FFFE`-`$FFFF`. One
recorded frame of play (`work/frame-play.json`) shows four of them:
`$134C` (written on line 60), `$141A` (line 125), `$10E3` (line 151) and
`$11C5` (line 253). The screen is text above line 124 and a multicolour
bitmap from line 179; `$D021` is rewritten about twelve times between
lines 180 and 253.

The video bank is the one at `$4000` (`$DD00` set to `%xx10` at `$083E`).
Code starts at `$0800`; `$0800`-`$081E` is the start-up, which calls the
set-up routines in turn and ends `JMP $2700`. A music driver has its jump
table at `$C800`.

Nothing is reloaded. With the disk detached, a game started from
`work/entry.vsf` went through course selection and raced the East course
(17 December 2026). All five courses are in memory from the start.

The entry and play snapshots differ in 6,880 bytes, all of them in
places a running game writes: zero page, `$02A8`-`$0354`, the text screen
at `$0400`, `$3E02`-`$3F1F`, `$4411`-`$47FF`, `$7400`-`$7EFF`,
`$8F40`-`$8FC6`, and two runs of 1,388 bytes at `$D001` and `$E096`.

## The loader, in a paragraph

The boot file loads at `$00AE` and covers the stack and BASIC's vectors.
The stack page is filled with `$02`, and BASIC's main-loop vector at
`$0302` points to `$03E7`, inside the file, so the end of the KERNAL's LOAD
runs the loader rather than returning to `READY.`. It then reads the game
off the disk with its own drive code. The game's bytes are not found as
plain bytes in any of the sectors the standard format can read, so the
loader reads a format of its own, or decodes what it reads. It ends by
jumping to `$0800` with the stack reset (`SP` = `$FF`, `$01` = `$37`).
Not studied further, by policy.
