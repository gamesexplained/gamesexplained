# Leaderboard — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

One G64 image of one disk side (`work/leaderboard.g64`, SHA-256 in
`media.json`). The directory is named `DISK`, id `D1`, and holds one
entry, `*` (3 blocks, loads at `$0302`). 265 sectors from track 1 to
track 17 are in use but held by no file. This is a crack of the
dongle-protected Access Software release: the security key's checks are
calls to a lone RTS (`rts_stub` `$0820`). No trainer or intro.

## From power-on to play

1. Start VICE through `kit/scripts/tools.py` with the G64 attached to
   drive 8 and true drive emulation on, and autostart the image (or type
   `LOAD"*",8,1`).
2. `*` is a fast loader. Load stripes run for about 40 seconds while it
   reads one 250-sector chain from track 17 sector 1 into `$0800-$FFFE`;
   then it jumps to `$081D`, which jumps to `start_up` (`$0F9E`).
   `work/entry.vsf` is taken at `$081D`, and the listing is built from
   it.
3. The title appears: the leaderboard sign, "SELECT NUMBER OF PLAYERS
   1 2 3 OR 4" and the Access copyright and credits
   (`reference/title.png`). Press 1 to 4.
4. For each player type a name and RETURN, then P, A or N for the level
   (`reference/menu-name.png`, `reference/menu-level.png`). Then F1, F3,
   F5 or F7 for 18, 36, 54 or 72 holes and 1 to 4 for each course
   (`reference/menu-holes.png`, `reference/menu-course.png`). Hole 1 of
   the chosen course is drawn within a few seconds
   (`reference/play-hole1-tee.png`); `work/play-ace.vsf` is taken there.
5. With no key for a minute at the title, or D, the demo plays by itself
   (`reference/demo-approach.png`).

## Steady state

One load: nothing is read from the disk after step 2 (the code that
could load file B, Shift+RETURN at the title, finds no such file on this
disk). In play `$01` holds `$35`. VIC bank 1 (`$DD00` bits = 2): the
multicolour bitmap at `$4000`, screen colours at `$6000`, sprite
pointers at `$63F8`. The raster interrupt goes through the RAM copy of
the KERNAL's IRQ entry (`$FF48`) to the vector at `$0314`, set to
`$0856` by `install_interrupts`. The code map (`codemap.json`) was
recorded with `kit/c64/codemap.py` from the hand-over through the
menus, several holes of play, putting and the demo.

## The loader, in a paragraph

`*` loads at `$0302`, over the BASIC vectors, so it starts itself. It is
a fast loader: it reads the chain from track 17 sector 1, stores it from
`$0800` up, under the ROMs, and jumps to `$081D`. Not annotated further,
by policy.
