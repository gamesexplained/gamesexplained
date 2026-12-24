# The Last V8 — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`the_last_v8[mastertronic_1985](!).zip` from the contributor's collection,
holding one G64 disk image of the Mastertronic (MAD) release, copied to
`work/lastv8.g64`. The directory lists the BASIC loader THE LAST V8 and the
files B, C, D, VB, F1, S, VN, F2, F3, F4 and FB. F4 and FB are byte for
byte the same as F1, and nothing loads them. The disk carries two sectors
with bad checksums, which the protection check S reads on purpose
(`media.json`). Nothing on it is a crack or a trainer.

## From power-on to play

1. Hard reset VICE (release v4.0.0) and autostart `work/lastv8.g64`
   (`kit/c64/vice.py autostart`). True drive emulation stays on: the
   protection check reads the disk with a block-read command.
2. The loader shows the loading picture (signed JIM WILSON) while it
   loads F1, runs the check, then loads F2 and F3. The whole load takes
   about 200 seconds of emulated time.
3. `SYS 3328` starts the game at `$0D00`; a checkpoint there gives the
   hand-over snapshot `work/entry.vsf`.
4. The game opens in its demonstration (`demo_flag` = 1, the car driven
   from the table at `$7F00`, read from `$7F01` on). Fire on joystick port 2 while the
   demonstration's game-over wait runs (`game_over`, `$1BD3`) starts a game.
   `work/play-start.vsf` was saved just after that, with the car on the
   countryside's first road.
5. `work/level2.vsf` is the city, reached by writing character 9 (the
   city's gate) into the countryside's map under the car.

## Steady state

One raster interrupt, through the KERNAL's vector at `$0314`, in three
stages (lines `$38`, `$7C` and `$FC`): the map in VIC bank 0 (screen
`$0400`, character set `$3800`, multicolour text) above, the dashboard
in bank 1 (bitmap `$4000`, colour matrix `$4400`) below. The processor
port is `$36` in play (BASIC out, KERNAL and I/O in); `copy_block` and
`swap_speech` switch it to `$35` or `$34` to reach the RAM under the
ROMs. Nothing is loaded after the hand-over: the city, the speech and
all three character sets are in memory from the start.

## The loader, in a paragraph

The BASIC program counts its own reruns in F (each LOAD of a machine-code
file restarts it) and loads one file a pass: the loading picture's
bitmap B (`$E000`), its colours C (`$CC00`) and D (`$D800`) and VB (the VIC
registers that show it); the game F1 (`$0900-$B5FF`); the check S
(`$0340`), run by `SYS 832` after VN restores the VIC. S sends a U1
block-read for the bad sectors, wants error 23 back, then calls
`protect_swap` (`$7E91`), which moves F1's tail (the speech samples) from
`$9000` up to `$C200`, and wipes itself (`protect_wipe`). F2 (`$9000-$C1FF`:
the city map and the speech player) and F3 (`$E800-$FFFF`: three
character sets) follow, and `SYS 3328` starts the game.
